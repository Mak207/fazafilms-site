import {learningState} from './rhythm.js'
import sequence from './timeline.json'
const blocks=sequence.filter(s=>!['site','outro'].includes(s.k))
export function span(id){
 const list=blocks.filter(s=>s.stage===id)
 if(!list.length)return
 return [list[0].a/24,list.at(-1).z/24]
}
export function narrationState(id,p=0){
 const bounds=span(id);if(!bounds)return null;
 const sec=bounds[0]+(bounds[1]-bounds[0])*Math.max(0,Math.min(.999999,p));
 const scene=blocks.find(s=>s.stage===id&&sec>=s.a/24&&sec<s.z/24);
 return scene?{...learningState(scene,sec),kind:scene.k,seconds:sec,scene}:null;
}
export function narration(onProgress,onStop){
 const a=new Audio()
 a.preload='none'
 let source='',requested=false,nextFrame=0,token=0
 function stop(){token++;requested=false;cancelAnimationFrame(nextFrame);a.pause()}
 function play(id,t=0){
  stop()
  const run=token,b=span(id)
  if(!b)return
  source=id
  requested=true
  if(!a.getAttribute('src'))a.src='./guide16.m4a'
  const [lo,hi]=b,seek=lo+(hi-lo)*Math.min(.997,Math.max(0,t))
  function loop(){
   if(!requested||token!==run)return
   if(!a.seeking&&a.readyState>=2){
    const sec=a.currentTime
    if(sec>=hi-.065){stop();onStop(true);return}
    const line=blocks.find(s=>sec>=s.a/24&&sec<s.z/24&&s.stage===id)?.lines.find(l=>sec>=(l.speech_start??l.start)-.12&&sec<(l.speech_end??l.end)+.14)
    onProgress(Math.max(0,(sec-lo)/(hi-lo)),line?.text||'')
   }
   nextFrame=requestAnimationFrame(loop)
  }
  a.currentTime=seek
  a.play().then(()=>{if(run===token){if(a.currentTime<lo-.15||a.currentTime>hi)a.currentTime=seek;loop()}}).catch(()=>{if(token===run){stop();onStop(false)}})
 }
 return {play,stop,get running(){return requested},get source(){return source}}
}
export function stillMode(data,initial){
 const stages=data.stages,by=id=>stages.find(s=>s.id===id)
 let current='',pos=0,siteView=false
 const parentMessage=(type,extra={})=>{if(window.parent!==window)parent.postMessage({namespace:'taif-viewer',version:1,type,...extra},location.origin)}
 document.body.innerHTML=`<article id="accessible"><div class="wall"><img id="still" alt=""></div><div class="read"><small>ТАИФ-НК  /  ИЛЛЮСТРАЦИИ</small><h2 id="ttl"></h2><p id="desc"></p><select aria-label="Выбрать стадию" id="stageList"></select><div class="opts"><button id="back13">Назад</button><button id="advance13">Далее</button><button id="audio13">Слушать</button><button id="video13">Смотреть эпизод</button></div><p id="caption" aria-live="polite"></p><section id="paths"></section></div></article>`
 const $=s=>document.getElementById(s)
 const css=document.createElement('style');css.textContent=`
 body{background:#081a24!important;display:block!important;overflow:auto!important;color:#e5f3f5}
 #accessible{display:grid;grid-template-columns:58% 42%;min-height:100%;font:15px/1.5 system-ui;color:#e5f3f5;background:#0e2430}
 #accessible .wall{display:grid;align-items:center;background:#081822}
 #accessible img{display:block;width:100%;max-height:100vh;object-fit:contain}
 #accessible .read{padding:clamp(16px,3vw,44px);max-height:100vh;overflow:auto}
 #accessible h2{color:#fff;font-size:26px;margin:9px 0}
 #accessible select,#accessible button{border:1px solid #477082;padding:10px 12px;border-radius:8px;color:#dcf7f5;background:#173847;font:600 14px/1.3 system-ui;cursor:pointer;white-space:normal;height:auto}
 #accessible small,#caption{color:#8ce5ce}
 #accessible select,#paths button{display:block;max-width:100%;width:100%;text-align:left;margin:9px 0}
 #accessible .opts{display:flex;gap:7px;flex-wrap:wrap}
 #accessible #audio13{background:#9ee3d5;color:#092634}
 @media(max-width:800px){#accessible{display:block}#accessible .read{max-height:none}#accessible img{max-height:40vh}#accessible h2{font-size:21px}}
 `;document.head.append(css)
 const voice=narration((p,line)=>{pos=p;$('caption').textContent=line},ok=>{pos=0;$('audio13').textContent='Слушать';$('caption').textContent=ok?'':'Не удалось запустить звук. Попробуйте ещё раз.'})
 function stop(){voice.stop();$('audio13').textContent='Слушать'}
 $('stageList').add(new Option('Общий вид предприятия','site'))
 for(let s of stages)$('stageList').add(new Option(s.title,s.id))
 function show(id){
  stop();pos=0;siteView=id==='site'
  const s=by(id)||by('primary_distillation')
  current=siteView?'site':s.id
  $('stageList').value=current
  $('ttl').textContent=siteView?'Площадка ТАИФ-НК':s.title
  $('desc').textContent=siteView?'Выберите стадию, чтобы рассмотреть аппарат и прослушать объяснение.':s.plant+' · '+s.description
  $('still').src=siteView?'../media/hero-v16.webp':'./'+current+'.webp?v=16'
  $('still').alt=$('ttl').textContent
  $('caption').textContent='';$('audio13').hidden=siteView
  $('video13').hidden=!siteView&&!blocks.slice(0,17).some(b=>b.stage===current)
  $('paths').replaceChildren()
  for(let f of data.flows.filter(f=>f.from===current&&by(f.to))){const b=document.createElement('button');b.textContent=f.label+' → '+by(f.to).title;b.onclick=()=>show(f.to);$('paths').append(b)}
  $('back13').disabled=siteView;$('advance13').disabled=current===stages.at(-1).id
  document.querySelector('.read').scrollTop=0;window.scrollTo(0,0)
  parentMessage('state',{state:{process:{active:!siteView,stageId:current}},still:true})
 }
 $('stageList').onchange=e=>show(e.target.value)
 $('back13').onclick=()=>show(stages[stages.indexOf(by(current))-1]?.id||'site')
 $('advance13').onclick=()=>show(stages[stages.indexOf(by(current))+1]?.id||'site')
 $('audio13').onclick=()=>{if(voice.running){stop();$('audio13').textContent='Продолжить';return}voice.play(current,pos);$('audio13').textContent='Пауза'}
 $('video13').onclick=()=>{stop();if(parent!==window)parentMessage('film.open',{stageId:current});else location.assign('../?v=16&episode='+encodeURIComponent(current)+'#film')}
 window.addEventListener('message',e=>{
  if(e.source!==parent||e.origin!==location.origin||e.data?.namespace!=='taif-viewer'||e.data.type!=='command')return
  const m=e.data;if(m.command==='process.pause'){stop();return}
  if(m.command==='map.show'){show(m.stageId||'site');return}
  if(['process.open','process.step','process.close'].includes(m.command))show(m.command==='process.close'?'site':m.stageId||'primary_distillation')
 })
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
 show(new URLSearchParams(location.search).get('map')||initial);parentMessage('ready',{still:true})
}

