/* DOGMA corpus 6: render verified apartment selections with the site's own UI. */
(() => {
  const INSTALL='__dogmaC6ConciergeCatalogBridgeV1';
  if(window[INSTALL])return;
  window[INSTALL]=true;
  const RESULTS='dogma-c6:concierge-results',APPLIED='dogma-c6:concierge-results-applied';
  const CATALOG_URL='https://fazafilms.ru/review/dogma-publicist/catalogue.json';
  const SCOPE='DOGMA_CORPUS6_CATALOG',MAX_ROWS=5000,MAX_BYTES=4*1024*1024;
  const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const ID=/^[1-9][0-9]{0,9}$/,SHA=/^[a-f0-9]{64}$/;
  const controls={entrance:'filter-entrance',floorMin:'floor-min',floorMax:'floor-max',areaMin:'area-min',areaMax:'area-max',kitchenMin:'kitchen-min',kitchenMax:'kitchen-max',priceMin:'price-min',priceMax:'price-max',finish:'filter-finish',view:'filter-view',orientation:'filter-orientation'};
  const numericKeys=['entrance','floorMin','floorMax','areaMin','areaMax','kitchenMin','kitchenMax','priceMin','priceMax'];
  const textKeys=['finish','view','orientation'];
  const exclusiveKeys=['priceMinExclusive','priceMaxExclusive','areaMinExclusive','areaMaxExclusive','floorMinExclusive','floorMaxExclusive','kitchenMinExclusive','kitchenMaxExclusive'];
  const sorts=new Set(['price-asc','price-desc','area-asc','area-desc','floor-asc']);
  const allowedKeys=new Set([...numericKeys,...textKeys,...exclusiveKeys,'rooms','sort']);
  const rowFields=['id','number','rooms','entrance','floor','area','price','kitchenArea','finish','view','windowOrientation'];
  const receipts=new Map();let sequence=0,pending=null,proof=null;
  const mark=value=>document.documentElement.setAttribute('data-dogma-c6-concierge-catalog',value);
  const fail=code=>{throw new Error(code);};
  const equal=(left,right)=>left.length===right.length&&left.every((value,index)=>value===right[index]);
  const knownErrors=new Set(['RESULT_ID_INVALID','RESULT_CARDS_INVALID','RESULT_TOTAL_INVALID','RESULT_SOURCE_INVALID','RESULT_FILTERS_INVALID','RESULT_IDS_INVALID','RESULT_SELECTION_MISMATCH','RESULT_SUPERSEDED','CATALOG_NOT_READY','CATALOG_SOURCE_CHANGED','CATALOG_REFRESH_FAILED','CATALOG_REFRESH_TIMEOUT','CATALOG_REFRESH_INVALID','NATIVE_IDS_UNAVAILABLE','NATIVE_RENDER_MISMATCH']);
  function native(){
    const api=window.PublicistK6;
    return api&&typeof api.apartments==='function'&&Array.isArray(api.apartments())&&api.apartments().length>0&&typeof api.filteredApartments==='function'&&typeof api.render==='function'&&typeof api.openFlat==='function'&&api.state&&document.getElementById('apartment-grid')&&document.getElementById('results-count')&&Object.values(controls).every(id=>document.getElementById(id))?api:null;
  }
  async function waitNative(ticket){
    const deadline=Date.now()+4000;
    while(!native()){
      if(ticket!==sequence)fail('RESULT_SUPERSEDED');
      if(Date.now()>=deadline)fail('CATALOG_NOT_READY');
      await new Promise(resolve=>setTimeout(resolve,60));
    }
    return native();
  }
  function normalizeFilters(value){
    if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(key=>!allowedKeys.has(key)))fail('RESULT_FILTERS_INVALID');
    const filters={sort:value.sort||'price-asc'};
    if(!sorts.has(filters.sort))fail('RESULT_FILTERS_INVALID');
    for(const key of numericKeys){
      if(value[key]===undefined||value[key]===null)continue;
      if(typeof value[key]!=='number'||!Number.isFinite(value[key])||value[key]<0||value[key]>1e12)fail('RESULT_FILTERS_INVALID');
      if(['entrance','floorMin','floorMax'].includes(key)&&!Number.isSafeInteger(value[key]))fail('RESULT_FILTERS_INVALID');
      filters[key]=value[key];
    }
    for(const key of textKeys){if(value[key]===undefined||value[key]===null||value[key]==='')continue;if(typeof value[key]!=='string'||value[key].length>100)fail('RESULT_FILTERS_INVALID');filters[key]=value[key];}
    if(value.rooms!==undefined){if(!Array.isArray(value.rooms)||value.rooms.length>4||value.rooms.some(room=>!Number.isInteger(room)||room<0||room>3)||new Set(value.rooms).size!==value.rooms.length)fail('RESULT_FILTERS_INVALID');filters.rooms=value.rooms.slice();}
    for(const key of exclusiveKeys){if(value[key]===undefined)continue;if(typeof value[key]!=='boolean'||(value[key]&&filters[key.replace('Exclusive','')]===undefined))fail('RESULT_FILTERS_INVALID');filters[key]=value[key];}
    for(const key of ['price','area','kitchen','floor'])if(filters[key+'Min']!==undefined&&filters[key+'Max']!==undefined&&filters[key+'Min']>filters[key+'Max'])fail('RESULT_FILTERS_INVALID');
    return filters;
  }
  function normalize(value){
    if(!value||value.version!==1||!UUID.test(value.request_id||'')||!UUID.test(value.reply_id||''))fail('RESULT_ID_INVALID');
    if(value.source?.scope!==SCOPE||value.source.url!==CATALOG_URL||!SHA.test(value.source.sha256||''))fail('RESULT_SOURCE_INVALID');
    if(!Array.isArray(value.cards)||value.cards.length>8||value.cards.some(card=>!card||typeof card.id!=='string'||!ID.test(card.id)||!Number.isFinite(card.start_price)||card.start_price<0)||new Set(value.cards.map(card=>card.id)).size!==value.cards.length)fail('RESULT_CARDS_INVALID');
    const result={version:1,request_id:value.request_id,reply_id:value.reply_id,cards:value.cards.map(card=>({...card})),source:{...value.source}};
    if(value.selected_apartment_id!==undefined){
      if(typeof value.selected_apartment_id!=='string'||!ID.test(value.selected_apartment_id)||value.cards.length!==1||value.cards[0].id!==value.selected_apartment_id||value.total!==undefined||value.matching_ids!==undefined)fail('RESULT_SELECTION_MISMATCH');
      return {...result,kind:'details',selected_apartment_id:value.selected_apartment_id,total:1};
    }
    if(!Array.isArray(value.matching_ids)||value.matching_ids.length>MAX_ROWS||value.matching_ids.some(id=>typeof id!=='string'||!ID.test(id))||new Set(value.matching_ids).size!==value.matching_ids.length)fail('RESULT_IDS_INVALID');
    if(!Number.isSafeInteger(value.total)||value.total!==value.matching_ids.length)fail('RESULT_TOTAL_INVALID');
    const offset=value.offset??0,pageSize=value.page_size??8;
    if(!Number.isSafeInteger(offset)||offset<0||offset>value.total||pageSize!==8||value.cards.length!==Math.min(pageSize,value.total-offset)||!equal(value.cards.map(card=>card.id),value.matching_ids.slice(offset,offset+pageSize)))fail('RESULT_CARDS_INVALID');
    return {...result,kind:'search',matching_ids:value.matching_ids.slice(),filters:normalizeFilters(value.filters),total:value.total,offset,page_size:pageSize};
  }
  function rowSignature(rows){return JSON.stringify(rows.map(row=>rowFields.map(key=>row[key]??null)));}
  async function verifyPublication(detail,api,ticket){
    if(!proof||proof.sha!==detail.source.sha256||Date.now()-proof.at>60000){
      const controller=new AbortController();if(pending?.ticket===ticket)pending.controller=controller;
      const timer=setTimeout(()=>controller.abort(),4000);
      try{
        const response=await fetch(CATALOG_URL,{cache:'no-store',credentials:'omit',mode:'same-origin',redirect:'error',signal:controller.signal});
        if(!response.ok||response.redirected||response.url!==CATALOG_URL)fail('CATALOG_REFRESH_FAILED');
        const length=Number(response.headers.get('Content-Length'));if(Number.isFinite(length)&&length>MAX_BYTES)fail('CATALOG_REFRESH_INVALID');
        const bytes=await response.arrayBuffer();if(bytes.byteLength>MAX_BYTES)fail('CATALOG_REFRESH_INVALID');
        const digest=await crypto.subtle.digest('SHA-256',bytes);
        const sha=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
        if(sha!==detail.source.sha256)fail('CATALOG_SOURCE_CHANGED');
        let data;try{data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}catch(_){fail('CATALOG_REFRESH_INVALID');}
        if(!Array.isArray(data.apartments)||!data.apartments.length||data.apartments.length>MAX_ROWS)fail('CATALOG_REFRESH_INVALID');
        const ids=data.apartments.map(row=>String(row.id));if(ids.some(id=>!ID.test(id))||new Set(ids).size!==ids.length)fail('CATALOG_REFRESH_INVALID');
        if(ticket!==sequence)fail('RESULT_SUPERSEDED');
        proof={sha,at:Date.now(),signature:rowSignature(data.apartments)};
      }catch(error){if(controller.signal.aborted&&ticket===sequence)fail('CATALOG_REFRESH_TIMEOUT');throw error;}
      finally{clearTimeout(timer);}
    }
    if(ticket!==sequence)fail('RESULT_SUPERSEDED');
    if(rowSignature(api.apartments())!==proof.signature)fail('CATALOG_SOURCE_CHANGED');
  }
  function matchingRows(rows,filters){
    const has=(key,value)=>filters[key]===undefined||(filters[key+'Exclusive']?value>filters[key]:value>=filters[key]);
    const under=(key,value)=>filters[key]===undefined||(filters[key+'Exclusive']?value<filters[key]:value<=filters[key]);
    return rows.filter(row=>(!filters.rooms?.length||filters.rooms.includes(row.rooms))&&
      (filters.entrance===undefined||row.entrance===filters.entrance)&&
      has('floorMin',row.floor)&&under('floorMax',row.floor)&&has('areaMin',row.area)&&under('areaMax',row.area)&&has('kitchenMin',row.kitchenArea)&&under('kitchenMax',row.kitchenArea)&&
      has('priceMin',row.price)&&under('priceMax',row.price)&&
      (!filters.finish||row.finish===filters.finish)&&(!filters.view||row.view.split(',').map(value=>value.trim()).includes(filters.view))&&(!filters.orientation||row.windowOrientation.split(',').map(value=>value.trim()).includes(filters.orientation)))
      .sort((left,right)=>filters.sort==='price-desc'?right.price-left.price:filters.sort==='area-asc'?left.area-right.area:filters.sort==='area-desc'?right.area-left.area:filters.sort==='floor-asc'?left.floor-right.floor||left.entrance-right.entrance:left.price-right.price);
  }
  function verifySelection(detail,api){
    const rows=new Map(api.apartments().map(row=>[String(row.id),row]));
    if(detail.cards.some(card=>!rows.has(card.id)||rows.get(card.id).price!==card.start_price))fail('NATIVE_IDS_UNAVAILABLE');
    if(detail.kind==='search'&&!equal(matchingRows(api.apartments(),detail.filters).map(row=>String(row.id)),detail.matching_ids))fail('RESULT_SELECTION_MISMATCH');
  }
  function scrollTo(node){try{node?.scrollIntoView({behavior:window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});}catch(_){} }
  function controlValue(key,value){
    if(value===undefined)return '';
    if(key!=='priceMin'&&key!=='priceMax')return String(value);
    let millions=value/1000000;
    // Native controls multiply the decimal value back to rubles. Do not lose an
    // inclusive boundary to binary rounding; the verified ID set stays exact.
    if(key==='priceMin'&&millions*1000000>value)millions-=Number.EPSILON*Math.max(1,millions);
    if(key==='priceMax'&&millions*1000000<value)millions+=Number.EPSILON*Math.max(1,millions);
    return String(millions);
  }
  function applySearch(detail,api){
    const snapshot={controls:Object.fromEntries(Object.entries(controls).map(([key,id])=>[key,document.getElementById(id).value])),rooms:api.state.rooms,onlyFavorites:api.state.onlyFavorites,onlyDiscount:api.state.onlyDiscount,budgetMode:api.state.budgetMode,sharedIds:api.state.sharedIds,limit:api.state.limit,sort:document.getElementById('sort-order').value,url:location.href};
    try{
      for(const [key,id] of Object.entries(controls))document.getElementById(id).value=controlValue(key,detail.filters[key]);
      api.state.rooms=new Set(detail.filters.rooms||[]);api.state.onlyFavorites=false;api.state.sharedIds=new Set(detail.matching_ids.map(Number));api.state.limit=Math.max(detail.page_size,detail.offset+detail.cards.length);
      // The newer site supports mortgage/discount modes. A spoken purchase-price
      // query must not retain an unrelated previous monthly-payment restriction.
      if('onlyDiscount' in api.state)api.state.onlyDiscount=false;
      if('budgetMode' in api.state)api.state.budgetMode='price';
      document.getElementById('sort-order').value=detail.filters.sort;
      if(!equal(api.filteredApartments().map(row=>String(row.id)),detail.matching_ids))fail('NATIVE_RENDER_MISMATCH');
      // The native renderer and its k6:render event also update comparison/share controls.
      api.render({urlMode:'push'});
      const grid=document.getElementById('apartment-grid'),visible=Array.from(grid.querySelectorAll('[data-flat-id]')).map(node=>String(node.dataset.flatId));
      const expected=api.state.mode==='chess'?detail.matching_ids:detail.matching_ids.slice(0,api.state.limit);
      if(visible.length!==expected.length||new Set(visible).size!==visible.length||expected.some(id=>!visible.includes(id))||Number(document.getElementById('results-count').textContent)!==detail.total)fail('NATIVE_RENDER_MISMATCH');
      if(document.getElementById('flat-dialog')?.open)api.closeFlat();
      const selected=detail.offset?grid.querySelector('[data-flat-id="'+detail.cards[0]?.id+'"]'):null;
      scrollTo(selected||document.getElementById('apartments'));
      api.announce('Показана подборка консьержа: '+detail.total+' квартир.');
      return {visible_count:visible.length,total:detail.total,apartment_ids:visible};
    }catch(error){
      for(const [key,id] of Object.entries(controls))document.getElementById(id).value=snapshot.controls[key];
      for(const key of ['rooms','onlyFavorites','sharedIds','limit','onlyDiscount','budgetMode'])if(key in api.state)api.state[key]=snapshot[key];
      document.getElementById('sort-order').value=snapshot.sort;
      try{api.render({urlMode:'none'});history.replaceState(null,'',snapshot.url);}catch(_){}
      throw error;
    }
  }
  function applyDetails(detail,api){
    api.openFlat(Number(detail.selected_apartment_id));
    if(String(api.state.selected?.id)!==detail.selected_apartment_id||!document.getElementById('flat-dialog')?.open)fail('NATIVE_RENDER_MISMATCH');
    return {visible_count:1,total:1,apartment_ids:[detail.selected_apartment_id]};
  }
  function emit(detail,status,extra={}){const receipt={version:1,request_id:detail?.request_id,reply_id:detail?.reply_id,status,total:Number.isSafeInteger(detail?.total)?detail.total:0,visible_count:0,...extra};window.dispatchEvent(new CustomEvent(APPLIED,{detail:receipt}));return receipt;}
  window.addEventListener(RESULTS,async event=>{
    let detail;const ticket=++sequence;pending?.controller?.abort();pending={ticket,request_id:event.detail?.request_id,reply_id:event.detail?.reply_id};
    try{
      detail=normalize(event.detail);const key=detail.request_id+':'+detail.reply_id,fingerprint=JSON.stringify(detail),previous=receipts.get(key);
      if(previous){if(previous.fingerprint!==fingerprint)fail('RESULT_ID_INVALID');window.dispatchEvent(new CustomEvent(APPLIED,{detail:previous.receipt}));return;}
      mark('applying');const api=await waitNative(ticket);await verifyPublication(detail,api,ticket);verifySelection(detail,api);if(ticket!==sequence)fail('RESULT_SUPERSEDED');
      const applied=detail.kind==='details'?applyDetails(detail,api):applySearch(detail,api);mark('ready');
      const receipt=emit(detail,'applied',applied);receipts.set(key,{fingerprint,receipt});if(receipts.size>32)receipts.delete(receipts.keys().next().value);
    }catch(error){if(ticket===sequence)mark('error');emit(detail||event.detail,'error',{error:knownErrors.has(error?.message)?error.message:'CATALOG_REFRESH_FAILED'});}
    finally{if(pending?.ticket===ticket)pending=null;}
  });
  window.addEventListener('dogma-c6:concierge-cancel-results',event=>{
    if(pending&&event.detail?.request_id===pending.request_id&&event.detail?.reply_id===pending.reply_id){sequence++;pending.controller?.abort();pending=null;mark(native()?'ready':'waiting');}
  });
  window.addEventListener('k6:ready',()=>mark('ready'));
  mark(native()?'ready':'waiting');
})();
