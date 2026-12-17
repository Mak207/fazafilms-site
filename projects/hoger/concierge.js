(()=>{
'use strict';
const $=s=>document.querySelector(s),box=document.createElement('aside');
box.id='hc';box.setAttribute('aria-label','Подбор материалов');
const mic='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><rect x="8.5" y="2" width="7" height="13" rx="3.5"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4M9 22h6"/></svg>';
box.innerHTML=`
<button id="hcOpen" type="button" aria-controls="hcCard" aria-haspopup="dialog" aria-expanded="false" aria-label="Нажмите для быстрого ответа"><span class="hcHint" aria-hidden="true">Нажмите для быстрого ответа</span><span class="fc-orb" aria-hidden="true"><span class="fc-orb-flow"></span><span class="fc-orb-light"></span><span class="fc-orb-core"></span></span></button>
<section id="hcCard" hidden role="dialog" aria-label="Какие материалы вы ищете?">
<div class="hcTop"><div class="hcBar"><h3>Какие материалы<br>вы ищете?</h3><button id="hcX" aria-label="Закрыть подбор материалов">×</button></div>
<div id="hcAudio"><button id="hcMic" aria-label="Включить микрофон">${mic}</button><div><div id="hcMsg" role="status"></div><div id="hcWave" role="meter" aria-label="Уровень микрофона" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div></div></div>
<label id="hcSource" hidden>Микрофон<select id="hcDevice" aria-label="Выберите микрофон"><option value="">Системный по умолчанию</option></select></label></div>
<div class="hcPad">
<form id="hcForm"><input type="text" id="hcInput" placeholder="Напишите, что подобрать" maxlength="220" autocomplete="off" aria-label="Что подобрать"><button aria-label="Найти"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 12h16M13 5l7 7-7 7"/></svg></button></form>
<div id="hcPhrase" hidden></div>
<div id="hcReply" aria-live="polite"></div><div id="hcChips"></div>
<button id="hcExample"><span>▷</span> Послушать пример разговора</button>
<p id="hcInfo">Голос распознаётся на устройстве. При первом запуске загрузится модель, около 46 МБ.</p>
</div></section>`;
document.body.appendChild(box);
const open=$('#hcOpen'),card=$('#hcCard'),msg=$('#hcMsg'),reply=$('#hcReply'),input=$('#hcInput'),key=$('#hcMic'),chips=$('#hcChips'),sample=$('#hcExample'),phrase=$('#hcPhrase');
let epoch=0,ctx,player,decoder,micStop,micSend,timeout,worklet,killTimer;
const device=$('#hcDevice'),sourcePicker=$('#hcSource'),meter=$('#hcWave');
let granted=false;
const alive=id=>epoch===id&&!card.hidden;
const setup=()=>{try{if(!ctx||ctx.state==='closed')ctx=new (window.AudioContext||window.webkitAudioContext)();if(ctx.state==='suspended')ctx.resume().catch(()=>{});return ctx}catch{return null}};
const voices={};
const file=k=>voices[k]||(voices[k]=fetch(k+'.mp3').then(r=>{if(!r.ok)throw Error('audio');return r.arrayBuffer()}).then(b=>ctx.decodeAudioData(b)).catch(()=>{delete voices[k];return null}));
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function talk(name,id){
 if(!ctx||!alive(id))return;
 const buffer=await Promise.race([file(name),delay(6000)]);
 if(!buffer||!alive(id))return;
 if(ctx.state==='suspended')await Promise.race([ctx.resume().catch(()=>{}),delay(1000)]);
 if(!alive(id)||ctx.state!=='running')return;
 const src=ctx.createBufferSource();src.buffer=buffer;src.connect(ctx.destination);player=src;
 await new Promise(resolve=>{src.onended=resolve;src.start();setTimeout(resolve,buffer.duration*1000+700)});
 if(player===src)player=null;
}
function phase(state,line){
 box.dataset.phase=state;msg.textContent=line;
 if(state!=='listen')level(0);
 key.setAttribute('aria-label',state==='listen'?'Завершить запись':state==='question'?'Прервать вопрос и отменить запись':state==='loading'||state==='demo'||state==='process'?'Прервать':'Включить микрофон');
}
function cancel(){
 epoch++;clearTimeout(timeout);clearTimeout(killTimer);if(player){try{player.stop()}catch{}player=null}
 if(micStop)micStop();micStop=micSend=null;
 return epoch
}
function hide(){
 cancel();card.hidden=true;open.hidden=false;open.setAttribute('aria-expanded','false');
 if(ctx?.state==='running')ctx.suspend().catch(()=>{});
}
function utterance(v){v=v.replace(/шлифованн(ое|ый|ые) сталь/ig,'шлифованная сталь').replace(/^./,a=>a.toUpperCase());phrase.hidden=!v;phrase.textContent=v?'«'+v+'»':''}
function resetAnswer(){reply.textContent='';chips.replaceChildren();utterance('');sample.hidden=false}
function choices(items){
 chips.replaceChildren();
 for(const t of items||[]){const a=document.createElement('button');a.textContent=t;a.onclick=()=>{input.value=t;answer(t)};chips.append(a)}
}
function start(){resetAnswer();choices(['Бронза','Плинтусы','Зеркальная сталь','Расчёт'])}
function ready(id){if(alive(id))phase('ready','Нажмите на микрофон и говорите')}
open.onclick=()=>{
 if(!$('#video').hidden)$('#closevideo').click();
 card.hidden=false;open.hidden=true;open.setAttribute('aria-expanded','true');
 card.scrollTop=0;listen(false,true);key.focus({preventScroll:true})
};
$('#hcX').onclick=()=>{hide();open.focus({preventScroll:true})};
$('#play').addEventListener('click',hide);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!card.hidden)$('#hcX').click()});
window.addEventListener('pagehide',hide);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!card.hidden)hide()});
document.addEventListener('pointerdown',e=>{if(!card.hidden&&!box.contains(e.target))hide()});
function actionButton(label,fn){let a=document.createElement('button');a.className='hcAction';a.textContent=label;a.onclick=fn;reply.append(a);return a}
function stop(){
 const id=cancel();start();ready(id);
}
async function answer(raw){
 const q=raw.trim().replace(/шлифованн(ое|ый|ые) сталь/ig,'шлифованная сталь');if(!q){input.focus();return}
 const id=cancel();setup();resetAnswer();input.blur();input.value='';utterance(q);
 const a=window.hogerIntent(q);
 if(a.type==='video'){hide();$('#play').click();return}
 if(a.type==='link'&&/^https:\/\/hoger\.pro\/[a-z0-9_\-/]*$/i.test(a.url)){
  phase('say','Перехожу на сайт Хёгер');reply.textContent=a.name;sample.hidden=true;
  const go=()=>{if(alive(id)){hide();location.assign(a.url)}};
  actionButton('Открыть сейчас ↗',go);actionButton('Отмена',stop);
  const voice=/плинтус/i.test(a.name)?'plinth':a.url.endsWith('/services/frames/')?'portals':'catalog';
  const tick=performance.now();timeout=setTimeout(go,8500);
  await talk(voice,id);
  if(alive(id)){clearTimeout(timeout);timeout=setTimeout(go,Math.max(800,4100-performance.now()+tick))}
  return
 }
 let result;
 if(a.type==='apply')result=window.applyHogerIntent(a);
 if(!result||result.error){
  const note=result?.error||a.message||'Уточните материал или изделие.';
  reply.textContent=note;choices(a.choices?.length?a.choices:['Сталь','Латунь','Плинтусы']);
  phase('say','Уточним запрос');await talk('clarify',id);ready(id);return
 }
 const label=result.summary;
 const kind=a.step===2?'cost':a.compare?'compare':a.step===0?'room':
  result.c===2?'powder':result.c===0?({'Латунь':'brass','Медь':'copper','Алюминий':'alum'}[result.metal]||'done'):
  result.k===13&&result.f===0?'bronze':result.k===1?'champ':'done';
 reply.textContent=label;sample.hidden=true;
 const sub=document.createElement('small');sub.textContent=a.step===2?'Предварительный расчёт':result.metal+' · '+result.coating;reply.append(sub);
 actionButton('Посмотреть ↓',()=>{hide();$('.work').scrollIntoView({block:'start'})});
 phase('say',a.step===2?'Расчёт готов':a.compare?'Показываю сравнение':a.step===0?'Показываю раскладку':'Отделка выбрана');
 await Promise.race([document.fonts.ready,delay(250)]);
 if(!alive(id))return;
 $('.work').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 await talk(kind,id);if(alive(id))timeout=setTimeout(hide,850)
}
$('#hcForm').onsubmit=e=>{e.preventDefault();answer(input.value)};
input.oninput=()=>{if(box.dataset.phase!=='ready'){const id=cancel();resetAnswer();ready(id)}};
function loadModel(){
 if(decoder)return decoder;
 decoder=(async()=>{
  if(!window.Vosk)await new Promise((ok,no)=>{const s=document.createElement('script');s.src='speech.js';s.onload=ok;s.onerror=no;document.head.appendChild(s)});
  const model=new Vosk.Model(new URL('ru022.bin',document.baseURI).href,-1);

  return new Promise((ok,no)=>{
   const fail=()=>{clearTimeout(timer);model.worker?.terminate();no(Error('model'))};
   const timer=setTimeout(fail,110000);
   model.on('load',e=>{clearTimeout(timer);if(e.result)ok(model);else fail()});
   model.on('error',fail);model.worker?.addEventListener('error',fail,{once:true})
  })
 })().catch(e=>{decoder=null;throw e});
 return decoder
}
async function decode(model,pcm,rate,id){
 phase('process','Распознаю запрос…');
 const dest=new OfflineAudioContext(1,Math.ceil(pcm.length*16000/rate),16000);
 const buf=dest.createBuffer(1,pcm.length,rate);buf.copyToChannel(pcm,0);
 const src=dest.createBufferSource();src.buffer=buf;src.connect(dest.destination);src.start();
 const data=(await dest.startRendering()).getChannelData(0);
 if(!alive(id))return '';
 const recog=new model.KaldiRecognizer(16000);
 try{
  return await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(Error('decode')),14000);
   const words=[];let finish;
   recog.on('result',e=>{
    if(e.result.text)words.push(e.result.text);
    clearTimeout(finish);finish=setTimeout(()=>{clearTimeout(timer);resolve(words.join(' ').trim())},240)
   });
   recog.on('partialresult',e=>{if(alive(id)&&e.result.partial)utterance(e.result.partial)});
   for(let j=0;j<data.length;j+=4800)recog.acceptWaveformFloat(data.slice(j,j+4800),16000);
   recog.retrieveFinalResult()
  })
 }finally{recog.remove()}
}
function level(rms){
 const value=Math.round(Math.max(0,Math.min(1,(20*Math.log10(Math.max(1e-6,rms))+84)/78))*100);
 meter.style.setProperty('--level',value+'%');meter.setAttribute('aria-valuenow',String(value));
}
function loadCapture(){
 if(!ctx?.audioWorklet||!window.AudioWorkletNode)return;
 if(!worklet)worklet=ctx.audioWorklet.addModule('listen.js').then(()=>true).catch(()=>{worklet=null;return false});
 return worklet
}
async function listInputs(id,force=false){
 try{
  const devices=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='audioinput'&&d.deviceId&&d.deviceId!=='communications');
  if(!alive(id))return;
  const preferred=device.value,system=devices.find(d=>d.deviceId==='default');
  const label=system?.label?.replace(/^.*? - /,'')||'Системный по умолчанию';
  device.replaceChildren(new Option(system?.label?'По умолчанию · '+label:label,''));
  let n=0;
  for(const d of devices)if(d.deviceId!=='default')device.add(new Option(d.label||'Микрофон '+(++n),d.deviceId));
  if(preferred&&devices.some(d=>d.deviceId===preferred))device.value=preferred;
  sourcePicker.hidden=device.options.length<2||(!force&&!preferred&&device.options.length<3);
  device.title=device.selectedOptions[0].text
 }catch{}
}
device.onchange=()=>{
 const id=cancel();start();ready(id);device.title=device.selectedOptions[0].text;
 phase('ready','Вход выбран. Нажмите на микрофон')
};
function failMic(id,code){
 if(!alive(id))return;
 const [title,detail]=({
  denied:['Нет доступа к микрофону','Разрешите микрофон для fazafilms.ru в настройках браузера и проверьте доступ в системе.'],
  missing:['Микрофон не найден','Проверьте подключение или выберите другой вход.'],
  busy:['Не удалось открыть микрофон','Проверьте, не занят ли он другим приложением, или выберите другой вход.'],
  silent:['Нет сигнала с микрофона','Проверьте клавишу отключения микрофона и громкость входа в настройках звука. В Windows откройте «Звук» → «Ввод».'],
  weak:['Очень тихий сигнал','Подойдите ближе к микрофону или увеличьте громкость входа и повторите вопрос.'],
  unclear:['Не удалось разобрать речь','Повторите запрос после появления индикатора уровня или напишите его ниже.'],
  capture:['Нет звука от устройства','Выберите другой микрофон либо перезапустите браузер и повторите запрос.'],
  unavailable:['Голосовой ввод недоступен','Откройте страницу в браузере с поддержкой микрофона или напишите свой вопрос.'],
  model:['Не удалось загрузить распознавание','Проверьте подключение к интернету и повторите попытку. Можно написать свой запрос.'],
  failed:['Голосовой поиск прерван','Повторите попытку или напишите свой запрос.']
 })[code]||['Голосовой поиск прерван','Повторите попытку или напишите свой запрос.'];
 start();phase('ready',title);reply.textContent=detail;
 if(granted&&code!=='denied')listInputs(id,true)
}
async function record(id){
 if(!navigator.mediaDevices?.getUserMedia)throw Error('unavailable');
 const audio={channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true};
 if(device.value)audio.deviceId={exact:device.value};
 phase('loading','Разрешите доступ к микрофону');
 // Capture does not depend on the speech model being ready.
 const stream=await navigator.mediaDevices.getUserMedia({audio,video:false});
 const release=()=>stream.getTracks().forEach(t=>t.stop());
 if(!alive(id)){release();return}
 granted=true;listInputs(id);
 const track=stream.getAudioTracks()[0];
 if(!track){release();throw Error('missing')}
 // Closing the card must also release a track while AudioContext.resume is pending.
 micStop=release;
 let node,source;
 try{
  if(ctx.state!=='running')await Promise.race([ctx.resume(),delay(2000)]);
  if(!alive(id))return;
  if(ctx.state!=='running')throw Error('capture');
  source=ctx.createMediaStreamSource(stream);
  // Start immediately even when the worklet is still downloading.
  const loaded=worklet&&await Promise.race([worklet,delay(30).then(()=>false)]);
  if(!alive(id))return;
  if(loaded)try{node=new AudioWorkletNode(ctx,'hoger-capture',{numberOfOutputs:0})}catch{}
  if(!node)node=ctx.createScriptProcessor(2048,1,1);
  return await new Promise((resolve,reject)=>{
   let done=false,count=0,frames=[],active=0,silence=0,voiced=false,peak=0,highest=0,shown=false;
   const rate=ctx.sampleRate,history=[];
   const end=(keep,error)=>{
    if(done)return;done=true;clearTimeout(killTimer);micSend=micStop=null;
    if(!keep){resolve(null);return}
    if(error||!count){reject(Error(error||'capture'));return}
    if(peak<=.00004){reject(Error('silent'));return}
    if(!voiced){reject(Error(highest<.003?'weak':'unclear'));return}
    const arr=new Float32Array(count);
    let at=0;
    for(const f of frames){arr.set(f,at);at+=f.length}
    // Raise quiet speech only. Never feed an empty or entirely flat track to ASR.
    const gain=Math.min(120,.96/peak,Math.max(1,.08/highest));
    if(gain>1)for(let i=0;i<arr.length;i++)arr[i]*=gain;
    resolve({pcm:arr,rate,quiet:highest<.005})
   };
   micStop=()=>end(false);micSend=()=>end(true);
   track.onended=()=>end(true,'missing');
   const chunk=data=>{
    if(done)return;
    frames.push(data);count+=data.length;let energy=0;
    for(const v of data){energy+=v*v;peak=Math.max(peak,Math.abs(v))}
    const rms=Math.sqrt(energy/data.length);
    highest=Math.max(highest,rms);level(rms);
    history.push(rms);if(history.length>48)history.shift();
    const noise=history.length>=7?history.slice().sort((a,b)=>a-b)[Math.floor(history.length*.15)]:0;
    // A sustained quiet syllable must not become its own noise floor.
    const threshold=Math.max(.00016,Math.min(.004,noise*2.7));
    const loud=rms>(voiced?Math.min(threshold,Math.max(.00016,highest*.25)):threshold);
    if(loud){active+=data.length;silence=0}else silence+=data.length;
    if(active>=.11*rate)voiced=true;
    if(!shown&&count>rate*2&&peak<=.00004){shown=true;msg.textContent='Сигнала нет. Микрофон включён?'}
    if(shown&&peak>.00004){shown=false;msg.textContent='Слушаю… Нажмите, чтобы закончить'}
    if((voiced&&silence>1.3*rate)||(!voiced&&count>9*rate)||count>15*rate)end(true)
   };
   if(node.port)node.port.onmessage=e=>chunk(e.data);
   else{node.onaudioprocess=e=>chunk(new Float32Array(e.inputBuffer.getChannelData(0)));node.connect(ctx.destination)}
   phase('listen','Слушаю… Нажмите, чтобы закончить');
   killTimer=setTimeout(()=>end(true),15500);source.connect(node)
  })
 }finally{
  if(micStop===release)micStop=null;
  track.onended=null;release();
  if(node?.port)node.port.onmessage=null;else if(node)node.onaudioprocess=null;
  source?.disconnect();node?.disconnect()
 }
}
async function listen(demo=false,ask=false){
 if(!demo&&!ask&&micSend){micSend();return}
 if(!demo&&!ask&&['question','loading','demo','process'].includes(box.dataset.phase)){stop();return}
 const id=cancel();setup();start();sample.hidden=demo;input.value='';
 try{
  if(!ctx)throw Error('unavailable');
  if(ask)phase('question','Микрофон включится после вопроса');
  const question=ask?talk('question-hoger',id):null;
  loadCapture();if(granted)listInputs(id);
  const loading=window.WebAssembly?loadModel().catch(()=>null):null;
  // Keep the spoken question out of the recording. A stop, typed reply or
  // closed dialog invalidates this turn before any microphone request.
  if(question){await question;if(!alive(id))return}
  if(!loading)throw Error('unavailable');
  let clip,quiet=false;
  if(!demo){
   const rec=await record(id);if(!alive(id)||!rec)return;
   clip=rec;quiet=rec.quiet;
   phase('loading','Запрос записан. Загружаю распознавание…')
  }else phase('loading','Загружаю распознавание…');
  const model=await loading;if(!alive(id))return;
  if(!model)throw Error('model');
  if(demo){
   phase('demo','Пример вопроса');await talk('question-hoger',id);if(!alive(id))return;
   const buf=await file('sample');if(!buf)throw Error('audio');
   clip={pcm:buf.getChannelData(0),rate:buf.sampleRate};
   phase('demo','Пример · голос посетительницы');await talk('sample',id)
  }
  if(!alive(id))return;
  const text=await decode(model,clip.pcm,clip.rate,id);
  if(!alive(id))return;
  if(text){await answer(text);return}
  failMic(id,quiet?'weak':'unclear')
 }catch(e){
  if(!alive(id))return;
  const code=({NotAllowedError:'denied',SecurityError:'denied',NotFoundError:'missing',OverconstrainedError:'missing',NotReadableError:'busy',AbortError:'busy'})[e.name]||e.message;
  failMic(cancel(),code)
 }
}
sample.onclick=()=>listen(true);key.onclick=()=>listen(false);
})();
