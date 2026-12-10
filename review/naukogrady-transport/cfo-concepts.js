
export function buildCfoConcepts(THREE,scene){
 const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
 const mat=(color,roughness=.45,metalness=.1,emissive=0,emissiveIntensity=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness,emissive,emissiveIntensity});
 const graphite=mat(0x202830,.42,.36), shell=mat(0xc8d1d1,.31,.22), black=mat(0x11151c,.52,.25), metal=mat(0x69767e,.27,.68), cyan=mat(0x53e8d4,.32,.1,0x33b8ae,1.25);
 const white=mat(0xe6e5dd,.7,.04), pale=mat(0x9caab0,.64,.06), glass=mat(0x365966,.24,.45);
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
 const back=textFace(robots,6.85,2.74,label("РОБОТЫ · ДИАЛОГ","Два манипулятора. Одна композиция."),0,1.64,-1.827);
 const railmat=mat(0x85969a,.26,.7);
 for(const x of [-3.48,-1.74,0,1.74,3.48])cyl(robots,.025,.025,.82,railmat,x,.56,1.94,12);
 rod(robots,V(-3.48,.96,1.94),V(3.48,.96,1.94),.019,railmat);
 const screens=[],arms=[];
 const faceMaterials=[];
 function screenCube(parent,side){
  const g=new THREE.Group();parent.add(g);
  box(g,1.06,1.06,1.06,black);
  const display=mat(0xffffff,.5,0);
  const c=document.createElement("canvas");c.width=512;c.height=512;const ctx=c.getContext("2d");
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
  const fm=new THREE.MeshBasicMaterial({map:t});
  for(const [x,y,z,ry,rx] of [[0,0,.536,0,0],[.536,0,0,Math.PI/2,0],[-.536,0,0,-Math.PI/2,0],[0,.536,0,0,-Math.PI/2]]){
   const face=add(g,new THREE.PlaneGeometry(1.02,1.02),fm,x,y,z);face.rotation.set(rx,ry,0);face.castShadow=false;
  }
  for(const a of [-.51,.51])for(const b of [-.51,.51])box(g,.018,.018,1.06,metal,a,b,0);
  screens.push({g,c,ctx,t,side});return g;
 }
 function makeArm(side){
  const x=side*2.52,z=-.36;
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
  const screen=screenCube(root,side);
  arms.push({side,shoulder,upper,lower,a,b,elbow,wrist,sleeveA,sleeveB,motor1,motor2,cable,screen});
 }
 makeArm(-1);makeArm(1);
 function link(mesh,a,b){const d=b.clone().sub(a);mesh.position.copy(a).lerp(b,.5);mesh.scale.y=d.length();mesh.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());}
 const robot={running:false,elapsed:0,phase:0,join:false,progress:0,mode:"ready",arms,screens};
 const smooth=t=>t*t*(3-2*t);
 function solveArm(a,target,roll){
  // target is the center of the held screen; the wrist is located behind the media cube.
  const wrist=target.clone().add(V(0,0,-.60));
  const delta=wrist.clone().sub(a.shoulder);
  let d=delta.length();const min=Math.abs(a.upper-a.lower)+.03,max=a.upper+a.lower-.03;
  if(d<min||d>max){delta.setLength(THREE.MathUtils.clamp(d,min,max));wrist.copy(a.shoulder).add(delta);target.copy(wrist).add(V(0,0,.60));d=delta.length();}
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
  a.screen.position.copy(target);a.screen.rotation.set(0,0,roll);
 }
 function robotTarget(side,t){
  const k=[ [0,1.78,1.73,.46,side*.23],[5,1.53,2.17,.54,side*.42],[12,1.24,2.05,.72,-side*.36],[19,.545,1.97,.80,0],[28,.545,1.97,.80,0],[35,1.50,2.30,.53,side*.38],[44,1.78,1.73,.46,side*.23] ];
  let j=0;while(j<k.length-2&&t>k[j+1][0])j++;
  const p=k[j],q=k[j+1],f=smooth(THREE.MathUtils.clamp((t-p[0])/(q[0]-p[0]),0,1));
  const m=i=>p[i]+(q[i]-p[i])*f;
  return {target:V(side*m(1),m(2),m(3)),roll:m(4)};
 }
 let lastRobotPaint=-1;
 function paintRobot(t,force=false){
  if(!force&&Math.floor(t*12)===lastRobotPaint)return;lastRobotPaint=Math.floor(t*12);
  const joined=t>=19&&t<=28;
  for(const a of screens){
   const g=a.ctx,w=512,h=512;
   const grad=g.createLinearGradient(0,0,512,512);grad.addColorStop(0,"#0c182b");grad.addColorStop(.55,"#174d69");grad.addColorStop(1,"#122a39");g.fillStyle=grad;g.fillRect(0,0,w,h);
   g.lineWidth=2;g.strokeStyle="#4a8f9b";
   for(let i=0;i<12;i++){const y=35+i*42;g.beginPath();for(let x=0;x<=512;x+=8){const xx=x+(a.side===1?512:0),yy=y+13*Math.sin(xx*.015+t*1.7+i*.4);if(x===0)g.moveTo(x,yy);else g.lineTo(x,yy);}g.stroke();}
   if(joined){
    g.strokeStyle="#6ffff0";g.lineWidth=8;g.beginPath();g.arc(a.side===-1?512:0,256,178,-Math.PI,Math.PI);g.stroke();
    g.font="bold 96px Arial";g.fillStyle="#f1ffff";g.textAlign="center";g.fillText(a.side===-1?"ЕДИ":"НЫЙ",256,285);
    g.font="32px Arial";g.fillText(a.side===-1?"СВЯЗЬ":"РЕЗУЛЬТАТ",256,350);
   }else{
    g.strokeStyle="#63e8df";g.lineWidth=5;g.strokeRect(54,54,404,404);g.font="bold 94px Arial";g.fillStyle="#edfaff";g.textAlign="center";g.fillText(a.side===-1?"01":"02",256,287);g.font="32px Arial";g.fillText(a.side===-1?"ДВИЖЕНИЕ":"СИНХРОНИЗАЦИЯ",256,351);
   }
   a.t.needsUpdate=true;
  }
 }
 function updateRobot(dt){
  if(robot.running){robot.elapsed=Math.min(44,robot.elapsed+dt);if(robot.elapsed>=44){robot.running=false;robot.mode="done";}}
  for(const a of arms){const p=robotTarget(a.side,robot.elapsed);solveArm(a,p.target,p.roll);}
  robot.join=robot.elapsed>=19&&robot.elapsed<=28;robot.progress=robot.elapsed/44;paintRobot(robot.elapsed);
 }
 updateRobot(0);
 rootList.push({id:"cfo-robots",name:"Роборуки · экранный дуэт",root:robots,foot:[rw,rd]});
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
 const road=mat(0x121b23,.8,.04), pavement=mat(0x3f5158,.72,.05), park=mat(0x4c7467,.8,.02), tree=mat(0x5c9680,.8,.02);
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
 const state={layer:"road",blocked:new Map(),paths:[],served:10,initialServed:10,rerouted:0,round:0,remaining:60,playing:false,finished:false,changes:0};
 const blockedMat=mat(0xe5514f,.37,.12,0xda3333,.75),blockTop=mat(0xf2eee3,.58,.02);
 const markers=[],edgeTargets=[],flowMeshes=[];
 for(const e of edges){
  const a=pos(e.a),b=pos(e.b),mid=a.clone().lerp(b,.5),d=b.clone().sub(a);
  const horizontal=Math.abs(d.x)>.1;
  box(city,horizontal?d.length():.16,.014,horizontal?.16:d.length(),road,mid.x,.902,mid.z);
  // Long click targets on the street; red physical token rendered when blocked.
  const target=box(city,horizontal?d.length()*.78:.14,.016,horizontal?.14:d.length()*.78,road,mid.x,.924,mid.z);
  target.userData.cfoCityEdge=e.id;edgeTargets.push(target);
  const token=new THREE.Group();token.position.set(mid.x,.935,mid.z);
  box(token,.15,.13,.15,blockedMat,0,.065,0);box(token,.10,.018,.10,blockTop,0,.14,0);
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
 const routeMats=layers.map(l=>mat(l.color,.45,.05,l.color,.72));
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
    const r=box(routeGroup,horizontal?Math.abs(a.x-b.x):.016,.009,horizontal?.016:Math.abs(a.z-b.z),routeMats[li],mid.x+(horizontal?0:offset),.936,mid.z+(horizontal?offset:0));r.castShadow=false;
   }
  }
  for(let i=0;i<markers.length;i++)markers[i].visible=state.blocked.has(i);
  paintCity();return state;
 }
 function paintCity(){
  const {g,c,t}=monitor;g.fillStyle="#101b25";g.fillRect(0,0,1024,512);g.fillStyle="#60eddd";g.fillRect(0,0,12,512);
  g.fillStyle="#eaf7f7";g.font="bold 54px Arial";g.fillText("ГОРОД ПРОТИВ ИИ",40,72);
  g.font="32px Arial";g.fillStyle="#c1d5de";g.fillText("Условная модель городских сетей",40,120);
  g.fillStyle="#95aeb9";g.font="29px Arial";g.fillText("БЛОКИ",40,208);g.fillText("ДО ПЕРЕСЧЁТА",285,208);g.fillText("ПОСЛЕ",685,208);
  g.font="bold 76px Arial";g.fillStyle="#fff";g.fillText(state.blocked.size+"/10",40,299);g.fillStyle="#f3a59f";g.fillText(state.initialServed+"/10",285,299);g.fillStyle="#61ecd6";g.fillText(state.served+"/10",685,299);
  g.font="30px Arial";g.fillStyle="#a7c7ce";g.fillText("Восстановлено маршрутов: "+state.rerouted,40,370);
  g.font="27px Arial";g.fillText("Перестройка сети — учебный алгоритм",40,438);t.needsUpdate=true;
 }
 function setLayer(id){if(layers.some(l=>l.id===id))state.layer=id;}
 function toggleBlock(id){
  if(!Number.isInteger(id)||!edges[id])return false;
  if(state.finished)return false;
  if(state.blocked.has(id)){state.blocked.delete(id);}
  else {if(state.blocked.size>=10)return false;state.blocked.set(id,state.layer);}
  state.changes++;recompute();return true;
 }
 function startCity(){state.blocked.clear();state.remaining=60;state.playing=true;state.finished=false;state.round++;state.changes=0;recompute();}
 function resetCity(){state.blocked.clear();state.remaining=60;state.playing=false;state.finished=false;state.changes=0;recompute();}
 let tick=0;
 function updateCity(dt){
  tick+=dt;
  if(state.playing){state.remaining=Math.max(0,state.remaining-dt);if(state.remaining<=0){state.playing=false;state.finished=true;}}
  for(let i=0;i<state.paths.length;i++){
   const p=state.paths[i].path,o=vehicles[i];o.visible=p.length>=2;if(!o.visible)continue;
   const f=(tick*.8+i*.27)%(p.length-1),k=Math.floor(f),a=pos(p[k]),b=pos(p[k+1]);o.position.copy(a).lerp(b,f-k);o.position.y=.964;o.rotation.y=Math.abs(a.x-b.x)>.1?0:Math.PI/2;
  }
 }
 recompute();rootList.push({id:"cfo-city",name:"Умный город · город против ИИ",root:city,foot:[cw,cd]});
 return {rootList,city:{root:city,state,layers,edges,edgeTargets,markers,shortest,toggleBlock,setLayer,start:startCity,reset:resetCity,update:updateCity},robot:{root:robots,state:robot,start:()=>{robot.elapsed=0;robot.running=true;robot.mode="show";},stop:()=>{robot.running=false;robot.mode="paused";},reset:()=>{robot.elapsed=0;robot.running=false;robot.mode="ready";updateRobot(0);},update:updateRobot},update:dt=>{updateRobot(dt);updateCity(dt);}};
}
