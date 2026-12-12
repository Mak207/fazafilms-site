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

  function selectMode(mode, stageId = null) {
    const command = stageId ? 'process.step' : mode === 'process' ? 'process.open' : 'process.close';
    const extra = stageId ? { stageId } : {};
    const separate = new URL('./interactive/index.html?v=10', location.href);
    if (mode === 'process') separate.searchParams.set('mode', 'process');
    if (stageId) separate.searchParams.set('stage', stageId);
    document.getElementById('openModelSeparate').href = separate.href;
    if (modelReady) {
      sendCommand(command, extra);
      reflectMode(mode === 'process');
    } else {
      pendingCommand = { command, extra, mode };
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
    if (pendingCommand?.mode === 'process') viewerURL.searchParams.set('mode', 'process');
    if (pendingCommand?.extra.stageId) viewerURL.searchParams.set('stage', pendingCommand.extra.stageId);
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
        sendCommand(pendingCommand.command, pendingCommand.extra);
        reflectMode(pendingCommand.mode === 'process');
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

  async function playFilm(retry = false, seekTo = null) {
    filmFailed = false;
    filmFallback.hidden = true;
    filmLaunch.hidden = true;
    playRequested = true;
    filmStatus.textContent = 'Загружаем фильм…';
    if (!video.getAttribute('src') || retry) {
      video.src = video.dataset.src;
      video.load();
    }
    if (seekTo !== null) video.currentTime = seekTo;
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
  const chapterButtons = [...document.querySelectorAll('.film-cues button')];
  const scenes = chapterButtons.map(button => ({
    button, time: Number(button.dataset.frame) / 24, stage: button.dataset.stage,
    title: button.querySelector('strong').textContent, copy: button.dataset.summary
  }));
  const sceneLink = document.getElementById('filmSceneLink');
  const sceneReturn = document.getElementById('sceneReturn');
  const resume = document.getElementById('resumeFilm');
  const sceneTitle = document.getElementById('filmSceneTitle');
  sceneTitle.tabIndex = -1;
  let activeIndex = -1;
  let bookmark = null;

  function stamp(seconds) {
    const whole = Math.floor(seconds);
    return [Math.floor(whole / 60), whole % 60].map(n => String(n).padStart(2, '0')).join(':');
  }

  function showScene(seconds) {
    let next = 0;
    while (next + 1 < scenes.length && scenes[next + 1].time <= seconds + 1 / 24) next++;
    if (next === activeIndex) return;
    activeIndex = next;
    const scene = scenes[next];
    scenes.forEach(({button}, i) => button.setAttribute('aria-current', String(i === next)));
    document.getElementById('filmSceneNumber').textContent =
      `Эпизод ${String(next + 1).padStart(2, '0')} из ${scenes.length}`;
    sceneTitle.textContent = scene.title;
    document.getElementById('filmSceneCopy').textContent = scene.copy;
    const url = new URL('./interactive/index.html?v=10', location.href);
    if (scene.stage !== 'site') {
      url.searchParams.set('mode', 'process');
      url.searchParams.set('stage', scene.stage);
    }
    sceneLink.href = url.href;
    sceneLink.firstChild.nodeValue = scene.stage === 'site' ? 'Открыть площадку ' : 'Разобрать в 3D ';
  }

  for (const scene of scenes) {
    scene.button.addEventListener('click', () => {
      showScene(scene.time);
      playFilm(false, scene.time + 1 / 24);
      video.scrollIntoView({block: 'center'});
      video.focus({preventScroll: true});
    });
  }
  for (const event of ['timeupdate', 'seeking', 'loadedmetadata']) {
    video.addEventListener(event, () => showScene(video.currentTime));
  }
  sceneLink.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const scene = scenes[activeIndex];
    const end = video.ended ? scene.time : video.currentTime;
    bookmark = Number.isFinite(end) ? end : scene.time;
    video.pause();
    document.getElementById('returnScene').textContent = scene.title;
    resume.textContent = `Продолжить фильм с ${stamp(bookmark)}`;
    sceneReturn.hidden = false;
    selectMode(scene.stage === 'site' ? 'site' : 'process', scene.stage === 'site' ? null : scene.stage);
    sceneReturn.scrollIntoView({block: 'start'});
    resume.focus({preventScroll: true});
  });
  resume.addEventListener('click', () => {
    if (bookmark === null) return;
    const seconds = bookmark;
    bookmark = null;
    sceneReturn.hidden = true;
    playFilm(false, seconds);
    video.scrollIntoView({block: 'center'});
    video.focus({preventScroll: true});
  });
  showScene(0);
  // No autoplay and no playback outside the visible tab.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !video.paused) video.pause();
  });
})();
