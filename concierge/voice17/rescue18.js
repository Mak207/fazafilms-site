/* Same-origin offline speech path. No access to cookies, transcripts or recordings outside the current turn. */
export function localSpeech(site,dock,status){
 const path='/concierge/voice17/',asr=site==='torgomer'?path:'/projects/hoger/';
 let pending,context,current,answerBox,stamp=0,fade;
 const show=text=>{
   if(!text)return;
   if(!answerBox){
    answerBox=document.createElement('aside');
    answerBox.setAttribute('role','status');
    answerBox.style.cssText='position:fixed;bottom:20px;right:16px;box-sizing:border-box;width:min(380px,calc(100vw - 32px));max-height:34vh;overflow:auto;z-index:2147483600;background:#222429;color:white;font:16px/1.45 Arial,sans-serif;box-shadow:0 10px 29px #0004;border-radius:14px;padding:16px 40px 16px 17px;text-align:left;';
    const close=document.createElement('button');close.type='button';close.textContent='×';close.setAttribute('aria-label','Скрыть ответ');close.style.cssText='position:absolute;right:4px;top:3px;color:white;font-size:23px;border:0;background:transparent;cursor:pointer;width:35px;height:35px';
    close.onclick=()=>answerBox.hidden=true;
    answerBox.append(close,document.createElement('span'));
   }
   (dock.closest('dialog[open]')||document.body).appendChild(answerBox);
   answerBox.hidden=false;answerBox.lastElementChild.textContent=String(text).slice(0,1000);clearTimeout(fade);fade=setTimeout(()=>answerBox.hidden=true,23000);
 };
 function prepare(){
   try{
    if(!context||context.state==='closed')context=new (window.AudioContext||window.webkitAudioContext)();
    if(context.state==='suspended')context.resume().catch(()=>{});
   }catch{}
 }
 function stop(){
   stamp++;
   if(current){try{current.stop()}catch{}current=null}
 }
 function clear(){stop();if(answerBox)answerBox.hidden=true}
 function warm(){
  if(!pending)pending=(async()=>{
   if(!window.Vosk)await new Promise((ok,no)=>{const s=document.createElement('script');s.src=asr+'speech.js';s.onload=ok;s.onerror=no;document.head.appendChild(s)});
   const model=new Vosk.Model(new URL(asr+'ru022.bin',location.origin).href,-1);
   return await new Promise((ok,no)=>{
    const fail=()=>{clearTimeout(timer);model.worker?.terminate();no(Error('ASR'))};
    const timer=setTimeout(fail,90000);
    model.on('load',e=>{clearTimeout(timer);if(e.result)ok(model);else fail()});
    model.on('error',fail);model.worker?.addEventListener('error',fail,{once:true})
   })
  })().catch(()=>{pending=null;return null});
  return pending
 }
 async function transcribe(samples,rate,valid){
   const model=await warm();if(!valid())return '';
   if(!model)throw Error('Не загрузилась модель речи. Проверьте соединение и повторите.');
   let peak=0;for(let i=0;i<samples.length;i++)peak=Math.max(peak,Math.abs(samples[i]));
   if(peak<.00015)throw Error('Нет звука. Проверьте, включён ли микрофон Windows.');
   if(peak<.18){let g=Math.min(60,.4/peak);for(let i=0;i<samples.length;i++)samples[i]*=g}
   const d=new OfflineAudioContext(1,Math.ceil(samples.length*16000/rate),16000);
   const b=d.createBuffer(1,samples.length,rate);b.copyToChannel(samples,0);
   const src=d.createBufferSource();src.buffer=b;src.connect(d.destination);src.start();
   const pcm=(await d.startRendering()).getChannelData(0);if(!valid())return '';
   const rec=new model.KaldiRecognizer(16000);
   try{
    const result=await new Promise((ok,no)=>{
     const timer=setTimeout(()=>no(Error('Повторите запрос короткой фразой.')),19000);
     const pieces=[];let finish;
     rec.on('result',v=>{if(v.result.text)pieces.push(v.result.text);clearTimeout(finish);finish=setTimeout(()=>{clearTimeout(timer);ok(pieces.join(' ').trim())},380)});
     rec.on('partialresult',v=>{if(v.result?.partial&&valid())status.textContent=v.result.partial.slice(0,85)});
     for(let i=0;i<pcm.length;i+=4800)rec.acceptWaveformFloat(pcm.slice(i,i+4800),16000);
     rec.retrieveFinalResult();
    });
    dock.dataset.asrPath='local';return result;
   }finally{rec.remove()}
 }
 async function speak(reply,turn,active){
  if(!active())return 'stopped';
  stop();const n=stamp;const ok=()=>n===stamp&&active();
  const greet=turn?.phase==='greeting',text=reply?.answer||reply?.speech_text||reply?.speak_text||'';
  if(!greet)show(text);
  let clip=greet?'question-'+site:reply?.voiceClip||((reply?.cards?.length||reply?.navigation)?'results':'answer');
  try{
   prepare();
   const r=await fetch(path+clip+'.mp3',{signal:turn?.controller.signal});if(!r.ok)throw Error();
   const audio=await context.decodeAudioData(await r.arrayBuffer());if(!ok())return 'stopped';
   if(context.state!=='running')throw Error();
   const node=context.createBufferSource();node.buffer=audio;node.connect(context.destination);current=node;
   dock.dataset.voicePath='taif-nk';dock.dataset.voiceClip=clip;
   await new Promise(done=>{node.onended=done;node.start();setTimeout(done,audio.duration*1000+700)});
   if(current===node)current=null;
   return ok()?'complete':'stopped'
  }catch{if(ok()){dock.dataset.voicePath='unavailable';status.textContent=greet?'Скажите, что вы ищете':'Ответ на экране'}return ok()?'complete':'stopped'}
 }
 return {warm,transcribe,prepare,speak,stop,clear,show}
}
