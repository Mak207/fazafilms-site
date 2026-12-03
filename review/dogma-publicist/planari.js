/* Planari for the existing Publicist K6 apartment dialog. No catalogue data is rewritten. */
(() => {
  'use strict';
  if (window.PublicistK6Planari) return;
  const ORIGIN = 'https://planari.ru';
  const ENGINE = ORIGIN + '/flat/dogma/';
  const REGISTRY = ENGINE + 'api/templates';
  const CHANNEL = 'planari-dogma';
  const DESIGN_KEY = 'publicist-corpus6-planari-designs-v1';
  const SESSION_KEY = 'dogma-planari-session-v1';
  const ID = /^[1-9][0-9]{0,9}$/;
  const TOKEN = /^[A-Za-z0-9_-]{32,256}$/;
  const LABEL = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
  const $ = selector => document.querySelector(selector);
  const uuid = () => crypto.randomUUID();
  let api, entry, shell, frame, nativeContent, initialized = false;
  let active = null, templates = new Map(), registryPromise, registryChecked = 0;
  let memorySession = null, storageBlocked = false, remembered = {};
  let autoSaveTimer, requestTimer, phaseTimer, routeTimer, retiring = false;

  function readStorage() {
    try {
      const session = localStorage.getItem(SESSION_KEY);
      if (session && TOKEN.test(session)) memorySession = session;
      const value = JSON.parse(localStorage.getItem(DESIGN_KEY) || '{}');
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        for (const [id, design] of Object.entries(value)) {
          if (ID.test(id) && design && validDesignId(design.designId) && LABEL.test(design.templateId || '') && validRevision(design.templateRevision)) remembered[id] = design;
        }
      }
    } catch (_) { storageBlocked = true; }
  }
  function validDesignId(value) { return typeof value === 'string' && LABEL.test(value); }
  function validRevision(value) { return (typeof value === 'string' && LABEL.test(value)) || (Number.isSafeInteger(value) && value >= 1); }
  function sameRevision(a, b) { return String(a) === String(b); }
  function selectedId() { return api?.state.selected ? String(api.state.selected.id) : null; }
  function apartment(id) { return api?.apartments().find(item => String(item.id) === String(id)); }
  function currentTemplate(id) { return templates.get(String(id)); }
  function rememberedDesign(id, template) {
    const saved = remembered[String(id)];
    return saved && saved.templateId === template?.templateId && sameRevision(saved.templateRevision, template?.templateRevision) ? saved : null;
  }
  function storeSession(value) {
    if (!TOKEN.test(value || '')) return;
    memorySession = value;
    try { localStorage.setItem(SESSION_KEY, value); } catch (_) { storageBlocked = true; }
  }
  function rememberDesign(payload) {
    remembered[payload.apartmentId] = { designId: payload.designId, revision: payload.revision, templateId: payload.templateId, templateRevision: payload.templateRevision, savedAt: new Date().toISOString() };
    try { localStorage.setItem(DESIGN_KEY, JSON.stringify(remembered)); } catch (_) { storageBlocked = true; }
    updateEntry();
  }
  function registryMapping(data) {
    if (!data || data.schemaVersion !== 1 || !Array.isArray(data.templates) || data.templates.length > 2000) throw new Error('Invalid template registry');
    const result = new Map(), ambiguous = new Set();
    for (const item of data.templates) {
      if (!item || item.status !== 'ready' || item.prepared !== true || !LABEL.test(item.templateId || '') || !validRevision(item.templateRevision) || !Array.isArray(item.apartmentIds)) continue;
      for (const id of item.apartmentIds) {
        if (typeof id !== 'string' || !ID.test(id) || !apartment(id) || ambiguous.has(id)) continue;
        if (result.has(id)) { result.delete(id); ambiguous.add(id); continue; }
        result.set(id, { templateId: item.templateId, templateRevision: item.templateRevision, title: typeof item.title === 'string' ? item.title.slice(0,160) : '' });
      }
    }
    return result;
  }
  async function refreshTemplates(force = false) {
    if (registryPromise) return registryPromise;
    if (!force && registryChecked && Date.now() - registryChecked < 60000) return templates;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    registryPromise = (async () => {
      try {
        const response = await fetch(REGISTRY, { mode: 'cors', credentials: 'omit', cache: 'no-store', redirect: 'error', signal: controller.signal });
        if (!response.ok) throw new Error('Registry unavailable');
        const raw = await response.text();
        if (raw.length > 1024 * 1024) throw new Error('Registry too large');
        templates = registryMapping(JSON.parse(raw));
        registryChecked = Date.now();
      } catch (_) {
        // A stale or unreachable registry must not advertise an unverified apartment.
        templates = new Map(); registryChecked = 0;
      } finally { clearTimeout(timeout); registryPromise = null; updateEntry(); }
      return templates;
    })();
    return registryPromise;
  }
  function updateEntry() {
    if (!entry || !api) return;
    const id = selectedId(), template = currentTemplate(id), saved = rememberedDesign(id, template);
    entry.hidden = !template;
    entry.querySelector('button').textContent = saved ? 'Продолжить мой интерьер' : 'Обустроить квартиру';
    entry.querySelector('p').textContent = saved ? 'Ваш вариант сохранён. Продолжите с того места, где остановились.' : 'Расставьте мебель на подготовленной планировке и сохраните свой вариант.';
  }
  function makeShell() {
    if (shell) return;
    shell = document.createElement('section');
    shell.id = 'k6-planari'; shell.className = 'k6-planari'; shell.hidden = true;
    shell.setAttribute('aria-labelledby', 'k6-planari-title');
    shell.innerHTML = `<header class="k6-planari-header"><button type="button" class="k6-planari-back" data-planari-action="back">К квартире</button><div class="k6-planari-heading"><p id="k6-planari-caption">Публицист · Корпус 6</p><h2 id="k6-planari-title">Мой интерьер</h2><p id="k6-planari-status" role="status" aria-live="polite"></p></div><div class="k6-planari-actions"><button type="button" data-planari-action="save" class="k6-planari-save">Сохранить</button><button type="button" data-planari-action="share">Поделиться</button><button type="button" data-planari-action="manager">Обсудить с менеджером</button></div><div id="k6-planari-concierge-slot"></div></header><div class="k6-planari-workspace"><div id="k6-planari-frame-host"></div><div id="k6-planari-loading" class="k6-planari-loading" role="status"><span class="k6-planari-spinner" aria-hidden="true"></span><p>Открываем вашу планировку…</p></div><div id="k6-planari-error" class="k6-planari-notice" role="alert" hidden><p></p><div><button type="button" data-planari-action="retry">Повторить</button><button type="button" data-planari-action="new" hidden>Начать новый вариант</button><a href="https://planari.ru/flat/dogma/" target="_blank" rel="noopener noreferrer" data-planari-session-link hidden>Открыть Planari отдельно</a><button type="button" data-planari-action="discard" hidden>Выйти без сохранения</button></div></div><section id="k6-planari-sheet" class="k6-planari-sheet" aria-labelledby="k6-planari-sheet-title" hidden><div class="k6-planari-sheet-heading"><h3 id="k6-planari-sheet-title"></h3><button type="button" data-planari-action="sheet-close" aria-label="Закрыть">×</button></div><p id="k6-planari-sheet-help"></p><textarea id="k6-planari-share-text" readonly rows="5" aria-label="Ссылка или сообщение"></textarea><div class="k6-planari-sheet-actions"><button type="button" data-planari-action="copy">Скопировать</button><button type="button" data-planari-action="native-share" hidden>Поделиться через…</button><a id="k6-planari-manager-email" hidden>Написать на email</a><a id="k6-planari-official" target="_blank" rel="noopener noreferrer" hidden>Карточка DOGMA</a></div><p id="k6-planari-copy-status" role="status"></p></section></div><footer class="k6-planari-footer"><span id="k6-planari-readonly">Личный вариант интерьера</span><span>Planari</span></footer>`;
    $('#flat-dialog').append(shell);
    shell.addEventListener('click', event => {
      const button = event.target.closest('[data-planari-action]');
      if (!button || !shell.contains(button) || button.disabled) return;
      const action = button.dataset.planariAction;
      if (action === 'back') requestExit();
      else if (action === 'save') requestSave();
      else if (action === 'share' || action === 'manager') requestShare(action);
      else if (action === 'retry') retry();
      else if (action === 'new') loadEditor(true);
      else if (action === 'discard') exitEditor();
      else if (action === 'sheet-close') hideSheet();
      else if (action === 'copy') copyShare();
      else if (action === 'native-share') nativeShare();
    });
  }
  function context() {
    if (!active) return null;
    return { apartmentId: active.apartmentId, templateId: active.templateId, templateRevision: active.templateRevision, designId: active.designId, revision: active.revision, readOnly: active.readOnly, dirty: active.dirty, status: active.phase };
  }
  function announceContext() { window.dispatchEvent(new CustomEvent('k6:planari-state', { detail: context() })); }
  function setStatus(message) { if (shell) $('#k6-planari-status').textContent = message; }
  function updateControls() {
    if (!active || !shell) return;
    const loaded = active.phase === 'loaded', busy = !!active.pending;
    shell.querySelector('[data-planari-action="save"]').hidden = active.readOnly;
    shell.querySelector('[data-planari-action="save"]').disabled = !loaded || busy;
    for (const name of ['share', 'manager']) shell.querySelector(`[data-planari-action="${name}"]`).disabled = !loaded || busy;
    $('#k6-planari-readonly').textContent = active.readOnly ? 'Просмотр опубликованного варианта · без редактирования' : 'Личный вариант интерьера';
    announceContext();
  }
  function errorMessage(code) {
    return {
      DESIGN_NOT_FOUND_OR_FORBIDDEN: 'Этот вариант недоступен в текущем браузере. Можно начать новый, сохранив прежний вариант без изменений.',
      REVISION_CONFLICT: 'Вариант изменён в другом окне. Текущие правки остаются здесь; сохранённая версия не перезаписана.',
      SESSION_REQUIRED: 'Браузер не разрешил сохранить вариант. Откройте Planari отдельно и повторите сохранение.',
      TEMPLATE_NOT_READY: 'Планировка этой квартиры ещё не подготовлена для редактора.',
      TEMPLATE_REVISION_MISMATCH: 'Подготовленная планировка обновилась. Вернитесь к квартире и откройте редактор снова.',
      SHARE_NOT_FOUND: 'Ссылка на интерьер недоступна или срок её действия закончился.',
      READ_ONLY: 'Этот интерьер открыт только для просмотра.',
      SAVE_TIMEOUT: 'Подтверждение сохранения не получено. Ваши правки остаются открыты — повторите сохранение.',
      ENGINE_TIMEOUT: 'Редактор не ответил. Можно повторить подключение или вернуться к квартире.'
    }[code] || 'Не удалось выполнить действие. Ваши правки остаются в открытом редакторе.';
  }
  function showError(code, retryable = true) {
    if (!active) return;
    clearTimeout(requestTimer); clearTimeout(autoSaveTimer); clearTimeout(phaseTimer);
    active.pending = null; active.lastError = code;
    if (active.phase !== 'loaded') active.phase = 'error';
    const box = $('#k6-planari-error'); box.hidden = false;
    box.querySelector('p').textContent = errorMessage(code);
    box.querySelector('[data-planari-action="retry"]').hidden = !retryable || code === 'REVISION_CONFLICT';
    box.querySelector('[data-planari-action="new"]').hidden = code !== 'DESIGN_NOT_FOUND_OR_FORBIDDEN';
    box.querySelector('[data-planari-session-link]').hidden = code !== 'SESSION_REQUIRED';
    box.querySelector('[data-planari-action="discard"]').hidden = !active.dirty && !active.exitRequested;
    $('#k6-planari-loading').hidden = true;
    setStatus(active.dirty ? 'Есть несохранённые изменения' : 'Действие не завершено'); updateControls();
  }
  function clearError() { $('#k6-planari-error').hidden = true; if (active) active.lastError = null; }
  function send(type, payload = {}, requestId = uuid()) {
    if (!frame?.contentWindow || !active) return null;
    frame.contentWindow.postMessage({ channel: CHANNEL, version: 1, type, requestId, payload }, ORIGIN);
    return requestId;
  }
  function captureNative() {
    const state = api.state;
    const controls = [...document.querySelectorAll('#filter-form input, #filter-form select, #sort-order')].map(node => ({ node, value: node.value, checked: node.checked }));
    return { url: location.href, historyState: history.state, controls, selected: state.selected, rooms: new Set(state.rooms), sharedIds: state.sharedIds ? new Set(state.sharedIds) : null, limit: state.limit, mode: state.mode, planMode: state.planMode, onlyFavorites: state.onlyFavorites, onlyDiscount: state.onlyDiscount, budgetMode: state.budgetMode, scrollX: window.scrollX, scrollY: window.scrollY, dialogScroll: $('#flat-dialog').scrollTop, focus: document.activeElement };
  }
  function routeWithoutEditor(url = location.href) {
    const result = new URL(url);
    for (const key of ['editor', 'design', 'dogmaShare']) if (result.searchParams.has(key)) result.searchParams.delete(key);
    return result;
  }
  function editorURL() {
    const url = new URL(active.snapshot.url);
    if (active.readOnly) { url.searchParams.set('dogmaShare', active.shareToken); url.searchParams.delete('editor'); url.searchParams.delete('design'); }
    else { url.searchParams.set('editor', 'planari'); if (active.designId) url.searchParams.set('design', active.designId); else url.searchParams.delete('design'); }
    if (active.apartmentId) url.hash = 'flat' + active.apartmentId;
    return url;
  }
  function setEditorURL(push) {
    if (!active) return;
    const value = { ...(history.state && typeof history.state === 'object' ? history.state : {}), k6Planari: active.key };
    history[push ? 'pushState' : 'replaceState'](value, '', editorURL().href);
  }
  function openFrame() {
    const host = $('#k6-planari-frame-host'); host.replaceChildren();
    frame = document.createElement('iframe'); frame.title = 'Planari — интерьер выбранной квартиры';
    frame.className = 'k6-planari-frame'; frame.referrerPolicy = 'no-referrer';
    frame.setAttribute('allow', 'fullscreen'); frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-downloads allow-popups allow-popups-to-escape-sandbox');
    const source = new URL(ENGINE); source.searchParams.set('parentOrigin', location.origin); frame.src = source.href;
    host.append(frame); active.phase = 'connecting'; active.pending = null;
    $('#k6-planari-loading').hidden = false;
    clearTimeout(phaseTimer); phaseTimer = setTimeout(() => showError('ENGINE_TIMEOUT'), 20000);
    updateControls();
  }
  function showEditor() {
    makeShell(); const dialog = $('#flat-dialog'); nativeContent = dialog.querySelector('.flat-dialog-content');
    nativeContent.hidden = true; nativeContent.inert = true;
    shell.hidden = false; dialog.classList.add('k6-planari-open'); dialog.setAttribute('aria-labelledby', 'k6-planari-title');
    if (!dialog.open) dialog.showModal(); document.body.classList.add('dialog-open');
    $('#k6-planari-title').textContent = active.apartment ? `Квартира № ${active.apartment.number} · ${api.number.format(active.apartment.area)} м²` : 'Интерьер квартиры';
    $('#k6-planari-caption').textContent = active.readOnly ? 'Публицист · Корпус 6 · просмотр' : 'Публицист · Корпус 6 · мой интерьер';
    const dock = $('#k6-concierge'); if (dock) $('#k6-planari-concierge-slot').append(dock);
    setStatus('Загружаем редактор…'); clearError(); hideSheet(); openFrame();
    shell.querySelector('[data-planari-action="back"]').focus({ preventScroll: true });
  }
  async function openForApartment(id, options = {}) {
    if (!api || active) return false;
    await refreshTemplates();
    if (active) return false;
    const a = apartment(id), template = currentTemplate(id);
    if (!a || !template) { api.announce('Редактор доступен только для подготовленных планировок.'); return false; }
    if (selectedId() !== String(id)) api.openFlat(Number(id));
    const snapshot = captureNative(); snapshot.url = routeWithoutEditor(snapshot.url).href;
    const previous = rememberedDesign(id, template);
    const routeDesign = options.designId && validDesignId(options.designId) ? options.designId : null;
    active = { key: uuid(), snapshot, apartment: a, apartmentId: String(a.id), ...template, designId: routeDesign || previous?.designId || null, revision: previous?.revision || null, readOnly: false, shareToken: null, dirty: false, dirtyEpoch: 0, pending: null, phase: 'connecting', ownHistory: !options.fromRoute, exitRequested: false, afterSave: null };
    setEditorURL(!options.fromRoute); showEditor(); return true;
  }
  function openShared(token) {
    if (!api || active || !TOKEN.test(token || '')) return false;
    const snapshot = captureNative(); snapshot.url = routeWithoutEditor(snapshot.url).href;
    active = { key: uuid(), snapshot, apartment: null, apartmentId: null, templateId: null, templateRevision: null, designId: null, revision: null, readOnly: true, shareToken: token, dirty: false, dirtyEpoch: 0, pending: null, phase: 'connecting', ownHistory: false, exitRequested: false };
    setEditorURL(false); showEditor(); return true;
  }
  function loadEditor(newDesign = false) {
    if (!active) return;
    clearTimeout(requestTimer); clearError(); active.lastError = null;
    const payload = active.readOnly ? { shareToken: active.shareToken, view: '3d' } : { apartmentId: active.apartmentId, templateId: active.templateId, templateRevision: active.templateRevision, view: '3d' };
    if (!active.readOnly) { if (active.designId && !newDesign) payload.designId = active.designId; if (memorySession) payload.sessionToken = memorySession; }
    if (newDesign) { active.designId = null; active.revision = null; active.dirty = false; active.shareUrl = null; }
    const requestId = uuid(); active.pending = { type: 'load', requestId }; active.phase = 'loading';
    send('load', payload, requestId); setStatus('Открываем планировку…');
    requestTimer = setTimeout(() => showError('ENGINE_TIMEOUT'), 20000); updateControls();
  }
  function payloadMatches(payload) {
    return payload && typeof payload.apartmentId === 'string' && payload.apartmentId === active.apartmentId && payload.templateId === active.templateId && sameRevision(payload.templateRevision, active.templateRevision);
  }
  function responseMatches(message, type) { return active.pending?.type === type && message.requestId === active.pending.requestId; }
  function receive(event) {
    if (!active || !frame || event.origin !== ORIGIN || event.source !== frame.contentWindow) return;
    const message = event.data;
    if (!message || typeof message !== 'object' || message.channel !== CHANNEL || message.version !== 1 || !message.payload || typeof message.payload !== 'object' || Array.isArray(message.payload)) return;
    const payload = message.payload;
    if (message.type === 'ready') {
      if (active.phase !== 'connecting' || payload.capabilities?.load !== true || payload.capabilities?.save !== true || payload.capabilities?.geometryLocked !== true) return;
      clearTimeout(phaseTimer); loadEditor();
    } else if (message.type === 'loaded') {
      if (!responseMatches(message, 'load')) return;
      if (active.readOnly) {
        const a = apartment(payload.apartmentId);
        if (!a || payload.readOnly !== true || !LABEL.test(payload.templateId || '') || !validRevision(payload.templateRevision) || !validDesignId(payload.designId)) { showError('SHARE_NOT_FOUND', false); return; }
        active.apartment = a; active.apartmentId = String(a.id); active.templateId = payload.templateId; active.templateRevision = payload.templateRevision;
        const before = active; api.openFlat(a.id); if (active !== before) return;
        active.snapshot.selected = a; const back = routeWithoutEditor(active.snapshot.url); back.hash = 'flat' + a.id; active.snapshot.url = back.href;
        $('#k6-planari-title').textContent = `Квартира № ${a.number} · ${api.number.format(a.area)} м²`;
      } else if (!payloadMatches(payload) || payload.readOnly === true || (payload.designId !== null && !validDesignId(payload.designId))) return;
      clearTimeout(requestTimer); active.pending = null; active.phase = 'loaded'; active.designId = payload.designId || null; active.revision = Number.isSafeInteger(payload.revision) ? payload.revision : null; active.dirty = false;
      if (!active.readOnly && payload.sessionToken) storeSession(payload.sessionToken);
      $('#k6-planari-loading').hidden = true; clearError(); setEditorURL(false);
      setStatus(active.readOnly ? 'Интерьер открыт только для просмотра' : active.designId ? 'Ваш сохранённый вариант открыт' : 'Можно расставить мебель и сохранить свой вариант'); updateControls();
    } else if (message.type === 'dirty') {
      if (active.phase !== 'loaded' || active.readOnly || payload.dirty !== true || (payload.designId && payload.designId !== active.designId)) return;
      active.dirty = true; active.dirtyEpoch++; active.shareUrl = null;
      setStatus('Есть изменения · сохраняем автоматически'); updateControls(); scheduleSave();
    } else if (message.type === 'saved') {
      if (!responseMatches(message, 'save') || !payloadMatches(payload) || !validDesignId(payload.designId) || !Number.isSafeInteger(payload.revision) || payload.revision < 1 || payload.dirty !== false) return;
      clearTimeout(requestTimer); const savedEpoch = active.pending.epoch;
      active.pending = null; active.designId = payload.designId; active.revision = payload.revision; active.dirty = active.dirtyEpoch > savedEpoch; active.lastError = null;
      rememberDesign(payload); setEditorURL(false); clearError();
      setStatus(storageBlocked ? 'Сохранено. Браузер не разрешил запомнить вариант для следующего визита.' : active.dirty ? 'Сохраняем следующие изменения…' : 'Ваш вариант сохранён'); updateControls();
      if (active.dirty) { scheduleSave(); return; }
      if (active.exitRequested) exitEditor();
      else if (active.afterSave) { const action = active.afterSave; active.afterSave = null; requestShare(action); }
    } else if (message.type === 'shared') {
      if (!responseMatches(message, 'share') || payload.apartmentId !== active.apartmentId || payload.designId !== active.designId || payload.revision !== active.revision || !TOKEN.test(payload.shareToken || '')) return;
      let url; try { url = new URL(payload.shareUrl); } catch (_) { return; }
      if (url.origin !== 'https://fazafilms.ru' || url.pathname !== '/review/dogma-publicist/' || url.searchParams.get('dogmaShare') !== payload.shareToken || [...url.searchParams.keys()].some(key => key !== 'dogmaShare')) return;
      clearTimeout(requestTimer); const action = active.pending.action; active.pending = null;
      if (active.dirty) { active.afterSave = action; requestSave(); return; }
      active.shareUrl = url.href; clearError(); setStatus('Ссылка только для просмотра готова'); updateControls(); showSheet(action);
    } else if (message.type === 'error') {
      if (!active.pending || message.requestId !== active.pending.requestId || typeof payload.code !== 'string') return;
      showError(payload.code, payload.retryable !== false);
    } else if (message.type === 'close') {
      if (payload.designId && active.designId && payload.designId !== active.designId) return;
      if (!active.readOnly && active.phase === 'loaded' && payload.dirty === true) active.dirty = true;
      requestExit();
    }
  }
  function scheduleSave() {
    clearTimeout(autoSaveTimer);
    if (active && !active.readOnly && !active.lastError) autoSaveTimer = setTimeout(() => requestSave(), 1100);
  }
  function requestSave() {
    if (!active || active.readOnly || active.phase !== 'loaded' || active.pending) return false;
    clearTimeout(autoSaveTimer); clearError();
    const requestId = uuid(); active.pending = { type: 'save', requestId, epoch: active.dirtyEpoch };
    send('save', {}, requestId); setStatus('Сохраняем ваш вариант…'); updateControls();
    requestTimer = setTimeout(() => showError('SAVE_TIMEOUT'), 20000); return true;
  }
  function requestShare(action) {
    if (!active || active.phase !== 'loaded' || active.pending) return;
    if (active.readOnly) { const url = new URL('https://fazafilms.ru/review/dogma-publicist/'); url.searchParams.set('dogmaShare', active.shareToken); url.hash = 'apartments'; active.shareUrl = url.href; showSheet(action); return; }
    if (active.dirty || !active.designId) { active.afterSave = action; requestSave(); return; }
    const requestId = uuid(); active.pending = { type: 'share', requestId, action };
    send('share', {}, requestId); setStatus('Готовим ссылку для просмотра…'); updateControls();
    requestTimer = setTimeout(() => showError('ENGINE_TIMEOUT'), 20000);
  }
  function managerMessage() {
    const a = active.apartment;
    return `Здравствуйте! Хочу обсудить квартиру № ${a.number}, корпус 6 ЖК «Публицист»: ${api.number.format(a.area)} м², подъезд ${a.entrance}, этаж ${a.floor}.\n\nМой вариант интерьера (только просмотр):\n${active.shareUrl}\n\nОфициальная карточка квартиры:\n${a.sourceURL}\n\nПожалуйста, уточните наличие и условия покупки.`;
  }
  function showSheet(action) {
    const manager = action === 'manager', sheet = $('#k6-planari-sheet'); sheet.hidden = false; frame.inert = true;
    $('#k6-planari-sheet-title').textContent = manager ? 'Обсудить квартиру с менеджером' : 'Поделиться интерьером';
    $('#k6-planari-sheet-help').textContent = manager ? 'Скопируйте сообщение или откройте его в своей почте. Отправка произойдёт только по вашему действию.' : 'По этой ссылке можно посмотреть ваш вариант. Редактирование и доступ к личным вариантам закрыты.';
    $('#k6-planari-share-text').value = manager ? managerMessage() : active.shareUrl;
    $('#k6-planari-copy-status').textContent = '';
    const email = $('#k6-planari-manager-email'); email.hidden = !manager;
    email.href = 'mailto:info@1dogma.ru?subject=' + encodeURIComponent(`ЖК Публицист · корпус 6 · квартира № ${active.apartment.number}`) + '&body=' + encodeURIComponent(managerMessage());
    const official = $('#k6-planari-official'); official.hidden = !manager; official.href = active.apartment.sourceURL;
    shell.querySelector('[data-planari-action="native-share"]').hidden = manager || typeof navigator.share !== 'function';
    sheet.querySelector('button').focus({ preventScroll: true });
  }
  function hideSheet() { if (!shell) return; $('#k6-planari-sheet').hidden = true; if (frame) frame.inert = false; }
  async function copyShare() {
    const field = $('#k6-planari-share-text');
    try { await navigator.clipboard.writeText(field.value); $('#k6-planari-copy-status').textContent = 'Скопировано'; }
    catch (_) { field.focus(); field.select(); $('#k6-planari-copy-status').textContent = 'Текст выделен. Скопируйте его с помощью меню браузера.'; }
  }
  async function nativeShare() {
    if (!active?.shareUrl || !navigator.share) return;
    try { await navigator.share({ title: `Интерьер квартиры № ${active.apartment.number} · Публицист`, url: active.shareUrl }); }
    catch (error) { if (error?.name !== 'AbortError') $('#k6-planari-copy-status').textContent = 'Можно скопировать ссылку кнопкой рядом.'; }
  }
  function retry() {
    if (!active) return;
    if (active.phase === 'loaded') { if (active.afterSave || active.dirty || active.exitRequested) requestSave(); else requestShare('share'); }
    else { clearError(); openFrame(); }
  }
  function requestExit() {
    if (!active) return;
    hideSheet(); active.exitRequested = true;
    if (!active.readOnly && (active.dirty || active.pending?.type === 'save')) { requestSave(); return; }
    exitEditor();
  }
  function restoreNative(snapshot) {
    for (const item of snapshot.controls) { item.node.value = item.value; if (typeof item.checked === 'boolean') item.node.checked = item.checked; }
    for (const name of ['limit', 'mode', 'onlyFavorites', 'onlyDiscount', 'budgetMode']) if (snapshot[name] !== undefined) api.state[name] = snapshot[name];
    api.state.rooms = new Set(snapshot.rooms); api.state.sharedIds = snapshot.sharedIds ? new Set(snapshot.sharedIds) : null;
    api.render({ urlMode: 'none' });
    if (snapshot.selected) {
      api.openFlat(snapshot.selected.id);
      if (snapshot.planMode === 'floor') $('#tab-floor').click();
    } else api.closeFlat();
    $('#flat-dialog').scrollTop = snapshot.dialogScroll;
    window.scrollTo({ left: snapshot.scrollX, top: snapshot.scrollY, behavior: 'instant' });
    if (snapshot.focus?.isConnected && !snapshot.focus.hidden) snapshot.focus.focus({ preventScroll: true });
    else entry?.querySelector('button')?.focus({ preventScroll: true });
  }
  function finishExit() {
    if (!active) return;
    const snapshot = active.nextSnapshot || active.snapshot; retiring = true;
    clearTimeout(requestTimer); clearTimeout(phaseTimer); clearTimeout(autoSaveTimer);
    const dialog = $('#flat-dialog'), dock = $('#k6-concierge'); if (dock) dialog.append(dock);
    active = null; frame?.remove(); frame = null; shell.hidden = true; nativeContent.hidden = false; nativeContent.inert = false;
    dialog.classList.remove('k6-planari-open'); dialog.setAttribute('aria-labelledby', 'flat-title');
    history.replaceState(snapshot.historyState, '', snapshot.url); restoreNative(snapshot); updateEntry(); announceContext(); retiring = false;
  }
  function exitEditor() {
    if (!active) return;
    active.exiting = true;
    if (!active.nextSnapshot && active.ownHistory && history.state?.k6Planari === active.key) history.back();
    else finishExit();
  }
  function route(event) {
    if (retiring) return;
    if (active) {
      event?.stopImmediatePropagation();
      if (active.exiting) { finishExit(); return; }
      const current = new URL(location.href);
      const stillHere = active.readOnly ? current.searchParams.get('dogmaShare') === active.shareToken : current.searchParams.get('editor') === 'planari' && current.hash === '#flat' + active.apartmentId;
      if (stillHere) return;
      if (active.dirty || active.pending?.type === 'save') { setEditorURL(true); requestExit(); }
      else finishExit();
      return;
    }
    if (!api?.apartments().length) return;
    const url = new URL(location.href), shared = url.searchParams.get('dogmaShare');
    if (shared) { event?.stopImmediatePropagation(); if (!openShared(shared)) api.announce('Некорректная ссылка на интерьер.'); }
    else if (url.searchParams.get('editor') === 'planari') {
      const match = url.hash.match(/^#flat([1-9][0-9]{0,9})$/);
      if (!match) return;
      event?.stopImmediatePropagation(); clearTimeout(routeTimer);
      routeTimer = setTimeout(() => openForApartment(match[1], { fromRoute: true, designId: url.searchParams.get('design') }), 0);
    }
  }
  function initialize() {
    api = window.PublicistK6;
    if (initialized || !api || !api.apartments().length) return;
    initialized = true; readStorage();
    entry = document.createElement('section'); entry.className = 'k6-planari-entry'; entry.id = 'k6-planari-entry'; entry.hidden = true;
    entry.innerHTML = '<div><strong>Ваш интерьер</strong><p></p></div><button type="button" class="button button-primary">Обустроить квартиру</button>';
    $('#flat-dialog .plan-panel').append(entry);
    entry.querySelector('button').addEventListener('click', () => { if (selectedId()) openForApartment(selectedId()); });
    const dialog = $('#flat-dialog');
    dialog.addEventListener('cancel', event => { if (active) { event.preventDefault(); event.stopImmediatePropagation(); if (!$('#k6-planari-sheet').hidden) hideSheet(); else requestExit(); } }, true);
    dialog.addEventListener('click', event => { if (active && event.target === dialog) { event.preventDefault(); event.stopImmediatePropagation(); } }, true);
    dialog.addEventListener('close', () => {
      if (!active || retiring) return;
      // Programmatic catalogue navigation must not silently destroy an unsaved editor.
      active.nextSnapshot = captureNative(); active.nextSnapshot.url = routeWithoutEditor(active.nextSnapshot.url).href;
      if (active.apartmentId) { api.state.selected = null; api.openFlat(Number(active.apartmentId)); }
      else { dialog.showModal(); document.body.classList.add('dialog-open'); }
      requestExit();
    });
    refreshTemplates(); updateEntry(); route();
  }
  window.addEventListener('message', receive);
  window.addEventListener('popstate', route, true); window.addEventListener('hashchange', route, true);
  window.addEventListener('beforeunload', event => { if (active && !active.readOnly && (active.dirty || active.pending?.type === 'save')) { event.preventDefault(); event.returnValue = ''; } });
  window.addEventListener('k6:ready', initialize);
  window.addEventListener('k6:flat', event => {
    if (!initialized) initialize();
    if (active && active.apartmentId && String(event.detail?.id) !== active.apartmentId) { active.nextSnapshot = captureNative(); active.nextSnapshot.url = routeWithoutEditor(active.nextSnapshot.url).href; requestExit(); return; }
    updateEntry();
    queueMicrotask(() => { if (active && $('#k6-concierge')) $('#k6-planari-concierge-slot').append($('#k6-concierge')); });
  });
  window.PublicistK6Planari = Object.freeze({ openForApartment, close: requestExit, refreshTemplates, getContext: context });
  initialize();
})();
