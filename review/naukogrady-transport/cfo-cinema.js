/* FAZA — cinematic display pass. Local shaders, no third-party runtime.
   All additions remain within approved virtual exhibit footprints.
   This is realtime artistic visualization, not photometric lighting design. */
export function createCinema(THREE,renderer,scene,canvas,mobile){
 const caps=renderer.capabilities;
 const hdr=!!renderer.extensions.has("EXT_color_buffer_float");
 const type=hdr?THREE.HalfFloatType:THREE.UnsignedByteType;
 const gl=renderer.getContext();let msaa=0;
 try{const counts=Array.from(gl.getInternalformatParameter(gl.RENDERBUFFER,hdr?gl.RGBA16F:gl.RGBA8,gl.SAMPLES)||[]);msaa=counts.filter(n=>n<=4).reduce((a,b)=>Math.max(a,b),0);}catch(_){}
 const main=new THREE.WebGLRenderTarget(1,1,{type,depthBuffer:true,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});
 const bright=new THREE.WebGLRenderTarget(1,1,{type,depthBuffer:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});
 const blur=bright.clone();
 for(const target of [main,bright,blur])target.texture.colorSpace=THREE.LinearSRGBColorSpace;
 const ortho=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
 const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2));
 quad.frustumCulled=false;const post=new THREE.Scene();post.add(quad);
 const vert="varying vec2 vUv; void main(){vUv=uv; gl_Position=vec4(position.xy,0.,1.);}";
 const make=(uniforms,fragmentShader,toneMapped=false)=>new THREE.ShaderMaterial({uniforms,vertexShader:vert,fragmentShader,depthTest:false,depthWrite:false,toneMapped});
 const threshold=make({image:{value:main.texture},threshold:{value:hdr?.92:.72}},`
 varying vec2 vUv;uniform sampler2D image;uniform float threshold;
 void main(){vec3 c=texture2D(image,vUv).rgb;float l=max(c.r,max(c.g,c.b));float w=smoothstep(threshold,threshold+.65,l);gl_FragColor=vec4(c*w,1.);}
 `);
 const gaussian=make({image:{value:bright.texture},direction:{value:new THREE.Vector2()}},`
 varying vec2 vUv;uniform sampler2D image;uniform vec2 direction;
 void main(){vec3 c=texture2D(image,vUv).rgb*.227027;
 c+=(texture2D(image,vUv+direction*1.384615).rgb+texture2D(image,vUv-direction*1.384615).rgb)*.316216;
 c+=(texture2D(image,vUv+direction*3.230769).rgb+texture2D(image,vUv-direction*3.230769).rgb)*.070270;
 gl_FragColor=vec4(c,1.);}
 `);
 const compose=make({image:{value:main.texture},glow:{value:bright.texture},pixel:{value:new THREE.Vector2(1,1)},strength:{value:.14},vignette:{value:.09},grade:{value:1}},`
 varying vec2 vUv;uniform sampler2D image,glow;uniform vec2 pixel;uniform float strength,vignette,grade;
 float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
 void main(){
  vec3 c=texture2D(image,vUv).rgb;
  vec3 a=texture2D(image,vUv+vec2(pixel.x,0.)).rgb,b=texture2D(image,vUv-vec2(pixel.x,0.)).rgb;
  vec3 d=texture2D(image,vUv+vec2(0.,pixel.y)).rgb,e=texture2D(image,vUv-vec2(0.,pixel.y)).rgb;
  float gx=abs(lum(a)-lum(b)),gy=abs(lum(d)-lum(e));float edge=max(gx,gy);
  float aa=smoothstep(.04,.40,edge)*.12;
  c=mix(c,gx>gy?(a+b)*.5:(d+e)*.5,aa);
  c+=texture2D(glow,vUv).rgb*strength;
  float l=lum(c);c=mix(c,c*mix(vec3(.94,1.00,1.08),vec3(1.035,1.00,.955),smoothstep(.06,.68,l)),grade*.65);
  c*=1.-vignette*smoothstep(.21,.76,length((vUv-.5)*vec2(1.1,1.)));
  gl_FragColor=vec4(max(c,vec3(0.)),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }
 `,true);
 const modes={cinema:"Кино · мягкое свечение",balanced:"Баланс · облегчённый свет",fast:"Быстро · без постобработки"};
 let quality=mobile?"balanced":"cinema",w=0,h=0,broken=false;
 try{const saved=localStorage.getItem("faza.cfo.cinema.v1");if(Object.hasOwn(modes,saved))quality=saved;}catch(_){}
 const size=new THREE.Vector2();
 function resize(width,height){
  w=width;h=height;
  const maxDpr=quality==="cinema"?1.65:quality==="balanced"?1.15:1;
  const preferred=quality==="cinema"?Math.max(1.35,window.devicePixelRatio||1):window.devicePixelRatio||1;
  renderer.setPixelRatio(Math.max(.65,Math.min(preferred,maxDpr,1920/width,1200/height)));
  const samples=quality==="cinema"?msaa:quality==="balanced"?Math.min(2,msaa):0;
  if(main.samples!==samples){main.samples=samples;main.dispose();}
  renderer.setSize(width,height,false);
  renderer.getDrawingBufferSize(size);
  const W=Math.max(1,Math.floor(size.x)),H=Math.max(1,Math.floor(size.y));
  main.setSize(W,H);
  const div=quality==="cinema"?3:5;
  bright.setSize(Math.max(1,Math.floor(W/div)),Math.max(1,Math.floor(H/div)));blur.setSize(bright.width,bright.height);
  compose.uniforms.pixel.value.set(1/W,1/H);
 }
 function setQuality(q){if(!Object.hasOwn(modes,q))return false;quality=q;if(w&&h)resize(w,h);try{localStorage.setItem("faza.cfo.cinema.v1",q);}catch(_){}return true;}
 function render(camera,top=false){
  if(quality==="fast"||broken){renderer.setRenderTarget(null);renderer.render(scene,camera);return;}
  const old=renderer.getRenderTarget(),shadow=renderer.shadowMap.autoUpdate;
  try{
   renderer.setRenderTarget(main);renderer.clear();renderer.render(scene,camera);
   renderer.shadowMap.autoUpdate=false;
   quad.material=threshold;renderer.setRenderTarget(bright);renderer.render(post,ortho);
   quad.material=gaussian;gaussian.uniforms.image.value=bright.texture;gaussian.uniforms.direction.value.set(1/bright.width,0);
   renderer.setRenderTarget(blur);renderer.render(post,ortho);
   gaussian.uniforms.image.value=blur.texture;gaussian.uniforms.direction.value.set(0,1/bright.height);
   renderer.setRenderTarget(bright);renderer.render(post,ortho);
   compose.uniforms.strength.value=top?.022:quality==="cinema"?.105:.055;
   compose.uniforms.vignette.value=top?0:quality==="cinema"?.105:.045;
   compose.uniforms.grade.value=top?.4:1;
   quad.material=compose;renderer.setRenderTarget(null);renderer.render(post,ortho);
  }catch(e){broken=true;console.warn("Cinema fallback",e);renderer.setRenderTarget(null);renderer.shadowMap.autoUpdate=shadow;renderer.render(scene,camera);}
  finally{renderer.shadowMap.autoUpdate=shadow;renderer.setRenderTarget(old);}
 }
 return {modes,resize,setQuality,render,get quality(){return quality;},get hdr(){return hdr;},get samples(){return main.samples;},get fallback(){return broken;}};
}

export function finishExhibits(THREE,cfo){
 const mat=(color,roughness,metalness)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
 const metal=new THREE.MeshPhysicalMaterial({color:0x879da7,roughness:.27,metalness:.78,clearcoat:.22,clearcoatRoughness:.22});
 const charcoal=new THREE.MeshPhysicalMaterial({color:0x18272e,roughness:.32,metalness:.42,clearcoat:.34,clearcoatRoughness:.23});
 const warm=new THREE.MeshBasicMaterial({color:new THREE.Color().setRGB(1.30,1.08,.69),toneMapped:false});
 const cyan=new THREE.MeshBasicMaterial({color:new THREE.Color().setRGB(.28,1.40,1.36),toneMapped:false});
 const unit=new THREE.BoxGeometry(1,1,1);
 function b(p,w,h,d,m,x,y,z){const o=new THREE.Mesh(unit,m);o.scale.set(w,h,d);o.position.set(x,y,z);o.castShadow=false;o.receiveShadow=true;p.add(o);return o;}
 const palette={"cfo-family":{name:"01  /  СЕРВИСЫ",sub:"ОДИН ДЕНЬ СЕМЬИ",color:"#e5c28a",w:5.4,d:2.4},"cfo-city":{name:"02  /  СЕТИ",sub:"ГОРОД ПРОТИВ ИИ",color:"#9ce8f1",w:5.7,d:3.45},"cfo-scope":{name:"03  /  ПЛАНИРОВКА",sub:"CITYSCOPE",color:"#a7d6a5",w:4.4,d:2.8},"cfo-transform":{name:"04  /  ФОРМА",sub:"ПУЛЬС КОМАНДЫ",color:"#99d8d1",w:4.2,d:2.1},"cfo-robots":{name:"05  /  КИНЕТИКА",sub:"РОБОТЫ · ДИАЛОГ",color:"#e8c1dd",w:7.4,d:4.2}};
 const seenMaterials=new Set();
 for(const entry of cfo.rootList){
  if(entry.id==="cfo-transform")continue; // Vertical relief has its own designed frame and console.
  const p=entry.root,info=palette[entry.id];if(!info)continue;
  const {w,d}=info,robots=entry.id==="cfo-robots",city=entry.id==="cfo-city",top=robots?.138:city?.68:.72;
  // Fine brushed metal fascia and luminous reveal. Stay inside the original footprint.
  for(const z of [-d/2+.033,d/2-.033]){
   b(p,w-.18,.050,.022,metal,0,top-.045,z);
   b(p,w-.32,.012,.014,robots?warm:cyan,0,top-.076,z);
  }
  for(const x of [-w/2+.038,w/2-.038]){
   b(p,.020,.050,d-.18,metal,x,top-.045,0);
   b(p,.012,.012,d-.32,robots?warm:cyan,x,top-.076,0);
  }
  if(!robots){
   const front=d/2-(city?.054:.162);
   // Vent slots on the visible front cabinet, small enough not to modify navigation.
   for(const side of [-1,1]){
    for(let i=0;i<11;i++)b(p,.072,.014,.006,charcoal,side*(w*.32+i*.076-.38),.40,front);
   }
   const c=document.createElement("canvas");c.width=1024;c.height=192;
   const g=c.getContext("2d");const grad=g.createLinearGradient(0,0,1024,192);grad.addColorStop(0,"#17242b");grad.addColorStop(1,"#273c44");g.fillStyle=grad;g.fillRect(0,0,1024,192);
   g.fillStyle=info.color;g.fillRect(0,0,12,192);g.font="bold 44px Arial";g.fillText(info.name,38,64);g.font="bold 50px Arial";g.fillStyle="#eff5f5";g.fillText(info.sub,38,137);
   const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
   const frame=new THREE.MeshBasicMaterial({map:tex,toneMapped:false});
   const plate=new THREE.Mesh(new THREE.PlaneGeometry(Math.min(1.65,w*.43),.31),frame);plate.position.set(0,.40,front+.004);p.add(plate);plate.castShadow=false;
  }
  // Improve neutral display housing materials without changing screen art or any input targets.
  p.traverse(o=>{
   if(!o.isMesh||!o.material||Array.isArray(o.material))return;
   const m=o.material;if(seenMaterials.has(m))return;seenMaterials.add(m);
   if(m.isMeshStandardMaterial&&m.emissiveIntensity>.35&&m.emissive?.getHex()!==0)m.emissiveIntensity=Math.min(3.2,m.emissiveIntensity*1.12);
  });
 }
}
