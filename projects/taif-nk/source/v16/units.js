import * as T from 'three'
import {finishes,projectLabels,daylightBackground,addVesselHardware,addPipeHardware,addServiceSkid,teachingShadowLight,renderTeachingScene} from './finish.js'
import {createIndustrialSet} from './industrial.js'
const pi=Math.PI,ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
export const extraKinds=['prep','storage','concentrate','gas','wash','bitumen','sulfur','hydrogen','air','utility','visbreak','products','fcc','transfer']
export function units(renderer,env){
 const scene=new T.Scene(),unit=new T.Group(),cam=new T.PerspectiveCamera(33,1,.1,150);scene.add(unit);scene.environment=env
 const bg=document.createElement('canvas');bg.width=bg.height=256;let ctx=bg.getContext('2d'),g=ctx.createRadialGradient(90,95,5,120,125,200);g.addColorStop(0,'#53666b');g.addColorStop(1,'#21363e');ctx.fillStyle=g;ctx.fillRect(0,0,256,256);const tex=new T.CanvasTexture(bg);tex.colorSpace=T.SRGBColorSpace;const daylight=daylightBackground();scene.background=daylight
 const industrial=createIndustrialSet({groundY:-4.47,variant:'process',seed:35,quality:'film'});scene.add(industrial.group)
 const atmosphere=new T.FogExp2(0xa1b0b3,.007);scene.fog=atmosphere
 for(const [color,n,pos] of [[0xfff4df,2.3,[-6,9,6]],[0xdce9ee,.4,[5,5,-5]]]){let l=new T.DirectionalLight(color,n);l.position.set(...pos);if(color===0xfff4df)teachingShadowLight(l,scene);scene.add(l)}scene.add(new T.HemisphereLight(0xe4eff2,0x646b63,.45))
 const {metal,paint}=finishes(),m=(c,me=.2,ro=.4)=>new T.MeshStandardMaterial({color:c,metalness:me,roughness:ro,side:T.DoubleSide})
 const dark=m(0x576469,.65,.53),gold=m(0xb7a276,.3,.56),feed=m(0xb27b44),product=m(0x49cdb2),blue=m(0x8fcff0),yellow=m(0xffcd38),hot=m(0xe98e35),glass=new T.MeshPhysicalMaterial({color:0x6daebf,transparent:true,opacity:.11,roughness:.15,depthWrite:false,side:T.DoubleSide})
 const focusLight=new T.PointLight(0xfff6e8,.8,12,2);scene.add(focusLight);scene.environmentIntensity=.45
 const V=(...a)=>new T.Vector3(...a),sphere=new T.SphereGeometry(1,20,12),o3=new T.Object3D(),cache=new Map()
 function mesh(g,m,p,parent){let o=new T.Mesh(g,m);o.receiveShadow=true;o.position.set(...p);parent.add(o);return o}
 const cyl=(r,h,mat,p,parent)=>mesh(new T.CylinderGeometry(r,r,h,40),mat,p,parent)
 const box=(s,mat,p,parent)=>mesh(new T.BoxGeometry(...s),mat,p,parent)
 function orb(r,mat,p,parent){let o=mesh(sphere,mat,p,parent);o.scale.setScalar(r);return o}
 function ring(r,t,mat,y,parent){let o=mesh(new T.TorusGeometry(r,t,8,56),mat,[0,y,0],parent);o.rotation.x=pi/2;return o}
 function pipe(points,r,mat,parent){let curve=new T.CatmullRomCurve3(points.map(p=>V(...p)),false,'centripetal');let o=mesh(new T.TubeGeometry(curve,48,r,8,false),mat,[0,0,0],parent);return {o,curve}}
 function beads(path,mat,parent,n=7){let b=new T.InstancedMesh(new T.SphereGeometry(.09,8,6),mat,n);parent.add(b);return t=>{for(let i=0;i<n;i++){o3.position.copy(path.curve.getPointAt((t+i/n)%1));o3.rotation.set(0,0,0);o3.scale.setScalar(1);o3.updateMatrix();b.setMatrixAt(i,o3.matrix)}b.instanceMatrix.needsUpdate=true}}
 const groundLevels={prep:-3.15,products:-3.25,storage:-3.25,bitumen:-3.25,concentrate:-3.55,gas:-3.85,wash:-3.25,fcc:-3.65,hydrogen:-3.65,sulfur:-3.65,visbreak:-3.65,air:-3.55,utility:-3.35}
 let buildGroundY=-4.47
 function vessel(parent,x,y,r=1,h=4,{horizontal=false}={}){
  let a=new T.Group();a.position.set(x,y,0);parent.add(a)
  for(const sign of [-1,1]){
   const y=sign*(h/2-.24)
   ring(r+.012,.018,dark,y,a)
   for(const z of [-.23,.23]){let f=cyl(.094,.22,paint,[r+.025,y,z],a);f.rotation.z=pi/2}
  }
  if(!horizontal)for(const i of [-1,1])box([.14,.42,.49],dark,[r*i*.65,-h/2-.6,0],a)
  mesh(new T.CylinderGeometry(r,r,h,56,1,true,1.14,2*pi-2.28),metal,[0,0,0],a)
  const door=mesh(new T.CylinderGeometry(r,r,h,56,1,true,-1.14,2.28),metal,[0,0,0],a)
  for(let s of [-1,1]){let q=orb(r,metal,[0,s*h/2,0],a);q.scale.y=r*.42;ring(r+.07,.04,gold,s*(h/2-.08),a)}
  if(!horizontal){cyl(r*.83,.5,dark,[0,-h/2-.6,0],a);cyl(r*1.12,.13,metal,[0,-h/2-.92,0],a)}
  for(let yy=-h/2+.1;yy<h/2;yy+=1)ring(r+.035,.018,metal,yy,a)
  addVesselHardware(a,{radius:r,height:h,baseY:-h/2-.985,groundY:buildGroundY-y,platform:!horizontal,ladder:!horizontal,foundation:!horizontal})
  for(let s of [-1,1])for(let i=0;i<18;i++)cyl(.034,.16,dark,[(r+.04)*Math.cos(i*pi/9),s*(h/2-.06),(r+.04)*Math.sin(i*pi/9)],a)
  return {a,door,groundY:buildGroundY-y,open(t){let p=ease(t*5);door.visible=p<.99;door.scale.x=1-p;door.position.x=r*p}}
 }
 function heater(v){
  for(const ch of v.a.children)ch.visible=false
  for(const x of [-1.17,1.17])box([.16,4.7,1.9],metal,[x,0,0],v.a)
  box([2.5,.18,1.9],metal,[0,2.4,0],v.a);box([2.5,.18,1.9],dark,[0,-2.4,0],v.a);box([2.3,4.6,.15],dark,[0,0,-.92],v.a)
  for(const x of [-1.2,1.2])box([.12,1.1,.12],metal,[x,-2.9,.65],v.a)
  addServiceSkid(v.a,{width:2.7,depth:2.1,topY:-3.45,groundY:Math.min(v.groundY,-3.65)})
  // Sheet casing ribs, roof exhaust, hinges and handle are physical enclosure details.
  for(const yy of [-1.6,-.8,0,.8,1.6])box([2.38,.035,.035],dark,[0,yy,-1.02],v.a)
  for(const side of [-1,1])for(const yy of [-1.7,1.7])box([.09,.24,.14],dark,[side*1.21,yy,.95],v.a)
  const stack=cyl(.26,.9,metal,[.67,2.93,-.35],v.a);ring(.29,.035,dark,.36,stack)
  const front=box([2.3,4.6,.12],metal,[0,0,.92],v.a)
  v.open=t=>{let q=ease(t*5);front.visible=q<.99;front.position.x=q*2.6;front.scale.x=1-q}
 }
 function rack(parent,x,y,w=3){
  const p=new T.Group();p.position.set(x,y,-1.2);parent.add(p)
  box([w,.13,1.5],dark,[0,0,0],p)
  for(let xx of [-w/2,w/2]){box([.1,3.2,.1],metal,[xx,-1.6,-.6],p);box([.1,.8,.1],gold,[xx,.45,.6],p)}
  box([w,.045,.045],gold,[0,.82,.6],p);box([w,.035,.035],gold,[0,.45,.6],p)
  for(let i=0;i<w*8;i++)box([.025,.025,1.45],metal,[-w/2+i/8,.09,0],p)
 }
 function build(kind){
  let root=new T.Group();unit.add(root);const tick=[],labels=[],ports=[];let span=12
  const groundY=groundLevels[kind]??-4.47;buildGroundY=groundY
  const add=(text,p,color='#8ce1d0',side)=>labels.push([text,p,color,side])
  const flow=(pts,mat,r=.1)=>{let p=pipe(pts,r,mat,root);tick.push(t=>beadAnim(t));const beadAnim=beads(p,mat,root);const a=V(...pts[0]),b=V(...pts[1]);if(a.distanceTo(b)>.48)ports.push({position:a.clone().lerp(b,.45).toArray(),direction:b.sub(a).toArray(),radius:r});return p}
  if(kind==='prep'){
   const drum=vessel(root,-1.7,.3,1.21,3.55,{horizontal:true})
   drum.a.rotation.z=Math.PI/2
   for(let c of drum.a.children)if(c.position.y < -2.05||c.position.x<-1.35)c.visible=false
   const slice=(y,h,col)=>{const a=mesh(new T.BoxGeometry(3.43,h,.8),col,[-1.7,y,.31],root);return a}
   slice(-.4,.46,blue);slice(.53,1.32,feed)
   for(let dx of [-2.8,-.52]){box([.25,1.15,.85],metal,[dx,-1.27,0],root);box([.66,.14,1.1],dark,[dx,-1.88,0],root)}
   for(let j=0;j<7;j++)box([.12,.6,.04],gold,[-3.1+j*.45,.84,.735],root)
   addServiceSkid(root,{width:3.85,depth:2.1,topY:-1.95,groundY,center:[-1.7,0,0]})
   const brine=new T.InstancedMesh(sphere,blue,49);root.add(brine)
   tick.push(t=>{drum.open(t);for(let i=0;i<49;i++){let f=(i*.618+t*1.52)%1;o3.position.set(-3.3+3.18*((i*.754)%1),1.08-1.6*f,.78);o3.scale.setScalar(.02+.048*f);o3.updateMatrix();brine.setMatrixAt(i,o3.matrix)}brine.instanceMatrix.needsUpdate=true})
   flow([[-1.55,-.6,.1],[-1.55,-2.36,.1],[-1.5,-2.54,.1],[-.3,-2.54,.1]],blue)
   const heat=vessel(root,2.52,.47);heater(heat);tick.push(t=>heat.open(Math.max(0,t-.42)))
   const snake=[[.15,.6,0],[.85,.6,0],[1,.5,0],[1,-1.34,0]]
   for(let j=0;j<7;j++)snake.push([j%2?3.38:1.65,-1.3+.55*j,0],[j%2?1.65:3.38,-1.3+.55*j,0])
   snake.push([4.3,2,0]);flow(snake,hot,.096)
   add('Нефть',[-2.8,1,.8],'#f4b075');add('Вода с солями',[-.5,-2.54,.1],'#9cdcff');add('Нагрев',[2.7,.95,.1],'#ffb970')
  }else if(kind==='products'){
   for(let j=0;j<3;j++){const v=vessel(root,-3+j*3,0,.92,3.8);tick.push(t=>v.open(t-j*.05));cyl(.84,2,[blue,product,feed][j],[0,-.6,0],v.a);flow([[-3+j*3,-1,0],[-3+j*3,-2.6,0],[-2.2+j*3,-2.6,0]],[blue,product,feed][j],.1)}
   add('Топливо',[-3,.2,.6],'#9cdcff');add('Нефтехимическое сырьё',[0,1.5,.6]);add('Тяжёлая продукция',[3,-.4,.6],'#dfb078')
  }else if(['storage','bitumen'].includes(kind)){
   const v=vessel(root,0,.2,kind==='products'?1.5:2,3.8);tick.push(t=>v.open(t));
   const liquid=cyl(kind==='products'?1.38:1.88,2.3,kind==='bitumen'?dark:feed,[0,-.55,0],v.a)
   flow([[-3.4,1.7,0],[-2.8,1.7,0],[-1.9,1,0]],feed)
   flow([[1.7,-1,0],[2.7,-1,0],[3.3,-1.7,0]],kind==='bitumen'?dark:product,.14)
   if(kind==='bitumen'){
    const pts=[];for(let i=0;i<100;i++){let t=i/99*pi*6;pts.push([1.66*Math.cos(t),-.9+i*.018,1.66*Math.sin(t)])}pipe(pts,.055,hot,v.a)
    add('Подогрев',[0,0,1.6],'#ffb16b');add('Вязкий продукт',[3.1,-1.6,0],'#d9b786');add('Тяжёлое сырьё',[-3.2,1.7,0],'#e8b16b')
   }else if(kind==='products'){
    for(let i=0;i<3;i++){let r=vessel(root,-3.3+i*3.3,-.6,.5,1.5);r.door.visible=true;cyl(.45,.7,[blue,product,yellow][i],[0,-.1,0],r.a)}
    add('Отдельные продукты',[-3.3,-.2,0]);add('Контроль качества',[0,1.8,0]);add('Отгрузка',[3.1,-1.6,0])
   }else{add('Нефть',[-3.1,1.7,0],'#e8b16b');add('Запас сырья',[0,.2,.9],'#e8b16b');add('На первичную переработку',[3.1,-1.4,0])}
   tick.push(t=>{liquid.scale.y=1+.025*Math.sin(t*7)})
  }else if(kind==='concentrate'){
   const v=vessel(root,-1.7,.1,1.35,4.8);tick.push(t=>v.open(t))
   const liquid=cyl(1.24,2.9,feed,[0,-.8,0],v.a)
   flow([[-1.7,2.8,0],[-1.7,3.3,0],[1.3,3.3,0],[1.8,2.5,0],[1.8,.1,0],[3.6,.1,0]],product,.11)
   for(let i=0;i<7;i++){const o=mesh(new T.TorusGeometry(.35,.035,8,36),metal,[1.8,.35+i*.27,0],root);o.rotation.x=pi/2}
   flow([[-1.7,-2.6,0],[-1.7,-3.3,0],[2.7,-3.3,0]],dark,.14)
   tick.push(t=>{const h=2.9-1.6*ease(t);liquid.scale.y=h/2.9;liquid.position.y=-2.2+h/2;feed.color.set(0xb27b44).lerp(new T.Color(0x413b32),ease(t))})
   add('Отделение газойля',[1.8,2,0]);add('Концентрирование',[-1.7,-.3,1],'#dfb078');add('КОГГ',[2.6,-3.3,0],'#c6c1af')
  }else if(kind==='gas'){
   for(let j=0;j<2;j++){let v=vessel(root,-2+j*4,.2,.9,5.6-j*.7);tick.push(t=>v.open(t));for(let i=0;i<7;i++){cyl(.84,.055,metal,[0,-2.3+i*.66,0],v.a);cyl(.82,.07,j?blue:product,[0,-2.25+i*.66,0],v.a)}flow([[-2+j*4,-1.7,0],[-2+j*4,2.6-j*.35,0],[-.8+j*4,3-j*.35,0]],j?blue:product,.065)}
   flow([[-.9,-2.3,0],[.25,-2.3,0],[.25,-.6,0],[1.2,-.6,0]],feed)
   add('Последовательное разделение',[-.7,-2.3,0]);add('Пропановая фракция',[-.8,3,0],'#8ce1d0','left');add('Бутановая фракция',[3.2,2.65,0],'#9cdcff','right')
  }else if(kind==='wash'){
   const v=vessel(root,-1.8,0,1.45,3.7);tick.push(t=>v.open(t));cyl(1.34,2.1,glass,[0,-.6,0],v.a)
   const pts=new T.InstancedMesh(new T.IcosahedronGeometry(.075,0),dark,90);root.add(pts)
   flow([[-3.5,2,0],[-2.4,2,0],[-2,1.6,0]],blue)
   flow([[-.4,-.9,0],[1,-.9,0],[1.6,.5,0],[3.6,.5,0]],feed)
   flow([[1,-.9,0],[1.5,-1.1,0],[1.5,-2,0],[3.6,-2,0]],dark)
   tick.push(t=>{for(let i=0;i<90;i++){let f=(i*.618+t*.7)%1;o3.position.set(f<.6?-1.8+Math.cos(i*2.39)*.9:1.5+(f-.6)*4,-1.4+(f<.6?((i*.74)%1)*2.8:-.6),Math.sin(i)*.65);o3.scale.setScalar(1);o3.updateMatrix();pts.setMatrixAt(i,o3.matrix)}pts.instanceMatrix.needsUpdate=true})
   add('Промывочная среда',[-3.3,2,0],'#9cdcff');add('Остаточный продукт',[3.5,.5,0],'#e8b16b');add('Отделённая добавка',[3.5,-2,0],'#c6c1af')
  }else if(['fcc','sulfur','hydrogen','visbreak'].includes(kind)){
   const a=vessel(root,-2.1,.2,1.05,4.7,{horizontal:kind==='sulfur'}),b=vessel(root,2,.1,1.1,4.1);tick.push(t=>{a.open(t);b.open(t-.06)});rack(root,0,-1.6,6.6)
   if(kind!=="fcc")flow([[-3.9,-1.4,0],[-2.7,-1.4,0],[-2.2,-.8,0],[-2.2,2.8,0],[.4,2.8,0],[1.2,1.1,0]],kind==='hydrogen'?blue:feed)
   if(kind!=="fcc")flow([[2.1,2.4,0],[2.1,3.3,0],[3.9,3.3,0]],kind==='hydrogen'?blue:product)
   if(kind==='fcc'){
    flow([[-4.15,-1.4,0],[-2.65,-1.4,0],[-2.23,-.68,0],[-2.23,1.65,0]],feed)
    flow([[-2.08,2.36,0],[-2.08,3.19,0],[-1.88,3.5,0],[.12,3.5,0]],product)
    const loop=pipe([[2,-1.5,0],[1,-2.6,0],[-1.2,-2.6,0],[-2.1,-1.5,0],[-2.1,1,0],[-.4,1,0],[.3,.5,0],[2,.5,0]],.12,gold,root);tick.push(beads(loop,gold,root,14))
    const spent=m(0x423e3a),regen=m(0xffcb70);regen.emissive.set(0xdd8331);regen.emissiveIntensity=.32
    const loopDots=new T.InstancedMesh(sphere,regen,32);root.add(loopDots)
    tick.push(t=>{for(let i=0;i<32;i++){const f=(i/32+t*1.34)%1;o3.position.copy(loop.curve.getPointAt(f));o3.scale.setScalar(.152);o3.updateMatrix();loopDots.setMatrixAt(i,o3.matrix);loopDots.setColorAt(i,f>.63?spent.color:regen.color)}loopDots.instanceMatrix.needsUpdate=true;loopDots.instanceColor.needsUpdate=true})
    const particles=new T.InstancedMesh(new T.SphereGeometry(.055,7,5),gold,130);b.a.add(particles);tick.push(t=>{for(let i=0;i<130;i++){o3.position.set(.8*Math.cos(i*2.39),-1.6+((i*.618+t*1.6)%1)*3.3,.8*Math.sin(i*2.39));o3.scale.setScalar(1);o3.updateMatrix();particles.setMatrixAt(i,o3.matrix)}particles.instanceMatrix.needsUpdate=true})
    add('Продукты крекинга',[.1,3.5,0]);add('Реактор' ,[-2,1.3,.9]);add('Регенерация катализатора',[2,0,.9],'#e6be68');add('Возврат катализатора',[0,-2.6,0],'#e6be68')
   }else if(kind==='hydrogen'){
    heater(a)
    for(let i=0;i<5;i++)cyl(.075,3.6,hot,[-.6+i*.3,0,.3],a.a)
    for(let i=0;i<4;i++)cyl(.2,2.9,metal,[-.65+i*.43,0,0],b.a)
    flow([[2.1,-2,0],[2.1,-2.6,0],[3.8,-2.6,0]],dark)
    add('Конверсия газа',[-2,0,.5],'#ffc68a');add('Очистка',[2,0,.6]);add('Водород',[3.6,3.3,0],'#9cdcff')
   }else if(kind==='sulfur'){
    a.a.rotation.z=pi/2;a.a.scale.setScalar(.76)
    addServiceSkid(root,{width:3.8,depth:1.75,topY:-.65,groundY,center:[-2.1,0,0]})
    let flame=orb(.65,hot,[0,-.7,.1],a.a);flame.scale.y=1.5
    for(let j=0;j<3;j++)cyl(.9,.25,gold,[0,-1+j*.85,0],b.a)
    flow([[2,-1.9,0],[2,-3,0],[3.8,-3,0]],yellow,.14)
    const tracked=orb(.17,yellow,[0,0,0],root)
    const sulphPath=new T.CatmullRomCurve3([[-3.9,-1.4,0],[-2.1,0,.84],[-2.1,2.8,0],[.35,2.8,0],[2,1.1,.95],[2,-1.9,.85],[2,-3,0],[3.75,-3,0]].map(a=>V(...a)))
    tick.push(t=>{tracked.position.copy(sulphPath.getPointAt(ease(t)));tracked.scale.setScalar(.16+.075*ease(t))})
    add('Газ с сероводородом',[-3.5,-1.4,0]);add('Превращение и охлаждение',[1.9,.7,.5],'#f4bd6f');add('Сера',[3.4,-3,0],'#ffd35b');tick.push(t=>flame.scale.x=.65+.06*Math.sin(t*21))
   }else{
    heater(a)
    let points=[];for(let i=0;i<140;i++){let t=i/139*pi*9;points.push([Math.cos(t)*.67,-1.8+i*.026,Math.sin(t)*.67])}let coil=pipe(points,.07,hot,a.a);tick.push(beads(coil,feed,a.a,12));
    add('Нагрев и термокрекинг',[-2,0,.7],'#ffc68a');add('Разделение продуктов',[2,0,.7]);add('Резервная ветвь',[3.6,3.3,0])
   }
  }else if(['air','utility'].includes(kind)){
   if(kind==='air'){
    let v=vessel(root,-1.9,0,1,4.5);tick.push(t=>v.open(t));for(let i=0;i<8;i++)cyl(.88,.07,metal,[0,-1.6+i*.48,0],v.a)
    let d=vessel(root,2,-1,.8,2);tick.push(t=>d.open(t));for(let i=0;i<5;i++)cyl(.68,.15,gold,[0,-.6+i*.3,0],d.a)
    flow([[-3.9,-.6,0],[-3.3,-.6,0],[-2.8,-.4,0]],blue);flow([[-1.9,2.6,0],[-1.9,3.3,0],[2.9,3.3,0]],blue)
    flow([[-3.3,-.6,0],[-3.3,-2.9,0],[2,-2.9,0],[2,-2,0]],blue);flow([[2,.2,0],[3.6,.2,0]],product)
    add('Разделение воздуха',[-1.9,1,.7]);add('Азот',[2.7,3.3,0],'#9cdcff');add('Осушка воздуха КИП',[2,-.7,.6])
   }else{
    const v=vessel(root,-2.2,0,1.15,3.8);tick.push(t=>v.open(t));cyl(1.03,1.8,feed,[0,-.8,0],v.a)
    flow([[-3.7,2.8,0],[-2.2,2.8,0],[-2.2,2.1,0]],blue)
    pipe([[0,-1.4,0],[3.8,-1.4,0]],.2,paint,root);orb(.43,metal,[2,-1.4,0],root);cyl(.3,1.3,metal,[2,-.4,0],root);let piston=cyl(.08,.7,gold,[2,.35,0],root);cyl(.65,.3,paint,[2,.8,0],root)
    flow([[3.7,2.6,0],[2,2.6,0],[2,1,0]],blue,.07)
    add('Азотная подушка',[-2.2,1,.7],'#9cdcff');add('Воздух КИП',[3.6,2.6,0]);add('Привод клапана',[2,-.5,.3]);tick.push(t=>piston.position.y=.2+.2*Math.sin(t*pi*4))
   }
  }else if(kind==='transfer'){
   const points=[[-8,1,-7],[-4,1,-5],[-2,.3,-1],[0,.3,1],[2,1,3],[6,1,6]];const p=pipe(points,.17,paint,root)
   p.o.material=metal.clone();p.o.material.color.setHex(0x2d655c);p.o.material.transparent=true;p.o.material.opacity=.3;p.o.material.depthWrite=false
   p.o.geometry.dispose();p.o.geometry=new T.TubeGeometry(p.curve,160,.17,32,false)
   const marker=product.clone();marker.metalness=.08;marker.roughness=.26;marker.emissive=new T.Color(0x6cebbd);marker.emissiveIntensity=.45
   const sleeve=pipe(points,.24,glass,root),glow=mesh(new T.SphereGeometry(.12,48,32),marker,[0,0,0],root);glow.scale.z=1.7
   sleeve.o.geometry.dispose();sleeve.o.geometry=new T.TubeGeometry(sleeve.curve,160,.24,32,false)
   for(let i=0;i<8;i++){let f=i/8,pt=p.curve.getPointAt(f);let ring=mesh(new T.TorusGeometry(.24,.025,12,64),metal,pt.toArray(),root);ring.quaternion.setFromUnitVectors(V(0,0,1),p.curve.getTangentAt(f))}
   const streak=Array.from({length:9},(_,j)=>orb(.045-j*.003,marker,[0,0,0],root))
   const shine=new T.PointLight(0xffcc66,1.1,1.7);root.add(shine)
   tick.push(t=>{let f=.1+.78*ease(t);glow.position.copy(p.curve.getPointAt(f));glow.quaternion.setFromUnitVectors(V(0,0,1),p.curve.getTangentAt(f));let from=p.curve.getPointAt(Math.max(.01,f-.13)),to=p.curve.getPointAt(Math.min(.99,f+.07));cam.position.copy(from).add(V(-1.68,1.64,1.57));cam.lookAt(glow.position.clone().lerp(to,.12));shine.position.copy(glow.position);shine.color.set(optsColor);streak.forEach((s,j)=>s.position.copy(p.curve.getPointAt(Math.max(.001,f-.016-j*.009))));cam.updateProjectionMatrix();marker.color.set(optsColor);marker.emissive.set(optsColor)})
  }
  if(ports.length)addPipeHardware(root,ports,{handwheel:true,gauge:true})
  return {root,tick,labels,span,groundY}
 }
 let optsColor='#49cdb2'
 return function draw(kind,t,movie=false,yaw=0,opts={}){
  if(!cache.has(kind))cache.set(kind,build(kind));for(let [k,d] of cache)d.root.visible=k===kind
  const d=cache.get(kind),a=renderer.domElement.width/renderer.domElement.height,span=movie?12:Math.max(12,10/a)
  unit.position.set(movie&&kind!=='transfer'?-span*a*.18:0,0,0)
  industrial.group.visible=kind!=='transfer';industrial.group.position.set(unit.position.x,d.groundY+4.47,0)
  scene.userData.shadowKey=kind+"|"+unit.position.x+"|"+d.groundY
  scene.background=kind==='transfer'?tex:daylight;scene.fog=kind==='transfer'?null:atmosphere
  d.root.rotation.y=yaw*.35;cam.aspect=a;cam.position.set(0,.35,span/(2*Math.tan(16.5*pi/180)));cam.lookAt(0,0,0);cam.updateProjectionMatrix()
  feed.color.setHex(0xb27b44)
  optsColor=opts.color||'#49cdb2';d.tick.forEach(f=>f(t))
  if(d.labels.length){const q=t*Math.max(1,d.labels.length-1),i=Math.floor(q),j=Math.min(d.labels.length-1,i+1);let point=V(...d.labels[i][1]).lerp(V(...d.labels[j][1]),ease(q-i));d.root.updateWorldMatrix(true,false);d.root.localToWorld(point);focusLight.position.copy(point).add(V(0,.3,3));focusLight.visible=true}else focusLight.visible=false
  if(movie&&kind!=='transfer'){
   const z=cam.position.z, drift=Math.sin(t*pi), loop=kind==='fcc'
   const scale=1-(loop?.13:kind==='concentrate'?.17:.09)*drift
   const focus=loop?1.05*Math.sin(2*pi*(t-.25)):0
   cam.position.set(unit.position.x*(1-scale)+focus*drift,.55+drift*(loop?1.55:1.1),z*scale)
   cam.lookAt(unit.position.x*(1-scale)+focus*drift,loop?-.75*drift:.28*drift,0)
  }
  renderTeachingScene(renderer,scene,cam)
  return kind==='transfer'?[]:projectLabels(cam,d.root,d.labels)
 }
}

