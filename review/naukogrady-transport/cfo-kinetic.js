
/* Three interchangeable virtual media sculptures. Shared, continuous texture atlas.
   These are artistic visualizations, not actuator programs or fabrication drawings. */
export function createMediaSystem(THREE){
 const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
 const shell=new THREE.MeshPhysicalMaterial({color:0x20262d,roughness:.36,metalness:.65,clearcoat:.32});
 const trim=new THREE.MeshStandardMaterial({color:0xa1abb1,roughness:.25,metalness:.72});
 const canvas=document.createElement("canvas");canvas.width=1536;canvas.height=1024;
 const ctx=canvas.getContext("2d");const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
 const panelMaterial=new THREE.MeshBasicMaterial({map:tex,side:THREE.FrontSide});
 const names={modules:"01 · Пространственный пазл 3D",portal:"02 · Портал",ribbon:"03 · Грань"};
 const descriptions={modules:"30 кубических модулей · две глубинные плоскости · разный контур в каждом слое",portal:"Две полудуги · кольцо из 12 сегментов",ribbon:"Шесть граней · ломаная пространственная лента"};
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
 // Artistic reconstruction from the reference video: two different voxel silhouettes,
 // not an extrusion of one flat silhouette. Each arm carries a connected rigid 3D cluster.
 // Front and rear layer centers are spaced by one cube pitch. Two intentional recesses
 // remain visible even in the joined pose. Dimensions and hidden mounts are conceptual.
 const cell=.52,refOrigin=.52,refW=4*cell,layerZ=[.19,-.33],cube=.506;
 const refPattern=[["AAAB","AAB.","A.BB","AABB"],["AABB","ABBB","AAAB","AABB"]];
 const refBodies=[];
 const rearPanel=panelMaterial.clone();rearPanel.color.setRGB(.86,.91,1);
 function refVolume(g,side){
  const key=side<0?"A":"B";
  const own=(l,r,c)=>l>=0&&l<2&&r>=0&&r<4&&c>=0&&c<4&&refPattern[l][r][c]===key;
  const solids=[],voxels=[],faces=[];
  function solid(w,h,d,x,y,z,material=shell){
   const o=box(g,w,h,d,material,x,y,z);o.userData.referenceCollider=true;
   solids.push({center:V(x,y,z),half:V(w/2,h/2,d/2)});return o;
  }
  function display(l,r,c,x,y,z,rx,ry,rz,gx,gy,axis){
   const geo=new THREE.PlaneGeometry(cube-.004,cube-.004),pos=geo.attributes.position,uv=geo.attributes.uv;
   // A global atlas maps each actual face, with a different soft tint for the deeper row.
   for(let i=0;i<pos.count;i++){
    const u=pos.getX(i),v=pos.getY(i);
    let tx=gx+u,ty=gy+v;
    if(axis==="edge"){tx=gx+(l===0?.14:-.14)+u*.8;ty=gy+v;}
    if(axis==="cap"){tx=gx+u;ty=gy+(l===0?.12:-.12)+v*.8;}
    uv.setXY(i,THREE.MathUtils.clamp((tx+refW/2)/refW,0,1),THREE.MathUtils.clamp((ty+refW/2)/refW,0,1));
   }
   uv.needsUpdate=true;
   const o=mesh(g,geo,l===0?panelMaterial:rearPanel,x,y,z);o.rotation.set(rx,ry,rz);o.castShadow=false;o.receiveShadow=false;
   o.userData.mediaPanel=true;o.userData.refFace=axis;o.userData.refLayer=l;o.userData.refVoxel=[l,r,c];faces.push(o);
  }
  const h=cube/2,skin=h+.0012;
  for(let l=0;l<2;l++)for(let r=0;r<4;r++)for(let c=0;c<4;c++){
   if(!own(l,r,c))continue;
   const gx=(c-1.5)*cell,gy=(1.5-r)*cell,x=gx-side*refOrigin,z=layerZ[l];
   const block=solid(cube,cube,cube,x,gy,z);
   block.userData.refVoxel=[l,r,c];block.userData.refLayer=l;
   // Conservative envelope includes screen surfaces.
   solids[solids.length-1].half.setScalar(skin+.0008);
   voxels.push({l,r,c,object:block});
   if(!own(l-1,r,c))display(l,r,c,x,gy,z+skin,0,0,0,gx,gy,"front");
   if(!own(l+1,r,c))display(l,r,c,x,gy,z-skin,0,Math.PI,0,gx,gy,"rear");
   if(!own(l,r,c-1))display(l,r,c,x-skin,gy,z,0,-Math.PI/2,0,gx,gy,"edge");
   if(!own(l,r,c+1))display(l,r,c,x+skin,gy,z,0,Math.PI/2,0,gx,gy,"edge");
   if(!own(l,r-1,c))display(l,r,c,x,gy+skin,z,-Math.PI/2,0,0,gx,gy,"cap");
   if(!own(l,r+1,c))display(l,r,c,x,gy-skin,z,Math.PI/2,0,0,gx,gy,"cap");
  }
  // Common rear frame couples the actual rear row to the wrist. The small gaps
  // between media cubes are panel joints, not separate free-flying components.
  solid(.46,1.08,.100,0,0,-.647,trim);
  // Narrow standoffs terminate inside rear cells owned by this wrist only.
  for(const [r,c] of (side<0?[[1,0],[2,1]]:[[1,2],[2,3]])){
   const x=(c-1.5)*cell-side*refOrigin,y=(1.5-r)*cell;
   solid(.12,.12,.050,x*.72,y,-.605,trim);
  }
  solid(.30,.34,.11,0,0,-.732,shell);
  const flange=mesh(g,new THREE.CylinderGeometry(.17,.17,.06,32),trim,0,0,-.812);flange.rotation.x=Math.PI/2;
  solids.push({center:V(0,0,-.812),half:V(.17,.17,.03)});
  for(const a of [-1,1])for(const b of [-1,1]){
   const bolt=mesh(g,new THREE.CylinderGeometry(.018,.018,.018,12),shell,a*.105,b*.105,-.849);bolt.rotation.x=Math.PI/2;
  }
  solids.push({center:V(0,0,-.849),half:V(.13,.13,.01)});
  refBodies.push({side,solids,voxels,faces});
 }
 function depthAudit(){
  const out=[];
  for(const body of refBodies){
   const cells=body.voxels.map(v=>({layer:v.l,row:v.r,col:v.c,center:v.object.position.toArray(),dimensions:v.object.geometry.parameters}));
   const seen=new Set(),keys=new Set(cells.map(v=>[v.layer,v.row,v.col].join(","))),pending=[cells[0]];
   while(pending.length){
    const c=pending.pop(),id=[c.layer,c.row,c.col].join(",");if(seen.has(id))continue;seen.add(id);
    for(const [dl,dr,dc] of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]){
     const key=[c.layer+dl,c.row+dr,c.col+dc].join(",");
     if(keys.has(key)&&!seen.has(key))pending.push({layer:c.layer+dl,row:c.row+dr,col:c.col+dc});
    }
   }
   const fronts=body.faces.filter(f=>f.userData.refFace==="front"),depths=[...new Set(fronts.map(f=>f.position.z.toFixed(5)))].map(Number).sort((a,b)=>a-b);
   out.push({side:body.side,modules:cells.length,layers:[0,1].map(l=>cells.filter(c=>c.layer===l).length),frontPlanes:depths,connected:seen.size===cells.length,frontFaces:fronts.length,faceCount:body.faces.length,cells});
  }
  return out;
 }
 function make(parent,side){
  const holder=new THREE.Group();parent.add(holder);holder.name="WristMedia_"+side;
  const groups={};
  for(const name of Object.keys(names)){
   const g=new THREE.Group();g.name=names[name]+" "+side;holder.add(g);groups[name]=g;
   if(name==="modules"){
    refVolume(g,side);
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
   if(name!=="modules"){
   box(g,.26,.28,.28,shell,0,0,-.36);
   const mount=mesh(g,new THREE.CylinderGeometry(.145,.145,.05,28),trim,0,0,-.515);mount.rotation.x=Math.PI/2;
   for(const a of [-1,1])for(const b of [-1,1]){const bolt=mesh(g,new THREE.CylinderGeometry(.018,.018,.018,12),shell,a*.10,b*.10,-.546);bolt.rotation.x=Math.PI/2;}
   }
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
 function referencePaint(t){
  const w=canvas.width,h=canvas.height,phase=t/44;
  const hue=0.5+0.5*Math.sin(t*.43),bright=.5+.5*Math.sin(t*.75);
  const grd=ctx.createLinearGradient(0,0,w,h);
  grd.addColorStop(0,bright>.87?"#f8f2f5":"#d4c2e8");grd.addColorStop(.54,"#9d89b7");grd.addColorStop(1,"#e5afc6");
  ctx.fillStyle=grd;ctx.fillRect(0,0,w,h);
  // Large pale planar facets, checkerboard details and nested perspective frames.
  const cells=4,cw=w/cells,ch=h/cells;
  for(let j=0;j<cells;j++)for(let i=0;i<cells;i++){
    const x=i*cw,y=j*ch,k=i+4*j,s=(k*7+Math.floor(t*.6))%5;
    ctx.fillStyle=["rgba(255,255,255,.25)","rgba(127,101,151,.17)","rgba(250,193,210,.23)","rgba(187,218,221,.32)","rgba(240,232,248,.42)"][s];
    ctx.fillRect(x,y,cw,ch);
    if((k+Math.floor(t*.24))%4===0){
      const size=Math.min(cw,ch)/5;
      for(let v=0;v<5;v++)for(let u=0;u<5;u++){
       ctx.fillStyle=(u+v)%2?"rgba(255,247,254,.35)":"rgba(126,97,145,.32)";
       ctx.fillRect(x+u*size,y+v*size,size,size);
      }
    }
  }
  const motion=(Math.sin(t*.6)+1)*.5;
  ctx.lineWidth=7;ctx.strokeStyle="rgba(255,247,254,.69)";
  for(let i=0;i<10;i++){
    const m=i*55+18+motion*28;
    ctx.strokeRect(m,m,w-2*m,h-2*m);
  }
  ctx.fillStyle="rgba(221,246,242,.50)";
  ctx.beginPath();ctx.moveTo(w*.44,0);ctx.lineTo(w*.58,0);ctx.lineTo(w*.34,h);ctx.lineTo(w*.25,h);ctx.closePath();ctx.fill();
  if(Math.sin(t*.29)>.60){
    ctx.fillStyle="rgba(35,28,44,.75)";
    ctx.beginPath();ctx.moveTo(w*.64,0);ctx.lineTo(w,h*.32);ctx.lineTo(w*.78,h*.68);ctx.lineTo(w*.48,h*.36);ctx.closePath();ctx.fill();
  }
  tex.needsUpdate=true;
 }
 // Rigorous separating-axis test of two oriented cuboid shells in the show coordinate system.
 function boxAxes(q){return [V(1,0,0).applyQuaternion(q),V(0,1,0).applyQuaternion(q),V(0,0,1).applyQuaternion(q)];}
 function satGap(a,b,pa,pb,qa,qb){
   const aa=boxAxes(qa),bb=boxAxes(qb);
   const ca=a.center.clone().applyQuaternion(qa).add(pa),cb=b.center.clone().applyQuaternion(qb).add(pb),delta=cb.sub(ca);
   const axes=[...aa,...bb];
   for(const u of aa)for(const v of bb){const k=u.clone().cross(v);if(k.lengthSq()>1e-10)axes.push(k.normalize());}
   const ah=a.half.toArray(),bh=b.half.toArray();
   let separation=-Infinity;
   for(const axis of axes){
    const ar=aa.reduce((s,n,i)=>s+Math.abs(axis.dot(n))*ah[i],0),br=bb.reduce((s,n,i)=>s+Math.abs(axis.dot(n))*bh[i],0);
    separation=Math.max(separation,Math.abs(delta.dot(axis))-ar-br);
   }
   return separation;
 }
 function referenceGap(){
  const l=entries.find(e=>e.side<0).holder,r=entries.find(e=>e.side>0).holder;
  let gap=Infinity;const A=refBodies.find(e=>e.side<0).solids,B=refBodies.find(e=>e.side>0).solids;
  for(const a of A)for(const b of B)gap=Math.min(gap,satGap(a,b,l.position,r.position,l.quaternion,r.quaternion));
  return gap;
 }
 function referenceColliders(side){return refBodies.find(e=>e.side===side).solids;}
 let lastPaint=-1;
 function paint(t,variant,joined,force=false){
  const key=variant+":"+Math.floor(t*12)+":"+joined;
  if(!force&&key===lastPaint)return;lastPaint=key;
  if(variant==="modules"){referencePaint(t);return;}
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
 return {names,descriptions,entries,make,finalize,switchTo,bounds,paint,referenceGap,referenceColliders,refOrigin,depthAudit};
}
