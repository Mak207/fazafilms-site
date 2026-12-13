import {units,extraKinds} from './units.js'
import {finishes,projectLabels,daylightBackground,addVesselHardware,addPipeHardware,addServiceSkid,teachingShadowLight,renderTeachingScene} from './finish.js'
import {createIndustrialSet} from './industrial.js'
import {hydro} from './hydro.js'
import {fluids} from './fluid.js'
import * as T from 'three'
const pi=Math.PI, clamp=x=>Math.max(0,Math.min(1,x)), smooth=x=>clamp(x)**2*(3-2*clamp(x))
export function lesson(renderer,env,plant){
 const drawHydro=hydro(renderer,env),drawUnits=units(renderer,env)
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(32,1,.1,80),unit=new T.Group()
 scene.add(unit);scene.environment=env;scene.environmentIntensity=.45
 const focusLight=new T.PointLight(0xfff5e5,.8,12,2);unit.add(focusLight)
 const c=document.createElement('canvas');c.width=512;c.height=512
 const ctx=c.getContext('2d'),gr=ctx.createRadialGradient(195,215,5,220,220,370)
 gr.addColorStop(0,'#526367');gr.addColorStop(.63,'#30434a');gr.addColorStop(1,'#1c3038')
 ctx.fillStyle=gr;ctx.fillRect(0,0,512,512)
 const bg=new T.CanvasTexture(c);bg.colorSpace=T.SRGBColorSpace;const daylight=daylightBackground();scene.background=daylight
 const light=(color,n,x,y,z)=>{let l=new T.DirectionalLight(color,n);l.position.set(x,y,z);if(color===0xfff4df)teachingShadowLight(l,scene);scene.add(l)}
 light(0xfff4df,2.3,-5,9,6);light(0xdce9ee,.4,5,4,-5);scene.add(new T.HemisphereLight(0xe4eff2,0x646b63,.45))
 const mat=(color,m=.5,r=.38,e=0)=>new T.MeshStandardMaterial({color,metalness:m,roughness:r,emissive:color,emissiveIntensity:e,side:T.DoubleSide})
 const nickel=finishes().metal,steel=mat(0x778287,.68,.51),brass=mat(0xb7a276,.35,.55),black=mat(0x28383d,.45,.58),aqua=mat(0x32b99f,.12,.3,.08)
 const V=(...a)=>new T.Vector3(...a),mesh=(geo,m,x=0,y=0,z=0,p=unit)=>{let o=new T.Mesh(geo,m);o.receiveShadow=true;o.position.set(x,y,z);p.add(o);return o}
 function cyl(r,h,m,x,y,z,p=unit){return mesh(new T.CylinderGeometry(r,r,h,48),m,x,y,z,p)}
 function ring(r,t,m,y,p=unit){let a=mesh(new T.TorusGeometry(r,t,8,64),m,0,y,0,p);a.rotation.x=pi/2;return a}
 function tube(pts,r,m,p=unit){let curve=new T.CatmullRomCurve3(pts.map(a=>V(...a)));let o=mesh(new T.TubeGeometry(curve,36,r,10,false),m,0,0,0,p);o.curve=curve;return o}
 const sphere=new T.SphereGeometry(1,20,12)
 const orb=(r,m,x,y,z,p)=>{let o=mesh(sphere,m,x,y,z,p);o.scale.setScalar(r);return o}
 const column=new T.Group();unit.add(column)
 const shell=(start,len,m)=>mesh(new T.CylinderGeometry(1.24,1.24,6.6,80,1,true,start,len),m,0,0,0,column)
 shell(1.28,2*pi-2.56,steel)
 const face=shell(-1.28,2.56,nickel)
 for(let side of [-1,1]){
  orb(1.24,nickel,0,side*3.3,0,column).scale.y=.51
  cyl(1.32,.15,steel,0,side*3.25,0,column)
  ring(1.31,.033,brass,side*3.27,column)
  for(let j=0;j<20;j++)cyl(.039,.21,nickel,1.28*Math.sin(j*pi/10),side*3.25,1.28*Math.cos(j*pi/10),column)
  cyl(.032,6.51,brass,side*1.18,0,.36,column)
 }
 cyl(.38,.4,steel,0,3.86,0,column);ring(.42,.055,nickel,4,column)
 cyl(1.08,.54,steel,0,-3.87,0,column);cyl(1.34,.12,nickel,0,-4.12,0,column)
 addVesselHardware(column,{radius:1.24,height:6.6,baseY:-4.18,groundY:-4.47})
 const palette=[0xff713b,0xffac37,0x57ddbd,0x90d6ff].map(x=>mat(x,.18,.32,.12)),pulse=mat(0xffe6b0,0,.25,.58)
 const trays=[],pipes=[]
 for(let i=0;i<8;i++){
  const y=-2.72+i*.77,m=palette[i>>1]
  cyl(1.16,.06,nickel,0,y,0,column)
  ring(1.17,.028,m,y+.04,column)
  const liquid=cyl(1.145,.13,m,0,y+.078,0,column);trays.push(liquid)
  if(i)cyl(.078,.79,nickel,(i%2?1:-1)*.92,y-.38,.28,column)
 }
 for(let i=-1;i<4;i++){
  let y=i<0?-1.5:-2.57+i*1.54,s=i<0?-1:1
  const path=tube([[s*1.16,y,0],[s*1.94,y,0],[s*2.15,y+.16,0],[s*2.37,y+.32,0],[s*3.38,y+.32,0]],.088,i<0?brass:palette[i],column)
  for(let x of [1.32,1.43,2.87])cyl(.16,.075,nickel,x*s,y+(x>2?.32:0),0,column).rotation.z=pi/2
  pipes.push([path,orb(.117,pulse,0,0,0,column)])
 }
 addPipeHardware(column,[{position:[-2.67,-1.18,0],radius:.088},...[-2.25,-.71,.83,2.37].map(y=>({position:[2.87,y,0],radius:.088}))],{handwheel:true,gauge:true})
 const drops=new T.InstancedMesh(new T.SphereGeometry(1,8,6),pulse,176),dummy=new T.Object3D();column.add(drops)
 const lab=new T.Group();unit.add(lab)
 const mol=[],bonds=[],atoms=[mat(0x2db8b1,.38,.28),mat(0xf8de99,.18),mat(0x87ceff,.25,.25,.12)]
 for(let i=0;i<10;i++){
  let g=new T.Group();lab.add(g);mol.push(g)
  orb(.37,atoms[0],0,0,0,g)
  for(const a of [-1,1]){
   let v=[0,(i%2?1:-1)*.57,a*.44];tube([[0,0,0],v],.046,nickel,g);orb(.18,atoms[2],...v,g)
  }
  if(i)bonds.push(cyl(.092,1,nickel,0,0,0,lab))
 }
 const sulfur=orb(.4,mat(0xffb52c,.25,.31,.25),0,0,0,lab)
 const tank=new T.Group();unit.add(tank)
 const glass=mat(0x8bc4e2,.2,.23);glass.transparent=true;glass.opacity=.15;glass.depthWrite=false
 cyl(2.14,4.2,glass,0,0,0,tank);cyl(2.22,.25,steel,0,-2.16,0,tank)
 for(let h of [-2,-1.85,1.93,2.08])ring(2.15,.048,nickel,h,tank)
 addServiceSkid(tank,{width:4.1,depth:3.5,topY:-2.3,groundY:-4.47})
 addPipeHardware(tank,[{position:[-2.5,3,0],radius:.18},{position:[2.5,3,0],radius:.18}],{handwheel:true,gauge:true})
 const pool=cyl(2.06,1,aqua,0,-1.5,0,tank),jets=[]
 for(let s of [-1,1]){
 let path=tube([[s*2.92,3,0],[s*1.56,3,0],[s*1.26,2.82,0],[s*1.26,2.3,0]],.18,nickel,tank)
 jets.push(cyl(.125,1,s<0?palette[1]:palette[2],s*1.26,2,0,tank))
 }
 const beads=new T.InstancedMesh(sphere,mat(0xffffff,.16,.29,.12),150);tank.add(beads)

 const dropMat=mat(0x24c4ab,.24,.14,.08)
 const drop=orb(.155,dropMat,0,.68,.77,column)
 const siteCam=new T.PerspectiveCamera(42,1,.5,10000)
 const veilScene=new T.Scene(), flat=new T.OrthographicCamera(-1,1,1,-1,0,2)
 const veil=new T.MeshBasicMaterial({map:bg,transparent:true,depthTest:false,depthWrite:false})
 mesh(new T.PlaneGeometry(2,2),veil,0,0,-1,veilScene)
 const groupS=new T.Group();unit.add(groupS)
 const yellow=mat(0xffaf12,.18,.26,.12)
 orb(.57,yellow,0,0,0,groupS)
 for(const s of [-1,1]){
  const pos=[s*.79,-.67,.04]
  tube([[0,0,0],pos],.085,nickel,groupS)
  orb(.3,atoms[2],...pos,groupS)
 }
 const moveFluid=fluids({column,tank,trays,pool,jets,beads,drop})
 const collar=mat(0x8cadbd,.74,.34)
 for(let i=0;i<8;i++){
  const y=-2.72+i*.77
  for(let j=0;j<12;j++){
   const h=j*pi/6
   cyl(.074,.21,collar,.74*Math.cos(h),y+.115,.74*Math.sin(h),column)
  }
 }
 const heat=new T.Group();column.add(heat);heat.position.set(-2.8,.15,.4)
 cyl(.13,2.9,steel,0,0,0,heat);const heatLevel=cyl(.1,2.6,palette[0],0,0,.1,heat)
 orb(.21,palette[0],0,-1.5,0,heat)
 // The same constructed environment and apparatus serve film and interaction.
 const industrial=createIndustrialSet({groundY:-4.47,variant:'column',seed:15,quality:'film'})
 const district=industrial.group;scene.add(district)
 const atmosphere=new T.FogExp2(0xa1b0b3,.007)
 const motion=new T.InstancedMesh(new T.SphereGeometry(1,10,7),new T.MeshStandardMaterial({color:0xb1ddf0,emissive:0x84b9fb,emissiveIntensity:.75,roughness:.27}),90)
 const returnMotion=new T.InstancedMesh(new T.SphereGeometry(1,9,6),new T.MeshStandardMaterial({color:0xffbd71,emissive:0xf78e40,emissiveIntensity:.56,roughness:.27}),48)
 column.add(motion,returnMotion)
 const inletFluid=mat(0xe5a553,.18,.26,.38),inlet=tube([[-3.4,-1.18,0],[-2.38,-1.18,0],[-1.95,-1.5,0],[-1.14,-1.5,0],[0,-1.5,0]],.045,inletFluid,column)
 const stagePoints=[['Вход сырья',[-2.62,-1.17,0],'#f0aa63'],['Пар вверх',[.43,1.5,.58],'#a9dbff'],['Жидкость вниз',[-1.04,-.61,.39],'#efbb7f'],['Средние фракции',[3.06,.83,0],'#64e0c3'],['Тяжёлый остаток',[3.04,-2.25,0],'#ffaf70']]
 const leads=[-2.25,-.71,.83,2.37]
 const names={fraction:['Газойль','Дизельная фракция','Нафта','Газовые компоненты'],vacuum:['Гудрон','Тяжёлый газойль','Лёгкий газойль','Лёгкие компоненты'],condensate:['Тяжёлая фракция','Средняя фракция','Лёгкая фракция','Газ'],column:['Мазут','Дизельная фракция','Керосиновая фракция','Лёгкие фракции']}
 const keychain=new T.Group();column.add(keychain)
 const chips=[]
 for(let i=0;i<3;i++){let body=new T.Group();keychain.add(body);for(let j=0;j<3-i;j++)orb(.084,palette[i+1],(j-1)*.142,j%2*.076,0,body);chips.push(body)}
 function outlets(variant,t){
  const n=names[variant]||names.column, colors=['#ffa66a','#ffce7e','#81e9cf','#9bd9ff']
  const rows=leads.map((y,i)=>[n[i],[3.17,y,.01],colors[i],'right'])
  if(variant==='vacuum')return [rows[0],['Вакуумный газойль',[3.17,.83,.01],colors[2]],['Мазут',[-3.23,-1.18,0],colors[0]]]
  return rows.reverse()
 }
 function cinema(u){
  const approach=smooth(u/.27),open=smooth((u-.24)/.16),macro=smooth((u-.39)/.14),returnWide=smooth((u-.60)/.17),leave=smooth((u-.89)/.11)
  const close=macro*(1-returnWide)
  const start=V(16,12,23),cut=V(2.6,.65,21),detail=V(.9,2,9.3),end=V(6,2.25,17.4)
  cam.position.copy(start.lerp(cut,approach).lerp(detail,close).lerp(end,leave))
  const target=V(1.2,-.55,-4).lerp(V(2.5,-.05,0),approach).lerp(V(2.75,.41,.38),close).lerp(V(4.2,-.7,0),leave)
  cam.lookAt(target)
  cam.aspect=renderer.domElement.width/renderer.domElement.height;cam.updateProjectionMatrix()
  unit.position.set(0,0,0);column.rotation.y=.20*(1-approach)-.14
  column.scale.setScalar(1);column.position.y=0
  face.visible=open<.999
  face.scale.setScalar(1);face.rotation.y=-1.38*open;face.position.set(-2.2*open,0,-.8*open)
  district.visible=true;district.position.set(0,0,0);scene.background=daylight;scene.fog=atmosphere;scene.userData.shadowKey="column-cinema"
  focusLight.position.set(-1.6,1.6-close*.8,3.2);focusLight.intensity=.8+.55*close
  const flow=smooth((u-.28)/.12)
  motion.visible=returnMotion.visible=flow>.01;inlet.visible=open>.01
  const time=u*15.708
  for(let i=0;i<90;i++){const f=(i*.618033+time*.29)%1,r=.60+.18*Math.sin(i*1.7),az=i*2.39+time*.32
   dummy.position.set(r*Math.cos(az),-2.57+f*5.45,.64*Math.sin(az));dummy.scale.set(.026*flow,.065*flow,.026*flow);dummy.updateMatrix();motion.setMatrixAt(i,dummy.matrix)}
  motion.instanceMatrix.needsUpdate=true
  for(let i=0;i<48;i++){const f=(i*.618033+time*.36)%1
   dummy.position.set(-.84-.20*Math.sin(i*2.3),2.75-f*5.55,.42+.14*Math.cos(i*1.3));dummy.scale.set(.034*flow,.069*flow,.036*flow);dummy.updateMatrix();returnMotion.setMatrixAt(i,dummy.matrix)}
  returnMotion.instanceMatrix.needsUpdate=true
  pipes.forEach(([line,b],i)=>{const dir=i===0?-1:1, f=(time*.85+i*.27)%1;b.position.copy(line.curve.getPointAt(dir===1?f:1-f));b.scale.setScalar(.09+.032*Math.sin(pi*f));b.visible=i===0?u>.12:u>.66+i*.027;b.material=i===0?inletFluid:palette[i-1]})
  renderTeachingScene(renderer,scene,cam)
  const items=u<.37?(u>.23?[stagePoints[0]]:[]):u<.72?stagePoints.slice(1,3):[outlets('column',u)[0],outlets('column',u)[2],outlets('column',u)[3]]
  return projectLabels(cam,column,items)
 }
 function draw(kind,t,movie=false,yaw=0,close=false,mode='auto',options={}){
  if(extraKinds.includes(kind))return drawUnits(kind,t,movie,yaw,options)
  if(['slurry','hydroclean','separation','fixedhydro'].includes(kind))return drawHydro(kind,t,movie,yaw,mode,options)
  district.visible=false;scene.fog=null;motion.visible=returnMotion.visible=inlet.visible=false;focusLight.intensity=.8
  face.rotation.y=0;face.scale.setScalar(1);face.position.z=0
  const journey=kind==='journey',u=t,wide=journey&&u<.706
  if(journey){kind=wide?'column':'clean';t=wide?clamp((u-.14)/.56):clamp((u-.706)/.294)}
  drop.visible=wide&&u>.43
  drop.position.set(.13,.62+.19*smooth((u-.43)/.16),.77)
  drop.scale.setScalar(.155*smooth((u-.43)/.07))
  groupS.visible=kind==='clean'

  const a=renderer.domElement.width/renderer.domElement.height
  const chem=['crack','clean'].includes(kind),mix=['mix','solid'].includes(kind)
  district.visible=!chem&&!close;scene.background=chem||close?bg:daylight;scene.fog=district.visible?atmosphere:null
  column.visible=!chem&&!mix;lab.visible=chem;tank.visible=mix
  const p=smooth((t-.05)*1.6),partial=1-smooth(t*4)
  face.visible=partial>.001;face.scale.x=partial;face.position.x=1.2*(1-partial)
  column.rotation.y=.48*partial-.12+.08*t+yaw
  for(let i=0;i<8;i++){let o=trays[i];o.scale.y=.1+.9*smooth(5*t-i*.29)}
  for(let i=0;i<176;i++){
   let f=(i*.618+t*2.7)%1,y=f*5.96-2.86,fall=i%5===0
   dummy.position.set(fall?1.044:.82*Math.cos(i*5.3+f*3),fall?-y:y,.82*Math.sin(i*1.8)*.62)
   let r=(.018+.016*(i%4)/3)*smooth((t-.13)*5)*smooth((t*1.65-f)*9)
   dummy.scale.set(r,r*(fall?2:1.35),r);dummy.updateMatrix();drops.setMatrixAt(i,dummy.matrix)
  }drops.instanceMatrix.needsUpdate=true
  pipes.forEach(([line,b],i)=>{let f=i===0?1-(t*4%1):(t*4%1);b.visible=i===0||t>.25+i*.08;b.position.copy(line.curve.getPointAt(f))})
  const split=kind==='crack'?p:0
  lab.rotation.set(t*.8-.45,yaw,.12-.23*t)
  mol.forEach((g,i)=>{g.position.set((i-4.5)*.84+(i<5?-1:1)*split*.54,(i%2?-.22:.22)+(i<5?1:-1)*split*.89,Math.cos(i)*.14)})
  sulfur.visible=false
  groupS.rotation.set(.15,t*1.35-.7,-.22+.42*t)
  groupS.position.set(-.42+1.84*p,.95+1.48*p,.1)
  groupS.scale.setScalar(.69+.32*p)
  ;sulfur.position.set(-.42+2.35*p,1.07+1.66*p,.12)
  bonds.forEach((b,i)=>{let x=mol[i].position,y=mol[i+1].position,d=y.clone().sub(x);b.position.lerpVectors(x,y,.5);b.scale.y=d.length();b.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());b.visible=i!==4||split<.08})
  tank.rotation.set(.21,yaw+.4*t,0)
  const solid=kind==='solid',height=solid?3.2-2.64*p:.68+2.65*p
  pool.scale.y=height;pool.position.y=-2+height/2;pool.material=solid?steel:aqua
  jets.forEach(o=>{o.visible=!solid&&p<1;o.scale.y=4.36-height;o.position.y=2.32-o.scale.y/2})
  for(let i=0;i<150;i++){let f=i*.618,r=1.84*Math.sqrt((f*1.36)%1),h=(i*.723)%1,angle=f+t*5*(1-h*.4)
    dummy.position.set(r*Math.cos(angle),-1.89+(solid?h*(3.52-2.75*p):h*height),r*Math.sin(angle));if(mix){const c=(i*.618%1)<(options.ratio??.5)?palette[1].color:palette[2].color;beads.setColorAt(i,c);beads.instanceColor.needsUpdate=true}
    dummy.scale.setScalar(solid?.117:.048*(1-.28*p));dummy.updateMatrix();beads.setMatrixAt(i,dummy.matrix)
  }beads.instanceMatrix.needsUpdate=true
  drops.visible=false
  moveFluid({t,kind,height,p,mix,wide,journey,ratio:options.experiment==='blend'?options.ratio:.5})
  heat.visible=kind==='column'&&options.experiment==='pressure'
  heatLevel.scale.y=options.pressure==='low'?.62:1;heatLevel.position.y=-1.3+1.3*heatLevel.scale.y
  const variant=options.variant||'column'
  const idx=variant==='fraction'?(t<.29?3:t<.48?2:t<.72?1:0):variant==='vacuum'?(t<.68?2:0):Math.max(0,3-Math.floor(t*4))
  pipes.forEach(([line,b],i)=>{if(!i)return;line.material.emissiveIntensity=i===idx+1?.92:.22})
  keychain.visible=kind==='column'&&!options.experiment
  chips.forEach((g,i)=>{const f=clamp((t-.18-i*.035)/.76),h=leads[i+1];g.position.set(-.45+.32*i+3.1*smooth((f-.72)/.28),-1.48+(h+1.48)*smooth(f/.72),.87-.83*smooth((f-.69)/.17));g.scale.setScalar(smooth((t-.2)/.14));g.rotation.z=.12*Math.sin(f*9+i)})
  column.scale.set(variant==='vacuum'?1.16:variant==='fraction'?.9:1,variant==='vacuum'?.88:1,1)
  if(options.cinematic)return cinema(t)
  pipes.forEach(([,b])=>{b.material=pulse;b.scale.setScalar(.117)})
  if(kind==='mix'&&(options.experiment==='blend'||movie)){
   const ratio=options.ratio??.5,poolColor=new T.Color(0xffac37).lerp(new T.Color(0x57ddbd),1-ratio)
   pool.material.color.copy(poolColor)
   jets[0].visible=ratio>0;jets[1].visible=ratio<1
   jets[0].scale.x=jets[0].scale.z=Math.sqrt(Math.max(.02,ratio*2));jets[1].scale.x=jets[1].scale.z=Math.sqrt(Math.max(.02,(1-ratio)*2))
  }else{jets.forEach(j=>{j.scale.x=j.scale.z=1});aqua.color.setHex(0x32d4ba)}
  let span=chem?Math.max(6,11/a):mix?Math.max(8,7.3/a):Math.max(9.9,7.8/a)
  if(movie)span=chem?11.8:mix?9.75:11.4
  else span=Math.max(span,renderer.domElement.clientWidth<801?13.5:11.2)
  cam.aspect=a;cam.position.set(0,.5,(span+partial*1.2)/(2*Math.tan(16*pi/180)));cam.lookAt(0,0,0);cam.updateProjectionMatrix()
  unit.position.x=movie?-span*a*.17:0;unit.position.y=movie?-.2:0
  district.position.set(unit.position.x,unit.position.y,0)
  scene.userData.shadowKey=kind+"|"+unit.position.x+"|"+unit.position.y

  if(close&&!movie&&!journey){
   if(mix){cam.position.set(0,4.4,8.8);cam.lookAt(0,.35,0)}
   else{cam.position.set(.13,1.35,7.1);cam.lookAt(.13,.6,0)}
  }
  if(journey&&wide&&!(typeof plant==='function'?plant():plant)){
   const result=cinema(clamp(u/.706));return result;
  }
  if(journey){
   const zoom=smooth((u-.54)/.166),pull=smooth((u-.706)/.111)
   if(wide){
    column.rotation.y+=.57*(1-smooth(u/.32))
    const entry=smooth((u-.065)/.16)
    column.scale.setScalar(.001+.999*entry)
    column.position.y=-1.35*(1-entry)
    drop.updateWorldMatrix(true,false)
    const point=drop.getWorldPosition(V())
    const dist=cam.position.z*Math.pow(.015,zoom)
    const ex=point.x*zoom-unit.position.x*(Math.pow(.015,zoom)-(1-zoom)),ey=point.y*(movie?zoom:1-Math.pow(.015,zoom));cam.position.set(ex,.5*(1-zoom)+ey,point.z*zoom+dist)
    cam.lookAt(ex,ey,point.z*zoom)
   }else{
    const focus=unit.position.clone().add(mol[4].position.clone().applyEuler(lab.rotation))
    cam.position.set(focus.x*(1-pull),focus.y*(1-pull)+.5*pull,focus.z*(1-pull)+.53*Math.pow(cam.position.z/.53,pull))
    cam.lookAt(focus.x*(1-pull),focus.y*(1-pull),0)
   }
   const site=typeof plant==='function'?plant():plant;
   if(u<.23&&site){
    const q=smooth(u/.23)
    siteCam.aspect=a;siteCam.position.set(-460+310*q,440-328*q,620-380*q).multiplyScalar(Math.max(1,1/a))
    siteCam.lookAt(-50*q,12,60*q);siteCam.updateProjectionMatrix()
    renderer.render(site,siteCam)
    renderer.autoClear=false;renderer.clearDepth();veil.opacity=smooth((u-.055)/.175)
    renderer.render(veilScene,flat);scene.background=null;renderTeachingScene(renderer,scene,cam)
    scene.background=bg;renderer.autoClear=true;return
   }
  }else{column.position.y=(1-column.scale.y)*-4.47}
  if(movie&&mix){const drift=Math.sin(t*pi);cam.position.set(unit.position.x*.115*drift,1.2+drift*4,cam.position.z*(1-.09*drift));cam.lookAt(unit.position.x*.115*drift,.36*drift,0)}
  if(movie&&kind==='column'){const scroll=.62*Math.sin(2*pi*t);cam.position.y=1.1+scroll;cam.lookAt(0,scroll,0)}
  focusLight.position.set(mix?0:.1,mix?.7:2.5-t*5,3);focusLight.visible=!journey
  renderTeachingScene(renderer,scene,cam)
  if(journey)return []
  if(kind==='column')return projectLabels(cam,column,options.experiment==='pressure'?[['Уровень нагрева',[-2.8,.9,.4],'#ffaf70'],[options.pressure==='low'?'Пониженное давление':'Обычное давление',[0,2.6,0]],['Та же фракция',[3.3,.83,0]]]:options.variant==='column'&&t<.42?stagePoints.slice(0,3):outlets(options.variant,t))
  if(kind==='mix')return projectLabels(cam,tank,[['Компонент А',[-1.3,2.7,0],'#ffc376'],['Компонент Б',[1.3,2.7,0]],['Общая смесь',[0,-.8,1.2]]])
  if(kind==='solid')return projectLabels(cam,tank,[['Отделяемый газойль',[0,1.8,0]],['Концентрированный остаток',[0,-1,1],'#d9b786']])
  return []
 }
 return draw
}

