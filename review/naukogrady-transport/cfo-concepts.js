import { createTraffic } from "./cfo-traffic.js?v=20261212-14";
import { createMediaSystem } from "./cfo-kinetic.js?v=20261212-16";

export function buildCfoConcepts(THREE,scene){
 const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
 const mat=(color,roughness=.45,metalness=.1,emissive=0,emissiveIntensity=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness,emissive,emissiveIntensity});
 const graphite=mat(0x202830,.42,.36), shell=mat(0xc8d1d1,.31,.22), black=mat(0x11151c,.52,.25), metal=mat(0x69767e,.27,.68), cyan=mat(0x53e8d4,.32,.1,0x33b8ae,1.25);
 const white=mat(0xc3cbc7,.62,.06), pale=mat(0x9caab0,.64,.06), glass=mat(0x365966,.24,.45);
 function add(parent,geo,m,x=0,y=0,z=0){const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
 function box(p,w,h,d,m,x=0,y=0,z=0){return add(p,new THREE.BoxGeometry(w,h,d),m,x,y,z);}
 function cyl(p,r1,r2,h,m,x=0,y=0,z=0,n=32){return add(p,new THREE.CylinderGeometry(r1,r2,h,n),m,x,y,z);}
 function sphere(p,r,m,x=0,y=0,z=0){return add(p,new THREE.SphereGeometry(r,20,14),m,x,y,z);}
 function rod(p,a,b,r,m){const d=b.clone().sub(a);const o=cyl(p,r,r,d.length(),m);o.position.copy(a).lerp(b,.5);o.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());return o;}
 function textFace(p,w,h,draw,x,y,z,rot=0){
  const c=document.createElement("canvas");c.width=1024;c.height=512;const g=c.getContext("2d");draw(g,c.width,c.height);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;
  const m=new THREE.MeshBasicMaterial({map:t});const o=add(p,new THREE.PlaneGeometry(w,h),m,x,y,z);o.rotation.y=rot;o.castShadow=false;return {o,c,g,t};
 }
 const label=(title,sub,accent="#64f1df")=>(g,w,h)=>{g.fillStyle="#101922";g.fillRect(0,0,w,h);g.fillStyle=accent;g.fillRect(0,0,14,h);g.font="bold 64px Arial";g.fillStyle="#eef7f7";g.fillText(title,48,105);g.fillStyle="#a2bcc3";g.font="34px Arial";g.fillText(sub,48,172);};
 const rootList=[];
 // Robot show, two independent 2-link visual IK chains. The platform is the entire virtual protected zone.
 const robots=new THREE.Group();robots.position.set(14,0,8.8);scene.add(robots);
 const rw=7.4,rd=4.2;
 box(robots,rw,.12,rd,graphite,0,.06,0);
 box(robots,rw-.14,.035,rd-.14,black,0,.138,0);
 const outline=mat(0x93d8cc,.4,.12,0x49b8aa,.75);
 for(const z of [-rd/2+.11,rd/2-.11])box(robots,rw-.22,.013,.022,outline,0,.166,z);
 for(const x of [-rw/2+.11,rw/2-.11])box(robots,.022,.013,rd-.22,outline,x,.166,0);
 // Backdrop, low front transparent barrier represented as slim posts and rails.
 box(robots,7.0,2.90,.12,black,0,1.64,-1.90);
 const back=textFace(robots,6.85,2.74,(g,w,h)=>{g.fillStyle="#101319";g.fillRect(0,0,w,h);g.fillStyle="#30404c";g.fillRect(0,0,w,5);g.fillStyle="#a9b5c2";g.font="bold 31px Arial";g.fillText("РОБОТЫ / ДИАЛОГ",38,54);g.fillStyle="#657380";g.font="19px Arial";g.fillText("КИНЕТИЧЕСКАЯ МЕДИАСКУЛЬПТУРА",38,84);},0,1.64,-1.827);
 const railmat=mat(0x85969a,.26,.7);
 for(const x of [-3.48,-1.74,0,1.74,3.48])cyl(robots,.025,.025,.82,railmat,x,.56,1.94,12);
 rod(robots,V(-3.48,.96,1.94),V(3.48,.96,1.94),.019,railmat);
 const arms=[],media=createMediaSystem(THREE);

 function makeArm(side){
  const x=side*2.52,z=side<0?-.12:-.61;
  const root=new THREE.Group();robots.add(root);
  cyl(root,.48,.56,.14,metal,x,.235,z);
  cyl(root,.37,.45,.28,graphite,x,.45,z);
  const shoulder=V(x,.72,z),upper=1.48,lower=1.35;
  const baseJoint=sphere(root,.23,metal,x,.72,z);
  const a=box(root,.34,1,.33,shell),b=box(root,.28,1,.28,shell);
  const elbow=sphere(root,.20,graphite),wrist=sphere(root,.14,metal);
  const sleeveA=box(root,.365,.13,.365,cyan),sleeveB=box(root,.30,.12,.30,cyan);
  const motor1=cyl(root,.19,.19,.39,graphite),motor2=cyl(root,.155,.155,.34,metal);
  const cable=box(root,.055,1,.065,black);
  const hoses=[];for(let i=0;i<12;i++){const o=cyl(root,.026,.026,1,black,0,0,0,10);hoses.push(o);}
  const shoulderRim=cyl(root,.255,.255,.09,metal),elbowRim=cyl(root,.215,.215,.075,metal);
  const wristJoint=cyl(root,.125,.125,.22,graphite);
  const flangeRing=cyl(root,.16,.16,.055,metal);
  const screen=media.make(root,side);
  arms.push({side,shoulder,upper,lower,a,b,elbow,wrist,sleeveA,sleeveB,motor1,motor2,cable,hoses,shoulderRim,elbowRim,wristJoint,flangeRing,screen});
 }
 makeArm(-1);makeArm(1);media.finalize();
 function link(mesh,a,b){const d=b.clone().sub(a);mesh.position.copy(a).lerp(b,.5);mesh.scale.y=d.length();mesh.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());}
 const robot={running:false,elapsed:0,phase:0,join:false,progress:0,mode:"ready",arms,screens:media.entries,variant:"modules",duration:44,phaseLabel:"Единый объём"};
 const smooth=t=>t*t*(3-2*t);
 function solveArm(a,target,roll,yaw=0,pitch=0,q=null){
  // target is the center of the held screen; the wrist is located behind the media cube.
  const orientation=q||new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch,yaw,roll));
  const rear=robot.variant==="modules"?-.859:-.55;
  const offset=V(0,0,rear).applyQuaternion(orientation),wrist=target.clone().add(offset);
  a.requestedTarget=target.clone();
  const delta=wrist.clone().sub(a.shoulder);
  let d=delta.length();const min=Math.abs(a.upper-a.lower)+.03,max=a.upper+a.lower-.03;
  if(d<min||d>max){delta.setLength(THREE.MathUtils.clamp(d,min,max));wrist.copy(a.shoulder).add(delta);target.copy(wrist).sub(offset);d=delta.length();}
  const u=delta.clone().normalize(),perp=V(0,1,0).addScaledVector(u,-u.y);
  if(perp.length()<.001)perp.set(a.side,0,0);else perp.normalize();
  const projection=(a.upper*a.upper-a.lower*a.lower+d*d)/(2*d);
  const height=Math.sqrt(Math.max(0,a.upper*a.upper-projection*projection));
  const elbow=a.shoulder.clone().addScaledVector(u,projection).addScaledVector(perp,height);
  link(a.a,a.shoulder,elbow);link(a.b,elbow,wrist);
  a.elbow.position.copy(elbow);a.wrist.position.copy(wrist);
  a.motor1.position.copy(a.shoulder);a.motor1.rotation.set(Math.PI/2,0,0);
  a.motor2.position.copy(elbow);a.motor2.rotation.set(Math.PI/2,0,0);
  a.sleeveA.position.copy(a.shoulder).lerp(elbow,.72);a.sleeveA.quaternion.copy(a.a.quaternion);
  a.sleeveB.position.copy(elbow).lerp(wrist,.72);a.sleeveB.quaternion.copy(a.b.quaternion);
  const ca=a.shoulder.clone().add(V(0,0,-.19)),cb=elbow.clone().add(V(0,0,-.19));link(a.cable,ca,cb);
  a.screen.position.copy(target);a.screen.quaternion.copy(orientation);
  a.shoulderRim.position.copy(a.shoulder);a.shoulderRim.rotation.x=Math.PI/2;
  a.elbowRim.position.copy(elbow);a.elbowRim.rotation.x=Math.PI/2;
  const wristAxis=V(0,0,1).applyQuaternion(orientation);
  a.wristJoint.position.copy(wrist).addScaledVector(wristAxis,-.10);
  a.wristJoint.quaternion.setFromUnitVectors(V(0,1,0),wristAxis);
  a.flangeRing.position.copy(wrist).addScaledVector(wristAxis,.015);
  a.flangeRing.quaternion.copy(a.wristJoint.quaternion);
  // A flexible hanging service cable follows the upper/forearm joints.
  const curve=new THREE.CatmullRomCurve3([a.shoulder.clone().add(V(0,0,-.18)),a.shoulder.clone().lerp(elbow,.45).add(V(0,-.10,-.18)),elbow.clone().add(V(0,-.18,-.21)),elbow.clone().lerp(wrist,.60).add(V(0,-.14,-.17)),wrist.clone().add(V(0,0,-.11))]);
  let prev=curve.getPoint(0);for(let i=0;i<a.hoses.length;i++){const next=curve.getPoint((i+1)/a.hoses.length);link(a.hoses[i],prev,next);prev=next;}
  a.cable.visible=false;
 }
 // Values are reconstructed artistic keyframes, not original robot motion-capture data.
 // Docking is a square with stepped complementary profiles. Open poses reveal thickness and lit sides.
 function refTarget(side,t){
  const keys=[
   // t, extra split, shared y,z,pitch,yaw,roll, relative pitch,yaw,roll, dy,dz
   [0,.006,2.00,.60,.04,-.10,-.08,0,0,0,0,0],
   [3,.006,2.00,.60,.04,.05,-.05,0,0,0,0,0],
   [8,.73,2.02,.58,.06,.12,.08,0,0,0,0,0],
   [14,.90,2.03,.54,.11,.08,-.13,.28,.46,.21,.08,.23],
   [20,.84,2.03,.56,-.15,.04,.15,-.26,-.40,.26,.10,-.21],
   [26,.86,2.02,.54,.10,-.08,-.17,.23,.38,-.24,-.08,.22],
   [32,.73,2.03,.58,-.06,-.10,.08,0,0,0,0,0],
   [37,.006,2.00,.60,.04,-.10,.08,0,0,0,0,0],
   [41,.006,2.00,.60,.07,.07,-.07,0,0,0,0,0],
   [44,.006,2.00,.60,.04,-.10,-.08,0,0,0,0,0]
  ];
  let j=0;while(j<keys.length-2&&t>keys[j+1][0])j++;
  const a=keys[j],b=keys[j+1],f=smooth(THREE.MathUtils.clamp((t-a[0])/(b[0]-a[0]),0,1)),v=i=>a[i]+(b[i]-a[i])*f;
  const common=new THREE.Quaternion().setFromEuler(new THREE.Euler(v(4),v(5),v(6)));
  const rel=new THREE.Quaternion().setFromEuler(new THREE.Euler(side*v(7),side*v(8),side*v(9)));
  const q=common.clone().multiply(rel);
  // After separation, keep a conservative bounding margin along the shared x axis.
  let split=v(1);
  if(Math.abs(v(7))+Math.abs(v(8))+Math.abs(v(9))>1e-6){
   const inner=(s)=>{
     const qrel=new THREE.Quaternion().setFromEuler(new THREE.Euler(s*v(7),s*v(8),s*v(9)));
     const b=media.entries.find(e=>e.side===s).bounds.modules.clone().applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(qrel));
     return s<0?b.max.x:-b.min.x;
   };
   split=Math.max(split,(inner(-1)+inner(1)-2*media.refOrigin+.055)/2);
  }
  const target=V(side*(media.refOrigin+split),side*v(10),side*v(11)).applyQuaternion(common).add(V(0,v(2),v(3)));
  return {target,q};
 }
 function robotTarget(side,t){
  const k=[[0,1.05,1.78,.42,.20,.16],[6,.88,2.13,.48,.30,-.20],[13,.65,1.94,.76,-.22,.25],[21,0,1.96,.79,0,0],[29,0,1.96,.79,0,0],[37,.77,2.13,.50,.27,-.24],[44,1.05,1.78,.42,.20,.16]];
  let j=0;while(j<k.length-2&&t>k[j+1][0])j++;
  const p=k[j],q=k[j+1],f=smooth(THREE.MathUtils.clamp((t-p[0])/(q[0]-p[0]),0,1)),v=i=>p[i]+(q[i]-p[i])*f;
  const roll=side*v(4),yaw=side*v(5),b=media.bounds(side,robot.variant,roll,yaw);
  const inward=side<0?b.max.x:-b.min.x;
  const separation=inward+.035+v(1);
  return {target:V(side*separation,v(2),v(3)),roll,yaw};
 }
 function updateRobot(dt){
  if(robot.running){robot.elapsed=Math.min(robot.duration,robot.elapsed+dt);if(robot.elapsed>=robot.duration){robot.running=false;robot.mode="done";}}
  for(const a of arms){
   if(robot.variant==="modules"){const p=refTarget(a.side,robot.elapsed);solveArm(a,p.target,0,0,0,p.q);}
   else{const p=robotTarget(a.side,robot.elapsed);solveArm(a,p.target,p.roll,p.yaw);}
  }
  robot.join=robot.variant==="modules"?(robot.elapsed<=3||robot.elapsed>=37):robot.elapsed>=21&&robot.elapsed<=29;robot.progress=robot.elapsed/robot.duration;
  robot.phaseLabel=robot.variant==="modules"?(robot.elapsed<=3?"Единый объём":robot.elapsed<8?"Размыкание пазла":robot.elapsed<32?"Поворот двухуровневых кластеров":robot.elapsed<37?"Сборка": "Единый объём"):robot.elapsed<6?"Разнесённые модули":robot.elapsed<13?"Разворот граней":robot.elapsed<21?"Сближение":robot.elapsed<=29?"Единая композиция":robot.elapsed<37?"Раскрытие":"Возврат";
  media.paint(robot.elapsed,robot.variant,robot.join);
 }
 function setVariant(name){
  if(!Object.hasOwn(media.names,name))return false;
  robot.variant=name;robot.elapsed=0;robot.running=false;robot.mode="ready";media.switchTo(name);updateRobot(0);return true;
 }
 updateRobot(0);
 rootList.push({id:"cfo-robots",name:"Роборуки · кинетические медиа-скульптуры",root:robots,foot:[rw,rd]});
 // Smart city: tangible tokens simulated by clicks on the tabletop. Only synthetic educational networks.
 const city=new THREE.Group();city.position.set(8.7,0,20.0);scene.add(city);
 const cw=5.70,cd=3.45;
 box(city,cw-.12,.66,cd-.12,graphite,0,.33,0);
 box(city,cw,.13,cd,black,0,.75,0);
 box(city,cw-.12,.025,cd-.12,metal,0,.828,0);
 box(city,cw-.34,.038,cd-.34,graphite,0,.86,0);
 for(const x of [-cw/2+.14,cw/2-.14])box(city,.025,.025,cd-.3,cyan,x,.86,0);
 for(const z of [-cd/2+.14,cd/2-.14])box(city,cw-.3,.025,.025,cyan,0,.86,z);
 const node=(i,j)=>j*6+i, pos=id=>V(-2.28+(id%6)*.912,.916,-1.27+Math.floor(id/6)*.635);
 const edges=[],adj=Array.from({length:30},()=>[]);
 function edge(a,b){const id=edges.length;edges.push({id,a,b});adj[a].push({id,to:b});adj[b].push({id,to:a});}
 for(let j=0;j<5;j++)for(let i=0;i<6;i++){if(i<5)edge(node(i,j),node(i+1,j));if(j<4)edge(node(i,j),node(i,j+1));}
 const road=mat(0x202830,.89,.02), pavement=mat(0x666c70,.79,.05), park=mat(0x496044,.87,.02), tree=mat(0x557852,.82,.02);
 const lightLine=mat(0xc5cbd1,.5,.1,0xa0b0b0,.3);
 for(let j=0;j<4;j++)for(let i=0;i<5;i++){
  const x=-2.28+(i+.5)*.912,z=-1.27+(j+.5)*.635;
  box(city,.71,.022,.43,pavement,x,.894,z);
  if((i*3+j*5)%9===0){box(city,.53,.024,.32,park,x,.917,z);for(let n=0;n<3;n++)sphere(city,.055,tree,x-.18+n*.18,.984,z);continue;}
  const h=.10+((i*13+j*7)%7)*.043;
  box(city,.31,h,.23,(i+j)%3===0?pale:white,x-.13,.917+h/2,z-.025);
  box(city,.26,h*.55,.18,(i+j)%4===0?glass:white,x+.16,.917+h*.275,z+.08);
  if(h>.25){box(city,.29,.012,.20,glass,x-.13,.929+h,z-.025);}
 }
 const layers=[
 {id:"road",name:"Транспорт",color:0x50cde6,hex:"#50cde6",source:0,targets:[17,29]},
 {id:"power",name:"Электричество",color:0xf9cd57,hex:"#f9cd57",source:5,targets:[6,24]},
 {id:"water",name:"Вода",color:0x628bff,hex:"#628bff",source:24,targets:[4,17]},
 {id:"heat",name:"Тепло",color:0xff9b54,hex:"#ff9b54",source:29,targets:[2,12]},
 {id:"data",name:"Связь",color:0xc38bff,hex:"#c38bff",source:12,targets:[5,27]}];
 const levels={easy:{label:"Знакомство",budget:4,time:60},normal:{label:"Команда",budget:7,time:75},hard:{label:"Вызов",budget:10,time:90}};
 const state={layer:"road",blocked:new Map(),paths:[],served:10,initialServed:10,rerouted:0,round:0,remaining:75,playing:false,finished:false,changes:0,level:"normal",budget:7,duration:75,peakLoss:0,disruptionTime:0};
 const blockedMat=mat(0xe5514f,.37,.12,0xda3333,1.25),blockTop=mat(0xf2eee3,.58,.02);
 const markers=[],edgeTargets=[],flowMeshes=[];
 for(const e of edges){
  const a=pos(e.a),b=pos(e.b),mid=a.clone().lerp(b,.5),d=b.clone().sub(a);
  const horizontal=Math.abs(d.x)>.1;
  box(city,horizontal?d.length():.16,.014,horizontal?.16:d.length(),road,mid.x,.902,mid.z);
  // Long click targets on the street; red physical token rendered when blocked.
  const target=box(city,horizontal?d.length()*.78:.14,.016,horizontal?.14:d.length()*.78,road,mid.x,.924,mid.z);
  target.userData.cfoCityEdge=e.id;edgeTargets.push(target);
  const token=new THREE.Group();token.position.set(mid.x,.935,mid.z);
  box(token,.095,.105,.208,blockedMat,0,.055,0);box(token,.11,.016,.224,blockTop,0,.008,0);
  for(const zz of [-.077,-.026,.026,.077])box(token,.097,.106,.024,blockTop,0,.056,zz);
  if(!horizontal)token.rotation.y=Math.PI/2;
  const ring=new THREE.Mesh(new THREE.TorusGeometry(.105,.012,8,24),new THREE.MeshBasicMaterial({color:0xff6759}));ring.rotation.x=-Math.PI/2;ring.position.y=.018;token.add(ring);
  token.visible=false;city.add(token);markers.push(token);
 }
 const routeGroup=new THREE.Group();city.add(routeGroup);
 const vehicles=[];
 for(let i=0;i<10;i++){const l=layers[Math.floor(i/2)],m=mat(l.color,.36,.15,l.color,.7);const o=box(city,.075,.039,.037,m);o.visible=false;vehicles.push(o);}
 const monitor=textFace(city,4.35,.8,label("ГОРОД ПРОТИВ ИИ","10 участников · 5 сетей · 60 секунд","#66e9d8"),0,1.37,-1.57);
 box(city,4.40,.85,.07,black,0,1.37,-1.63);
 const badges=[];
 for(let i=0;i<10;i++){const l=layers[Math.floor(i/2)],x=-2.34+(i%5)*1.17,z=i<5?1.50:-1.50;const m=mat(l.color,.47,.12,l.color,.45);const o=box(city,.42,.015,.11,m,x,.889,z);o.userData.nonPhysical=true;badges.push(o);}
 function shortest(start,end,blocked){
  const prev=new Int16Array(30).fill(-1),q=[start];prev[start]=start;
  for(let k=0;k<q.length;k++){const a=q[k];if(a===end)break;for(const e of adj[a])if(prev[e.to]===-1&&!blocked.has(e.id)){prev[e.to]=a;q.push(e.to);}}
  if(prev[end]===-1)return [];
  const path=[];for(let n=end;;n=prev[n]){path.push(n);if(n===start)break;}return path.reverse();
 }
 const baseline=layers.flatMap(l=>l.targets.map(t=>shortest(l.source,t,new Set())));
 let traffic=null;
 const routeMats=layers.map(l=>mat(l.color,.38,.08,l.color,1.25));
 const rerouteMats=layers.map(l=>mat(l.color,.31,.05,l.color,2.7));
 const pulses=[];for(let i=0;i<30;i++){const l=layers[Math.floor(i/6)];const o=box(city,.055,.034,.055,new THREE.MeshBasicMaterial({color:l.color}));o.castShadow=false;o.visible=false;pulses.push(o);}
 const outageMats=layers.map(l=>new THREE.MeshBasicMaterial({color:0xff654b}));
 const endpointRings=[];for(const l of layers)for(const id of l.targets){const p=pos(id);const o=new THREE.Mesh(new THREE.TorusGeometry(.066,.010,6,20),new THREE.MeshBasicMaterial({color:l.color}));o.position.copy(p);o.position.y=.957;o.rotation.x=-Math.PI/2;city.add(o);endpointRings.push(o);}
 function recompute(){
  state.paths=[];state.served=0;state.rerouted=0;state.initialServed=0;
  let index=0;
  for(const l of layers){const blocked=new Set([...state.blocked].filter(([k,v])=>v===l.id).map(([k])=>k));
   for(const target of l.targets){
    const base=baseline[index++],path=shortest(l.source,target,blocked);
    const broken=base.some((n,i)=>i>0&&adj[base[i-1]].some(e=>e.to===n&&blocked.has(e.id)));
    if(!broken)state.initialServed++;if(path.length){state.served++;if(broken)state.rerouted++;}
    state.paths.push({layer:l.id,path,base,broken});
   }
  }
  while(routeGroup.children.length){const o=routeGroup.children[0];routeGroup.remove(o);o.geometry.dispose();}
  const rendered=new Set();
  for(const p of state.paths){const li=layers.findIndex(l=>l.id===p.layer),offset=(li-2)*.025;
   for(let i=1;i<p.path.length;i++){
    const a=pos(p.path[i-1]),b=pos(p.path[i]);const key=p.layer+":"+Math.min(p.path[i-1],p.path[i])+":"+Math.max(p.path[i-1],p.path[i]);if(rendered.has(key))continue;rendered.add(key);
    const mid=a.clone().lerp(b,.5),horizontal=Math.abs(a.x-b.x)>.1;
    const r=box(routeGroup,horizontal?Math.abs(a.x-b.x):.025,.012,horizontal?.025:Math.abs(a.z-b.z),(p.broken?rerouteMats:routeMats)[li],mid.x+(horizontal?0:offset),.941,mid.z+(horizontal?offset:0));r.castShadow=false;
   }
  }
  for(let i=0;i<markers.length;i++)markers[i].visible=state.blocked.has(i);
  state.peakLoss=Math.max(state.peakLoss,10-state.served);
  state.paths.forEach((p,i)=>{endpointRings[i].material.color.setHex(p.path.length?layers[Math.floor(i/2)].color:0xff564e);});
  if(traffic)traffic.setBlocked([...state.blocked].filter(([id,layer])=>layer==="road").map(([id])=>id));
  paintCity();return state;
 }
 function paintCity(){
  const {g,c,t}=monitor;g.fillStyle="#101b25";g.fillRect(0,0,1024,512);g.fillStyle="#60eddd";g.fillRect(0,0,12,512);
  if(traffic&&traffic.state.view==="traffic"){
   const t0=traffic.report(),f=t0.fixed,a=t0.adaptive;
   g.fillStyle="#eaf7f7";g.font="bold 47px Arial";g.fillText("ГОРОД ПРОТИВ ИИ · ДВИЖЕНИЕ",40,60);
   g.font="26px Arial";g.fillStyle="#b9cfd9";g.fillText("Одинаковые поступления: "+t0.demand+" машин · "+Math.floor(t0.elapsed)+"/60 с",40,112);
   g.fillStyle=traffic.state.controller==="fixed"?"#324b52":"#20313b";g.fillRect(40,150,454,225);
   g.fillStyle=traffic.state.controller==="adaptive"?"#28574e":"#20313b";g.fillRect(530,150,454,225);
   for(const [x,title,v,col] of [[60,"ОБЫЧНЫЕ ФАЗЫ",f,"#f1bd86"],[550,"АДАПТИВНЫЕ ФАЗЫ",a,"#83ead0"]]){
    g.font="bold 27px Arial";g.fillStyle="#eaf2f3";g.fillText(title,x,188);
    g.font="bold 67px Arial";g.fillStyle=col;g.fillText(v.average.toFixed(1)+" с",x,270);
    g.font="23px Arial";g.fillStyle="#bccfd3";g.fillText("накопленное ожидание / машину",x,305);
    g.fillText("Доехали: "+v.done+" · очередь: "+v.queued,x,346);
   }
   g.fillStyle="#a5d9d2";g.font="27px Arial";g.fillText(traffic.state.actor?traffic.state.actor+" · "+traffic.state.phase:traffic.state.phase,40,423);
   g.fillStyle="#b0c1c6";g.font="22px Arial";g.fillText("Учебная модель · сравнение на одном горизонте",40,470);t.needsUpdate=true;return;
  }
  g.fillStyle="#eaf7f7";g.font="bold 54px Arial";g.fillText("ГОРОД ПРОТИВ ИИ",40,72);
  g.font="32px Arial";g.fillStyle="#c1d5de";g.fillText("Условная модель городских сетей",40,120);
  g.fillStyle="#95aeb9";g.font="29px Arial";g.fillText("БЛОКИ",40,208);g.fillText("ДО ПЕРЕСЧЁТА",285,208);g.fillText("ПОСЛЕ",685,208);
  g.font="bold 76px Arial";g.fillStyle="#fff";g.fillText(state.blocked.size+"/"+state.budget,40,299);g.fillStyle="#f3a59f";g.fillText(state.initialServed+"/10",285,299);g.fillStyle="#61ecd6";g.fillText(state.served+"/10",685,299);
  g.font="30px Arial";g.fillStyle="#a7c7ce";g.fillText("Обходов: "+state.rerouted+"  ·  "+levels[state.level].label,40,370);
  g.font="27px Arial";g.fillText(state.finished?(state.served===10?"ФИНАЛ · все услуги доступны":"ФИНАЛ · нарушено услуг: "+(10-state.served)):"Перестройка сети — учебный алгоритм",40,438);t.needsUpdate=true;
 }
 function setLayer(id){if(layers.some(l=>l.id===id)){state.layer=id;traffic?.setView(id==="road"?"traffic":"networks");}}
 function toggleBlock(id){
  if(!Number.isInteger(id)||!edges[id])return false;
  if(state.finished)return false;
  if(state.blocked.has(id)){state.blocked.delete(id);}
  else {if(state.blocked.size>=state.budget)return false;state.blocked.set(id,state.layer);}
  state.changes++;recompute();return true;
 }
 function resetCity(){state.blocked.clear();state.remaining=state.duration;state.playing=false;state.finished=false;state.changes=0;state.peakLoss=0;state.disruptionTime=0;recompute();traffic?.reset([]);}
 function setLevel(id){if(!Object.hasOwn(levels,id))return false;state.level=id;state.budget=levels[id].budget;state.duration=levels[id].time;resetCity();return true;}
 function startCity(){resetCity();state.playing=true;state.round++;}
 let tick=0;
 function updateCity(dt){
  tick+=dt;
  traffic?.update(dt);const net=!traffic||traffic.state.view==="networks";routeGroup.visible=net;endpointRings.forEach(o=>o.visible=net);
  if(state.playing){state.disruptionTime+=(10-state.served)*dt;state.remaining=Math.max(0,state.remaining-dt);if(state.remaining<=0){state.playing=false;state.finished=true;paintCity();}}
  for(let i=0;i<markers.length;i++)if(markers[i].visible)markers[i].children.at(-1).scale.setScalar(1+.15*Math.sin(tick*5+i));
  for(let i=0;i<pulses.length;i++){const path=state.paths[Math.floor(i/3)]?.path||[],o=pulses[i];o.visible=net&&path.length>1;if(!o.visible)continue;const f=(tick*1.3+(i%3)*(path.length-1)/3)%(path.length-1),k=Math.floor(f);o.position.copy(pos(path[k])).lerp(pos(path[k+1]),f-k);o.position.y=.968;const scale=state.paths[Math.floor(i/3)].broken?1.35:1;o.scale.setScalar(scale);}
  for(let i=0;i<state.paths.length;i++){
   const p=state.paths[i].path,o=vehicles[i];o.visible=net&&p.length>=2;if(!o.visible)continue;
   const f=(tick*.8+i*.27)%(p.length-1),k=Math.floor(f),a=pos(p[k]),b=pos(p[k+1]);o.position.copy(a).lerp(b,f-k);o.position.y=.964;o.rotation.y=Math.abs(a.x-b.x)>.1?0:Math.PI/2;
  }
 }
 traffic=createTraffic(THREE,city,edges,adj,pos,shortest,paintCity);
 recompute();rootList.push({id:"cfo-city",name:"Умный город · город против ИИ",root:city,foot:[cw,cd]});
 return {rootList,city:{root:city,state,layers,edges,edgeTargets,markers,traffic,shortest,toggleBlock,setLayer,setLevel,levels,start:startCity,reset:resetCity,update:updateCity},robot:{root:robots,state:robot,media,setVariant,start:()=>{robot.elapsed=0;robot.running=true;robot.mode="show";},stop:()=>{robot.running=false;robot.mode="paused";},reset:()=>{robot.elapsed=0;robot.running=false;robot.mode="ready";updateRobot(0);},update:updateRobot},update:dt=>{updateRobot(dt);updateCity(dt);}};
}
