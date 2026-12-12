/* Synthetic traffic demonstration for FAZA CFO. Original teaching model.
 * Both controllers receive the same deterministic arrival schedule and blocked-road graph.
 * Fixed phase and queue-sensitive phase are compared over the same simulated time.
 * This is not a real traffic forecast or a trained AI model. */
export function createTraffic(THREE,root,edges,adj,pos,shortest,onChange){
 const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
 const mat=(color,roughness=.45,metalness=.1,emissive=0,emissiveIntensity=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness,emissive,emissiveIntensity});
 const group=new THREE.Group();group.name="Traffic · moving miniature vehicles";root.add(group);
 const bodyGeo=new THREE.BoxGeometry(1,1,1);
 function box(p,w,h,d,m,x=0,y=0,z=0){const o=new THREE.Mesh(bodyGeo,m);o.scale.set(w,h,d);o.position.set(x,y,z);o.castShadow=false;o.receiveShadow=true;p.add(o);return o;}
 const asphalt=mat(0x13282c,.74,.02),lane=mat(0x438f83,.52,.06,0x236f58,.35),line=mat(0xc8d7ce,.64,.04),dark=mat(0x17272d,.42,.3),amber=mat(0xf19a49,.45,.12,0xc94e10,.25);
 const red=mat(0x8c2928,.4,.06,0xff3224,1.7),green=mat(0x165740,.4,.08,0x5bffc0,1.35);
 const nodes=Array.from({length:adj.length},(_,i)=>pos(i));
 const edgeLengths=new Map(),edgesByPair=new Map();
 for(const e of edges){
  const a=nodes[e.a],b=nodes[e.b],len=a.distanceTo(b),horizontal=Math.abs(a.x-b.x)>.1,mid=a.clone().lerp(b,.5);
  edgeLengths.set(e.id,len);edgesByPair.set(e.a+":"+e.b,e.id);edgesByPair.set(e.b+":"+e.a,e.id);
  // Slightly wider dark surface and two green painted lane borders, like the source's street grid.
  box(group,horizontal?len:.177,.006,horizontal?.177:len,asphalt,mid.x,.934,mid.z);
  for(const off of [-.066,.066])box(group,horizontal?len-.035:.010,.004,horizontal?.010:len-.035,lane,mid.x+(horizontal?0:off),.939,mid.z+(horizontal?off:0));
  const n=Math.max(2,Math.floor(len/.15));
  for(let i=0;i<n;i++){const f=(i+.5)/n,p=a.clone().lerp(b,f);box(group,horizontal?.055:.006,.003,horizontal?.006:.055,line,p.x,.939,p.z);}
 }
 const signals=[];
 for(let i=0;i<nodes.length;i++){
  const p=nodes[i];box(group,.184,.007,.184,asphalt,p.x,.939,p.z);
  const x1=box(group,.035,.013,.028,green,p.x-.096,.950,p.z-.092);
  const x2=box(group,.035,.013,.028,green,p.x+.096,.950,p.z+.092);
  const z1=box(group,.028,.013,.035,red,p.x+.092,.950,p.z-.096);
  const z2=box(group,.028,.013,.035,red,p.x-.092,.950,p.z+.096);
  signals.push([x1,x2,z1,z2]);
 }
 const CAP=160;
 function instances(g,m){const o=new THREE.InstancedMesh(g,m,CAP);o.instanceMatrix.setUsage(THREE.DynamicDrawUsage);o.frustumCulled=false;o.count=0;o.castShadow=false;o.receiveShadow=true;group.add(o);return o;}
 const cars=instances(new THREE.BoxGeometry(.083,.030,.037),mat(0xffffff,.35,.1));
 const roof=instances(new THREE.BoxGeometry(.043,.024,.032),mat(0x293f4d,.25,.24));
 const lights=instances(new THREE.BoxGeometry(.009,.010,.030),new THREE.MeshBasicMaterial({color:0xffe6bc,toneMapped:false}));
 const paint=[0xecefe9,0xc5d5dc,0xf5c4a0,0xcc5448,0xf9d369,0x75b5c3].map(c=>new THREE.Color(c));
 const blank=new THREE.Object3D();
 // A physical-style console at the near edge; the guest touches an accessible reader
 // rather than stretching an arm across the whole tabletop.
 const dock=new THREE.Group();dock.position.set(0,1.10,1.63);root.add(dock);
 box(dock,.92,.19,.17,dark,0,-.105,0);
 const reader=box(dock,.31,.015,.145,amber,-.20,.012,0);
 const button=box(dock,.24,.018,.13,green,.20,.013,0);
 reader.userData.cityConsole="block";button.userData.cityConsole="adaptive";
 const panel=document.createElement("canvas");panel.width=1024;panel.height=112;
 const cg=panel.getContext("2d");cg.fillStyle="#172b32";cg.fillRect(0,0,1024,112);cg.font="bold 44px Arial";cg.fillStyle="#ffcc9e";cg.fillText("БЛОК",88,73);cg.fillStyle="#a5efcd";cg.fillText("АДАПТИВНЫЕ ФАЗЫ",465,73);
 const texture=new THREE.CanvasTexture(panel);texture.colorSpace=THREE.SRGBColorSpace;
 const label=new THREE.Mesh(new THREE.PlaneGeometry(.90,.098),new THREE.MeshBasicMaterial({map:texture,toneMapped:false}));label.rotation.x=-Math.PI/2;label.position.set(0,.019,-.108);dock.add(label);
 const barrier=new THREE.Group();barrier.name="Avatar obstacle token";root.add(barrier);barrier.visible=false;barrier.userData.nonPhysical=true;
 box(barrier,.20,.095,.095,amber,0,.0475,0);
 for(let i=0;i<4;i++){const o=box(barrier,.025,.096,.096,line,-.075+i*.05,.048,0);o.rotation.z=-.22;}
 box(barrier,.23,.016,.12,dark,0,.008,0);
 const state={view:"traffic",controller:"fixed",elapsed:0,demand:0,phase:"Свободное движение",blockKey:"",demo:"",actor:"",demoStage:"idle"};
 const horizon=60,step=.10,spacing=.112,speed=.38;
 // Uneven demand is intentional: it demonstrates why green time can be reassigned.
 const od=[[12,17],[12,17],[6,11],[18,23],[0,29],[17,12],[24,4],[12,29],[5,24],[6,23],[29,0],[12,11]];
 const schedule=Array.from({length:144},(_,i)=>({id:i,t:.18+i*.414,pair:od[i%od.length]}));
 let blocked=new Set(),fixed,adaptive,acc=0,paintAt=-1;
 function newSim(adapt){
  return {adapt,t:0,arrived:0,done:0,wait:0,pending:[],vehicles:[],phase:nodes.map((_,i)=>({axis:(Math.floor(i/6)+i%6)%2,age:adapt?2:0,reserve:0,clear:0})),next:0,reroutes:0,transfers:0};
 }
 function pathInfo(path,k){const a=path[k],b=path[k+1],id=edgesByPair.get(a+":"+b);return {a,b,id,len:edgeLengths.get(id),key:a+":"+b,axis:Math.abs(nodes[a].x-nodes[b].x)>.1?0:1};}
 function arrival(s,event){
  const [a,b]=event.pair,base=shortest(a,b,new Set()),path=shortest(a,b,blocked);
  const rerouted=base.length&&base.some((n,i)=>i>0&&blocked.has(edgesByPair.get(base[i-1]+":"+n)));
  if(rerouted&&path.length)s.reroutes++;
  s.pending.push({id:event.id,path,k:0,s:0});s.arrived++;
 }
 function tick(s,dt){
  s.t=Math.min(horizon,s.t+dt);
  while(s.next<schedule.length&&schedule[s.next].t<=s.t+1e-8)arrival(s,schedule[s.next++]);
  const lanes=new Map(),queues=nodes.map(()=>[0,0]);
  for(const car of s.vehicles){
   const e=pathInfo(car.path,car.k);if(!lanes.has(e.key))lanes.set(e.key,[]);lanes.get(e.key).push(car);
   if(car.s>e.len-.42)queues[e.b][e.axis]++;
  }
  for(const a of lanes.values())a.sort((a,b)=>b.s-a.s);
  for(let i=0;i<nodes.length;i++){
   const p=s.phase[i];p.reserve=Math.max(0,p.reserve-dt);p.clear=Math.max(0,p.clear-dt);p.age+=dt;
   if(!s.adapt){const axis=Math.floor((s.t+(i%6)*.65+Math.floor(i/6)*.31)/4.3)%2;if(axis!==p.axis){p.axis=axis;p.age=0;p.clear=.3;}}
   else{const [q0,q1]=queues[i],q=[q0,q1];if(p.age>=1.8&&q[1-p.axis]>0&&(q[p.axis]===0||q[1-p.axis]>q[p.axis]*1.3||p.age>7.0)){p.axis=1-p.axis;p.age=0;p.clear=.3;}}
  }
  const done=new Set(),moved=new Set();
  for(const [key,list] of lanes){
   // Process downstream vehicles before followers; no car is updated twice after a lane transfer.
   let leader=Infinity;
   for(const car of [...list]){
    if(moved.has(car)||done.has(car)){leader=Math.min(leader,car.s);continue;}
    const e=pathInfo(car.path,car.k),stop=e.len-.047,old=car.s;
    const target=Math.max(old,Math.min(stop,leader-spacing,old+speed*dt));
    car.s=target;moved.add(car);
    let transfer=false;
    if(car.s>=stop-.0001&&leader===Infinity){
     const isLast=car.k===car.path.length-2,signal=s.phase[e.b];
     if(isLast){done.add(car);s.done++;transfer=true;}
     else if(signal.axis===e.axis&&signal.clear<=0&&signal.reserve<=0){
      const next=pathInfo(car.path,car.k+1);let dst=lanes.get(next.key);
      if(!dst){dst=[];lanes.set(next.key,dst);}
      const free=dst.every(c=>done.has(c)||c.s>=spacing+.012);
      if(free){car.k++;car.s=.012;dst.push(car);signal.reserve=.18;s.transfers++;transfer=true;}
     }
    }
    const progress=transfer?speed*dt:Math.max(0,car.s-old);
    car.waiting=!transfer&&progress<speed*dt*.5;if(progress<speed*dt-.001)s.wait+=dt*(1-progress/(speed*dt));
    if(!transfer)leader=car.s;
   }
  }
  if(done.size)s.vehicles=s.vehicles.filter(c=>!done.has(c));
  // Rebuild occupancy after transfers; queue outside the network if entry lane is full.
  const entry=new Map();
  for(const car of s.vehicles){const key=pathInfo(car.path,car.k).key;entry.set(key,Math.min(entry.get(key)??Infinity,car.s));}
  const pending=[];
  for(const car of s.pending){
   if(car.path.length<2){pending.push(car);continue;}
   const e=pathInfo(car.path,0);if((entry.get(e.key)??Infinity)>=spacing+.012){car.s=.012;s.vehicles.push(car);entry.set(e.key,.012);}else pending.push(car);
  }
  s.pending=pending;s.wait+=pending.length*dt;
 }
 function snapshot(s){
  const q=s.vehicles.reduce((n,car)=>n+(car.waiting?1:0),s.pending.length);
  return {arrived:s.arrived,done:s.done,active:s.vehicles.length,pending:s.pending.length,queued:q,wait:Math.round(s.wait),average:s.arrived?Math.round(s.wait/s.arrived*10)/10:0,reroutes:s.reroutes,transfers:s.transfers};
 }
 function report(){return {elapsed:Math.round(state.elapsed*10)/10,demand:fixed.arrived,blocked:[...blocked],fixed:snapshot(fixed),adaptive:snapshot(adaptive),view:state.view,controller:state.controller,phase:state.phase,demoStage:state.demoStage,actor:state.actor};}
 function render(){
  group.visible=state.view==="traffic";dock.visible=state.view==="traffic";
  if(!group.visible)return;
  const s=state.controller==="adaptive"?adaptive:fixed;
  for(let i=0;i<signals.length;i++){const phase=s.phase[i].clear>0?-1:s.phase[i].axis,ss=signals[i];ss[0].material=ss[1].material=phase===0?green:red;ss[2].material=ss[3].material=phase===1?green:red;}
  const count=Math.min(CAP,s.vehicles.length);cars.count=roof.count=lights.count=count;
  for(let i=0;i<count;i++){
   const car=s.vehicles[i],e=pathInfo(car.path,car.k),a=nodes[e.a],b=nodes[e.b],dir=b.clone().sub(a).normalize(),p=a.clone().lerp(b,car.s/e.len);
   p.x+=dir.z*.039;p.z-=dir.x*.039;
   const yaw=Math.atan2(-dir.z,dir.x);
   blank.rotation.set(0,yaw,0);blank.scale.set(1,1,1);
   blank.position.set(p.x,.962,p.z);blank.updateMatrix();cars.setMatrixAt(i,blank.matrix);cars.setColorAt(i,paint[car.id%paint.length]);
   blank.position.set(p.x-dir.x*.008,.983,p.z-dir.z*.008);blank.updateMatrix();roof.setMatrixAt(i,blank.matrix);
   blank.position.set(p.x+dir.x*.042,.963,p.z+dir.z*.042);blank.updateMatrix();lights.setMatrixAt(i,blank.matrix);
  }
  cars.instanceMatrix.needsUpdate=roof.instanceMatrix.needsUpdate=lights.instanceMatrix.needsUpdate=true;
  if(cars.instanceColor)cars.instanceColor.needsUpdate=true;
  button.material=state.controller==="adaptive"?green:amber;
 }
 function reset(ids=[...blocked]){
  blocked=new Set(ids);state.blockKey=[...blocked].sort((a,b)=>a-b).join(",");
  fixed=newSim(false);adaptive=newSim(true);acc=0;paintAt=-1;state.elapsed=0;state.demand=0;
  render();onChange?.();
 }
 function setBlocked(ids){const key=[...ids].sort((a,b)=>a-b).join(",");if(key!==state.blockKey)reset(ids);}
 function setView(view){if(!["traffic","networks"].includes(view))return false;state.view=view;render();onChange?.();return true;}
 function setController(controller){if(!["fixed","adaptive"].includes(controller))return false;state.controller=controller;render();onChange?.();return true;}
 function update(dt){
  acc+=Math.max(0,dt);
  while(acc+1e-8>=step&&fixed.t<horizon-1e-6){tick(fixed,step);tick(adaptive,step);acc=Math.max(0,acc-step);}
  if(fixed.t>=horizon-1e-6)acc=0;
  state.elapsed=fixed.t;state.demand=fixed.arrived;render();
  if(Math.floor(state.elapsed*2)!==paintAt){paintAt=Math.floor(state.elapsed*2);onChange?.();}
 }
 function audit(seconds=60){reset([...blocked]);update(seconds);const r=report(),bad=[];for(const sim of [fixed,adaptive]){
  const list=new Map();for(const car of sim.vehicles){const e=pathInfo(car.path,car.k);if(blocked.has(e.id))bad.push("blocked");if(!list.has(e.key))list.set(e.key,[]);list.get(e.key).push(car.s);}
  for(const a of list.values()){a.sort((a,b)=>a-b);for(let i=1;i<a.length;i++)if(a[i]-a[i-1]<spacing-.00001)bad.push("headway");}
  if(sim.arrived!==sim.done+sim.vehicles.length+sim.pending.length)bad.push("conservation");
 }return {...r,issues:bad};}
 reset([]);
 return {state,group,dock,reader,button,barrier,cars,signals,report,reset,setBlocked,setView,setController,update,audit,consoleTargets:[reader,button]};
}
