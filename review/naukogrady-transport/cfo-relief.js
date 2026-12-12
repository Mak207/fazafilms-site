/* Vertical kinetic relief, FAZA CFO. Virtual height field and colored caps.
   Artwork is original procedural art, not a reconstruction of a specific manufacturer.
   All moving parts remain within the static 4.2 x 2.1 m exhibit envelope. */
export function buildReliefWall(THREE,root,stageMats){
 const nx=64,ny=40,n=nx*ny,cell=.058,face=cell-.0018,W=nx*cell,H=ny*cell;
 const cy=2.03,backZ=-.36,maxDepth=.48;
 const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
 const m=(color,roughness=.45,metalness=.1,emissive=0,emissiveIntensity=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness,emissive,emissiveIntensity});
 const graphite=new THREE.MeshPhysicalMaterial({color:0x172630,roughness:.31,metalness:.48,clearcoat:.32});
 const titanium=m(0x9eb0bb,.27,.76),black=m(0x08131c,.58,.18),silver=m(0xc0caca,.32,.61);
 const glow=m(0x5ce3df,.34,.15,0x33cfc9,1.45),amber=m(0xe4c18a,.4,.2,0xd4a26a,.4);
 const boxGeo=new THREE.BoxGeometry(1,1,1);
 function box(p,w,h,d,mat,x=0,y=0,z=0){const o=new THREE.Mesh(boxGeo,mat);o.scale.set(w,h,d);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;p.add(o);return o;}
 function display(w,h,x,y,z,draw){
  const canvas=document.createElement("canvas");canvas.width=1600;canvas.height=150;
  const g=canvas.getContext("2d");const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
  const o=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:tex,toneMapped:false}));o.position.set(x,y,z);root.add(o);draw(g);return {g,tex,o};
 }
 // Fixed base, cabinet, vertical display frame and separate accessible control rail.
 box(root,4.14,.16,2.02,graphite,0,.08,0);
 box(root,4.03,.024,1.91,titanium,0,.17,0);
 box(root,3.98,3.49,.62,graphite,0,1.905,-.70);
 box(root,W+.13,H+.13,.085,titanium,0,cy,backZ-.060);
 box(root,W+.035,H+.035,.038,black,0,cy,backZ-.024);
 for(const x of [-W/2-.078,W/2+.078]){
  box(root,.035,H+.15,.055,titanium,x,cy,backZ+.013);
  box(root,.013,H+.12,.013,glow,x,cy,backZ+.047);
 }
 for(const y of [cy-H/2-.075,cy+H/2+.075]){
  box(root,W+.19,.038,.058,titanium,0,y,backZ+.013);
  box(root,W+.08,.011,.014,glow,0,y,backZ+.047);
 }
 // Flush status header over the artwork; readable independently of the 64x40 matrix.
 const screen=display(3.83,.32,0,3.46,-.337,g=>{});
 box(root,3.94,.038,.025,titanium,0,3.643,-.354);
 box(root,3.94,.045,.02,glow,0,.284,.923);
 for(const x of [-1.67,1.67])box(root,.18,.72,.24,graphite,x,.52,.67);
 box(root,3.96,.14,.49,graphite,0,.915,.695);
 box(root,3.94,.018,.45,titanium,0,.994,.695);
 const pads=[],padIndicators=[];
 for(let i=0;i<10;i++){
  const x=(i-4.5)*.367;
  const pad=new THREE.Mesh(new THREE.CylinderGeometry(.104,.104,.052,28),stageMats[Math.floor(i/2)%stageMats.length]);pad.position.set(x,1.032,.70);pad.userData.cfoTransformRole=i;pad.castShadow=true;root.add(pad);pads.push(pad);
  const indicator=box(root,.25,.012,.024,m(0x51646b,.5,.1,0x237e83,.12),x,1.007,.905);padIndicators.push(indicator);
 }
 const pinGeo=new THREE.BoxGeometry(face,face,1);
 const pinMat=new THREE.MeshPhysicalMaterial({color:0x9bacb3,roughness:.36,metalness:.52,clearcoat:.21});
 const pins=new THREE.InstancedMesh(pinGeo,pinMat,n);pins.instanceMatrix.setUsage(THREE.DynamicDrawUsage);pins.frustumCulled=false;pins.castShadow=true;pins.receiveShadow=true;pins.userData.nonPhysical=true;root.add(pins);
 const capGeo=new THREE.BoxGeometry(face+.0003,face+.0003,.012);
 const caps=new THREE.InstancedMesh(capGeo,new THREE.MeshPhysicalMaterial({color:0xffffff,roughness:.37,metalness:.09,clearcoat:.25,emissive:0x101010,emissiveIntensity:.09}),n);
 caps.instanceMatrix.setUsage(THREE.DynamicDrawUsage);caps.frustumCulled=false;caps.castShadow=false;caps.receiveShadow=true;caps.userData.nonPhysical=true;root.add(caps);
 const heights=new Float32Array(n).fill(.045),colors=new Float32Array(n*3);
 const modes={mountains:"Горы на рассвете",cityscape:"Город будущего",ocean:"Океан",flower:"Цветение",cosmos:"Космос",wave:"Волна",terrain:"Рельеф",impulse:"Импульсы",team:"Общий знак"};
 const sequence=["mountains","cityscape","ocean","flower","cosmos"];
 const state={roles:Array(10).fill(false),active:0,mode:"mountains",changes:0,auto:true};
 const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*clamp(t));
 const rgb=(hex)=>[(hex>>16&255)/255,(hex>>8&255)/255,(hex&255)/255];
 const c=(hex)=>rgb(hex);
 const grad=(a,b,t)=>mix(c(a),c(b),t);
 const noise=(x,y)=>{const a=Math.sin(x*127.1+y*311.7)*43758.5453;return a-Math.floor(a);};
 const texNoise=(x,y)=>.95+.10*noise(x,y);
 const shade=(col,k)=>col.map(v=>clamp(v*k));
 function ridge(x,f,a){return Math.sin(x*f+.6)*a+Math.cos(x*f*1.83+2)*a*.45+Math.sin(x*f*3.1)*a*.19;}
 function mountain(u,v){
  let col=grad(0xfad6a4,0x514b8c,(v+.08)/1.08),d=.055;
  const sun=Math.hypot((u-.48)*1.6,v-.48);
  if(sun<.228){col=grad(0xffedb4,0xfab87e,sun/.228);d=.17+.10*Math.sqrt(Math.max(0,1-(sun/.228)**2));}
  const peaks=[
   {line:.15+ridge(u,4.2,.18)+.21*Math.exp(-((u+.32)**2)*14),a:0xa6a6ca,b:0x797da7,dep:.18},
   {line:-.04+ridge(u+.34,5.6,.19)+.32*Math.exp(-((u-.20)**2)*22),a:0x8e9bb8,b:0x3f6286,dep:.25},
   {line:-.36+ridge(u-.5,6.6,.13)+.18*Math.exp(-((u+.57)**2)*14),a:0x547b87,b:0x233d60,dep:.36}
  ];
  for(const p of peaks)if(v<p.line){let dd=clamp((p.line-v)*1.6);col=grad(p.a,p.b,dd);if(p.line>.24&&p.line-v<.065)col=mix(col,c(0xf0f0ef),clamp((.065-(p.line-v))*13));d=p.dep+.065*(1-dd)+.016*Math.sin(u*19+v*9);}
  if(v<-.49){col=grad(0x405e6b,0x182b48,(-v-.49)*2);d=.36+.065*clamp((-v-.49)*2);const river=.15*Math.sin(v*9)+.09*Math.sin(v*17),w=.035+(-v-.49)*.25;if(Math.abs(u-river)<w){col=grad(0xc3b6b0,0x557c9c,(-v-.49)*2);d=.19+.04*Math.sin(v*15);}}
  return [d,shade(col,texNoise(u,v))];
 }
 function city(u,v){
  let col=grad(0xe1a884,0x162645,(v+.15)/1.15),d=.045;
  const moon=Math.hypot((u+.65)*1.6,v-.60);
  if(moon<.15){col=c(0xffddaa);d=.16;}
  // Two skyline layers with nonuniform roofs and warm lighted windows.
  for(let layer=0;layer<2;layer++){
   const shift=layer?.07:0,N=layer?12:19,xx=(u+1+shift)*N/2,idx=Math.floor(xx),f=xx-idx;
   const h=(layer?-.08:-.22)+noise(idx+11,layer+7)*(layer?.91:.78);
   const bottom=layer?-.62:-.43;
   if(v>bottom&&v<h&&f>.055&&f<.945){
    const tower=(idx%4===0),roof=h-.045;
    d=(layer?.36:.20)+.06*noise(idx,layer);
    col=grad(layer?0x2a485e:0x657388,layer?0x192c43:0x46516f,(v-bottom)/(h-bottom));
    const wnd=(Math.floor(f*5)+Math.floor((v-bottom)*22)+idx*2)%5;
    if(v<roof&&v>bottom+.045&&f%0.22>.05&&f%0.22<.15&&(v-bottom)%0.09>.020&&(v-bottom)%0.09<.059){
     col=c(wnd<3?0xffd099:0x6da6c1);d-=.016;
    }
    if(tower&&v>h-.09)col=mix(col,c(0xa6d7dc),.6);
   }
   if(idx%4===0&&Math.abs(f-.5)<.065&&v>=h&&v<h+.10){col=c(0xa8c8d1);d=(layer?.41:.25);}
  }
  if(v<-.62){const ref=.5+.5*Math.sin(u*57+v*15);col=grad(0x253c58,0x0e263b,(-v-.62)*2.65);col=mix(col,c(0xc19c70),ref*.25);d=.15+.035*Math.sin(u*35+v*42);}
  return [d,col];
 }
 function ocean(u,v){
  let col=grad(0xe5c7a2,0x718da6,(v+.05)/1.05),d=.05;
  const sun=Math.hypot((u+.65)*1.6,v-.56);if(sun<.18){col=c(0xffdfaa);d=.20;}
  // Wave face + curling crest; foreground layers are independent depth, not just color.
  const waveLine=-.22+.27*Math.sin((u+.20)*3.2)+.18*Math.exp(-((u-.27)**2)*8);
  if(v<waveLine){col=grad(0x70c7c2,0x123c68,(waveLine-v)*1.35);d=.28+.105*Math.exp(-((v-waveLine+.10)**2)*32);}
  const dx=(u-.36)*1.6,dy=v-.27,rr=Math.hypot(dx,dy),theta=Math.atan2(dy,dx);
  if(rr<.57&&rr>.23&&theta>-.98&&theta<3.12&&u>-.30){const rim=1-Math.abs(rr-.40)/.17;col=grad(0x124b7d,0x83d8cb,rim);d=.23+.22*clamp(rim);if(rr>.49||theta>2.7){col=mix(col,c(0xf3f2d9),.84);d=.45;}}
  if(Math.abs(v-waveLine)<.065){col=mix(col,c(0xf5f2d9),.84);d=.43+.027*Math.sin(u*27);}
  if(v<-.53){const w=.5+.5*Math.sin(10*u+15*v);col=mix(col,c(0x85d5d6),w*.26);d=.26+.10*w;}
  return [d,col];
 }
 function flower(u,v){
  const x=u*1.6,y=v+.02,r=Math.hypot(x,y),a=Math.atan2(y,x);
  let d=.05,col=grad(0x102e36,0x365b4e,(v+1)*.5);
  for(const sign of [-1,1]){
   const X=(x-sign*.54)*Math.cos(.54*sign)+(y+.54)*Math.sin(.54*sign),Y=-(x-sign*.54)*Math.sin(.54*sign)+(y+.54)*Math.cos(.54*sign);
   if(X*X/.38+Y*Y/.048<1){d=.21+.08*Math.sqrt(clamp(1-X*X/.38-Y*Y/.048));col=grad(0x275a4d,0x8ca981,1-Math.abs(Y)*4);}
  }
  const boundary=.75+.21*Math.cos(a*8),inner=.45+.16*Math.cos(a*8+.80);
  if(r<boundary){const z=clamp(1-r/boundary);d=.17+.23*Math.sin(Math.PI*z)+.045*Math.cos(a*8);col=grad(0x9b3b71,0xffd7c3,z+.10);}
  if(r<inner){const z=clamp(1-r/inner);d=.26+.18*Math.sin(Math.PI*z*.88);col=grad(0x9b466e,0xffb7a3,z+.16);}
  if(r<.25){d=.43+.03*Math.sqrt(clamp(1-r/.25));col=grad(0xbd7240,0xffda86,1-r/.25);col=shade(col,.82+.20*noise(u,v));}
  return [d,col];
 }
 function cosmos(u,v){
  const x=u*1.6,y=v,rr=Math.hypot(x,y);
  let col=grad(0x10152f,0x3a426a,(v+1)/2),d=.045;
  if(noise(Math.round(u*32),Math.round(v*20))>.967){col=c(0xe3eaf5);d=.13;}
  const px=x-.13,py=y-.02,R=.64,r=Math.hypot(px,py);
  const a=-.32,xx=px*Math.cos(a)+py*Math.sin(a),yy=-px*Math.sin(a)+py*Math.cos(a),ring=Math.sqrt(xx*xx+yy*yy/.135);
  if(ring>.82&&ring<1.23){col=grad(0xc79568,0xeccba9,(ring-.82)/.41);d=.19+.03*Math.cos(ring*36);}
  if(r<R){const z=Math.sqrt(1-(r/R)**2),light=clamp(.65+.28*(-px/R)+.25*py/R),band=.5+.5*Math.sin(py*20+Math.sin(px*6)*.8);col=shade(grad(0x486b9c,0xcbb1b6,band),light);d=.20+.26*z;}
  if(ring>.82&&ring<1.23&&yy<0){col=grad(0xaa886c,0xffe0b5,(ring-.82)/.41);d=.32+.055*Math.cos(ring*18);}
  const moon=Math.hypot(x+.94,y-.55);if(moon<.16){col=c(0xaabbd3);d=.16+.10*Math.sqrt(1-(moon/.16)**2);}
  return [d,col];
 }
 const pictureFns={mountains:mountain,cityscape:city,ocean,flower,cosmos};
 const pictures={};const tmp=new THREE.Color();
 for(const [id,fn] of Object.entries(pictureFns)){
  const depths=new Float32Array(n),rgb=new Float32Array(n*3);
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
   const k=j*nx+i,u=2*(i+.5)/nx-1,v=1-2*(j+.5)/ny;
   const [h,col]=fn(u,v);depths[k]=clamp(h,.045,maxDepth);
   tmp.setRGB(...col,THREE.SRGBColorSpace);rgb.set([tmp.r,tmp.g,tmp.b],k*3);
  }
  pictures[id]={depths,rgb};
 }
 const cold=new THREE.Color(0x264967),hot=new THREE.Color(0x64e4d3),gold=new THREE.Color(0xf5c78b),col=new THREE.Color();
 const blank=new THREE.Object3D();let elapsed=0,acc=0,showTime=0;
 function drawHeader(){
  const g=screen.g,grad=g.createLinearGradient(0,0,1600,150);grad.addColorStop(0,"#112734");grad.addColorStop(1,"#17242f");g.fillStyle=grad;g.fillRect(0,0,1600,150);
  g.fillStyle="#86ded9";g.font="bold 29px Arial";g.fillText("ПУЛЬС КОМАНДЫ  /  КИНЕТИЧЕСКАЯ СТЕНА",32,34);
  g.fillStyle="#f1f5f4";g.font="bold 45px Arial";g.fillText(modes[state.mode],32,96);
  g.fillStyle="#91aebc";g.font="23px Arial";g.fillText("64 × 40  ·  2560 объёмных пикселей  ·  "+(state.auto?"автогалерея":"ручной выбор"),32,130);
  g.fillStyle="#b6e4df";g.font="bold 29px Arial";g.fillText(state.active+" / 10 вкладов",1118,46);
  for(let i=0;i<10;i++){g.fillStyle=state.roles[i]?"#8ae5d0":"#324f60";g.fillRect(1118+i*44,65,35,45);g.fillStyle=state.roles[i]?"#18382f":"#b3c8d2";g.font="bold 18px Arial";g.fillText(String(i+1),1126+i*44,94);}
  screen.tex.needsUpdate=true;
 }
 function act(i){if(!Number.isInteger(i)||i<0||i>9)return false;state.roles[i]=!state.roles[i];state.active=state.roles.filter(Boolean).length;state.changes++;padIndicators[i].material.emissiveIntensity=state.roles[i]?2:.12;drawHeader();return true;}
 function setMode(id,manual=true){if(!Object.hasOwn(modes,id))return false;state.mode=id;showTime=0;if(manual)state.auto=false;drawHeader();return true;}
 function setAuto(value){state.auto=!!value;showTime=0;if(state.auto&&!sequence.includes(state.mode))state.mode=sequence[0];drawHeader();}
 function reset(){state.roles.fill(false);state.active=0;state.changes=0;padIndicators.forEach(o=>o.material.emissiveIntensity=.12);drawHeader();}
 function update(dt){
  elapsed+=dt;showTime+=dt;acc+=dt;
  if(state.auto&&showTime>=12){const idx=sequence.indexOf(state.mode);setMode(sequence[(idx+1)%sequence.length],false);}
  if(acc<.032&&dt!==0)return;const delta=acc;acc=0;
  const alpha=dt===0?1:1-Math.exp(-Math.max(.016,delta)*4.8),power=state.active/10,picture=pictures[state.mode];
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
   const k=j*nx+i,x=(i+.5-nx/2)*cell,y=cy+(ny/2-j-.5)*cell,u=2*(i+.5)/nx-1,v=1-2*(j+.5)/ny;
   let h=.06;
   if(picture){
    // Full composition visible with no participants; team contributions deepen and animate selected details.
    h=.045+(picture.depths[k]-.045)*(.84+.16*power);
    if(state.active)h+=.012*power*Math.sin(x*6+v*4-elapsed*2.1)*clamp((h-.045)*5);
    col.setRGB(picture.rgb[k*3],picture.rgb[k*3+1],picture.rgb[k*3+2]);
   }else{
    if(state.mode==="wave")h=.07+(.14+.22*power)*(.5+.5*Math.sin(u*8+v*5-elapsed*1.7));
    if(state.mode==="terrain")h=.045+(.22+.20*power)*(Math.exp(-((u+.42)**2*6+(v-.15)**2*4))+.78*Math.exp(-((u-.36)**2*7+(v+.24)**2*6)));
    if(state.mode==="team"){const X=u*1.35,Y=v*1.13,heart=(X*X+Y*Y-1)**3-X*X*Y*Y*Y;h=.055+(heart<0?(.25+.16*power)*(.96+.04*Math.sin(elapsed*3)):0);}
    for(let r=0;r<10;r++)if(state.roles[r]){const rx=(r%5-2)*.34,ry=r<5?.45:-.45,d=Math.hypot(u-rx,v-ry);
     if(state.mode==="impulse")h+=.24*Math.exp(-((d-(elapsed*.57+r*.19)%2.1)**2)*37);
     else if(state.mode!=="team")h+=.028*Math.exp(-d*d*6);
    }
    col.copy(cold).lerp(state.mode==="team"?gold:hot,clamp((h-.04)/.40));
   }
   h=clamp(h,.045,maxDepth);heights[k]+=(h-heights[k])*alpha;
   const off=k*3;colors[off]+=(col.r-colors[off])*alpha;colors[off+1]+=(col.g-colors[off+1])*alpha;colors[off+2]+=(col.b-colors[off+2])*alpha;
   const d=heights[k];
   blank.position.set(x,y,backZ+d/2);blank.rotation.set(0,0,0);blank.scale.set(1,1,d);blank.updateMatrix();pins.setMatrixAt(k,blank.matrix);
   blank.position.set(x,y,backZ+d+.006);blank.scale.set(1,1,1);blank.updateMatrix();caps.setMatrixAt(k,blank.matrix);
   col.setRGB(colors[off],colors[off+1],colors[off+2]);caps.setColorAt(k,col);
  }
  pins.instanceMatrix.needsUpdate=caps.instanceMatrix.needsUpdate=true;if(caps.instanceColor)caps.instanceColor.needsUpdate=true;
 }
 drawHeader();update(0);
 return {root,state,pads,pins,caps,heights,colors,modes,sequence,setMode,setAuto,act,reset,update,dimensions:{columns:nx,rows:ny,width:W,height:H,maxDepth,backZ,centerY:cy}};
}
