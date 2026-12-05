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
    frame.src = frame.dataset.src;
    modelTimer = window.setTimeout(() => {
      if (!modelReady) {
        showViewer();
        modelStatus.textContent = 'Модель ещё загружается. Если сцена не появилась, откройте её отдельно по ссылке справа.';
      }
    }, 45000);
  }

  launch.addEventListener('click', startModel);
  document.querySelectorAll('[data-start-model]').forEach((link) => {
    link.addEventListener('click', startModel);
  });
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
    filmStatus.textContent = 'Загружаем фрагмент…';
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
    filmStatus.textContent = 'Рабочий фрагмент. Полный маршрут переработки развивается вместе с проектом.';
  });
  video.addEventListener('waiting', () => {
    if (playRequested && !filmFailed) filmStatus.textContent = 'Видео загружается…';
  });
  video.addEventListener('ended', () => {
    filmStatus.textContent = 'Фрагмент завершён. Его можно повторить или перейти к исследованию модели.';
  });
  // No autoplay and no playback outside the visible tab.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !video.paused) video.pause();
  });
})();
