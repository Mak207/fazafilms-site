const $=s=>document.querySelector(s);
const text=(el,value)=>{el.textContent=value||''};
const levelNames={high:'Высокая',medium:'Средняя',low:'Низкая',estimated:'Оценка',unverified:'Не подтверждено',typology:'Только тип конструкции',measured:'Измерено'};
const formatNumber=n=>Number(n).toLocaleString('ru-RU',{maximumFractionDigits:1});
function optionControl(selectId,labelId,items,onChange){
  const select=$(selectId),label=$(labelId);select.replaceChildren();
  for(const item of items){const option=document.createElement('option');option.value=item.id;option.textContent=item.title||item.id;select.append(option)}
  const sync=()=>{text(label,select.selectedOptions[0]?.textContent);label.title=label.textContent;};
  select.onchange=()=>{sync();onChange(select.value)};sync();
  return value=>{select.value=value;sync()};
}
function addParagraph(parent,value,className){if(!value)return;const p=document.createElement('p');p.textContent=value;if(className)p.className=className;parent.append(p)}

export function createReviewController(api){
  const manifest=api.manifest;
  const review=manifest.review||{};
  const landmarks=Array.isArray(review.landmarks)?review.landmarks:[];
  const assets=new Map((review.assets||[]).map(asset=>[asset.id,asset]));
  let active=false,selectedId=null,photoId=null,zoom=1,ready=false,objectStatus=null;
  let setLandmarkValue=()=>{},setPhotoValue=()=>{};
  const modeButton=$('#review-mode');
  const overviewButton=$('#overview-mode');
  const evidencePanel=$('#review-panel');
  const sourceViewport=$('#source-viewport');
  const sourceVisual=$('#source-visual');
  const sourceImg=$('#source-image');
  const sourceMarkup=$('#source-markup');
  const sourceLink=$('#source-link');
  const record=()=>landmarks.find(item=>item.id===selectedId);
  function updateState(){window.__TAIF_REVIEW__={active,selectedId,objectId:record()?.object_id,photoId,zoom,landmarks:landmarks.length,assets:assets.size,geometryRevision:manifest.geometry_revision||null,ready,objectStatus};}
  function setZoom(value,{centerPx,reset=false}={}){
    const oldZoom=zoom;
    const oldCenter=[(sourceViewport.scrollLeft+sourceViewport.clientWidth/2)/oldZoom,(sourceViewport.scrollTop+sourceViewport.clientHeight/2)/oldZoom];
    zoom=Math.max(1,Math.min(12,value));sourceVisual.style.width=(zoom*100)+'%';text($('#source-zoom-value'),Math.round(zoom*100)+'%');
    $('#source-zoom-out').disabled=zoom<=1;$('#source-zoom-in').disabled=zoom>=12;
    requestAnimationFrame(()=>{
      if(reset){sourceViewport.scrollTo(0,0);return;}
      const asset=assets.get(photoId);
      if(centerPx&&asset?.width_px){const scale=sourceVisual.clientWidth/asset.width_px;sourceViewport.scrollTo(centerPx[0]*scale-sourceViewport.clientWidth/2,centerPx[1]*scale-sourceViewport.clientHeight/2);}
      else sourceViewport.scrollTo(oldCenter[0]*zoom-sourceViewport.clientWidth/2,oldCenter[1]*zoom-sourceViewport.clientHeight/2);
    });
    updateState();
  }
  function focusSourceRegion(){
    const item=record(),asset=assets.get(photoId),mark=(item?.annotations||[]).find(a=>a.asset_id===photoId&&a.bbox_px);
    if(!mark||!asset?.width_px)return;
    const [x0,y0,x1,y1]=mark.bbox_px;const scale=sourceViewport.clientWidth/asset.width_px;
    const maxHeight=parseFloat(getComputedStyle(sourceViewport).maxHeight)||340;
    const factor=Math.min(sourceViewport.clientWidth*.85/((x1-x0)*scale),maxHeight*.85/((y1-y0)*scale));
    setZoom(factor,{centerPx:[(x0+x1)/2,(y0+y1)/2]});
  }
  function drawAnnotations(item,asset){
    sourceMarkup.replaceChildren();
    const marks=(item?.annotations||[]).filter(a=>a.asset_id===asset?.id&&Array.isArray(a.bbox_px));
    $('#source-outline-control').hidden=!marks.length;$('#source-focus').hidden=!marks.length;
    if(!asset)return;
    sourceMarkup.setAttribute('viewBox',`0 0 ${asset.width_px||1} ${asset.height_px||1}`);
    for(const mark of marks){
      const [x0,y0,x1,y1]=mark.bbox_px;
      if(![x0,y0,x1,y1].every(Number.isFinite))continue;
      const rect=document.createElementNS('http://www.w3.org/2000/svg','rect');
      for(const [key,value] of Object.entries({x:x0,y:y0,width:x1-x0,height:y1-y0,fill:'#f6c45126',stroke:'#ffcf52','stroke-width':3,'vector-effect':'non-scaling-stroke'}))rect.setAttribute(key,String(value));
      const title=document.createElementNS('http://www.w3.org/2000/svg','title');title.textContent=mark.note||item.title;rect.append(title);sourceMarkup.append(rect);
    }
    sourceMarkup.toggleAttribute('hidden',!$('#source-outline').checked);
    text($('#source-outline-note'),marks.map(m=>m.note).filter(Boolean).join(' '));
  }
  function selectPhoto(id){
    const item=record();photoId=id;setPhotoValue(id);const asset=assets.get(id);
    sourceImg.removeAttribute('src');sourceImg.alt='';$('#source-missing').hidden=true;
    sourceLink.hidden=!asset?.source_url;
    if(asset?.source_url){sourceLink.href=asset.source_url+(asset.source_page&&!asset.source_url.includes('#')?'#page='+asset.source_page:'');text(sourceLink,asset.source_page?'Оригинал · страница '+asset.source_page:'Открыть источник');}
    if(asset?.image_data||asset?.image_url){if(asset.width_px)sourceImg.width=asset.width_px;if(asset.height_px)sourceImg.height=asset.height_px;sourceImg.src=asset.image_data||asset.image_url;sourceImg.alt=asset.title||'Изображение источника';sourceVisual.hidden=false;}
    else{sourceVisual.hidden=true;$('#source-missing').hidden=false;text($('#source-missing'),item?.source_status_ru||'Изображение этого объекта не найдено. Откройте источник по ссылке.');if(item?.reference_url){sourceLink.hidden=false;sourceLink.href=item.reference_url;text(sourceLink,item.reference_title||'Открыть источник')}}
    $('.image-tools').hidden=!(asset?.image_data||asset?.image_url);
    text($('#source-caption'),[({photo:'Фотография',plan:'Генеральный план',diagram:'Схема',drawing:'Чертёж',document:'Документ'})[asset?.kind]||'Источник',asset?.date_note].filter(Boolean).join(' · '));
    text($('#source-note'),asset?.note);
    drawAnnotations(item,asset);setZoom(1,{reset:true});sourceViewport.scrollTo(0,0);updateState();
  }
  function showBindings(item){
    const section=$('#review-function'),body=$('#review-function-body');body.replaceChildren();
    const entries=(review.bindings||[]).filter(binding=>binding.landmark_id===item.id||binding.landmark_id===item.object_id);
    section.hidden=!entries.length;
    for(const binding of entries){
      const article=document.createElement('article');article.className='function-binding';
      const title=document.createElement('h4');title.textContent=binding.label||binding.id;article.append(title);
      addParagraph(article,binding.scope);
      addParagraph(article,'Документальная функция: '+(levelNames[binding.documentary_confidence]||'оценка не указана').toLowerCase()+'. Сопоставление группы по фото: '+(levelNames[binding.visual_confidence]||'оценка не указана').toLowerCase()+'.','binding-confidence');
      addParagraph(article,binding.basis);
      if(binding.source_url){const a=document.createElement('a');a.href=binding.source_url+(binding.source_page&&!binding.source_url.includes('#')?'#page='+binding.source_page:'');a.target='_blank';a.rel='noopener';a.textContent=binding.source_page?'Подпись в документе · страница '+binding.source_page:'Основание функциональной привязки';article.append(a)}
      if(binding.photo_id&&(item.photo_ids||[]).includes(binding.photo_id)){const button=document.createElement('button');button.className='quiet';button.textContent='Показать связанное фото';button.addEventListener('click',()=>selectPhoto(binding.photo_id));article.append(button)}
      for(const limitation of binding.limits||[])addParagraph(article,limitation,'binding-limit');
      body.append(article);
    }
  }
  function confidence(item,objectInfo={}){
    showBindings(item);
    const candidate=item.candidate_identification,identity=$('#review-identification'),identityBody=$('#review-identification-body');identity.hidden=!candidate;identityBody.replaceChildren();
    if(candidate){
      const article=document.createElement('article');article.className='function-binding';
      const title=document.createElement('h4');title.textContent=candidate.candidate_name;article.append(title);
      addParagraph(article,candidate.recommended_card_copy);
      addParagraph(article,'Прочтение таблички предварительное. Стадия процесса и трассы потоков не назначены.','binding-limit');
      const a=document.createElement('a');a.href=candidate.source_url;a.target='_blank';a.rel='noopener';a.textContent=candidate.source_title;article.append(a);identityBody.append(article);
    }
    const wrap=$('#evidence-confidence');wrap.replaceChildren();
    for(const [axis,title] of [['plan','План'],['form','Форма'],['height','Высота']]){
      const data=item.confidence?.[axis]||{level:'unverified',basis:'Основание не указано.'};
      const article=document.createElement('article');article.className='confidence-row';article.dataset.level=data.level||'unverified';
      const heading=document.createElement('h3');heading.textContent=title;
      const value=document.createElement('strong');value.className='confidence-level';value.textContent=levelNames[data.level]||data.level||'Не подтверждено';
      if(data.scope){const span=document.createElement('span');span.textContent=' · '+data.scope;value.append(span)}
      article.append(heading,value);
      if(axis==='height'&&objectInfo.geometryLevel==='plan_only')addParagraph(article,'Высота не назначена; показан плановый контур','height-range');
      else if(data.range_m&&Number.isFinite(data.range_m.min)&&Number.isFinite(data.range_m.max))addParagraph(article,`${formatNumber(data.range_m.min)}–${formatNumber(data.range_m.max)} м · ${data.level==='measured'?'по указанному измерению':'оценочный диапазон'}`,'height-range');
      addParagraph(article,data.basis);
      if(data.source_url){const a=document.createElement('a');a.href=data.source_url;a.target='_blank';a.rel='noopener';a.textContent='Основание';article.append(a)}
      wrap.append(article);
    }
    const observations=$('#review-observations');observations.replaceChildren();
    for(const observation of item.observations||[]){const li=document.createElement('li');li.textContent=observation;observations.append(li)}
    $('#review-observations-section').hidden=!observations.children.length;
    const notes=$('#review-notes');notes.replaceChildren();for(const note of item.notes||[])addParagraph(notes,note);
    notes.hidden=!notes.children.length;
    text($('#review-camera-note'),item.camera?.match_note||item.camera_note||'Ракурс 3D выбран для осмотра объекта; камера фотографии не калибрована.');
  }
  function selectLandmark(id,{focus=true,preserveSelection=false}={}){
    const item=landmarks.find(x=>x.id===id);if(!item)return;
    selectedId=id;setLandmarkValue(id);
    const linked=(item.photo_ids||[]).map(photoId=>assets.get(photoId)).filter(Boolean);
    setPhotoValue=optionControl('#review-photo','#review-photo-label',linked,selectPhoto);
    $('#review-photo-field').hidden=linked.length===0;
    selectPhoto(linked.find(a=>a.id===item.default_photo_id)?.id||linked[0]?.id||null);
    if(ready&&!preserveSelection){
      const outcome=api.selectObject(item.object_id||item.id,{focus,camera:item.camera,siteId:item.site_id,viewId:item.view_id});
      objectStatus=typeof outcome==='boolean'?{found:outcome}:outcome;
      $('#review-object-missing').hidden=!!objectStatus?.found;
      if(!objectStatus?.found)text($('#review-object-missing'),objectStatus?.message||'Этот ориентир пока не найден в подключённой геометрии. Источники доступны для изучения.');
      text($('.review-model-caption'),objectStatus?.found?'3D · выделенный объект можно вращать и приближать':'3D · выбранный ориентир не показан в этой геометрии');
    }
    confidence(item,objectStatus||{});
    updateState();
  }
  function setMode(value,{objectId,preserveSelection=false}={}){
    if(value&&!landmarks.length)return;
    active=!!value;document.body.classList.toggle('review-mode',active);evidencePanel.hidden=!active;
    modeButton.setAttribute('aria-pressed',String(active));overviewButton.setAttribute('aria-pressed',String(!active));
    if(active)api.onModeChange(true);else api.onModeChange(false);
    if(active){const requested=landmarks.find(x=>(x.object_id||x.id)===objectId);selectLandmark(requested?.id||selectedId||review.default_landmark_id||landmarks[0].id,{focus:!preserveSelection,preserveSelection});}
    updateState();
  }
  setLandmarkValue=optionControl('#review-landmark','#review-landmark-label',landmarks,itemId=>selectLandmark(itemId));
  modeButton.addEventListener('click',()=>setMode(true));overviewButton.addEventListener('click',()=>setMode(false));
  $('#review-close').addEventListener('click',()=>setMode(false));
  $('#review-focus').addEventListener('click',()=>{if(record())api.selectObject(record().object_id||record().id,{focus:true,camera:record().camera,siteId:record().site_id,viewId:record().view_id})});
  $('#source-zoom-in').addEventListener('click',()=>setZoom(zoom+.5));
  $('#source-zoom-out').addEventListener('click',()=>setZoom(zoom-.5));
  $('#source-zoom-reset').addEventListener('click',()=>{setZoom(1,{reset:true});sourceViewport.scrollTo(0,0)});
  $('#source-focus').addEventListener('click',focusSourceRegion);
  $('#source-outline').addEventListener('change',()=>{sourceMarkup.toggleAttribute('hidden',!$('#source-outline').checked)});
  sourceImg.addEventListener('error',()=>{sourceVisual.hidden=true;$('#source-missing').hidden=false;text($('#source-missing'),'Не удалось прочитать встроенное изображение. Откройте источник по ссылке.');});
  text($('#geometry-notice'),manifest.geometry_notice||['Геометрия',manifest.geometry_revision||'версия не указана'].join(' · '));
  modeButton.disabled=true;
  if(!landmarks.length)modeButton.title='Для режима сверки нужны review.landmarks в manifest.';
  updateState();
  return {
    ready(){ready=true;modeButton.disabled=!landmarks.length;updateState()},
    setMode,
    onModelSelection(object){
      const id=object.userData?.assembly_id||object.userData?.landmark_id||object.userData?.source_id;
      const item=landmarks.find(x=>(x.object_id||x.id)===String(id));
      const button=$('#selection-review');button.hidden=!item;
      button.onclick=()=>setMode(true,{objectId:String(id),preserveSelection:!!object.userData?.component_id});
      if(active&&item&&selectedId!==item.id)selectLandmark(item.id,{focus:false,preserveSelection:true});
      if(active&&object.userData?.component_id)text($('.review-model-caption'),'3D · '+(object.userData.display_name||object.userData.component_id));
    },
    isActive:()=>active
  };
}

