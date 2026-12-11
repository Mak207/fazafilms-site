
/* FAZA CFO: original concept prototypes informed by tangible-interface research.
 * All service/city/biometric states are synthetic. No external accounts, medical readings or actuator commands. */
export function extendCfo(THREE,scene,cfo){
 const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
 const m=(color,roughness=.45,metalness=.1,emissive=0,emissiveIntensity=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness,emissive,emissiveIntensity});
 const graphite=m(0x1e2b33,.43,.42), white=m(0xe4e5e1,.29,.15), titanium=m(0x9caab2,.28,.7), dark=m(0x111921,.57,.1), glass=new THREE.MeshPhysicalMaterial({color:0x365966,metalness:.28,roughness:.16,clearcoat:1,clearcoatRoughness:.12}), pale=m(0x9aa9ae,.55,.09);
 const teal=m(0x7ae4dc,.35,.08,0x36c4b8,1.1), muted=m(0x43575d,.64,.12), yellow=m(0xe7be76,.42,.18,0x9a6f2c,.4);
 const geoUnit=new THREE.BoxGeometry(1,1,1),geoSphere=new THREE.SphereGeometry(1,16,12);
 const colors=[0x7dded8,0x88b6fa,0xe9c389,0x9ad4a9,0xc0adf0];
 const labels=["Запись","Льготы и билеты","Оплата","Логистика","Получение"];
 function mesh(p,g,mat,x=0,y=0,z=0){const o=new THREE.Mesh(g,mat);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;p.add(o);return o;}
 function box(p,w,h,d,mat,x=0,y=0,z=0){const o=mesh(p,geoUnit,mat,x,y,z);o.scale.set(w,h,d);return o;}
 const cylinders=new Map();function cyl(p,r,h,mat,x=0,y=0,z=0){const key=r+"|"+h;if(!cylinders.has(key))cylinders.set(key,new THREE.CylinderGeometry(r,r,h,24));return mesh(p,cylinders.get(key),mat,x,y,z);}
 function ball(p,r,mat,x=0,y=0,z=0){const o=mesh(p,geoSphere,mat,x,y,z);o.scale.setScalar(r);return o;}
 function roundGeo(w,d,h,r=.1){
   r=Math.min(r,w/3,d/3);const x=-w/2,y=-d/2,s=new THREE.Shape();
   s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+d-r);s.quadraticCurveTo(x+w,y+d,x+w-r,y+d);s.lineTo(x+r,y+d);s.quadraticCurveTo(x,y+d,x,y+d-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);
   const g=new THREE.ExtrudeGeometry(s,{depth:h,bevelEnabled:true,bevelThickness:.012,bevelSize:.012,bevelSegments:2,steps:1,curveSegments:6});g.rotateX(-Math.PI/2);return g;
 }
 function rounded(p,w,d,h,mat,y=0,r=.1){const o=mesh(p,roundGeo(w,d,h,r),mat,0,y,0);return o;}
 function face(p,w,h,x,y,z,draw,rotation=0){
  const c=document.createElement("canvas");c.width=1600;c.height=800;const g=c.getContext("2d");const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;
  const o=mesh(p,new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:t}),x,y,z);o.rotation.y=rotation;o.castShadow=false;draw(g,c.width,c.height);t.needsUpdate=true;return {o,g,t};
 }
 function header(g,title,sub,accent="#7fe7da"){
   const grad=g.createLinearGradient(0,0,1600,800);grad.addColorStop(0,"#102633");grad.addColorStop(.58,"#172c3a");grad.addColorStop(1,"#12202b");g.fillStyle=grad;g.fillRect(0,0,1600,800);g.fillStyle=accent;g.fillRect(0,0,14,800);
   g.font="600 28px Arial";g.fillStyle=accent;g.fillText("ФАЗА / ЦФО / ЛАБОРАТОРИЯ БУДУЩЕГО",55,65);g.font="bold 60px Arial";g.fillStyle="#f1f6f7";g.fillText(title,52,160);g.font="30px Arial";g.fillStyle="#adc6cd";g.fillText(sub,56,215);
   g.strokeStyle="#365b67";g.lineWidth=2;g.beginPath();g.moveTo(55,255);g.lineTo(1545,255);g.stroke();
 }
 function screen(p,w,h,x,y,z,title,sub){
   const f=box(p,w+.07,h+.07,.11,titanium,x,y,z-.045);f.castShadow=false;
   const o=face(p,w,h,x,y,z+.016,g=>header(g,title,sub));return o;
 }
 function strip(p,w,d,y,mat=teal){for(const z of [-d/2+.03,d/2-.03])box(p,w-.18,.018,.018,mat,0,y,z);for(const x of [-w/2+.03,w/2-.03])box(p,.018,.018,d-.18,mat,x,y,0);}
 const shadowCanvas=document.createElement("canvas");shadowCanvas.width=shadowCanvas.height=128;
 const sg=shadowCanvas.getContext("2d"),grad=sg.createRadialGradient(64,64,5,64,64,63);grad.addColorStop(0,"rgba(0,0,0,.68)");grad.addColorStop(.65,"rgba(0,0,0,.32)");grad.addColorStop(1,"rgba(0,0,0,0)");sg.fillStyle=grad;sg.fillRect(0,0,128,128);
 const shadowTex=new THREE.CanvasTexture(shadowCanvas),shadowMat=new THREE.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false,toneMapped:false});
 function contact(p,w,d){const o=mesh(p,new THREE.PlaneGeometry(w,d),shadowMat,0,.012,0);o.rotation.x=-Math.PI/2;o.castShadow=false;o.receiveShadow=false;o.userData.nonPhysical=true;}
 function table(p,w,d){
   contact(p,w+.7,d+.65);
   rounded(p,w-.68,d-.56,.09,dark,0,.18);
   rounded(p,w-.40,d-.34,.63,graphite,.09,.19);
   rounded(p,w-.14,d-.12,.095,titanium,.72,.15);
   rounded(p,w,d,.065,white,.815,.18);
   rounded(p,w-.26,d-.26,.028,graphite,.88,.13);
   strip(p,w-.08,d-.08,.795,teal);
   for(const z of [-d/2+.18,d/2-.18])for(const x of [-w*.30,0,w*.30])box(p,.014,.47,.018,titanium,x,.37,z);
 }
 function root(id,name,x,z,w,d,yaw=0){const g=new THREE.Group();g.name=name;g.position.set(x,0,z);g.rotation.y=yaw;scene.add(g);cfo.rootList.push({id,name,root:g,foot:yaw?[d,w]:[w,d]});return g;}
 function spot(g,x,y,z,target){
   const l=new THREE.SpotLight(0xfff0d7,38,7,Math.PI/3,.75,2);l.position.set(x,y,z);l.target.position.set(...target);g.add(l,l.target);
 }
 const blank=new THREE.Object3D();
 // Existing installations: improve the model finish, joint detail, panel edges and miniatures without changing the tested footprint.
 const r=cfo.robot.root,city=cfo.city.root;
 contact(r,7.4,4.2);contact(city,5.7,3.45);
 const robotMat=new THREE.MeshPhysicalMaterial({color:0xe4e7e6,roughness:.28,metalness:.24,clearcoat:.65,clearcoatRoughness:.21});
 for(const a of cfo.robot.state.arms){
   a.a.material=robotMat;a.b.material=robotMat;a.elbow.material=titanium;a.wrist.material=graphite;
   // Beveled link sections preserve the solver's one-unit Y length.
   const oldA=a.a.geometry,oldB=a.b.geometry;
   a.a.geometry=roundGeo(.34,.33,1,.065);a.a.geometry.translate(0,-.5,0);
   a.b.geometry=roundGeo(.28,.28,1,.055);a.b.geometry.translate(0,-.5,0);
   if(oldA!==oldB){oldA.dispose();oldB.dispose();}
   a.a.scale.set(1,1,1);a.b.scale.set(1,1,1);
   const disc=mesh(r,new THREE.CylinderGeometry(.30,.30,.055,32),titanium,a.shoulder.x,.196,a.shoulder.z);
   for(let j=0;j<8;j++){const ang=j*Math.PI/4;cyl(r,.029,.035,dark,a.shoulder.x+Math.cos(ang)*.42,.325,a.shoulder.z+Math.sin(ang)*.42);}
   const ring=mesh(a.screen,new THREE.TorusGeometry(.24,.018,8,40),titanium,0,0,-.548);ring.castShadow=false;
   box(a.screen,.35,.35,.075,graphite,0,0,-.57);
 }
 // Distinct front control plinths and authored illuminated wayfinding.
 for(const x of [-2.7,0,2.7]){
   box(r,.54,.31,.29,graphite,x,.30,1.68);box(r,.47,.025,.25,titanium,x,.473,1.68);
   box(r,.28,.015,.04,teal,x,.49,1.71);
 }
 for(const x of [-3.35,3.35])box(r,.065,2.78,.09,titanium,x,1.65,-1.80);
 spot(r,-2.5,3.92,1.4,[-1.4,1.7,-.1]);spot(r,2.5,3.92,1.4,[1.4,1.7,-.1]);
 // city: architectural facade detail on same deterministic buildings used in original tabletop.
 const win=[];const roofDetails=[];
 for(let j=0;j<4;j++)for(let i=0;i<5;i++){
   const x=-2.28+(i+.5)*.912,z=-1.27+(j+.5)*.635;
   if((i*3+j*5)%9===0){for(let n=0;n<3;n++)cyl(city,.013,.07,graphite,x-.18+n*.18,.95,z);continue;}
   const h=.10+((i*13+j*7)%7)*.043;
   for(const [xx,zz,w,d,hh] of [[x-.13,z-.025,.31,.23,h],[x+.16,z+.08,.26,.18,h*.55]]){
    const rows=Math.max(1,Math.floor(hh/.065));
    for(let row=0;row<rows;row++)for(let col=0;col<3;col++){
     const yy=.945+row*.057;if(yy>.917+hh-.012)continue;
     win.push([xx-w*.31+col*w*.31,yy,zz+d/2+.001,.036,.027,.005]);win.push([xx-w*.31+col*w*.31,yy,zz-d/2-.001,.036,.027,.005]);
    }
    roofDetails.push([xx,.924+hh,zz,.07,.012,.06]);
   }
 }
 function batch(p,arr,mat){const o=new THREE.InstancedMesh(geoUnit,mat,arr.length);for(let i=0;i<arr.length;i++){const [x,y,z,w,h,d]=arr[i];blank.position.set(x,y,z);blank.scale.set(w,h,d);blank.rotation.set(0,0,0);blank.updateMatrix();o.setMatrixAt(i,blank.matrix);}o.instanceMatrix.needsUpdate=true;o.castShadow=false;o.receiveShadow=true;p.add(o);return o;}
 batch(city,win,glass);batch(city,roofDetails,titanium);
 for(const z of [-1.57,1.57]){box(city,5.46,.036,.028,titanium,0,.85,z);box(city,5.42,.022,.021,teal,0,.748,z);}
 spot(city,0,3.92,.1,[0,.9,0]);
 // 01: A day in a family's life — 5 pairs, 10 roles, one delivery outcome.
 const familyRoot=root("cfo-family","Один день семьи",5.2,27.9,5.4,2.4);
 table(familyRoot,5.4,2.4);
 const famDisplay=screen(familyRoot,4.64,.74,0,1.63,-1.04,"ОДИН ДЕНЬ СЕМЬИ","Пять пар · десять действий · один результат");
 const stageMats=colors.map(c=>m(c,.34,.15,c,.12));
 const familyLights=[],familyPads=[],miniRoutes=[];
 const familyRoles=["Записаться","Подтвердить личность","Выбрать льготу","Получить билет","Оплатить","Подтвердить платёж","Собрать заказ","Назначить маршрут","Принять доставку","Подтвердить получение"];
 const familyState={roles:Array(10).fill(false),completed:0,delivery:0,done:false,round:0};
 for(let k=0;k<5;k++){
  const x=-2.12+k*1.06;
  // Tangible two-role ports, engraved ring, physical token and backlit signal.
  box(familyRoot,.89,.037,.77,graphite,x,.916,.51);box(familyRoot,.84,.018,.72,muted,x,.945,.51);
  const c=colors[k],pMat=stageMats[k];
  for(let j=0;j<2;j++){
    const zz=.31+j*.40;const pad=cyl(familyRoot,.155,.05,titanium,x,.975,zz);
    const token=cyl(familyRoot,.114,.065,pMat,x,1.026,zz,24);token.userData.cfoRole=k*2+j;familyPads.push(token);
    const cap=cyl(familyRoot,.075,.009,white,x,1.067,zz);cap.userData.cfoRole=k*2+j;familyPads.push(cap);
    const lightMat=m(c,.4,.14,c,.18);const line=box(familyRoot,.75,.015,.022,lightMat,x,.955,.10+j*.78);familyLights.push(line);
  }
  face(familyRoot,.84,.27,x,1.08,-.43,(g,w,h)=>{g.fillStyle="#152630";g.fillRect(0,0,w,h);g.fillStyle="#edf7f6";g.font="bold 132px Arial";g.textAlign="center";g.fillText("0"+(k+1),800,235);g.font="88px Arial";g.fillText(labels[k],800,414);g.textAlign="left";});
  box(familyRoot,.78,.055,.34,white,x,.957,-.14);box(familyRoot,.72,.017,.26,glass,x,.995,-.14);
 }
 box(familyRoot,4.98,.024,.20,dark,0,.922,-.64);
 box(familyRoot,4.86,.008,.018,teal,0,.941,-.64);
 const rover=new THREE.Group();familyRoot.add(rover);rounded(rover,.32,.23,.105,white,.02,.07);box(rover,.24,.055,.18,glass,0,.155,0);
 for(const x of [-.11,.11])for(const z of [-.123,.123]){const wheel=mesh(rover,new THREE.CylinderGeometry(.041,.041,.045,18),dark,x,.043,z);wheel.rotation.x=Math.PI/2;}
 box(rover,.015,.035,.16,teal,-.17,.09,0);rover.position.set(-2.27,.94,-.64);
 function drawFamily(){
  const g=famDisplay.g;header(g,"ОДИН ДЕНЬ СЕМЬИ","Госуслуги + финтех + доставка. Вымышленные данные.");
  for(let k=0;k<5;k++){
    const x=52+k*300;g.fillStyle="#233d48";g.fillRect(x,300,278,215);g.fillStyle="#e0e9ea";g.font="bold 29px Arial";g.fillText(labels[k],x+13,350);
    for(let j=0;j<2;j++){g.fillStyle=familyState.roles[k*2+j]?"#6ae7d3":"#55717b";g.beginPath();g.arc(x+76+j*125,430,33,0,Math.PI*2);g.fill();}
  }
  g.fillStyle="#cce4e3";g.font="bold 46px Arial";g.fillText(familyState.done?"Доставка получена · день организован":familyState.completed===10?"Все службы готовы · ровер в пути":"Участники готовы: "+familyState.completed+" из 10",55,638);famDisplay.t.needsUpdate=true;
 }
 function familyAction(i){if(!Number.isInteger(i)||i<0||i>9||familyState.roles[i])return false;familyState.roles[i]=true;familyState.completed++;familyLights[i].material.emissiveIntensity=2;drawFamily();return true;}
 function resetFamily(){familyState.roles.fill(false);familyState.completed=0;familyState.delivery=0;familyState.done=false;familyState.round++;familyLights.forEach(o=>o.material.emissiveIntensity=.18);rover.position.x=-2.27;drawFamily();}
 function updateFamily(dt){if(familyState.completed===10&&!familyState.done){familyState.delivery=Math.min(1,familyState.delivery+dt/5);rover.position.x=-2.27+4.54*familyState.delivery;if(familyState.delivery===1){familyState.done=true;drawFamily();}}}
 drawFamily();spot(familyRoot,0,3.90,.3,[0,.9,0]);
 // 02: CityScope-inspired collaborative physical-block urban planning.
 const scopeRoot=root("cfo-scope","Город, который мы выбираем",16.9,19.5,4.4,2.8);
 table(scopeRoot,4.4,2.8);
 const types=[{id:"home",name:"Жильё",color:0xbac8d0},{id:"work",name:"Работа",color:0xe2bb85},{id:"school",name:"Школа",color:0x8db7e7},{id:"clinic",name:"Клиника",color:0xc2a8e7},{id:"park",name:"Парк",color:0x8eb99c}];
 const tileState=["home","work","home","park","home","clinic","home","park","school","home","work","home","clinic","home","park","work","home","school","home","school","home","park","clinic","work"];
 const scopeState={selected:"home",tiles:tileState.slice(),changes:0,access:0,distance:0,green:0,homes:0};
 const tileGroups=[],tileTargets=[],scoMaterials=Object.fromEntries(types.map(t=>[t.id,m(t.color,.43,.18)]));
 const sx=i=>-1.575+(i%6)*.63,sz=i=>-.87+Math.floor(i/6)*.58;
 const scopeDisplay=screen(scopeRoot,3.82,.67,0,1.53,-1.20,"CITYSCOPE · ГОРОД","Переставьте кварталы — увидьте результат");
 for(let i=0;i<24;i++){
   const g=new THREE.Group();g.position.set(sx(i),.928,sz(i));g.userData.cfoScopeTile=i;scopeRoot.add(g);tileGroups.push(g);
   const base=box(scopeRoot,.58,.035,.53,muted,sx(i),.916,sz(i));base.userData.cfoScopeTile=i;
 }
 const parkSurface=m(0x486f57,.9,0);
 function redrawTile(i){
  const g=tileGroups[i];g.clear();const t=scopeState.tiles[i],mat=scoMaterials[t];
  const base=box(g,.54,.043,.48,mat,0,.03,0);base.userData.cfoScopeTile=i;
  if(t==="park"){box(g,.48,.012,.42,parkSurface,0,.058,0);for(const [x,z] of [[-.16,-.12],[.15,-.12],[-.12,.12],[.13,.14]]){const tr=cyl(g,.012,.08,graphite,x,.105,z),c=ball(g,.055,scoMaterials.park,x,.17,z);c.scale.y=.079;}return;}
  const height=t==="home"?.26+(i%3)*.06:t==="work"?.42:.17;
  const block=box(g,.36,height,.32,mat,0,.062+height/2,0);block.userData.cfoScopeTile=i;
  box(g,.38,.018,.34,titanium,0,.071+height,0);
  for(let y=.12;y<height+.035;y+=.075)for(let k=0;k<3;k++){
   const x=-.11+k*.11;box(g,.065,.037,.004,glass,x,y,.164);
  }
  if(t==="clinic"){box(g,.035,.09,.006,white,0,.16,.169);box(g,.09,.035,.006,white,0,.16,.171);}
  if(t==="school"){box(g,.12,.028,.006,white,0,.15,.169);}
 }
 function recomputeScope(){
  const homes=scopeState.tiles.map((t,i)=>t==="home"?i:-1).filter(i=>i>=0);scopeState.homes=homes.length;
  const dist=(a,b)=>Math.abs(a%6-b%6)+Math.abs(Math.floor(a/6)-Math.floor(b/6));
  let covered=0,sum=0;
  for(const a of homes){for(const type of ["school","clinic","work"]){const list=scopeState.tiles.map((t,i)=>t===type?i:-1).filter(i=>i>=0);const d=list.length?Math.min(...list.map(b=>dist(a,b))):8;sum+=d;if(d<=2)covered++;}}
  scopeState.access=homes.length?Math.round(100*covered/(homes.length*3)):0;
  scopeState.distance=homes.length?Math.round(sum/(homes.length*3)*10)/10:0;
  scopeState.green=Math.round(scopeState.tiles.filter(t=>t==="park").length/24*100);
  const g=scopeDisplay.g;header(g,"CITYSCOPE · ГОРОД","Учебный квартал: меняйте физические блоки");
  const values=[[scopeState.access+"%","Рядом с услугами"],[scopeState.distance.toFixed(1),"Средний путь, клетки"],[scopeState.green+"%","Доля парков"]];
  values.forEach(([v,l],i)=>{const x=55+i*505;g.fillStyle="#24404c";g.fillRect(x,318,470,315);g.fillStyle="#8de5d8";g.font="bold 96px Arial";g.fillText(v,x+22,454);g.fillStyle="#d9e8ea";g.font="29px Arial";g.fillText(l,x+22,555);});scopeDisplay.t.needsUpdate=true;
 }
 function setTile(i,type=scopeState.selected){if(!Number.isInteger(i)||i<0||i>=24||!types.some(t=>t.id===type))return false;if(scopeState.tiles[i]===type)return false;scopeState.tiles[i]=type;scopeState.changes++;redrawTile(i);recomputeScope();return true;}
 function resetScope(){scopeState.tiles=tileState.slice();scopeState.changes=0;tileTargets.length=0;for(let i=0;i<24;i++)redrawTile(i);recomputeScope();}
 for(let i=0;i<24;i++)redrawTile(i);recomputeScope();spot(scopeRoot,0,3.9,.25,[0,.9,0]);
 // 03: TRANSFORM-inspired collective shape display. 1000 independent virtual pins.
 const transformRoot=root("cfo-transform","Пульс команды · TRANSFORM",3,22,4.2,2.1,Math.PI/2);
 table(transformRoot,4.2,2.1);
 const tx=40,tz=25,n=tx*tz;
 const pinGeo=new THREE.BoxGeometry(.086,1,.060);
 const pinMat=new THREE.MeshPhysicalMaterial({color:0xe3e9e9,roughness:.34,metalness:.16,clearcoat:.35});
 const pins=new THREE.InstancedMesh(pinGeo,pinMat,n);pins.instanceMatrix.setUsage(THREE.DynamicDrawUsage);pins.frustumCulled=false;pins.castShadow=true;pins.receiveShadow=true;transformRoot.add(pins);
 const capGeo=new THREE.BoxGeometry(.089,.021,.063);
 const caps=new THREE.InstancedMesh(capGeo,m(0xffffff,.34,.18),n);caps.instanceMatrix.setUsage(THREE.DynamicDrawUsage);caps.frustumCulled=false;caps.castShadow=false;caps.receiveShadow=true;transformRoot.add(caps);
 const pinHeights=new Float32Array(n).fill(.065);
 const transformState={roles:Array(10).fill(false),active:0,mode:"wave",changes:0};
 const transformDisplay=screen(transformRoot,3.55,.62,0,1.61,-.94,"ПУЛЬС КОМАНДЫ","1000 элементов · 10 участников · одна форма");
 const transformPads=[];
 for(let i=0;i<10;i++){const x=-1.74+(i%5)*.87,z=i<5?.92:-.91;const b=cyl(transformRoot,.105,.047,stageMats[i%5],x,.955,z);b.userData.cfoTransformRole=i;transformPads.push(b);}
 function drawTransform(){
  const g=transformDisplay.g;header(g,"ПУЛЬС КОМАНДЫ","Не измерение организма: коллективная абстрактная форма");
  g.font="bold 88px Arial";g.fillStyle="#8de7d8";g.fillText(transformState.active+" / 10",55,400);g.font="34px Arial";g.fillStyle="#d5e5e7";g.fillText("Вклад каждого меняет поверхность",55,465);
  for(let i=0;i<10;i++){g.fillStyle=transformState.roles[i]?"#8ce9d7":"#3f5b64";g.fillRect(60+i*148,570,126,60);}transformDisplay.t.needsUpdate=true;
 }
 function transformAction(i){if(!Number.isInteger(i)||i<0||i>=10)return false;transformState.roles[i]=!transformState.roles[i];transformState.active=transformState.roles.filter(Boolean).length;transformState.changes++;drawTransform();return true;}
 function resetTransform(){transformState.roles.fill(false);transformState.active=0;transformState.changes=0;drawTransform();}
 let elapsed=0,tf=0;const cold=new THREE.Color(0xe8edeb),hot=new THREE.Color(0x49c7bf),col=new THREE.Color();
 function updateTransform(dt){
  elapsed+=dt;tf+=dt;if(tf<.032&&dt!==0)return;const delta=tf;tf=0;
  const active=transformState.roles;
  for(let j=0;j<tz;j++)for(let i=0;i<tx;i++){
   const k=j*tx+i,x=(i-19.5)*.091,z=(j-12)*.067;
   let h=.045+.055*(.5+.5*Math.sin(i*.22+j*.13-elapsed*1.3));
   for(let r=0;r<10;r++)if(active[r]){const rx=(r%5-2)*.82,rz=r<5?.68:-.68,d=Math.hypot(x-rx,z-rz);h+=.095*(.5+.5*Math.sin(d*6.2-elapsed*2.7+r*.6))*Math.exp(-d*.65);}
   if(transformState.active===10)h+=.11*Math.exp(-(x*x+z*z)*.6);
   h=Math.min(.48,h);pinHeights[k]+=(h-pinHeights[k])*(dt===0?1:1-Math.exp(-Math.max(.016,delta)*7));
   const hh=pinHeights[k];blank.position.set(x,.921+hh/2,z);blank.scale.set(1,hh,1);blank.rotation.set(0,0,0);blank.updateMatrix();pins.setMatrixAt(k,blank.matrix);
   blank.position.set(x,.928+hh,z);blank.scale.set(1,1,1);blank.updateMatrix();caps.setMatrixAt(k,blank.matrix);col.copy(cold).lerp(hot,Math.min(1,hh/.43));caps.setColorAt(k,col);
  }
  pins.instanceMatrix.needsUpdate=caps.instanceMatrix.needsUpdate=true;if(caps.instanceColor)caps.instanceColor.needsUpdate=true;
 }
 drawTransform();updateTransform(0);spot(transformRoot,0,3.9,.2,[0,1,0]);
 // Scene-level descriptions and an autonomous demonstration mode.
 const specs={
  "cfo-family":{title:"Один день семьи",theme:"Государственные и повседневные сервисы",roles:"10 человек, 5 пар",duration:"60–120 с",foot:"5,4 × 2,4 м",meaning:"Одна жизненная ситуация вместо отдельных экранов услуг.",mechanic:"Две роли на каждом из пяти этапов: запись/личность, льготы/билеты, платежи, логистика, получение. Когда все десять действий выполнены, ровер доставляет предмет. В браузере нажмите на цветные жетоны или кнопки.",hardware:"Стол с RFID/NFC-жетонами, подсветкой, общей панелью и ограждённой трассой ровера; все данные вымышлены.",limit:"Один браузерный курсор; физическая цепочка и одновременный ввод не испытаны."},
  "cfo-city":{title:"Город против ИИ",theme:"Умный город",roles:"10 человек, 5 пар сетей",duration:"60–90 с",foot:"5,7 × 3,45 м",meaning:"Город устойчив, когда системы могут перестраивать потоки.",mechanic:"Выберите одну из пяти условных сетей и блокируйте до десяти участков. Алгоритм ищет альтернативные пути и сравнивает доступность услуг до и после. Игра на синтетическом графе.",hardware:"Макет, физические блоки с метками, камера/датчики, общая визуализация.",limit:"Это BFS-симуляция, не ИИ-модель и не реальная карта критической инфраструктуры."},
  "cfo-scope":{title:"Город, который мы выбираем",theme:"Умный город / качество жизни",roles:"10 человек, 5 пар типов объектов",duration:"60–120 с",foot:"4,4 × 2,8 м",meaning:"Городская планировка влияет на доступность повседневных услуг.",mechanic:"Переставляйте 24 квартала из пяти типов: жильё, работа, школа, клиника, парк. Система пересчитывает долю ближайших услуг, средний путь в клетках и зелёные зоны.",hardware:"Физические маркированные блоки, оптическое распознавание, локальная симуляция и общая проекция.",limit:"Авторская учебная модель по принципу CityScope; не код MIT, не городские прогнозы."},
  "cfo-transform":{title:"Пульс команды",theme:"Человек будущего / коллективное взаимодействие",roles:"10 человек, 10 независимых вкладов",duration:"45–90 с",foot:"4,2 × 2,1 м",meaning:"Данные и действия людей получают ощутимую форму.",mechanic:"Каждый участник активирует свой условный импульс. 1000 виртуальных элементов складывают волны в общую изменяющуюся поверхность. Десять сигналов создают общий эффект.",hardware:"Матрица приводов под закрытой безопасной поверхностью, отдельные сенсоры/кнопки, синхронизация. В физической версии количество приводов требует технико-экономической проверки.",limit:"Не измеряет пульс или здоровье; подвижная матрица только в 3D."},
  "cfo-robots":{title:"Роборуки · экранный дуэт",theme:"Беспилотники и роботы",roles:"8–10 зрителей, 2–5 пар выбора",duration:"44 с шоу",foot:"7,4 × 4,2 м",meaning:"Синхронность и согласование движений создают единый результат.",mechanic:"Два виртуальных манипулятора выполняют хореографию и совмещают экранные кубы. В будущем группа голосует за вариант шоу.",hardware:"Промышленные роботы с независимой защитной системой и сервисным доступом; концептуальный образ.",limit:"Только виртуальная кинематика, не промышленная программа; точные рабочие зоны и защита требуют проектирования."}
 };
 const userBusy=new Map(),interactionCounts=Object.fromEntries(Object.keys(specs).map(id=>[id,0]));let auto=true;
 function manual(id){userBusy.set(id,performance.now()+90000);}
 function avatarInteract(id,index){
   interactionCounts[id]=(interactionCounts[id]||0)+1;
   if(!auto||(userBusy.get(id)||0)>performance.now())return;
   const entry=cfo.rootList.find(a=>a.id===id);if(!entry||!entry.root.visible)return;
   if(id==="cfo-family"&&familyState.completed<10)familyAction(familyState.roles.indexOf(false));
   if(id==="cfo-scope"){const i=(index*5+scopeState.changes*7)%24;setTile(i,types[(index+scopeState.changes+1)%5].id);}
   if(id==="cfo-transform"){const i=(index+transformState.changes)%10;transformAction(i);}
   if(id==="cfo-city"&&!cfo.city.state.playing&&!cfo.city.state.finished&&cfo.city.state.blocked.size<2){
    const path=cfo.city.state.paths.find(p=>p.layer===cfo.city.state.layer&&p.path.length>1)?.path;
    if(path){const e=cfo.city.edges.find(e=>(e.a===path[0]&&e.b===path[1])||(e.b===path[0]&&e.a===path[1]));if(e)cfo.city.toggleBlock(e.id);}
   }
   if(id==="cfo-robots"&&!cfo.robot.state.running)cfo.robot.start();
 }
 const baseUpdate=cfo.update;
 cfo.update=dt=>{baseUpdate(dt);updateFamily(dt);updateTransform(dt);};
 Object.assign(cfo,{
  family:{root:familyRoot,state:familyState,roles:familyRoles,pads:familyPads,act:familyAction,reset:resetFamily,update:updateFamily},
  scope:{root:scopeRoot,state:scopeState,types,tiles:tileGroups,targets:tileGroups,act:setTile,reset:resetScope},
  transform:{root:transformRoot,state:transformState,pads:transformPads,pins,heights:pinHeights,act:transformAction,reset:resetTransform,update:updateTransform},
  specs,manual,avatarInteract,interactionCounts,setAuto:v=>{auto=!!v;},getAuto:()=>auto
 });
 return cfo;
}
