import {narration,narrationState,span as voiceSpan} from './guide.js'
import {tasks,observations,terms} from './tasks.js'
import {filmStages} from './episodes.js'
import {callouts} from './finish.js'
import {kinds10,lessons10,operations,routes10} from './curriculum.js'
import {lesson} from './lesson.js'
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const $=s=>document.querySelector(s);
const COLORS={feed:0xf7aa38,heavy:0xe66540,product:0x31d8bc,hydrogen:0x66b8ff,utility:0x98a8b5};
const HEX={feed:'#f7aa38',heavy:'#e66540',product:'#31d8bc',hydrogen:'#66b8ff',utility:'#98a8b5'};
const LAYOUT={
 crude_feed:[-78,0],primary_distillation:[-43,0],distillate_hydrotreating:[-8,-36],
 liquid_hydrocracking:[-8,20],hydrocracking_separation:[28,20],gas_phase_hydrocracking:[62,20],
 product_fractionation:[96,20],gas_fractionation:[96,-20],catalytic_cracking:[28,-36],
 gasoline_blending:[62,-36],residue_treatment:[28,60],kogg_production:[62,60],
 bitumen_production:[-8,60],sulfur_recovery:[96,60],hydrogen_production:[-77,43],
 air_separation:[-77,75],finished_products:[140,-10],process_utilities:[-43,85],
 condensate_processing:[-43,-42],visbreaking:[-8,90],
};
const STAGE_TYPES={crude_feed:'storage',primary_distillation:'distillation',distillate_hydrotreating:'reactor',
 liquid_hydrocracking:'reactor3',hydrocracking_separation:'separator',gas_phase_hydrocracking:'reactor2',
 product_fractionation:'distillation',gas_fractionation:'columns',catalytic_cracking:'cracking',
 gasoline_blending:'storage3',residue_treatment:'separator',kogg_production:'solid',bitumen_production:'storage',
 sulfur_recovery:'sulfur',hydrogen_production:'hydrogen',air_separation:'air',finished_products:'products',
 process_utilities:'utility',condensate_processing:'distillation',visbreaking:'separator'};
const SHORT_TITLES={crude_feed:'Нефть на входе',primary_distillation:'Первичное разделение',distillate_hydrotreating:'Очистка дистиллятов',liquid_hydrocracking:'Гидрокрекинг остатков',hydrocracking_separation:'Разделение после реакции',gas_phase_hydrocracking:'Вторая ступень',product_fractionation:'Фракционирование',gas_fractionation:'Пропан и бутан',catalytic_cracking:'Каталитический крекинг',gasoline_blending:'Смешение бензина',residue_treatment:'Остаточная часть',kogg_production:'Получение КОГГ',bitumen_production:'Битум',sulfur_recovery:'Получение серы',hydrogen_production:'Водород',air_separation:'Азот и воздух КИП',process_utilities:'Обеспечение процесса',condensate_processing:'Газовый конденсат',visbreaking:'Висбрекинг',finished_products:'Продукция'};
const stateCode=t=>typeof t==='string'?t:t?.code||'documented';
const stateLabel=t=>typeof t==='string'?({documented:'Описано в источниках',documented_2023:'Схема 2023 года',current_product:'Продукт представлен в каталоге',project_2023:'Проектная ветвь на схеме 2023 года'})[t]||t:t?.label||'';
const isOptional=f=>f.type==='optional'||/project|planned|conditional/.test(stateCode(f.temporal_status));
function flowColorKey(f){
 const l=(f.label||'').toLowerCase();
 if(/(^|[^а-я])водород|\bh2\b/.test(l))return 'hydrogen';
 if(f.type==='utility'||/азот|воздух|кислый газ/.test(l))return 'utility';
 if(/нефть|сырьё|сырая/.test(l))return 'feed';
 if(/гудрон|остат|газойл|кокс|битум|ко[гг]|уголь/.test(l))return 'heavy';
 return 'product';
}
function validURL(url){try{const u=new URL(url);return /^https?:$/.test(u.protocol)?u.href:null}catch{return null}}
function setText(el,t){el.textContent=String(t??'')}
function temporalNote(stage){const t=stage.temporal_status;return stage.temporal_note||t?.note||t?.label||stateLabel(t)}
function labelOf(v){return typeof v==='string'?v:v?.label||v?.name||v?.title||''}

export function createProcessController(api){
 const data=api.data||{},stages=(data.stages||[]).slice().sort((a,b)=>(a.sequence??999)-(b.sequence??999));
 const byId=new Map(stages.map(s=>[s.id,s])),sources=new Map((data.sources||[]).map(s=>[s.id,s]));
 const flows=(data.flows||[]).filter(f=>byId.has(f.from)&&byId.has(f.to));
 const storyChapters=(data.chapters||[]).map(c=>({...c,stage_ids:c.stage_ids.filter(id=>byId.has(id))})).filter(c=>c.stage_ids.length);
 // A chapter may introduce the next chapter's equipment; assign each interactive
 // step to the last chapter that explains it, keeping the eight chapter counter unambiguous.
 const stageChapter=new Map();for(const c of storyChapters)for(const id of c.stage_ids)stageChapter.set(id,c.id);
 const chapters=storyChapters.map(c=>({...c,stage_ids:c.stage_ids.filter(id=>stageChapter.get(id)===c.id)})).filter(c=>c.stage_ids.length);
 const guideSteps=chapters.length?[...new Set(chapters.flatMap(c=>c.stage_ids))]:stages.filter(s=>s.include_in_default_tour!==false).map(s=>s.id);
 const renderer=api.renderer,stageElement=api.stageElement;
 const scene=new THREE.Scene();scene.background=new THREE.Color('#111b24');
 scene.fog=new THREE.Fog('#111b24',700,1600);scene.environment=api.environment;scene.environmentIntensity=.58;
 const camera=new THREE.PerspectiveCamera(39,1,.1,1200);
 const controls=new OrbitControls(camera,renderer.domElement);controls.enabled=false;controls.enableDamping=true;controls.dampingFactor=.1;controls.maxPolarAngle=Math.PI*.45;controls.minPolarAngle=.22;controls.minDistance=28;controls.maxDistance=900;controls.enablePan=true;controls.screenSpacePanning=false;
 const hemi=new THREE.HemisphereLight(0xc9dcea,0x263645,2.0);scene.add(hemi);
 const key=new THREE.DirectionalLight(0xffefd9,3.8);key.position.set(-80,120,80);scene.add(key);
 const rim=new THREE.DirectionalLight(0x9acfff,2.4);rim.position.set(45,60,-90);scene.add(rim);
 const point=new THREE.PointLight(0xa6c8dd,35,180);point.position.set(0,40,0);scene.add(point);
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(4000,4000),new THREE.MeshStandardMaterial({color:0x15232e,roughness:.8,metalness:.1}));floor.rotation.x=-Math.PI/2;floor.position.y=-1.05;scene.add(floor);
 const lightRing=new THREE.Mesh(new THREE.RingGeometry(67,68,96),new THREE.MeshBasicMaterial({color:0x2d4556,transparent:true,opacity:.25,side:THREE.DoubleSide}));lightRing.rotation.x=-Math.PI/2;lightRing.position.y=-1;scene.add(lightRing);
 const metal=new THREE.MeshStandardMaterial({color:0xc2d0d8,roughness:.3,metalness:.7});
 const white=new THREE.MeshStandardMaterial({color:0xd9e1e6,roughness:.46,metalness:.35});
 const dark=new THREE.MeshStandardMaterial({color:0x213a49,roughness:.6,metalness:.45});
 const gold=new THREE.MeshStandardMaterial({color:0xe1ad59,roughness:.4,metalness:.62});
 const platformMat=new THREE.MeshStandardMaterial({color:0x2a3d4d,roughness:.65,metalness:.35});
 const geometryCache=new Map();
 function geometry(type,args){const key=type+args.join(',');if(!geometryCache.has(key))geometryCache.set(key,type==='cyl'?new THREE.CylinderGeometry(...args):type==='box'?new THREE.BoxGeometry(...args):type==='sphere'?new THREE.SphereGeometry(...args):new THREE.TorusGeometry(...args));return geometryCache.get(key)}
 function mesh(g,m,p,shape){const o=new THREE.Mesh(g,m);if(p)o.position.set(...p);if(shape?.rotation)o.rotation.set(...shape.rotation);return o}
 function cylinder(parent,x,z,r,h,y=1.6,material=metal){const o=mesh(geometry('cyl',[r,r,h,20]),material,[x,y+h/2,z]);parent.add(o);const cap=mesh(geometry('sphere',[r,16,8,0,Math.PI*2,0,Math.PI/2]),material,[x,y+h,z]);cap.scale.y=.35;parent.add(cap);return o}
 function band(parent,x,z,r,y,mat=gold){const ring=mesh(geometry('torus',[r,.1,6,24]),mat,[x,y,z],{rotation:[Math.PI/2,0,0]});parent.add(ring)}
 function column(parent,x,z,r,h){cylinder(parent,x,z,r,h);for(let y=4;y<h+1;y+=3)band(parent,x,z,r+.1,y);parent.add(mesh(geometry('box',[.12,h,.12]),gold,[x+r+.25,1.6+h/2,z]));}
 function horizontal(parent,x,z,r=1.5,length=7){const vessel=mesh(geometry('cyl',[r,r,length,20]),white,[x,4,z],{rotation:[0,0,Math.PI/2]});parent.add(vessel);for(const end of [-1,1]){const cap=mesh(geometry('sphere',[r,16,8]),white,[x+end*length/2,4,z]);cap.scale.x=.45;parent.add(cap);parent.add(mesh(geometry('box',[.5,2,.8]),dark,[x+end*length*.3,2,z]));}}
 function makeEquipment(id){const g=new THREE.Group(),type=STAGE_TYPES[id]||'reactor';
  g.add(mesh(geometry('cyl',[8,8.35,1.2,36]),platformMat,[0,.15,0]));
  const ring=mesh(geometry('torus',[7.95,.12,8,48]),new THREE.MeshBasicMaterial({color:0x4c7187}),[0,.82,0],{rotation:[Math.PI/2,0,0]});g.add(ring);g.userData.ring=ring;
  if(type==='distillation'){column(g,-1.7,0,1.45,15);column(g,2.5,1.2,.9,9);horizontal(g,1,-3,1,4);}
  else if(type==='columns'){for(let i=0;i<3;i++)column(g,(i-1)*3,0,.9,9+i*2);}
  else if(type.startsWith('reactor')){const count=type==='reactor3'?3:2;for(let i=0;i<count;i++){const x=(i-(count-1)/2)*3.3;column(g,x,0,1.25,11+(i%2)*1.5);}horizontal(g,0,-3.5,1,5.5);}
  else if(type==='separator'){horizontal(g,0,-2,1.6,9);horizontal(g,0,2,1.3,7);column(g,-4,3.5,.65,5);}
  else if(type==='cracking'){column(g,-2.4,0,1.7,10);column(g,2.2,1.3,1.2,15);g.add(mesh(geometry('box',[6,.7,.7]),metal,[0,9,0]));}
  else if(type.startsWith('storage')){if(type==='storage3'){for(const [x,z,r,h]of[[-2.5,-1,2.1,5],[2.5,-1,2.1,5],[0,3,1.7,4]])cylinder(g,x,z,r,h,1,white);}else cylinder(g,0,0,4.2,5.2,1,white);}
  else if(type==='hydrogen'){column(g,-2.6,-1,1,13);column(g,1.2,-1,1,13);for(let i=0;i<6;i++)cylinder(g,(i%3-1)*2.1,2.8+Math.floor(i/3)*1.7,.6,3.8,1,white);}
  else if(type==='air'){column(g,-2.2,0,1.2,15);column(g,2,0,1.2,11);g.add(mesh(geometry('box',[9,1.2,2]),dark,[0,2,-3]));}
  else if(type==='sulfur'){cylinder(g,-2,0,2.5,7,1,white);const mat=new THREE.MeshStandardMaterial({color:0xe2c24b,roughness:.85});for(let i=0;i<22;i++)g.add(mesh(geometry('sphere',[.5,8,5]),mat,[2+(i%4)*.7,1.2+Math.floor(i/8)*.6,-2+(Math.floor(i/4)%3)*.8]));}
  else if(type==='solid'){const mat=new THREE.MeshStandardMaterial({color:0x6b5b4b,roughness:.92});g.add(mesh(geometry('box',[8,1.4,6]),dark,[0,1.5,0]));for(let i=0;i<24;i++)g.add(mesh(geometry('sphere',[.75,7,5]),mat,[(i%5-2)*1.1,2.4+Math.floor(i/12)*.7,(Math.floor(i/5)%3-1)*1.3]));}
  else if(type==='products'){for(let i=0;i<3;i++){cylinder(g,(i-1)*3.2,0,1.2,5.5+i*.4,1,white);band(g,(i-1)*3.2,0,1.22,3,new THREE.MeshBasicMaterial({color:[COLORS.product,COLORS.feed,COLORS.hydrogen][i]}));}}
  else if(type==='utility'){for(let i=0;i<3;i++){const o=mesh(geometry('box',[3,5+i,3]),white,[(i-1)*3.8,3.5+i/2,0]);g.add(o);band(g,(i-1)*3.8,0,2,4);}}
  return g;
 }
 const nodes=new Map();
 const labels=$('#process-labels');labels.replaceChildren();
 for(const [index,s] of stages.entries()){
  const group=makeEquipment(s.id);group.userData.stageId=s.id;scene.add(group);
  const b=document.createElement('button');b.type='button';b.className='process-node-label';b.dataset.stage=s.id;
  const n=document.createElement('span');n.className='node-number';n.textContent=String(index+1).padStart(2,'0');
  const title=document.createElement('span');title.textContent=s.short_title||SHORT_TITLES[s.id]||s.title;b.append(n,title);b.title=s.title;b.setAttribute('aria-label','Открыть стадию: '+s.title);
  b.addEventListener('click',()=>select(s.id));labels.append(b);
  nodes.set(s.id,{stage:s,group,label:b,labelHeight:new THREE.Box3().setFromObject(group).max.y+2.7,desired:new THREE.Vector3(),position:new THREE.Vector3(),visible:false});
 }
 const flowLabel=document.createElement('div');flowLabel.className='process-flow-label';flowLabel.hidden=true;labels.append(flowLabel);
 const edgeObjects=[];
 const particleGeo=new THREE.SphereGeometry(.43,8,6),matrix=new THREE.Matrix4(),vec=new THREE.Vector3();
 for(const [index,f] of flows.entries()){
  const color=COLORS[flowColorKey(f)],optional=isOptional(f),group=new THREE.Group();scene.add(group);
  const mat=new THREE.MeshBasicMaterial({color,transparent:true,opacity:optional ? .28 : .64});
  const line=new THREE.Mesh(new THREE.BufferGeometry(),mat);group.add(line);
  const arrow=new THREE.Mesh(new THREE.ConeGeometry(.65,1.8,10),new THREE.MeshBasicMaterial({color,transparent:true,opacity:optional ? .4 : 1}));group.add(arrow);
  const particles=new THREE.InstancedMesh(particleGeo,new THREE.MeshBasicMaterial({color}),6);particles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);group.add(particles);particles.frustumCulled=false;
  edgeObjects.push({flow:f,group,line,arrow,particles,curve:null,index,visible:false,optional,phase:index*.137});
 }
 const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2();let down;
 let active=false,selected=byId.has('primary_distillation')?'primary_distillation':stages[0]?.id||null,overview=false,playing=false,flowMotion=true,elapsed=0,lastTime=null,flowTime=0,dirty=true,lastRender=0,guideElapsed=0;
 let transition=null;const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const kinds={primary_distillation:'column',product_fractionation:'column',distillate_hydrotreating:'hydroclean',liquid_hydrocracking:'slurry',hydrocracking_separation:'separation',catalytic_cracking:'crack',gasoline_blending:'mix',kogg_production:'solid'}
 const lessons={
 primary_distillation:['Внизу горячее. Пар поднимается, жидкость стекает. Фракции разделяются по температурам кипения. Вакуум позволяет перегонять тяжёлую часть при меньшей температуре. Две колонны показаны вместе.','Какие фракции отбирают выше?','Лёгкие','Тяжёлые','Лёгкие компоненты дольше остаются в паре и поднимаются выше.'],
 product_fractionation:['После гидропереработки смесь снова разделяют. Сверху вниз показаны газовые компоненты, нафта, дизельная фракция и газойль.','Где отбирают газойль относительно нафты?','Ниже','Выше','Газойль выкипает при более высокой температуре.'],
 distillate_hydrotreating:['В аппарате сырьё и водород проходят через слой катализатора. Учебный пример реакции показывает, как сера уходит в составе H₂S. Зелёным отмечен углерод, голубым — водород, жёлтым — сера. Пример: C₂H₆S + H₂ → C₂H₆ + H₂S.','Куда уходит сера?','В сероводород','В водяной пар','Сероводород отделяют от очищенного продукта.'],
 liquid_hydrocracking:['В суспензионной ступени VCC смешиваются остаточное сырьё, добавка и водород. После разрыва цепи водород присоединяется к фрагментам. Зелёным отмечен углерод, голубым — водород. Учебный пример: C₈H₁₈ + H₂ → 2C₄H₁₀. Он объясняет принцип и не задаёт состав сырья завода.','Что меняется при крекинге?','Строение молекул','Только температура','Разрываются химические связи и образуются другие молекулы.'],
 hydrocracking_separation:['После реакции смесь направляют на разделение. В учебном разрезе верхний поток показывает отделяемые продукты, нижний — тяжёлую остаточную часть. Промышленная ступень включает несколько аппаратов; здесь показан принцип.','Что делает сепаратор?','Разделяет смесь','Разрывает молекулы','Превращение происходит в реакторе, а сепаратор отделяет потоки для следующих стадий.'],
 catalytic_cracking:['Катализатор ускоряет расщепление крупных молекул газойля. Среди продуктов есть компоненты будущего бензина.','Что ускоряет реакцию?','Катализатор','Смешение бензина','Катализатор облегчает превращение тяжёлых молекул в более лёгкие.'],
 gasoline_blending:['Струи разного цвета обозначают компоненты. Их смешивают в нужных пропорциях, чтобы получить бензин с заданными свойствами.','Что здесь происходит?','Смешение','Перегонка','Компоненты объединяют в товарную смесь.'],
 kogg_production:['По мере отделения газойля в остатке возрастает доля тяжёлых компонентов. Точки показывают изменение концентрации.','Что остаётся после концентрирования?','КОГГ','Нафта','КОГГ — концентрированный остаток гидрокрекинга гудрона.']}
 Object.assign(kinds,kinds10);Object.assign(lessons,lessons10)
 let drawLesson,phase=0,yaw=0,graph=false
 const detail=()=>active&&!overview&&!graph&&!!kinds[selected]
 $('#process-select').closest('label').insertAdjacentHTML('afterend','<section id="lab"><div class="labrow"><button id="switchLab"></button><button id="again">Сначала</button></div><div id="labBody"><input id="seekLab" type="range" min="0" max="1000" value="0" aria-label="Ход превращения"><p id="explain"></p><details id="testLab"><summary>Проверить себя</summary><p id="ask"></p><div class="labrow" id="answers"></div><p id="feedback" aria-live="polite"></p></details></div></section>')
 const style=document.createElement('style');style.textContent=`
 body.detail #process-labels,body.detail #process-note,body.detail #process-motion-status{display:none!important}
 #lab{margin:12px 0 18px;font:14px/1.45 system-ui;color:#d4e5e8}
 #lab p{margin:8px 0 12px;color:inherit;font:inherit}
 #lab summary{color:#7fe7d2;cursor:pointer;font-weight:600}
 .labrow{display:flex;gap:8px;flex-wrap:wrap}
 #lab button{border:1px solid #487078;color:#dffbf7;background:#1f4049;border-radius:7px;padding:8px 12px;font:600 13px system-ui;cursor:pointer;height:auto;white-space:normal}
 #lab button:hover,#lab button:focus-visible{background:#35636a}
 #seekLab{width:100%;accent-color:#69dbc4;margin:10px 0 0;cursor:ew-resize}
 #lab #feedback{color:#ffcb86}
 body.detail #stage{touch-action:none}
 @media(max-width:800px){body.detail #process-controls{justify-content:center;left:4px;right:4px;max-width:none;bottom:calc(49% + 4px);gap:4px;padding:4px}body.detail #process-controls button{padding:5px 8px;font-size:11px}}
 `;document.head.append(style)
 let flight=false
 const steps7=[['Завод',.043,'Площадка ТАИФ-НК. Далее показан условный аппарат.'],['Колонна',.44,'Пар поднимается, жидкость стекает вниз. Цветом отмечены разные фракции.'],['Капля',.625,'Следим за каплей средней фракции. Она направится на гидроочистку.'],['Молекула',.936,'Водород помогает удалить серу из органических соединений. Жёлтый атом серы и два голубых атома водорода образуют сероводород H₂S.']]
 $('#seekLab').insertAdjacentHTML('beforebegin','<div id="zoom7"><button id="fly7">От завода до молекулы</button><div id="stops7"></div></div>')
 $('#explain').insertAdjacentHTML('afterend','<details id="branch7"><summary>Куда идут фракции?</summary><div id="routes7"></div></details>')
 style.textContent+=`
 #lab #fly7{width:100%;margin:10px 0 6px;background:#93e5d2;color:#12333c;border:none}
 #stops7{display:grid;grid-template-columns:repeat(4,1fr);gap:3px}
 #lab #stops7 button{padding:9px 0;font-size:11px;border-color:transparent;background:#21323f}
 #lab #stops7 [aria-pressed=true]{color:#ffcb86;border-color:#e5a450}
 #lab #branch7{margin:10px 0}
 #lab #routes7 button{display:block;width:100%;text-align:left;margin:6px 0;border-left:4px solid var(--tint)}
 `
 function sync7(){
  const primary=selected==='primary_distillation'
  $('#zoom7').hidden=$('#branch7').hidden=!primary
  if(!primary)return
  $('#fly7').textContent=flight?'Вернуться к разрезу':'От завода до молекулы'
  const idx=phase<.18?0:phase<.55?1:phase<.706?2:3
  const txt=flight?steps7[idx][2]:lessons[selected][0]
  if($('#explain').textContent!==txt)$('#explain').textContent=txt
  for(const [i,b] of [...$('#stops7').children].entries())if(b.getAttribute('aria-pressed')!==String(flight&&i===idx))b.setAttribute('aria-pressed',String(flight&&i===idx))
 }
 function jump7(value,run){
  stop13();fluidClose=false;playing=false;guideElapsed=0;phase=value;yaw=0;dirty=true;flowMotion=run&&!reduced.matches;lastTime=null;updateButtons();sync7()
 }
 $('#fly7').onclick=()=>{fluidClose=false;flight=!flight;jump7(flight?0:.52,true)}
 steps7.forEach(([label,v])=>{let b=document.createElement('button');b.textContent=label;b.onclick=()=>{flight=true;jump7(v,false)};$('#stops7').append(b)})
 for(const [n,id,color] of [['Сжиженные углеводороды','gas_fractionation','#95dfff'],['Средние фракции','distillate_hydrotreating','#6ce3c1'],['Вакуумный газойль','catalytic_cracking','#ffbc58'],['Гудрон','liquid_hydrocracking','#ff8252'],['Гудрон','bitumen_production','#ff8252']]){
 const b=document.createElement('button');b.textContent=n+' → '+byId.get(id).title;b.style.setProperty('--tint',color);b.onclick=()=>{flowMotion=true;navigate(id)};$('#routes7').append(b)
 }
 $('#branch7').ontoggle=()=>{if($('#branch7').open)pause()}

 let fluidClose=false,fluidSpeed=1
 $('#seekLab').insertAdjacentHTML('beforebegin','<div id="fluid8" class="labrow"><button id="close8" aria-pressed="false">Жидкость крупно</button><button id="slow8" aria-pressed="false">Замедлить вдвое</button></div>')
 $('#close8').onclick=()=>{stop13();fluidClose=!fluidClose;flight=false;phase=.4;dirty=true;playing=false;flowMotion=!reduced.matches;updateButtons()}
 $('#slow8').onclick=()=>{stop13();fluidSpeed=fluidSpeed===1?.5:1;dirty=true;updateButtons()}
 function syncFluid(){
  const show=['primary_distillation','product_fractionation','gasoline_blending'].includes(selected)
  $('#fluid8').hidden=!show||graph
  $('#close8').setAttribute('aria-pressed',String(fluidClose));$('#close8').textContent=fluidClose?'Аппарат целиком':'Жидкость крупно'
  $('#slow8').setAttribute('aria-pressed',String(fluidSpeed<1));$('#slow8').textContent=fluidSpeed<1?'Обычная скорость':'Замедлить вдвое'
 }
 style.textContent+='#fluid8{margin:10px 0}#fluid8[hidden]{display:none}#fluid8 [aria-pressed=true]{background:#35636a;border-color:#96d4ca}'

 let hydroMode='auto'
 $('#seekLab').insertAdjacentHTML('beforebegin','<div id="hydro9"><div class="labrow" role="group" aria-label="Что рассмотреть"><button data-hydro="auto">Весь процесс</button><button data-hydro="reactor">Аппарат</button><button data-hydro="reaction">Реакция</button></div><p id="hydroHint"></p><button id="slow9" aria-pressed="false">Замедлить вдвое</button></div>')
 const hydroKinds=['slurry','hydroclean','separation','fixedhydro']
 $('#hydro9').querySelectorAll('[data-hydro]').forEach(b=>b.onclick=()=>{
  stop13();hydroMode=b.dataset.hydro;phase=hydroMode==='reactor'?.25:0;yaw=0;playing=false;guideElapsed=0;flowMotion=!reduced.matches;dirty=true;updateButtons()
 })
 $('#slow9').onclick=()=>{stop13();fluidSpeed=fluidSpeed===1?.5:1;dirty=true;updateButtons()}
 function syncHydro(){
  const kind=kinds[selected],show=hydroKinds.includes(kind)
  $('#hydro9').hidden=!show||graph
  $('#hydro9 .labrow').hidden=kind==='separation'
  $('#hydro9').querySelectorAll('[data-hydro]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.hydro===hydroMode)))
  $('#hydroHint').textContent=kind==='separation'?'Зелёный поток — продукты, коричневый — остаток.':hydroMode==='reactor'?'Коричневый поток — сырьё, голубой — водород, зелёный — продукты.':hydroMode==='reaction'?'Проследите, какие связи разрываются и куда присоединяется водород.':'Аппарат открывается, затем камера переходит к условной молекуле.'
  $('#slow9').setAttribute('aria-pressed',String(fluidSpeed<1));$('#slow9').textContent=fluidSpeed<1?'Обычная скорость':'Замедлить вдвое'
 }
 style.textContent+='#hydro9{margin:10px 0}#hydro9[hidden],#hydro9 [hidden]{display:none}#hydro9 [aria-pressed=true]{background:#35636a;border-color:#96d4ca}#lab #hydroHint{color:#c1d5df;font-size:12px}'
 let showLabels=true,learnMode=false,pendingPrediction=false,predictionAnswered=false,travel=null,routeIndex=-1,routeStep=0,incoming='',incomingTint='#8ce1d0',soundEnabled=false,audioCtx=null
 const experiments={experiment:null,pressure:'normal',ratio:.5}
 const hud=document.createElement('canvas');hud.id='callouts10';hud.setAttribute('aria-label','Подписи оборудования');stageElement.append(hud)
 const hx=hud.getContext('2d')
 $('#lab').insertAdjacentHTML('beforebegin',`<section id="learning10">
 <div id="operation10"></div><p id="incoming10" hidden></p>
 <details id="routeDetails10"><summary>Следовать по потоку</summary><select id="route10" aria-label="Учебный маршрут"><option value="-1">Выберите маршрут</option></select><p id="routePosition10"></p><div class="labrow"><button id="routePrev10">Назад</button><button id="routeNext10">Дальше по потоку</button></div></details>
 <div class="labrow"><button id="labels10" aria-pressed="true">Подписи</button><button id="learn10" aria-pressed="false">Учиться с вопросами</button><button id="sound10" aria-pressed="false">Звук выкл.</button></div>
 <section id="prediction10" hidden><strong>Сначала предположите</strong><p id="predictQuestion10"></p><div id="predictAnswers10" class="labrow"></div><p id="predictFeedback10" aria-live="polite"></p><button id="reveal10" hidden>Посмотреть, что происходит</button></section>
 <details id="experiment10"><summary>Попробовать самому</summary><div id="pressure10"><p>Одна и та же тяжёлая фракция. Как меняется необходимый нагрев?</p><div class="labrow"><button data-pressure="normal">Обычное давление</button><button data-pressure="low">Пониженное давление</button></div></div><div id="blend10"><label>Доля компонента А <output id="ratioText10">50%</output><input id="ratio10" aria-label="Доля компонента А" type="range" min="0" max="100" value="50"></label></div><p id="experimentResult10"></p><small>Учебная модель. Цвет обозначает состав смеси; режимы завода и свойства топлива не рассчитываются.</small></details>
 </section>`)
 const travelText=document.createElement('div');travelText.id='travel10';travelText.hidden=true;stageElement.append(travelText)
 style.textContent+=`
 #learning10{margin:12px 0;color:#d4e5e8;font:13px/1.45 system-ui}#learning10 p{font:inherit;margin:9px 0}#learning10 summary{cursor:pointer;color:#a8e8d9;font-weight:600}#learning10 details{margin:10px 0}#learning10 button{padding:8px 10px;border:1px solid #487078;border-radius:6px;background:#1f4049;color:#e5f6f7;font:600 12px system-ui;cursor:pointer}#learning10 [aria-pressed=true]{background:#35636a;border-color:#96d4ca}#operation10{display:inline-block;padding:4px 8px;border-left:3px solid var(--tint);color:var(--tint);font-weight:700}#incoming10{border-bottom:1px solid #415d65;padding-bottom:8px}#route10{width:100%;margin:8px 0;background:#142b36;color:#e7f2f4;padding:8px;border:1px solid #487078;border-radius:6px;font:inherit}#prediction10{padding:12px;background:#243f49;border-radius:8px;margin-top:12px}#prediction10 strong{color:#ffd090}#learning10 [hidden]{display:none!important}#learning10 input{width:100%;accent-color:#69dbc4}#learning10 small{color:#b4c5cd;font-size:11px}#experimentResult10{color:#e5c28d}#callouts10{position:absolute;inset:0;pointer-events:none;z-index:3}#travel10{position:absolute;left:8px;right:8px;top:88px;padding:10px;text-align:center;background:#122e3de8;color:#dcf4f1;border-radius:7px;z-index:4;font:14px/1.45 system-ui}body:not(.detail) #callouts10{display:none}#routePrev10:disabled,#routeNext10:disabled{opacity:.35}#lab{margin-top:8px}
 `
 const memKey='taif-nk.learning.13'
 let progress={seen:[],miss:[],done:[],stage:'',route:-1,ratio:.5,pressure:'normal'}
 try{Object.assign(progress,JSON.parse(localStorage.getItem(memKey)||'{}'))}catch{}
 const resume13={...progress}
 function store13(visit=false){
  if(!active)return
  if(visit){progress.stage=selected;progress.route=routeIndex;if(!progress.seen.includes(selected))progress.seen.push(selected)}
  progress.ratio=experiments.ratio;progress.pressure=experiments.pressure
  try{localStorage.setItem(memKey,JSON.stringify(progress))}catch{}
  $('#report13').textContent='Открыто '+progress.seen.length+' из '+stages.length+' · Решено '+progress.done.length
  $('#repeat13').hidden=!progress.miss.length
  $('#repeat13').textContent='Повторить ошибки ('+progress.miss.length+')'
 }
 const panel=$('#process-panel')
 const btn=(name,action)=>{let b=document.createElement('button');b.type='button';b.textContent=name;b.onclick=action;return b}
 const home13=document.createElement('section')
 home13.id='home13'
 home13.innerHTML=`<div id="actions13"><button id="say13">Слушать</button><button id="unfold13" aria-expanded="false">Разобраться</button><button id="exercise13">Задание</button></div>
 <p id="spoken13"></p><div id="tabs13" hidden></div><p id="about13"></p>
 <div id="path13"><button id="exits13" aria-expanded="false"></button><div id="branches13" hidden></div></div>
 <section id="tracker13" hidden><div id="journey13"></div><button id="go13">Дальше по потоку →</button><details><summary>Пройденный путь</summary><ol id="history13"></ol></details></section>
 <div id="return13"></div><div id="report13"></div><button id="repeat13" hidden></button>`
 $('.process-selector').after(home13)
 const zoom=btn('Только сцена',()=>{document.body.classList.toggle('focus13');zoom.textContent=document.body.classList.contains('focus13')?'Вернуть панель':'Только сцена';api.onResize13?.();resize();window.dispatchEvent(new Event('resize'))});zoom.id='zoom13';stageElement.append(zoom)
 let voiceAligned=false
 const voice=narration((p,line)=>{if(!detail())return;voiceAligned=true;phase=p;guideElapsed=p*stepSeconds();dirty=true;$('#spoken13').textContent=line},ok=>{
  flowMotion=false;phase=ok?1:phase;dirty=true
  $('#spoken13').textContent=ok?'':'Нажмите «Слушать», чтобы запустить звук.'
  if(playing&&ok){const i=guideSteps.indexOf(selected);if(i<guideSteps.length-1){select(guideSteps[i+1],{guided:true});return}}
  playing=false;updateButtons()
 })
 let sub13='',practice13=false,repeatTimer=null
 function stop13(keepAlignment=false){if(!keepAlignment)voiceAligned=false;voice.stop();$('#spoken13').textContent='';clearTimeout(repeatTimer)}
 function speak13(restart=false){
  if(!detail()||pendingPrediction||travel)return
  if(restart||phase>.992)phase=0
  flight=false;fluidClose=false;hydroMode='auto';sub13='';fluidSpeed=1;experiments.experiment=null
  if($('#experiment10').open)$('#experiment10').open=false
  flowMotion=true;voice.play(selected,phase);dirty=true;updateButtons()
 }
 $('#say13').onclick=()=>{if(voice.running){pause();return}if(!detail()){overview=false;graph=false;updateButtons()}speak13($('#say13').textContent!=='Продолжить голос')}
 $('#unfold13').onclick=()=>{const v=panel.classList.toggle('expanded13');if(v){quiz.after(lab)}else{$('#learning10').after(lab)}$('#unfold13').textContent=v?'Свернуть':'Разобраться';$('#unfold13').setAttribute('aria-expanded',v);panel.scrollTop=0}
 $('#exercise13').onclick=()=>{if(pendingPrediction){$('#prediction10').scrollIntoView({block:'nearest'});return}pause();$('#testLab').open=true;panel.classList.add('task13');panel.scrollTop=0}
 $('#repeat13').onclick=()=>{if(!progress.miss.length)return;learnMode=false;select(progress.miss[0]);$('#exercise13').click()}
 if(byId.has(resume13.stage)){
  const label=byId.get(resume13.stage).title
  $('#return13').append(btn('Продолжить · '+label,()=>{
   routeIndex=routes10[resume13.route]?.ids.includes(resume13.stage)?resume13.route:-1;$('#route10').value=String(routeIndex)
   experiments.pressure=resume13.pressure;experiments.ratio=resume13.ratio;$('#ratio10').value=Math.round(experiments.ratio*100);$('#ratioText10').value=$('#ratio10').value+'%'
   select(resume13.stage);$('#return13').replaceChildren()
  }))
 }
 $('#exits13').onclick=()=>{const wrap=$('#branches13');wrap.hidden=!wrap.hidden;$('#exits13').setAttribute('aria-expanded',String(!wrap.hidden))}
 function branch13(){
  const target=$('#branches13');target.replaceChildren();target.hidden=true;$('#exits13').setAttribute('aria-expanded','false')
  const rows=flows.filter(f=>f.from===selected)
  $('#path13').hidden=!rows.length;$('#exits13').textContent=rows.length===1?'Куда идёт поток? →':'Все направления · '+rows.length+'  ↗'
  for(const f of rows){let b=btn(f.label+' → '+byId.get(f.to).title,()=>navigate(f.to));b.style.borderLeft='4px solid '+HEX[flowColorKey(f)];target.append(b)}
  const variants=selected==='primary_distillation'?[['column','Атмосферная'],['vacuum','Вакуумная']]:selected==='crude_feed'?[['storage','Хранение'],['prep','Подготовка']]:[]
  const tabs=$('#tabs13');tabs.hidden=!variants.length;tabs.replaceChildren()
  for(const [k,name] of variants){const b=btn(name,()=>{pause();$('#experiment10').open=false;experiments.experiment=null;sub13=k;phase=.74;flight=false;fluidClose=false;dirty=true;sync13()});b.dataset.kind=k;tabs.append(b)}
  $('#about13').textContent=byId.get(selected).description
  const trail=routes10[routeIndex]
  $('#tracker13').hidden=!trail
  if(trail){
   const sulfur=routeIndex===4
   $('#journey13').textContent=sulfur?['Водород связывает серу. Возникает сероводород.','Из сероводорода выделяют серу.','Техническую серу хранят отдельно.'][routeStep]:(observations[selected]||byId.get(selected).short)
   $('#journey13').style.color=sulfur?'#ffda67':'#a2efdd'
   $('#history13').replaceChildren()
   for(const id of trail.ids.slice(0,routeStep+1)){$('#history13').append(Object.assign(document.createElement('li'),{textContent:byId.get(id).title+' — '+(observations[id]||byId.get(id).short)}))}
   $('#go13').hidden=routeStep===trail.ids.length-1;$('#go13').onclick=()=>$('#routeNext10').click()
  }
 }
 function variant13(){const aligned=voiceAligned&&!sub13&&!flight&&!experiments.experiment?narrationState(selected,phase):null;return aligned?.kind||sub13||(selected==='primary_distillation'?(phase<.568?'column':'vacuum'):selected==='product_fractionation'?'fraction':selected==='condensate_processing'?'condensate':selected==='crude_feed'?'prep':kinds[selected])}
 function sync13(){
  const v=experiments.experiment==='pressure'?'column':variant13()
  for(let b of $('#tabs13').children)if(b.getAttribute('aria-pressed')!==String(b.dataset.kind===v))b.setAttribute('aria-pressed',String(b.dataset.kind===v))
  const b=$('#say13')
  b.disabled=!!travel||pendingPrediction
  b.textContent=voice.running?'Пауза голоса':voice.source===selected&&phase>0&&phase<.992?'Продолжить голос':'Слушать'
  zoom.hidden=!detail();home13.hidden=!detail();if(!detail())quiz.open=false
  if(!detail()&&document.body.classList.contains('focus13')){document.body.classList.remove('focus13');requestAnimationFrame(resize)}
  if(!document.body.classList.contains('focus13'))zoom.textContent='Только сцена'
  panel.classList.toggle('predict13',pendingPrediction)
 }
 function result13(win){
  for(const n of ['done','miss'])progress[n]=progress[n].filter(id=>id!==selected)
  progress[win?'done':'miss'].push(selected);store13()
 }
 function challenge13(retry=false){
  const task=tasks[selected],order=task[1].includes('|'),correct=order?task[1].split('|'):task.slice(1,-2)
  const wrap=$('#answers'),fb=$('#feedback'),ask=$('#ask')
  wrap.replaceChildren();fb.replaceChildren();ask.textContent=task[0]
  const choices=correct.map((v,i)=>[v,i]);let at=0
  const shift=1+(guideSteps.indexOf(selected)+1+Number(retry))%2
  choices.push(...choices.splice(0,shift))
  function answer(win){
   result13(win);for(const b of wrap.children)b.disabled=true
   fb.textContent=(win?'Верно. ':'Посмотрите ещё раз. ')+task.at(-2)+' '
   if(!win){
    const checkpoint=task.at(-1)
    flight=false;fluidClose=false;hydroMode='auto';sub13='';graph=false;overview=false;phase=reduced.matches?checkpoint:Math.max(.01,checkpoint-.16);playing=false;flowMotion=!reduced.matches;dirty=true;updateButtons()
    clearTimeout(repeatTimer);repeatTimer=setTimeout(()=>{if(!panel.classList.contains('task13'))return;phase=checkpoint;pause()},reduced.matches?1:1600)
    fb.append(btn('Ещё попытка',()=>{pause();challenge13(!retry)}))
   }else if(progress.miss.length)fb.append(btn('Следующая ошибка',()=>$('#repeat13').click()))
  }
  if(selected==='gasoline_blending'){
   const slider=document.createElement('input');slider.type='range';slider.min=0;slider.max=100;slider.step=5;slider.value=50;slider.setAttribute('aria-label','Доля А в задании')
   const out=document.createElement('output')
   const change=()=>{out.textContent='А '+slider.value+'%  ·  Б '+(100-slider.value)+'%';experiments.ratio=+slider.value/100;experiments.experiment='blend';phase=.6;dirty=true;$('#ratio10').value=slider.value;$('#ratioText10').value=slider.value+'%'}
   slider.oninput=()=>{practice13=true;change()};out.textContent="А 50% · Б 50%";wrap.append(out,slider,btn('Проверить смесь',()=>{slider.disabled=true;answer(+slider.value===70)}));return
  }
  for(const [s,i] of choices){const b=btn(s,()=>{if(!order)return answer(i===0);if(i!==at)return answer(false);b.disabled=true;b.textContent=(++at)+'. '+s;if(at===correct.length)answer(true)});wrap.append(b)}
 }
 const lab=$('#lab'),quiz=$('#testLab')
 home13.after(quiz);quiz.append(btn('К объяснению',()=>{quiz.open=false;panel.classList.remove('task13');panel.scrollTop=0}))
 quiz.addEventListener('toggle',()=>{panel.classList.toggle('task13',quiz.open);if(!quiz.open&&practice13){experiments.experiment=null;practice13=false;dirty=true}})
 const glossary=document.createElement('details');glossary.id='terms13';glossary.innerHTML='<summary>Словарь терминов</summary>';panel.append(glossary)
 for(const [term,note] of Object.entries(terms)){const e=document.createElement('details');e.innerHTML='<summary>'+term+'</summary><p>'+note+'</p>';glossary.append(e)}
 const compare=document.createElement('div')
 compare.innerHTML='<div class="pair13"><div>Обычное<div class="vial13"></div><small>Больше нагрева</small></div><div>Пониженное<div class="vial13"></div><small>Меньше нагрева</small></div></div><label>Нагрев обоих образцов<input id="heat13" type="range" min="0" max="100" step="1" value="65"></label><p id="change13"></p>'
 $('#pressure10').append(compare)
 function compare13(){
  const n=+$('#heat13').value
  for(const [j,el] of [...compare.querySelectorAll('.vial13')].entries()){const steam=n>=(j?53:83);el.classList.toggle('steam13',steam);el.textContent=steam?'Кипит':'Жидкость';el.style.setProperty('--level',n+'%')}
  $('#change13').textContent=n<53?'Оба образца ещё жидкие.':n<83?'При том же нагреве закипел только образец под пониженным давлением.':'Теперь кипят оба образца.'
 }
 $('#heat13').oninput=compare13;compare13()
 const bars=document.createElement('div');bars.id='mix13';$('#blend10').append(bars)
 const chemistry=document.createElement('div');chemistry.id='chem13';chemistry.innerHTML='<p>Где находится жёлтый атом серы?</p>'
 for(const [name,n] of [['До реакции',.08],['После реакции',.95]])chemistry.append(btn(name,()=>{pause();hydroMode='reaction';phase=n;dirty=true;$('#experimentResult10').textContent=n<.5?'Сера ещё связана с углеродом.':'Теперь атом серы входит в молекулу H₂S.';updateButtons()}))
 $('#experimentResult10').before(chemistry)
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&voice.running)pause()})

 $('#sound10').onclick=()=>{soundEnabled=!soundEnabled;if(soundEnabled)speak13(true);else stop13();syncLearning()}
 $('#labels10').onclick=()=>{showLabels=!showLabels;dirty=true;syncLearning()}
 $('#learn10').onclick=()=>{stop13();learnMode=!learnMode;setupPrediction();dirty=true;updateButtons()}
 function setupPrediction(){
  pendingPrediction=learnMode&&!!lessons[selected];predictionAnswered=false
  $('#prediction10').hidden=!pendingPrediction;$('#predictAnswers10').replaceChildren();$('#predictFeedback10').textContent='';$('#reveal10').hidden=true
  if(!pendingPrediction)return
  phase=0;flowMotion=false;const d=lessons[selected];$('#predictQuestion10').textContent=d[1]
  for(const i of (guideSteps.indexOf(selected)%2?[3,2]:[2,3])){const b=document.createElement('button');b.textContent=d[i];b.onclick=()=>{predictionAnswered=true;$('#predictFeedback10').textContent=(i===2?'Верно. ':`«${d[3]}» здесь не подходит. `)+d[4];$('#reveal10').hidden=false;for(const x of $('#predictAnswers10').children)x.disabled=true};$('#predictAnswers10').append(b)}
 }
 $('#reveal10').onclick=()=>{if(!predictionAnswered)return;pendingPrediction=false;$('#prediction10').hidden=true;phase=0;guideElapsed=0;flowMotion=!reduced.matches;dirty=true;if(soundEnabled)speak13(true);updateButtons()}
 routes10.forEach((r,i)=>{const o=document.createElement('option');o.value=i;o.textContent=r.name;$('#route10').append(o)})
 $('#route10').onchange=e=>{routeIndex=+e.target.value;routeStep=0;if(routeIndex>=0){incoming='';select(routes10[routeIndex].ids[0]);$('#routeDetails10').open=true}else{branch13();store13(true)}syncLearning()}
 $('#routePrev10').onclick=()=>{if(routeIndex<0||!routeStep)return;routeStep--;incoming='';select(routes10[routeIndex].ids[routeStep]);syncLearning()}
 $('#routeNext10').onclick=()=>{const r=routes10[routeIndex];if(!r||routeStep>=r.ids.length-1)return;routeStep++;navigate(r.ids[routeStep]);syncLearning()}
 function navigate(id){stop13();
  if(travel)return
  const f=flows.find(f=>f.from===selected&&f.to===id)
  if(!f||reduced.matches){incoming=f?.label||'';incomingTint=f?HEX[flowColorKey(f)]:'#8ce1d0';select(id,{arrived:!!f});return}
  playing=false;pendingPrediction=false;$('#prediction10').hidden=true;graph=false;overview=false;incomingTint=routeIndex===4?'#ffcd56':HEX[flowColorKey(f)];travel={to:id,label:f.label,color:incomingTint,elapsed:0};flowMotion=true
  travelText.textContent=f.label+' → '+(SHORT_TITLES[id]||byId.get(id)?.title);travelText.hidden=false;dirty=true;updateButtons()
 }
 const track=document.createElement('section');track.id='routeContext12';track.setAttribute('aria-label','Положение в маршруте')
 track.innerHTML='<div class="route-context-head"><span id="routeProgress12"></span><button type="button" id="watchScene12">Смотреть эпизод ↗</button></div><div class="route-context-cells"><div><small>Откуда</small><span id="from12"></span></div><div class="current12"><small>Сейчас</small><span id="current12"></span></div><div><small>Дальше</small><span id="next12"></span></div></div>'
 $('#learning10').before(track)
 $('#watchScene12').onclick=()=>{pause();api.onFilm?.(selected)}
 const stripStyle=document.createElement('style');stripStyle.textContent=`
 #routeContext12{margin:8px 0 12px;border:1px solid #3b6267;border-radius:8px;background:#102633;padding:8px;color:#dcebed}
 #routeContext12[hidden]{display:none}
 .route-context-head{display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:7px}
 #routeProgress12{font:650 11px/1.3 system-ui;color:#a6e2d5}
 #watchScene12{font:600 11px/1.3 system-ui;min-height:34px;background:#21414a;border:1px solid #4f767c;color:#e3fcf4;border-radius:7px;padding:4px 7px;cursor:pointer}
 #watchScene12[hidden]{display:none}
 .route-context-cells{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px}
 .route-context-cells>div{background:#1b3440;border-radius:5px;padding:6px 5px;line-height:1.26;overflow-wrap:anywhere;min-width:0}
 .route-context-cells .current12{background:#234c4e;border-left:2px solid #70ddc6}
 .route-context-cells small{display:block;color:#a8c9ca;font-size:10px;margin-bottom:4px}
 .route-context-cells span{display:block;font:600 11px/1.25 system-ui}
 `;document.head.append(stripStyle);
 function syncContext(){
  track.hidden=overview||graph||!selected
  const route=routes10[routeIndex],i=route?.ids.indexOf(selected)??-1
  const inbound=flows.filter(f=>f.to===selected&&!isOptional(f)&&f.type!=='utility')
  const outbound=flows.filter(f=>f.from===selected&&!isOptional(f)&&f.type!=='utility')
  const name=id=>SHORT_TITLES[id]||byId.get(id)?.title||''
  const side=(list,k)=>list.length?name(list[0][k])+(list.length>1?' +'+(list.length-1):''):''
  $('#from12').textContent=(i>=0?(i===0?'Начало маршрута':name(route.ids[i-1])):side(inbound,'from'))||'Вход в процесс'
  $('#current12').textContent=name(selected)
  $('#next12').textContent=(i>=0?(i===route.ids.length-1?'Конец маршрута':name(route.ids[i+1])):side(outbound,'to'))||'Выход процесса'
  $('#routeProgress12').textContent=i>=0?`Шаг ${i+1} из ${route.ids.length}`:'Связи стадии'
  $('#watchScene12').hidden=!filmStages.has(selected);$('#process-object-link').hidden=!['air_separation','hydrogen_production'].includes(selected)
 }
 function syncLearning(){
  syncContext();sync13()
  const op=operations[selected]||['Учебная схема','#9dc6d0'];$('#operation10').textContent=op[0];$('#operation10').style.setProperty('--tint',op[1])
  $('#incoming10').style.borderLeft='4px solid '+incomingTint;$('#incoming10').style.paddingLeft='8px';$('#incoming10').style.color=incomingTint;$('#incoming10').hidden=!incoming;$('#incoming10').textContent='Входящий поток · '+incoming
  $('#labels10').setAttribute('aria-pressed',String(showLabels));$('#learn10').setAttribute('aria-pressed',String(learnMode));$('#sound10').setAttribute('aria-pressed',String(soundEnabled));$('#sound10').textContent=soundEnabled?'Автоозвучка вкл.':'Автоозвучка выкл.'
  const r=routes10[routeIndex];$('#routePosition10').textContent=r?`${routeStep+1} / ${r.ids.length} · ${SHORT_TITLES[r.ids[routeStep]]||byId.get(r.ids[routeStep])?.title}`:'Поток сохранит название при переходе между стадиями.'
  $('#routePrev10').disabled=!r||routeStep===0||!!travel;$('#routeNext10').disabled=!r||routeStep>=r.ids.length-1||!!travel
  const pressure=selected==='primary_distillation',blend=selected==='gasoline_blending'
  $('#experiment10').hidden=!(pressure||blend||selected==='distillate_hydrotreating');chemistry.hidden=selected!=='distillate_hydrotreating';$('#pressure10').hidden=!pressure;$('#blend10').hidden=!blend
  $('#learning10').hidden=overview||graph
  if(!detail()){hx.clearRect(0,0,hud.width,hud.height);hud.hidden=true}else hud.hidden=false
 }
 function setExperiment(){
  if(!$('#experiment10').open){experiments.experiment=null;dirty=true;return}
  stop13();sub13='';store13()
  if(selected==='distillate_hydrotreating'){chemistry.querySelector('button').click();return}
  if(!['primary_distillation','gasoline_blending'].includes(selected))return
  const p=Math.round(experiments.ratio*100);bars.style.background='linear-gradient(to right,#f0ac48 '+p+'%,#61cfd3 '+p+'%)'
  experiments.experiment=$('#experiment10').open?(selected==='primary_distillation'?'pressure':selected==='gasoline_blending'?'blend':null):null
  phase=.66;playing=false;flowMotion=false;fluidClose=false;flight=false;dirty=true
  $('#experimentResult10').textContent=experiments.experiment==='pressure'?(experiments.pressure==='low'?'При пониженном давлении та же фракция испаряется при меньшей температуре.':'Для испарения той же фракции при обычном давлении требуется более высокая температура.'):`Состав условной смеси: А — ${Math.round(experiments.ratio*100)}%, Б — ${100-Math.round(experiments.ratio*100)}%.`
  for(const b of document.querySelectorAll('[data-pressure]'))b.setAttribute('aria-pressed',String(b.dataset.pressure===experiments.pressure))
  updateButtons()
 }
 $('#experiment10').ontoggle=setExperiment
 document.querySelectorAll('[data-pressure]').forEach(b=>b.onclick=()=>{experiments.pressure=b.dataset.pressure;setExperiment()})
 $('#ratio10').oninput=e=>{experiments.ratio=+e.target.value/100;$('#ratioText10').value=e.target.value+'%';setExperiment()}
 function paintLabels(points){
  const w=renderer.domElement.clientWidth,h=renderer.domElement.clientHeight
  if(hud.width!==w||hud.height!==h){hud.width=w;hud.height=h;hud.style.width=w+'px';hud.style.height=h+'px'}hx.clearRect(0,0,w,h)
  if(showLabels&&!pendingPrediction)callouts(hx,w,h,points)
 }

 function showLesson(){sync7();syncFluid();syncHydro();syncLearning();
  let d=lessons[selected];$('#lab').hidden=!d||overview
  document.body.classList.toggle('detail',detail());controls.enabled=active&&!detail()
  if(!d)return
  $('#switchLab').textContent=graph?'Открыть 3D-разбор':'Связи стадий'
  $('#labBody').hidden=$('#again').hidden=graph
  if(detail())$('#process-motion').textContent=flowMotion&&!reduced.matches?'Стоп-кадр':'Продолжить'
 }
 function question(){
  setupPrediction();$('#explain').textContent=lessons[selected]?.[0]||'';$('#testLab').open=false;panel.classList.remove('task13');practice13=false;challenge13()
 }
 $('#testLab').ontoggle=()=>{if($('#testLab').open)pause()}
 $('#seekLab').oninput=e=>{pause();phase=+e.target.value/1000;dirty=true}
 $('#again').onclick=()=>{stop13();setupPrediction();phase=0;yaw=0;guideElapsed=0;flowMotion=true;dirty=true;if(soundEnabled)speak13(true);updateButtons()}
 $('#switchLab').onclick=()=>{stop13();graph=!graph;playing=false;dirty=true;fitCamera(true);updateButtons()}
 renderer.domElement.addEventListener('pointermove',e=>{if(detail()&&e.buttons&&(!flight||phase>.21)){yaw+=e.movementX*.009;dirty=true}})

 function chapter(){return chapters.find(c=>c.stage_ids.includes(selected))||null;}
 function stepSeconds(){const r=voiceSpan(selected);return r?r[1]-r[0]:10}
 function snapshot(){const c=chapter();return {active,ready:stages.length>0,stageId:selected,playing,flowMotion:flowMotion&&!reduced.matches&&!pendingPrediction,chapterIndex:c?chapters.indexOf(c):-1,chapterCount:chapters.length,chapterId:c?.id||null,stepIndex:guideSteps.indexOf(selected),stepCount:guideSteps.length,fluidClose,fluidSpeed,hydroMode,phase,learnMode,pendingPrediction,routeIndex,routeStep,travel:!!travel,showLabels,experiment:experiments.experiment,lesson:detail()?kinds[selected]:null,view:overview?'overview':'stage',visibleStageIds:Array.from(nodes.values()).filter(n=>n.visible).map(n=>n.stage.id),visibleFlowIds:edgeObjects.filter(e=>e.visible).map(e=>e.flow.id),flowTime:Math.round(flowTime*1000)/1000,sourceCount:sources.size,physicalRoutes:false,stageGeometry:'illustrative'};}
 function publish(){const s=snapshot();window.__TAIF_PROCESS__=s;api.onState?.(s);}
 function updateButtons(){
  $('#process-play').hidden=playing;$('#process-pause').hidden=!playing;
  $('#process-motion').setAttribute('aria-pressed',String(flowMotion&&!reduced.matches));
  $('#process-motion').textContent=flowMotion&&!reduced.matches?'Остановить потоки':'Движение потоков';
  $('#process-motion').disabled=reduced.matches||pendingPrediction||!!travel;
  $('#process-overview').setAttribute('aria-pressed',String(overview));$('#process-overview').textContent=overview?'К выбранной стадии':'Вся схема';
  $('#process-motion-status').textContent=reduced.matches?'Движение уменьшено настройкой системы':playing?'Рассказ по главам':flowMotion?'Потоки в движении':'Потоки на паузе';
  const i=guideSteps.indexOf(selected);$('#process-prev').disabled=i<=0;$('#process-next').disabled=i>=guideSteps.length-1;showLesson();
  publish();
 }
 function materialPorts(stage,direction){
  const wrap=$('#process-'+direction);wrap.replaceChildren();
  const relevant=flows.filter(f=>direction==='inputs'?f.to===stage.id:f.from===stage.id);
  const defined=Array.isArray(stage[direction])?stage[direction].map(labelOf).filter(Boolean):[];
  if(relevant.length&&defined.length&&(direction==='inputs'?['liquid_hydrocracking','gasoline_blending'].includes(stage.id):stage.id==='residue_treatment')){let li=document.createElement('li');li.className='no-flow';li.textContent=defined.at(-1);wrap.append(li)}
  if(!relevant.length){const li=document.createElement('li');li.className='no-flow';li.textContent=defined.join(' · ')||'Показано в описании стадии';wrap.append(li);return;}
  for(const f of relevant){const id=direction==='inputs'?f.from:f.to,other=byId.get(id);const li=document.createElement('li'),b=document.createElement('button');b.type='button';b.dataset.flow=f.id;b.style.setProperty('--flow-color',HEX[flowColorKey(f)]);
   const dot=document.createElement('i');dot.className='flow-dot';const text=document.createElement('span'),strong=document.createElement('span');strong.className='flow-title';strong.textContent=f.label;const target=document.createElement('span');target.className='flow-to';target.textContent=(direction==='inputs'?'Из стадии: ':'Далее: ')+(other?.title||id);text.append(strong,target);
   if(isOptional(f)){const opt=document.createElement('span');opt.className='flow-optional';opt.textContent='Дополнительная ветвь';text.append(opt);}
   b.append(dot,text);b.addEventListener('click',()=>navigate(id));li.append(b);wrap.append(li);
  }
 }
 function displayInfo(){question();
  const s=byId.get(selected);if(!s)return;
  $('#process-select').value=s.id;if(routeIndex>=0&&routes10[routeIndex].ids.includes(selected))routeStep=routes10[routeIndex].ids.indexOf(selected);setText($('#process-title'),s.title);setText($('#process-short'),s.short||s.summary||'');setText($('#process-description'),s.description||'');setText($('#process-plant'),s.plant_label||s.plant||'Производственная связь');
  const c=chapter();setText($('#process-chapter-count'),c?`${String(chapters.indexOf(c)+1).padStart(2,'0')} / ${String(chapters.length).padStart(2,'0')}`:'Доп. ветвь');
  setText($('#process-story-heading'),c?.title||'Дополнительная ветвь технологической схемы');
  branch13();store13(true);setText($('#process-live'),s.title+'. '+(s.description||''));
  const temporal=$('#process-temporal');temporal.hidden=true;
  $('#process-temporal-detail').hidden=true;
  materialPorts(s,'inputs');materialPorts(s,'outputs');
  const bindings=(s.scene_bindings||[]).filter(b=>b.group_id&&/confirmed|high|documented|photo/.test(typeof b.confidence==='string'?b.confidence:b.confidence?.code||''));
  const binding=bindings[0]||null,link=$('#process-object-link');link.hidden=!binding;
  if(binding){link.textContent='Показать на площадке';link.onclick=()=>{setActive(false);api.onObject?.(binding.group_id)}}
  $('#process-object-note').hidden=true;
  $('#process-source-links').replaceChildren();
  labels.querySelectorAll('.process-node-label').forEach(b=>{b.classList.toggle('selected',b.dataset.stage===selected);b.setAttribute('aria-pressed',String(b.dataset.stage===selected))});
 }
 function computePositions(){
  const visible=new Set();
  if(overview){for(const [id,n] of nodes){const p=LAYOUT[id]||[0,0];n.desired.set(p[0],0,p[1]);visible.add(id);}}
  else{
   visible.add(selected);nodes.get(selected)?.desired.set(0,0,0);
   const incoming=[...new Set(flows.filter(f=>f.to===selected).map(f=>f.from))],outgoing=[...new Set(flows.filter(f=>f.from===selected).map(f=>f.to))];
   if(innerWidth<=800){incoming.splice(1);outgoing.splice(1)}const both=incoming.filter(id=>outgoing.includes(id));
   function side(ids,direction){const unique=ids.filter(id=>!both.includes(id)),columns=unique.length>=7?3:unique.length>=4?2:1,rows=Math.ceil(unique.length/columns);for(let i=0;i<unique.length;i++){visible.add(unique[i]);const col=Math.floor(i/rows),row=i%rows,nInCol=Math.min(rows,unique.length-col*rows);nodes.get(unique[i]).desired.set(direction*(36+col*38),0,(row-(nInCol-1)/2)*(unique.length>=4?38:29))}}
   side(incoming,-1);side(outgoing,1);
   for(let i=0;i<both.length;i++){visible.add(both[i]);nodes.get(both[i]).desired.set((i-(both.length-1)/2)*28,0,32)}
  }
  for(const [id,n]of nodes){n.visible=visible.has(id);n.group.visible=n.visible;n.label.hidden=!n.visible;n.position.copy(n.desired);n.group.position.copy(n.position);n.group.userData.ring.material.color.set(id===selected?COLORS.feed:0x50758a);}
  for(const e of edgeObjects){e.visible=visible.has(e.flow.from)&&visible.has(e.flow.to)&&(overview||e.flow.from===selected||e.flow.to===selected);e.group.visible=e.visible;if(!e.visible)continue;
   const a=nodes.get(e.flow.from).position,b=nodes.get(e.flow.to).position;
   const direction=b.clone().sub(a).normalize(),from=a.clone().addScaledVector(direction,8.5),to=b.clone().addScaledVector(direction,-8.5);from.y=2;to.y=2;
   const lift=overview?Math.min(15,4+from.distanceTo(to)*.09):6;
   const mid=from.clone().lerp(to,.5);mid.y=lift;
   if(overview&&Math.abs(from.x-to.x)<15)mid.x+=(e.index%2?1:-1)*8;
   e.curve=new THREE.CatmullRomCurve3([from,from.clone().lerp(mid,.5).setY(lift*.8),mid,to.clone().lerp(mid,.5).setY(lift*.8),to]);
   e.line.geometry.dispose();e.line.geometry=new THREE.TubeGeometry(e.curve,30,e.optional ? .09 : .14,6,false);
   e.arrow.position.copy(e.curve.getPoint(.7));e.arrow.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),e.curve.getTangent(.7).normalize());
  }
  labels.classList.toggle('is-overview',overview);labels.classList.toggle('is-dense',visible.size>6);updateLabelMode();dirty=true;
 }
 function updateLabelMode(){const compact=overview||(stageElement.clientWidth<=600&&Array.from(nodes.values()).filter(n=>n.visible).length>2);labels.classList.toggle('compact-labels',compact);$('#process-label-hint').hidden=!compact;}
 function fitCamera(immediate=false){
  if(!selected)return;
  const box=new THREE.Box3();for(const n of nodes.values())if(n.visible){box.expandByPoint(n.position.clone().add(new THREE.Vector3(-10,0,-10)));box.expandByPoint(n.position.clone().add(new THREE.Vector3(10,18,10)));}
  const centre=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3());centre.y=2;
  const availableHeight=Math.max(.35,1-130/Math.max(stageElement.clientHeight,250));
  const half=Math.max(size.x/Math.max(camera.aspect,.3),size.z*.88,size.y*1.6)/2;
  const distance=half/Math.tan(THREE.MathUtils.degToRad(camera.fov/2))/availableHeight*1.08;
  const eye=centre.clone().add(new THREE.Vector3(.13,.96,1.1).normalize().multiplyScalar(distance));
  if(immediate||reduced.matches){camera.position.copy(eye);controls.target.copy(centre);transition=null;controls.update();}
  else transition={start:performance.now(),from:camera.position.clone(),to:eye,fromTarget:controls.target.clone(),target:centre,duration:900};
  dirty=true;
 }
 function select(id,{guided=false,arrived=false}={}){if(!byId.has(id))return false;stop13();sub13='';if(!arrived)incoming='';if(routeIndex>=0&&!routes10[routeIndex].ids.includes(id)){routeIndex=-1;$('#route10').value='-1';$('#routeDetails10').open=false;}travel=null;travelText.hidden=true;experiments.experiment=null;$('#experiment10').open=false;flight=false;$('#branch7').open=false;hydroMode='auto';fluidClose=false;selected=id;overview=false;graph=false;yaw=0;phase=0;dirty=true;guideElapsed=0;$('#process-story-state span').style.width='0%';if(!guided)playing=false;displayInfo();$('#process-panel').scrollTop=0;computePositions();fitCamera(!active);updateButtons();if(active&&soundEnabled&&!pendingPrediction)speak13(true);api.onSelection?.({stageId:selected,physicalRoute:false});return true;}
 function setActive(value){if(!value){stop13();travel=null;travelText.hidden=true;}if(value&&!stages.length)return false;if(active===!!value)return true;active=!!value;controls.enabled=active;document.body.classList.toggle('process-mode',active);document.querySelectorAll('.process-ui').forEach(e=>e.hidden=!active);$('#process-mode').setAttribute('aria-pressed',String(active));
  if(active){api.onEnter?.();$('#overview-mode').setAttribute('aria-pressed','false');$('#review-mode').setAttribute('aria-pressed','false');lastTime=null;displayInfo();computePositions();}
  else{playing=false;api.onExit?.();$('#overview-mode').setAttribute('aria-pressed','true');}
  resize();if(active)fitCamera(true);updateButtons();return true;
 }
 function play(){travel=null;travelText.hidden=true;fluidClose=false;flight=false;overview=false;graph=false;dirty=true;if(!active)setActive(true);if(!playing&&(!guideElapsed||selected===guideSteps.at(-1)||!guideSteps.includes(selected)))select(guideSteps[0],{guided:true});playing=true;flowMotion=true;lastTime=null;if(soundEnabled&&!pendingPrediction&&!voice.running)speak13(true);updateButtons()}
 function pause(){stop13(true);playing=false;flowMotion=false;lastTime=null;updateButtons();dirty=true}
 function resize(){const w=Math.max(1,stageElement.clientWidth),h=Math.max(1,stageElement.clientHeight);camera.aspect=w/h;camera.updateProjectionMatrix();updateLabelMode();if(active){computePositions();fitCamera(true);dirty=true;}}
 function positionLabels(){
  const w=stageElement.clientWidth,h=stageElement.clientHeight,compact=labels.classList.contains('compact-labels');
  const stageRect=stageElement.getBoundingClientRect(),noteRect=$('#process-note').getBoundingClientRect(),controlRect=$('#process-controls').getBoundingClientRect();
  const minTop=noteRect.bottom-stageRect.top+7,maxBottom=controlRect.top-stageRect.top-9,placed=[];
  const ordered=Array.from(nodes.values()).filter(n=>n.visible).sort((a,b)=>(a.stage.id===selected?-1:b.stage.id===selected?1:0));
  const offsets=[{x:0,y:0}];if(compact){for(let y=-70;y<=70;y+=14)for(let x=-70;x<=70;x+=14)if(x||y)offsets.push({x,y});offsets.sort((a,b)=>a.x*a.x+a.y*a.y-b.x*b.x-b.y*b.y);}
  for(const n of ordered){const p=n.position.clone().add(new THREE.Vector3(0,n.labelHeight,0)).project(camera);n.label.hidden=p.z>1||p.z<0||Math.abs(p.x)>1.2||Math.abs(p.y)>1.2;if(n.label.hidden)continue;
   const width=compact?28:n.label.offsetWidth,height=compact?28:n.label.offsetHeight,baseX=(p.x+1)*w/2,baseY=(1-p.y)*h/2-(compact?0:height/2);
   let position={x:THREE.MathUtils.clamp(baseX,width/2+8,w-width/2-8),y:THREE.MathUtils.clamp(baseY,minTop+height/2,Math.max(minTop+height/2,maxBottom-height/2))};
   if(compact){for(const o of offsets){const candidate={x:THREE.MathUtils.clamp(baseX+o.x,22,w-22),y:THREE.MathUtils.clamp(baseY+o.y,minTop+14,Math.max(minTop+14,maxBottom-14))};if(!placed.some(q=>Math.abs(candidate.x-q.x)<32&&Math.abs(candidate.y-q.y)<32)){position=candidate;break;}}placed.push(position);}
   n.label.style.left=`${position.x}px`;n.label.style.top=`${position.y+(compact?0:height/2)}px`;
  }
  const chosen=edgeObjects.find(e=>e.visible&&e.flow.from===selected&&!e.optional)||edgeObjects.find(e=>e.visible&&e.flow.to===selected);
  flowLabel.hidden=!chosen||overview||w<=600||edgeObjects.filter(e=>e.visible).length>3;if(!flowLabel.hidden){const p=chosen.curve.getPoint(.55).add(new THREE.Vector3(0,2.6,0)).project(camera);flowLabel.style.left=`${(p.x+1)*w/2}px`;flowLabel.style.top=`${(1-p.y)*h/2}px`;flowLabel.textContent=chosen.flow.label;flowLabel.style.borderColor=HEX[flowColorKey(chosen.flow)];}
 }
 function update(now){if(!active)return false;const dt=lastTime===null?0:Math.min((now-lastTime)/1000,.1);lastTime=now;elapsed+=dt;
  if(document.hidden)return false;
  if(playing&&!pendingPrediction&&!travel){if(!voice.running)guideElapsed+=dt;const c=chapter(),index=c?.stage_ids.indexOf(selected)||0;$('#process-story-state span').style.width=`${Math.min(100,(index+guideElapsed/stepSeconds())/Math.max(1,c?.stage_ids.length||1)*100)}%`;if(!voice.running&&guideElapsed>=stepSeconds()){const i=guideSteps.indexOf(selected);if(i<guideSteps.length-1)select(guideSteps[i+1],{guided:true});else{playing=false;updateButtons()}}}
  if(flowMotion&&!reduced.matches)flowTime+=dt;
  if(travel){
   if(!drawLesson)drawLesson=lesson(renderer,api.environment,api.plant)
   travel.elapsed+=dt;const v=Math.min(1,travel.elapsed/2.5)
   drawLesson('transfer',v,false,0,false,'auto',{color:travel.color});paintLabels([])
   if(v>=1){const next=travel.to;incoming=travel.label;travel=null;travelText.hidden=true;select(next,{arrived:true});flowMotion=!pendingPrediction&&!reduced.matches;updateButtons()}
   return true
  }
  if(detail()){
   if(!dirty&&(!flowMotion||reduced.matches))return false;
   if(flowMotion&&!voice.running&&!reduced.matches&&!pendingPrediction)phase=playing?Math.min(1,guideElapsed/stepSeconds()):flight?Math.min(1,phase+dt/20.292):hydroKinds.includes(kinds[selected])&&hydroMode!=='reactor'&&kinds[selected]!=='separation'?Math.min(1,phase+dt*fluidSpeed/stepSeconds()):(phase+dt*fluidSpeed/stepSeconds())%1;
   if(!playing&&phase>=1&&flowMotion&&hydroKinds.includes(kinds[selected])){flowMotion=false;updateButtons()}
   if(!dirty&&now-lastRender<32)return false;
   if(!drawLesson)drawLesson=lesson(renderer,api.environment,api.plant)
   if(flight){fluidClose=false;sync7();if(phase>=1&&flowMotion){flowMotion=false;updateButtons()}}
   const split=selected==='primary_distillation'&&!sub13&&!flight&&!experiments.experiment
   const v=experiments.experiment==='pressure'?'column':variant13()
   let u=reduced.matches&&!phase&&!flight&&!pendingPrediction&&!voice.running?.65:phase
   const aligned=voiceAligned&&!sub13&&!flight&&!experiments.experiment?narrationState(selected,phase):null
   if(aligned)u=aligned.phase;else if(split&&phase>0)u=v==='column'?phase/.568:(phase-.568)/.432
   const kind=['fraction','vacuum','condensate'].includes(v)?'column':v
   const labels=drawLesson(flight?'journey':kind,u,false,yaw,fluidClose,hydroMode,{...experiments,variant:v});paintLabels(labels)
   if(split)sync13()
   $('#seekLab').value=Math.round(1000*phase);dirty=false;lastRender=now;return true
  }
  if(transition){let t=Math.min((now-transition.start)/transition.duration,1);t=t*t*(3-2*t);camera.position.lerpVectors(transition.from,transition.to,t);controls.target.lerpVectors(transition.fromTarget,transition.target,t);dirty=true;if(t>=1)transition=null;}
  const changed=controls.update();
  if(!dirty&&!changed&&(!flowMotion||reduced.matches))return false;
  if(now-lastRender<30&&!dirty&&!changed)return false;
  for(const e of edgeObjects){if(!e.visible||!e.curve)continue;for(let i=0;i<6;i++){const t=(flowTime*.12+e.phase+i/6)%1;vec.copy(e.curve.getPoint(t));matrix.makeTranslation(vec.x,vec.y,vec.z);e.particles.setMatrixAt(i,matrix)}e.particles.instanceMatrix.needsUpdate=true;e.particles.visible=!e.optional;}
  renderer.render(scene,camera);positionLabels();lastRender=now;dirty=false;
  window.__TAIF_PROCESS_RENDER__={...snapshot(),frame:renderer.info.render.frame,renderCalls:renderer.info.render.calls,camera:camera.position.toArray(),particleSample:edgeObjects.filter(e=>e.visible).slice(0,2).map(e=>e.curve.getPoint((flowTime*.12+e.phase)%1).toArray())};return true;
 }
 const mapB=btn('На 3D-карте',()=>{pause();api.onMap?.(selected)});mapB.id='onMap13';$('#watchScene12').before(mapB);const next=$('#next12');next.setAttribute('role','button');next.tabIndex=0
 next.onclick=()=>{if(routes10[routeIndex]&&!$('#go13').hidden){$('#go13').click();return}if(!$('#path13').hidden){$('#exits13').click();$('#branches13').scrollIntoView({block:'nearest'})}}
 next.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();next.click()}}
 const selectBox=$('#process-select');for(const [i,s]of stages.entries()){const o=document.createElement('option');o.value=s.id;o.textContent=`${String(i+1).padStart(2,'0')} · ${s.title}`;selectBox.append(o)}selectBox.addEventListener('change',()=>select(selectBox.value));
 $('#process-mode').disabled=!stages.length;$('#process-mode').addEventListener('click',()=>setActive(true));$('#overview-mode').addEventListener('click',()=>{if(active)setActive(false)});$('#review-mode').addEventListener('click',()=>{if(active)setActive(false)});
 $('#process-prev').addEventListener('click',()=>{const i=guideSteps.indexOf(selected);if(i>0)select(guideSteps[i-1])});$('#process-next').addEventListener('click',()=>{const i=guideSteps.indexOf(selected);if(i<guideSteps.length-1)select(guideSteps[i+1])});
 $('#process-play').addEventListener('click',play);$('#process-pause').addEventListener('click',pause);
 $('#process-motion').addEventListener('click',()=>{stop13();if(pendingPrediction)return;if(phase>=1)phase=0;flowMotion=!flowMotion;if(!flowMotion)playing=false;lastTime=null;updateButtons();dirty=true});
 $('#process-overview').addEventListener('click',()=>{stop13();overview=!overview;playing=false;computePositions();fitCamera();updateButtons()});
 controls.addEventListener('start',()=>{transition=null;playing=false;updateButtons();dirty=true});controls.addEventListener('change',()=>dirty=true);
 renderer.domElement.addEventListener('pointerdown',e=>{if(active)down={x:e.clientX,y:e.clientY,time:performance.now()}});
 renderer.domElement.addEventListener('pointerup',e=>{if(detail()||!active||!down||Math.hypot(e.clientX-down.x,e.clientY-down.y)>6||performance.now()-down.time>500)return;const rect=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);raycaster.setFromCamera(pointer,camera);const hit=raycaster.intersectObjects(Array.from(nodes.values()).filter(n=>n.visible).map(n=>n.group),true)[0];if(hit){for(let o=hit.object;o;o=o.parent)if(o.userData.stageId){select(o.userData.stageId);break}}});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&active){playing=false;lastTime=null;updateButtons()}});
 reduced.addEventListener('change',()=>{updateButtons();dirty=true});
 if(selected){displayInfo();computePositions();fitCamera(true)}
 updateButtons();
 return {setActive,isActive:()=>active,select,play,pause,resize,update,snapshot,dispose:()=>controls.dispose(),data,stages,flows};
}

