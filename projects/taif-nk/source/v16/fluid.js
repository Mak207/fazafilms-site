import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
const clamp=T.MathUtils.clamp
export function fluids({column,tank,trays,pool,jets,beads,drop}){
 drop.geometry=new T.SphereGeometry(1,64,40)
 pool.geometry=new T.CylinderGeometry(2.06,2.06,1,72,1,true)
 for(const o of trays)o.geometry=new T.CylinderGeometry(1.145,1.145,.13,64,1,true)
 const uniforms={time:{value:0},energy:{value:1},mix:{value:0},ratio:{value:.5}}
 const waves=`
 uniform float fluidTime;
 uniform float fluidRatio;
 uniform float fluidEnergy;
 uniform float fluidMix;
 varying vec3 fluidPoint;
 float heightAt(vec2 p){
  float t=fluidTime;
  float edge=smoothstep(1.,.75,length(p)/fluidRadius);
  float wave=.021*sin(dot(p,vec2(8.7,2.4))-t*3.1)
     +.012*sin(dot(p,vec2(-4.2,12.))-t*4.3)
     +.006*sin(dot(p,vec2(23.,-6.))+t*5.2);
  float rings=0.;
  for(int s=0;s<2;s++){
   float d=distance(p,vec2(float(s)*2.52-1.26,0.));
   rings+=.042*sin(d*18.-t*8.)*exp(-d*1.6)*(s==0?fluidRatio:1.-fluidRatio)*2.;
  }
  return (wave+rings*step(1.5,fluidRadius))*edge*fluidEnergy;
 }
 `
 const surfaces=[],volumes=[]
 function makeSurface(parent,r,color,level,mixing=false){
  const u={fluidTime:uniforms.time,fluidEnergy:uniforms.energy,fluidMix:uniforms.mix,fluidRatio:uniforms.ratio}
  const mat=new T.MeshPhysicalMaterial({color,roughness:.16,metalness:.1,clearcoat:1,clearcoatRoughness:.11,side:T.DoubleSide,envMapIntensity:1.35})
  mat.onBeforeCompile=s=>{
   Object.assign(s.uniforms,u)
   const common='const float fluidRadius='+r.toFixed(3)+';\n'+waves
   s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+common)
    .replace('#include <beginnormal_vertex>',`float eps=.002;vec2 p=position.xz;vec3 objectNormal=normal.y<.5?normal:normalize(vec3((heightAt(p-vec2(eps,0.))-heightAt(p+vec2(eps,0.)))/(2.*eps),1.,(heightAt(p-vec2(0.,eps))-heightAt(p+vec2(0.,eps)))/(2.*eps)));`)
    .replace('#include <begin_vertex>','vec3 transformed=position;transformed.y+=heightAt(position.xz)*step(-.01,position.y);fluidPoint=transformed;')
   s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float fluidRatio;uniform float fluidTime;uniform float fluidMix;varying vec3 fluidPoint;')
   if(mixing)s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    float r=length(fluidPoint.xz),a=atan(fluidPoint.z,fluidPoint.x);
    float swirl=sin(a*3.+r*5.-fluidTime*1.5+.7*sin(r*4.+fluidTime));
    float layer=smoothstep(-.4,.4,swirl+fluidPoint.x*.6+(.5-fluidRatio)*3.);
    vec3 raw=mix(vec3(.82,.43,.045),vec3(.035,.48,.39),layer);
    vec3 avg=mix(vec3(.035,.48,.39),vec3(.82,.43,.045),fluidRatio);
    if(fluidRatio<.001||fluidRatio>.999)raw=avg;
    diffuseColor.rgb=mix(raw,avg,fluidMix);
   `)
  }
  mat.customProgramCacheKey=()=>String(r)+mixing
  const geo=new T.RingGeometry(0,r,72,16);geo.rotateX(-Math.PI/2)
  const skirt=new T.CylinderGeometry(r,r,.18,72,1,true);skirt.translate(0,-.09,0)
  const o=new T.Mesh(mergeGeometries([geo,skirt]),mat);o.position.y=level;parent.add(o);surfaces.push(o);return o
 }
 const colors=[0xe9a341,0xf2bd62,0x24bba8,0x65bcbf]
 for(let i=0;i<8;i++){
  const y=-2.72+i*.77+.15
  const surf=makeSurface(column,1.145,colors[i>>1],y)
  trays[i].material=new T.MeshPhysicalMaterial({color:colors[i>>1],roughness:.2,metalness:.08,clearcoat:.6})
  volumes.push(surf)
 }
 const mixSurf=makeSurface(tank,2.06,0x159e90,-1,true)
 const dummy=new T.Object3D()
 const bubbleMat=new T.MeshPhysicalMaterial({color:0xb8e6e2,metalness:.04,roughness:.07,clearcoat:1,transparent:true,opacity:.58,depthWrite:false,envMapIntensity:1.3})
 const bubbles=new T.InstancedMesh(new T.SphereGeometry(1,10,7),bubbleMat,480);column.add(bubbles);bubbles.frustumCulled=false
 const foamMat=new T.MeshStandardMaterial({color:0xd9eee5,roughness:.39,metalness:.05,transparent:true,opacity:.75,depthWrite:false})
 const foamGeo=new T.TorusGeometry(1,.13,4,10);foamGeo.rotateX(Math.PI/2)
 const foam=new T.InstancedMesh(foamGeo,foamMat,192);column.add(foam);foam.frustumCulled=false
 const mixBubbles=new T.InstancedMesh(new T.SphereGeometry(1,10,7),bubbleMat,110);tank.add(mixBubbles);mixBubbles.frustumCulled=false
 const mixFoam=new T.InstancedMesh(foamGeo,foamMat,72);tank.add(mixFoam);mixFoam.frustumCulled=false
 const flowMat=new T.MeshPhysicalMaterial({color:0x50cbbb,roughness:.12,metalness:.1,clearcoat:1,envMapIntensity:1.4})
 const drains=[]
 for(let i=1;i<8;i++){
  const s=i%2?1:-1,y=-2.72+i*.77
  const path=new T.CatmullRomCurve3([new T.Vector3(s*.99,y+.13,.53),new T.Vector3(s*1.1,y-.04,.53),new T.Vector3(s*1.1,y-.3,.53),new T.Vector3(s*.99,y-.62,.53)])
  const tube=new T.Mesh(new T.TubeGeometry(path,24,.038,8,false),flowMat)
  column.add(tube);drains.push(tube)
 }
 const jetMat=flowMat.clone();jetMat.color.set(0x55c6b1)
 jets.forEach((jet,i)=>{
  jet.material=jetMat.clone();jet.material.color.set(i?0x50b49c:0xedb541)
  jet.material.onBeforeCompile=s=>{
   s.uniforms.fluidTime=uniforms.time
   s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float fluidTime;').replace('#include <begin_vertex>',`vec3 transformed=position;float fall=.5-position.y;transformed.xz*=mix(1.,.66,fall)+.028*sin(position.y*22.-fluidTime*12.);`)
  }
  jet.geometry=new T.CylinderGeometry(.125,.125,1,24,16)
 })
 const frac=x=>x-Math.floor(x)
 function put(mesh,i,x,y,z,r,stretch=1){
  dummy.position.set(x,y,z);dummy.scale.set(r,r*stretch,r);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix)
 }
 function update({t,kind,height,p,mix,wide,journey,ratio=.5}){
  uniforms.ratio.value=ratio;
  const sec=t*10,visible=kind==='column',solid=kind==='solid',fill=clamp(t*4,0,1)
  uniforms.time.value=sec;uniforms.energy.value=fill;uniforms.mix.value=clamp((t-.18)*1.6,0,1)
  for(let j=0;j<8;j++){
   const level=-2.72+j*.77+.045+.13*clamp((5*t-j*.29),0,1)
   volumes[j].position.y=level;volumes[j].visible=t>.018
   for(let n=0;n<60;n++){
    const i=j*60+n,f=frac(n*.618+sec*(.73+n%5*.055)),ang=n*2.399
    const radius=.83*Math.sqrt(frac(n*.754+.07))
    const y=level-.09+f*.23
    const r=(.013+(n%7)*.003)*Math.sin(Math.PI*f)*fill
    put(bubbles,i,Math.cos(ang)*radius,y,Math.sin(ang)*radius,r,1.1)
   }
   for(let n=0;n<24;n++){
    const i=j*24+n,ang=n*2.399+.1*Math.sin(sec),r=.88*Math.sqrt(frac(n*.754+.21))
    const life=frac(n*.618+sec*.57)
    put(foam,i,r*Math.cos(ang),level+.005+.013*Math.sin(r*8-sec*3),r*Math.sin(ang),(.014+.023*life)*Math.sin(life*Math.PI)*fill,.45)
   }
  }
  for(const a of [bubbles,foam]){a.visible=visible;a.instanceMatrix.needsUpdate=true}
  drains.forEach((d,i)=>d.visible=visible&&t>.09+i*.04)
  pool.material=newPool
  pool.material.color.set(solid?0x39463d:0x299e8b)
  mixSurf.position.y=-2+height;mixSurf.visible=mix&&!solid
  mixBubbles.visible=mixFoam.visible=mix&&!solid
  for(let i=0;i<110;i++){
   let f=frac(i*.618+sec*.73),s=i%2?1:-1,ang=i*2.4+sec,r=.24*Math.sqrt(frac(i*.754))
   put(mixBubbles,i,s*1.26+r*Math.cos(ang),mixSurf.position.y-.36+f*.4,r*Math.sin(ang),(.014+.022*Math.sin(f*Math.PI))*Math.sqrt(s<0?ratio:1-ratio),1)
  }
  for(let i=0;i<72;i++){
   let f=frac(i*.618+sec*.48),s=i%2?1:-1,ang=i*2.4+sec*.15,r=.04+f*.48
   put(mixFoam,i,s*1.26+r*Math.cos(ang),mixSurf.position.y+.025,r*Math.sin(ang),.015*Math.sin(f*Math.PI)*Math.sqrt(s<0?ratio:1-ratio),.6)
  }
  for(const a of [mixBubbles,mixFoam])a.instanceMatrix.needsUpdate=true
  beads.visible=solid
  if(drop.visible){
   const f=1+.025*Math.sin(sec*4)
   drop.scale.x/=f;drop.scale.y*=f
  }
 }
 const newPool=new T.MeshPhysicalMaterial({color:0x299e8b,roughness:.21,metalness:.08,clearcoat:.8,transparent:true,opacity:.85,depthWrite:false})
 return update
}

