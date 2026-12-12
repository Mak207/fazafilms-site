(() => {
  'use strict';
  const shell = document.getElementById('viewerShell');
  const frame = document.getElementById('modelFrame');
  const placeholder = document.getElementById('viewerPlaceholder');
  const launch = document.getElementById('modelLaunch');
  const modelStatus = document.getElementById('modelStatus');
  const defaultHelp = 'Перетаскивайте для вращения. Приближайте колесом или двумя пальцами.';
  let modelRequested = false;
  let modelReady = false;
  let modelTimer;
  let pendingCommand = null;
  let commandSequence = 0;
  const modeButtons = [...document.querySelectorAll('[data-model-mode]')];

  function sendCommand(command, extra = {}) {
    frame.contentWindow?.postMessage({
      namespace: 'taif-viewer', version: 1, type: 'command',
      command, id: `page-${++commandSequence}`, ...extra
    }, window.location.origin);
  }

  function reflectMode(processActive) {
    modeButtons.forEach((button) => {
      button.setAttribute('aria-pressed', String((button.dataset.modelMode === 'process') === processActive));
    });
    modelStatus.textContent = processActive
      ? 'Выбирайте главы или стадии. Световые точки показывают направление потоков на условной схеме.'
      : defaultHelp;
  }

  function selectMode(mode) {
    const command = mode === 'process' ? 'process.open' : 'process.close';
    if (modelReady) {
      sendCommand(command);
      reflectMode(mode === 'process');
    } else {
      pendingCommand = command;
      startModel();
    }
  }

  function showViewer() {
    placeholder.hidden = true;
    frame.hidden = false;
    shell.dataset.state = modelReady ? 'ready' : 'loading';
  }

  function startModel() {
    if (modelRequested) return;
    modelRequested = true;
    shell.dataset.state = 'loading';
    shell.setAttribute('aria-busy', 'true');
    launch.disabled = true;
    launch.querySelector('.launch-label').textContent = 'Загружаем модель';
    launch.querySelector('.launch-hint').textContent = 'Через несколько секунд можно будет исследовать площадку';
    modelStatus.textContent = 'Загружается трёхмерная модель.';
    frame.hidden = false;
    const viewerURL = new URL(frame.dataset.src, location.href);
    if (pendingCommand === 'process.open') viewerURL.searchParams.set('mode', 'process');
    frame.src = viewerURL.href;
    modelTimer = window.setTimeout(() => {
      if (!modelReady) {
        showViewer();
        modelStatus.textContent = 'Модель ещё загружается. Если сцена не появилась, откройте её отдельно по ссылке справа.';
      }
    }, 45000);
  }

  launch.addEventListener('click', () => selectMode('process'));
  document.querySelectorAll('[data-start-model]').forEach((link) => {
    link.addEventListener('click', () => selectMode('site'));
  });
  document.querySelectorAll('[data-start-process]').forEach((link) => {
    link.addEventListener('click', () => selectMode('process'));
  });
  modeButtons.forEach((button) => button.addEventListener('click', () => selectMode(button.dataset.modelMode)));
  frame.addEventListener('load', () => {
    if (modelRequested) showViewer();
  });
  frame.addEventListener('error', () => {
    shell.removeAttribute('aria-busy');
    modelStatus.textContent = 'Не удалось загрузить модель. Попробуйте открыть её отдельно.';
  });
  window.addEventListener('message', (event) => {
    if (event.origin !== window.location.origin || event.source !== frame.contentWindow) return;
    const data = event.data;
    if (!data || data.namespace !== 'taif-viewer' || data.version !== 1) return;
    if (data.type === 'ready') {
      modelReady = true;
      window.clearTimeout(modelTimer);
      shell.dataset.state = 'ready';
      shell.removeAttribute('aria-busy');
      showViewer();
      modelStatus.textContent = defaultHelp;
      if (pendingCommand) {
        sendCommand(pendingCommand);
        reflectMode(pendingCommand === 'process.open');
        pendingCommand = null;
      }
    } else if (data.type === 'state' && data.state?.process) {
      reflectMode(Boolean(data.state.process.active));
    }
  });

  // On small screens the scene is started only by the reader, avoiding an
  // unexpected model download while scrolling past the project description.
  const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  if ('IntersectionObserver' in window && window.matchMedia('(min-width: 900px)').matches && !connection?.saveData) {
    const modelObserver = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        startModel();
        modelObserver.disconnect();
      }
    }, { threshold: 0.15 });
    modelObserver.observe(shell);
  }

  const video = document.getElementById('projectFilm');
  const filmLaunch = document.getElementById('filmLaunch');
  const filmFallback = document.getElementById('filmFallback');
  const filmRetry = document.getElementById('filmRetry');
  const filmStatus = document.getElementById('filmStatus');
  let playRequested = false;
  let filmFailed = false;

  function showFilmError() {
    filmFailed = true;
    playRequested = false;
    filmLaunch.hidden = true;
    filmFallback.hidden = false;
    filmStatus.textContent = 'Видео сейчас недоступно. Интерактивная модель доступна выше.';
  }

  async function playFilm(retry = false) {
    filmFailed = false;
    filmFallback.hidden = true;
    filmLaunch.hidden = true;
    playRequested = true;
    filmStatus.textContent = 'Загружаем фильм…';
    if (!video.getAttribute('src') || retry) {
      video.src = video.dataset.src;
      video.load();
    }
    try {
      await video.play();
    } catch (error) {
      if (error.name === 'NotAllowedError') {
        filmStatus.textContent = 'Нажмите кнопку воспроизведения в видеоплеере.';
      } else if (error.name !== 'AbortError') {
        showFilmError();
      }
    }
  }

  filmLaunch.addEventListener('click', () => playFilm());
  filmRetry.addEventListener('click', () => playFilm(true));
  video.addEventListener('error', showFilmError);
  video.addEventListener('playing', () => {
    const seconds = Number.isFinite(video.duration) ? Math.round(video.duration) : 0;
    const duration = seconds ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')} · ` : '';
    filmStatus.textContent = `${duration}Путь нефти внутри предприятия. Русские субтитры можно включить в плеере.`;
  });
  video.addEventListener('waiting', () => {
    if (playRequested && !filmFailed) filmStatus.textContent = 'Видео загружается…';
  });
  video.addEventListener('ended', () => {
    filmStatus.textContent = 'Фильм завершён. Повторите просмотр или исследуйте нужную стадию в интерактиве.';
  });
  // No autoplay and no playback outside the visible tab.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !video.paused) video.pause();
  });
})();
