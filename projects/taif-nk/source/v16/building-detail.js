import * as T from 'three'

// Presentation fixtures follow measured source facade edges. They do not assert
// the real building's window schedule, interior use, or ventilation equipment.
const UP=new T.Vector3(0,1,0),identity=new T.Quaternion(),PRECISION=.15
const quant=v=>Math.round(v/PRECISION),vertexKey=v=>`${quant(v.x)},${quant(v.y)},${quant(v.z)}`
const buildingClass=o=>['building','closed_building'].includes(o.userData?.classification)
function allowed(o,model){
 for(let p=o;p;p=p.parent){
  if(!p.visible||p.userData?.render_default===false||p.userData?.presentationOnly||p.userData?.classification==='photo_matched_compound')return false
  if(p===model)break
 }
 return true
}
function inside(x,z,polygon){
 let yes=false
 for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
  const a=polygon[i],b=polygon[j]
  if((a.z>z)!==(b.z>z)&&x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x)yes=!yes
 }
 return yes
}
function roofPolygon(edges){
 if(edges.length<3||edges.length>32)return null
 const y=edges[0].a.y
 if(edges.some(e=>Math.abs(e.a.y-y)>.18||Math.abs(e.b.y-y)>.18))return null
 const nodes=new Map()
 for(const e of edges)for(const [a,b]of [[e.a,e.b],[e.b,e.a]]){
  const k=vertexKey(a);if(!nodes.has(k))nodes.set(k,{v:a,neighbors:[]})
  nodes.get(k).neighbors.push(vertexKey(b))
 }
 if([...nodes.values()].some(n=>n.neighbors.length!==2))return null
 const start=nodes.keys().next().value,poly=[];let current=start,previous=''
 for(let i=0;i<nodes.size;i++){
  const node=nodes.get(current);if(!node)return null;poly.push(node.v)
  const next=node.neighbors.find(n=>n!==previous);previous=current;current=next
  if(current===start)return poly.length===nodes.size?poly:null
 }
 return null
}
export function enhanceBuildings(model){
 if(model.userData.buildingDetailV15)return model.userData.buildingDetailV15
 model.updateWorldMatrix(true,true)
 const inverse=new T.Matrix4().copy(model.matrixWorld).invert(),groups=[]
 model.traverse(o=>{if(buildingClass(o)&&allowed(o,model))groups.push(o)})
 const stats={buildings:0,facades:0,panelJoints:0,windows:0,doors:0,roofVents:0,parapets:0,instances:0,drawCalls:0,presentationOnly:true,placement:'Visible vertical source-mesh triangle edges; no AABB facade assumption'}
 const detail=new T.Group();detail.name='Building presentation fixtures v15';detail.userData.presentationOnly=true;detail.raycast=()=>{};model.add(detail)
 const materials={
  joint:new T.MeshStandardMaterial({color:0x7d8988,roughness:.88,metalness:.02}),
  frame:new T.MeshStandardMaterial({color:0x697b7d,roughness:.52,metalness:.5}),
  glass:new T.MeshStandardMaterial({color:0x263e48,roughness:.28,metalness:.25,envMapIntensity:.7}),
  paint:new T.MeshStandardMaterial({color:0x58756b,roughness:.65,metalness:.1})
 }
 const geometries={box:new T.BoxGeometry(1,1,1),cylinder:new T.CylinderGeometry(1,1,1,10)},batches=new Map(),tmp=new T.Object3D(),basis=new T.Matrix4()
 let instanceOwner=null
 function add(shape,material,position,scale,quaternion=identity){
  tmp.position.copy(position);tmp.scale.set(...scale);tmp.quaternion.copy(quaternion);tmp.updateMatrix()
  const matrix=new T.Matrix4().multiplyMatrices(inverse,tmp.matrix),key=shape+'|'+material
  if(!batches.has(key))batches.set(key,[]);batches.get(key).push({matrix,owner:instanceOwner,visible:true});stats.instances++
 }
 const globalEdges=new Set(),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),ab=new T.Vector3(),ac=new T.Vector3(),normal=new T.Vector3(),normalMatrix=new T.Matrix3()
 for(const group of groups){
  instanceOwner=group
  const bounds=new T.Box3().setFromObject(group),height=bounds.max.y-bounds.min.y,center=bounds.getCenter(new T.Vector3())
  if(!Number.isFinite(height)||height<3||height>80)continue
  const found=new Map();let hasWindows=false,hasDoors=false
  group.traverse(mesh=>{
   if(!mesh.isMesh||mesh.isInstancedMesh||!allowed(mesh,model))return
   const names=[mesh.name,...(Array.isArray(mesh.material)?mesh.material:[mesh.material]).map(m=>m?.name||'')].join(' ')
   if(/window|glaz|glass|окн|стекл/i.test(names))hasWindows=true
   if(/door|ворот|двер/i.test(names))hasDoors=true
   const p=mesh.geometry?.attributes.position,index=mesh.geometry?.index,n=mesh.geometry?.attributes.normal;if(!p)return
   normalMatrix.getNormalMatrix(mesh.matrixWorld)
   const count=index?index.count:p.count
   for(let j=0;j<count;j+=3){
    const ia=index?index.getX(j):j,ib=index?index.getX(j+1):j+1,ic=index?index.getX(j+2):j+2
    a.fromBufferAttribute(p,ia).applyMatrix4(mesh.matrixWorld);b.fromBufferAttribute(p,ib).applyMatrix4(mesh.matrixWorld);c.fromBufferAttribute(p,ic).applyMatrix4(mesh.matrixWorld)
    const low=Math.min(a.y,b.y,c.y),high=Math.max(a.y,b.y,c.y)
    if(high-low<height*.4)continue
    normal.crossVectors(ab.subVectors(b,a),ac.subVectors(c,a)).normalize()
    if(Math.abs(normal.y)>.15)continue
    if(n){normal.fromBufferAttribute(n,ia).applyMatrix3(normalMatrix).normalize();if(Math.abs(normal.y)>.15)continue}
    const points=[a,b,c].sort((u,v)=>v.y-u.y)
    if(Math.abs(points[0].y-points[1].y)>Math.max(.06,height*.004))continue
    const v0=points[0],v1=points[1],length=v0.distanceTo(v1)
    if(length<6||length>350)continue
    const key=[vertexKey(v0),vertexKey(v1)].sort().join('|');if(found.has(key))continue
    const outward=normal.clone();outward.y=0;outward.normalize()
    if(!n&&outward.dot(v0.clone().add(v1).multiplyScalar(.5).sub(center))<0)outward.negate()
    found.set(key,{a:v0.clone(),b:v1.clone(),bottom:low,length,normal:outward,key})
   }
  })
  const edges=[...found.values()].sort((u,v)=>v.length-u.length);if(!edges.length)continue
  let touched=false,doorAdded=false
  for(const e of edges){
   if(globalEdges.has(e.key))continue;globalEdges.add(e.key);touched=true;stats.facades++
   const tangent=e.b.clone().sub(e.a);tangent.y=0;tangent.normalize()
   // Proper oriented facade basis: horizontal, vertical, outward. The
   // source edge direction controls placement, including rotated buildings.
   const right=new T.Vector3().crossVectors(UP,e.normal).normalize();basis.makeBasis(right,UP,e.normal)
   const q=new T.Quaternion().setFromRotationMatrix(basis)
   const point=(u,y,offset=.055)=>e.a.clone().addScaledVector(tangent,u).setY(y).addScaledVector(e.normal,offset)
   const top=e.a.y,bottom=e.bottom,h=top-bottom,L=e.length
   add('box','frame',point(L/2,top+.085,.02),[L+.10,.17,.42],q);stats.parapets++
   add('box','frame',point(L/2,top-.17,.25),[L,.17,.18],q)
   add('box','joint',point(L/2,bottom+.14,.035),[L,.28,.12],q)
   const divisions=Math.min(32,Math.max(2,Math.round(L/6))),module=L/divisions
   for(let i=1;i<divisions;i++){add('box','joint',point(i*module,bottom+h/2),[.055,h-.25,.065],q);stats.panelJoints++}
   if(h>7){add('box','joint',point(L/2,bottom+h*.48),[L,.055,.06],q);stats.panelJoints++}
   for(const u of L>22?[.32,L-.32]:[L-.32])add('cylinder','frame',point(u,bottom+h/2,.32),[.085,h-.35,.085])
   if(!hasWindows){
    const rows=h>11?[.31,.68]:[.63],ww=Math.min(2.4,module*.56),wh=Math.min(1.35,h*.18)
    for(const fraction of rows)for(let i=0;i<divisions;i++){
     const u=(i+.5)*module,y=bottom+h*fraction
     if(u<1.6||u>L-1.6)continue
     add('box','glass',point(u,y,.08),[ww,wh,.065],q)
     for(const sign of [-1,1]){
      add('box','frame',point(u+sign*(ww+.09)/2,y,.13),[.09,wh+.18,.13],q)
      add('box','frame',point(u,y+sign*(wh+.09)/2,.13),[ww+.18,.09,.13],q)
     }
     add('box','frame',point(u,y,.135),[.065,wh,.12],q);stats.windows++
    }
   }
   if(!hasDoors&&!doorAdded&&L>10){
    const u=Math.min(L-2.2,module*.5),dh=Math.min(3.0,h*.48),dw=1.8
    add('box','paint',point(u,bottom+dh/2,.10),[dw,dh,.12],q)
    for(const sign of [-1,1])add('box','frame',point(u+sign*.96,bottom+dh/2,.16),[.12,dh+.12,.14],q)
    add('box','frame',point(u,bottom+dh+.06,.16),[2.04,.12,.14],q)
    add('box','frame',point(u+.55,bottom+dh*.48,.20),[.07,.27,.12],q);stats.doors++;doorAdded=true
   }
  }
  if(touched)stats.buildings++
  // Only a closed, level source-edge loop permits a roof fixture. Test every
  // curb corner inside that exact polygon; otherwise deliberately omit vents.
  const polygon=roofPolygon(edges)
  if(polygon&&touched){
   let twiceArea=0,cx=0,cz=0
   for(let i=0;i<polygon.length;i++){const u=polygon[i],v=polygon[(i+1)%polygon.length],cross=u.x*v.z-v.x*u.z;twiceArea+=cross;cx+=(u.x+v.x)*cross;cz+=(u.z+v.z)*cross}
   if(Math.abs(twiceArea)>80){
    cx/=3*twiceArea;cz/=3*twiceArea
    if([[-1,-1],[-1,1],[1,-1],[1,1]].every(([x,z])=>inside(cx+x,cz+z,polygon))){
     const y=polygon[0].y
     add('box','frame',new T.Vector3(cx,y+.20,cz),[1.6,.4,1.3])
     add('box','paint',new T.Vector3(cx,y+.65,cz),[1.1,.5,.9])
     add('box','frame',new T.Vector3(cx,y+.96,cz),[1.55,.14,1.3]);stats.roofVents++
    }
   }
  }
 }
 const visibilityBatches=[],hiddenMatrix=new T.Matrix4(),zeroScale=new T.Vector3(0,0,0)
 for(const [key,records]of batches){
  const [shape,material]=key.split('|'),mesh=new T.InstancedMesh(geometries[shape],materials[material],records.length)
  records.forEach((record,i)=>mesh.setMatrixAt(i,record.matrix));mesh.instanceMatrix.needsUpdate=true
  // Compute once from the complete building detail. Hiding an owner must never
  // shrink culling bounds and prevent its restored instances from reappearing.
  mesh.computeBoundingSphere();mesh.computeBoundingBox()
  visibilityBatches.push({mesh,records,fullSphere:mesh.boundingSphere.clone(),fullBox:mesh.boundingBox.clone()})
  mesh.name='Building_fixture_'+key.replace('|','_');mesh.userData.presentationOnly=true;mesh.userData.nonPickable=true;mesh.raycast=()=>{};mesh.castShadow=true;mesh.receiveShadow=true;detail.add(mesh);stats.drawCalls++
 }
 model.userData.syncBuildingDetails=()=>{
  const ownerStates=new Map();let changedInstances=0,changedBatches=0
  function ownerVisible(owner){
   if(ownerStates.has(owner))return ownerStates.get(owner)
   let visible=true
   for(let p=owner;p;p=p.parent)if(p.visible===false){visible=false;break}
   ownerStates.set(owner,visible);return visible
  }
  for(const batch of visibilityBatches){
   const {mesh,records,fullSphere,fullBox}=batch;let changed=false
   for(let i=0;i<records.length;i++){
    const record=records[i],visible=ownerVisible(record.owner)
    if(visible===record.visible)continue
    mesh.setMatrixAt(i,visible?record.matrix:hiddenMatrix.copy(record.matrix).scale(zeroScale))
    record.visible=visible;changed=true;changedInstances++
   }
   if(changed){
    mesh.instanceMatrix.needsUpdate=true;changedBatches++
    mesh.boundingSphere.copy(fullSphere);mesh.boundingBox.copy(fullBox)
   }
  }
  return {changedInstances,changedBatches}
 }
 model.userData.syncBuildingDetails()
 if(stats.drawCalls>12)throw new Error('Building detail draw-call budget exceeded')
 model.userData.buildingDetailV15=stats;return stats
}
