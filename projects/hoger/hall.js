/* HÖGER × Планари. Авторская модель холла, проекция камеры 25,21 мм.
   hall.webp — нейтральное освещение. wall.webp — проход шейдера панелей.
   Только образец отделки. Точный раскрой показывает отдельная схема. */
(() => {
  'use strict';
  const baseURL = document.currentScript?.src || document.baseURI;
  const load = name => new Promise((ok,fail) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => fail(new Error('Не удалось загрузить модель холла'));
    img.src = new URL(name, baseURL).href;
  });
  const targets = new WeakMap();
  let assets, scene;
  const clamp = (x,lo=0,hi=1) => Math.min(hi, Math.max(lo,x));
  const random = new Float32Array(256*256);
  let seed=127;
  for (let i=0;i<random.length;i++) {
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    random[i]=seed/2147483648-1;
  }
  const n = (x,y) => random[(x&255)+((y&255)<<8)];
  function raster(w,h) {
    const bitmap = typeof OffscreenCanvas!=='undefined' ? new OffscreenCanvas(w,h) : document.createElement('canvas');
    bitmap.width=w;bitmap.height=h;
    return bitmap.getContext('2d',{willReadFrequently:true});
  }
  function mapScene(images,w,h) {
    if (scene && scene.w===w && scene.h===h) return scene;
    const c=raster(w,h);
    c.imageSmoothingQuality='high';
    c.drawImage(images[0],0,0,w,h);
    const original=c.getImageData(0,0,w,h);
    c.drawImage(images[1],0,0,w,h);
    const matte=c.getImageData(0,0,w,h).data;
    let polished=null;
    if(images[2]){
      c.drawImage(images[2],0,0,w,h);
      polished=c.getImageData(0,0,w,h).data;
    }
    const a=0.158620119, b=0.855689466;
    const u=new Float32Array(w), d=new Float32Array(w);
    const start=new Float32Array(w), sy=new Float32Array(w);
    const alpha=new Uint8Array(w*h), rows=new Int32Array(h*2);
    for(let i=0;i<w;i++){
      const t=((i+.5)/w-a)/(b-a);
      const H=.55353129+.26260103*t;
      u[i]=6400*t*.81613232/H;
      sy[i]=3190/H/h;
      start[i]=3250+(.202055275-.151468873*t)*3190/H-sy[i]*.5;
      if(i) d[i]=u[i]-u[i-1];
    }
    for(let y=0;y<h;y++) {
      let left=w,right=0;
      for(let x=0;x<w;x++){
        const i=y*w+x,value=matte[i*4];
        if(value) {
          left=Math.min(x,left);right=x+1;
          alpha[i]=value;
        }
      }
      rows[2*y]=left;rows[2*y+1]=right;
    }
    scene={w,h,original,u,d,start,sy,rows,alpha,polished};
    return scene;
  }
  // Recover the fine grain separately from the lighting of the swatch.
  function sampleGrain(sample) {
    if (!sample || !sample.width || !sample.height) return null;
    const size=128;
    const c=raster(size,size);
    let data;
    try {
      c.drawImage(sample,0,0,size,size);
      data=c.getImageData(0,0,size,size).data;
    } catch { return null; }
    const l=new Float32Array(size*size), f=l.slice();
    for(let j=0;j<l.length;j++) l[j]=data[4*j]*.26+data[4*j+1]*.65+data[4*j+2]*.09;
    for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
      let sum=0;
      for(let j=-4;j<=4;j+=2) for(let k=-4;k<=4;k+=2)
        sum+=l[clamp(y+j,0,127)*size+clamp(x+k,0,127)];
      f[y*size+x]=clamp(l[y*size+x]-sum/25,-19,19);
    }
    return f;
  }
  const palette = {
    'HM': [1,.23,1.3], 'Cross HM':[2,.19,1.1],
    'Глянец':[0,.58,.06], 'Мат':[0,0,.48], 'Муар':[0,.04,2.04],
    M:[0,0,.7], M8:[0,1,.04], SB:[1,.10,1.8],
    'Cross HMir':[3,.7,.95], HMir:[1,.83,1],
    'Vib KM':[4,.19,1.9], 'Vib KMir':[4,.7,1.7], VC:[5,.16,2],
    'Vib mS':[6,.16,1.6], 'Vib mXL':[7,.24,1.6], VM:[8,.18,1.6]
  };
  function grain(mode,x,y){
    const base=n(x,y);
    switch(mode) {
      case 1:return n(x,y/124)*2.5+base*.9;
      case 2:return n(x,y/90)*1.8+n(y,x/90)*1.8+base;
      case 3:return n(x+y,y/110)*1.7+n(x-y,x/110)*1.7+base;
      case 4:case 6:case 7:case 8:{
        const r=mode===4?54:mode===6?26:mode===7?105:65;
        const xa=x/r+.17,ya=y/r+.52,tx=Math.floor(xa),ty=Math.floor(ya);
        let value=0;
        for(let i=0;i<2;++i) for(let j=0;j<2;++j){
          const dx=xa-tx-i, dy=ya-ty-j;
          const dist=Math.sqrt(dx*dx+dy*dy);
          const phase=(n(tx+i,ty+j)+1)*63;
          value+=n(dist*r*1.22+phase,phase)*Math.max(0,1-dist)*3;
        }
        return value+.78*base;
      }
      case 5:return base+n(x+Math.round(y*.45),y/17)+n(y-Math.round(x*.82),x/24);
      default:return base;
    }
  }
  function shading(color,gloss) {
    const table=new Float32Array(256);
    for(let i=0;i<256;i++){
      const v=i/165;
      const diffuse=(color*.94+12)*Math.pow(v, .97+gloss*.43);
      const spec=Math.pow(Math.max(0,(i-142)/114),2.03)*(49+gloss*34)*(1-color/266);
      const out=diffuse+spec;
      table[i]=out<217?out:217+38*(1-Math.exp((217-out)/38));
    }
    return table;
  }
  function steel(ctx,src,opts) {
    const {w,h,original,u,d,start,sy,rows,alpha,polished}=src;
    const image=ctx.createImageData(w,h), data=image.data;
    data.set(original.data);
    const hex=String(opts.hex||'').trim();
    const rgb=/^#?[a-f0-9]{6}$/i.test(hex) ? parseInt(hex.replace('#',''),16) : 0xb59f7e;
    const [mode,gloss,amount]=palette[opts.texture]||palette.HM;
    const g=opts.texture==='M8' ? null : sampleGrain(opts.sample);
    const panelWidth=clamp(parseFloat(opts.width)||800,80,4800);
    const glossMix=polished?gloss*gloss*.94:0;
    const panelHeight=clamp(parseFloat(opts.height)||800,80,4800);
    const R=shading(rgb>>>16,gloss), G=shading((rgb>>>8)&255,gloss), B=shading(rgb&255,gloss);
    const joints=new Float32Array(w),highlights=new Float32Array(w),light=new Float32Array(w);
    const mapU=new Uint8Array(w);
    for(let i=0;i<w;i++){
      const p=u[i],sz=d[i];
      const index=Math.round(p/panelWidth);
      const dist=p-panelWidth*index;
      const gap=clamp(4.05/sz+.5-Math.abs(dist)/sz);
      joints[i]=gap;
      highlights[i]=clamp(.97-Math.abs((dist-5.8)/sz))*29;
      // Reflections of the opposite windows on high-gloss surfaces.
      const window=(p+.1)/1648, phase=window-Math.floor(window);
      const reflection=Math.min(1,Math.min(phase,1-phase)*16);
      light[i]=gloss*gloss*(reflection-.53)*.08
        +n(Math.floor(p/panelWidth),45)*(.014+gloss*.026);
      const tx= Math.floor(p*.285)&255;
      mapU[i]=tx>127?255-tx:tx;
    }
    for(let y=0;y<h;y++) {
      for(let x=rows[2*y];x<rows[2*y+1];x++) {
        const k=y*w+x;
        if(!alpha[k]) continue;
        const z=start[x]-sy[x]*y;
        const dx=u[x], row=Math.round((z-60)/panelHeight);
        const dst=z-60-panelHeight*row;
        const gy=clamp(4.05/sy[x]+.5-Math.abs(dst)/sy[x]);
        const seam=Math.max(joints[x],gy);
        const edge=Math.max(highlights[x],clamp(.97-Math.abs((dst+5.8)/sy[x]))*29);
        const shadow=clamp(1.05-Math.abs((dst-7.9)/sy[x]))*14;
        const yi=Math.floor(z*.285)&255;
        const texture=g ? g[mapU[x]+128*(yi>127 ? 255-yi:yi)] : 0;
        const t=grain(mode,x,y)*amount+texture*(.33+.14*amount);
        const factor=(1-.93*seam)*(1+light[x]+n(Math.floor(dx/panelWidth),Math.floor((z-60)/panelHeight))*.012);
        const delta=(edge-shadow+t)*(1-seam)+seam*6;
        const i=k*4,a=alpha[k]/255;
        let r=data[i],green=data[i+1],b=data[i+2];
        if (glossMix>.01) {
          r+=Math.round((polished[i]-r)*glossMix);
          green+=Math.round((polished[i+1]-green)*glossMix);
          b+=Math.round((polished[i+2]-b)*glossMix);
        }
        data[i]=data[i]*(1-a)+a*(R[r]*factor+delta);
        data[i+1]=data[i+1]*(1-a)+a*(G[green]*factor+delta);
        data[i+2]=data[i+2]*(1-a)+a*(B[b]*factor+delta);
      }
    }
    ctx.putImageData(image,0,0);
  }
  window.renderHall=async function renderHall(canvas,options={}) {
    const request={};
    targets.set(canvas,request);
    assets ||= Promise.all([load('hall.webp'),load('wall.webp'),load('mirror.webp').catch(()=>null)]);
    let images;
    try {images=await assets;}
    catch (error) { assets=null; throw error; }
    if (targets.get(canvas)!==request || !canvas.width || !canvas.height) return;
    const ctx=canvas.getContext('2d');
    const src=mapScene(images,canvas.width,canvas.height);
    steel(ctx,src,options);
    return canvas;
  };
})();
