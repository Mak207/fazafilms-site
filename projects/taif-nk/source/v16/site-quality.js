import * as T from 'three'

// Presentation detail is attached to existing footprints. It does not create
// new process units or claim surveyed dimensions / actual pipe routing.
const up=new T.Vector3(0,1,0),tau=Math.PI*2;
function tex(kind){
 const n=512,c=document.createElement('canvas');c.width=c.height=n;const x=c.getContext('2d'),im=x.createImageData(n,n);
 const bases={concrete:[164,169,163],asphalt:[66,73,73],grass:[77,99,61],roof:[46,103,79],steel:[192,200,201],insulation:[207,214,214],earth:[126,132,120]};
 const base=bases[kind]||bases.concrete;
 let seed=713;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296};
 const noise=Array.from({length:64},rand),blend=t=>t*t*(3-2*t);
 const broadAt=(xx,yy)=>{let gx=xx/n*8,gy=yy/n*8,ix=Math.floor(gx),iy=Math.floor(gy),u=blend(gx-ix),v=blend(gy-iy),q=(a,b)=>noise[(b%8)*8+(a%8)];return ((1-v)*((1-u)*q(ix,iy)+u*q(ix+1,iy))+v*((1-u)*q(ix,iy+1)+u*q(ix+1,iy+1))-.5)*8;};
 for(let y=0;y<n;y++)for(let xx=0;xx<n;xx++){
  const i=(y*n+xx)*4,fine=(rand()-.5)*(kind==='grass'?22:kind==='asphalt'?26:8),broad=broadAt(xx,y);
  const rib=kind==='roof'?Math.cos(xx*Math.PI/8)*10:kind==='steel'?Math.sin(y*2.7)*3:0;
  for(let k=0;k<3;k++)im.data[i+k]=base[k]+fine+broad+rib;im.data[i+3]=255;
 }
 x.putImageData(im,0,0);
 if(kind==='concrete'){
  x.strokeStyle='rgba(70,73,71,.18)';x.lineWidth=2;x.strokeRect(1,1,510,510);x.strokeStyle='rgba(232,230,218,.22)';x.strokeRect(4,4,504,504);
 }else if(kind==='roof'){
  x.strokeStyle='rgba(19,47,37,.28)';for(let i=0;i<512;i+=16){x.beginPath();x.moveTo(i,0);x.lineTo(i,512);x.stroke()}
 }else if(kind==='insulation'){
  x.strokeStyle='rgba(79,92,94,.20)';x.lineWidth=2;for(let i=0;i<512;i+=128){x.beginPath();x.moveTo(0,i);x.lineTo(512,i);x.stroke()}
 }
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return t;
}
function projectedUV(geometry,scale){
 if(geometry.getAttribute('uv'))return;
 const p=geometry.getAttribute('position'),n=geometry.getAttribute('normal'),a=new Float32Array(p.count*2);
 for(let i=0;i<p.count;i++){
  const nx=Math.abs(n?.getX(i)||0),ny=Math.abs(n?.getY(i)||0),nz=Math.abs(n?.getZ(i)||0);
  const u=ny>=nx&&ny>=nz?p.getX(i):nx>=nz?p.getZ(i):p.getX(i),v=ny>=nx&&ny>=nz?p.getZ(i):p.getY(i);
  a[i*2]=u*scale;a[i*2+1]=v*scale;
 }
 geometry.setAttribute('uv',new T.BufferAttribute(a,2));
}
export function enhancePlant(model){
 if(model.userData.visualDetailV15)return model.userData.visualDetailV15;
 model.updateWorldMatrix(true,true);
 const oldMeshes=[],groups=[];model.traverse(o=>{if(o.isMesh)oldMeshes.push(o);if(o.userData?.classification)groups.push(o)});
 const maps={},cache=new Map(),stats={surfaces:0,frameGroups:0,vesselGroups:0,pipeRacks:0,addedInstances:0,drawCalls:0,presentationOnly:true};
 function material(old){
  if(cache.has(old))return cache.get(old);
  const a=old.clone(),name=old.name||'';let kind='';
  if(/Асфальт/.test(name))kind='asphalt';else if(/Газон/.test(name))kind='grass';else if(/Нейтральн/.test(name))kind='earth';else if(/Бетон|Облицовка/.test(name))kind='concrete';else if(/Кровля|кровля/.test(name))kind='roof';else if(/Теплоизоля/.test(name))kind='insulation';else if(/сталь|Сталь/.test(name))kind='steel';
  if(kind){a.map=maps[kind]||(maps[kind]=tex(kind));a.color.set(kind==='steel'?'#d4d8d8':kind==='concrete'?'#f2f1e9':'#ffffff');a.roughness=kind==='asphalt'?.94:kind==='grass'?.96:kind==='steel'?.47:kind==='insulation'?.49:kind==='roof'?.62:.87;a.metalness=['steel','insulation'].includes(kind)?.72:kind==='roof'?.27:0;}
  if(/Тёмная/.test(name))a.color.set('#788c8e');
  if(/Ограждения/.test(name)){a.color.set('#d5b456');a.roughness=.55;a.metalness=.22;}
  a.envMapIntensity=.75;cache.set(old,a);return a;
 }
 for(const o of oldMeshes){
  const mats=Array.isArray(o.material)?o.material:[o.material];o.material=Array.isArray(o.material)?mats.map(material):material(o.material);
  const kind=mats[0]?.name||'';projectedUV(o.geometry,/Асфальт|Газон|Нейтральн/.test(kind)?.12:/кровля|Кровля/.test(kind)?.32:.25);
  o.receiveShadow=true;o.castShadow=!/^(Terrain_ground|Neutral_ground)/.test(o.name);stats.surfaces++;
 }
 const detail=new T.Group();detail.name='Presentation construction detail v15';detail.userData.presentationOnly=true;model.add(detail);
 const palette={steel:new T.MeshStandardMaterial({color:0x879995,metalness:.68,roughness:.48}),pipe:new T.MeshStandardMaterial({color:0xbac7c7,metalness:.7,roughness:.42}),rail:new T.MeshStandardMaterial({color:0xd9ba5a,metalness:.25,roughness:.58}),deck:new T.MeshStandardMaterial({color:0x657675,metalness:.55,roughness:.64}),base:new T.MeshStandardMaterial({color:0xa8a99d,roughness:.91}),green:new T.MeshStandardMaterial({color:0x517c68,metalness:.3,roughness:.56})};
 const geo={box:new T.BoxGeometry(1,1,1),cyl:new T.CylinderGeometry(1,1,1,12),ring:new T.TorusGeometry(1,.018,5,40)};
 const batches=new Map(),d=new T.Object3D();let owner=null;
 function add(shape,mat,pos,scale,quat){const k=shape+'_'+mat;if(!batches.has(k))batches.set(k,[]);d.position.fromArray(pos);d.scale.fromArray(scale);d.quaternion.copy(quat||new T.Quaternion());d.updateMatrix();batches.get(k).push({matrix:d.matrix.clone(),owner,shown:true});stats.addedInstances++;}
 function beam(a,b,w=.15,mat='steel'){const va=new T.Vector3(...a),vb=new T.Vector3(...b),dir=vb.clone().sub(va);add('box',mat,va.add(vb).multiplyScalar(.5).toArray(),[w,dir.length(),w],new T.Quaternion().setFromUnitVectors(up,dir.normalize()));}
 function pipe(a,b,r=.18,mat='pipe'){const va=new T.Vector3(...a),vb=new T.Vector3(...b),dir=vb.clone().sub(va);add('cyl',mat,va.add(vb).multiplyScalar(.5).toArray(),[r,dir.length(),r],new T.Quaternion().setFromUnitVectors(up,dir.normalize()));}
 const horizontal=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.PI/2);
 function ring(x,y,z,r,mat='rail'){add('ring',mat,[x,y,z],[r,r,r],horizontal);}
 function visible(o){for(let p=o;p&&p!==model;p=p.parent)if(!p.visible||p.userData?.render_default===false)return false;return true;}
 for(const o of groups){
  owner=o;
  if(!visible(o))continue;const cls=o.userData.classification,b=new T.Box3().setFromObject(o),s=b.getSize(new T.Vector3()),c=b.getCenter(new T.Vector3());
  if(!Number.isFinite(s.x)||Math.max(s.x,s.z)>650||s.y<2)continue;
  const y0=b.min.y,x0=b.min.x,x1=b.max.x,z0=b.min.z,z1=b.max.z,h=s.y;
  if(['open_frame_approximation','open_equipment_frame','open_steel_structure'].includes(cls)&&s.x>5&&s.z>5){
   stats.frameGroups++;const longX=s.x>s.z,lo=longX?x0:z0,hi=longX?x1:z1,short=longX?c.z:c.x,span=longX?s.z:s.x,n=Math.min(9,Math.max(2,Math.round((hi-lo)/7)));
   const pos=(u,y,v)=>longX?[u,y,v]:[v,y,u];
   for(let j=0;j<=n;j++){
    const u=lo+(hi-lo)*j/n;
    for(const side of [-1,1]){
     const v=short+side*span*.39;add('box','base',pos(u,y0+.17,v),[.9,.34,.9]);
     if(j<n){const u2=lo+(hi-lo)*(j+1)/n;beam(pos(u,y0+1,v),pos(u2,y0+h*.8,v),.12);}
    }
   }
   for(const f of [.35,.70]){
    const y=y0+h*f;
    for(const side of [-1,1]){
     const v=short+side*span*.40;beam(pos(lo,y+.9,v),pos(hi,y+.9,v),.06,'rail');beam(pos(lo,y+.46,v),pos(hi,y+.46,v),.045,'rail');
     for(let j=0;j<=n*2;j++){const u=lo+(hi-lo)*j/(n*2);beam(pos(u,y,v),pos(u,y+1,v),.05,'rail');}
    }
    for(let k=0;k<4;k++){const v=short+(k-1.5)*Math.min(.5,span/9);pipe(pos(lo+.8,y+.25,v),pos(hi-.8,y+.25,v),.10+k*.025,k%3===0?'green':'pipe');}
   }
  }else if(['cylindrical_volume','tank'].includes(cls)&&s.y>7){
   stats.vesselGroups++;const r=Math.min(s.x,s.z)*.46,levels=r<4?[.42,.82,.98]:[.97];
   for(const f of levels){const y=y0+h*f;ring(c.x,y,c.z,r*1.065,'deck');ring(c.x,y+.92,c.z,r*1.07);ring(c.x,y+.46,c.z,r*1.07);
    for(let j=0;j<16;j++){const a=j*tau/16,xx=c.x+Math.cos(a)*r*1.07,zz=c.z+Math.sin(a)*r*1.07;pipe([xx,y,zz],[xx,y+.98,zz],.025,'rail');}
   }
   if(r<6){const lx=c.x-r*1.12,lz=c.z;for(const dx of [-.26,.26])pipe([lx+dx,y0+.4,lz],[lx+dx,y0+h+.5,lz],.032,'steel');
    for(let y=y0+.5;y<y0+h+.4;y+=.35)pipe([lx-.26,y,lz],[lx+.26,y,lz],.022,'steel');
    for(let y=y0+2.3;y<y0+h;y+=1.8)ring(lx,y,lz,.43,'steel');
   }
  }else if(cls==='pipe_rack'){
   stats.pipeRacks++;const longX=s.x>s.z,L=longX?s.x:s.z,lo=longX?x0:z0,hi=longX?x1:z1,short=longX?c.z:c.x,sw=longX?s.z:s.x,pos=(u,y,v)=>longX?[u,y,v]:[v,y,u];
   for(let k=0;k<7;k++){const v=short+(k-3)*Math.min(.65,sw/10),y=y0+h*.82;pipe(pos(lo,y,v),pos(hi,y,v),.16+(k%3)*.035,k%3?'pipe':'green');
    for(let u=lo+7;u<hi;u+=12){const q=new T.Quaternion().setFromUnitVectors(up,new T.Vector3(longX?1:0,0,longX?0:1));add('cyl','steel',pos(u,y,v),[.24,.11,.24],q);}
   }
  }
 }
 const visibilityBatches=[],hiddenMatrix=new T.Matrix4().makeScale(0,0,0);
 for(const [key,transforms]of batches){const [shape,mat]=key.split('_'),m=new T.InstancedMesh(geo[shape],palette[mat],transforms.length);transforms.forEach((v,i)=>m.setMatrixAt(i,v.matrix));m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere();m.castShadow=true;m.receiveShadow=true;m.name='v15_'+key;m.userData.presentationOnly=true;m.raycast=()=>{};detail.add(m);stats.drawCalls++;visibilityBatches.push({mesh:m,instances:transforms});}
 model.userData.syncPlantDetails=()=>{let changed=0;for(const {mesh,instances}of visibilityBatches){let dirty=false;instances.forEach((v,i)=>{const shown=visible(v.owner);if(shown!==v.shown){mesh.setMatrixAt(i,shown?v.matrix:hiddenMatrix);v.shown=shown;dirty=true;changed++;}});if(dirty)mesh.instanceMatrix.needsUpdate=true;}return changed;};
 model.userData.visualDetailV15=stats;return stats;
}
