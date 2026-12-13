import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {instanceSharedComponents} from './instances.js'
import {sites,districtView,line,zones} from './districts.js'
import {fontString} from './typography.js'
const canv=(w,h)=>{const a=document.createElement('canvas');a.width=w;a.height=h;return a}
window.buildMap=async(views)=>{
 const {targets,center,off}=districtView(views)
 const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,alpha:true})
 r.setSize(1560,376)
 const model=(await new GLTFLoader().loadAsync('site/interactive/model.glb')).scene
 model.traverse(o=>{if(o.userData?.render_default===false||/^(Terrain_ground|Neutral_ground)/.test(o.name))o.visible=false})
 instanceSharedComponents(model)
 model.traverse(o=>{if(o.isMesh){const b=o.geometry.boundingBox;if(b&&(b.max.x-b.min.x>500||b.max.z-b.min.z>500))o.visible=false}});const sc=new T.Scene();sc.add(model)
 const sun=new T.DirectionalLight(0xffead5,3.8);sun.position.set(-340,520,-170)
 sc.add(sun,new T.HemisphereLight(0xd0edf7,0x356483,2.4))
 const cam=new T.OrthographicCamera(-3050,3050,735,-735,.1,22000)
 off[1]*=.29;cam.position.fromArray(center).add(new T.Vector3(...off));cam.lookAt(...center);cam.updateMatrixWorld()
 // Framing follows the current verified three-site geometry. A corrected site
 // must not disappear above the locator merely because an old camera was fixed.
 const halfWidth=Math.max(1800,...targets.map(a=>Math.abs(new T.Vector3(...a).applyMatrix4(cam.matrixWorldInverse).x)+500))
 cam.left=-halfWidth;cam.right=halfWidth;cam.top=halfWidth*376/1560;cam.bottom=-cam.top;cam.updateProjectionMatrix()
 const projected=()=>targets.map(a=>{let v=new T.Vector3(...a).project(cam);return {x:(1+v.x)*390,y:(1-v.y)*94+5}})
 let pts=projected()
 for(let n=0;n<8&&(Math.min(...pts.map(p=>p.y))<43||Math.max(...pts.map(p=>p.y))>108);n++){
  off[1]*=.72;cam.position.fromArray(center).add(new T.Vector3(...off));cam.lookAt(...center);cam.updateMatrixWorld();pts=projected()
 }
 const arcLift=(a,b,wanted)=>{
  let lift=wanted
  for(let n=0;n<12;n++){
   const cy=(a.y+b.y)*.5-lift
   const ys=Array.from({length:21},(_,i)=>{const t=i/20;return (1-t)**2*a.y+2*(1-t)*t*cy+t*t*b.y})
   if(Math.min(...ys)>=14)break
   lift*=.8
  }
  return lift
 }
 const lifts=[arcLift(pts[0],pts[1],70),arcLift(pts[1],pts[2],62)]
 r.render(sc,cam)
 const base=canv(1560,376),g=base.getContext('2d');g.drawImage(r.domElement,0,0)
 const c=canv(1560,376),x=c.getContext('2d');x.scale(2,2);window.locatorCanvas=c
 let lastQuietKey=''
 window.panel=(key,frame,{quiet=false,compact=false}={})=>{
  // A held locator is exactly the same pixels at every explanation/result
  // frame, not a slower animation. The geography stays available to glance at.
  const cacheKey=key+'|'+compact
  if(quiet&&lastQuietKey===cacheKey)return window.__locatorReturnPixels===false?null:c.toDataURL('image/png').split(',')[1]
  const t=quiet?0:frame/48,active=zones[key]||[]
  x.clearRect(0,0,780,188);x.save()
  const bg=x.createLinearGradient(0,0,0,185);bg.addColorStop(0,'rgba(8,27,40,.97)');bg.addColorStop(1,'rgba(13,40,52,.97)')
  x.beginPath();x.roundRect(2,2,776,184,18);x.clip();x.fillStyle=bg;x.fill()
  x.strokeStyle='#5e99a660';x.lineWidth=2;x.stroke()
  if(!compact){
   x.strokeStyle=quiet?'#a1c9da09':'#a1c9da13';x.lineWidth=1
   for(let i=-500;i<1200;i+=47){x.beginPath();x.moveTo(i,0);x.lineTo(i+205,188);x.moveTo(i,0);x.lineTo(i-205,188);x.stroke()}
  }
  pts.forEach(({x:X,y:Y},i)=>{
   x.save();x.translate(X,Y);x.scale(1,.54);let color=sites[i].color,hot=active.includes(i)
   const gr=x.createRadialGradient(0,0,6,0,0,86);gr.addColorStop(0,color+(hot?(quiet?'58':'a0'):'25'));gr.addColorStop(1,color+'00');x.fillStyle=gr;x.fillRect(-90,-90,180,180)
   if(hot){x.strokeStyle=color;x.lineWidth=quiet?2:2.7;x.beginPath();x.arc(0,0,51+(quiet?0:4*Math.sin(t*6.283)),0,Math.PI*2);x.stroke()}
   x.restore()
  })
  x.save();x.globalAlpha=quiet?.65:1
  line(x,pts[0],pts[1],sites[0].color,t,lifts[0],1.05,!quiet)
  line(x,pts[1],pts[2],sites[1].color,t,lifts[1],1.05,!quiet)
  x.restore()
  if(!compact){x.save();x.globalCompositeOperation='screen';x.globalAlpha=quiet?.82:.98;x.drawImage(base,0,5,780,188);x.restore()}
  const rect=(X,Y,w,h,c)=>{x.beginPath();x.roundRect(X,Y,w,h,7);x.fillStyle=c;x.fill()}
  x.textAlign='center';x.textBaseline='middle'
  pts.forEach(({x:X,y:Y},i)=>{
   const hot=active.includes(i),color=sites[i].color
   const y=149,w=i===2?244:i===1?170:132,x0=[115,340,635][i]
   x.strokeStyle=color;x.lineWidth=1.5;x.beginPath();x.moveTo(X,Y);x.lineTo(x0,y-21);x.stroke()
   rect(x0-w*.5,y-21,w,42,hot?color:'#142d3e')
   x.fillStyle=hot?'#061d29':'#c3d6e0';x.font=fontString(27,700,true);x.fillText(sites[i].label,x0,y+1,w-12)
  })
  x.restore()
  lastQuietKey=quiet?cacheKey:''
  window.__TAIF_LOCATOR__={key,quiet,compact,active:[...active],motion:quiet?'held':'flow-transfer'}
  return window.__locatorReturnPixels===false?null:c.toDataURL('image/png').split(',')[1]
 }
 return pts
}

