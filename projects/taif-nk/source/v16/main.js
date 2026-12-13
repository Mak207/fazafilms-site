import {createSiteSurroundings} from './surroundings.js';
import {enhancePlant} from './site-quality.js';
import {enhanceBuildings} from './building-detail.js';
import {daylightEnvironment} from './daylight.js';
import {sites,districtView,line,siteFor,zones} from './districts.js';
import timeline13 from './timeline.json';
import {stillMode} from './guide.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createReviewController } from './review.js';
import { instanceSharedComponents } from './instances.js';
import { createCameraTour, OVERVIEW_STEPS } from './tour.js';
import { createProcessController } from './process.js';

function boot(){
const $ = s => document.querySelector(s);
const query = new URLSearchParams(location.search);
const embedded = query.get('embed') === '1' || query.get('embedded') === '1';
document.body.classList.toggle('embedded',embedded);
const MANIFEST = JSON.parse($('#model-manifest').textContent);
const PROCESS = JSON.parse($('#process-data').textContent);
const payload = $('#model-data').textContent.trim();
const modelUrl = $('#model-data').dataset.src;
const stage = $('#stage');
const loading = $('#loading');
const status = $('#status');
const scene = new THREE.Scene();
scene.background = new THREE.Color('#dfe6df');
let renderer;
if(query.has('still')||query.get('mode')==='still')return stillMode(PROCESS,query.get('stage')||'primary_distillation');
try {
 renderer = new THREE.WebGLRenderer({antialias:true, alpha:false, powerPreference:'high-performance'});
} catch {
 return stillMode(PROCESS,query.get('stage')||(query.get('mode')==='process'?'primary_distillation':'site'));
}
renderer.domElement.addEventListener('webglcontextlost',()=>{
 const u=new URL(location.href);u.searchParams.set('still','1')
 u.searchParams.set('stage',document.body.classList.contains('process-mode')?$('#process-select').value:'site');location.replace(u.href)
})
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = .92;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
stage.appendChild(renderer.domElement);
renderer.domElement.setAttribute('aria-label','Трёхмерная модель ТАИФ-НК. Перетаскивайте для вращения, используйте колесо или жест двумя пальцами для приближения.');
renderer.domElement.tabIndex = 0;

const camera = new THREE.PerspectiveCamera(42,1,0.2,30000);
const controls = new OrbitControls(camera,renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.075;
controls.screenSpacePanning = false;
controls.maxPolarAngle = Math.PI * .485;
controls.minPolarAngle = .005;
controls.zoomToCursor = true;
controls.autoRotateSpeed = .3;
controls.listenToKeyEvents(window);

const hemi = new THREE.HemisphereLight(0xf7fbff,0x69745a,.45);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff4df,2.2);
sun.castShadow = true;
sun.shadow.mapSize.set(2048,2048);
sun.shadow.normalBias = .45;
sun.shadow.bias = -.00012;
scene.add(sun,sun.target);
const fill = new THREE.DirectionalLight(0xc5d7ee,.3);
scene.add(fill);
const pmrem = new THREE.PMREMGenerator(renderer);
const room = new RoomEnvironment();
const environment = {texture:daylightEnvironment(renderer)};
scene.environment = environment.texture;
scene.environmentIntensity = .45;
room.dispose();
pmrem.dispose();

let siteSurroundings, model, bounding, centre = new THREE.Vector3(), span=1000, terrain=[], supportingGroups=[], reviewedGroups=[], defaultHiddenGroups=[], planGroups=[], estimatesVisible=true;
let selection, outline, currentView, transition, needsRender=true;
let lastViewportScale=1;
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();
let pointerStart;
let review, instancing, tour, processController, readyForCommands=false, messageTimeout;
const objectsById=new Map();
let availableViews=[],plantPending=null;
const plantMode=query.get('mode')!=='process';
function ensurePlant(){
 if(model)return Promise.resolve(true);
 if(plantPending)return plantPending;
 if(!processController?.isActive()){
  loading.hidden=false;
  loading.innerHTML='<strong>Загружаем площадку</strong><p>Разборы стадий уже доступны во вкладке «Путь нефти».</p>';
 }
 plantPending=loadModel().then(()=>true).catch(error=>{
  console.error(error);window.__TAIF_ERROR__=String(error);
  if(!processController?.isActive()){
   loading.hidden=false;loading.innerHTML='<strong>Площадку не удалось загрузить</strong><p>Выберите «Путь нефти», чтобы продолжить просмотр процессов.</p>';
  }
  return false;
 }).finally(()=>{plantPending=null});
 return plantPending;
}
function announceReady(){
 readyForCommands=true;
 const state=viewerState();window.__TAIF_EMBED_STATE__=state;
 sendToParent('ready',{state,capabilities:{tour:!!model,process:true,selection:!!model,fullscreen:!!document.documentElement.requestFullscreen,embedded},views:availableViews.map(({id,title})=>({id,title}))});
}

const numberLabel=n=>Number(n).toLocaleString('ru-RU',{maximumFractionDigits:1});

function sendToParent(type,detail={}){
  if(window.parent===window||location.origin==='null')return;
  window.parent.postMessage({namespace:'taif-viewer',version:1,type,...detail},location.origin);
}
function viewerState(){
  const overview=tour?.snapshot()||{status:'idle',stepIndex:-1,stepCount:0,title:'',viewId:null};
  return {ready:readyForCommands,embedded,mode:processController?.isActive()?'process':['playing','paused'].includes(overview.status)?'tour':'manual',currentViewId:currentView?.id||null,tour:overview,process:processController?.snapshot()||{active:false,ready:false,stageId:null,playing:false}};
}
function publishState(){const state=viewerState();window.__TAIF_EMBED_STATE__=state;sendToParent('state',{state});}
function notifyUser(message){clearTimeout(messageTimeout);$('#viewer-message').textContent=message;$('#viewer-message').hidden=false;messageTimeout=setTimeout(()=>{$('#viewer-message').hidden=true},6000);}
function enterManual(){
  if(processController?.isActive())processController.setActive(false);
  tour?.stop();transition=null;controls.autoRotate=false;$('#rotate').setAttribute('aria-pressed','false');
  needsRender=true;publishState();
}
function updateTourControls(state){
  const activeControl=document.activeElement;
  const active=state.status==='playing'||state.status==='paused';
  document.body.classList.toggle('touring',active);
  controls.enableDamping=!active;
  $('#tour-start').hidden=active;
  $('#tour-start').disabled=!model;
  $('#tour-start').textContent=state.status==='finished'?'Повторить обзор':'Обзор площадки';
  $('#tour-pause').hidden=state.status!=='playing';
  $('#tour-resume').hidden=state.status!=='paused';
  $('#tour-stop').hidden=!active;
  $('#tour-state').textContent=active?`${state.stepIndex+1} / ${state.stepCount} · ${state.title}${state.status==='paused'?' · пауза':''}`:state.status==='finished'?'Обзор завершён. Можно исследовать модель.':'';
  if(activeControl?.closest('#tour-controls')&&activeControl.hidden){
    $(state.status==='playing'?'#tour-pause':state.status==='paused'?'#tour-resume':'#tour-start').focus({preventScroll:true});
  }
  publishState();
}

function safeText(value) {
  if (value===undefined || value===null) return '';
  return typeof value==='string' ? value : Array.isArray(value) ? value.join(', ') : JSON.stringify(value);
}
function sourceList(){
  const s=MANIFEST.sources||[];
  return Array.isArray(s)?s:Object.entries(s).map(([id,v])=>typeof v==='string'?{id,title:id,url:v}:{id,...v});
}
function niceBasis(value){
  let t=safeText(value);
  const dict={estimated:'Оценка по фотографии',inferred:'Оценка по фотографии',photo_estimate:'Оценка по фотографии',osm:'Контур OpenStreetMap',confirmed:'Подтверждено источником',approximate:'Приближённое восстановление',high:'Высокая',medium:'Средняя',low:'Низкая'};
  return dict[t]||t;
}
function detailRow(label,value){
  if(!value)return;
  const wrap=document.createElement('div');wrap.className='detail-row';
  const a=document.createElement('span');a.textContent=label;
  const b=document.createElement('p');b.textContent=value;
  wrap.append(a,b);$('#details').append(wrap);
}



function dismissSelection(){
  selection=null;
  window.__TAIF_SELECTION__=null;
  document.body.classList.remove('has-selection');
  if(outline){scene.remove(outline);outline.geometry.dispose();outline.material.dispose();outline=null;}
  $('#selection').hidden=true;
  sendToParent('selection',{selection:null});
  needsRender=true;
}
function ownerObject(object){
  let componentOwner=null,landmarkOwner=null,displayOwner=null,sourceOwner=null;
  for(let o=object;o&&o!==model;o=o.parent){
    if(/^Terrain_ground_/.test(o.name))return null;
    if(!componentOwner&&o.userData?.component_id)componentOwner=o;
    if(!landmarkOwner&&o.userData?.landmark_id)landmarkOwner=o;
    if(!displayOwner&&o.userData?.display_name)displayOwner=o;
    if(!sourceOwner&&o.userData?.source_id)sourceOwner=o;
  }
  return componentOwner||landmarkOwner||displayOwner||sourceOwner;
}
function logicalId(object){const d=object?.userData||{};return String(d.component_id||d.landmark_id||d.source_id||'')}
function componentList(){const c=MANIFEST.components||[];return Array.isArray(c)?c:Object.values(c)}
function recordFor(object){
  const d=object.userData||{};
  if(d.component_id)return componentList().find(c=>String(c.component_id||c.id)===String(d.component_id))||{};
  return (MANIFEST.objects||[]).find(o=>o.id===d.landmark_id||o.id===d.source_id)||{};
}
function configureComponentSelector(chosen){
  const id=chosen.userData.component_id;
  const assemblyId=String(chosen.userData.assembly_id||chosen.userData.landmark_id||chosen.userData.source_id||'');
  const available=(instancing?.components||[]).filter(o=>String(o.userData.assembly_id)===assemblyId);
  const field=$('#component-field'),select=$('#component-select');field.hidden=!available.length;select.replaceChildren();
  if(!available.length)return;
  const all=document.createElement('option');all.value=assemblyId;all.textContent='Вся группа';select.append(all);
  for(const o of available){const option=document.createElement('option');option.value=logicalId(o);option.textContent=o.userData.display_name||recordFor(o).name||logicalId(o);select.append(option)}
  select.value=id||assemblyId;
}
function selectObject(hit){
  const chosen=hit.logicalObject||instancing?.ownerForHit(hit)||ownerObject(hit.object);
  if(!chosen)return;
  dismissSelection();selection=chosen;
  outline=new THREE.BoxHelper(chosen,0x179570);outline.material.transparent=true;outline.material.opacity=.8;outline.material.depthTest=false;outline.renderOrder=10;scene.add(outline);
  const record=recordFor(chosen),d=chosen.userData||{};
  $('#selection-name').textContent=d.display_name||record.display_name||record.name||chosen.name.replaceAll('_',' ');
  $('#details').replaceChildren();
  if(d.component_id){
    const assembly=objectsById.get(String(d.assembly_id));
    detailRow('В составе группы',assembly?.userData?.display_name||String(d.assembly_id));
  }
  const clip=binding13(chosen);openFromSelection.textContent='▶ '+(clip.label.startsWith('Группа')?'Эпизод группы':'Эпизод площадки')+' · '+title13(clip.id);configureComponentSelector(chosen);
  $('#selection').hidden=false;
  document.body.classList.add('has-selection');
  window.__TAIF_SELECTION__={id:logicalId(chosen),componentId:d.component_id||null,assemblyId:d.assembly_id||d.landmark_id||d.source_id||null,name:$('#selection-name').textContent};
  sendToParent('selection',{selection:window.__TAIF_SELECTION__});
  review?.onModelSelection(chosen);
}

function mapViewportScale(){
  return 1.065/Math.min(1.7,Math.max(.35,camera.aspect))*Math.max(1,Math.min(1.18,camera.aspect));
}
function fittedEye(eye,target){
  if(eye===all.eye){return new THREE.Vector3(...eye).sub(new THREE.Vector3(...target)).multiplyScalar(mapViewportScale()).add(new THREE.Vector3(...target))}
  const c=new THREE.Vector3(...target);
  return new THREE.Vector3(...eye).sub(c).multiplyScalar(Math.max(1,1/camera.aspect)).add(c);
}
function applyView(eye,target,duration=700){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)duration=0;
  if(duration<=0){transition=null;camera.position.copy(fittedEye(eye,target));controls.target.fromArray(target);controls.update();}
  else transition={from:camera.position.clone(),to:fittedEye(eye,target),startTarget:controls.target.clone(),target:new THREE.Vector3(...target),start:performance.now(),duration};
  controls.autoRotate=false;$('#rotate').setAttribute('aria-pressed','false');
  needsRender=true;
}
function preset(kind){
  enterManual();
  const target=currentView?.target?new THREE.Vector3(...currentView.target):centre.clone();
  let d=currentView?.eye?new THREE.Vector3(...currentView.eye).distanceTo(target):span*1.35;
  d=Math.max(d,span*.05);
  let dir=kind==='top'?new THREE.Vector3(0,1,.002):kind==='southwest'?new THREE.Vector3(-.75,.6,.85):new THREE.Vector3(-.75,.75,.9);
  dir.normalize().multiplyScalar(d);
  applyView(target.clone().add(dir).toArray(),target.toArray());
  document.querySelectorAll('[data-camera]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.camera===kind)));
}
function fitSun(box){
  const c=box.getCenter(new THREE.Vector3());const s=box.getSize(new THREE.Vector3());const r=Math.max(s.x,s.z)*.62;
  sun.position.copy(c).add(new THREE.Vector3(-r,r*1.8,r*.8));sun.target.position.copy(c);
  Object.assign(sun.shadow.camera,{left:-r,right:r,top:r,bottom:-r,near:1,far:r*5});
  sun.shadow.camera.updateProjectionMatrix();
  fill.position.copy(c).add(new THREE.Vector3(r,r*.6,-r));
  renderer.shadowMap.needsUpdate=true;needsRender=true;
}
const {targets,center,off}=districtView(MANIFEST.views)
const mapPlane=new THREE.Mesh(new THREE.PlaneGeometry(48000,48000),new THREE.ShaderMaterial({
 uniforms:{pins:{value:targets.map(p=>new THREE.Vector2(p[0],p[2]))}},
 vertexShader:'varying vec3 wp;void main(){wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}',
 fragmentShader:'varying vec3 wp;uniform vec2 pins[3];void main(){vec2 pos=wp.xz;vec2 q=pos/208.;vec2 aa=max(fwidth(q),vec2(.0001));vec2 g=abs(fract(q-.5)-.5)/aa;float grid=1.-min(min(g.x,g.y),1.);vec3 c=vec3(.035,.107,.158)+vec3(.029,.059,.074)*exp(-length(pos)/4200.);c+=vec3(.037,.067,.078)*grid;for(int i=0;i<3;i++){float d=distance(pos,pins[i]);vec3 col=i==0?vec3(1.,.68,.27):i==1?vec3(.2,.94,.85):vec3(.42,.68,1.);float band=abs(d-417.)/max(fwidth(d),.1);c+=col*(.25*exp(-d/435.)+.25*max(0.,1.-band*.56));}gl_FragColor=vec4(c,1.);}'
}))
mapPlane.rotation.x=-Math.PI*.5;mapPlane.position.y=-1;mapPlane.visible=false;scene.add(mapPlane)
function mapGround(){
 const on=currentView?.id==='all'
 mapPlane.visible=on
 siteSurroundings?.setVisible(!on)
 scene.background.set(on?0x0b1c28:0xdfe6df)
 for(const n of ['Neutral_ground','Terrain_ground_roads','Terrain_ground_grass']){
  const o=model.getObjectByName(n);if(o)o.visible=!on&&o.userData.render_default!==false
 }
}


const all=MANIFEST.views.find(v=>v.id==='all')
all.target=center;all.eye=center.map((a,i)=>a+off[i]);all.title='Три площадки · связи';MANIFEST.default_view='all'
const views13={overview:'КГПТО · общий вид',npz_fragment:'НПЗ · общий вид',gasoline_fragment:'Завод бензинов · резервуарная площадка',gasoline_north_fragment:'Завод бензинов · северная площадка',hydrogen:'Водород',air:'Азот и воздух КИП',npz_bitumen:'Битумное производство'}
for(const v of MANIFEST.views)v.title=views13[v.id]||v.title
MANIFEST.views.sort((a,b)=>Number(b.id==='all')-Number(a.id==='all'))
const pins=document.createElement('section')
pins.id='districts13';pins.hidden=true
pins.innerHTML='<canvas id="links13"></canvas><div id="mapCaption13"></div><button id="all13" hidden>Три площадки</button><button id="selected13" hidden></button>'
stage.append(pins)
const overlay=$('#links13'),ink=overlay.getContext('2d')
const mapDialog=document.createElement('dialog');mapDialog.id='episode13'
mapDialog.innerHTML='<div class="top13"><div><small id="place13"></small><h2 id="chapter13"></h2></div><button id="dismiss13" aria-label="Закрыть эпизод">×</button></div><video controls playsinline preload="none"><track kind="subtitles" srclang="ru" label="Русские субтитры" src="../media/taif-nk-process-v16.ru.vtt"></video><div class="bottom13"><label>Эпизоды площадки<select id="choose13"></select></label><div><button id="toLesson13">Разобрать в 3D</button><button id="toSite13">Показать площадку</button></div></div>'
document.body.append(mapDialog)
const video13=mapDialog.querySelector('video')
let activeId='site',previousTap=null,districtIndex=0,from13=0,to13=0,cur13='',lastPaint=0
const ids13=[...new Set(timeline13.slice(1,18).map(s=>s.stage))]
const title13=id=>PROCESS.stages.find(s=>s.id===id)?.title||'Три площадки'
const binding13=o=>{
 const d=o?.userData||{},key=String(d.assembly_id||d.landmark_id||d.source_id||'')
 const rec=MANIFEST.objects.find(r=>r.id===key)||recordFor(o)
 let ix=siteFor(rec?.site_id||d.site_id)
 if(ix<0)for(let a=o;a;a=a.parent){ix=siteFor(a.userData?.site_id);if(ix>=0)break}
 const exact=PROCESS.stages.find(s=>s.scene_bindings?.some(b=>b.group_id===key&&b.confidence==='confirmed_group_function'))
 if(exact)ix=zones[exact.id][0]
 if(ix<0)return {ix:-1,id:'site',label:'Обзор трёх площадок'}
 const id=exact?.id||(ids13.includes(activeId)&&zones[activeId].includes(ix)?activeId:sites[ix].first)
 return {ix,id,label:(exact?'Группа · ':'Площадка · ')+sites[ix].label}
}
function playClip13(id){
 const list=timeline13.slice(0,18).filter(q=>q.stage===id)
 if(!list.length)return
 cur13=id
 from13=list[0].a/24;to13=list.at(-1).z/24
 $('#chapter13').textContent=title13(id)
 video13.poster=id==='site'?'../media/hero-v16.webp':'./'+id+'.webp?v=16'
 if(!video13.getAttribute('src'))video13.src=document.documentElement.dataset.filmSrc||'../media/taif-nk-process-v9.mp4'
 video13.currentTime=from13
 video13.play().catch(()=>{})
}
function openClip13({ix,id,label}){
 tour?.pause();controls.autoRotate=false;$('#rotate').setAttribute('aria-pressed','false')
 districtIndex=ix
 $('#place13').textContent=label
 const select=$('#choose13');select.replaceChildren()
 for(const k of (ix<0?['site',...ids13]:ids13.filter(s=>zones[s].includes(ix))))select.add(new Option(title13(k),k))
 select.value=id
 if(!mapDialog.open)mapDialog.showModal()
 sendToParent('clip.play',{});playClip13(id)
}
video13.addEventListener('play',()=>{if(video13.currentTime>=to13-.08||video13.currentTime<from13-.1)video13.currentTime=from13;sendToParent('clip.play',{})})
video13.addEventListener('timeupdate',()=>{if(!video13.paused&&video13.currentTime>=to13-.075){video13.pause();video13.currentTime=Math.max(from13,to13-.09)}})
video13.addEventListener('seeking',()=>{if(video13.currentTime<from13-.2||video13.currentTime>to13+.25)video13.currentTime=from13})
mapDialog.addEventListener('close',()=>video13.pause())
mapDialog.addEventListener('cancel',()=>video13.pause())
document.addEventListener('visibilitychange',()=>{if(document.hidden)video13.pause()})
$('#choose13').onchange=e=>{if(districtIndex>=0)$('#place13').textContent='Площадка · '+sites[districtIndex].label;playClip13(e.target.value)}
$('#dismiss13').onclick=()=>mapDialog.close()
$('#toLesson13').onclick=()=>{mapDialog.close();processController.select(cur13==='site'?'crude_feed':cur13);processController.setActive(true)}
$('#toSite13').onclick=()=>{mapDialog.close();dismissSelection();goToView(districtIndex<0?'all':sites[districtIndex].view)}
const openFromSelection=document.createElement('button');openFromSelection.id='object13'
$('#focus').before(openFromSelection)
openFromSelection.onclick=()=>openClip13(binding13(selection))
function tapObject13(hit,e){
 const o=instancing?.ownerForHit(hit)||ownerObject(hit.object),now=performance.now(),p=previousTap
 const repeat=p&&now-p.t<=490&&Math.hypot(p.x-e.clientX,p.y-e.clientY)<18
 if(repeat){clearTimeout(previousTap.timer);previousTap=null;openClip13(binding13(p.o));return}
 previousTap={o,t:now,x:e.clientX,y:e.clientY}
 previousTap.timer=setTimeout(()=>{if(previousTap?.t===now&&!processController.isActive()&&!mapDialog.open)selectObject(hit)},330)
}
const tags=sites.map((site,i)=>{
 const b=document.createElement('button');b.type='button';b.className='pin13';b.dataset.site=i
 b.innerHTML='<b>'+site.label+'</b><small>'+site.desc+'</small>'
 b.title=site.name+' · Открыть эпизод';b.setAttribute('aria-label',b.title)
 b.style.setProperty('--pin',site.color)
 b.onclick=()=>openClip13({ix:i,id:ids13.includes(activeId)&&zones[activeId].includes(i)?activeId:site.first,label:'Площадка · '+site.label})
 pins.append(b);return b
})
function showMap13(id='site'){
 if(mapDialog.open)mapDialog.close()
 const goal=zones[id]?id:'site'
 processController.setActive(false)
 ensurePlant().then(ok=>{if(!ok||processController.isActive())return;activeId=goal;dismissSelection();goToView('all');lastPaint=0})
}
$('#all13').onclick=()=>showMap13()
$('#selected13').onclick=()=>{if(activeId!=='site'){processController.select(activeId);processController.setActive(true)}}
function paintMap13(now,force){
 if(!model||!currentView||document.hidden)return
 if(!force&&now-lastPaint<33)return
 lastPaint=now
 const wide=currentView.id==='all'
 const w=stage.clientWidth,h=stage.clientHeight
 if(!w||!h)return
 pins.hidden=false
 const slim=w<620
 $('#all13').hidden=wide&&activeId==='site'
 $('#selected13').hidden=!wide||activeId==='site'
 $('#mapCaption13').hidden=!wide
 if(!wide){overlay.hidden=true;for(const b of tags)b.hidden=true;return}
 overlay.hidden=false
 if(overlay.width!==w*2||overlay.height!==h*2){overlay.width=w*2;overlay.height=h*2;ink.setTransform(2,0,0,2,0,0)}
 ink.clearRect(0,0,w,h)
 const pts=targets.map(arr=>{const p=new THREE.Vector3(...arr).project(camera);return {x:(1+p.x)*w/2,y:(1-p.y)*h/2,z:p.z}})
 const active=zones[activeId],reduce=matchMedia('(prefers-reduced-motion: reduce)').matches,t=reduce?.25:(now/2800)%1
 const cap=slim?'Гудрон → КГПТО · Газойль → завод бензинов':'НПЗ   →   гудрон   →   КГПТО   →   газойль   →   завод бензинов'
 if($('#mapCaption13').textContent!==cap)$('#mapCaption13').textContent=cap
 const detail='В 3D · '+title13(activeId)
 if($('#selected13').textContent!==detail)$('#selected13').textContent=detail
 const valid=p=>p.z<1&&p.z>=-1&&p.x>0&&p.x<w&&p.y>0&&p.y<h
 for(let j=0;j<2;j++)if(valid(pts[j])&&valid(pts[j+1]))line(ink,pts[j],pts[j+1],sites[j].color,t,Math.min(w*(slim?.19:.115),h*.27),slim?.78:1.35,!reduce)
 const placed=[]
 for(const [i,p]of pts.entries()){
  const b=tags[i];b.hidden=!valid(p);if(b.hidden)continue
  const hot=active.includes(i)
  b.classList.toggle('hot',hot);b.classList.toggle('picked',hot&&activeId!=='site')
  const color=sites[i].color,r=(slim?15:30)+(hot?Math.sin(t*6.283)*3:0)
  ink.save();ink.translate(p.x,p.y);ink.scale(1,.54);ink.beginPath();ink.arc(0,0,r,0,Math.PI*2);ink.strokeStyle='#103548';ink.lineWidth=5;ink.stroke();ink.strokeStyle=color;ink.lineWidth=3;ink.stroke();ink.fillStyle=color+'38';ink.fill();ink.restore()
  const bw=b.offsetWidth,bh=b.offsetHeight
  let cx=THREE.MathUtils.clamp(p.x,bw/2+5,w-bw/2-5),cy=p.y+(slim?37:48)
  if(cy+bh>h-65)cy=p.y-bh-28
  for(const a of placed)if(Math.abs(a.x-cx)<(bw+a.w)/2+4&&Math.abs(a.y-cy)<bh+5)cy=a.y+bh+6
  placed.push({x:cx,y:cy,w:bw})
  b.style.transform='translate('+Math.round(cx-bw/2)+'px,'+Math.round(cy)+'px)'
  ink.beginPath();ink.moveTo(p.x,p.y);ink.lineTo(cx,cy+bh/2);ink.strokeStyle='#173443';ink.lineWidth=3;ink.stroke();ink.strokeStyle=color;ink.lineWidth=1.6;ink.stroke()
 }
}


function goToView(viewId,{duration=700,source='manual'}={}){
  const v=availableViews.find(view=>view.id===viewId);
  if(!v)return false;
  if(source!=='tour')enterManual();
  currentView=v;lastViewportScale=v.id==='all'?mapViewportScale():Math.max(1,1/camera.aspect);applyView(v.eye,v.target,duration);
  $('#site-select').value=v.id;$('#site-select-label').textContent=v.title||v.id;
  $('#site-views').querySelectorAll('button').forEach(button=>button.classList.toggle('active',button.dataset.view===v.id));
  document.querySelectorAll('[data-camera]').forEach(button=>button.setAttribute('aria-pressed','false'));
  fitSunView(v);applyTerrainVisibility();publishState();return true;
}
function configureViews(){
  const views=availableViews=Array.isArray(MANIFEST.views)?MANIFEST.views.filter(v=>Array.isArray(v.eye)&&Array.isArray(v.target)):[];
  if(!views.length)views.push({id:'all',title:'Общий вид',eye:centre.clone().add(new THREE.Vector3(-.8,.72,.95).normalize().multiplyScalar(span*1.5)).toArray(),target:centre.toArray()});
  const nav=$('#site-views');nav.replaceChildren();
  const mobileSelect=document.createElement('select');mobileSelect.id='site-select';mobileSelect.setAttribute('aria-label','Площадка и ракурс');
  const mobileLabel=document.createElement('span');mobileLabel.id='site-select-label';mobileLabel.setAttribute('aria-hidden','true');
  for(const v of views){
    const option=document.createElement('option');option.value=v.id;option.textContent=v.title||v.id;mobileSelect.append(option);
    const b=document.createElement('button');b.textContent=v.title||v.id;b.type='button';b.dataset.view=v.id;
    b.addEventListener('click',()=>goToView(v.id));
    nav.append(b);
  }
  mobileSelect.addEventListener('change',()=>nav.querySelector(`[data-view="${CSS.escape(mobileSelect.value)}"]`)?.click());nav.append(mobileLabel,mobileSelect);
  const desired=views.find(v=>v.id===MANIFEST.default_view)||views[0];
  currentView=desired;lastViewportScale=mapViewportScale();camera.position.copy(fittedEye(desired.eye,desired.target));controls.target.fromArray(desired.target);controls.update();controls.saveState();
  nav.querySelector(`[data-view="${CSS.escape(desired.id)}"]`)?.classList.add('active');
  mobileSelect.value=desired.id;mobileLabel.textContent=desired.title||desired.id;fitSunView(desired);applyTerrainVisibility();
}
function fitSunView(v){
  const c=new THREE.Vector3(...v.target),d=new THREE.Vector3(...v.eye).distanceTo(c),r=Math.max(50,d*.48);
  fitSun(new THREE.Box3(c.clone().subScalar(r),c.clone().addScalar(r)));
}
function applyTerrainVisibility(){
  mapGround();
  window.__TAIF_TERRAIN__={visibleNames:terrain.filter(isVisibleInTree).map(o=>o.name)};
  needsRender=true;
}
function isVisibleInTree(object){
  for(let o=object;o;o=o.parent)if(!o.visible)return false;
  return true;
}
function isLogicalVisible(object){
  for(let o=object;o;o=o.parent)if(!o.visible&&!o.userData?.runtime_instanced_original)return false;
  return true;
}
function applySupportingVisibility(){
  for(const o of supportingGroups)o.visible=estimatesVisible&&o.userData?.render_default!==false;
  model?.userData.syncPlantDetails?.();model?.userData.syncBuildingDetails?.();
  if(selection&&!isLogicalVisible(selection))dismissSelection();
  $('#estimates').setAttribute('aria-pressed',String(estimatesVisible));
  status.textContent='Двойной клик по объекту или нажатие на название площадки открывает эпизод фильма.';
  renderer.shadowMap.needsUpdate=true;needsRender=true;
  window.__TAIF_STATE__={estimatedGroups:supportingGroups.length,estimatesVisible,
    estimatedVisible:supportingGroups.filter(isVisibleInTree).length,
    photoLandmarksVisible:reviewedGroups.filter(o=>o.userData.landmark_id&&o.userData.classification!=='spherical_tank'&&isVisibleInTree(o)).length,
    defaultHiddenGroups:defaultHiddenGroups.length,defaultHiddenVisible:defaultHiddenGroups.filter(isVisibleInTree).length,planOnlyGroups:planGroups.length,planOnlyVisible:planGroups.filter(isVisibleInTree).length,
    sphericalTanksVisible:reviewedGroups.filter(o=>o.userData.classification==='spherical_tank'&&isVisibleInTree(o)).length};
}

async function loadModel(){
  let buffer;
  if(modelUrl){const response=await fetch(modelUrl);if(!response.ok)throw Error('Model HTTP '+response.status);buffer=await response.arrayBuffer()}
  else{const binary=atob(payload);const bytes=new Uint8Array(binary.length);for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);buffer=bytes.buffer}
  const gltf=await new GLTFLoader().parseAsync(buffer,'');
  model=gltf.scene;scene.add(model);
  let meshCount=0;
  model.traverse(o=>{
    if(o.userData?.render_default===false){o.visible=false;defaultHiddenGroups.push(o);}
    if(o.userData?.classification==='mapped_plan_outline')planGroups.push(o);
    if(/^Terrain_ground_/.test(o.name))terrain.push(o);
    if(o.isMesh){meshCount++;o.castShadow=!/^Terrain_ground_/.test(o.name);o.receiveShadow=true;
      for(const m of Array.isArray(o.material)?o.material:[o.material]){
        if(m?.map)m.map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
      }
    }
  });
  window.__TAIF_DETAIL_V15__=enhancePlant(model);
  window.__TAIF_DETAIL_V15__.buildings=enhanceBuildings(model);
  siteSurroundings=createSiteSurroundings(model,{quality:'interactive'});scene.add(siteSurroundings.group);window.__TAIF_CONTEXT_V16__=siteSurroundings.stats;
  instancing=instanceSharedComponents(model);
  window.__TAIF_INSTANCING__=instancing.report();
  const isReviewed=o=>(!!o.userData?.landmark_id&&o.userData?.classification!=='mapped_plan_outline')||o.userData?.classification==='spherical_tank';
  model.traverse(o=>{
    if(o.userData?.display_name||o.userData?.landmark_id||o.userData?.source_id||o.userData?.component_id){
      for(const id of [o.userData.component_id,o.userData.landmark_id,o.userData.source_id,o.name])if(id!==undefined&&id!==null&&id!=='')objectsById.set(String(id),o);
    }
    if(isReviewed(o)){reviewedGroups.push(o);return;}
    if(!o.userData?.classification||o.userData.classification==='mapped_plan_outline')return;
    // Hide one owner group, not every generated component mesh.
    for(let p=o.parent;p&&p!==model;p=p.parent)if(p.userData?.classification||isReviewed(p))return;
    supportingGroups.push(o);
  });
  bounding=new THREE.Box3().setFromObject(model);bounding.getCenter(centre);
  const dims=bounding.getSize(new THREE.Vector3());span=Math.max(dims.x,dims.z,dims.y);
  camera.near=Math.max(.1,span/10000);camera.far=Math.max(30000,span*20);camera.updateProjectionMatrix();
  controls.minDistance=span*.005;controls.maxDistance=span*5;
  fitSun(bounding);configureViews();
  loading.hidden=true;
  needsRender=true;
  status.textContent='Архитектурная реконструкция · высоты оценочные';
  applySupportingVisibility();
  window.__TAIF_READY__={meshes:meshCount,views:(MANIFEST.views||[]).length,terrainObjects:terrain.length,objectIds:Array.from(objectsById.keys()),estimatedGroups:supportingGroups.length,bounds:{min:bounding.min.toArray(),max:bounding.max.toArray()}};
  window.__TAIF_COMPONENTS__=instancing.components.map(o=>({id:logicalId(o),assemblyId:o.userData.assembly_id,name:o.userData.display_name||o.name}));
  review?.ready();
  announceReady();
  updateTourControls(tour.snapshot());
  window.dispatchEvent(new Event('taif-ready'));
}

renderer.domElement.addEventListener('pointerdown',e=>pointerStart={x:e.clientX,y:e.clientY,time:performance.now()});
renderer.domElement.addEventListener('pointerup',e=>{
  if(processController?.isActive()||!model||!pointerStart||Math.hypot(e.clientX-pointerStart.x,e.clientY-pointerStart.y)>5||performance.now()-pointerStart.time>500)return;
  const rect=renderer.domElement.getBoundingClientRect();mouse.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);
  raycaster.setFromCamera(mouse,camera);
  const hits=raycaster.intersectObject(model,true).filter(h=>isVisibleInTree(h.object)&&(instancing?.ownerForHit(h)||ownerObject(h.object)));
  if(hits.length)tapObject13(hits[0],e);else{previousTap=null;dismissSelection()}
});
controls.addEventListener('start',enterManual);
$('#close-selection').addEventListener('click',dismissSelection);
function focusObject(object,matchedCamera){
  enterManual();
  const b=new THREE.Box3().setFromObject(object),c=b.getCenter(new THREE.Vector3()),s=b.getSize(new THREE.Vector3());
  const dist=Math.max(s.x,s.y,s.z)*2.3;
  fitSun(b.clone().expandByScalar(Math.max(s.x,s.z,40)*.3));
  if(matchedCamera?.eye&&matchedCamera?.target)applyView(matchedCamera.eye,matchedCamera.target);
  else applyView(c.clone().add(new THREE.Vector3(-.65,.6,.85).normalize().multiplyScalar(dist)).toArray(),c.toArray());
}
function textViewLabel(value){const label=document.querySelector('#site-select-label');if(label)label.textContent=value;}
function selectReviewObject(id,{focus=true,camera:matchedCamera,siteId,viewId}={}){
  const object=objectsById.get(String(id));
  if(!object){dismissSelection();return {found:false,reason:'missing',message:'Этот ориентир пока не найден в подключённой геометрии. Источники доступны для изучения.'};}
  for(let parent=object;parent&&parent!==model;parent=parent.parent){
    if(parent.userData?.render_default===false){dismissSelection();return {found:false,reason:'hidden_by_default',message:'Группа есть в модели, но скрыта: принадлежность предприятию не подтверждена.'};}
  }
  if(!isVisibleInTree(object)){estimatesVisible=true;applySupportingVisibility();}
  if(focus){
    const views=MANIFEST.views||[];
    const aliases={kgpto:'overview',gasoline_fragment:'gasoline_fragment',npz_fragment:'npz_fragment'};
    const requested=views.find(v=>v.id===viewId)||views.find(v=>v.site_id===siteId||v.site_ids?.includes(siteId))||views.find(v=>v.id===siteId)||views.find(v=>v.id===aliases[siteId]);
    if(requested&&currentView?.id!==requested.id)document.querySelector(`#site-views [data-view="${CSS.escape(requested.id)}"]`)?.click();
    else if(!requested&&siteId){
      currentView={id:'review_unmapped',site_id:siteId};applyTerrainVisibility();
      document.querySelectorAll('#site-views button').forEach(button=>button.classList.remove('active'));
      textViewLabel('Ракурс ориентира');
    }
  }
  selectObject({object});
  if(focus)focusObject(object,matchedCamera);
  const objectRecord=(MANIFEST.objects||[]).find(x=>x.id===object.userData.landmark_id||x.id===object.userData.source_id)||{};
  const planOnly=objectRecord.geometry_level==='plan_only'||object.userData.geometry_level==='plan_only'||object.userData.classification==='mapped_plan_outline';
  return {found:true,geometryLevel:planOnly?'plan_only':objectRecord.geometry_level||null};
}
$('#focus').addEventListener('click',()=>{if(selection)focusObject(selection)});
$('#component-select').addEventListener('change',()=>{const object=objectsById.get($('#component-select').value);if(object){selectObject({logicalObject:object});focusObject(object)}});
window.__TAIF_SELECT_COMPONENT__=(id,{focus=false}={})=>{const object=objectsById.get(String(id));if(!object?.userData?.component_id)return {found:false};selectObject({logicalObject:object});if(focus)focusObject(object);return {found:true,...window.__TAIF_SELECTION__}};
document.querySelectorAll('[data-camera]').forEach(b=>b.addEventListener('click',()=>preset(b.dataset.camera)));
$('#estimates').addEventListener('click',()=>{estimatesVisible=!estimatesVisible;applySupportingVisibility();});
$('#rotate').addEventListener('click',()=>{const wasRotating=controls.autoRotate;enterManual();controls.autoRotate=!wasRotating;$('#rotate').setAttribute('aria-pressed',String(controls.autoRotate));});
$('#sources').addEventListener('click',()=>{tour?.pause();if(processController?.isActive())processController.pause();$('#sources-dialog').showModal()});
$('#close-sources').addEventListener('click',()=>$('#sources-dialog').close());
$('#sources-dialog').addEventListener('click',e=>{if(e.target===$('#sources-dialog'))$('#sources-dialog').close()});
$('#fullscreen').addEventListener('click',async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen();
    else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();
    else notifyUser('Полный экран недоступен в этом браузере. Откройте модель в отдельной вкладке.');
  }catch{notifyUser('Браузер не разрешил полный экран. Откройте модель в отдельной вкладке.');}
});
document.addEventListener('fullscreenchange',()=>{
  const active=!!document.fullscreenElement,label=active?'Выйти из полного экрана':'Открыть на полный экран';
  $('#fullscreen').setAttribute('aria-pressed',String(active));$('#fullscreen').setAttribute('aria-label',label);$('#fullscreen').title=label;
});
$('#download').addEventListener('click',async()=>{if(modelUrl){const a=document.createElement('a');a.href=modelUrl;a.download=MANIFEST.glb_filename||'TAIF-NK_model.glb';a.click();return}const bin=atob(payload),b=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)b[i]=bin.charCodeAt(i);const url=URL.createObjectURL(new Blob([b],{type:'model/gltf-binary'}));const a=document.createElement('a');a.href=url;a.download=MANIFEST.glb_filename||'TAIF-NK_model.glb';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)});
window.addEventListener('keydown',e=>{if(processController?.isActive()||e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement||e.target instanceof HTMLSelectElement)return;if(e.key==='Escape')dismissSelection();if(e.key==='1')preset('general');if(e.key==='2')preset('southwest');if(e.key==='3')preset('top');});
function resize(){const w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight);camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);const nextScale=currentView?.id==='all'?mapViewportScale():Math.max(1,1/camera.aspect);if(model&&lastViewportScale!==nextScale){const ratio=nextScale/lastViewportScale;camera.position.sub(controls.target).multiplyScalar(ratio).add(controls.target);if(transition){transition.from.sub(transition.startTarget).multiplyScalar(ratio).add(transition.startTarget);transition.to.sub(transition.target).multiplyScalar(ratio).add(transition.target)}}lastViewportScale=nextScale;processController?.resize();needsRender=true;}
new ResizeObserver(resize).observe(stage);resize();
review=createReviewController({manifest:MANIFEST,selectObject:selectReviewObject,onModeChange:active=>{if(active){enterManual();$('#overview-mode').setAttribute('aria-pressed','false');}resize();needsRender=true;}});
tour=createCameraTour({
  steps:OVERVIEW_STEPS.filter(step=>(MANIFEST.views||[]).some(view=>view.id===step.viewId)),
  transitionMs:matchMedia('(prefers-reduced-motion: reduce)').matches?0:1800,
  onStart:()=>{if(processController?.isActive())processController.setActive(false);if(review.isActive())review.setMode(false);dismissSelection();controls.autoRotate=false;$('#rotate').setAttribute('aria-pressed','false');},
  onStep:(step,{transitionMs})=>goToView(step.viewId,{duration:transitionMs,source:'tour'}),
  onPause:()=>{if(transition&&!transition.pausedAt)transition.pausedAt=performance.now();},
  onResume:()=>{if(transition?.pausedAt){transition.start+=performance.now()-transition.pausedAt;delete transition.pausedAt;}},
  onStop:()=>{transition=null;needsRender=true;},
  onChange:updateTourControls,
});
processController=createProcessController({
  data:PROCESS,renderer,plant:()=>model?scene:null,stageElement:stage,environment:environment.texture,
  onState:publishState,
  onEnter:()=>{if(mapDialog.open)mapDialog.close();video13.pause();loading.hidden=true;tour.stop();transition=null;if(review.isActive())review.setMode(false);dismissSelection();controls.enabled=false;controls.autoRotate=false;$('#rotate').setAttribute('aria-pressed','false');renderer.domElement.setAttribute('aria-label','Технологическая схема ТАИФ-НК. Связи между стадиями, а не реальные трубы. Выбирайте стадию кнопкой или в списке.');resize();},
  onExit:()=>{ensurePlant();controls.enabled=true;renderer.shadowMap.needsUpdate=true;needsRender=true;renderer.domElement.setAttribute('aria-label','Трёхмерная модель ТАИФ-НК. Перетаскивайте для вращения, используйте колесо или жест двумя пальцами для приближения.');resize();},
  onMap:showMap13,
  onObject:id=>ensurePlant().then(ok=>{if(ok&&!processController.isActive())selectReviewObject(id,{focus:true})}),
  onFilm:stageId=>{
   processController.pause();
   if(embedded&&window.parent!==window&&location.origin!=='null'){sendToParent('film.open',{stageId});return}
   const url=new URL('../?v=16',location.href);url.searchParams.set('episode',stageId);url.hash='film';location.assign(url);
  },
  onSelection:selection=>sendToParent('process.selection',{selection}),
});
$('#overview-mode').addEventListener('click',()=>ensurePlant());
if(query.get('stage'))processController.select(query.get('stage'));
if(query.get('mode')==='process')processController.setActive(true);
$('#tour-start').addEventListener('click',()=>tour.play());
$('#tour-pause').addEventListener('click',()=>tour.pause());
$('#tour-resume').addEventListener('click',()=>tour.resume());
$('#tour-stop').addEventListener('click',enterManual);
document.addEventListener('visibilitychange',()=>{if(document.hidden)tour.pause();});
window.addEventListener('message',event=>{
  if(window.parent===window||event.source!==window.parent||event.origin!==location.origin)return;
  const message=event.data;
  if(!message||message.namespace!=='taif-viewer'||message.version!==1||message.type!=='command')return;
  let ok=true,error;
  if(message.command==='state.get')publishState();
  else if(!readyForCommands){ok=false;error='viewer_not_ready';}
  else switch(message.command){
    case 'tour.play':ensurePlant().then(ok=>{if(ok)tour.play()});break;
    case 'tour.pause':tour.pause();break;
    case 'tour.resume':tour.resume();break;
    case 'tour.stop':case 'mode.manual':enterManual();break;
    case 'process.open':processController.setActive(true);break;
    case 'process.close':processController.setActive(false);ensurePlant();break;
    case 'process.step':if(!processController.select(message.stageId)){ok=false;error='unknown_stage';}else processController.setActive(true);break;
    case 'process.play':processController.play();break;
    case 'process.pause':processController.pause();video13.pause();if(mapDialog.open)mapDialog.close();break;
    case 'map.show':showMap13(message.stageId);break;
    case 'view.go':if(!availableViews.some(view=>view.id===message.viewId)){ok=false;error='unknown_view';}else{if(review.isActive())review.setMode(false);goToView(message.viewId);}break;
    default:ok=false;error='unknown_command';
  }
  sendToParent('ack',{id:typeof message.id==='string'?message.id:null,ok,...(error?{error}:{})});
});
function animate(now){
  siteSurroundings?.update();
  requestAnimationFrame(animate);
  if(window.__TAIF_CAPTURE_PAUSE__)return;
  if(processController?.isActive()){processController.update(now);return;}
  tour?.tick(now);
  if(transition&&!transition.pausedAt){let t=Math.max(0,Math.min((now-transition.start)/transition.duration,1));t=t*t*(3-2*t);camera.position.lerpVectors(transition.from,transition.to,t);controls.target.lerpVectors(transition.startTarget,transition.target,t);needsRender=true;if(t>=1)transition=null;}
  const changed=controls.update();
  if(changed||needsRender){renderer.render(scene,camera);needsRender=false;window.__TAIF_RENDER_STATS__={calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,frame:renderer.info.render.frame,viewId:currentView?.id,shadowPassMayBeIncluded:renderer.shadowMap.needsUpdate};window.__TAIF_RENDERED__=true;window.__TAIF_CAMERA__={eye:camera.position.toArray(),target:controls.target.toArray(),transitionActive:!!transition};}
  paintMap13(now,changed);
  // Compass uses a north vector in glTF coordinates: Blender +Y becomes -Z.
  const heading=Math.atan2(camera.position.x-controls.target.x,camera.position.z-controls.target.z)*180/Math.PI;
  $('#north-arrow').style.transform=`rotate(${-heading}deg)`;
}
window.__TAIF_RENDER_ONCE__=()=>{renderer.shadowMap.needsUpdate=false;renderer.render(scene,camera);return {calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,viewId:currentView?.id,note:'Fixed camera, main render pass; cached shadows, no FPS claim'}};
window.__TAIF_INSTANCE_COMPARE__=()=>{
  if(!instancing)return null;
  instancing.setEnabled(false);const sharedNodes=window.__TAIF_RENDER_ONCE__();
  instancing.setEnabled(true);const instanceBatches=window.__TAIF_RENDER_ONCE__();
  return {sharedNodes,instanceBatches,basis:'Same current v3 camera and exact geometry; comparison against split component nodes, not v2 merged assembly.'};
};
window.__TAIF_COMPONENT_PICK_TARGETS__=(limit=1)=>{
  if(!instancing)return [];
  const rect=renderer.domElement.getBoundingClientRect(),targets=[];
  for(const component of instancing.components){
    const box=new THREE.Box3().setFromObject(component),centre=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3());
    for(const point of [centre,centre.clone().add(new THREE.Vector3(0,size.y*.35,0)),centre.clone().add(new THREE.Vector3(size.x*.25,0,0))]){
      const ndc=point.project(camera);if(Math.abs(ndc.x)>1||Math.abs(ndc.y)>1||ndc.z<0||ndc.z>1)continue;
      raycaster.setFromCamera(new THREE.Vector2(ndc.x,ndc.y),camera);
      const hit=raycaster.intersectObject(model,true).find(h=>isVisibleInTree(h.object)&&(instancing.ownerForHit(h)||ownerObject(h.object)));
      const owner=hit&&(instancing.ownerForHit(hit)||ownerObject(hit.object));
      if(owner===component){targets.push({id:logicalId(component),x:rect.x+(ndc.x+1)*rect.width/2,y:rect.y+(1-ndc.y)*rect.height/2,batchId:hit.object.userData.batch_id||null,instanceId:hit.instanceId??null});if(targets.length>=limit)return targets;break}
    }
  }
  return targets;
};
requestAnimationFrame(animate);
if(plantMode){ensurePlant();if(query.get('map'))showMap13(query.get('map'))}
else{announceReady();updateTourControls(tour.snapshot());window.dispatchEvent(new Event('taif-ready'));}

}
boot();
