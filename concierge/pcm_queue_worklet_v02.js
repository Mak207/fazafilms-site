/* Native 24 kHz mono PCM queue. Every request has an acknowledged flush. */
class ConciergePcmQueueV2 extends AudioWorkletProcessor {
  constructor() {
    super();
    this.run = null;
    this.port.onmessage = event => this.receive(event.data);
  }

  snapshot(type, extra = {}) {
    const r = this.run;
    if (!r) return;
    this.port.postMessage({type, request_id: r.id, serial: r.serial,
      output_sample_rate: sampleRate, source_sample_rate: 24000,
      source_samples_received: r.received, source_samples_rendered: r.rendered,
      source_samples_queued: r.queued, max_queue_source_samples: r.maxQueued,
      underrun_count: r.underruns, underrun_output_frames: r.missing,
      pending_starved_output_frames: r.pendingMissing, final_wait_frames: r.finalWait,
      startup_wait_output_frames: r.startupWait, first_pcm_context_frame: r.firstPcmFrame,
      startup_released_by_end_input: r.startupReleasedByEnd,
      stale_messages_rejected: r.stale, context_frame: currentFrame, ...extra});
  }

  fail(code) {
    if (!this.run) return;
    this.run.queue = [];
    this.run.queued = 0;
    this.run.active = false;
    this.snapshot('processor_error', {code});
  }

  receive(m) {
    if (!m || typeof m !== 'object') return;
    if (m.type === 'begin') {
      const initialMs = m.initial_buffer_ms ?? 0;
      if (sampleRate !== 24000 || !Number.isSafeInteger(m.serial) ||
          !Number.isInteger(m.prebuffer_samples) || m.prebuffer_samples < 0 ||
          m.prebuffer_samples > 12000 || !Number.isInteger(initialMs) || initialMs < 0 ||
          initialMs > 1000 || typeof m.request_id !== 'string') {
        this.port.postMessage({type: 'processor_error', request_id: m.request_id,
          serial: m.serial, code: 'WORKLET_BEGIN_INVALID'});
        return;
      }
      if (this.run && this.run.active) {
        this.fail('WORKLET_OVERLAPPING_REQUEST');
        return;
      }
      this.run = {id: m.request_id, serial: m.serial, active: true,
        queue: [], head: 0, queued: 0, received: 0, rendered: 0, maxQueued: 0,
        expectedSeq: 1, ended: false, started: false, drained: false,
        prebuffer: m.prebuffer_samples, firstRendered: false, firstNonSilent: false,
        initialFrames: initialMs * 24, firstPcmFrame: null, startupWait: 0, startupReleasedByEnd: false,
        underruns: 0, missing: 0, pendingMissing: 0, pendingStart: null,
        finalWait: 0, stale: 0, lastReportFrame: currentFrame, lastAudioFrame: null};
      this.snapshot('begun');
      return;
    }
    const r = this.run;
    if (!r) return;
    if (m.request_id !== r.id || m.serial !== r.serial) {
      r.stale += 1;
      this.snapshot('stale_rejected');
      return;
    }
    if (m.type === 'stop') {
      r.queue = [];
      r.head = 0;
      r.queued = 0;
      r.active = false;
      this.snapshot('stopped', {queue_cleared: true, last_audio_context_frame: r.lastAudioFrame});
      return;
    }
    if (!r.active) {
      r.stale += 1;
      this.snapshot('stale_rejected');
      return;
    }
    if (m.type === 'audio') {
      if (r.ended || m.seq !== r.expectedSeq || m.sample_offset !== r.received ||
          !Number.isInteger(m.sample_count) || m.sample_count < 1 || m.sample_count > 24000 ||
          !(m.pcm instanceof ArrayBuffer) || m.pcm.byteLength !== m.sample_count * 2 ||
          r.received + m.sample_count > 360000 || r.queued + m.sample_count > 48000) {
        this.fail('WORKLET_AUDIO_INVALID');
        return;
      }
      r.expectedSeq += 1;
      if (r.firstPcmFrame === null) r.firstPcmFrame = currentFrame;
      r.queue.push({data: new DataView(m.pcm), position: 0, count: m.sample_count});
      r.received += m.sample_count;
      r.queued += m.sample_count;
      r.maxQueued = Math.max(r.maxQueued, r.queued);
      this.snapshot('queued');
      return;
    }
    if (m.type === 'end_input') {
      if (r.ended || m.total_samples !== r.received) {
        this.fail('WORKLET_END_INVALID');
        return;
      }
      r.ended = true;
      // Silence after the last known PCM is not a recovered gap inside speech.
      // Missing terminal remains a transport failure in the main thread.
      if (r.queued === 0) {
        r.finalWait += r.pendingMissing;
        r.pendingMissing = 0;
        r.pendingStart = null;
      }
      this.snapshot('input_ended');
    }
  }

  process(_inputs, outputs) {
    const out = outputs[0] && outputs[0][0];
    if (!out) return true;
    out.fill(0);
    const r = this.run;
    if (!r || !r.active || r.drained) return true;
    if (!r.started) {
      if (!r.queued) return true;
      // Initial jitter reserve is measured from actual worklet PCM arrival.
      // It applies only before the first source sample; later starvation is unchanged.
      r.startupWait = currentFrame - r.firstPcmFrame;
      const bufferReady = r.queued >= r.prebuffer && r.startupWait >= r.initialFrames;
      if (!bufferReady && !r.ended) return true;
      r.startupReleasedByEnd = !bufferReady && r.ended;
      r.started = true;
    }
    let i = 0;
    while (i < out.length && r.queued > 0) {
      if (r.pendingMissing) {
        const missing = r.pendingMissing, from = r.pendingStart;
        r.underruns += 1;
        r.missing += missing;
        r.pendingMissing = 0;
        r.pendingStart = null;
        this.snapshot('underrun_recovered', {missing_frames: missing,
          from_context_frame: from, to_context_frame: currentFrame + i});
      }
      const chunk = r.queue[r.head];
      const n = Math.min(out.length - i, chunk.count - chunk.position);
      if (!r.firstRendered) {
        r.firstRendered = true;
        this.snapshot('first_rendered', {sample_context_frame: currentFrame + i,
          source_sample_offset: r.rendered});
      }
      for (let j = 0; j < n; j++) {
        const pcm = chunk.data.getInt16((chunk.position + j) * 2, true);
        out[i + j] = pcm / 32768;
        if (!r.firstNonSilent && pcm !== 0) {
          r.firstNonSilent = true;
          this.snapshot('first_non_silent', {sample_context_frame: currentFrame + i + j,
            source_sample_offset: r.rendered + j, threshold_pcm_lsb: 1});
        }
      }
      chunk.position += n;
      r.rendered += n;
      r.queued -= n;
      i += n;
      r.lastAudioFrame = currentFrame + i - 1;
      if (chunk.position === chunk.count) {
        r.queue[r.head] = null;
        r.head += 1;
        if (r.head === r.queue.length) { r.queue = []; r.head = 0; }
      }
    }
    if (!r.queued && r.ended) {
      r.drained = true;
      r.active = false;
      this.snapshot('drained', {last_audio_context_frame: r.lastAudioFrame});
    } else if (i < out.length) {
      if (!r.pendingMissing) r.pendingStart = currentFrame + i;
      r.pendingMissing += out.length - i;
    }
    if (currentFrame - r.lastReportFrame >= sampleRate / 20) {
      r.lastReportFrame = currentFrame;
      this.snapshot('telemetry');
    }
    return true;
  }
}

registerProcessor('concierge-pcm-queue-v2', ConciergePcmQueueV2);


