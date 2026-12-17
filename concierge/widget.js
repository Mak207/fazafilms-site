import {localSpeech} from '/concierge/voice17/rescue18.js';
/* FAZA concierge: in-memory guest session, bounded mic, checked PCM stream. */
import {PcmStreamPlayer} from './pcm_stream_player_guest_v01.js?v=20261206-48b';
import {applySiteNavigation} from './site_bridge.js?v=20261204-41a';

if (!document.getElementById('faza-concierge-launcher')) {
  const API_ORIGIN='https://torgomer.ru',PRIMARY_API_PREFIX='/api/concierge/v1/sites/faza',LEGACY_API_PREFIX='/api/faza/concierge';
  const PRIMARY_BASE=API_ORIGIN+PRIMARY_API_PREFIX,LEGACY_BASE=API_ORIGIN+LEGACY_API_PREFIX,ASSETS='/concierge/';
  let activeBase=PRIMARY_BASE;
  // Public guest token only. It expires on the server and is never persisted.
  let guestToken='',sessionExpiresAt=0;
  const guestHeaders=()=>guestToken?{Authorization:'Bearer '+guestToken}:{};
  const el = (tag, cls, text) => {const node=document.createElement(tag); if(cls)node.className=cls; if(text!==undefined)node.textContent=text; return node;};
  const link=document.createElement('link');link.rel='stylesheet';link.href=ASSETS+'widget.css?v=20261204-41a';document.head.append(link);
  const spacer=el('div','fc-dock-spacer');spacer.setAttribute('aria-hidden','true');document.body.prepend(spacer);document.body.classList.add('faza-concierge-mounted');
  const dock=el('div','fc-dock');dock.id='faza-concierge';
  const launcher=el('button','fc-launcher');launcher.id='faza-concierge-launcher';launcher.type='button';launcher.setAttribute('aria-label','Задать вопрос голосом');launcher.setAttribute('aria-describedby','faza-concierge-status');
  const orb=el('span','fc-orb');orb.setAttribute('aria-hidden','true');orb.append(el('span','fc-orb-flow'),el('span','fc-orb-light'),el('span','fc-orb-core'));launcher.append(orb);
  const status=el('span','fc-launcher-hint','Нажмите для быстрого ответа');status.id='faza-concierge-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.setAttribute('aria-atomic','true');
  const emailForm=el('form','fc-email');emailForm.id='faza-concierge-email-form';emailForm.hidden=true;emailForm.setAttribute('aria-label','Получить примеры и краткий бриф по электронной почте');
  const emailInput=el('input','fc-email-input');emailInput.id='faza-concierge-email';emailInput.type='email';emailInput.name='email';emailInput.required=true;emailInput.maxLength=254;emailInput.autocomplete='email';emailInput.inputMode='email';emailInput.spellcheck=false;emailInput.setAttribute('autocapitalize','none');emailInput.placeholder='Ваша электронная почта';emailInput.setAttribute('aria-label','Электронная почта для подборки');emailInput.setAttribute('aria-describedby','faza-concierge-email-feedback');
  const emailSubmit=el('button','fc-email-submit','Получить');emailSubmit.type='submit';
  const emailCancel=el('button','fc-email-cancel','×');emailCancel.type='button';emailCancel.setAttribute('aria-label','Отменить ввод почты');emailCancel.title='Отменить';
  emailForm.append(emailInput,emailSubmit,emailCancel);
  const emailFeedback=el('span','fc-email-feedback');emailFeedback.id='faza-concierge-email-feedback';emailFeedback.hidden=true;emailFeedback.setAttribute('role','status');emailFeedback.setAttribute('aria-live','polite');
  const reportLink=el('a','fc-report-link','Открыть подборку');reportLink.hidden=true;reportLink.target='_blank';reportLink.rel='noopener noreferrer';
  dock.append(launcher,status,emailForm,emailFeedback,reportLink);document.body.append(dock);
  // Keep the fixed site navigation below the compact voice dock. Its height
  // changes only for the consented email step and is measured without user text.
  const layoutDock=()=>{if(getComputedStyle(dock).position!=='fixed')return;const h=Math.ceil(dock.getBoundingClientRect().bottom+10);document.documentElement.style.setProperty('--faza-concierge-space',h+'px');};
  const dockObserver=typeof ResizeObserver==='function'?new ResizeObserver(layoutDock):null;
  dockObserver?.observe(dock);link.addEventListener('load',layoutDock);window.addEventListener('resize',layoutDock,{passive:true});layoutDock();

  const local=localSpeech('faza',dock,status);
  let opened=false, connected=false, busy=false, recording=null, speaking=false, voiceReady=false, asrReady=false, speechEpoch=0, micEpoch=0;
  let micCapture=null,micBusyEpoch=null,lastMicMetricsEpoch=0;
  let autoTurn=null,turnSerial=0,greeting=null,chatSerial=0,chatController=null;
  let activeSpeechRecord=null;
  let stopBarrier=null;
  let dialogStopBarrier=null,dialogStopConfirmed=true;
  let reportContext=null,reportOperation=null,reportController=null,reportSending=false;
  let healthTimer=null, healthController=null, healthPollCount=0;
  const HEALTH_POLL_MS=15000, HEALTH_POLL_LIMIT=20;
  const MAX_DIALOG_TURNS=8,MAX_DIALOG_MS=300000;
  const REPORT_POLL_MS=1800,REPORT_POLL_LIMIT=7,REPORT_POLL_WINDOW_MS=14000;
  // Energy-based endpointing, not semantic speech detection. Sustained noise
  // can reach the 15-second ASR boundary; empty recognition never starts chat.
  const VAD={windowSeconds:.02,onsetSeconds:.12,minSpeechSeconds:.2,pauseSeconds:1.2,noSpeechMs:8000,maxMs:15000,floorRms:.0005};
  const uuid=()=>crypto.randomUUID();
  const player=new PcmStreamPlayer({workletURL:ASSETS+'pcm_queue_worklet_v02.js',getGuestToken:()=>guestToken,onEvent(event){
    const active=activeSpeechRecord;if(!active||event.request_id!==active.requestId)return;
    const current=active.epoch===speechEpoch&&(!active.turn||currentTurn(active.turn));
    if(current&&event.type==='first_non_silent')status.textContent=active.phase==='greeting'?'Что вы хотите показать своим клиентам?':'Отвечаю…';
    if(current&&event.type==='error')status.textContent='Звук прервался. Нажмите на шар и повторите.';
    // Expose bounded local diagnostics for acceptance testing; no user text or credentials.
    if(['complete','playback_stopped','error'].includes(event.type)){
      window.__fazaConciergeAudio=event.metrics;
      dock.setAttribute('data-audio-phase',active.phase);dock.setAttribute('data-audio-event',event.type);
      try{
        const metrics=JSON.stringify(event.metrics||{});
        dock.setAttribute('data-audio-metrics',metrics.length<=16000?metrics:'{"metrics_omitted":true,"reason":"size_limit"}');
      }catch(_){dock.setAttribute('data-audio-metrics','{"metrics_omitted":true,"reason":"serialization"}');}
    }
  }});
  function updateControls(){
    const active=Boolean(autoTurn||busy||recording||speaking||micBusyEpoch!==null||reportContext);
    launcher.setAttribute('aria-label',active?'Остановить разговор':'Задать вопрос голосом');launcher.setAttribute('aria-pressed',String(active));
    launcher.title=active?'Нажмите ещё раз, чтобы остановить':'Нажмите и ответьте на вопрос';
  }
  function brief(text){return String(text||'').replace(/\s+/g,' ').slice(0,110);}
  function isNetworkError(error){return error instanceof TypeError||/failed to fetch|fetch failed|networkerror|network request failed|load failed/i.test(String(error?.message||''));}
  function friendlyError(error){return isNetworkError(error)?'Соединение прервалось. Нажмите на шар и повторите.':brief(error?.message||'Не удалось выполнить запрос. Попробуйте ещё раз.');}
  function routeOrder(){return activeBase===PRIMARY_BASE?[PRIMARY_BASE,LEGACY_BASE]:[LEGACY_BASE,PRIMARY_BASE];}
  async function fetchWithFailover(path,options={},allowRetry=true){
    const bases=allowRetry?routeOrder():[activeBase];let lastError;
    for(let i=0;i<bases.length;i++){
      try{const response=await fetch(bases[i]+path,options);activeBase=bases[i];return response;}
      catch(error){lastError=error;if(options.signal?.aborted||!isNetworkError(error)||i===bases.length-1)throw error;await new Promise(resolve=>setTimeout(resolve,250));}
    }
    throw lastError;
  }
  function phase(name,text){dock.setAttribute('data-voice-phase',name);launcher.setAttribute('data-state',name);const next=brief(text||({preparing:'Подключаюсь…',greeting:'Что вы хотите показать своим клиентам?',listening:'Слушаю ваш вопрос',transcribing:'Распознаю вопрос…',searching:'Ищу ответ…',speaking:'Отвечаю…'})[name]||'Нажмите для быстрого ответа');if(status.textContent!==next)status.textContent=next;}
  function currentTurn(turn){return Boolean(turn)&&autoTurn===turn&&opened&&!turn.controller.signal.aborted;}
  function turnPhase(turn,name,text){if(currentTurn(turn)){turn.phase=name;phase(name,text);updateControls();}}
  function endTurn(turn,text){if(!currentTurn(turn))return;clearTimeout(turn.deadlineTimer);autoTurn=null;opened=false;stopHealthPolling();phase('idle',text||'Нажмите для следующего вопроса');updateControls();}
  function setBusy(value){busy=value;updateControls();}
  function stopHealthPolling(){
    if(healthTimer!==null){clearTimeout(healthTimer);healthTimer=null;}
    if(healthController){healthController.abort();healthController=null;}
  }
  function scheduleHealthPoll(){
    if(voiceReady&&asrReady){if(healthTimer!==null){clearTimeout(healthTimer);healthTimer=null;}return;}
    if(!opened||!connected||document.hidden||healthTimer!==null||healthController||healthPollCount>=HEALTH_POLL_LIMIT)return;
    healthTimer=setTimeout(()=>{healthTimer=null;refreshHealth();},HEALTH_POLL_MS);
  }
  async function refreshHealth(announce=false){
    if(!opened||!connected||document.hidden||healthController||healthPollCount>=HEALTH_POLL_LIMIT)return;
    const controller=new AbortController();healthController=controller;healthPollCount++;
    const timeout=setTimeout(()=>controller.abort(),6500);
    const wasVoiceReady=voiceReady, wasAsrReady=asrReady;
    try{
      const response=await fetchWithFailover('/health',{credentials:'omit',mode:'cors',headers:guestHeaders(),cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal});
      if(!response.ok)throw new Error('HEALTH_UNAVAILABLE');
      const health=await response.json();if(healthController!==controller)return;
      voiceReady=health.voice_ready===true;asrReady=health.asr_ready===true;
      if(announce||(!busy&&!recording&&!speaking&&(voiceReady!==wasVoiceReady||asrReady!==wasAsrReady))){
        status.textContent=voiceReady&&asrReady?'Готов к разговору':voiceReady?'Голос готов. Микрофон подготавливается…':asrReady?'Микрофон готов. Голос подготавливается…':'Голос подготавливается…';
      }
    }catch(_){
      if(healthController===controller){voiceReady=false;asrReady=false;if(announce)status.textContent='Голос пока недоступен. Попробуйте позже.';}
    }finally{
      clearTimeout(timeout);if(healthController===controller)healthController=null;updateControls();scheduleHealthPoll();
    }
  }
  updateControls();
  async function api(path,data,signal,timeoutMs=45000){
    const controller=new AbortController();let timedOut=false;const abort=()=>controller.abort();
    if(signal?.aborted)abort();else signal?.addEventListener('abort',abort,{once:true});
    const timer=setTimeout(()=>{timedOut=true;controller.abort();},timeoutMs);
    try{
      const retryable=['/session','/chat','/transcribe','/cancel','/dialog/stop'].includes(path);
      const response=await fetchWithFailover(path,{method:'POST',credentials:'omit',mode:'cors',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json',...guestHeaders()},body:JSON.stringify(data),cache:'no-store',redirect:'error',signal:controller.signal,keepalive:path==='/cancel'||path==='/dialog/stop'},retryable);
      let result={};try{result=await response.json();}catch(_){}
      if(controller.signal.aborted)throw new Error('Запрос остановлен.');
      if(!response.ok){if(response.status===401){connected=false;guestToken='';sessionExpiresAt=0;}const error=new Error(path==='/transcribe'&&response.status===422?'Не расслышал. Нажмите на шар и повторите.':typeof result.detail==='string'?result.detail:'Не удалось выполнить запрос. Попробуйте ещё раз.');error.status=response.status;throw error;}
      return result;
    }catch(error){if(timedOut)throw new Error('Сервис отвечает слишком долго. Попробуйте ещё раз.');if(isNetworkError(error))throw new Error('Соединение прервалось. Нажмите на шар и повторите.');throw error;}
    finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);}
  }
  function dialogFrom(reply){
    const data=reply?.dialog;
    if(!data||typeof data!=='object'||!['listening','choose_target','offer_email','awaiting_email','done'].includes(data.state))return null;
    if(data.state==='awaiting_email'){
      if(typeof data.report_offer_id!=='string'||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(data.report_offer_id)||!['commercial','corporate-film','3d-motion','vfx','event-content','videoproduction'].includes(data.selected_service_id))return null;
    }
    return {state:data.state,continue_listening:data.continue_listening===true,report_offer_id:data.report_offer_id,selected_service_id:data.selected_service_id,report_label:brief(data.report_label)};
  }
  function emailMessage(text){emailFeedback.textContent=brief(text);emailFeedback.hidden=!text;}
  function emailCloseLabel(accepted=false){const label=accepted?'Закрыть ввод почты':'Отменить ввод почты';emailCancel.setAttribute('aria-label',label);emailCancel.title=accepted?'Закрыть':'Отменить';}
  function hideEmail(){
    emailForm.hidden=true;emailFeedback.hidden=true;emailFeedback.textContent='';reportContext=null;emailInput.value='';emailInput.readOnly=false;emailInput.disabled=false;emailSubmit.disabled=false;emailSubmit.textContent='Получить';emailCloseLabel();
  }
  function showEmail(turn,dialog){
    if(!currentTurn(turn)||dialog.state!=='awaiting_email')return;
    cancelMicrophone();clearTimeout(turn.deadlineTimer);
    reportContext={turn,offerId:dialog.report_offer_id};
    const previous=reportOperation?.offerId===dialog.report_offer_id&&reportOperation.uncertain?reportOperation:null;
    emailInput.value=previous?.email||'';emailInput.readOnly=Boolean(previous);emailInput.disabled=false;emailSubmit.disabled=false;emailSubmit.textContent=previous?'Проверить':'Получить';
    emailCloseLabel(Boolean(previous));
    emailForm.hidden=false;reportLink.hidden=true;emailMessage(previous?'Проверим результат прежнего запроса с тем же адресом.':'');
    dock.setAttribute('data-dialog-state','awaiting_email');dock.setAttribute('data-report-status',previous?'pending':'editing');
    turnPhase(turn,'awaiting_email','Введите почту для подборки. Микрофон выключен.');emailInput.focus();
  }
  async function requestDialogueStop(){
    if(!connected){dialogStopConfirmed=true;return true;}
    if(!dialogStopBarrier){
      dialogStopConfirmed=false;
      let barrier;barrier=(async()=>{try{await api('/dialog/stop',{},undefined,2500);dialogStopConfirmed=true;return true;}catch(_){return false;}})().finally(()=>{if(dialogStopBarrier===barrier)dialogStopBarrier=null;});
      dialogStopBarrier=barrier;
    }
    return dialogStopBarrier;
  }
  function reportURL(value){
    if(typeof value!=='string'||value.length>2048)return null;
    try{const url=new URL(value,API_ORIGIN+'/');if(url.origin!==API_ORIGIN||url.protocol!=='https:'||url.username||url.password||url.search||url.hash||!/^\/api\/faza\/concierge\/reports\/[A-Za-z0-9_-]{16,160}\.html$/.test(url.pathname))return null;return url.href;}catch(_){return null;}
  }
  function reportPollPause(signal){return new Promise(resolve=>{let timer;const done=()=>{clearTimeout(timer);signal.removeEventListener('abort',done);resolve(!signal.aborted);};timer=setTimeout(done,REPORT_POLL_MS);signal.addEventListener('abort',done,{once:true});if(signal.aborted)done();});}
  async function submitReport(event){
    event?.preventDefault();
    const context=reportContext;if(!context||reportSending||!currentTurn(context.turn))return;
    const email=emailInput.value.trim();
    if(reportOperation?.offerId===context.offerId&&reportOperation.uncertain&&reportOperation.email!==email){emailInput.value=reportOperation.email;emailMessage('Сначала проверим предыдущий запрос. Адрес пока нельзя изменить.');return;}
    if(email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||(typeof emailInput.checkValidity==='function'&&!emailInput.checkValidity())){
      emailMessage('Проверьте адрес электронной почты.');emailInput.focus();return;
    }
    if(!reportOperation||reportOperation.offerId!==context.offerId||reportOperation.email!==email){
      reportOperation={id:uuid(),offerId:context.offerId,email,uncertain:false};
    }
    const operation=reportOperation,controller=new AbortController();reportController=controller;reportSending=true;emailInput.readOnly=true;emailSubmit.disabled=true;emailSubmit.textContent='Готовлю…';emailCloseLabel(true);emailMessage('');
    dock.setAttribute('data-report-status','submitting');turnPhase(context.turn,'submitting','Готовлю подборку…');
    const current=()=>reportContext===context&&reportController===controller&&currentTurn(context.turn);
    try{
      const request={email:operation.email,report_offer_id:operation.offerId,request_id:operation.id};
      let result=await api('/report',request,controller.signal),pollCount=0,pollDeadline=performance.now()+REPORT_POLL_WINDOW_MS;
      while(result.ok!==true&&result.status==='pending'){
        operation.uncertain=true;if(!current())return;
        emailMessage(result.message||'Подборка ещё готовится. Проверяю результат…');dock.setAttribute('data-report-status','pending');turnPhase(context.turn,'awaiting_email','Готовлю подборку. Микрофон выключен.');
        if(pollCount>=REPORT_POLL_LIMIT||performance.now()+REPORT_POLL_MS>=pollDeadline){emailMessage('Подборка ещё готовится. Нажмите «Проверить» через несколько секунд.');return;}
        if(!await reportPollPause(controller.signal)||!current())return;
        pollCount++;const remaining=pollDeadline-performance.now();if(remaining<=0)return;
        result=await api('/report',request,controller.signal,Math.max(1,remaining));
      }
      if(result.ok!==true){
        throw new Error('Не удалось подтвердить результат запроса. Нажмите «Проверить».');
      }
      operation.uncertain=false;operation.complete=true;operation.email='';
      if(!current())return;
      const message=brief(result.message||'Подборка подготовлена.');const url=reportURL(result.report_url);
      hideEmail();dock.setAttribute('data-report-status','complete');dock.setAttribute('data-dialog-state','done');
      if(url){reportLink.href=url;reportLink.hidden=false;}
      if(result.reply_id){turnPhase(context.turn,'speaking',message);await speak(result,{turn:context.turn});}
      if(currentTurn(context.turn))endTurn(context.turn,message);
    }catch(error){
      operation.uncertain=!Number.isInteger(error.status)||error.status>=500;
      if(current()){
        emailMessage(operation.uncertain?'Результат пока не подтверждён. Нажмите «Проверить» для прежнего запроса.':error.message);
        dock.setAttribute('data-report-status',operation.uncertain?'pending':'error');turnPhase(context.turn,'awaiting_email',operation.uncertain?'Результат запроса пока не подтверждён.':'Проверьте почту или повторите запрос.');
      }
    }finally{
      if(reportController===controller){reportController=null;reportSending=false;emailSubmit.disabled=false;emailSubmit.textContent=operation.uncertain?'Проверить':'Получить';emailInput.readOnly=operation.uncertain;emailCloseLabel(operation.uncertain);updateControls();}
    }
  }
  emailForm.onsubmit=submitReport;
  emailCancel.onclick=()=>stopAll(reportSending||reportOperation?.uncertain?'Окно закрыто. Принятый запрос может продолжить обработку.':'Ввод почты отменён. Нажмите для нового вопроса.');
  function hasResults(reply){return Boolean(reply?.navigation);}
  function navigationFailureMessage(error){
    if(error==='SITE_NOT_READY')return 'Раздел ещё загружается. Попробуйте через несколько секунд.';
    if(error==='NAVIGATION_CANCELLED')return 'Переход остановлен. Нажмите для нового вопроса.';
    return 'Не удалось показать нужный раздел. Обновите страницу и повторите вопрос.';
  }
  async function presentResults(reply,requestId,turn){
    dock.setAttribute('data-navigation-status','pending');
    let result;
    try{
      if(reply?.source?.scope!=='FAZA_SERVICES')throw new Error('NAVIGATION_SOURCE_INVALID');
      result=await applySiteNavigation(reply.navigation,{signal:turn.controller.signal});
    }catch(error){result={status:'error',error:/^[A-Z_]{1,64}$/.test(error?.message||'')?error.message:'NAVIGATION_FAILED'};}
    if(currentTurn(turn)){
      dock.setAttribute('data-navigation-status',result.status);
      dock.setAttribute('data-navigation-metrics',JSON.stringify({reply_id:reply.reply_id,request_id:requestId,status:result.status,section:result.section||null,filter:result.filter||null,visible_count:Number.isInteger(result.visible_count)?result.visible_count:null,error:result.error||null}));
    }
    return result;
  }
  async function connect(freshGreeting=false,announce=true,signal){
    if(connected&&performance.now()<sessionExpiresAt&&!freshGreeting)return greeting;
    let session;
    try{session=await api('/session',{},signal,10000)}
    catch(e){
      if(signal?.aborted||!(e instanceof TypeError||e.status>=500))throw e;
      await new Promise(resolve=>setTimeout(resolve,480));
      if(signal?.aborted)return;
      session=await api('/session',{},signal,10000)
    }
    if(typeof session.token!=='string'||!/^[A-Za-z0-9_-]{32,512}$/.test(session.token)||!Number.isFinite(session.expires_in)||session.expires_in<=0)throw new Error('Не удалось подключиться. Нажмите на шар ещё раз.');
    guestToken=session.token;sessionExpiresAt=performance.now()+Math.min(session.expires_in,86400)*1000;greeting=session.greeting||null;connected=true;
    healthPollCount=0;await refreshHealth(announce);return greeting;
  }
  async function stopResources(){
    const queueStop=player.stop();
    // Every restart shares the same session-wide cancellation in flight.
    // A faster second cancel must not let a late first one hit new speech.
    if(!stopBarrier){
      let barrier;barrier=(async()=>{try{if(connected)await api('/cancel',{},undefined,2500);return true;}catch(_){return false;}})().finally(()=>{if(stopBarrier===barrier)stopBarrier=null;});
      stopBarrier=barrier;
    }
    const results=await Promise.allSettled([queueStop,stopBarrier]);
    return results.every(result=>result.status==='fulfilled'&&result.value!==false&&result.value?.queue_cleared!==false);
  }
  async function stopSpeech(){
    local.stop();const epoch=++speechEpoch;const confirmed=await stopResources();if(epoch===speechEpoch){speaking=false;updateControls();}return confirmed;
  }
  async function speak(reply,{turn=null}={}){
    const active=()=>opened&&(!turn||currentTurn(turn));
    if(!active())return 'stopped';
    speaking=true;updateControls();
    try{return await local.speak(reply,turn,active)}
    finally{speaking=false;updateControls()}
  }
  async function stopAll(text='Остановлено. Нажмите для нового вопроса.'){
    local.clear();const turn=autoTurn;autoTurn=null;opened=false;clearTimeout(turn?.deadlineTimer);turn?.controller.abort();chatSerial++;chatController?.abort();chatController=null;
    if(reportSending&&reportOperation&&!reportOperation.complete)reportOperation.uncertain=true;
    reportController?.abort();reportController=null;reportSending=false;hideEmail();reportLink.hidden=true;
    stopHealthPolling();cancelMicrophone();setBusy(false);phase('idle',text);dock.setAttribute('data-dialog-state','stopped');await Promise.all([stopSpeech(),requestDialogueStop()]);
  }
  launcher.onclick=()=>{
    if(autoTurn||busy||recording||speaking||reportContext)return stopAll();
    const nativeRecorder=document.getElementById('recBtn');
    if(nativeRecorder?.classList.contains('rec')||nativeRecorder?.disabled){phase('idle','Сначала завершите действие в форме заявки.');return;}
    hideEmail();reportLink.hidden=true;
    local.clear();local.prepare();opened=true;healthPollCount=0;
    const turn={id:++turnSerial,controller:new AbortController(),phase:'preparing',rounds:0,started:performance.now()};autoTurn=turn;turnPhase(turn,'preparing','Подключаюсь…');
    turn.deadlineTimer=setTimeout(()=>{if(currentTurn(turn))stopAll('Сделаем паузу. Нажмите на шар, чтобы продолжить.');},MAX_DIALOG_MS);
    // Both output and capture contexts are unlocked in this click.
    const preparing=player.prepare();return startRecording(turn,preparing,{initial:true});
  };
  // Three published films cut across two site categories. Keep their public IDs
  // together so a construction request never falls into generic service scrolling.
  const films22=[
    ['1049147150','ЖК «Квартал Чехова»','Строительная площадка и будущий квартал'],
    ['1181093198','Фарпост · Стройка','Реклама строительных материалов'],
    ['897094902','ЖК «Сады Маковского»','Двор и детская площадка жилого комплекса']
  ];
  const shelfAnchor='#construction-films';
  const shelvesCSS="html.f22-modal,html.f22-modal body{overflow:hidden;overscroll-behavior:none}\n.f22-films{width:min(1088px,94vw);max-width:94vw;max-height:92vh;max-height:92dvh;background:var(--bg-2,#141417);color:var(--text,#fafafa);border:1px solid #ffffff25;border-radius:22px;box-shadow:0 20px 70px #000b;padding:0;margin:auto;overflow:auto;overscroll-behavior:contain;font-family:Inter,Arial,sans-serif}\n.f22-films::backdrop{background:#050506cb;backdrop-filter:blur(8px)}\n.f22-films [hidden]{display:none!important}.f22-films button{font:inherit;color:inherit;cursor:pointer;background:none;border:0;text-align:left}\n.f22-films :is(button,a,video):focus-visible{outline:2px solid #ff9854;outline-offset:3px}\n.f22-inner{padding:clamp(16px,3vw,38px);padding-top:18px}\n.f22-row,.f22-info{display:flex;align-items:center;justify-content:space-between;gap:12px}\n.f22-eyebrow{font-size:12px;color:#ff9959;letter-spacing:.16em;font-weight:700}\n.f22-films .f22-close{position:relative;font-size:30px;line-height:1;width:42px;height:42px;display:grid;place-items:center;border:1px solid #ffffff42;border-radius:50%;background:#ffffff08}\n.f22-close:hover{background:#ffffff20}\n.f22-title h2{font:600 clamp(32px,4.6vw,58px)/1.15 Oswald,Inter,Arial,sans-serif;letter-spacing:-.02em;margin:8px 0 14px}\n.f22-title p,.f22-warning{color:#d1d1d8;line-height:1.55;font-size:clamp(15px,1.4vw,18px);max-width:740px}\n.f22-list{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:clamp(12px,1.5vw,19px);margin-top:24px}\n.f22-films .f22-card{display:flex;flex-direction:column;align-items:stretch;overflow:hidden;border-radius:14px;background:#202025;border:1px solid #ffffff18;transition:border-color .15s}\n.f22-films .f22-card:is(:hover,:focus-visible){border-color:#ff9353}\n.f22-thumb{display:block;position:relative;overflow:hidden;width:100%;aspect-ratio:16/9;background:#080809}\n.f22-loop{display:block;object-fit:cover;width:100%;height:100%;pointer-events:none}\n.f22-play{position:absolute;bottom:12px;left:12px;width:42px;height:42px;border-radius:50%;background:var(--accent-grad,#ff8a3d);display:grid;place-items:center;box-shadow:0 1px 9px #0005}\n.f22-play:before{content:'';margin-left:3px;border-left:13px solid #161414;border-top:8px solid transparent;border-bottom:8px solid transparent}\n.f22-copy{padding:16px;display:grid;gap:7px}.f22-copy strong{font:600 clamp(17px,1.55vw,21px)/1.23 Inter,Arial,sans-serif;letter-spacing:-.02em}.f22-copy>span{font-size:14px;line-height:1.45;color:#c5c5ce}\n.f22-main{display:block;width:100%;max-height:57vh;max-height:57dvh;aspect-ratio:16/9;object-fit:contain;background:#000;border-radius:10px}\n.f22-now{font-size:clamp(18px,2vw,24px);line-height:1.2}.f22-info{margin-top:16px;flex-wrap:wrap}\n.f22-films .f22-back,.f22-ext{font-size:15px;color:#ffad70;font-weight:600}.f22-films .f22-back{padding:7px 0 14px}\n@media(max-width:740px){\n.f22-films{border-radius:16px}.f22-inner{padding:13px 15px 19px}.f22-title h2{font-size:clamp(25px,6.7vw,34px);margin:7px 0 10px}\n.f22-list{grid-template-columns:1fr;gap:10px;margin-top:16px}\n.f22-films .f22-card{display:grid;grid-template-columns:38% 1fr;align-items:stretch}\n.f22-copy{padding:13px 11px;gap:5px;align-content:center}.f22-copy strong{font-size:16px}.f22-copy>span{font-size:13px;line-height:1.25}\n.f22-thumb{height:100%;aspect-ratio:auto;min-height:94px}.f22-loop{position:absolute;inset:0}.f22-play{bottom:7px;left:7px;width:32px;height:32px}\n.f22-play:before{border-left-width:10px;border-top-width:6px;border-bottom-width:6px}\n.f22-info{gap:7px}.f22-eyebrow{font-size:11px}.f22-title p{font-size:15px;line-height:1.4}}\n@media(max-height:500px){.f22-inner{padding:10px 14px 18px}.f22-title h2{font-size:27px;margin:0 0 8px}.f22-list{margin-top:12px}.f22-title p{font-size:14px;max-width:96%}.f22-main{max-height:56dvh}.f22-films .f22-back{padding:0 0 5px}.f22-info{margin-top:7px}}";
  let filmShelf=null;
  function constructionRequest(topic){
    if(/сколько стоит|стоимост|прайс|цен[уыа]|бюджет|заказать|закажу|не (о |про )?строит|позвон|связаться|отправ[ьи]|на почту/.test(topic))return false;
    return /строительств|строител[ьяеи]|стройк[аиуеой]|стройке|стройматериал|стройплощад|застройщи|девелопер|жил[а-я]+ комплекс|жил[а-я]+ дом|недвижимост|(?:^|[\s.,])ж\s?к(?:$|[\s.,])|квартал[ае]? чехова|сады маковского/.test(topic)
  }
  function showConstruction(topic=''){
    if(filmShelf?.open)return;
    const d=el('dialog','f22-films');filmShelf=d;
    d.id='faza-construction-films';d.setAttribute('aria-labelledby','f22-caption');d.setAttribute('aria-describedby','f22-intro');
    const style=el('style','',shelvesCSS),box=el('div','f22-inner');
    const row=el('div','f22-row'),label=el('span','f22-eyebrow','ФАЗА  /  ПОРТФОЛИО');
    const close=el('button','f22-close','×');close.type='button';close.setAttribute('aria-label','Закрыть подборку');row.append(label,close);
    const top=el('div','f22-title');
    const title=el('h2','', 'Ролики о строительстве');title.id='f22-caption';
    const intro=el('p','','Здесь реклама жилых комплексов и строительных материалов. Нажмите на обложку, чтобы посмотреть ролик.');intro.id='f22-intro';
    top.append(title,intro);
    const list=el('div','f22-list'),stage=el('div','f22-player');stage.hidden=true;
    const media=el('video','f22-main');media.controls=true;media.playsInline=true;media.preload='none';
    const info=el('div','f22-info'),back=el('button','f22-back','←  К подборке');back.type='button';
    const name=el('h3','f22-now'),ext=el('a','f22-ext','Открыть на Vimeo ↗');ext.target='_blank';ext.rel='noopener noreferrer';
    const warning=el('p','f22-warning','Видео не загрузилось. Откройте ролик на Vimeo.');warning.hidden=true;
    warning.setAttribute('role','status');
    info.append(name,ext);stage.append(back,media,info,warning);
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches||navigator.connection?.saveData;
    const thumbs=[];
    let activeButton=null;
    const stopPreviews=()=>thumbs.forEach(m=>m.pause());
    function preview(v){
      if(reduced||!list.isConnected||list.hidden||!d.open)return;
      stopPreviews();v.muted=true;
      if(!v.hasAttribute('src'))v.src=v.dataset.preview;
      v.play().catch(()=>{});
    }
    const stopMovie=()=>{media.pause();media.removeAttribute('src');media.load()};
    const finishVoice=()=>{local.stop();if(autoTurn&&dock.dataset.localTopic==='construction')endTurn(autoTurn,'Нажмите для быстрого ответа')};
    const showList=()=>{
      stopMovie();stage.hidden=true;top.hidden=false;list.hidden=false;
      d.scrollTop=0;activeButton?.focus({preventScroll:true});
      if(activeButton)activeButton.scrollIntoView({block:'nearest',behavior:'instant'});
    };
    back.onclick=showList;
    media.addEventListener('error',()=>{if(media.hasAttribute('src'))warning.hidden=false});
    const ordered=films22.slice();
    if(/стройматериал|материал|фарпост|металлопрокат/.test(topic))ordered.unshift(ordered.splice(1,1)[0]);
    if(/маковского|детск[а-я]+ площад/.test(topic))ordered.unshift(ordered.pop());
    for(const [id,titleText,desc]of ordered){
      const btn=el('button','f22-card');btn.type='button';btn.dataset.film=id;
      btn.setAttribute('aria-label','Смотреть ролик «'+titleText+'». '+desc);
      const poster='/assets/posters/'+id+'.webp',thumb=el('span','f22-thumb');
      const v=el('video','f22-loop');v.muted=true;v.defaultMuted=true;v.playsInline=true;v.preload='none';v.poster=poster;v.setAttribute('aria-hidden','true');
      v.dataset.preview='/assets/previews/'+id+'.mp4';thumbs.push(v);
      const play=el('span','f22-play');play.setAttribute('aria-hidden','true');thumb.append(v,play);
      const copy=el('span','f22-copy');copy.append(el('strong','',titleText),el('span','',desc));
      btn.append(thumb,copy);
      btn.onmouseenter=()=>preview(v);btn.onfocus=()=>preview(v);
      btn.onclick=()=>{
        finishVoice();stopPreviews();activeButton=btn;
        list.hidden=true;top.hidden=true;stage.hidden=false;warning.hidden=true;
        name.textContent=titleText;ext.href='https://vimeo.com/'+id;
        media.setAttribute('aria-label',titleText);media.poster=poster;media.src='/assets/construction/'+id+'.mp4';
        d.scrollTop=0;back.focus({preventScroll:true});
        media.play().catch(()=>{if(media.error)warning.hidden=false});
      };
      list.append(btn);
    }
    function dismiss(){
      if(!d.open)return;finishVoice();stopMovie();stopPreviews();d.close();
      document.documentElement.classList.remove('f22-modal');
      if(location.hash===shelfAnchor)history.replaceState(history.state,'',location.pathname+location.search);
      d.remove();filmShelf=null;
      launcher.focus({preventScroll:true});
    }
    close.onclick=dismiss;d.addEventListener('cancel',e=>{e.preventDefault();if(!stage.hidden)showList();else dismiss()});
    d.addEventListener('click',e=>{if(e.target===d)dismiss()});
    box.append(row,top,list,stage);d.append(style,box);document.body.append(d);
    document.documentElement.classList.add('f22-modal');
    d.showModal();close.focus({preventScroll:true});preview(thumbs[0]);
    const metrics={status:'applied',section:'portfolio',filter:'construction',visible_count:ordered.length};
    dock.dataset.navigationStatus='applied';dock.dataset.localTopic='construction';dock.dataset.navigationMetrics=JSON.stringify(metrics);
    window.dispatchEvent(new CustomEvent('faza:concierge-navigation-applied',{detail:metrics}));
  }
  const routeFilms=()=>{if(location.hash===shelfAnchor&&!filmShelf?.open&&!autoTurn)showConstruction()};
  window.addEventListener('hashchange',routeFilms);
  routeFilms();
  async function submitText(text,{turn}={}){
    if(!currentTurn(turn))return;
    const topic=(String(text)+' '+(turn.partialTopic||'')).toLowerCase().replace(/ё/g,'е');
    if(constructionRequest(topic)){
      showConstruction(topic);
      turnPhase(turn,'speaking','Показываю три ролика…');
      await speak({voiceClip:'construction22'},{turn});
      if(currentTurn(turn))endTurn(turn,'Нажмите для быстрого ответа');
      return
    }
    const target=/конф[ие]гур|конф[ие] гур|конфиг ура|подбор материал|калькулятор|калькуляц/.test(topic)?'configurators':
      /консьерж|конс[ьи]ер|голосов|помощник/.test(topic)?'concierge':
      /интерактив|виртуальн.{1,6}тур/.test(topic)?'presentations':null;
    if(target&&document.getElementById(target)){
      const message={configurators:'По вашему каталогу клиент выбирает материалы, вводит размеры и получает расчёт.',presentations:'Зритель может выбирать фрагменты фильма и рассматривать проект в 3D.',concierge:'Посетитель задаёт вопрос голосом. Откроется нужный раздел или подходящий товар.'}[target];
      document.getElementById(target).scrollIntoView({block:'center',behavior:'smooth'});
      dock.dataset.navigationStatus='applied';dock.dataset.localTopic=target;
      turnPhase(turn,'speaking','Открываю раздел…');
      await speak({answer:message,voiceClip:target==='configurators'?'panels':'interactive'},{turn});
      if(currentTurn(turn))endTurn(turn,'Раздел открыт. Нажмите для следующего вопроса');
      return
    }
    const serial=++chatSerial,controller=new AbortController(),requestId=uuid();chatController=controller;setBusy(true);let reply=null,failure='',presentation=null;
    const preparing=player.prepare().catch(()=>null);
    const valid=()=>serial===chatSerial&&currentTurn(turn);
    try{await stopSpeech();await preparing;await connect(false,false,controller.signal);if(!valid())return;turnPhase(turn,'searching','Ищу ответ…');
      turn.rounds++;reply=await api('/chat',{text,request_id:requestId},controller.signal);if(!valid())return;
      if(hasResults(reply)){turnPhase(turn,'searching','Показываю результат…');presentation=await presentResults(reply,requestId,turn);}
    }catch(error){if(valid()){failure=friendlyError(error);status.textContent=failure;}}
    finally{if(serial===chatSerial){chatController=null;setBusy(false);}}
    if(!valid())return;
    if(presentation&&presentation.status!=='applied'){endTurn(turn,navigationFailureMessage(presentation.error));return;}
    if(!reply){endTurn(turn,failure||'Нет ответа. Попробуйте ещё раз.');return;}
    const dialog=dialogFrom(reply);dock.setAttribute('data-dialog-state',dialog?.state||'done');
    turnPhase(turn,'speaking','Отвечаю…');const outcome=await speak(reply,{turn});if(!currentTurn(turn))return;
    if(dialog?.state==='awaiting_email'){showEmail(turn,dialog);return;}
    if(outcome!=='complete'){endTurn(turn,presentation?.status==='applied'?'Результат на странице. Голос пока недоступен.':'Не удалось озвучить ответ. Попробуйте ещё раз.');return;}
    if(dialog?.continue_listening&&dialog.state!=='done'){
      if(turn.rounds>=MAX_DIALOG_TURNS||performance.now()-turn.started>=MAX_DIALOG_MS){await stopAll('Сделаем паузу. Нажмите на шар, чтобы продолжить.');return;}
      // Playback resolves only after the PCM queue drains; allow the output tail
      // to finish before acquiring the next input stream.
      await greetingGuard(turn);if(!currentTurn(turn))return;
      await startRecording(turn,Promise.resolve(),{initial:false});return;
    }
    endTurn(turn,'Нажмите для следующего вопроса');
  }
  async function requestMicStream(r){
    const audio={channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true};
    const controller=new AbortController();r.controller=controller;let accepting=true,timer,abort;
    const granted=navigator.mediaDevices.getUserMedia({audio}).then(stream=>{
      if(!accepting||micCapture!==r||r.epoch!==micEpoch||!opened){stream.getTracks().forEach(track=>track.stop());throw new Error('Запись остановлена.');}return stream;
    });
    const cancelled=new Promise((_,reject)=>{abort=()=>reject(new Error('Запись остановлена.'));controller.signal.addEventListener('abort',abort,{once:true});timer=setTimeout(()=>reject(new Error('Разрешите микрофон и нажмите на шар ещё раз.')),20000);});
    try{return await Promise.race([granted,cancelled]);}
    finally{accepting=false;clearTimeout(timer);controller.signal.removeEventListener('abort',abort);if(r.controller===controller)r.controller=null;}
  }
  function greetingGuard(turn){return new Promise(resolve=>{let timer;const done=()=>{clearTimeout(timer);turn.controller.signal.removeEventListener('abort',done);resolve();};timer=setTimeout(done,200);turn.controller.signal.addEventListener('abort',done,{once:true});if(turn.controller.signal.aborted)done();});}
  function vadWindow(r,rms,seconds){
    const v=r.vad,threshold=Math.max(VAD.floorRms,Math.min(.012,v.noiseRms*3.5));
    if(rms>=threshold){v.candidate+=seconds;v.voiced+=seconds;v.quiet=0;if(!v.started&&v.candidate>=VAD.onsetSeconds){v.started=true;clearTimeout(r.noSpeechTimer);}}
    else{if(v.started)v.quiet+=seconds;else{v.candidate=0;v.noiseRms=.98*v.noiseRms+.02*rms;}}
    if(v.started&&v.voiced>=VAD.minSpeechSeconds&&v.quiet>=VAD.pauseSeconds)v.finishReason='silence';
  }
  function finishAutomatic(r,reason){
    if(recording!==r||!currentTurn(r.turn))return;
    if(reason==='silence'||((reason==='limit'||reason==='no_speech')&&r.peak>.0004&&r.vad.voiced>=.08)){r.vad.finishReason=reason;finishRecording(true,reason);return;}
    r.cancelPhase=reason;micMetrics(r,reason);
    stopAll(reason==='no_pcm'?'Микрофон не передаёт звук. Проверьте подключение.':r.peak<.00015?'Нет звука. Включите микрофон в системе и проверьте выбранный вход.':'Не услышал вопрос. Нажмите на шар и повторите.');
  }

  function pcmWav(samples,rate){
    const length=Math.min(240000,Math.floor(samples.length*16000/rate));const buffer=new ArrayBuffer(44+length*2),view=new DataView(buffer);
    const ascii=(offset,s)=>{for(let i=0;i<s.length;i++)view.setUint8(offset+i,s.charCodeAt(i));};
    ascii(0,'RIFF');view.setUint32(4,36+length*2,true);ascii(8,'WAVE');ascii(12,'fmt ');view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);view.setUint32(24,16000,true);view.setUint32(28,32000,true);view.setUint16(32,2,true);view.setUint16(34,16,true);ascii(36,'data');view.setUint32(40,length*2,true);
    for(let i=0;i<length;i++){const pos=i*rate/16000,j=Math.floor(pos),f=pos-j;const value=Math.max(-1,Math.min(1,(samples[j]||0)*(1-f)+(samples[j+1]||0)*f));view.setInt16(44+2*i,Math.round(value*(value<0?32768:32767)),true);}
    let binary='';const bytes=new Uint8Array(buffer);for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(binary);
  }
  function micMetrics(r,phase){
    r.phase=phase;
    if(r.epoch<lastMicMetricsEpoch)return;lastMicMetricsEpoch=r.epoch;
    // Aggregate signal diagnostics only: never retain audio, text or device identifiers.
    const round=n=>Math.round(n*1000000)/1000000;
    const data={phase,sample_rate:r.rate,sample_count:r.count,duration_s:round(r.count/r.rate),
      rms:round(r.count?Math.sqrt(r.sumSquares/r.count):0),peak:round(r.peak),
      silent_fraction:round(r.count?r.silentCount/r.count:1),
      context_state:r.context.state,capture_context_state:r.captureContextState||r.context.state};
    if(r.vad)Object.assign(data,{automatic:true,speech_detected:r.vad.started,voiced_s:round(r.vad.voiced),pause_s:round(r.vad.quiet),finish_reason:r.vad.finishReason||r.cancelPhase||null});
    dock.setAttribute('data-mic-metrics',JSON.stringify(data));
  }
  function recordingStatus(r){
    if(recording!==r)return;
    if(performance.now()-r.lastFrameAt>=2000){finishAutomatic(r,'no_pcm');return;}
    if(r.peak<.00015&&r.count/r.rate>2){turnPhase(r.turn,'listening','Пока нет звука. Проверьте, включён ли микрофон.');micMetrics(r,'recording');return;}
    const text=r.vad.started?(r.vad.quiet>.3?'Завершайте ответ паузой…':'Слушаю вас…'):r.turn?.rounds?'Слушаю ваш ответ…':'Слушаю. Задайте ваш вопрос.';
    turnPhase(r.turn,'listening',text);micMetrics(r,'recording');
  }
  function releaseMicBusy(epoch){if(micBusyEpoch===epoch){micBusyEpoch=null;setBusy(false);}}
  function cancelMicrophone(){
    micEpoch++;const r=micCapture;micCapture=null;r?.controller?.abort();
    // finishRecording detaches nodes and clears both timers before its first await.
    if(recording)finishRecording(false);
    else if(r){r.stream?.getTracks().forEach(track=>track.stop());r.context.close().catch(()=>{});micMetrics(r,r.cancelPhase||'cancelled');}
    if(micBusyEpoch!==null)releaseMicBusy(micBusyEpoch);
  }
  async function finishRecording(transcribe=true,reason='manual'){
    const r=recording;if(!r)return;recording=null;if(r.vad&&!r.vad.finishReason)r.vad.finishReason=transcribe?reason:r.cancelPhase||'cancelled';if(transcribe){micBusyEpoch=r.epoch;setBusy(true);}else{releaseMicBusy(r.epoch);updateControls();}clearTimeout(r.timer);clearTimeout(r.noSpeechTimer);clearInterval(r.ticker);r.captureContextState=r.context.state;r.processor.onaudioprocess=null;r.processor.disconnect();r.source.disconnect();r.mute.disconnect();r.stream.getTracks().forEach(t=>t.stop());
    updateControls();
    await r.context.close().catch(()=>{});
    if(!transcribe){micMetrics(r,r.cancelPhase||'cancelled');return;}
    let recognized='',failure='';
    try{const samples=new Float32Array(r.count);let at=0;for(const c of r.chunks){samples.set(c,at);at+=c.length;}
      if(r.epoch!==micEpoch||!opened){micMetrics(r,'cancelled');return;}
      if(samples.length<r.rate*.3){micMetrics(r,'too_short');throw new Error('Запись слишком короткая. Попробуйте ещё раз.');}
      // Only a completely zero PCM is rejected here. Quiet speech is left to ASR.
      if(r.peak<.00015){micMetrics(r,'silent');throw new Error('Не слышу микрофон. Проверьте его и повторите.');}
      if(r.turn)turnPhase(r.turn,'transcribing','Распознаю ваш вопрос…');else status.textContent='Распознаю запись…';micMetrics(r,'transcribing');if(r.turn?.connection)await r.turn.connection;if(r.epoch!==micEpoch||!opened)return;await connect();
      if(r.epoch!==micEpoch||!opened){micMetrics(r,'cancelled');return;}
      r.controller=new AbortController();let result=null;
      const valid=()=>r.epoch===micEpoch&&opened&&!r.controller.signal.aborted;
      if(asrReady){
        try{result=await api('/transcribe',{request_id:uuid(),wav_base64:pcmWav(samples,r.rate)},r.controller.signal,40000);dock.dataset.asrPath='server'}catch(e){if(!valid())throw e}
      }
      if(!result?.text?.trim()&&valid()){
        if(r.turn)turnPhase(r.turn,'transcribing','Распознаю на устройстве. При первом запуске до 46 МБ…');
        result={text:await local.transcribe(samples,r.rate,valid)};
        if(valid()&&r.turn)r.turn.partialTopic=/конф[ие]гур/i.test(status.textContent)?'конфигуратор':'';
      }
      if(r.epoch!==micEpoch||!opened){micMetrics(r,'cancelled');return;}
      const text=typeof result.text==='string'?result.text.trim():'';
      if(!text||text.length>800){micMetrics(r,'empty_transcript');throw new Error('Не расслышал. Нажмите на шар и повторите.');}
      recognized=text;micMetrics(r,'ready');
    }catch(error){if(r.epoch===micEpoch&&opened){failure=friendlyError(error);if(r.phase==='transcribing')micMetrics(r,'error');status.textContent=failure;}else micMetrics(r,'cancelled');}finally{if(micCapture===r)micCapture=null;releaseMicBusy(r.epoch);}
    if(r.turn&&currentTurn(r.turn)&&r.epoch===micEpoch){if(recognized)await submitText(recognized,{turn:r.turn});else endTurn(r.turn,failure||'Не удалось расслышать вопрос. Попробуйте ещё раз.');}
  }
  async function startRecording(turn=null,preparing=Promise.resolve(),{initial=false}={}){
    if(busy||!currentTurn(turn))return;
    let stream,context,r;const epoch=++micEpoch;micBusyEpoch=epoch;setBusy(true);status.textContent='Подключаю микрофон…';
    try{
      const Context=window.AudioContext||window.webkitAudioContext;
      if(!Context||!navigator.mediaDevices?.getUserMedia)throw new Error('MIC_UNAVAILABLE');
      context=new Context();
      r={context,epoch,turn,rate:context.sampleRate,chunks:[],count:0,sumSquares:0,peak:0,silentCount:0,levelPeak:0};micCapture=r;micMetrics(r,'starting');
      // Unlock audio in the original click, before permissions or network awaits.
      const resumed=context.resume(), stopped=stopSpeech();
      let prompt;
      if(initial){
        turnPhase(turn,'greeting','Что вы хотите показать своим клиентам?');
        prompt=local.speak({},turn,()=>currentTurn(turn)&&epoch===micEpoch);
      }
      const prepared=await Promise.all([resumed,stopped,preparing]);
      if(epoch!==micEpoch||!currentTurn(turn)){micMetrics(r,'cancelled');return;}
      if(!prepared[1])throw new Error('Не удалось завершить воспроизведение. Нажмите ещё раз.');
      if(initial&&!dialogStopConfirmed){if(!await requestDialogueStop())throw new Error('Не удалось завершить предыдущий разговор. Нажмите на шар ещё раз.');if(!currentTurn(turn)||epoch!==micEpoch)return;}
      if(context.state!=='running')throw new Error('MIC_CONTEXT_NOT_RUNNING');
      if(initial){
        // The question plays locally. Server preparation must not hold up the microphone.
        turn.connection=connect(true,false,turn.controller.signal).then(()=>true,()=>false);
        if(!asrReady)local.warm();
        if(await prompt!=='complete'||!currentTurn(turn)||epoch!==micEpoch)return;
        status.textContent='Подключаю микрофон…';
      }
      stream=await requestMicStream(r);r.stream=stream;
      if(!currentTurn(turn)||epoch!==micEpoch)return;
      if(turn)r.vad={sum:0,count:0,window:Math.max(1,Math.round(r.rate*VAD.windowSeconds)),candidate:0,voiced:0,quiet:0,started:false,noiseRms:.0001,finishReason:null};
      const source=context.createMediaStreamSource(stream),processor=context.createScriptProcessor(4096,1,1),mute=context.createGain();mute.gain.value=0;
      Object.assign(r,{stream,source,processor,mute,started:performance.now(),lastFrameAt:performance.now()});
      processor.onaudioprocess=e=>{if(recording!==r)return;r.lastFrameAt=performance.now();const channel=e.inputBuffer.getChannelData(0);const n=Math.min(channel.length,Math.floor(r.rate*15)-r.count);if(n>0){
        r.chunks.push(new Float32Array(channel.subarray(0,n)));r.count+=n;r.levelPeak=0;
        for(let i=0;i<n;i++){const value=channel[i],level=Math.abs(value);r.sumSquares+=value*value;r.peak=Math.max(r.peak,level);r.levelPeak=Math.max(r.levelPeak,level);if(level<.0001)r.silentCount++;
          if(r.vad){r.vad.sum+=value*value;r.vad.count++;if(r.vad.count===r.vad.window){vadWindow(r,Math.sqrt(r.vad.sum/r.vad.count),r.vad.count/r.rate);r.vad.sum=0;r.vad.count=0;}}
        }
      }if(r.vad?.finishReason==='silence')finishAutomatic(r,'silence');else if(r.count>=r.rate*15){if(r.turn)finishAutomatic(r,'limit');else finishRecording();}};source.connect(processor);processor.connect(mute);mute.connect(context.destination);recording=r;
      recordingStatus(r);r.ticker=setInterval(()=>recordingStatus(r),500);r.timer=setTimeout(()=>r.turn?finishAutomatic(r,'limit'):finishRecording(),VAD.maxMs);if(turn)r.noSpeechTimer=setTimeout(()=>finishAutomatic(r,'no_speech'),VAD.noSpeechMs);
    }catch(error){if(r)micMetrics(r,'error');if(epoch===micEpoch&&opened){local.stop();const text=error.name==='NotAllowedError'?'Разрешите микрофон в браузере и нажмите на шар.':error.name==='OverconstrainedError'?'Микрофон недоступен. Проверьте подключение.':error.message==='MIC_UNAVAILABLE'||error.message==='MIC_CONTEXT_NOT_RUNNING'?'Не удалось включить микрофон. Попробуйте ещё раз.':friendlyError(error);if(turn)endTurn(turn,text);else status.textContent=text;}}
    finally{if(recording!==r){stream?.getTracks().forEach(t=>t.stop());if(context)await context.close().catch(()=>{});if(r)micMetrics(r,r.phase);if(micCapture===r)micCapture=null;}releaseMicBusy(epoch);}
  }
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&opened)stopAll();});
  // The existing brief form owns its own recorder. Release only our stream
  // synchronously before that native click handler requests the microphone.
  document.getElementById('recBtn')?.addEventListener('click',()=>{if(opened||autoTurn||micCapture)stopAll('Разговор остановлен. Можно записать заявку.');},{capture:true});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){stopHealthPolling();if((autoTurn||micCapture)&&!reportContext)stopAll('Запись остановлена: вкладка скрыта.');}else scheduleHealthPoll();});
  window.addEventListener('pagehide',()=>{stopAll();});
  phase('idle');
}
