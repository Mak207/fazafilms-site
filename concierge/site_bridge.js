/* Apply grounded FAZA replies to native page sections without leaving the voice session. */
const SECTION_IDS=Object.freeze({portfolio:'works',services:'services',brief:'contact',contacts:'contact'});
const FILTERS=new Set(['all','cg','films','food','estate']);
const SERVICES=new Set(['commercial','corporate-film','3d-motion','vfx','event-content','videoproduction']);
const CASES=new Set(['faza-cg-demoreel-2025','farpost-stroika','minvostok-vef-2025','tsarskiy-pir-2025','chudo-yudo-ryba-kit','logistika-primorya']);
const SERVICE_PATHS=new Set([...SERVICES].map(id=>'/'+id+'/'));
const CASE_PATHS=new Set([...CASES].map(id=>'/cases/'+id+'/'));
const fail=code=>{throw new Error(code);};

export function validatedSiteLink(value){
  if(typeof value!=='string'||value.length>512)return null;
  try{
    const url=new URL(value,'https://fazafilms.ru/');
    if(url.origin!=='https://fazafilms.ru'||url.username||url.password||url.search||url.hash)return null;
    if(!SERVICE_PATHS.has(url.pathname)&&!CASE_PATHS.has(url.pathname)&&!['/cases/','/contacts/','/prices/'].includes(url.pathname))return null;
    return url.href;
  }catch(_){return null;}
}

function validatedNavigation(value){
  if(!value||typeof value!=='object'||Array.isArray(value)||!Object.hasOwn(SECTION_IDS,value.section))fail('NAVIGATION_INVALID');
  if(Object.keys(value).some(key=>!['section','filter','service_id','case_id','url'].includes(key)))fail('NAVIGATION_INVALID');
  if(value.filter!==undefined&&!FILTERS.has(value.filter))fail('NAVIGATION_FILTER_INVALID');
  if(value.service_id!==undefined&&!SERVICES.has(value.service_id))fail('NAVIGATION_SERVICE_INVALID');
  if(value.case_id!==undefined&&!CASES.has(value.case_id))fail('NAVIGATION_CASE_INVALID');
  if(value.url!==undefined&&!validatedSiteLink(value.url))fail('NAVIGATION_LINK_INVALID');
  return {section:value.section,filter:value.filter??'all'};
}

function waitFor(check,signal,timeout=3000){
  return new Promise((resolve,reject)=>{
    let timer;const start=performance.now();
    const finish=(error,value)=>{clearTimeout(timer);signal?.removeEventListener('abort',cancel);error?reject(new Error(error)):resolve(value);};
    const cancel=()=>finish('NAVIGATION_CANCELLED');
    const tick=()=>{
      if(signal?.aborted)return cancel();
      const value=check();if(value)return finish(null,value);
      if(performance.now()-start>=timeout)return finish('SITE_NOT_READY');
      timer=setTimeout(tick,40);
    };
    signal?.addEventListener('abort',cancel,{once:true});tick();
  });
}

export async function applySiteNavigation(value,{signal}={}){
  const nav=validatedNavigation(value);
  if(signal?.aborted)fail('NAVIGATION_CANCELLED');
  const section=await waitFor(()=>document.getElementById(SECTION_IDS[nav.section]),signal);
  let visibleCount=null;
  if(nav.section==='portfolio'){
    const button=await waitFor(()=>document.querySelector('#filters [data-filter="'+nav.filter+'"]'),signal);
    // Click the existing control: the website remains the source of portfolio data.
    button.click();
    const grid=await waitFor(()=>{
      const node=document.getElementById('grid');
      return button.getAttribute('aria-pressed')==='true'&&node?.children.length?node:null;
    },signal);
    visibleCount=grid.children.length;
  }
  if(signal?.aborted)fail('NAVIGATION_CANCELLED');
  // Close the native mobile menu if it is open; do not hide any section content.
  const burger=document.getElementById('burger');
  if(burger?.getAttribute('aria-expanded')==='true')burger.click();
  const header=document.querySelector('body > .nav');
  const dock=document.getElementById('faza-concierge');
  const edge=Math.max(header?.getBoundingClientRect().bottom||0,dock?.getBoundingClientRect().bottom||0)+20;
  const target=section.querySelector('.section__head')||section;
  const y=Math.max(0,window.scrollY+target.getBoundingClientRect().top-edge);
  // Immediate positioning avoids scrolling animations racing the next voice turn.
  window.scrollTo({top:y,behavior:'instant'});
  section.setAttribute('data-concierge-section','active');
  document.querySelectorAll('[data-concierge-section="active"]').forEach(node=>{if(node!==section)node.removeAttribute('data-concierge-section');});
  const result={status:'applied',section:nav.section,filter:nav.section==='portfolio'?nav.filter:null,visible_count:visibleCount};
  window.dispatchEvent(new CustomEvent('faza:concierge-navigation-applied',{detail:result}));
  return result;
}
