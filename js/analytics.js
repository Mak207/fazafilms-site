// Public pages only. Do not copy form fields, speech, configuration URLs or contact details.
(() => {
 'use strict';
 if(location.hostname !== 'fazafilms.ru' || window.__fazaAnalytics) return;
 window.__fazaAnalytics = true;
 const key='faza_skip_stats_v1', forwarding=document.currentScript?.dataset.fazaForward==='1';
 function internal(){
  try{if(localStorage.getItem(key)==='1')return true}catch{}
  try{return document.cookie.split(';').some(x=>x.trim()===key+'=1')}catch{return false}
 }
 function remember(off){
  try{if(off)localStorage.setItem(key,'1');else localStorage.removeItem(key)}catch{}
  try{document.cookie=key+'='+(off?'1':'')+'; Path=/; Max-Age='+(off?34560000:0)+'; Secure; SameSite=Lax'}catch{}
 }
 const command=location.hash.match(/^#faza-stats-(off|on|check)$/);
 if(command&&window===window.top){
  if(command[1]!=='check')remember(command[1]==='off');
  const off=internal();
  history.replaceState(null,'',location.pathname);
  document.title=off?'FAZA STATS OFF':'FAZA STATS ON';
  const notice=document.createElement('div');
  notice.style.cssText='position:fixed;inset:0;display:grid;place-items:center;z-index:2147483647;background:#1e1e1e;color:white;font:22px/1.5 system-ui;text-align:center;padding:40px';
  notice.textContent=off?'Просмотры из этого браузера исключены из статистики Фазафилмс. Окно можно закрыть.':'Учёт визитов для этого браузера включён. Окно можно закрыть.';
  document.body.appendChild(notice);
  return;
 }
 if(internal()){remember(true);return}
 if(navigator.webdriver || navigator.globalPrivacyControl === true || navigator.doNotTrack==='1')return;
 const path=location.pathname.replace(/\/index\.html?$/i,'/'),counter=113826620;
 const href=new URL(location.href),target=new URL(location.origin+path);
 for(const k of ['utm_source','utm_medium','utm_campaign','utm_content','utm_term','yclid','gclid','ysclid']){
  const v=href.searchParams.get(k);
  if(v&&/^[a-zа-яё0-9._~+: -]{1,120}$/i.test(v)&&!/\d{10}/.test(v.replace(/[- +]/g,''))||v&&['yclid','gclid','ysclid'].includes(k)&&/^[a-zA-Z0-9_-]{1,140}$/.test(v))target.searchParams.set(k,v);
 }
 let referer='';
 try{const r=new URL(document.referrer);if(/^https?:$/.test(r.protocol))referer=r.origin+(r.origin===location.origin?r.pathname:'/')}catch{}
 function boot(){
  if(internal())return;
  window.ym=window.ym||function(){(window.ym.a=window.ym.a||[]).push(arguments)};
  window.ym.l=Date.now();
  const script=document.createElement('script');
  script.async=true;script.src='https://mc.yandex.ru/metrika/tag.js';script.referrerPolicy='origin';
  document.head.appendChild(script);
  const ym=(...args)=>{if(!internal())window.ym(counter,...args)};
  ym('init',{defer:true,webvisor:false,clickmap:false,trackLinks:false,trackHash:false,accurateTrackBounce:true,url:target.href});
  const seen=new Set(),last=new Map();
  function mark(label,repeat=false){
   if(!label||(!repeat&&seen.has(label))||Date.now()-(last.get(label)||0)<650)return;
   seen.add(label);last.set(label,Date.now());
   ym('params',{faza25:{[path]:label}});
  }
  function page(){
   ym('hit',target.href,{referer,title:document.title,params:{faza25:{[path]:window.top===window?'view':'embedded'}}});
  }
  page();
  window.addEventListener('pageshow',e=>{if(e.persisted&&!internal()){seen.clear();last.clear();page()}});
  const isHoger=path==='/projects/hoger/';
  // Count time actually played in a visible tab. Seeking or resuming never fills skipped intervals.
  const movies=new WeakMap();
  function sample(v,reset=false){
   if(!(v instanceof HTMLVideoElement)||v.hidden)return;
   let m=movies.get(v);
   if(!m)return;
   const now=performance.now(),t=v.currentTime;
   if(!reset&&!document.hidden&&!v.seeking&&m.prev!=null&&v.getClientRects().length){
    const jump=t-m.prev,dt=(now-m.wall)/1000;
    if(jump>0&&jump<=Math.min(3,dt*Math.max(1,v.playbackRate)+.2)){
     for(let i=Math.ceil(m.prev*4);i<t*4;i++)m.times.add(i);
     const seconds=m.times.size/4;
     if(isFinite(v.duration)&&v.duration>0)for(const pct of [25,50,75,90]){
      if(seconds>=pct*v.duration/100)mark('video_'+pct);
     }
     if(isHoger)for(const [label,start,end] of [['voice',12,29],['comparison',62,69],['estimate',77,84.9],['email',85,97],['sales',97,107.8],['service',108,130]]){
      if(t>=start&&t<end){
       m.parts[label]=(m.parts[label]||0)+Math.max(0,t-Math.max(start,m.prev));
       if(m.parts[label]>=2)mark('scene_'+label);
      }
     }
    }
   }
   m.prev=document.hidden||v.seeking?null:t;m.wall=now;
  }
  function start(v){
   if(!(v instanceof HTMLVideoElement)||v.hidden||document.hidden||!v.getClientRects().length)return;
   if(!movies.has(v))movies.set(v,{times:new Set(),parts:{},prev:null,wall:0,started:false});
   const m=movies.get(v);
   if(!m.started){m.started=true;mark(v.autoplay&&!isHoger?'video_auto':'video_start',true)}
   sample(v,true);
  }
  document.addEventListener('playing',e=>start(e.target),true);
  document.addEventListener('timeupdate',e=>sample(e.target),true);
  for(const name of ['seeking','seeked','pause'])document.addEventListener(name,e=>sample(e.target,true),true);
  document.addEventListener('ended',e=>{
   const m=movies.get(e.target);
   if(m?.started){if(!document.hidden)mark('video_end',true);movies.delete(e.target)}
  },true);
  function playing(){document.querySelectorAll('video').forEach(v=>{if(document.hidden)sample(v,true);else if(!v.paused)start(v)})}
  document.addEventListener('visibilitychange',playing);playing();
  const actions={pin:'compare_pin',prices:'prices',download:'download_click',copy:'link_click',print:'print_click',email:'draft_click',zoom:'expand',hcOpen:'assistant_open',hcExample:'assistant_demo',hcMic:'mic_click',reset:'reset'};
  const materials=['steel304','steel430','aluminum','brass','copper','galvanized'];
  const shades=['prestige_gold','champagne','nickel_silver','silver','dark_gold','smoky_black','red_bronze','rose_halmek','rosy','onyx','light_bronze','rose_hwa','brass','bronze'];
  const coats=['bare','pvd','powder'];
  document.addEventListener('click',e=>{
   const el=e.target.closest?.('button,a');if(!el)return;
   const href=el.getAttribute('href')||'';
   if(href==='#contact'||/^(mailto:|tel:)/.test(href))ym('reachGoal','contact_click');
   else if(el.classList.contains('card'))ym('reachGoal','portfolio_click');
   else if(href==='https://panel.fazafilms.ru/workplace')ym('reachGoal','cabinet_click');
   if(el.tagName==='A'){
    if(href.startsWith('tel:'))mark('phone_click',true);
    if(href.startsWith('mailto:')&&el.id!=='email')mark('mail_click',true);
    if(/^https:\/\/hoger\.pro\//.test(href))mark('hoger_site',true);
    if(/^https:\/\/planari\.ru\//.test(href))mark('planari_site',true);
   }
   if(!isHoger)return;
   if(Object.hasOwn(actions,el.id))mark(actions[el.id],true);
   if(href==='#config')mark('config_click',true);
   if(el.matches('#hcChips button'))mark('assistant_choice',true);
   if(el.matches('#hcReply button'))mark('assistant_result_click',true);
   const {key,i,preset}=el.dataset;
   if(/^\d+$/.test(i||'')){
    const value=(key==='m'?materials:key==='c'?coats:key==='k'?shades:[])[Number(i)];
    if(value)mark((key==='m'?'metal_':key==='k'?'color_':'coat_')+value,true);
   }
   if(['0','5','12'].includes(preset))mark('project_'+preset,true);
  },true);
  window.addEventListener('faza:brief-success',()=>ym('reachGoal','brief_success'));
  document.addEventListener('submit',e=>{if(isHoger&&e.target.id==='hcForm')mark('assistant_text_query',true)},true);
  if(!isHoger)return;
  document.addEventListener('change',e=>{
   if(e.target.closest?.('#geo'))mark('dimensions_change',true);
   if(e.target.closest?.('#finish'))mark('finish_change',true);
   if(e.target.id==='swipe')mark('compare_slide',true);
  },true);
  document.addEventListener('toggle',e=>{if(e.target.open&&e.target.closest?.('#summary'))mark(e.target.querySelector('#cut')?'specification':'formula',true)},true);
  const voice=document.querySelector('#hc');
  if(voice)new MutationObserver(()=>{
   const phase=voice.dataset.phase;
   if(['listen','say','process'].includes(phase))mark('assistant_'+phase,true);
  }).observe(voice,{attributes:true,attributeFilter:['data-phase']});
  if('IntersectionObserver' in window){
   const timers=new WeakMap();
   const ob=new IntersectionObserver(entries=>{
    for(const entry of entries){
     const el=entry.target;
     clearTimeout(timers.get(el));
     if(entry.isIntersecting&&entry.intersectionRatio>=.18){
      timers.set(el,setTimeout(()=>{
       if(document.hidden||!el.getClientRects().length)return;
       const name={stage:'config_view',finish:'finish_view',cost:'calculation',compare:'comparison',schematic:'layout',presets:'examples',dimensions:'dimensions_view'}[el.id];
       if(name)mark(name);
      },800));
     }
    }
   },{threshold:[0,.18]});
   document.querySelectorAll('#stage,#finish,#cost,#compare,#schematic,#presets,#dimensions').forEach(x=>ob.observe(x));
  }
 }
 function visible(){if(!document.hidden){document.removeEventListener('visibilitychange',visible);boot()}}
 const load=()=>document.hidden?document.addEventListener('visibilitychange',visible):boot();
 if(forwarding)setTimeout(load,2500);else load();
})();
