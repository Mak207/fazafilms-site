import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {instanceSharedComponents} from './instances.js'
import {sites,districtView,line,zones} from './districts.js'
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
 const pts=targets.map(a=>{let v=new T.Vector3(...a).project(cam);return {x:(1+v.x)*390,y:(1-v.y)*94+5}})
 r.render(sc,cam)
 const base=canv(1560,376),g=base.getContext('2d');g.drawImage(r.domElement,0,0)
 const c=canv(1560,376),x=c.getContext('2d');x.scale(2,2);window.locatorCanvas=c
 window.panel=(key,frame)=>{
  const t=frame/48,active=zones[key]
  x.clearRect(0,0,780,188);x.save()
  const bg=x.createLinearGradient(0,0,0,185);bg.addColorStop(0,'rgba(8,27,40,.97)');bg.addColorStop(1,'rgba(13,40,52,.97)')
  x.beginPath();x.roundRect(2,2,776,184,18);x.clip();x.fillStyle=bg;x.fill()
  x.strokeStyle='#5e99a660';x.lineWidth=2;x.stroke()
  x.strokeStyle='#a1c9da13';x.lineWidth=1
  for(let i=-500;i<1200;i+=47){x.beginPath();x.moveTo(i,0);x.lineTo(i+205,188);x.moveTo(i,0);x.lineTo(i-205,188);x.stroke()}
  pts.forEach(({x:X,y:Y},i)=>{
   x.save();x.translate(X,Y);x.scale(1,.54);let color=sites[i].color,hot=active.includes(i)
   const gr=x.createRadialGradient(0,0,6,0,0,86);gr.addColorStop(0,color+(hot?'a0':'41'));gr.addColorStop(1,color+'00');x.fillStyle=gr;x.fillRect(-90,-90,180,180)
   if(hot){x.strokeStyle=color;x.lineWidth=2.7;x.beginPath();x.arc(0,0,51+4*Math.sin(t*6.283),0,Math.PI*2);x.stroke()}
   x.restore()
  })
  line(x,pts[0],pts[1],sites[0].color,t,85,1.05)
  line(x,pts[1],pts[2],sites[1].color,t,72,1.05)
  x.save();x.globalCompositeOperation='screen';x.globalAlpha=.98;x.drawImage(base,0,5,780,188);x.restore()
  const rect=(X,Y,w,h,c)=>{x.beginPath();x.roundRect(X,Y,w,h,7);x.fillStyle=c;x.fill()}
  x.textAlign='center';x.textBaseline='middle'
  pts.forEach(({x:X,y:Y},i)=>{
   const hot=active.includes(i),color=sites[i].color
   const y=149,w=i===2?232:i===1?152:116
   let x0=i===2?639:X
   x.strokeStyle=color;x.lineWidth=1.5;x.beginPath();x.moveTo(X,Y);x.lineTo(X,y);x.stroke()
   rect(x0-w*.5,y-21,w,42,hot?color:'#142d3e')
   x.fillStyle=hot?'#061d29':'#c3d6e0';x.font='bold 25px Arial';x.fillText(sites[i].label,x0,y+1,w-12)
  })
  x.restore()
  return window.__locatorReturnPixels===false?null:c.toDataURL('image/png').split(',')[1]
 }
 return pts
}

