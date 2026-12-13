export const sites=[
 {view:'npz_fragment',label:'НПЗ',name:'Нефтеперерабатывающий завод',desc:'Подготовка и перегонка',color:'#ffbd65',first:'primary_distillation'},
 {view:'overview',label:'КГПТО',name:'Комплекс глубокой переработки тяжёлых остатков',desc:'Гидрокрекинг остатков',color:'#53e4ce',first:'liquid_hydrocracking'},
 {view:'gasoline_north_fragment',label:'Завод бензинов',name:'Завод бензинов',desc:'Крекинг и смешение',color:'#80beff',first:'catalytic_cracking'}]
export const siteFor=k=>k?.startsWith('npz')?0:k?.startsWith('gasoline')?2:k==='kgpto'?1:-1
export const zones={
 site:[0,1,2],crude_feed:[0],primary_distillation:[0],distillate_hydrotreating:[0],liquid_hydrocracking:[1],hydrocracking_separation:[1],gas_phase_hydrocracking:[1],product_fractionation:[1],gas_fractionation:[1],catalytic_cracking:[2],gasoline_blending:[2],residue_treatment:[1],kogg_production:[0],bitumen_production:[0],sulfur_recovery:[0,1],hydrogen_production:[1],air_separation:[1],process_utilities:[0,1,2],condensate_processing:[2],visbreaking:[0],finished_products:[0,1,2]}
export function districtView(views){
 const targets=sites.map(s=>views.find(v=>v.id===s.view).target)
 const [a,b,c]=targets
 const center=a.map((v,i)=>(v+c[i])*.5),len=Math.hypot(c[0]-a[0],c[2]-a[2])
 const off=[(a[2]-c[2])*.99,len*1.52,(c[0]-a[0])*.99]
 return {targets,center,off}
}
export function line(ctx,a,b,color,t,lift,wide=1,animate=true){
 const cx=(a.x+b.x)*.5,cy=(a.y+b.y)*.5-lift
 const point=p=>[(1-p)**2*a.x+2*p*(1-p)*cx+p*p*b.x,(1-p)**2*a.y+2*p*(1-p)*cy+p*p*b.y]
 ctx.save();ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.quadraticCurveTo(cx,cy,b.x,b.y)
 ctx.strokeStyle='#082335aa';ctx.lineWidth=6*wide;ctx.stroke()
 ctx.strokeStyle=color;ctx.lineWidth=2*wide;ctx.stroke()
 for(const p of [.55]){
  const [x,y]=point(p),[u,v]=point(p+.01);ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(v-y,u-x))
  ctx.beginPath();ctx.moveTo(-6*wide,-5*wide);ctx.lineTo(3*wide,0);ctx.lineTo(-6*wide,5*wide);ctx.strokeStyle=color;ctx.lineWidth=3*wide;ctx.stroke();ctx.restore()
 }
 if(animate)for(let i=0;i<2;i++){
  const p=(t+i/2)%1,[x,y]=point(p);ctx.beginPath();ctx.arc(x,y,3.8*wide,0,Math.PI*2);ctx.shadowBlur=10*wide;ctx.shadowColor=color;ctx.fillStyle='#fff';ctx.fill()
 }
 ctx.restore()
}

