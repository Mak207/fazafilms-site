/* Bounded NDJSON/PCM playback from the isolated FAZA guest gateway. */
export const PCM_STREAM_V1 = Object.freeze({sampleRate: 24000, channels: 1,
  maxChunkSamples: 24000, maxTotalSamples: 360000, maxQueueSamples: 48000,
  maxRecordChars: 131072, maxBodyBytes: 2097152, maxRecords: 4096});
// Engineering startup margin after the B1 measured late slowdown: its first
// three chunks were only 1.004x realtime. 1.10 is not a future-speed guarantee.
export const STARTUP_GUARD_MIN_AUDIO_PER_WALL = 1.10;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SHA = /^[0-9a-f]{64}$/;
const API_ORIGIN = 'https://torgomer.ru';
const SPEECH_PATHS = new Set(['/api/concierge/v1/sites/faza/speech', '/api/faza/concierge/speech']);
const B64 = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;

export class PcmStreamError extends Error {
  constructor(code, status = 0) { super(code); this.name = 'PcmStreamError'; this.code = code; this.status = status; }
}
const need = (condition, code) => { if (!condition) throw new PcmStreamError(code); };
const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return {promise, resolve}; };

function localURL(value) {
  const u = new URL(value, location.href);
  need(u.origin === location.origin && ['http:', 'https:'].includes(u.protocol) &&
    !u.username && !u.password && !u.hash, 'SAME_ORIGIN_REQUIRED');
  return u.href;
}

function speechURL(value) {
  const u = new URL(value, location.href);
  need(u.origin === API_ORIGIN && u.protocol === 'https:' && SPEECH_PATHS.has(u.pathname) &&
    !u.username && !u.password && !u.search && !u.hash, 'SPEECH_ENDPOINT_INVALID');
  return u.href;
}

export class PcmStreamPlayer {
  constructor({workletURL = './pcm_queue_worklet_v02.js', onEvent = () => {},
    prebufferSamples = 2880, initialBufferMs = 500, startupGuard = true, getGuestToken = () => ''} = {}) {
    this.workletURL = localURL(workletURL);
    need(typeof getGuestToken === 'function', 'GUEST_TOKEN_PROVIDER_INVALID');
    this.getGuestToken = getGuestToken;
    need(Number.isInteger(prebufferSamples) && prebufferSamples >= 0 && prebufferSamples <= 12000, 'PREBUFFER_INVALID');
    need(Number.isInteger(initialBufferMs) && initialBufferMs >= 0 && initialBufferMs <= 1000, 'INITIAL_BUFFER_INVALID');
    this.prebufferSamples = prebufferSamples;
    this.initialBufferMs = initialBufferMs;
    need(typeof startupGuard === 'boolean', 'STARTUP_GUARD_INVALID');
    this.startupGuard = startupGuard;
    this.onEvent = onEvent;
    this.context = null; this.node = null; this.gain = null; this.preparing = null;
    this.active = null; this.serial = 0; this.lastMetrics = null; this.disposed = false;
    this.pendingStart = false; this.unconfirmedStop = false; this.intentSerial = 0;
  }

  async prepare() {
    need(!this.disposed, 'PLAYER_DISPOSED');
    need(!this.unconfirmedStop, 'PLAYBACK_STOP_UNCONFIRMED');
    if (!this.context) {
      need(window.isSecureContext && window.AudioContext && window.AudioWorkletNode, 'AUDIO_WORKLET_UNSUPPORTED');
      try { this.context = new AudioContext({sampleRate: 24000, latencyHint: 'interactive'}); }
      catch (_) { throw new PcmStreamError('AUDIO_RATE_UNSUPPORTED'); }
      if (this.context.sampleRate !== 24000 || !this.context.audioWorklet) {
        await this.context.close(); this.context = null;
        throw new PcmStreamError('AUDIO_RATE_UNSUPPORTED');
      }
      // Invoke resume inside the initiating click, before module/network awaits.
      const resumed = this.context.resume();
      this.preparing = (async () => {
        await this.context.audioWorklet.addModule(this.workletURL);
        this.node = new AudioWorkletNode(this.context, 'concierge-pcm-queue-v2',
          {numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [1]});
        this.gain = this.context.createGain();
        this.gain.gain.value = 0;
        this.node.connect(this.gain).connect(this.context.destination);
        this.node.port.onmessage = event => this._message(event.data);
        this.node.onprocessorerror = () => {
          if (this.active) this._fail(this.active, new PcmStreamError('AUDIO_PROCESSOR_FAILED'));
        };
        await resumed;
      })();
    } else if (this.context.state === 'suspended') {
      await this.context.resume();
    }
    await this.preparing;
    need(this.context.state === 'running', 'AUDIO_USER_GESTURE_REQUIRED');
    return {sample_rate: this.context.sampleRate, base_latency_s: this.context.baseLatency,
      output_latency_s: this.context.outputLatency ?? null};
  }

  _emit(r, type, extra = {}) {
    const event = {type, request_id: r.id, ...extra, metrics: this._snapshot(r)};
    if (type === 'network_complete' || type === 'complete') event.receipt = {...r.receipt};
    try { this.onEvent(event); } catch (_) { r.metrics.observer_errors = (r.metrics.observer_errors || 0) + 1; }
  }

  _snapshot(r) {
    const m = JSON.parse(JSON.stringify(r.metrics));
    // Both counts use the 24 kHz graph timeline, not a physical DAC sample rate.
    m.consumed_samples = m.rendered_samples = m.source_samples_rendered;
    m.first_render = m.first_rendered;
    m.first_nonzero = m.first_non_silent_rendered;
    return m;
  }
  _wake(r) { if (r.wake) { const wake = r.wake; r.wake = null; wake(); } }
  _isCurrent(r) { return this.active === r && !r.stopped && !r.error; }
  _check(r) { if (r.error) throw r.error; need(this._isCurrent(r), 'PLAYBACK_STOPPED'); }

  _renderStamp(frame) {
    const contextTime = frame / 24000;
    let device = null, mapping = null;
    if (typeof this.context.getOutputTimestamp === 'function') {
      const ts = this.context.getOutputTimestamp();
      if (Number.isFinite(ts.contextTime) && Number.isFinite(ts.performanceTime) && ts.performanceTime > 0) {
        mapping = {context_time_s: ts.contextTime, performance_ms: ts.performanceTime};
        device = ts.performanceTime + (contextTime - ts.contextTime) * 1000;
      }
    }
    return {context_frame: frame, context_time_s: contextTime, observed_perf_ms: performance.now(),
      estimated_output_perf_ms: device, output_timestamp_mapping: mapping};
  }

  _message(m) {
    const r = this.active;
    if (!r || !m || m.request_id !== r.id || m.serial !== r.serial) return;
    const keys = ['output_sample_rate', 'source_sample_rate', 'source_samples_rendered',
      'source_samples_queued', 'max_queue_source_samples', 'underrun_count', 'underrun_output_frames',
      'pending_starved_output_frames', 'final_wait_frames', 'stale_messages_rejected',
      'startup_wait_output_frames', 'first_pcm_context_frame'];
    for (const key of keys) if (Number.isFinite(m[key])) r.metrics[key] = m[key];
    if (typeof m.startup_released_by_end_input === 'boolean') {
      r.metrics.startup_released_by_end_input = m.startup_released_by_end_input;
    }
    if (m.type === 'first_rendered' || m.type === 'first_non_silent') {
      const key = m.type === 'first_rendered' ? 'first_rendered' : 'first_non_silent_rendered';
      r.metrics[key] = {...this._renderStamp(m.sample_context_frame), source_sample_offset: m.source_sample_offset};
      if (m.type === 'first_non_silent') r.metrics.non_silent_threshold_pcm_lsb = m.threshold_pcm_lsb;
    }
    if (m.type === 'drained') {
      r.metrics.playback_complete_perf_ms = performance.now();
      r.metrics.last_audio_context_frame = m.last_audio_context_frame;
      r.metrics.playback_end_rendered = Number.isSafeInteger(m.last_audio_context_frame)
        ? this._renderStamp(m.last_audio_context_frame + 1) : null;
      r.drained.resolve();
    }
    if (m.type === 'stopped') {
      r.metrics.playback_stopped_perf_ms = performance.now();
      r.metrics.stop_ack_context_frame = m.context_frame;
      r.metrics.stop_ack_rendered = this._renderStamp(m.context_frame);
      r.metrics.last_audio_context_frame = m.last_audio_context_frame;
      r.metrics.queue_cleared = m.queue_cleared === true && m.source_samples_queued === 0;
      if (!r.metrics.stop_ack_received && r.metrics.queue_cleared) r.metrics.flush_count += 1;
      r.metrics.stop_ack_received = true;
      r.stopAck.resolve();
    }
    this._wake(r);
    if (m.type === 'processor_error') this._fail(r, new PcmStreamError(m.code || 'AUDIO_PROCESSOR_FAILED'));
    else this._emit(r, m.type);
  }

  async _capacity(r, count) {
    while (r.sentSamples - (r.metrics.source_samples_rendered || 0) + count > PCM_STREAM_V1.maxQueueSamples) {
      this._check(r);
      await new Promise(resolve => {
        const timeout = setTimeout(() => { if (r.wake === wake) r.wake = null; resolve(); }, 1000);
        const wake = () => { clearTimeout(timeout); resolve(); };
        r.wake = wake;
      });
    }
    this._check(r);
  }

  async _startupFloor(r) {
    // The configured initial wait is credited while PCM is held in the main
    // thread. It is not imposed a second time after guard release.
    const remaining = this.initialBufferMs - (performance.now() - r.metrics.first_pcm_received_perf_ms);
    if (remaining > 0) {
      await new Promise(resolve => {
        const signal = r.controller.signal;
        const finish = () => { clearTimeout(timer); signal.removeEventListener('abort', finish); resolve(); };
        const timer = setTimeout(finish, remaining);
        signal.addEventListener('abort', finish, {once: true});
      });
    }
    this._check(r);
  }

  async _flushStaged(r, completed = false) {
    if (!r.staged.length) return;
    if (r.metrics.playback_release_perf_ms === null) {
      if (!completed && this.startupGuard) await this._startupFloor(r);
      r.metrics.playback_release_perf_ms = performance.now();
      r.metrics.startup_guard_hold_ms = r.metrics.playback_release_perf_ms - r.metrics.first_pcm_received_perf_ms;
      this._emit(r, 'startup_guard_released');
    }
    while (r.staged.length) {
      this._check(r);
      const chunk = r.staged[0];
      await this._capacity(r, chunk.sample_count);
      const bytes = r.integrity.slice(chunk.sample_offset * 2, (chunk.sample_offset + chunk.sample_count) * 2);
      r.sentSamples += chunk.sample_count;
      this._post(r, {type: 'audio', pcm: bytes.buffer, ...chunk}, [bytes.buffer]);
      r.staged.shift();
      r.stagedSamples -= chunk.sample_count;
      r.metrics.staged_samples = r.stagedSamples;
    }
  }

  async _guardAudio(r, m) {
    r.staged.push({sample_count: m.sample_count, sample_offset: m.sample_offset, seq: m.seq});
    r.stagedSamples += m.sample_count;
    r.metrics.staged_samples = r.stagedSamples;
    r.metrics.max_staged_samples = Math.max(r.metrics.max_staged_samples, r.stagedSamples);
    need(r.stagedSamples <= PCM_STREAM_V1.maxTotalSamples, 'STAGING_BOUND');
    r.audioRecords += 1;
    if (r.audioRecords === 1) r.firstChunkSamples = m.sample_count;
    if (r.guardMode === 'probing' && r.audioRecords >= 3) {
      const elapsedMs = performance.now() - r.metrics.first_pcm_received_perf_ms;
      const audioMs = (r.receivedSamples - r.firstChunkSamples) / 24;
      r.guardMode = audioMs < elapsedMs * STARTUP_GUARD_MIN_AUDIO_PER_WALL ? 'buffered_complete' : 'early';
      Object.assign(r.metrics, {startup_guard_mode: r.guardMode,
        startup_guard_reason: r.guardMode === 'buffered_complete'
          ? (audioMs < elapsedMs ? 'observed_producer_slower_than_realtime' : 'insufficient_observed_headroom')
          : 'observed_prefix_meets_headroom',
        startup_guard_decision_perf_ms: performance.now(), startup_guard_observed_wall_ms: elapsedMs,
        startup_guard_observed_audio_ms: audioMs, startup_guard_audio_per_wall: elapsedMs > 0 ? audioMs / elapsedMs : null,
        startup_guard_probe_records: r.audioRecords});
      this._emit(r, 'startup_guard_decided');
    }
    if (r.guardMode === 'early' || r.guardMode === 'disabled') await this._flushStaged(r);
  }

  _post(r, message, transfer = []) {
    this.node.port.postMessage({...message, request_id: r.id, serial: r.serial}, transfer);
  }

  _fail(r, error) {
    if (r.error || r.stopped) return;
    r.error = error;
    this._stopLocal(r, 'error');
  }

  _stopLocal(r, reason) {
    if (r.stopPromise) return r.stopPromise;
    r.stopped = true;
    r.integrity = null;
    r.staged = [];
    r.stagedSamples = 0;
    r.metrics.staged_samples = 0;
    r.metrics.cancel_reason = reason;
    r.metrics.cancel_requested_perf_ms = performance.now();
    this.gain.gain.cancelScheduledValues(this.context.currentTime);
    this.gain.gain.setValueAtTime(0, this.context.currentTime);
    r.metrics.cancel_gain_muted_context_time_s = this.context.currentTime;
    r.controller.abort();
    this._post(r, {type: 'stop'});
    this._wake(r);
    r.drained.resolve();
    r.stopPromise = (async () => {
      let timeout;
      await Promise.race([r.stopAck.promise, new Promise(resolve => { timeout = setTimeout(resolve, 1000); })]);
      clearTimeout(timeout);
      if (r.metrics.queue_cleared !== true) this.unconfirmedStop = true;
      r.metrics.status = r.error ? 'error' : reason === 'server_cancelled' ? 'cancelled' : 'stopped';
      this._emit(r, 'playback_stopped', {backend_cancelled: r.backendCancelled === true});
      return this._snapshot(r);
    })();
    return r.stopPromise;
  }

  stop(reason = 'manual') {
    this.intentSerial += 1;
    if (!this.active) return Promise.resolve({status: this.pendingStart ? 'stopped' : 'idle', queue_cleared: true});
    return this._stopLocal(this.active, reason);
  }

  async _record(r, text, validateStart) {
    this._check(r);
    need(text.length <= PCM_STREAM_V1.maxRecordChars, 'RECORD_TOO_LARGE');
    let m;
    try { m = JSON.parse(text); } catch (_) { throw new PcmStreamError('NDJSON_INVALID'); }
    need(m && typeof m === 'object' && !Array.isArray(m) && m.v === 1, 'ENVELOPE_INVALID');
    need(m.request_id === r.id, 'REQUEST_ID_MISMATCH');
    need(Number.isSafeInteger(m.seq) && m.seq === r.nextSeq, 'SEQ_DISCONTINUITY');
    need(!r.terminal, 'DATA_AFTER_TERMINAL');
    need(++r.records <= PCM_STREAM_V1.maxRecords, 'TOO_MANY_RECORDS');
    r.nextSeq += 1;
    if (m.type === 'error' || m.type === 'cancelled') {
      r.terminal = m.type;
      if (m.type === 'error') throw new PcmStreamError(typeof m.code === 'string' && /^[A-Z0-9_]{1,96}$/.test(m.code) ? m.code : 'SERVER_STREAM_ERROR');
      r.backendCancelled = true;
      r.metrics.backend_cancelled = true;
      await this._stopLocal(r, 'server_cancelled');
      return;
    }
    if (!r.started) {
      need(m.type === 'start' && m.seq === 0 && m.sample_rate === 24000 && m.channels === 1 &&
        m.encoding === 'pcm_s16le', 'START_INVALID');
      if (validateStart) await validateStart(m);
      this._check(r);
      for (const key of ['voice_id', 'reference_sha256', 'model_sha256']) {
        if (typeof m[key] === 'string' && m[key].length <= 100) r.receipt[key] = m[key];
      }
      if (typeof m.audio_cache_hit === 'boolean') r.receipt.audio_cache_hit = m.audio_cache_hit;
      r.started = true;
      r.metrics.start_received_perf_ms = performance.now();
      this.gain.gain.setValueAtTime(1, this.context.currentTime);
      this._emit(r, 'start');
      return;
    }
    if (m.type === 'audio') {
      need(Number.isInteger(m.sample_count) && m.sample_count > 0 && m.sample_count <= 24000 &&
        m.sample_offset === r.receivedSamples && r.receivedSamples + m.sample_count <= 360000, 'AUDIO_BOUNDS_INVALID');
      need(typeof m.pcm_base64 === 'string' && m.pcm_base64.length <= 64000 && B64.test(m.pcm_base64), 'PCM_BASE64_INVALID');
      let binary;
      try { binary = atob(m.pcm_base64); } catch (_) { throw new PcmStreamError('PCM_BASE64_INVALID'); }
      need(binary.length === m.sample_count * 2, 'PCM_LENGTH_INVALID');
      const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
      if (r.metrics.first_pcm_received_perf_ms === null) r.metrics.first_pcm_received_perf_ms = performance.now();
      // One bounded integrity/staging allocation; held chunks are metadata,
      // not a second copy of PCM. Worklet playback remains bounded to 2 s.
      r.integrity.set(bytes, m.sample_offset * 2);
      r.receivedSamples += m.sample_count;
      r.metrics.source_samples_received = r.receivedSamples;
      await this._guardAudio(r, m);
      return;
    }
    need(m.type === 'complete', 'EVENT_TYPE_INVALID');
    need(Number.isInteger(m.total_samples) && m.total_samples > 0 && m.total_samples === r.receivedSamples &&
      m.finish_reason === 'eos' && typeof m.pcm_sha256 === 'string' && SHA.test(m.pcm_sha256), 'COMPLETE_INVALID');
    if (m.duration_s !== undefined) need(Number.isFinite(m.duration_s) &&
      Math.abs(m.duration_s - m.total_samples / 24000) <= 1 / 24000, 'DURATION_INVALID');
    r.terminal = 'complete';
    r.metrics.complete_received_perf_ms = performance.now();
    const digest = await crypto.subtle.digest('SHA-256', r.integrity.subarray(0, m.total_samples * 2));
    this._check(r);
    const hex = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
    need(hex === m.pcm_sha256, 'PCM_HASH_MISMATCH');
    r.metrics.pcm_sha256 = hex;
    r.metrics.hash_verified = true;
    r.metrics.total_samples = m.total_samples;
    r.metrics.finish_reason = m.finish_reason;
    Object.assign(r.receipt, {finish_reason: m.finish_reason, total_samples: m.total_samples,
      pcm_sha256: hex, duration_s: m.total_samples / 24000});
    for (const key of ['generation_s', 'first_pcm_s', 'parent_first_pcm_s',
      'native_generation_returned_s', 'server_peak_queued_samples', 'worker_pid']) {
      if (Number.isFinite(m[key]) && m[key] >= 0) r.receipt[key] = m[key];
    }
    // FILETIME exceeds JS integer precision; it is never converted to Number.
    if (typeof m.worker_create_filetime === 'string' && /^\d{1,32}$/.test(m.worker_create_filetime)) {
      r.receipt.worker_create_filetime = m.worker_create_filetime;
    }
    this._emit(r, 'network_complete');
    if (r.guardMode === 'probing') {
      r.guardMode = 'buffered_complete';
      Object.assign(r.metrics, {startup_guard_mode: r.guardMode,
        startup_guard_reason: 'complete_before_three_pcm_records',
        startup_guard_decision_perf_ms: performance.now(), startup_guard_probe_records: r.audioRecords});
      this._emit(r, 'startup_guard_decided');
    }
    await this._flushStaged(r, true);
    this._post(r, {type: 'end_input', total_samples: m.total_samples});
    r.integrity = null;
  }

  async play({endpoint, body, requestId, headers = {}, validateStart = null, requestStartedPerfMs = null}) {
    const enteredAt = performance.now();
    need(requestStartedPerfMs === null || (Number.isFinite(requestStartedPerfMs) &&
      requestStartedPerfMs >= 0 && requestStartedPerfMs <= enteredAt), 'REQUEST_CLOCK_INVALID');
    need(UUID.test(requestId), 'REQUEST_UUID_INVALID');
    const url = speechURL(endpoint);
    const guestToken = this.getGuestToken();
    need(typeof guestToken === 'string' && /^[A-Za-z0-9_-]{32,512}$/.test(guestToken), 'GUEST_SESSION_REQUIRED');
    need(body && typeof body === 'object' && !Array.isArray(body) && body.request_id === requestId, 'REQUEST_BODY_INVALID');
    const payload = JSON.stringify(body);
    need(payload.length <= 4096, 'REQUEST_BODY_TOO_LARGE');
    const authHeaders = new Headers(headers);
    // A public, short-lived guest token; never the private voice-worker secret.
    authHeaders.set('Authorization', 'Bearer ' + guestToken);
    authHeaders.set('Content-Type', 'application/json');
    authHeaders.set('Accept', 'application/x-ndjson');
    need(!this.pendingStart, 'PLAYER_START_PENDING');
    const intent = ++this.intentSerial;
    this.pendingStart = true;
    try {
      if (this.active) await this._stopLocal(this.active, 'superseded');
      await this.prepare();
      need(intent === this.intentSerial, 'PLAYBACK_STOPPED');
    }
    finally { this.pendingStart = false; }
    const r = {id: requestId, serial: ++this.serial, controller: new AbortController(),
      started: false, stopped: false, error: null, terminal: null, nextSeq: 0, receipt: {},
      receivedSamples: 0, sentSamples: 0, records: 0,
      integrity: new Uint8Array(PCM_STREAM_V1.maxTotalSamples * 2), staged: [], stagedSamples: 0,
      audioRecords: 0, firstChunkSamples: 0, guardMode: this.startupGuard ? 'probing' : 'disabled', wake: null,
      drained: deferred(), stopAck: deferred(), stopPromise: null, backendCancelled: false,
      metrics: {request_id: requestId, status: 'receiving', request_started_perf_ms: requestStartedPerfMs ?? enteredAt,
        stream_fetch_started_perf_ms: performance.now(),
        first_pcm_received_perf_ms: null, first_rendered: null, first_non_silent_rendered: null,
        complete_received_perf_ms: null, playback_complete_perf_ms: null,
        cancel_requested_perf_ms: null, playback_stopped_perf_ms: null,
        source_sample_rate: 24000, output_sample_rate: this.context.sampleRate,
        source_samples_received: 0, source_samples_rendered: 0, source_samples_queued: 0,
        max_queue_source_samples: 0, underrun_count: 0, underrun_output_frames: 0,
        initial_buffer_ms: this.initialBufferMs, prebuffer_samples: this.prebufferSamples,
        startup_guard_enabled: this.startupGuard, startup_guard_mode: this.startupGuard ? 'probing' : 'disabled',
        startup_guard_reason: null, startup_guard_decision_perf_ms: null,
        startup_guard_observed_wall_ms: null, startup_guard_observed_audio_ms: null,
        startup_guard_audio_per_wall: null, startup_guard_probe_records: 0,
        startup_guard_min_audio_per_wall: STARTUP_GUARD_MIN_AUDIO_PER_WALL,
        startup_guard_is_future_speed_guarantee: false,
        playback_release_perf_ms: null, startup_guard_hold_ms: null,
        staged_samples: 0, max_staged_samples: 0, main_pcm_capacity_bytes: PCM_STREAM_V1.maxTotalSamples * 2,
        initial_buffer_wait_location: this.startupGuard ? 'main_startup_guard' : 'worklet',
        startup_wait_output_frames: 0, first_pcm_context_frame: null, startup_released_by_end_input: false,
        pending_starved_output_frames: 0, final_wait_frames: 0, stale_messages_rejected: 0,
        hash_verified: false, queue_cleared: false, flush_count: 0, stop_ack_received: false, backend_cancelled: false,
        acoustic_latency_measured: false}};
    this.active = r;
    // Reserve a silent worklet scope before fetch, so stop during admission or
    // header validation still has a matching, explicit queue-clear ACK.
    this._post(r, {type: 'begin', prebuffer_samples: this.prebufferSamples,
      initial_buffer_ms: this.startupGuard ? 0 : this.initialBufferMs});
    const timeout = setTimeout(() => this._fail(r, new PcmStreamError('STREAM_TIMEOUT')), 60000);
    let reader;
    try {
      const response = await fetch(url, {method: 'POST', headers: authHeaders, body: payload,
        credentials: 'omit', mode: 'cors', redirect: 'error', cache: 'no-store',
        referrerPolicy: 'no-referrer', signal: r.controller.signal});
      this._check(r);
      if (!response.ok) throw new PcmStreamError('HTTP_ERROR', response.status);
      need((response.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase() === 'application/x-ndjson', 'CONTENT_TYPE_INVALID');
      need(response.body, 'RESPONSE_STREAM_UNAVAILABLE');
      reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8', {fatal: true});
      let pending = '', wireBytes = 0;
      for (;;) {
        this._check(r);
        const {done, value} = await reader.read();
        this._check(r);
        if (done) { pending += decoder.decode(); break; }
        wireBytes += value.byteLength;
        need(wireBytes <= PCM_STREAM_V1.maxBodyBytes, 'BODY_TOO_LARGE');
        pending += decoder.decode(value, {stream: true});
        let lineEnd;
        while ((lineEnd = pending.indexOf('\n')) >= 0) {
          const line = pending.slice(0, lineEnd).replace(/\r$/, '');
          pending = pending.slice(lineEnd + 1);
          need(line.trim().length > 0, 'EMPTY_NDJSON_RECORD');
          await this._record(r, line, validateStart);
          if (r.stopped) break;
        }
        if (r.stopped) break;
        need(pending.length <= PCM_STREAM_V1.maxRecordChars, 'RECORD_TOO_LARGE');
      }
      if (r.stopped) { await r.stopPromise; return {status: r.metrics.status, metrics: this._snapshot(r)}; }
      if (pending.trim()) await this._record(r, pending.replace(/\r$/, ''), validateStart);
      need(r.terminal === 'complete' && r.metrics.hash_verified, 'MISSING_TERMINAL');
      await r.drained.promise;
      this._check(r);
      need(r.metrics.source_samples_rendered === r.receivedSamples && r.metrics.source_samples_queued === 0, 'PLAYBACK_COUNT_MISMATCH');
      r.metrics.status = 'complete';
      r.metrics.queue_cleared = true;
      this._emit(r, 'complete');
      return {status: 'complete', metrics: this._snapshot(r)};
    } catch (error) {
      if (r.stopped && !r.error) {
        await r.stopPromise;
        return {status: r.metrics.status, metrics: this._snapshot(r)};
      }
      const failure = r.error || (error instanceof PcmStreamError ? error : new PcmStreamError('STREAM_READ_FAILED'));
      r.error = failure;
      await this._stopLocal(r, 'error');
      r.metrics.error_code = failure.code;
      this._emit(r, 'error', {code: failure.code, status: failure.status});
      failure.metrics = this._snapshot(r);
      throw failure;
    } finally {
      clearTimeout(timeout);
      if (reader) { try { await reader.cancel(); } catch (_) {} }
      r.integrity = null;
      r.staged = [];
      this.lastMetrics = this._snapshot(r);
      if (this.active === r) this.active = null;
    }
  }

  async dispose() {
    await this.stop('disposed');
    this.disposed = true;
    if (this.node) { this.node.port.close(); this.node.disconnect(); }
    if (this.gain) this.gain.disconnect();
    if (this.context && this.context.state !== 'closed') await this.context.close();
    this.context = this.node = this.gain = this.preparing = null;
  }
}


