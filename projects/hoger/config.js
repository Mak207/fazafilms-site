(()=>{
'use strict';
const $=q=>document.querySelector(q),$$=q=>Array.from(document.querySelectorAll(q));
const n=(v,p=2)=>Number(v).toLocaleString('ru-RU',{maximumFractionDigits:p}),money=v=>n(v)+' ₽',esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const metals=['Сталь AISI 304','Сталь AISI 430','Алюминий','Латунь','Медь','Оцинкованная сталь'],paints=['Без покрытия','PVD','Порошковая окраска'],colors=['Prestige Gold','Champagne','Nickel Silver','Silver','Dark Gold','Smoky Black','Red Bronze','Rose Gold Halmek','Rosy','Onyx Black','Light Bronze','Rose Gold HWA','Brass','Bronze'];
const finish=['HM','Cross HM','M','M8','SB','Cross HMir','HMir','Vib KM','Vib KMir','VC','Vib mS','Vib mXL','VM','Стандартная шлифовка','Стандартная полировка'],desc=['направленная шлифовка','перекрёстная шлифовка','матовая поверхность','зеркало','сатинирование','диагональная на зеркале','шлифовка на зеркале','перекрывающиеся круги','круги на зеркале','хаотичная шлифовка','мелкие круги','крупные круги','круговая шлифовка','',''];
const effects=['Мат','Глянец','Муар'],syst=['RAL Classic','NCS'],baseColors=['#b9babb','#acafb2','#c0c6c9','#ccb379','#c8815a','#a7b0b7'];
const defs={w:6400,h:3200,count:2,dw:1400,dh:2400,pw:800,ph:800,m:0,c:1,f:0,k:1,afp:0,sys:0,ral:7021,ncs:'S 4005-Y20R',hex:'#aba095',e:0};
const fields=[['w','Ширина стены, мм',1200,24000],['h','Высота стены, мм',2000,8000],['count','Проёмы',0,4],['pw','Ширина панели, мм',200,1250],['dw','Ширина проёма, мм',600,3000],['dh','Высота проёма, мм',1500,4000],['ph','Высота панели, мм',200,2500]];
const dimNames=fields.map(v=>v[0]), makeOpt=(text,id)=>'<option value="'+id+'">'+esc(text)+'</option>';
const swatch=(i,j)=>'background-image:url(swatches.webp);background-position:'+i*100/13+'% '+(j>=13?0:j)*100/12+'%';
const atlas=new Image();atlas.src='swatches.webp';
const defaultSel=()=>({...defs}),clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
let s=defaultSel(),snapshot=null,page=0,mode='plan',error='',stats,timer;
function normalize(o){
 const v=defaultSel();
 for(const [k,l,a,b] of fields)if(Number.isInteger(o[k]))v[k]=clamp(o[k],a,b);
 for(const [k,m] of Object.entries({m:5,c:2,f:14,k:13,afp:1,sys:1,e:2}))if(Number.isInteger(o[k]))v[k]=clamp(o[k],0,m);
 if(Number.isInteger(o.ral)&&RAL[o.ral])v.ral=o.ral;
 if(/^#[\da-fA-F]{6}$/.test(o.hex))v.hex=o.hex;
 if(typeof o.ncs==='string'&&/^[\dA-Za-z \-]{0,24}$/.test(o.ncs))v.ncs=o.ncs;
 if(v.m>=2&&v.c===1)v.c=0;
 if(v.c!==1&&v.f===3&&v.m===1)v.f=2;
 if(v.c===2||![0,1,3].includes(v.m))v.afp=0;
 if(v.m>=2)v.f=0;
 return v;
}
function valid(v){
 if(v.count>0&&v.dw*v.count+100*(v.count+1)>v.w)return 'Увеличьте ширину стены или уменьшите проёмы. Оставьте между ними и по краям хотя бы 100 мм.';
 if(v.count>0&&v.dh>v.h)return 'Высота проёма не может превышать высоту стены.';
 if(v.c===2&&v.sys===1&&!v.ncs.trim())return 'Укажите код цвета NCS.';
 return '';
}
function shade(v){return v.c===1?colors[v.k]:v.c===0?metals[v.m]+' · натуральный':(v.sys?'NCS '+v.ncs:'RAL '+v.ral)}
function texture(v){return v.c===2?effects[v.e]:v.m>1?'Натуральная':finish[v.f]}
function look(v){
 let hex=v.c===2?(v.sys?v.hex:RAL[v.ral][0]):baseColors[v.m],sample=null;
 if(v.m<2&&v.c!==2&&atlas.naturalWidth){
  sample=document.createElement('canvas');sample.width=sample.height=150;
  const ctx=sample.getContext('2d',{willReadFrequently:true}),idx=v.c===1?v.k:3,j=v.f<13?v.f:(v.c===1?0:v.f===14?3:0);
  ctx.drawImage(atlas,idx*150,j*150,150,150,0,0,150,150);
  const a=ctx.getImageData(j===3?103:3,3,j===3?40:144,144).data,avg=[0,0,0];
  for(let i=0;i<a.length;i+=4)for(let k=0;k<3;k++)avg[k]+=a[i+k];
  hex='#'+avg.map(x=>Math.round(x/(a.length/4)).toString(16).padStart(2,'0')).join('');
 }
 return {hex,sample,texture:v.f===14&&v.c!==2?'M8':texture(v),width:v.pw,height:v.ph};
}
function priceKey(v){
 const mir=[3,5,6,8,14].includes(v.f),black=[5,9].includes(v.k);
 if(v.c===1){
  if(v.m===0&&!mir&&!black&&[0,4].includes(v.k))return 'pvdGold';
  if(v.m===0&&!mir&&!black&&[7,11].includes(v.k))return 'pvdRose';
  return 'pvd'+(v.m===1?'430':'')+(black?'Black':'')+(mir?'Mirror':'')+(v.k===1?'Champagne':'');
 }
 if(v.m>1)return ['','','aluminum','brass','copper','zinc'][v.m];
 if(v.f===2||v.c===2)return v.m?'steel430Matt':'steelMatt';
 return v.m?'steel430':mir?'steelMirror':'steel';
}
function measure(v){
 const key=priceKey(v),p=PRICES[key],sw=p.sheetArea===3.125?1250:1000,sh=sw*2;
 const pw=Math.min(sw,v.pw),ph=Math.min(sh,v.ph),gap=(v.w-v.dw*v.count)/(v.count+1),openings=[],pieces=[];
 for(let i=0;i<v.count;i++)openings.push(Math.round(gap*(i+1))+v.dw*i);
 // Split in horizontal bands. Intersections with openings become rectangular blanks.
 for(let y=0;y<v.h;){
  const next=Math.min(v.h,Math.floor(y/ph+1)*ph,(v.count&&y<v.dh?v.dh:Infinity));
  let spans=[[0,v.w]];
  if(y<v.dh)for(const x of openings){const bay=spans.pop();spans.push([bay[0],x],[x+v.dw,bay[1]])}
  for(const [left,right] of spans){
   for(let x=left;x<right;){const end=Math.min(right,(Math.floor(x/pw)+1)*pw);
    pieces.push({x,y,w:end-x,h:next-y});x=end}
  }y=next
 }
 const area=(v.w*v.h-v.count*v.dw*v.dh)/1e6;
 // Deterministic two-dimensional guillotine packing with fixed grain direction.
 function pack(sort){
  const spare=[],ids=[];let sheets=0;
  for(const t of pieces.slice().sort(sort)){
   let bi=-1,best=Infinity;
   for(let j=0;j<spare.length;j++){
    const b=spare[j];if(b.w<t.w||b.h<t.h)continue;
    const loss=b.w*b.h-t.w*t.h;if(loss<best){bi=j;best=loss;if(!loss)break}
   }
   const b=bi===-1?{w:sw,h:sh,id:++sheets}:spare.splice(bi,1)[0];
   ids.push({part:t,id:b.id});
   const dw=b.w-t.w,dh=b.h-t.h;
   if(dw>0)spare.push({id:b.id,w:dw,h:dw>dh?b.h:t.h});
   if(dh>0)spare.push({id:b.id,w:dw>dh?t.w:b.w,h:dh})
  }
  return {sheets,ids}
 }
 const res=[pack((a,b)=>b.h-a.h||b.w-a.w),pack((a,b)=>b.w-a.w||b.h-a.h),pack((a,b)=>b.h*b.w-a.w*a.h)].sort((a,b)=>a.sheets-b.sheets)[0];
 const sheets=res.sheets,stock=sheets*sw*sh/1e6;
 const unit=sheets>=60&&p.sheetPriceFrom60||sheets>=12&&p.sheetPriceFrom12||p.sheetPrice||p.price*sw*sh/1e6;
 const material=unit*sheets,afp=v.afp?stock*(sheets>=60?1800:sheets>=12?1950:2800):0;
 const powder=v.c===2?Math.max(PRICES.powder.minOrder,PRICES.powder.price*area):0,total=material+powder+afp;
 return {key,p,sw,sh,pw,ph,pieces,area,openings,sheets,stock,unit,material,afp,powder,total,ids:res.ids};
}
function drawing(v,r){
 const scale=Math.min(816/v.w,355/v.h),x=(940-v.w*scale)/2,b=437,h=v.h*scale,w=v.w*scale,y=b-h,e=look(v).hex;
 let g='<svg viewBox="0 0 940 529" role="img" aria-label="Раскладка панелей по заданным размерам" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="t" x2="1" y2=".2"><stop stop-color="#fff" stop-opacity=".34"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-opacity=".1"/></linearGradient></defs>';
 const line=(x,y,X,Y)=>'<path d="M'+x+' '+y+' L'+X+' '+Y+'" fill="none" stroke="#776954" stroke-width="1.25"/>';
 const txt=(x,y,s,fs=21,c='#332c24')=>'<text x="'+x+'" y="'+y+'" font-size="'+fs+'" font-family="Gill,Arial,sans-serif" text-anchor="middle" fill="'+c+'">'+s+'</text>';
 for(let a of r.pieces){
  const xx=x+scale*a.x,yy=b-scale*(a.y+a.h),ww=a.w*scale,hh=a.h*scale;
  const rect='<rect x="'+xx+'" y="'+yy+'" width="'+ww+'" height="'+hh+'" ';
  g+=rect+'fill="'+e+'" stroke="#433e38" stroke-width="1.6"/>'+rect+'fill="url(#t)"/>';
 }
 for(let q of r.openings){
  const xx=x+scale*q,ww=v.dw*scale,yy=b-scale*v.dh;
  g+='<rect x="'+xx+'" y="'+yy+'" width="'+ww+'" height="'+(b-yy)+'" fill="#484443"/><rect x="'+(xx+4)+'" y="'+(yy+5)+'" width="'+Math.max(1,ww-8)+'" height="'+Math.max(1,b-yy-6)+'" fill="url(#t)"/>'+line(xx+ww/2,yy+4,xx+ww/2,b);
  if(ww>73)g+=txt(xx+ww/2,b-25,v.dw+' × '+v.dh,Math.min(18,ww/6),'white');
 }
 g+=line(x,y-17,x+w,y-17)+line(x,y-24,x,y-10)+line(x+w,y-24,x+w,y-10)+txt(470,y-28,n(v.w)+' мм');
 g+=line(x-16,y,x-16,b)+line(x-23,y,x-9,y)+line(x-23,b,x-9,b)+'<g transform="translate('+(x-28)+','+(b-h/2)+') rotate(-90)">'+txt(0,0,n(v.h)+' мм')+'</g>';
 return g+txt(470,491,n(r.area,4)+' м²   •   '+r.pieces.length+' шт.   •   '+r.pw+' × '+r.ph+' мм',24)+'</svg>';
}
function line(a,b,cl=''){return '<div class="priceLine '+cl+'"><span>'+a+'</span><b>'+b+'</b></div>'}
function bill(v,r){
 return line(metals[v.m]+' · 1 мм',n(r.area,4)+' м²')+line('Панели по схеме',r.pieces.length+' шт.')+line('Листы '+r.sw+' × '+r.sh+' мм',r.sheets+' шт.')+line(n(r.unit)+' ₽ за лист',money(r.material))+(r.afp?line('Обработка AFP',money(r.afp)):'')+(r.powder?line('Окраска, ориентир',money(r.powder)):'')+line('Всего за материал',money(r.total),'total')
}
function cut(r){
 const map=new Map();for(let {w,h} of r.pieces){let k=w+' × '+h;map.set(k,(map.get(k)||0)+1)}
 return '<p>Заготовки из листа 1 мм. Расчёт с сохранением направления фактуры, без поворота деталей.</p><table><thead><tr><th>Размер, мм</th><th>Количество</th></tr></thead><tbody>'+Array.from(map,([k,v])=>'<tr><td>'+k+'</td><td>'+v+' шт.</td></tr>').join('')+'</tbody></table><p>Площадь закупки '+n(r.stock,4)+' м². Остатки '+n(r.stock-r.area,4)+' м². Ширина реза, подгибы, технологические зазоры и крепления уточняются при проектировании.</p>';
}
function prices(v,r){
 const list=[r.key,...(v.c===2?['powder']:[]),...(v.afp?['afp']:[])];
 return '<p>Демонстрационные ориентиры на 17 декабря 2026 года. Цены аналогов из открытых прайсов могут отличаться от предложений HÖGER. Расчёт ведётся за целые листы. Для неуказанных в прайсе оттенков и фактур применён ближайший аналог.</p>'+list.map(k=>{
 const p=PRICES[k];return '<section><p><b>'+p.name+'</b> · '+(p.from?'от ':'')+n(p.price)+' '+p.unit+'</p><p>'+p.basis+'</p>'+(p.sheetPriceFrom12?'<p>От 12 листов по '+money(p.sheetPriceFrom12)+', от 60 листов по '+money(p.sheetPriceFrom60)+'.</p>':'')+(k==='afp'?'<p>От 12 листов по 1 950 ₽/м², от 60 по 1 800 ₽/м². Для латуни применён аналог по стали.</p>':'')+'<a class="link" href="'+p.url+'" target="_blank" rel="noopener">'+p.supplier+' ↗</a></section>'
 }).join('')+'<p>Площадь стены за вычетом проёмов '+n(r.area,5)+' м². Для выбранной раскладки запланировано '+r.sheets+' листов по '+money(r.unit)+'. '+(v.c===1?'Цена PVD включает основу из нержавеющей стали.':v.c===2?'Расчёт покрытия одной стороны по площади деталей, без надбавки за подбор цвета.':'')+'</p><p><a class="link" href="https://hoger.pro/services/tin/" target="_blank" rel="noopener">Покрытия HÖGER ↗</a> &nbsp; <a class="link" href="https://ral.ru/classic_colours" target="_blank" rel="noopener">Палитра RAL ↗</a></p>'
}
function options(id,items,field,disabled=[]){
 $(id).innerHTML=items.map((v,i)=>disabled.includes(i)?'':'<button data-key="'+field+'" data-i="'+i+'" class="'+(s[field]===i?'on':'')+'" aria-pressed="'+(s[field]===i)+'">'+v+'</button>').join('');
}
function notice(msg){clearTimeout(timer);$('#toast').hidden=false;$('#toast').textContent=msg;timer=setTimeout(()=>$('#toast').hidden=true,3200)}
function show(html){$('#dialogBody').innerHTML=html;$('#dialog').showModal();$('#dialog').scrollTop=0}
function link(){
 const q=new URLSearchParams();for(const k of Object.keys(defs))if(s[k]!==defs[k])q.set(k,s[k]);q.set('v',1);
 if(snapshot)q.set('a',JSON.stringify(snapshot));
 const u=new URL(location.href);u.search=q.toString();u.hash='config';return u.href
}
function refreshView(){
 const r=stats,duo=mode==='duo';
 $('#compare').hidden=!duo;$('#schematic').hidden=mode!=='plan';$('#view').hidden=mode==='plan';
 if(mode==='plan')$('#schematic').innerHTML=drawing(s,r);
 else{
  const opts={...look(s),width:r.pw,height:r.ph};const ready=[renderHall($('#view'),opts)];
  if(duo&&snapshot){
   ready.push(renderHall($('#other'),look({...snapshot,pw:r.pw,ph:r.ph})));
   $('.leftTag').textContent=shade(snapshot);$('.rightTag').textContent=shade(s);split();
  }
  window.hallReady=Promise.all(ready).catch(()=>{mode='plan';refreshView();notice('Показана схема. Не удалось загрузить интерьер.')});
 }
 $$('#views button').forEach(e=>{e.classList.toggle('on',e.dataset.view===mode);e.setAttribute('aria-pressed',String(e.dataset.view===mode))});
 $('#current').textContent=shade(s)+(s.c===0&&s.m>=2?'':' · '+texture(s));
 $('#pin').textContent=snapshot?'Обновить образец для сравнения':'Сохранить для сравнения';
 $('#viewNote').textContent=mode==='plan'?'Размеры в миллиметрах. Панели у проёмов разделены на прямоугольные детали.':duo?'Двигайте границу. Слева сохранённый образец, справа текущий. Геометрия проёмов показана на раскладке.':'Пример отделки на холле с двумя лифтами. Размеры стены и число проёмов показаны на раскладке.';
}
function split(){let v=$('#swipe').value;$('#divider').style.left=v+'%';$('#other').style.clipPath='inset(0 '+(100-v)+'% 0 0)'}
function geo(){
 $('#geo').innerHTML=fields.map(([id,text,a,b])=>'<label>'+text+(id==='count'?'<select id="count">'+[0,1,2,3,4].map(t=>makeOpt(t+' шт.',t)).join('')+'</select>':'<input id="'+id+'" inputmode="numeric" min="'+a+'" max="'+b+'" type="number" step="1" required>')+'</label>').join('');
 fillGeo()
}
function sheetSize(v){return PRICES[priceKey(v)].sheetArea===3.125?[1250,2500]:[1000,2000]}
function fillGeo(){for(const k of dimNames)$('#'+k).value=s[k];$('#dw').disabled=$('#dh').disabled=!s.count}
function forms(){
 options('#metals',metals,'m');options('#coats',paints,'c',s.m<2?[]:[1]);options('#effects',effects,'e');options('#systems',syst,'sys');
 $('#steelPanel').hidden=s.m>=2||s.c===2;$('#pvd').hidden=s.c!==1;$('#paintPanel').hidden=s.c!==2;
 $('#afpRow').hidden=s.c===2||![0,1,3].includes(s.m);$('#afp').checked=!!s.afp;
 $('#ralBox').hidden=!!s.sys;$('#ncsBox').hidden=!s.sys;$('#ral').value=s.ral;$('#customColor').value=s.hex;$('#ncs').value=s.ncs;
 $('.ralRow span').style.background=RAL[s.ral][0];
 $('#surface').innerHTML=finish.map((k,i)=>i===3&&s.c===0&&s.m===1?'':makeOpt(k+(desc[i]?' · '+desc[i]:''),i)).join('');$('#surface').value=s.f;
 $('#colors').innerHTML=colors.map((k,i)=>'<button data-key="k" data-i="'+i+'" style="'+swatch(i,s.f)+'" class="'+(s.k===i?'on':'')+'" aria-pressed="'+(s.k===i)+'" aria-label="'+k+'"></button>').join('');
 $('#colorName').textContent=colors[s.k];
}
function recalc(sync=true){
 if(sync)forms();
 const [maxW,maxH]=sheetSize(s);
 stats=measure(s);const r=stats;
 $('#mArea').textContent=n(r.area,4)+' м²';$('#mQty').textContent=r.pieces.length+' шт.';$('#mSum').textContent=money(r.total);
 $('#estimate').innerHTML=bill(s,r);
 $('#cut').innerHTML=cut(r);$('#formula').innerHTML=prices(s,r);
 $('#dw').disabled=$('#dh').disabled=!s.count;
 $('#email').href='mailto:lead@hoger.pro?subject='+encodeURIComponent('Запрос стоимости стеновых панелей')+'&body='+encodeURIComponent('Здравствуйте! Прошу рассчитать стоимость отделки стены '+s.w+' × '+s.h+' мм. Проёмов '+s.count+(s.count?' по '+s.dw+' × '+s.dh+' мм':'')+'. '+metals[s.m]+', '+shade(s)+', '+texture(s)+'. Площадь '+n(r.area,4)+' м². Проект — '+link());
 refreshView();
 if(s.pw>maxW||s.ph>maxH)$('#viewNote').textContent+=' Максимальный формат по выбранному листу '+r.pw+' × '+r.ph+' мм.';
 $('#warning').textContent=s.pw>maxW||s.ph>maxH?'Для выбранного листа применён предельный формат '+r.pw+' × '+r.ph+' мм.':'';
}

function setStep(step,scroll=false){
 if(error){notice(error);return}
 page=step;$('.mini').style.visibility='';mode=page===0?'plan':'room';
 ['dimensions','finish','cost'].forEach((id,i)=>$('#'+id).hidden=i!==step);
 $$('.tabs button').forEach((e,i)=>{e.classList.toggle('on',i===step);e.setAttribute('aria-pressed',String(i===step))});
 fillGeo();recalc();if(scroll) $('.work').scrollIntoView({block:'start'});
}
function readGeo(){
 const q={...s};error='';
 for(const [k,l,a,b]of fields){
  const el=$('#'+k);if((k==='dw'||k==='dh')&&q.count===0)continue;
  const val=Number(el.value);
  if(!el.value||!Number.isInteger(val)||val<a||val>b){error=l+' — от '+n(a)+' до '+n(b)+'.';break}
  q[k]=val
 }
 error=error||valid(q);
 $('#warning').textContent=error;$('#dimensions .next').disabled=!!error;$('.mini').style.visibility=error?'hidden':'visible';
 if(!error){s=q;mode='plan';recalc(false)}
}
function edit(k,i){
 if(k==='m'&&s.m!==i){s.c=i<2?1:0;s.afp=0}
 s[k]=i;s=normalize(s);error=valid(s);
 if(mode!=='duo')mode='room';recalc();
}
function save(){if(error){notice(error);return}snapshot={...s};notice('Сохранено — '+shade(s)+'. Выберите другую отделку.');mode='duo';$('#swipe').value='50';refreshView()}
function download(){
 const name='Hoger-'+s.w+'x'+s.h;
 const html='<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Расчёт '+name+'</title><style>body{font:16px/1.45 Arial,sans-serif;max-width:820px;padding:24px;margin:auto;color:#292728}h1{font-size:26px}svg{display:block;width:100%;max-height:300px}div.priceLine{display:flex;justify-content:space-between;border-bottom:1px solid #ccc;padding:5px 0}.total{font-size:1.2em}table{width:100%;text-align:left}section,tr{break-inside:avoid}a{color:#785933}@media print{body{font-size:12px;padding:0}button{display:none}}</style><body><h1>HÖGER × Планари | Стеновые панели</h1><p>Демонстрационная смета. Цены аналогов, без изготовления, крепежа, доставки и монтажа. Не является предложением HÖGER.</p><p>'+esc(metals[s.m]+' · '+paints[s.c]+' · '+shade(s)+' · '+texture(s)+(s.afp?' · AFP':''))+'</p>'+drawing(s,stats)+bill(s,stats)+'<p>Стена '+s.w+' × '+s.h+' мм. Проёмов '+s.count+(s.count?' по '+s.dw+' × '+s.dh+' мм':'')+'.</p><p><a href="'+esc(link())+'">Открыть конфигурацию на сайте</a></p><h2>Спецификация</h2>'+cut(stats)+'<h2>Стоимость и источники</h2>'+prices(s,stats)+'</body></html>';
 return URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}))
}
function init(){
 const qp=new URLSearchParams(location.search);
 if(qp.get('v')==='1'){
  let o={};for(const k in defs)if(qp.has(k))o[k]=typeof defs[k]==='string'?qp.get(k):Number(qp.get(k));
  o=normalize(o);if(!valid(o))s=o;
  if(qp.has('a'))try{snapshot=normalize(JSON.parse(qp.get('a')))}catch{}
 }
 geo();
 $('#ral').innerHTML=Object.entries(RAL).map(([v,item])=>makeOpt('RAL '+v+' · '+item[1],v)).join('');
 $('#geo').oninput=readGeo;
 document.addEventListener('click',ev=>{
  const a=ev.target.closest('button,a');if(!a){$$('nav .open').forEach(e=>e.classList.remove('open'));return;}
  if(a.dataset.step!=null)setStep(+a.dataset.step,!a.closest('.tabs'));
  if(a.dataset.key)edit(a.dataset.key,+a.dataset.i);
  if(a.dataset.view){
   if(a.dataset.view==='duo'&&!snapshot){save();return}
   mode=a.dataset.view;refreshView()
  }
  if(a.dataset.preset){$('#dimensions .next').disabled=false;
   s=normalize({...s,m:0,c:1,k:+a.dataset.preset,f:0,afp:0});snapshot=null;error='';setStep(1,true)
  }
  if(a.classList.contains('caret')){const on=!a.parentNode.classList.contains('open');$$('nav .open').forEach(e=>e.classList.remove('open'));a.parentNode.classList.toggle('open',on)}else{$$('nav .open').forEach(e=>e.classList.remove('open'))}
  if(a.matches('a')&&a.closest('nav')){$('#menu').classList.remove('open');$('#burger').setAttribute('aria-expanded','false')}
 });
 $('#afp').onchange=e=>edit('afp',Number(e.target.checked));
 $('#surface').onchange=e=>edit('f',Number(e.target.value));
 $('#ral').onchange=e=>edit('ral',Number(e.target.value));
 $('#ncs').oninput=e=>{s.ncs=e.target.value.replace(/[^a-zA-Z0-9 -]/g,'').toUpperCase();e.target.value=s.ncs;error=valid(s);recalc(false)};
 $('#customColor').oninput=e=>{s.hex=e.target.value;recalc(false)};
 $('#swipe').oninput=split;$('#pin').onclick=save;
 $('#reset').onclick=()=>{s=defaultSel();snapshot=null;error='';$('#dimensions .next').disabled=false;history.replaceState(null,'',location.pathname+'#config');setStep(0);notice('Исходные размеры восстановлены')};
 $('#prices').onclick=()=>show('<h3>Цены и источники</h3>'+prices(s,stats));
 $('#copy').onclick=async()=>{
  const text=link();
  try{await navigator.clipboard.writeText(text);notice('Ссылка на проект скопирована')}
  catch{show('<h3>Ссылка на проект</h3><input readonly aria-label="Ссылка на проект" value="'+esc(text)+'">');$('#dialog input').select()}
 };
 $('#download').onclick=()=>{const a=document.createElement('a');a.href=download();a.download='Hoger-'+s.w+'x'+s.h+'.html';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);notice('Смета в формате HTML открывается в браузере')};
 $('#print').onclick=()=>{const u=download(),w=window.open(u,'_blank');if(w){w.onload=()=>{w.focus();w.print()}}else notice('Разрешите новое окно для печати или скачайте смету.');setTimeout(()=>URL.revokeObjectURL(u),120000)};
 $('#zoom').onclick=()=>{const wide=$('#stage').classList.toggle('wide');$('#zoom').innerHTML=wide?'×':'<svg viewBox="0 0 24 24"><path d="M4 10V4h6m4 0h6v6M4 14v6h6m4 0h6v-6"/></svg>';$('#zoom').setAttribute('aria-label',wide?'Свернуть изображение':'Развернуть изображение')};
 $('#burger').onclick=()=>$('#burger').setAttribute('aria-expanded',String($('#menu').classList.toggle('open')));
 const searchItems=[...new Map($$('nav a,footer a').filter(a=>a.textContent.trim()).map(a=>[a.href,a.textContent.trim()])).entries()];
 $('#searchOpen').onclick=()=>{
  show('<h3>Поиск по разделам</h3><input id="q" placeholder="Например, панели" aria-label="Поиск"><div id="results"></div>');
  const q=$('#q');q.focus();q.oninput=()=>{$('#results').innerHTML=searchItems.filter(a=>a[1].toLowerCase().includes(q.value.toLowerCase().trim())).map(([u,l])=>'<a href="'+esc(u)+'">'+esc(l)+'</a>').join('')||'<p>Совпадений нет.</p>'};q.oninput();$('#results').onclick=()=>$('#dialog').close()
 };
 $('#dialog .close').onclick=()=>$('#dialog').close();$('#dialog').onclick=e=>{if(e.target===$('#dialog')&&e.offsetX<0)$('#dialog').close()};
 const film=$('#film'),vid=$('#video');
 const dur=()=>{if(Number.isFinite(vid.duration))$('#duration').textContent=Math.floor(vid.duration/60)+':'+String(Math.floor(vid.duration%60)).padStart(2,'0')};
 vid.onloadedmetadata=dur;dur();
 $('#play').onclick=()=>{film.classList.add('active');vid.hidden=false;$('#closevideo').hidden=false;vid.play().catch(()=>{notice('Для просмотра нажмите воспроизведение в плеере.')});film.scrollIntoView({block:'start'})};
 $('#closevideo').onclick=()=>{vid.pause();film.classList.remove('active');vid.hidden=true;$('#closevideo').hidden=true};
 document.addEventListener('keydown',e=>{if(e.key==='Escape'){if($('#stage').classList.contains('wide'))$('#zoom').click();if(!vid.hidden)$('#closevideo').click();$('#menu').classList.remove('open');$$('nav .open').forEach(a=>a.classList.remove('open'))}});
 const projects=[['Садовые кварталы','sadovye-kvartaly-korpus-5-1-5-2',12],['The Lake','the-lake',5],['Level Стрешнево','zhk-level-streshnevo2',0]];
 $('#presets').innerHTML=projects.map(([title,slug,k])=>'<section class="example"><div class="sw" style="'+swatch(k,0)+'"></div><h3>'+title+'</h3><p>Шлифованная сталь · '+colors[k]+'</p><div class="nexts"><button class="link" data-preset="'+k+'">Примерить</button><a class="link" href="https://hoger.pro/projects/'+slug+'/">Проект ↗</a></div></section>').join('');
 setStep(qp.has('v')?2:0);
 if(snapshot){mode='duo';refreshView()}
 atlas.decode().then(()=>{refreshView();window.readyHoger=true}).catch(()=>notice('Образцы не загрузились. Обновите страницу.'));
 window.__ready=()=>window.hallReady||Promise.resolve()
}
// Voice and keyboard share the same validation, price rules and comparison.
window.applyHogerIntent=action=>{
 if(error && !action.patch?.w && !action.patch?.h && !action.patch?.count && !action.patch?.dw && !action.patch?.dh) return {error};
 const patch=action.patch||{}, next=normalize({...s,...patch}), issue=valid(next);
 if(issue)return {error:issue};
 if(action.compare)snapshot=action.before?normalize({...s,...action.before}):snapshot||{...s};
 s=next; error=''; $('#dimensions .next').disabled=false;
 setStep(action.step??1);
 if(action.compare){mode='duo';$('#swipe').value='50';refreshView()}
 const current=$('#current').textContent;
 const summary=action.step===2?money(stats.total)+' за материал':action.step===0?n(stats.area,4)+' м² · '+stats.pieces.length+' пан.':action.compare?shade(snapshot)+' и '+shade(s):current;
 return {current,summary,metal:metals[s.m],coating:paints[s.c],f:s.f,c:s.c,k:s.k,link:link()}
};
init()
})();
