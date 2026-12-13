import {enhancePlant} from './site-quality.js'
import {enhanceBuildings} from './building-detail.js'
import {daylightEnvironment} from './daylight.js'
import './locator.js'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {instanceSharedComponents} from './instances.js'
import {lesson} from './lesson.js'
import {callouts} from './finish.js'
import seq from './timeline.json'
const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'})
const W=2560,H=1440;r.setSize(W,H);r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=.90;r.outputColorSpace=T.SRGBColorSpace;r.shadowMap.type=T.PCFSoftShadowMap
const env=daylightEnvironment(r),draw=lesson(r,env,null)
const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');x.setTransform(W/1920,0,0,H/1080,0,0)
const site=new T.Scene(),eye=new T.PerspectiveCamera(42,16/9,.8,10000)
site.environment=env;site.environmentIntensity=.45;site.background=new T.Color('#b3c9cf')
site.fog=new T.FogExp2(0xb3c9cf,.00012)
window.plant=async (url,views)=>{
 const glb=await new GLTFLoader().loadAsync(url),model=glb.scene;site.add(model)
 model.traverse(o=>{if(o.userData?.render_default===false)o.visible=false;if(o.isMesh){o.castShadow=!/^Terrain_ground/.test(o.name);o.receiveShadow=true}})
 window.__filmPlantDetail=enhancePlant(model);window.__filmPlantDetail.buildings=enhanceBuildings(model);instanceSharedComponents(model)
 const sun=new T.DirectionalLight(0xfff0d7,2.3);sun.position.set(-340,520,260);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048)
 Object.assign(sun.shadow.camera,{left:-500,right:500,top:460,bottom:-460,near:1,far:1700});sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.42
 const fill=new T.DirectionalLight(0xc9dce9,.30);fill.position.set(1,1,1)
 site.add(sun,sun.target,fill,new T.HemisphereLight(0xd5e5ee,0x747966,.45))
 const floor=new T.Mesh(new T.PlaneGeometry(6000,6000),new T.MeshStandardMaterial({color:0x8c9782,roughness:.96}))
 floor.rotation.x=-Math.PI/2;floor.position.y=-1;floor.receiveShadow=true;site.add(floor)
 r.shadowMap.enabled=true;r.shadowMap.autoUpdate=false;r.shadowMap.needsUpdate=true
 if(views){await window.buildMap(views);window.__locatorReturnPixels=false}
}
const words=[
 ['НИЖНЕКАМСК','ТАИФ-НК','Путь нефти внутри завода'],
 ['ПОДГОТОВКА','Вода и соли','Капли воды уносят соли','Нефть нагревают перед перегонкой'],
 ['ПЕРЕГОНКА','Внутри колонны','Вверху холоднее','Пар и жидкость движутся навстречу','Лёгкие компоненты поднимаются выше'],
 ['ВАКУУМНАЯ ПЕРЕГОНКА','Тяжёлая часть','Мазут из первой колонны','Меньше давление — ниже температура кипения','Газойль и гудрон идут разными путями'],
 ['ГИДРООЧИСТКА','Куда уходит сера?','Сырьё контактирует с водородом','Жёлтым отмечен атом серы','Сера уходит с сероводородом'],
 ['ГИДРОКРЕКИНГ','Что станет с гудроном?','Гудрон, добавка и водород','Углеродная цепь разрывается','Водород соединяется с фрагментами'],
 ['РАЗДЕЛЕНИЕ','Два потока','После реакции смесь разделяют','Дальше проследим за верхним потоком'],
 ['ВТОРАЯ СТУПЕНЬ','Ещё одно превращение','Добавляют вакуумный газойль','Смесь проходит через катализатор'],
 ['РАЗДЕЛЕНИЕ','После реакции','Вверху выходят газы','Нафта и дизельная фракция','Газойль идёт на завод бензинов'],
 ['КАТАЛИТИЧЕСКИЙ КРЕКИНГ','Цикл катализатора','В реакторе образуются компоненты бензина','С поверхности удаляют кокс','Катализатор возвращается в реактор'],
 ['СМЕШЕНИЕ','Как получают бензин','Компоненты поступают отдельно','Их доли задают состав смеси'],
 ['РАЗДЕЛЕНИЕ','Лёгкие углеводороды','Из общей смеси выделяют пропан','Бутан отбирают отдельно'],
 ['ОСТАТОЧНАЯ ВЕТВЬ','Промывка','Тяжёлая часть идёт своим путём','Промывка помогает отделить добавку'],
 ['КОНЦЕНТРИРОВАНИЕ','Тяжёлый остаток','Газойль отделяют','Доля тяжёлых компонентов растёт','Концентрат используют в металлургии'],
 ['ВОДОРОД','Помощник в реакциях','Водород участвует в очистке и крекинге','Перед подачей его очищают'],
 ['ВСПОМОГАТЕЛЬНЫЕ ПРОЦЕССЫ','Азот и воздух','Азот создаёт инертную среду','Воздух нужен пневмоприводу'],
 ['ПОЛУЧЕНИЕ СЕРЫ','Путь атома серы','Сера поступает в составе сероводорода','После превращения её отделяют'],
 ['ГОТОВЫЕ ПРОДУКТЫ','Разные назначения','Моторное топливо','Сырьё для нефтехимии','Битумы и другие продукты'],
 ['ТАИФ-НК','От нефти к продуктам','Разделение   /   Превращение   /   Смешение']]
const ramp=u=>{u=Math.max(0,Math.min(1,u));return u*u*(3-2*u)}
const stageKeys=['site','crude_feed','primary_distillation','crude_feed','distillate_hydrotreating','liquid_hydrocracking','hydrocracking_separation','gas_phase_hydrocracking','product_fractionation','catalytic_cracking','gasoline_blending','gas_fractionation','residue_treatment','kogg_production','hydrogen_production','air_separation','sulfur_recovery','finished_products','site'];
const transferTargets=[2,3,5,6,7,8,9,10,13];
const txt=(s,X,Y,size,color='#edf9fa',weight=500,max=710)=>{x.fillStyle=color;x.font=weight+' '+size+'px Arial,sans-serif';x.fillText(s,X,Y,max)}
function shade(x1,x2,alpha){
 let v=x.createLinearGradient(x1,0,x2,0);v.addColorStop(0,'rgba(4,18,29,0)');v.addColorStop(1,'rgba(4,18,29,'+alpha+')');x.fillStyle=v;x.fillRect(0,0,1920,1080)
}
window.frame=(f,clean=false)=>{
 const i=seq.findIndex(s=>f>=s.a&&f<s.z),s=seq[i],k=s.k,t=(f-s.a)/(s.z-s.a),isWide=k==='site'||k==='outro'
 let pts=[]
 if(isWide){
  const u=k==='site'?t:1-t
  eye.position.set(-385+160*u,250-93*u,402-147*u);eye.lookAt(-9-31*u,8,-9-55*u)
  if(r.__taifTeachingShadowKey!=='site'){r.shadowMap.needsUpdate=true;r.__taifTeachingShadowKey='site'}
  r.render(site,eye)
 }else{
  let type=['column','vacuum','condensate','fraction'].includes(k)?'column':k
  let phase=t
  if(k==='fixedhydro')phase=t*.23
  if(k==='slurry')phase=.73*t+.27*ramp((t-.3)/.55)
  if(k==='column')phase=.12+.87*t
  pts=draw(type,phase,!clean,Math.sin(t*3.14-.95)*(k==='fcc'?.40:.29),false,'auto',{variant:k,cinematic:k==='column'&&!clean,ratio:.55})
 }
 x.drawImage(r.domElement,0,0,1920,1080)
 if(clean)return c.toDataURL('image/webp',.89).split(',')[1]
 const [tag,title,...beats]=words[i]
 if(isWide){
  shade(1240,35,.90);txt(tag,98,585,32,'#c9ac76',600);txt(title,94,715,98,'#ffffff',700,1160);txt(beats[0],99,810,43,'#dbedec',450,1330)
 }else{
  shade(960,1570,.82)
  const beatsAt={slurry:[.51,.76],column:[.28,.55],fraction:[.29,.664],hydroclean:[.33,.68],fcc:[.47,.73]}
  const beat=(beatsAt[k]||beats.slice(1).map((_,j)=>(j+1)/beats.length)).filter(v=>v<=t).length
  if(k==='fcc')pts=pts.filter((p,j)=>beat===0?j<=1:beat===1?j===2:j===3)
  if(k==='fraction')pts=pts.filter((p,j)=>beat===0?j===0:beat===1?j===1||j===2:j===3)
  if(k==='vacuum')pts=pts.filter((p,j)=>beat===0?j===2:j<2)
  if(['air','prep','products','gas','wash','hydrogen'].includes(k))pts=pts.filter((p,j)=>j<=Math.floor(t*pts.length+.4))
  callouts(x,1920,1080,pts,{movie:true})
  const X=k==='column'?1170:1115
  txt(tag,X,315,28,'#c9ac76',600,680);txt(title,X,402,57,'#ffffff',700,1820-X)
  const lines=beats[beat].split(' '),rows=['']
  x.font='500 41px Arial'
  for(const a of lines){const row=rows.at(-1),q=(row+' '+a).trim();if(x.measureText(q).width>1780-X&&row)rows.push(a);else rows[rows.length-1]=q}
  rows.forEach((v,j)=>txt(v,X,555+58*j,41,'#daebed',500,1810-X))
  beats.forEach((v,j)=>{x.fillStyle=j===beat?'#71dfc6':'#385962';x.fillRect(X+j*77,467,64,5)})
  if(k==='column'||k==='vacuum'){const g=x.createLinearGradient(0,728,0,813);g.addColorStop(0,'#83deff');g.addColorStop(1,'#ff9944');x.fillStyle=g;x.fillRect(X,722,8,105);txt('Холоднее',X+26,743,27,'#abddf5');txt('Горячее',X+26,825,27,'#ffbe82')}
  if(k==='sulfur'||k==='hydroclean'){txt('S',X,787,42,'#fbd461',700);txt('Сера',X+48,785,33)}
  x.fillStyle='rgba(8,27,40,.76)';x.beginPath();x.roundRect(60,47,181,52,9);x.fill();txt('ТАИФ-НК',72,83,27,'#d7c299',650)
  txt(String(i).padStart(2,'0')+'    /    17',1635,82,27,'#bfdbdf',500)
  x.fillStyle='#284858';x.fillRect(74,1011,1772,3);x.fillStyle='#77d8bf';x.fillRect(74,1011,1772*f/4463,3)
 }
 if(window.locatorCanvas){window.panel(stageKeys[i],f);x.drawImage(window.locatorCanvas,1050,89,780,188)}
 const fade=Math.min(1,(f-s.a+1)/7,(s.z-f)/7);if(fade<1){x.fillStyle='rgba(6,23,34,'+(.65*(1-fade))+')';x.fillRect(0,0,1920,1080)}
 return c.toDataURL('image/jpeg',.955).split(',')[1]
}
window.transit=(j,n)=>{
 const [word,color]=[['Нефть','#f7aa38'],['Мазут','#e66540'],['Гудрон','#e66540'],['Продукты превращения','#31d8bc'],['Гидрогенизат','#31d8bc'],['Смесь после гидропереработки','#31d8bc'],['Вакуумный газойль','#e66540'],['Компоненты бензина','#31d8bc'],['Промытый остаток','#e66540']][j]
 const t=n/29
 draw('transfer',.05+.87*t,true,0,false,'auto',{color})
 x.drawImage(r.domElement,0,0,1920,1080)
 const g=x.createLinearGradient(0,388,0,0);g.addColorStop(0,'rgba(4,17,28,0)');g.addColorStop(1,'rgba(4,17,28,.98)');x.fillStyle=g;x.fillRect(0,0,1920,390)
 txt(word,98,226,57,'#ffffff',600,1550)
 x.fillStyle=color;x.fillRect(98,265,124+246*ramp(t),6)
 if(j===2)txt('ТЯЖЁЛАЯ ВЕТВЬ',98,142,28,color,600)
 if(window.locatorCanvas){const target=transferTargets[j];window.panel(stageKeys[target],seq[target].a-18+n);x.drawImage(window.locatorCanvas,1050,89,780,188)}
 return c.toDataURL('image/jpeg',.965).split(',')[1]
}


window.filmStats=()=>({renderer:r.getContext().getParameter(r.getContext().RENDERER),calls:r.info.render.calls,triangles:r.info.render.triangles,geometries:r.info.memory.geometries,textures:r.info.memory.textures,width:W,height:H,plant:window.__filmPlantDetail});
