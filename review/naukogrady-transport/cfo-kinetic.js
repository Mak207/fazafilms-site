
/* Three interchangeable virtual media sculptures. Shared, continuous texture atlas.
   These are artistic visualizations, not actuator programs or fabrication drawings. */
export function createMediaSystem(THREE){
 const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
 const shell=new THREE.MeshPhysicalMaterial({color:0x20262d,roughness:.36,metalness:.65,clearcoat:.32});
 const trim=new THREE.MeshStandardMaterial({color:0xa1abb1,roughness:.25,metalness:.72});
 const canvas=document.createElement("canvas");canvas.width=1536;canvas.height=1024;
 const ctx=canvas.getContext("2d");const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
 const panelMaterial=new THREE.MeshBasicMaterial({map:tex,side:THREE.FrontSide});
 const names={modules:"01 · Мозаика",portal:"02 · Портал",ribbon:"03 · Грань"};
 const descriptions={modules:"12 ступенчатых медиа-секций · мозаика и единый образ",portal:"Две полудуги · кольцо из 12 сегментов",ribbon:"Шесть граней · ломаная пространственная лента"};
 const entries=[];
 function mesh(parent,g,m,x=0,y=0,z=0){const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=m!==panelMaterial;o.receiveShadow=m!==panelMaterial;parent.add(o);return o;}
 function box(p,w,h,d,m,x=0,y=0,z=0){return mesh(p,new THREE.BoxGeometry(w,h,d),m,x,y,z);}
 function shape(points){const s=new THREE.Shape();points.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.closePath();return s;}
 function plate(p,points,z,depth,side,center,ry=0){
  const g=new THREE.Group();p.add(g);g.rotation.y=ry;
  // Face coordinates share the same atlas in the assembled pose. The extrusion has visible rear construction.
  const sh=shape(points);const body=new THREE.ExtrudeGeometry(sh,{depth,bevelEnabled:true,bevelThickness:.008,bevelSize:.008,bevelSegments:2,steps:1});
  body.translate(0,0,z-depth);mesh(g,body,shell);
  const front=new THREE.ShapeGeometry(sh);front.translate(0,0,z+.009);
  const pos=front.attributes.position,uv=front.attributes.uv;
  for(let i=0;i<pos.count;i++)uv.setXY(i,THREE.MathUtils.clamp((pos.getX(i)+side*center+1.76)/3.52,0,1),THREE.MathUtils.clamp((pos.getY(i)+1.08)/2.16,0,1));uv.needsUpdate=true;
  const f=mesh(g,front,panelMaterial);f.userData.mediaPanel=true;
  const outlinePts=points.map(([x,y])=>V(x,y,z+.012));
  const outline=new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(outlinePts),new THREE.LineBasicMaterial({color:0x637b86,transparent:true,opacity:.85}));g.add(outline);
  return g;
 }
 function rect(x0,x1,y0,y1){return [[x0,y0],[x1,y0],[x1,y1],[x0,y1]];}
 function mirrored(points,side){return side<0?points:points.map(([x,y])=>[-x,-y]).reverse();}
 function arc(r0,r1,a0,a1,cx){
  const p=[];for(let i=0;i<=12;i++){const a=a0+(a1-a0)*i/12;p.push([cx+r1*Math.cos(a),r1*Math.sin(a)]);}
  for(let i=12;i>=0;i--){const a=a0+(a1-a0)*i/12;p.push([cx+r0*Math.cos(a),r0*Math.sin(a)]);}return p;
 }
 function make(parent,side){
  const holder=new THREE.Group();parent.add(holder);holder.name="WristMedia_"+side;
  const groups={};
  for(const name of Object.keys(names)){
   const g=new THREE.Group();g.name=names[name]+" "+side;holder.add(g);groups[name]=g;
   if(name==="modules"){
    // Six different rectangular sections per arm, stepped silhouette, no isolated flying modules.
    const cells=[[-.70,-.06,.30,.78,.13,.20],[-.045,.72,.30,.78,.20,.27],[-.43,.19,-.25,.285,.23,.30],[.205,.72,-.25,.285,.09,.18],[-.72,.02,-.77,-.265,.10,.24],[.035,.72,-.77,-.265,.20,.28]];
    for(const [x0,x1,y0,y1,z,d] of cells)plate(g,mirrored(rect(x0,x1,y0,y1),side),z,d,side,.76);
    box(g,1.30,.105,.17,trim,0,.0,-.17);
    box(g,.16,1.38,.14,shell,0,0,-.18);
   }else if(name==="portal"){
    const cx=-side*.555,a0=side<0?Math.PI/2:-Math.PI/2;
    mesh(g,new THREE.ExtrudeGeometry(shape(arc(.69,1.00,a0,a0+Math.PI,cx)),{depth:.08,bevelEnabled:false}),shell,0,0,-.20);
    for(let i=0;i<6;i++)plate(g,arc(.645,1.065,a0+i*Math.PI/6+.012,a0+(i+1)*Math.PI/6-.012,cx),.08,.19,side,.595);
    // Rear spoke links the wrist to the curved frame; does not obscure the front aperture.
    box(g,.44,.10,.12,trim,0,0,-.21);
   }else{
    for(let i=0;i<3;i++){
     const x=-.74+i*.50,dy=[-.20,.15,-.02][i],w=.465;
     const pts=mirrored([[x,dy-.48],[x+w,dy-.62],[x+w,dy+.53],[x,dy+.68]],side);
     plate(g,pts,[.12,.25,.10][i],.12,side,.80);
     const upper=mirrored(rect(x+.03,x+w-.03,dy+.70,dy+.82),side);
     if(i===1)plate(g,upper,.14,.12,side,.80);
    }
    box(g,1.45,.12,.17,trim,0,0,-.19);
   }
   // A proper rear flange, fixed to the screen holder; the robot wrist is at local -0.52 m.
   box(g,.26,.28,.28,shell,0,0,-.36);
   const mount=mesh(g,new THREE.CylinderGeometry(.145,.145,.05,28),trim,0,0,-.515);mount.rotation.x=Math.PI/2;
   for(const a of [-1,1])for(const b of [-1,1]){const bolt=mesh(g,new THREE.CylinderGeometry(.018,.018,.018,12),shell,a*.10,b*.10,-.546);bolt.rotation.x=Math.PI/2;}
   g.visible=name==="modules";
  }
  entries.push({holder,groups,side});
  return holder;
 }
 const extents={};for(const v of Object.keys(names))extents[v]=null;
 function localBounds(entry,variant){
  const group=entry.groups[variant];group.updateMatrixWorld(true);
  // All children are in holder-local space; the holder is identity at construction.
  const b=new THREE.Box3();
  group.traverse(o=>{if(!o.isMesh)return;if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();const bb=o.geometry.boundingBox.clone();o.updateMatrix();let m=o.matrix.clone();for(let n=o.parent;n&&n!==entry.holder;n=n.parent){n.updateMatrix();m.premultiply(n.matrix);}bb.applyMatrix4(m);b.union(bb);});
  return b;
 }
 function finalize(){for(const entry of entries){entry.bounds=Object.fromEntries(Object.keys(names).map(v=>[v,localBounds(entry,v)]));}}
 function switchTo(variant){for(const e of entries)for(const [id,g] of Object.entries(e.groups))g.visible=id===variant;lastPaint=-1;}
 function bounds(side,variant,roll=0,yaw=0){
  const e=entries.find(e=>e.side===side);
  const b=e.bounds[variant].clone();const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(0,yaw,roll));
  return b.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(q));
 }
 let lastPaint=-1;
 function paint(t,variant,joined,force=false){
  const key=variant+":"+Math.floor(t*12)+":"+joined;
  if(!force&&key===lastPaint)return;lastPaint=key;
  const w=canvas.width,h=canvas.height;
  const accent=variant==="modules"?"#ffc4df":variant==="portal"?"#88ebee":"#c5c6ff";
  const bg=ctx.createLinearGradient(0,h,w,0);bg.addColorStop(0,"#10192e");bg.addColorStop(.45,variant==="modules"?"#6b437d":"#14586c");bg.addColorStop(1,"#19344c");ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
  // Continuous moving grids, luminous waves and geometric shards cross the join seam.
  ctx.strokeStyle="rgba(226,236,255,.18)";ctx.lineWidth=2;
  for(let x=0;x<w;x+=96){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x-180,h);ctx.stroke();}
  for(let y=0;y<h;y+=80){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
  for(let i=0;i<9;i++){
   ctx.beginPath();ctx.strokeStyle=i===4?accent:"rgba(170,220,239,.45)";ctx.lineWidth=i===4?12:3;
   for(let x=0;x<=w;x+=12){const y=h*.53+(i-4)*64+Math.sin(x*.006+t*.8+i*.35)*60; if(!x)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.stroke();
  }
  for(let i=0;i<16;i++){
   const x=(i*163+t*65)%w,y=150+((i*231)%720),s=35+(i%4)*19;
   ctx.fillStyle=i%3===0?accent:"rgba(198,223,248,.24)";
   ctx.beginPath();ctx.moveTo(x,y-s);ctx.lineTo(x+s,y);ctx.lineTo(x,y+s);ctx.lineTo(x-s,y);ctx.closePath();ctx.fill();
  }
  if(variant==="portal"){
   ctx.strokeStyle=accent;ctx.lineWidth=18;ctx.beginPath();ctx.arc(w/2,h/2,385,0,Math.PI*2);ctx.stroke();
  }
  ctx.textAlign="center";ctx.font="bold 80px Arial";ctx.fillStyle="#f5fbff";ctx.fillText(joined?"ЕДИНОЕ ДВИЖЕНИЕ":variant==="modules"?"МОЗАИКА":variant==="portal"?"ПОРТАЛ":"ГРАНЬ",w/2,470);
  ctx.font="40px Arial";ctx.fillStyle=accent;ctx.fillText(joined?"ЧЕЛОВЕК  /  ТЕХНОЛОГИЯ":"СИНХРОНИЗАЦИЯ",w/2,552);ctx.textAlign="left";
  tex.needsUpdate=true;
 }
 return {names,descriptions,entries,make,finalize,switchTo,bounds,paint};
}
