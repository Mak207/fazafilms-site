/* CityScope-inspired original teaching model. No real population or city forecast.
 * Walking paths follow the tabletop street grid, not a straight line through buildings.
 * One .63 m horizontal model cell represents four illustrative walking minutes. */
export function createPlanning(THREE,root,sx,sz,types){
 const services=["school","clinic","park","work"],labels={school:"Школа",clinic:"Клиника",park:"Парк",work:"Работа"};
 const color={school:0x72b8ff,clinic:0xd9a7f6,park:0x85ec99,work:0xf5c071},names=Object.fromEntries(types.map(t=>[t.id,t.name]));
 const group=new THREE.Group();group.name="CityScope · доступность и пешеходы";group.userData.nonPhysical=true;root.add(group);
 const lines=new THREE.Group();group.add(lines);
 const mat=(c)=>new THREE.MeshBasicMaterial({color:c,toneMapped:false});
 const lineMat=Object.fromEntries(services.map(t=>[t,new THREE.MeshBasicMaterial({color:color[t],transparent:true,opacity:.96,depthWrite:false,toneMapped:false})]));
 const outlineMats={good:mat(0x75eeb5),bad:mat(0xff9f64)};
 const marks=[];
 for(let i=0;i<24;i++){
  const pts=[[-.28,-.255],[.28,-.255],[.28,.255],[-.28,.255]].map(([x,z])=>new THREE.Vector3(x,0,z));
  const o=new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineBasicMaterial({color:0x75eeb5,transparent:true,opacity:.95,depthTest:true}));
  o.position.set(sx(i),.981,sz(i));o.visible=false;o.userData.nonPhysical=true;group.add(o);marks.push(o);
 }
 const n=96,blank=new THREE.Object3D(),skin=new THREE.MeshStandardMaterial({color:0xe9c5a5,roughness:.65}),clothes=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.65}),legsMat=new THREE.MeshStandardMaterial({color:0x172b38,roughness:.75});
 function inst(g,m){const o=new THREE.InstancedMesh(g,m,n);o.count=0;o.instanceMatrix.setUsage(THREE.DynamicDrawUsage);o.frustumCulled=false;o.castShadow=false;o.receiveShadow=true;o.userData.nonPhysical=true;group.add(o);return o;}
 const torso=inst(new THREE.CylinderGeometry(.014,.015,.040,8),clothes),head=inst(new THREE.SphereGeometry(.014,8,6),skin),legA=inst(new THREE.BoxGeometry(.010,.034,.010),legsMat),legB=inst(new THREE.BoxGeometry(.010,.034,.010),legsMat);
 let view="all",allRoutes=[],shown=[],clock=0,metrics=null;
 const entrance=i=>[sx(i),sz(i)+.29];
 const len=p=>p.slice(1).reduce((a,b,i)=>a+Math.hypot(b[0]-p[i][0],b[1]-p[i][1]),0);
 function route(a,b){
  const A=entrance(a),B=entrance(b);let pts;
  if(Math.abs(A[1]-B[1])<1e-8)pts=[A,B];
  else{
   let best=Infinity;
   for(let c=0;c<=6;c++){const x=-1.89+c*.63,d=Math.abs(A[0]-x)+Math.abs(A[1]-B[1])+Math.abs(B[0]-x);if(d<best-1e-8){best=d;pts=[A,[x,A[1]],[x,B[1]],B];}}
  }
  return {points:pts.filter((v,i)=>!i||Math.hypot(v[0]-pts[i-1][0],v[1]-pts[i-1][1])>1e-8),length:len(pts)};
 }
 function snapshot(tiles){
  const counts=Object.fromEntries(types.map(t=>[t.id,tiles.filter(x=>x===t.id).length])),homes=tiles.map((t,i)=>t==="home"?i:-1).filter(i=>i>=0);
  const routes=[],per={},coverage={};let total=0,dist=0,reachable=0;
  for(const kind of services){
   const dest=tiles.map((t,i)=>t===kind?i:-1).filter(i=>i>=0);let sum=0,covered=0,found=0;
   for(const a of homes){
    let best=null;for(const b of dest){const r=route(a,b);if(!best||r.length<best.length-1e-8)best={...r,from:a,to:b,kind};}
    if(best){best.minutes=best.length/.63*4;best.covered=best.minutes<=8+1e-7;sum+=best.minutes;found++;if(best.covered)covered++;routes.push(best);dist+=best.length/.63;reachable++;}
   }
   total+=covered;per[kind]=homes.length&&found===homes.length?Math.round(sum/homes.length*10)/10:null;
   coverage[kind]=homes.length?Math.round(100*covered/homes.length):0;
  }
  return {counts,homes:homes.length,jobs:counts.work,access:homes.length?Math.round(100*total/(homes.length*services.length)):0,distance:reachable?Math.round(dist/reachable*10)/10:0,green:Math.round(counts.park/24*100),minutes:per,coverage,routes};
 }
 function rebuild(){
  for(const o of [...lines.children]){lines.remove(o);o.geometry.dispose();}
  shown=[];
  if(!metrics)return;
  // At most one route per home in all-services view, distributed across all four types.
  // Single-service view shows every home, including long walks.
  const homes=[...new Set(allRoutes.map(r=>r.from))];
  if(view==="all"){for(let j=0;j<homes.length;j++){const a=homes[j],options=allRoutes.filter(r=>r.from===a);const k=services[j%services.length];const r=options.find(r=>r.kind===k)||options[0];if(r)shown.push(r);}}
  else if(view!=="access")shown=allRoutes.filter(r=>r.kind===view);
  for(const r of shown){
   const points=r.points;
   for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],x=(a[0]+b[0])/2,z=(a[1]+b[1])/2,length=Math.hypot(a[0]-b[0],a[1]-b[1]);
    const g=new THREE.BoxGeometry(length,.006,.020);
    const o=new THREE.Mesh(g,lineMat[r.kind]);o.position.set(x,.963,z);o.rotation.y=Math.atan2(-(b[1]-a[1]),b[0]-a[0]);o.userData.nonPhysical=true;lines.add(o);
   }
   const end=points.at(-1),o=new THREE.Mesh(new THREE.RingGeometry(.039,.057,20),lineMat[r.kind]);o.rotation.x=-Math.PI/2;o.position.set(end[0],.968,end[1]);o.userData.nonPhysical=true;lines.add(o);
  }
  for(let i=0;i<24;i++){
   const r=allRoutes.filter(r=>r.from===i),o=marks[i];o.visible=metrics.tiles[i]==="home"&&view!=="all";
   const relevant=view==="access"?r:r.filter(x=>x.kind===view);
   const covered=view==="access"?relevant.length===4&&relevant.every(x=>x.covered):relevant.length===1&&relevant[0].covered;
   o.material.color.setHex(covered?0x75eeb5:0xff9f64);
  }
  torso.count=head.count=legA.count=legB.count=Math.min(n,shown.length*2);
  update(0);
 }
 function recompute(tiles){const a=snapshot(tiles);metrics={...a,tiles:[...tiles]};allRoutes=a.routes;rebuild();return a;}
 function setView(v){if(!["all","access",...services].includes(v))return false;view=v;rebuild();return true;}
 function sample(r,t){let d=t*r.length;for(let i=1;i<r.points.length;i++){const a=r.points[i-1],b=r.points[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(d<=l+1e-9||i===r.points.length-1){const f=Math.max(0,Math.min(1,d/l));return {x:a[0]+(b[0]-a[0])*f,z:a[1]+(b[1]-a[1])*f,yaw:Math.atan2(b[0]-a[0],b[1]-a[1])};}d-=l;}return null;}
 function update(dt){clock+=dt;
  for(let i=0;i<torso.count;i++){
   const r=shown[Math.floor(i/2)],p=sample(r,((clock*.095/r.length+i*.371)%1+1)%1);if(!p)continue;
   const phase=clock*8+i*1.6;
   blank.rotation.set(0,p.yaw,0);blank.scale.set(1,1,1);blank.position.set(p.x,1.017,p.z);blank.updateMatrix();torso.setMatrixAt(i,blank.matrix);torso.setColorAt(i,new THREE.Color(color[r.kind]));
   blank.position.set(p.x,1.050,p.z);blank.updateMatrix();head.setMatrixAt(i,blank.matrix);
   for(const [sign,mesh] of [[-1,legA],[1,legB]]){blank.rotation.set(.45*Math.sin(phase)*sign,p.yaw,0,"YXZ");blank.position.set(p.x+sign*Math.cos(p.yaw)*.008,.981,p.z-sign*Math.sin(p.yaw)*.008);blank.updateMatrix();mesh.setMatrixAt(i,blank.matrix);}
  }
  for(const m of [torso,head,legA,legB])m.instanceMatrix.needsUpdate=true;
  if(torso.instanceColor)torso.instanceColor.needsUpdate=true;
 }
 // Two reachable console docks, each fitted inside the table perimeter. Tokens are symbolic blocks.
 const docks=[],token=new THREE.Group();token.visible=false;token.userData.nonPhysical=true;root.add(token);
 const geom=new THREE.BoxGeometry(1,1,1);
 function b(p,w,h,d,m,x,y,z){const o=new THREE.Mesh(geom,m);o.scale.set(w,h,d);o.position.set(x,y,z);o.castShadow=false;o.receiveShadow=true;p.add(o);return o;}
 const metal=new THREE.MeshStandardMaterial({color:0x25343c,metalness:.6,roughness:.35});
 const amber=mat(0xe4c18a);
 const tokenM=new THREE.MeshStandardMaterial({color:0x8db7e7,roughness:.4,metalness:.15});
 b(token,.105,.075,.105,tokenM,0,.0375,0);
 const roof=b(token,.113,.012,.113,metal,0,.080,0);
 for(const x of [-1.05,1.05]){
  const g=new THREE.Group();g.position.set(x,1.10,1.275);root.add(g);g.userData.nonPhysical=true;
  b(g,.65,.19,.24,metal,0,-.105,0);const pad=b(g,.23,.015,.17,amber,0,.008,0);
  const c=document.createElement("canvas");c.width=768;c.height=128;const ctx=c.getContext("2d");ctx.fillStyle="#132b33";ctx.fillRect(0,0,768,128);ctx.font="bold 44px Arial";ctx.fillStyle="#d9eae7";ctx.fillText("МОДУЛЬ  /  ЗАМЕНА",44,80);
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
  const label=new THREE.Mesh(new THREE.PlaneGeometry(.61,.096),new THREE.MeshBasicMaterial({map:tex,toneMapped:false}));label.rotation.x=-Math.PI/2;label.position.set(0,.025,-.065);g.add(label);docks.push({x,z:1.275,pad});
 }
 function tokenType(type){tokenM.color.setHex(types.find(t=>t.id===type)?.color||0xffffff);}
 function audit(tiles){
  const a=snapshot(tiles),issues=[];
  for(const r of a.routes){if(tiles[r.from]!=="home"||tiles[r.to]!==r.kind)issues.push("endpoint");
   for(let j=1;j<r.points.length;j++){const u=r.points[j-1],v=r.points[j];const hor=Math.abs(u[1]-v[1])<1e-7,vert=Math.abs(u[0]-v[0])<1e-7;
    const onStreet=hor&&Math.abs((u[1]+1.16)/.58-Math.round((u[1]+1.16)/.58))<1e-7||vert&&Math.abs((u[0]+1.89)/.63-Math.round((u[0]+1.89)/.63))<1e-7;if(!onStreet)issues.push("street");
   }
  }return {routeCount:a.routes.length,visibleRoutes:shown.length,walkers:torso.count,metrics:{...a,routes:undefined},issues};
 }
 return {recompute,snapshot,setView,update,audit,token,tokenType,docks,labels,names,services,get view(){return view;}};
}
