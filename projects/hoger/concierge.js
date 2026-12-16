(()=>{
'use strict';
const $=s=>document.querySelector(s),box=document.createElement('aside');
box.id='hc';box.setAttribute('aria-label','Консьерж Планари');
const mic='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><rect x="8.5" y="2" width="7" height="13" rx="3.5"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4M9 22h6"/></svg>';
box.innerHTML=`
<button id="hcOpen" aria-controls="hcCard" aria-expanded="false" aria-label="ИИ-консьерж. Какие материалы вы ищете?"><i>${mic}</i><span>ИИ-консьерж<strong>Какие материалы вы ищете?</strong></span></button>
<section id="hcCard" hidden>
<div class="hcTop"><div class="hcBar"><span class="hcDot"></span> ИИ-КОНСЬЕРЖ &nbsp; / &nbsp; ПЛАНАРИ <button id="hcX" aria-label="Закрыть консьержа">×</button></div>
<h3>Какие материалы<br>вы ищете?</h3>
<div id="hcAudio"><button id="hcMic" aria-label="Включить микрофон">${mic}</button><div><div id="hcMsg" role="status"></div><div id="hcWave" aria-hidden="true">${Array.from({length:31},(_,i)=>'<i style="--d:-'+(i*43%730)+'ms;--h:'+Math.floor(4+15*Math.abs(Math.sin(i/3)*Math.cos(.9*i)))+'px"></i>').join('')}</div></div></div></div>
<div class="hcPad">
<form id="hcForm"><input type="text" id="hcInput" placeholder="Напишите, что подобрать" maxlength="220" autocomplete="off" aria-label="Запрос консьержу"><button aria-label="Найти"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 12h16M13 5l7 7-7 7"/></svg></button></form>
<div id="hcPhrase" hidden></div>
<div id="hcReply" aria-live="polite"></div><div id="hcChips"></div>
<button id="hcExample"><span>▷</span> Послушать пример разговора</button>
<p id="hcInfo">Голос распознаётся на устройстве. При первом запуске загрузится модель, около 46 МБ.</p>
</div></section>`;
document.body.appendChild(box);
const compact=()=>box.dataset.compact=scrollY>360?'1':'0'; window.addEventListener('scroll',compact,{passive:true});compact();
const open=$('#hcOpen'),card=$('#hcCard'),msg=$('#hcMsg'),reply=$('#hcReply'),input=$('#hcInput'),key=$('#hcMic'),chips=$('#hcChips'),sample=$('#hcExample'),phrase=$('#hcPhrase');
let epoch=0,ctx,player,decoder,micStop,micSend,timeout,worklet,killTimer;
const alive=id=>epoch===id&&!card.hidden;
const setup=()=>{try{if(!ctx||ctx.state==='closed')ctx=new (window.AudioContext||window.webkitAudioContext)();if(ctx.state==='suspended')ctx.resume().catch(()=>{});return ctx}catch{return null}};
const voices={};
const file=k=>voices[k]||(voices[k]=fetch(k+'.mp3').then(r=>{if(!r.ok)throw Error('audio');return r.arrayBuffer()}).then(b=>ctx.decodeAudioData(b)).catch(()=>{delete voices[k];return null}));
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function talk(name,id){
 if(!ctx||!alive(id))return;
 const buffer=await file(name);if(!buffer||!alive(id)||ctx.state!=='running')return;
 const src=ctx.createBufferSource();src.buffer=buffer;src.connect(ctx.destination);player=src;
 await new Promise(resolve=>{src.onended=resolve;src.start();setTimeout(resolve,buffer.duration*1000+700)});
 if(player===src)player=null;
}
function phase(state,line){
 box.dataset.phase=state;msg.textContent=line;
 key.setAttribute('aria-label',state==='listen'?'Завершить запись':state==='loading'||state==='demo'||state==='process'?'Прервать':'Включить микрофон');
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
open.onclick=async()=>{
 const id=cancel();setup();if(!$('#video').hidden)$('#closevideo').click();
 card.hidden=false;open.hidden=true;open.setAttribute('aria-expanded','true');start();
 phase('say','Нажмите на микрофон и говорите');await talk('hello',id);ready(id)
};
$('#hcX').onclick=()=>{hide();open.focus({preventScroll:true})};
$('#play').addEventListener('click',hide);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!card.hidden)hide()});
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
async function record(id){
 if(!navigator.mediaDevices?.getUserMedia||!ctx.audioWorklet)throw Error('mic');
 if(!worklet)worklet=ctx.audioWorklet.addModule('listen.js').catch(e=>{worklet=null;throw e});
 await worklet;if(!alive(id))return;
 phase('loading','Разрешите доступ к микрофону');
 const stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});
 const release=()=>stream.getTracks().forEach(t=>t.stop());
 if(!alive(id)){release();return}
 try{
 const source=ctx.createMediaStreamSource(stream),node=new AudioWorkletNode(ctx,'hoger-capture',{numberOfOutputs:0});
 return await new Promise(resolve=>{
  let done=false,count=0,frames=[],active=0,silence=0,voiced=false;
  const end=keep=>{
   if(done)return;done=true;clearTimeout(killTimer);node.port.onmessage=null;source.disconnect();node.disconnect();release();micSend=micStop=null;
   if(!keep||!voiced){resolve(null);return}
   const arr=new Float32Array(count);let off=0;for(let f of frames){arr.set(f,off);off+=f.length}resolve(arr)
  };
  micStop=()=>end(false);micSend=()=>end(true);
  node.port.onmessage=({data})=>{
   frames.push(data);count+=data.length;let energy=0;for(let v of data)energy+=v*v;
   const loud=Math.sqrt(energy/data.length)>.005;
   if(loud){active+=data.length;silence=0}else silence+=data.length;
   if(active>.14*ctx.sampleRate)voiced=true;
   if(voiced&&silence>1.18*ctx.sampleRate||!voiced&&count>8*ctx.sampleRate||count>15*ctx.sampleRate)end(true);
  };
  phase('listen','Слушаю… Нажмите, чтобы закончить');
  killTimer=setTimeout(()=>end(true),15500);source.connect(node)
 })
 }finally{release()}
}
async function listen(demo=false){
 if(!demo&&micSend){micSend();return}
 if(!demo&&['loading','demo','process'].includes(box.dataset.phase)){stop();return}
 const id=cancel();resetAnswer();sample.hidden=true;input.value='';setup();
 try{
  if(!ctx||!window.WebAssembly)throw Error('model');
  phase('loading',decoder?'Готовлюсь слушать…':'Загружаю распознавание…');
  const model=await loadModel();if(!alive(id))return;
  let pcm,rate=ctx.sampleRate;
  if(demo){
   phase('demo','Консьерж · приветствие');await talk('hello',id);if(!alive(id))return;
   const clip=await file('sample');if(!clip)throw Error('audio');
   pcm=clip.getChannelData(0);rate=clip.sampleRate;
   phase('demo','Пример · голос посетительницы');await talk('sample',id)
  }else{
   await talk('wait',id);if(!alive(id))return;
   pcm=await record(id)
  }
  if(!alive(id))return;
  const text=pcm&&await decode(model,pcm,rate,id);
  if(!alive(id))return;
  if(text){await answer(text);return}
  phase('ready','Не расслышал. Повторите ещё раз');sample.hidden=false
 }catch(e){
  if(!alive(id))return;
  cancel();start();phase('ready','Можно написать свой запрос');
  reply.textContent=e.name==='NotAllowedError'?'Микрофон выключен в настройках браузера.':e.message==='mic'||e.name==='NotFoundError'?'Подключите микрофон или включите пример.':'Не удалось включить голосовой поиск. Попробуйте ещё раз.';
 }
}
sample.onclick=()=>listen(true);key.onclick=()=>listen(false);
})();
