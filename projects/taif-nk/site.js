(() => {

  'use strict';

  const shell = document.getElementById('viewerShell');

  const frame = document.getElementById('modelFrame');

  const placeholder = document.getElementById('viewerPlaceholder');

  const launch = document.getElementById('modelLaunch');

  const modelStatus = document.getElementById('modelStatus');

  const defaultHelp = 'Нажмите на название площадки или дважды на объект, чтобы увидеть эпизод фильма.';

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

    if(shell.dataset.still){modelStatus.textContent='Режим иллюстраций. Выбирайте стадию и включайте рассказ.';return}

    modelStatus.textContent = processActive

      ? 'Выбирайте главы или стадии. Световые точки показывают направление потоков на условной схеме.'

      : defaultHelp;

  }



  function selectMode(mode, stageId = null) {

    if(!video.paused)video.pause();

    const command = mode==='map'?'map.show':stageId ? 'process.step' : mode === 'process' ? 'process.open' : 'process.close';

    const extra = stageId ? { stageId } : {};

    const separate = new URL('./interactive/index.html?v=26', location.href);

    if (mode === 'process') separate.searchParams.set('mode', 'process');

    if (stageId) separate.searchParams.set(mode==='map'?'map':'stage',stageId);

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

    if (pendingCommand?.extra.stageId) viewerURL.searchParams.set(pendingCommand.mode==='map'?'map':'stage',pendingCommand.extra.stageId);

    if(new URLSearchParams(location.search).has('still'))viewerURL.searchParams.set('still','1');

    frame.src = viewerURL.href;

    modelTimer = window.setTimeout(() => {

      if (!modelReady) {

        if(!viewerURL.searchParams.has('still')){

          viewerURL.searchParams.set('still','1');frame.src=viewerURL.href;

          modelStatus.textContent='Открываем иллюстрации для вашего устройства.';

        }else{showViewer();modelStatus.textContent='Откройте модель отдельно по ссылке справа.'}

      }

    }, 23000);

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

    if(data.type==='clip.play'){video.pause();return}if(data.still)shell.dataset.still='1';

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

    } else if (data.type === 'film.open' && typeof data.stageId === 'string') {

      openStageFilm(data.stageId);

    } else if (data.type === 'state' && data.state?.process) {

      reflectMode(Boolean(data.state.process.active));

    }

  });



  const video = document.getElementById('projectFilm');

  const qualitySelect=document.getElementById('filmQuality');

  const qualityHint=document.getElementById('filmQualityHint');

  const qualitySources={

    '720':video.getAttribute('data-src-720'),

    '1080':video.getAttribute('data-src-1080'),

    '1440':video.getAttribute('data-src-1440')

  };

  const qualityConnection=navigator.connection||navigator.mozConnection||navigator.webkitConnection;

  function autoQuality(){

    if(qualityConnection?.saveData||['slow-2g','2g','3g'].includes(qualityConnection?.effectiveType))return '720';

    if(Number.isFinite(qualityConnection?.downlink)&&qualityConnection.downlink<9)return '720';

    if(navigator.deviceMemory && navigator.deviceMemory<=3)return '720';

    return '1080';

  }

  let qualityMode='auto';

  let activeQuality=autoQuality();

  let stallTimes=[];

  video.dataset.src=qualitySources[activeQuality];

  function qualityHintUpdate(){

    qualityHint.textContent=(qualityMode==='auto'?'Авто: ':'')+activeQuality+'p · '+(activeQuality==='720'?'для медленной сети':activeQuality==='1080'?'стандартное качество':'максимальное качество');

  }

  qualityHintUpdate();

  function setVideoQuality(q){

    if(q===activeQuality || !qualitySources[q])return;

    const wasPlaying=!video.paused;

    const oldTime=Number.isFinite(video.currentTime)?video.currentTime:0;

    const loaded=video.hasAttribute('src');

    activeQuality=q;

    video.dataset.src=qualitySources[q];

    qualityHintUpdate();

    if(!loaded)return;

    video.pause();

    video.src=qualitySources[q];

    video.load();

    video.addEventListener('loadedmetadata',()=>{

      video.currentTime=Math.max(0,oldTime);

      if(wasPlaying)video.play().catch(()=>{});

    },{once:true});

  }

  qualitySelect.addEventListener('change',()=>{

    qualityMode=qualitySelect.value;

    stallTimes=[];

    setVideoQuality(qualityMode==='auto'?autoQuality():qualityMode);

    qualityHintUpdate();

  });

  video.addEventListener('waiting',()=>{

    if(qualityMode!=='auto'||activeQuality==='720'||video.currentTime<2)return;

    const now=performance.now();

    stallTimes=stallTimes.filter(t=>now-t<45000);

    stallTimes.push(now);

    if(stallTimes.length>=2){stallTimes=[];setVideoQuality('720');}

  });

  video.addEventListener('playing',()=>{

    // Keep the 3D iframe's WebGL compositor idle while playing a demanding 1080/1440p film.

    if(modelReady)frame.style.display='none';

  });

  for(const eventName of ['pause','ended','error']){

    video.addEventListener(eventName,()=>{frame.style.display='';});

  }

  const transcript16=document.getElementById('filmTranscript16');

  const track16=video.textTracks[0];

  if(track16){

    track16.mode='hidden';

    track16.addEventListener('cuechange',()=>{

      const current=Array.from(track16.activeCues||[]).map(c=>c.text).join(' ');

      if(transcript16&&current)transcript16.textContent=current;

    });

  }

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



  filmLaunch.addEventListener('click', () => playFilm(false, video.hasAttribute('src') ? null : initialEpisode?.time ?? null));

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

  const initialEpisode = scenes.find(scene => scene.stage === new URLSearchParams(location.search).get('episode'));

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

    const url = new URL('./interactive/index.html?v=26', location.href);

    if (scene.stage !== 'site') {

      url.searchParams.set('mode', 'process');

      url.searchParams.set('stage', scene.stage);

    }

    document.getElementById('filmMap13').style.display=scene.stage==='site'||shell.dataset.still?'none':'';sceneLink.href = url.href;

    sceneLink.firstChild.nodeValue = scene.stage === 'site' ? 'Открыть площадку ' : 'Разобрать в 3D ';

  }



  function playScene(scene) {

    showScene(scene.time);

    playFilm(false, scene.time + 1 / 24);

    video.scrollIntoView({block: 'center'});

    video.focus({preventScroll: true});

  }

  function openStageFilm(stageId) {

    const scene = scenes.find(item => item.stage === stageId);

    if (!scene) return;

    sceneReturn.hidden = true;

    bookmark = null;

    playScene(scene);

  }

  for (const scene of scenes) {

    scene.button.addEventListener('click', () => playScene(scene));

  }

  for (const event of ['timeupdate', 'seeking', 'loadedmetadata']) {

    video.addEventListener(event, () => showScene(video.currentTime));

  }

  document.querySelector('#filmMap13').onclick=()=>{

    const scene=scenes[activeIndex];video.pause();bookmark=video.hasAttribute('src')?video.currentTime:scene.time

    document.getElementById('returnScene').textContent=scene.title;resume.textContent='Продолжить фильм с '+stamp(bookmark)

    sceneReturn.hidden=false;selectMode('map',scene.stage);sceneReturn.scrollIntoView({block:'start'})

  }

  sceneLink.addEventListener('click', event => {

    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    event.preventDefault();

    const scene = scenes[activeIndex];

    const end = !video.hasAttribute('src')||video.ended ? scene.time : video.currentTime;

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

  const restore=document.querySelector('#restore13'),saveKey='taif-nk.film.16';

  let savedTime=0;

  try{savedTime=Number(localStorage.getItem(saveKey))}catch{}

  if(!initialEpisode && savedTime>=3 && savedTime<Number(video.dataset.duration||300)-1){

    restore.textContent='Продолжить с '+stamp(savedTime);

    restore.hidden=false;

    restore.onclick=()=>playFilm(false,savedTime);

  }

  video.addEventListener('play',()=>{restore.hidden=true;if(modelReady)sendCommand('process.pause')});

  function remember(){

    try{

      if(video.ended||video.currentTime>(Number.isFinite(video.duration)?video.duration:Number(video.dataset.duration||300))-1)localStorage.removeItem(saveKey)

      else if(video.currentTime>=3&&!video.seeking)localStorage.setItem(saveKey,String(video.currentTime))

    }catch{}

  }

  for(const name of ['timeupdate','pause','ended'])video.addEventListener(name,remember);

  window.addEventListener('pagehide',remember);

  showScene(initialEpisode?.time ?? 0);

  // No autoplay and no playback outside the visible tab.

  document.addEventListener('visibilitychange', () => {

    if (document.hidden && !video.paused) video.pause();

  });

})();

