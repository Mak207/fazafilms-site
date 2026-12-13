import {finishes,projectLabels,daylightBackground,addVesselHardware,addPipeHardware,addServiceSkid,teachingShadowLight,renderTeachingScene} from './finish.js'
import {createIndustrialSet} from './industrial.js'
import * as T from 'three'
const pi=Math.PI,clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>{x=clamp(x);return x*x*(3-2*x)}
export function hydro(renderer,env){
 const scene=new T.Scene(),unit=new T.Group(),cam=new T.PerspectiveCamera(32,1,.1,100)
 scene.add(unit);scene.environment=env;scene.environmentIntensity=.45
 const c=document.createElement('canvas');c.width=c.height=256
 const x=c.getContext('2d'),g=x.createRadialGradient(90,120,0,120,130,220)
 g.addColorStop(0,'#526368');g.addColorStop(1,'#233940');x.fillStyle=g;x.fillRect(0,0,256,256);const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;scene.background=tex
 const background=new T.Color(),physicalSky=new T.Color(0xaebfc6),molecularSky=new T.Color(0x30474f)
 const industrial=createIndustrialSet({groundY:-4.47,variant:'hydro',seed:25,quality:'film'});scene.add(industrial.group)
 const atmosphere=new T.FogExp2(0xa1b0b3,.007);scene.fog=atmosphere
 for(const [color,power,pos] of [[0xfff4df,2.3,[-5,9,6]],[0xdce9ee,.4,[5,4,-5]]]){
  const l=new T.DirectionalLight(color,power);l.position.set(...pos);if(color===0xfff4df)teachingShadowLight(l,scene);scene.add(l)
 }scene.add(new T.HemisphereLight(0xe4eff2,0x646b63,.45))
 const material=(color,metalness=.5,roughness=.3)=>new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide})
 const nickel=finishes().metal,dark=material(0x59666b,.65,.53),gold=material(0xb8a375,.3,.53)
 const colors={c:material(0x1bb49f,.24,.25),h:material(0xa6e4ff,.15,.23),s:material(0xf5c437,.14,.24),feed:material(0x9a6240,.16,.37),product:material(0x51c4b8,.22,.21)}
 const focusLight=new T.PointLight(0xfff6e8,.8,12,2);unit.add(focusLight)
 const V=(...a)=>new T.Vector3(...a),sphere=new T.SphereGeometry(1,32,20)
 function mesh(geo,mat,parent=unit,pos=[0,0,0]){let o=new T.Mesh(geo,mat);o.receiveShadow=true;o.position.set(...pos);parent.add(o);return o}
 function cyl(r,h,mat,parent,pos=[0,0,0]){return mesh(new T.CylinderGeometry(r,r,h,48),mat,parent,pos)}
 function orb(r,mat,parent,pos){let o=mesh(sphere,mat,parent,pos);o.scale.setScalar(r);return o}
 function ring(r,t,mat,parent,y=0){let a=mesh(new T.TorusGeometry(r,t,10,64),mat,parent,[0,y,0]);a.rotation.x=pi/2;return a}
 function tube(points,r,mat,parent){const line=new T.CatmullRomCurve3(points.map(p=>V(...p)));let o=mesh(new T.TubeGeometry(line,32,r,10,false),mat,parent);o.curve=line;return o}
 function bond(parent,mat=nickel){return cyl(.052,1,mat,parent)}
 function stretch(o,a,b){const diff=b.clone().sub(a);o.position.lerpVectors(a,b,.5);o.scale.y=diff.length();o.quaternion.setFromUnitVectors(V(0,1,0),diff.normalize())}
 const vessel=new T.Group();unit.add(vessel)
 for(const s of [-1,1]){
  const y=s*2.52;ring(1.4,.028,dark,vessel,y)
  const nozzle=cyl(.18,.32,nickel,vessel,[1.52,y,0]);nozzle.rotation.z=pi/2
  for(const x of [1.64,1.72])cyl(.24,.065,gold,vessel,[x,y,0]).rotation.z=pi/2
 }
 const cut=new T.Group();vessel.add(cut)
 const wall=mesh(new T.CylinderGeometry(1.38,1.38,5.9,64,1,true,1.22,2*pi-2.44),nickel,cut)
 mesh(new T.CylinderGeometry(1.2,1.2,5.9,64,1,true,1.22,2*pi-2.44),dark,cut)
 for(const z of [-1,1]){const edge=mesh(new T.BoxGeometry(.15,5.9,.13),gold,cut,[z*1.29,0,.49]);}
 const door=mesh(new T.CylinderGeometry(1.38,1.38,5.9,64,1,true,-1.22,2.44),nickel,vessel)
 for(const side of [-1,1]){
  const cap=orb(1.38,nickel,vessel,[0,side*2.95,0]);cap.scale.y=.64
  cyl(1.47,.2,nickel,vessel,[0,side*2.83,0]);ring(1.48,.06,gold,vessel,side*2.84)
  for(let i=0;i<24;i++)cyl(.045,.3,dark,vessel,[1.44*Math.cos(i*pi/12),side*2.85,1.44*Math.sin(i*pi/12)])
 }
 cyl(1.15,.85,dark,vessel,[0,-3.82,0]);cyl(1.56,.18,nickel,vessel,[0,-4.28,0])
 addVesselHardware(vessel,{radius:1.38,height:5.9,baseY:-4.37,groundY:-4.47})
 const feed=tube([[-3.4,-1.5,0],[-2,-1.5,0],[-1.65,-1.85,0],[-1.2,-1.85,0]],.12,colors.feed,vessel)
 const hydrogen=tube([[-3.4,-2.62,.45],[-2.15,-2.62,.45],[-1.7,-2.3,.45],[-1.1,-2.3,.45]],.095,colors.h,vessel)
 const product=tube([[.1,3.35,0],[.1,3.9,0],[1.2,4.14,0],[2.5,4.14,0],[2.5,2.9,0]],.12,colors.product,vessel)
 addPipeHardware(feed,[{position:[-2.7,-1.5,0],radius:.12}],{handwheel:true,gauge:true})
 addPipeHardware(hydrogen,[{position:[-2.7,-2.62,.45],radius:.095}],{handwheel:false,gauge:false})
 addPipeHardware(product,[{position:[1.64,4.14,0],radius:.12}],{handwheel:false,gauge:false})
 const fixed=new T.Group();cut.add(fixed)
 for(let y of [-1.5,.1,1.7]){
  cyl(1.16,.065,nickel,fixed,[0,y,0]);ring(1.16,.025,gold,fixed,y)
 }
 const pelletGeo=new T.CylinderGeometry(.065,.065,.17,7),pelletMat=material(0xaa8e68,.12,.8)
 const pellets=new T.InstancedMesh(pelletGeo,pelletMat,450);fixed.add(pellets)
 const d=new T.Object3D()
 for(let i=0;i<450;i++){let level=Math.floor(i/150),a=i*2.399,r=1.04*Math.sqrt((i*.618)%1)
 d.position.set(r*Math.cos(a),-1.42+level*1.6+((i*.754)%1)*.75,r*Math.sin(a));d.rotation.set(i,0,i*.7);d.updateMatrix();pellets.setMatrixAt(i,d.matrix)}
 const slurry=new T.Group();cut.add(slurry)
 const liquidMat=new T.MeshPhysicalMaterial({color:0x735640,metalness:.1,roughness:.27,transparent:true,opacity:.22,depthWrite:false,side:T.DoubleSide})
 cyl(1.17,4.1,liquidMat,slurry,[0,-.55,0])
 const additive=new T.InstancedMesh(new T.IcosahedronGeometry(.043,0),material(0x3c3934,.06,.85),180);slurry.add(additive)
 const bubbles=new T.InstancedMesh(new T.SphereGeometry(.055,8,6),colors.h,130);cut.add(bubbles)
 const dots=[feed,hydrogen,product].map((p,i)=>[p.curve,orb(.13,[colors.feed,colors.h,colors.product][i],vessel,[0,0,0])])
 // Molecular illustration of C8H18 + H2 -> 2 C4H10.
 const chem=new T.Group();unit.add(chem)
 const carbons=[],hydrogens=[],bonds=[]
 for(let i=0;i<8;i++){
  const group=new T.Group();chem.add(group);carbons.push(group)
  orb(.3,colors.c,group,[0,0,0])
  for(const z of [-1,1]){const p=V(0,i%2?-.49:.49,z*.36);orb(.135,colors.h,group,p.toArray());stretch(bond(group),V(),p)}
  if(i===0||i===7){const p=V(i===0?-.51:.51,0,0);orb(.135,colors.h,group,p.toArray());stretch(bond(group),V(),p)}
  if(i)bonds.push(bond(chem))
 }
 const incoming=[orb(.16,colors.h,chem,[-.28,1.3,1]),orb(.16,colors.h,chem,[.28,1.3,1])],hb=bond(chem,colors.h),newBonds=[bond(chem,colors.h),bond(chem,colors.h)]
 // Ethanethiol hydrogenolysis, C2H6S + H2 -> C2H6 + H2S.
 const clean=new T.Group();unit.add(clean)
 const c0=V(-1.5,-.05,0),c1=V(-.61,.3,0)
 orb(.34,colors.c,clean,c0.toArray());orb(.34,colors.c,clean,c1.toArray());stretch(bond(clean),c0,c1)
 for(const [p,dirs] of [[c0,[[-.56,.08,0],[0,-.5,-.36],[0,-.5,.36]]],[c1,[[0,.51,-.36],[0,.51,.36]]]]){
  for(const a of dirs){const end=p.clone().add(V(...a));orb(.15,colors.h,clean,end.toArray());stretch(bond(clean),p,end)}
 }
 const sulphur=orb(.4,colors.s,clean,[.38,0,0]),sh=orb(.16,colors.h,clean,[.9,-.35,0]),cs=bond(clean),shb=bond(clean)
 const ch=[orb(.16,colors.h,clean,[-.3,1.7,.1]),orb(.16,colors.h,clean,[.3,1.7,.1])]
 const hh=bond(clean,colors.h),endBonds=[bond(clean),bond(clean)]
 const sep=new T.Group();unit.add(sep)
 mesh(new T.CylinderGeometry(1,1,3.7,56,1,true,1.18,2*pi-2.36),nickel,sep)
 for(const s of [-1,1]){let o=orb(1,nickel,sep,[0,s*1.85,0]);o.scale.y=.52;ring(1.07,.05,gold,sep,s*1.78)}
 addVesselHardware(sep,{radius:1,height:3.7,baseY:-2.38,groundY:-4.57,platform:true,ladder:true})
 cyl(.93,1.1,colors.feed,sep,[0,-1.25,0])
 const top=tube([[0,2.1,0],[0,2.75,0],[2.1,2.75,0]],.12,colors.product,sep)
 const bottom=tube([[0,-2.1,0],[0,-2.6,0],[2.1,-2.6,0]],.12,colors.feed,sep)
 const sparticles=new T.InstancedMesh(new T.SphereGeometry(.07,10,7),colors.product,65);sep.add(sparticles)
 const splitPipe=tube([[-.8,2.23,0],[.1,2.23,0],[.4,1.96,0],[.4,.6,0],[.72,.6,0]],.09,colors.product)
 addPipeHardware(sep,[{position:[1.47,2.75,0],radius:.12},{position:[1.47,-2.6,0],radius:.12}],{handwheel:true,gauge:true})
 const reactorSkid=addServiceSkid(unit,{width:2.9,depth:2.6,topY:-3.44,groundY:-4.47,center:[-2.7,0,-.1]});reactorSkid.visible=false
 const outputDots=[top,bottom].map((p,i)=>[p.curve,orb(.16,i?colors.feed:colors.product,sep,[0,0,0])])
 return function draw(kind,t,movie=false,yaw=0,mode='auto',options={}){
  const isClean=kind==='hydroclean',isSep=kind==='separation',fixedBed=isClean||kind==='fixedhydro'
  const reaction=isSep?0:mode==='reaction'?ease((t-.05)/.75):ease((t-.36)/.47)
  const reveal=mode==='reactor'||isSep?0:mode==='reaction'?1:ease((t-.23)/.17)
  const open=ease(t*5)
  const contextFade=isSep?0:ease((reveal-.04)/.66)
  background.copy(physicalSky).lerp(molecularSky,contextFade);scene.background=background
  industrial.group.visible=contextFade<.98;industrial.group.position.z=-26*contextFade
  scene.fog=industrial.group.visible?atmosphere:null;atmosphere.color.copy(background)
  reactorSkid.visible=isSep
  vessel.visible=true;door.visible=open<.99;door.scale.x=1-open;door.position.x=1.45*open
  fixed.visible=fixedBed;slurry.visible=!fixedBed
  feed.position.y=fixedBed?4.2:0;hydrogen.position.y=fixedBed?4.6:0;product.scale.y=fixedBed?-1:1
  vessel.scale.setScalar(isSep?.77:1-.63*reveal)
  vessel.position.set(isSep?-2.7:-3.2*reveal,isSep?0:-2*reveal,-.1-1.4*reveal)
  vessel.rotation.y=-.09+yaw*.22
  chem.visible=!isClean&&!isSep&&reveal>.01;clean.visible=isClean&&reveal>.01
  chem.scale.setScalar(reveal);clean.scale.setScalar(reveal*1.5)
  chem.position.set(.5,.4,1.4);clean.position.set(.6,.4,1.3)
  chem.rotation.y=yaw*.35;clean.rotation.y=yaw*.35
  for(let i=0;i<180;i++){
   let f=(i*.618+t*1.8)%1,a=i*2.399+t*3,r=.96*Math.sqrt((i*.754)%1)
   d.position.set(r*Math.cos(a),-2.35+f*3.65,r*Math.sin(a));d.scale.setScalar(1);d.rotation.set(t*3+i,i,0);d.updateMatrix();additive.setMatrixAt(i,d.matrix)
  }additive.instanceMatrix.needsUpdate=true
  for(let i=0;i<130;i++){
   const f=(i*.618+t*2)%1,r=.91*Math.sqrt((i*.754)%1),a=i*2.399+t
   d.position.set(r*Math.cos(a),fixedBed?2.45-f*4.8:-2.45+f*4.8,r*Math.sin(a));d.scale.setScalar(.6+.65*Math.sin(pi*f));d.updateMatrix();bubbles.setMatrixAt(i,d.matrix)
  }bubbles.instanceMatrix.needsUpdate=true
  dots.forEach(([path,b],i)=>{b.position.copy(path.getPointAt((t*3+i*.3)%1));if(fixedBed){if(i<2)b.position.y+=i?4.6:4.2;else b.position.y*=-1}})
  const cutAt=ease((reaction-.25)/.35),join=ease((reaction-.42)/.4)
  carbons.forEach((g,i)=>g.position.set((i-3.5)*.81+(i<4?-1:1)*cutAt*.6,(i%2?.2:-.2)+(i<4?1:-1)*cutAt*.61,0))
  bonds.forEach((b,i)=>{stretch(b,carbons[i].position,carbons[i+1].position);b.visible=i!==3||cutAt<.07})
  const ends=[carbons[3].position.clone().add(V(.52,.1,0)),carbons[4].position.clone().add(V(-.52,-.1,0))]
  incoming.forEach((h,i)=>h.position.lerpVectors(V(i?.28:-.28,1.55,1),ends[i],join))
  hb.visible=join<.15;stretch(hb,incoming[0].position,incoming[1].position)
  newBonds.forEach((b,i)=>{b.visible=join>.8;stretch(b,carbons[i?4:3].position,incoming[i].position)})
  colors.s.emissive.set(0xffb521);colors.s.emissiveIntensity=.2+.42*join
  sulphur.position.set(.39+1.23*cutAt,-.1+.4*cutAt,0)
  sh.position.copy(sulphur.position).add(V(.5,-.41,0));stretch(shb,sulphur.position,sh.position)
  cs.visible=cutAt<.07;stretch(cs,c1,sulphur.position)
  const dest=[c1.clone().add(V(.5,-.22,.04)),sulphur.position.clone().add(V(-.47,-.42,0))]
  ch.forEach((h,i)=>h.position.lerpVectors(V(i?.28:-.28,1.7,.1),dest[i],join))
  hh.visible=join<.15;stretch(hh,ch[0].position,ch[1].position)
  endBonds.forEach((b,i)=>{b.visible=join>.8;stretch(b,i?sulphur.position:c1,ch[i].position)})
  sep.visible=splitPipe.visible=isSep;sep.position.set(1.6,.1,0);sep.rotation.y=yaw*.2
  for(let i=0;i<65;i++){const f=(i*.618+t*2)%1,r=.76*Math.sqrt((i*.754)%1),a=i*2.399
   d.position.set(Math.cos(a)*r,-.72+f*2.2,Math.sin(a)*r);d.scale.setScalar(.5+f*.4);d.updateMatrix();sparticles.setMatrixAt(i,d.matrix)}
  sparticles.instanceMatrix.needsUpdate=true;outputDots.forEach(([path,b],i)=>b.position.copy(path.getPointAt((t*2+i*.4)%1)))
  focusLight.position.set(reveal>.4?.8:isSep?1.6:0,reveal>.4?.6:1.6-t*2.7,3.2)
  const a=renderer.domElement.width/renderer.domElement.height,span=movie?12:Math.max(11.9,10/a)
  unit.position.x=movie?-span*a*.18:0
  industrial.group.position.x=unit.position.x
  scene.userData.shadowKey=kind+"|"+unit.position.x+"|"+Math.floor(contextFade*3)
  cam.aspect=a;cam.position.set(0,.3,span/(2*Math.tan(16*pi/180)));cam.lookAt(0,0,0);if(movie){
    const lens=(isSep?.10:.135)*Math.sin(t*pi),cx=unit.position.x*lens
    const x=isSep?1.14*ease(t):-.76*Math.sin(t*2*pi),y=isSep?.38*Math.sin(t*2*pi):.59*Math.sin(t*pi)
    cam.position.set(cx+x,.38+y,cam.position.z*(1-lens));cam.lookAt(cx+x,y,0)
  }
  cam.updateProjectionMatrix();renderTeachingScene(renderer,scene,cam)
  if(isSep)return projectLabels(cam,unit,[['Реакционная смесь',[-.7,2.2,0]],['Гидрогенизат',[3.5,2.85,0]],['Остаточная суспензия',[3.5,-2.5,0],'#dfb078']])
  if(reveal<.2)return projectLabels(cam,vessel,[['Сырьё',[-3.1,-1.5+(fixedBed?4.2:0),0],'#dfb078'],['Водород',[-3.1,-2.62+(fixedBed?4.6:0),.45],'#9cdcff'],[fixedBed?'Слой катализатора':'Суспензия с добавкой',[0,.7,.5]],['Продукты',[2.5,2.9*(fixedBed?-1:1),0]]])
  if(isClean)return projectLabels(cam,clean,[['Углеводород',c0.toArray()],[join>.8?'Сероводород H₂S':'Сера в соединении',sulphur.position.toArray(),'#f6d766']])
  return projectLabels(cam,chem,reaction<.3?[['Углеродная цепь',carbons[0].position.toArray()],['Водород H₂',incoming[0].position.toArray(),'#9cdcff']]:[[cutAt>.8?'Более короткие цепи':'Разрыв цепи',carbons[6].position.toArray()],[join>.8?'Присоединившийся водород':'Водород H₂',incoming[0].position.toArray(),'#9cdcff']])
 }
}

