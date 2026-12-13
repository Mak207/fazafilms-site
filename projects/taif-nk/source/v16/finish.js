import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {fontString} from './typography.js'

// One deterministic surface texture serves every apparatus. Colour continues to
// identify the teaching flows; finish variation belongs to the physical casing.
let finishTexture, dialTexture, hardwareMaterials, daylightTexture, contactTexture
function surfaceGrain(){
 if(finishTexture)return finishTexture
 const size=256,data=new Uint8Array(size*size*4)
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=(y*size+x)*4
  const v=190+10*Math.sin(y*1.27)+5*Math.sin(y*11.1+x*.07)+3*Math.sin(x*5.7+y*2.9)
  data[i]=data[i+1]=data[i+2]=v;data[i+3]=255
 }
 finishTexture=new T.DataTexture(data,size,size)
 finishTexture.wrapS=finishTexture.wrapT=T.RepeatWrapping
 finishTexture.repeat.set(2,5);finishTexture.minFilter=T.LinearMipmapLinearFilter;finishTexture.magFilter=T.LinearFilter
 finishTexture.generateMipmaps=true;finishTexture.anisotropy=4;finishTexture.needsUpdate=true
 return finishTexture
}
export function daylightBackground(){
 if(daylightTexture)return daylightTexture
 const c=document.createElement('canvas');c.width=32;c.height=512
 const x=c.getContext('2d'),g=x.createLinearGradient(0,0,0,512)
 g.addColorStop(0,'#aebfc6');g.addColorStop(.58,'#cad2cf');g.addColorStop(1,'#859393')
 x.fillStyle=g;x.fillRect(0,0,32,512)
 daylightTexture=new T.CanvasTexture(c);daylightTexture.colorSpace=T.SRGBColorSpace
 return daylightTexture
}
export function finishes(){
 const grain=surfaceGrain()
 const metal=new T.MeshPhysicalMaterial({color:0xaeb9bd,metalness:.9,roughness:.40,anisotropy:.18,anisotropyRotation:Math.PI*.5,roughnessMap:grain,bumpMap:grain,bumpScale:.006,side:T.DoubleSide})
 const paint=new T.MeshStandardMaterial({color:0x54746f,metalness:.09,roughness:.58,roughnessMap:grain})
 return {metal,paint,grain}
}
export function teachingShadowLight(light,scene){
 light.castShadow=true;light.shadow.mapSize.set(2048,2048)
 light.position.set(-12,20,14);light.target.position.set(0,-1,-5);scene.add(light.target)
 Object.assign(light.shadow.camera,{left:-22,right:22,top:21,bottom:-21,near:.5,far:90})
 light.shadow.camera.updateProjectionMatrix();light.shadow.bias=-.00015;light.shadow.normalBias=.035
 return light
}
export function renderTeachingScene(renderer,scene,camera){
 renderer.shadowMap.enabled=true;renderer.shadowMap.autoUpdate=false
 const key=scene.uuid+'|'+(scene.userData.shadowKey||'')
 if(renderer.__taifTeachingShadowKey!==key){renderer.shadowMap.needsUpdate=true;renderer.__taifTeachingShadowKey=key}
 renderer.render(scene,camera)
}
function contactShadow(parent,width,depth,groundY,cx=0,cz=0){
 if(!contactTexture){
  const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),g=x.createRadialGradient(64,64,5,64,64,63)
  g.addColorStop(0,'rgba(24,28,26,.42)');g.addColorStop(.52,'rgba(24,28,26,.22)');g.addColorStop(1,'rgba(24,28,26,0)')
  x.fillStyle=g;x.fillRect(0,0,128,128);contactTexture=new T.CanvasTexture(c)
 }
 const mesh=new T.Mesh(new T.PlaneGeometry(width,depth),new T.MeshBasicMaterial({map:contactTexture,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}))
 mesh.name='Equipment_contact_shadow';mesh.rotation.x=-Math.PI/2;mesh.position.set(cx,groundY+.075,cz);parent.add(mesh)
}
function hardwareFinish(){
 if(hardwareMaterials)return hardwareMaterials
 const {metal,paint,grain}=finishes()
 hardwareMaterials={metal,paint,
  steel:new T.MeshStandardMaterial({color:0x667277,metalness:.65,roughness:.57,roughnessMap:grain}),
  dark:new T.MeshStandardMaterial({color:0x333e42,metalness:.55,roughness:.61}),
  concrete:new T.MeshStandardMaterial({color:0x979c96,metalness:0,roughness:.91,bumpMap:grain,bumpScale:.013}),
  safety:new T.MeshStandardMaterial({color:0xc2aa67,metalness:.12,roughness:.6}),
  insulation:new T.MeshStandardMaterial({color:0xbfc4c1,metalness:.7,roughness:.58,roughnessMap:grain})}
 return hardwareMaterials
}
// All fittings are authored once, then merged by material. No per-frame detail
// construction; many bolts, grating bars and guardrails require only a few draws.
function hardwareBatch(parent,name){
 const group=new T.Group();group.name=name;parent.add(group)
 const buckets=new Map(),tmp=new T.Object3D(),up=new T.Vector3(0,1,0)
 function put(geometry,material,p=[0,0,0],rotation=[0,0,0]){
  tmp.position.set(...p);tmp.rotation.set(...rotation);tmp.scale.set(1,1,1);tmp.updateMatrix()
  geometry.applyMatrix4(tmp.matrix)
  if(!buckets.has(material))buckets.set(material,[])
  buckets.get(material).push(geometry)
 }
 function bar(a,b,width,depth,material){
  const start=new T.Vector3(...a),end=new T.Vector3(...b),dir=end.sub(start)
  const geometry=new T.BoxGeometry(width,dir.length(),depth)
  tmp.position.copy(start).addScaledVector(dir,.5);tmp.quaternion.setFromUnitVectors(up,dir.normalize());tmp.scale.set(1,1,1);tmp.updateMatrix()
  geometry.applyMatrix4(tmp.matrix)
  if(!buckets.has(material))buckets.set(material,[])
  buckets.get(material).push(geometry)
 }
 function tube(a,b,r,material,sides=12){
  const start=new T.Vector3(...a),end=new T.Vector3(...b),dir=end.sub(start)
  const geometry=new T.CylinderGeometry(r,r,dir.length(),sides)
  tmp.position.copy(start).addScaledVector(dir,.5);tmp.quaternion.setFromUnitVectors(up,dir.normalize());tmp.scale.set(1,1,1);tmp.updateMatrix()
  geometry.applyMatrix4(tmp.matrix)
  if(!buckets.has(material))buckets.set(material,[])
  buckets.get(material).push(geometry)
 }
 function finish(){
  let triangles=0
  for(const [material,geometries] of buckets){
   const geometry=mergeGeometries(geometries,false)
   for(const g of geometries)g.dispose()
   if(!geometry)throw new Error('Apparatus detail geometry could not be merged')
   geometry.computeBoundingSphere()
   const mesh=new T.Mesh(geometry,material);mesh.castShadow=false;mesh.receiveShadow=true;group.add(mesh)
   triangles+=(geometry.index?.count||geometry.attributes.position.count)/3
  }
  group.userData.detailStats={batches:group.children.length,triangles}
  return group
 }
 return {group,put,bar,tube,finish}
}
function gaugeFace(){
 if(dialTexture)return dialTexture
 const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d')
 x.fillStyle='#e7e8df';x.fillRect(0,0,128,128);x.translate(64,64)
 x.strokeStyle='#465154';x.lineWidth=2
 for(let i=0;i<17;i++){const a=(.77+i*1.46/16)*Math.PI;x.beginPath();x.moveTo(Math.cos(a)*43,Math.sin(a)*43);x.lineTo(Math.cos(a)*(i%4?37:33),Math.sin(a)*(i%4?37:33));x.stroke()}
 x.strokeStyle='#6b3930';x.lineWidth=3;x.beginPath();x.moveTo(6,7);x.lineTo(-22,-29);x.stroke()
 x.fillStyle='#465154';x.beginPath();x.arc(0,0,5,0,Math.PI*2);x.fill()
 dialTexture=new T.CanvasTexture(c);dialTexture.colorSpace=T.SRGBColorSpace
 return dialTexture
}
export function addServiceSkid(parent,{width=3,depth=2.7,topY=-3,groundY=-4.47,center=[0,0,0]}={}){
 const m=hardwareFinish(),b=hardwareBatch(parent,'Equipment_support_and_anchors')
 const [cx,cy,cz]=center,gy=groundY-cy,ty=topY-cy
 contactShadow(b.group,width*1.6,depth*1.7,gy,cx,cz)
 for(const x of [-width*.39,width*.39])for(const z of [-depth*.35,depth*.35]){
  b.put(new T.BoxGeometry(.61,.24,.64),m.concrete,[cx+x,gy+.12,cz+z])
  b.put(new T.BoxGeometry(.4,.055,.43),m.steel,[cx+x,gy+.267,cz+z])
  const upper=Math.max(gy+.29,ty-.08)
  b.put(new T.BoxGeometry(.13,upper-gy-.27,.13),m.steel,[cx+x,(upper+gy+.27)/2,cz+z])
  for(const dx of [-.135,.135])for(const dz of [-.14,.14])b.put(new T.CylinderGeometry(.024,.024,.10,6),m.dark,[cx+x+dx,gy+.31,cz+z+dz])
 }
 for(const z of [-depth*.35,depth*.35])b.put(new T.BoxGeometry(width,.18,.13),m.steel,[cx,ty-.09,cz+z])
 for(const x of [-width*.39,width*.39])b.put(new T.BoxGeometry(.13,.18,depth),m.steel,[cx+x,ty-.09,cz])
 if(ty-gy>.8)for(const z of [-depth*.35,depth*.35]){
  b.bar([cx-width*.39,gy+.32,cz+z],[cx+width*.39,ty-.15,cz+z],.052,.065,m.steel)
 }
 return b.finish()
}
export function addVesselHardware(parent,{radius=1,height=4,baseY=-height/2-.985,groundY=baseY-.28,platform=true,ladder=true,foundation=true,insulation=true}={}){
 const m=hardwareFinish(),b=hardwareBatch(parent,'Vessel_service_hardware'),r=radius,h=height,pi=Math.PI
 // Rear shell seams do not cross the moving front cutaway or its flow labels.
 if(insulation){
  for(let y=-h/2+.45;y<h/2-.2;y+=.92)b.put(new T.TorusGeometry(r+.015,.014,5,56,2*pi-2.42),m.insulation,[0,y,0],[pi/2,0,pi/2+1.21])
  for(const a of [2.05,3.14,4.23]){
   const x=(r+.014)*Math.sin(a),z=(r+.014)*Math.cos(a)
   b.tube([x,-h/2+.12,z],[x,h/2-.12,z],.012,m.dark,8)
   for(let y=-h/2+.3;y<h/2;y+=.45)b.put(new T.SphereGeometry(.021,6,4),m.metal,[x,y,z])
  }
 }
 const deckY=h/2-.42,outer=r+.64,inner=r+.07
 if(platform){
  for(let rr=inner;rr<=outer+.01;rr+=.095){const g=new T.TorusGeometry(rr,.012,4,44,pi);g.rotateX(-pi/2);b.put(g,m.steel,[0,deckY,0])}
  // Radial grating has actual gaps; edge beams and braces carry the deck.
  for(let i=0;i<=31;i++){const a=i*pi/31;b.bar([inner*Math.cos(a),deckY,-inner*Math.sin(a)],[outer*Math.cos(a),deckY,-outer*Math.sin(a)],.019,.032,m.metal)}
  for(const y of [deckY-.06,deckY+.48,deckY+.99]){
   const g=new T.TorusGeometry(outer,y===deckY-.06?.055:.023,6,40,pi);g.rotateX(-pi/2);b.put(g,y===deckY-.06?m.steel:m.safety,[0,y,0])
  }
  for(let i=0;i<=9;i++){const a=i*pi/9,x=outer*Math.cos(a),z=-outer*Math.sin(a);b.tube([x,deckY,z],[x,deckY+1.02,z],.026,m.steel)}
  for(const sign of [-1,1]){
   b.bar([sign*r,deckY-.75,-.10],[sign*outer,deckY-.08,-.10],.055,.065,m.steel)
   b.bar([sign*r*.6,deckY-.65,-r*.68],[sign*outer*.6,deckY-.08,-outer*.8],.05,.065,m.steel)
  }
 }
 if(ladder){
  const lx=-r-.47,lz=.12,bottom=baseY+.12,top=deckY+.88
  for(const x of [lx-.18,lx+.18])b.bar([x,bottom,lz],[x,top,lz],.04,.055,m.steel)
  for(let y=bottom+.18;y<deckY+.12;y+=.25)b.tube([lx-.19,y,lz],[lx+.19,y,lz],.017,m.metal)
  for(let y=bottom+.48;y<deckY;y+=1.2)for(const x of [lx-.18,lx+.18])b.bar([x,y,lz],[Math.max(-r+.04,x+.34),y,lz],.035,.035,m.steel)
  if(h>3.1){
   for(let y=bottom+1.45;y<deckY+.65;y+=.82){const g=new T.TorusGeometry(.38,.019,6,26,pi*1.55);g.rotateX(-pi/2);b.put(g,m.safety,[lx,y,lz+.12],[0,-pi*.27,0])}
   for(const a of [.2,.82,1.44,2.06,2.68]){const x=lx+.38*Math.cos(a),z=lz+.12+.38*Math.sin(a);b.bar([x,bottom+1.45,z],[x,deckY+.61,z],.018,.024,m.steel)}
  }
 }
 if(foundation){
  contactShadow(b.group,r*4.8,r*4.1,groundY)
  const d=baseY-groundY
  if(d<.58){
   b.put(new T.CylinderGeometry(r*1.2,r*1.24,Math.max(.16,d),48),m.concrete,[0,groundY+Math.max(.16,d)/2,0])
   for(let i=0;i<12;i++){const a=i*pi/6;b.put(new T.CylinderGeometry(.027,.027,.12,6),m.dark,[r*1.1*Math.cos(a),baseY+.04,r*1.1*Math.sin(a)])}
  }else addServiceSkid(b.group,{width:r*2.7,depth:r*2.35,topY:baseY,groundY})
 }
 return b.finish()
}
export function addPipeHardware(parent,ports,{radius=.09,handwheel=true,gauge=true}={}){
 const m=hardwareFinish(),b=hardwareBatch(parent,'Pipe_flanges_valves_instruments'),pi=Math.PI
 const axis=new T.Vector3(0,1,0)
 for(const [index,port] of ports.entries()){
  const p=new T.Vector3(...port.position),direction=new T.Vector3(...(port.direction||[1,0,0])).normalize(),r=port.radius||radius
  const u=Math.abs(direction.y)>.9?new T.Vector3(1,0,0):new T.Vector3(0,1,0),v=new T.Vector3().crossVectors(direction,u).normalize();u.crossVectors(v,direction).normalize()
  const orient=new T.Quaternion().setFromUnitVectors(axis,direction)
  function part(geometry,mat,offset=0){geometry.applyQuaternion(orient);b.put(geometry,mat,p.clone().addScaledVector(direction,offset).toArray())}
  part(new T.CylinderGeometry(r*1.12,r*1.12,.34,24),m.metal)
  for(const side of [-1,1]){
   part(new T.CylinderGeometry(r*1.9,r*1.9,.05,28),m.metal,side*.12)
   part(new T.CylinderGeometry(r*1.65,r*1.65,.018,28),m.dark,side*.15)
   for(let i=0;i<8;i++){const a=i*pi/4,q=p.clone().addScaledVector(direction,side*.162).addScaledVector(u,r*1.5*Math.cos(a)).addScaledVector(v,r*1.5*Math.sin(a));const g=new T.CylinderGeometry(.024,.024,.055,6);g.applyQuaternion(orient);b.put(g,m.dark,q.toArray())}
  }
  if(handwheel&&index===0){
   b.put(new T.SphereGeometry(r*1.43,18,12),m.steel,p.toArray())
   b.tube(p.clone().add(new T.Vector3(0,r,0)).toArray(),p.clone().add(new T.Vector3(0,.39,0)).toArray(),.025,m.metal)
   const wheel=p.clone().add(new T.Vector3(0,.42,0));b.put(new T.TorusGeometry(.19,.019,6,24),m.safety,wheel.toArray(),[pi/2,0,0])
   for(let i=0;i<3;i++){const a=i*pi*2/3;b.tube(wheel.toArray(),wheel.clone().add(new T.Vector3(.18*Math.cos(a),0,.18*Math.sin(a))).toArray(),.013,m.safety)}
  }
  if(gauge&&index===0){
   const stem=p.clone().add(new T.Vector3(.16,.27,.12)),face=stem.clone().add(new T.Vector3(0,.25,.07))
   b.tube(p.toArray(),stem.toArray(),.025,m.metal);b.tube(stem.toArray(),face.toArray(),.025,m.metal)
   b.put(new T.CylinderGeometry(.13,.13,.075,32),m.metal,face.toArray(),[pi/2,0,0])
   const dial=new T.Mesh(new T.CircleGeometry(.108,32),new T.MeshStandardMaterial({map:gaugeFace(),metalness:.05,roughness:.55}))
   dial.position.copy(face).add(new T.Vector3(0,0,.041));b.group.add(dial)
  }
 }
 return b.finish()
}
const calloutStates=new WeakMap()
const chemistryText=/Сера в соединении|Сероводород H₂S|Углеводород|Углеродная цепь|Разрыв цепи|Более короткие цепи|Присоединившийся/
const clampTo=(v,a,b)=>Math.max(a,Math.min(b,v))
const overlaps=(a,b,gap=0)=>a.x<b.x+b.w+gap&&a.x+a.w+gap>b.x&&a.y<b.y+b.h+gap&&a.y+a.h+gap>b.y
function labelPriority(p,activeBeat){
 if(/Сера в соединении|Сероводород H₂S/.test(p.text))return 120
 if(/Присоединившийся/.test(p.text))return activeBeat==null||activeBeat>=2?115:70
 if(/Разрыв цепи|Более короткие цепи/.test(p.text))return 110
 if(/Углеродная цепь/.test(p.text))return 100
 return p.priority||0
}
function labelRows(ctx,text,maxWidth){
 const rows=['']
 for(const word of text.split(/\s+/)){
  const next=(rows.at(-1)+' '+word).trim()
  if(rows.at(-1)&&ctx.measureText(next).width>maxWidth)rows.push(word)
  else rows[rows.length-1]=next
 }
 return rows
}
export function callouts(ctx,w,h,points,{movie=false,activeBeat=null,result=false}={}){
 if(!points?.length){ctx.__taifCalloutLayout=[];return []}
 const mobile=!movie&&w<600,fs=movie?28:mobile?14:15,pad=movie?13:8,lineHeight=fs*1.22,margin=movie?10:8
 const maxX=movie?w*.54:w,top=movie?125:Math.min(mobile?76:90,h*.20),bottom=h-(movie?125:65)
 const visible=points.filter(p=>p.x>-.05&&p.x<1.05&&p.y>-.05&&p.y<1.05)
 const chemistry=visible.some(p=>chemistryText.test(p.text))
 // A molecular close-up has one explanatory label. The highlighted target
 // changes with the chemical action; the molecule itself is never paused here.
 const selected=chemistry?[...visible].sort((a,b)=>labelPriority(b,activeBeat)-labelPriority(a,activeBeat)).slice(0,1):visible.slice(0,movie?2:mobile?3:4)
 const signature=[w,h,movie,chemistry,...selected.map((p,i)=>(p.id||i)+(chemistry?'':':'+p.text))].join('|')
 let state=calloutStates.get(ctx)
 if(!state||state.signature!==signature){state={signature,slots:new Map()};calloutStates.set(ctx,state)}
 const boxes=[];ctx.save();ctx.font=fontString(fs,700,movie);ctx.textBaseline='middle';ctx.textAlign='left'
 for(let i=0;i<selected.length;i++){
  const p=selected[i],ax=p.x*w,ay=p.y*h,id=p.id||String(i)
  const limit=Math.min(maxX-margin*2,movie?430:mobile?230:330)
  const rows=labelRows(ctx,p.text,limit-pad*2)
  const bw=Math.min(limit,Math.max(...rows.map(row=>ctx.measureText(row).width))+pad*2),bh=rows.length*lineHeight+pad*2
  let slot=state.slots.get(id)
  if(!slot){
   const side=p.side||(ax<maxX/2?'left':'right')
   let cx=side==='left'?margin+bw/2:maxX-margin-bw/2
   let y=clampTo(ay-bh/2,top,bottom-bh)
   if(chemistry){
    const left=/Углеродная цепь|Разрыв цепи|Более короткие цепи/.test(p.text)
    cx=maxX*(left?.25:.76);y=top+Math.max(5,h*.015)
   }
   const desired={x:clampTo(cx-bw/2,margin,maxX-margin-bw),y,w:bw,h:bh}
   const protect=chemistry?(movie?74:mobile?38:52):0
   const target={x:ax-protect,y:ay-protect,w:protect*2,h:protect*2}
   const candidates=[desired,
    {...desired,y:top+5},
    {...desired,y:bottom-bh-5},
    {...desired,x:margin,y:top+5},
    {...desired,x:maxX-margin-bw,y:top+5}]
   let found=candidates.find(b=>!boxes.some(other=>overlaps(b,other,8))&&(!chemistry||!overlaps(b,target,8)))
   if(!found){
    found={...desired}
    for(let n=0;n<8&&boxes.some(b=>overlaps(found,b,8));n++)found.y=clampTo(found.y+bh+9,top,bottom-bh)
   }
   slot={cx:found.x+bw/2,y:found.y};state.slots.set(id,slot)
  }
  // The box stays in its slot; only the leader endpoint follows the apparatus.
  // This prevents lettering from swimming around with molecule/camera motion.
  const box={x:clampTo(slot.cx-bw/2,margin,maxX-margin-bw),y:clampTo(slot.y,top,bottom-bh),w:bw,h:bh}
  if(boxes.some(b=>overlaps(box,b,5)))continue
  const endX=clampTo(ax,box.x+7,box.x+bw-7),endY=clampTo(ay,box.y+7,box.y+bh-7)
  ctx.strokeStyle=p.color||'#91e2d0';ctx.lineWidth=movie?2:1.5
  ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(endX,endY);ctx.stroke()
  ctx.fillStyle=p.color||'#91e2d0';ctx.beginPath();ctx.arc(ax,ay,movie?4:2.5,0,Math.PI*2);ctx.fill()
  ctx.fillStyle='rgba(6,23,32,.96)';ctx.beginPath();ctx.roundRect(box.x,box.y,bw,bh,5);ctx.fill()
  ctx.strokeStyle='rgba(147,204,205,.48)';ctx.stroke()
  ctx.fillStyle='#e7f6f7'
  rows.forEach((row,j)=>ctx.fillText(row,box.x+pad,box.y+pad+lineHeight*(j+.5)))
  boxes.push({...box,id,text:p.text,anchor:[ax,ay],fontSize:fs,primary:chemistry,result})
 }
 ctx.restore();ctx.__taifCalloutLayout=boxes
 if(typeof window!=='undefined')window.__TAIF_CALLOUTS__={width:w,height:h,movie,chemistry,labels:boxes}
 return boxes
}
export function projectLabels(cam,root,items){root.updateWorldMatrix(true,true);return items.map(([text,pos,color,side],index)=>{let v=new T.Vector3(...pos);root.localToWorld(v);v.project(cam);return {id:root.uuid+':'+index,group:root.uuid,text,x:(v.x+1)/2,y:(1-v.y)/2,color,side}})}

