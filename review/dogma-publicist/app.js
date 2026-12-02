(() => {
  'use strict';
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const money = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 });
  const number = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
  const KEY = 'publicist-corpus6-favorites-v1';
  let favorites;
  try { favorites = new Set(JSON.parse(localStorage.getItem(KEY) || '[]').map(Number)); } catch (_) { favorites = new Set(); }
  const state = { apartments: [], sections: [], rooms: new Set(), onlyFavorites: false, onlyDiscount: false, budgetMode: 'price', limit: 12, selected: null, planMode: 'plan', mode: 'grid', sharedIds: null };
  const heart = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M20.8 4.6a5.4 5.4 0 0 0-7.6 0L12 5.8l-1.2-1.2a5.4 5.4 0 0 0-7.6 7.6L12 21l8.8-8.8a5.4 5.4 0 0 0 0-7.6Z"/></svg>';
  const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const roomName = a => a.rooms === 0 ? 'Студия' : `${a.rooms}-комнатная`;
  const hasDiscount = a => Number(a.salePrice) > 0 && Number(a.salePrice) < Number(a.basePrice);
  function priceMarkup(a) {
    if (!hasDiscount(a)) return `<span class="price-current">${money.format(a.price)}</span>`;
    return `<span class="price-before"><span>Без скидки</span><s>${money.format(a.basePrice)}</s></span><span class="price-current"><span class="visually-hidden">Со скидкой: </span>${money.format(a.price)}</span>`;
  }

  const inputValue = id => { const el = $(id); return el && el.value !== '' ? Number(el.value.replace(',', '.')) : null; };
  const announce = text => { const el = $('#live-status'); if (el) el.textContent = text; };
  const paymentInputs = { paymentMax: '#payment-max', paymentDown: '#payment-down', paymentRate: '#payment-rate', paymentYears: '#payment-years' };
  const paymentDefaults = { paymentMax: '', paymentDown: '2000000', paymentRate: '18', paymentYears: '20' };
  function getPaymentScenario() {
    const downPayment = inputValue('#payment-down'), annualRate = inputValue('#payment-rate'), years = inputValue('#payment-years'), maxMonthlyPayment = inputValue('#payment-max'), errors = {};
    if (downPayment === null || !Number.isFinite(downPayment) || downPayment < 0) errors.paymentDown = 'Введите взнос не меньше нуля.';
    if (annualRate === null || !Number.isFinite(annualRate) || annualRate < 0 || annualRate > 100) errors.paymentRate = 'Введите ставку от 0 до 100%.';
    if (!Number.isInteger(years) || years < 1 || years > 40) errors.paymentYears = 'Введите целое число лет от 1 до 40.';
    if (maxMonthlyPayment !== null && (!Number.isFinite(maxMonthlyPayment) || maxMonthlyPayment < 0)) errors.paymentMax = 'Введите платёж не меньше нуля или оставьте поле пустым.';
    return { active: state.budgetMode === 'payment', valid: !Object.keys(errors).length, downPayment, annualRate, years, maxMonthlyPayment, errors };
  }
  function paymentForApartment(a, scenario = getPaymentScenario()) {
    if (!scenario.valid) return NaN;
    const price = Number(a.displayPrice ?? a.price);
    if (!Number.isFinite(price) || price <= 0) return NaN;
    const principal = Math.max(0, price - scenario.downPayment), months = scenario.years * 12, rate = scenario.annualRate / 1200;
    return principal === 0 ? 0 : rate === 0 ? principal / months : principal * rate / -Math.expm1(-months * Math.log1p(rate));
  }
  function paymentMarkup(a) {
    const scenario = getPaymentScenario();
    if (!scenario.active || !scenario.valid) return '';
    return `<span class="price-payment"><span>Расчётный платёж</span><strong>${money.format(paymentForApartment(a, scenario))} / мес.</strong></span>`;
  }
  function syncBudgetControls(scenario = getPaymentScenario()) {
    const active = scenario.active;
    $('#price-budget').hidden = active; $('#payment-budget').hidden = !active; $('#payment-scenario').hidden = !active;
    ['#price-min', '#price-max'].forEach(id => { $(id).disabled = active; });
    Object.entries(paymentInputs).forEach(([key, id]) => { $(id).disabled = !active; $(id).setAttribute('aria-invalid', String(active && !!scenario.errors[key])); });
    $$('[data-budget-mode]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.budgetMode === state.budgetMode)));
    $('#filter-discount').checked = state.onlyDiscount;
    $('#discount-count').textContent = state.apartments.filter(hasDiscount).length;
    $('#payment-error').hidden = !active || scenario.valid;
    $('#payment-error').textContent = active ? Object.values(scenario.errors).join(' ') : '';
  }
  function syncFavoriteButtons() {
    $$('[data-favorite]').forEach(button => {
      const id = Number(button.dataset.favorite), active = favorites.has(id);
      button.classList.toggle('is-saved', active);
      button.setAttribute('aria-pressed', String(active));
      const label = button.querySelector('span'); if (label) label.textContent = active ? 'В избранном' : 'В избранное';
      const a = state.apartments.find(item => item.id === id);
      button.setAttribute('aria-label', `${active ? 'Убрать квартиру' : 'Добавить квартиру'} №${a ? a.number : id} ${active ? 'из избранного' : 'в избранное'}`);
    });
    $$('[data-favorites-count]').forEach(el => { el.textContent = favorites.size; });
    $$('[data-show-favorites]').forEach(el => { el.setAttribute('aria-pressed', String(state.onlyFavorites)); el.classList.toggle('is-active', state.onlyFavorites); });
  }
  function toggleFavorite(id) {
    if (favorites.has(id)) favorites.delete(id); else favorites.add(id);
    try { localStorage.setItem(KEY, JSON.stringify([...favorites])); } catch (_) {}
    syncFavoriteButtons();
    if (state.onlyFavorites) render();
    announce(favorites.has(id) ? 'Квартира добавлена в избранное' : 'Квартира удалена из избранного');
  }
  const queryInputs = { entrance: '#filter-entrance', floorMin: '#floor-min', floorMax: '#floor-max', areaMin: '#area-min', areaMax: '#area-max', kitchenMin: '#kitchen-min', kitchenMax: '#kitchen-max', priceMin: '#price-min', priceMax: '#price-max', finish: '#filter-finish', view: '#filter-view', orientation: '#filter-orientation' };
  const SEARCH_KEY = 'publicist-corpus6-saved-search-v1';
  function searchParamsFromState() {
    const params = new URLSearchParams(location.search);
    [...Object.keys(queryInputs), ...Object.keys(paymentInputs), 'rooms', 'sort', 'mode', 'favorites', 'ids', 'discount', 'budget'].forEach(key => params.delete(key));
    Object.entries(queryInputs).forEach(([key, selector]) => { if(state.budgetMode==='payment' && ['priceMin','priceMax'].includes(key))return;const value = $(selector)?.value; if(value)params.set(key,value); });
    if(state.onlyDiscount)params.set('discount','1');
    if(state.budgetMode==='payment'){
      params.set('budget','payment');
      Object.entries(paymentInputs).forEach(([key,selector])=>{const value=$(selector).value;if(key!=='paymentMax'||value!=='')params.set(key,value);});
    }
    if(state.sharedIds)params.set('ids',[...state.sharedIds].sort((a,b)=>a-b).join(','));
    if(state.rooms.size)params.set('rooms',[...state.rooms].sort().join(','));
    if(state.onlyFavorites)params.set('favorites','1');
    if(state.mode!=='grid')params.set('mode',state.mode);
    if($('#sort-order').value!=='price-asc')params.set('sort',$('#sort-order').value);
    return params;
  }
  function updateURL(mode='replace') {
    if(mode==='none')return;
    const query=searchParamsFromState().toString();
    const target=location.pathname+(query?'?'+query:'')+location.hash;
    if(target!==location.pathname+location.search+location.hash)history[mode==='push'?'pushState':'replaceState'](null,'',target);
  }
  function readURL() {
    const params=new URLSearchParams(location.search);
    Object.entries(queryInputs).forEach(([key,selector])=>{const el=$(selector);if(el){const value=params.get(key)||'';el.value=el.type==='number'?value.replace(',','.'):value;}});
    Object.entries(paymentInputs).forEach(([key,selector])=>{const value=params.has(key)?params.get(key):paymentDefaults[key];$(selector).value=value.replace(',','.');});
    state.budgetMode=params.get('budget')==='payment'?'payment':'price';
    state.onlyDiscount=params.get('discount')==='1';
    state.rooms=new Set((params.get('rooms')||'').split(',').filter(Boolean).map(Number).filter(x=>[0,1,2,3].includes(x)));
    state.onlyFavorites=params.get('favorites')==='1';
    state.sharedIds=params.has('ids')?new Set((params.get('ids')||'').split(',').map(Number).filter(id=>state.apartments.some(a=>a.id===id))):null;
    state.mode=['grid','list','chess'].includes(params.get('mode'))?params.get('mode'):'grid';
    $('#sort-order').value=['price-asc','price-desc','area-asc','area-desc','floor-asc'].includes(params.get('sort'))?params.get('sort'):'price-asc';
    state.limit=12;
    if($('#advanced-filters')&&['floorMin','floorMax','kitchenMin','kitchenMax','finish','view','orientation'].some(key=>params.has(key)))$('#advanced-filters').open=true;
  }
  function saveSearch() {
    try{localStorage.setItem(SEARCH_KEY,JSON.stringify({query:searchParamsFromState().toString(),savedAt:new Date().toISOString()}));$('#load-search').disabled=false;$('#search-status').textContent='Поиск сохранён в этом браузере.';announce('Поиск сохранён');}
    catch(_){$('#search-status').textContent='Браузер не разрешает сохранить поиск. Параметры остаются в адресе страницы.';}
  }
  function loadSearch() {
    try{const item=JSON.parse(localStorage.getItem(SEARCH_KEY)||'null');if(!item)return;history.pushState(null,'',location.pathname+(item.query?'?'+item.query:'')+'#apartments');readURL();render({urlMode:'none'});$('#search-status').textContent='Сохранённый поиск восстановлен.';announce('Сохранённый поиск восстановлен');}catch(_){$('#search-status').textContent='Сохранённый поиск недоступен.';}
  }
  function renderChess(apartments) {
    const payment = getPaymentScenario();
    return [...new Set(apartments.map(a=>a.entrance))].sort((a,b)=>a-b).map(entrance=>{
      const group=apartments.filter(a=>a.entrance===entrance),floors=[...new Set(group.map(a=>a.floor))].sort((a,b)=>b-a);
      return `<section class="chess-building"><h3>Подъезд ${entrance}<span>${group.length} в подборке</span></h3>${floors.map(floor=>`<div class="chess-floor"><span class="chess-floor-label">${floor}<small>этаж</small></span><div class="chess-flats">${group.filter(a=>a.floor===floor).sort((a,b)=>a.number-b.number).map(a=>`<a class="chess-flat ${favorites.has(a.id)?'is-saved':''}" href="#flat${a.id}" data-flat-id="${a.id}" title="${escape(roomName(a))}, №${a.number}, ${money.format(a.price)}"><span>№ ${a.number}</span><strong>${number.format(a.area)} м²</strong><small>${escape(roomName(a))}</small>${payment.active && payment.valid ? `<small class="chess-payment">${money.format(paymentForApartment(a,payment))} / мес.</small>` : ''}</a>`).join('')}</div></div>`).join('')}</section>`;
    }).join('');
  }
  function filteredApartments() {
    const payment = getPaymentScenario();
    if (payment.active && !payment.valid) return [];
    const entrance = inputValue('#filter-entrance');
    const floorMin = inputValue('#floor-min'), floorMax = inputValue('#floor-max');
    const areaMin = inputValue('#area-min'), areaMax = inputValue('#area-max');
    const kitchenMin = inputValue('#kitchen-min'), kitchenMax = inputValue('#kitchen-max');
    const priceMin = inputValue('#price-min'), priceMax = inputValue('#price-max');
    const finish=$('#filter-finish')?.value, view=$('#filter-view')?.value, orientation=$('#filter-orientation')?.value;
    const selected = state.apartments.filter(a =>
      (!state.rooms.size || state.rooms.has(a.rooms)) && (!entrance || a.entrance === entrance) &&
      (floorMin === null || a.floor >= floorMin) && (floorMax === null || a.floor <= floorMax) &&
      (areaMin === null || a.area >= areaMin) && (areaMax === null || a.area <= areaMax) &&
      (kitchenMin === null || a.kitchenArea >= kitchenMin) && (kitchenMax === null || a.kitchenArea <= kitchenMax) &&
      (payment.active ? (payment.maxMonthlyPayment === null || paymentForApartment(a, payment) <= payment.maxMonthlyPayment) :
        (priceMin === null || a.price >= priceMin * 1000000) && (priceMax === null || a.price <= priceMax * 1000000)) &&
      (!state.onlyDiscount || hasDiscount(a)) &&
      (!state.onlyFavorites || favorites.has(a.id)) && (!state.sharedIds || state.sharedIds.has(a.id)) &&
      (!finish || a.finish===finish) && (!view || a.view.split(',').map(s=>s.trim()).includes(view)) &&
      (!orientation || a.windowOrientation.split(',').map(s=>s.trim()).includes(orientation))
    );
    const sorting = $('#sort-order')?.value || 'price-asc';
    const sorters = { 'price-asc': (a,b) => a.price-b.price, 'price-desc': (a,b) => b.price-a.price, 'area-asc': (a,b) => a.area-b.area, 'area-desc': (a,b) => b.area-a.area, 'floor-asc': (a,b) => a.floor-b.floor || a.entrance-b.entrance };
    return selected.sort(sorters[sorting]);
  }
  function render(options = {}) {
    const payment = getPaymentScenario(); syncBudgetControls(payment);
    const all = filteredApartments(), visible = all.slice(0, state.limit), grid = $('#apartment-grid');
    grid.dataset.viewMode=state.mode;
    grid.innerHTML = state.mode==='chess' ? renderChess(all) : visible.map(a => `<article class="apartment-card" data-flat-id="${a.id}">
      <div class="card-top"><span>${escape(roomName(a))}</span><button type="button" class="favorite-button" data-favorite="${a.id}" aria-pressed="false" aria-label="В избранное">${heart}</button></div>
      <a class="apartment-main" href="#flat${a.id}" aria-label="${escape(roomName(a))}, ${number.format(a.area)} квадратных метров, квартира №${a.number}">
        <div class="plan-thumbnail"><img src="${escape(a.thumbAsset)}" alt="Планировка квартиры №${a.number}" loading="lazy" decoding="async" width="680" height="680"></div>
        <div class="card-data"><h3>${number.format(a.area)} <span>м²</span></h3><span class="apartment-number">№ ${a.number}</span></div>
        <p class="apartment-meta">Корпус 6 <span>·</span> Подъезд ${a.entrance} <span>·</span> Этаж ${a.floor}</p>
        <p class="apartment-price">${priceMarkup(a)}${paymentMarkup(a)}</p><span class="card-link">Смотреть планировку</span>
      </a></article>`).join('');
    const invalidPayment = payment.active && !payment.valid;
    $('#results-count').textContent = invalidPayment ? '—' : all.length;
    $('#results-label').textContent = invalidPayment ? 'проверьте условия расчёта' : state.onlyFavorites ? 'в избранном по вашим параметрам' : 'квартир по вашим параметрам';
    $('#empty-state').hidden = all.length !== 0;
    $('#empty-state h3').textContent = invalidPayment ? 'Проверьте условия расчёта' : 'Попробуем другие параметры?';
    $('#empty-state p').textContent = invalidPayment ? 'Исправьте выделенные поля взноса, ставки, срока или платежа — после этого появятся подходящие квартиры.' : 'В этой подборке нет подходящих вариантов. Измените фильтры или вернитесь ко всему каталогу.';
    $('#show-more').hidden = state.mode==='chess' || visible.length >= all.length;
    $('#show-more').textContent = `Показать ещё ${Math.min(12, Math.max(0, all.length - visible.length))}`;
    $('#shown-count').textContent = all.length ? `Показано ${state.mode==='chess'?all.length:visible.length} из ${all.length}` : '';
    $$('[data-room]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.room === 'all' ? !state.rooms.size : state.rooms.has(Number(button.dataset.room)))));
    const entrance = inputValue('#filter-entrance');
    $$('[data-entrance]').forEach(button => { const active = Number(button.dataset.entrance) === entrance; button.classList.toggle('is-active', active); button.setAttribute('aria-pressed', String(active)); });
    syncFavoriteButtons();
    $$('button[data-view-mode]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.viewMode===state.mode)));
    if($('#chess-note'))$('#chess-note').hidden=state.mode!=='chess';
    $('#shared-selection').hidden=state.sharedIds===null;
    $('#shared-count').textContent=state.sharedIds?state.sharedIds.size:0;
    updateURL(options.urlMode || 'replace');
    window.dispatchEvent(new CustomEvent('k6:render',{detail:{apartments:all}}));
  }
  function resetFilters() {
    state.rooms.clear(); state.onlyFavorites = false; state.onlyDiscount = false; state.budgetMode = 'price'; state.limit = 12; state.sharedIds=null;
    $$('#filter-form input').forEach(el => { el.value = ''; });
    Object.entries(paymentInputs).forEach(([key,selector])=>{$(selector).value=paymentDefaults[key];});
    $('#filter-discount').checked=false;
    ['#filter-entrance','#filter-finish','#filter-view','#filter-orientation'].forEach(id=>$(id).value='');
    render({urlMode:'push'}); announce('Фильтры сброшены');
  }
  function chooseEntrance(value) {
    $('#filter-entrance').value = String(value); state.limit = 12; render({urlMode:'push'});
    $('#apartments').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }
  const zoom = { scale: 1, x: 0, y: 0, pointers: new Map(), distance: 0, midpoint: null };
  function applyZoom() {
    const viewport = $('#plan-viewport'); if (!viewport) return;
    zoom.x = Math.min(viewport.clientWidth * (zoom.scale-1)/2, Math.max(-viewport.clientWidth * (zoom.scale-1)/2, zoom.x));
    zoom.y = Math.min(viewport.clientHeight * (zoom.scale-1)/2, Math.max(-viewport.clientHeight * (zoom.scale-1)/2, zoom.y));
    $('#detail-plan-image').style.transform = `translate(${zoom.x}px, ${zoom.y}px) scale(${zoom.scale})`;
    $('#zoom-value').textContent = `${Math.round(zoom.scale * 100)}%`;
    viewport.classList.toggle('is-zoomed', zoom.scale > 1.01);
    $('#zoom-out').disabled = zoom.scale <= 1; $('#zoom-in').disabled = zoom.scale >= 5;
  }
  function zoomTo(scale, anchorX=0, anchorY=0) {
    const next = Math.max(1, Math.min(5, scale)), ratio = next/zoom.scale;
    zoom.x = anchorX-(anchorX-zoom.x)*ratio; zoom.y=anchorY-(anchorY-zoom.y)*ratio; zoom.scale=next;applyZoom();
  }
  function resetZoom() { zoom.scale=1;zoom.x=0;zoom.y=0;zoom.pointers.clear();zoom.distance=0;zoom.midpoint=null;applyZoom(); }
  function setPlanMode(mode) {
    if (!state.selected) return;
    state.planMode=mode;const a=state.selected;const image=$('#detail-plan-image');
    image.src=mode==='plan' ? a.planAsset : a.floorAsset;
    image.alt=mode==='plan' ? `Официальная планировка квартиры №${a.number}, ${number.format(a.area)} м²` : `Официальный план этажа ${a.floor}, подъезд ${a.entrance}, корпус 6`;
    $('#original-plan').href=mode==='plan' ? a.planURL : a.floorURL;
    $$('[data-plan-mode]').forEach(button => { const active=button.dataset.planMode===mode;button.setAttribute('aria-selected',String(active));button.tabIndex=active?0:-1; });
    $('#plan-viewport').setAttribute('aria-labelledby',mode==='plan'?'tab-plan':'tab-floor');resetZoom();
  }
  function openFlat(id) {
    const a=state.apartments.find(item=>item.id===id);if(!a){announce('Квартира не найдена в этой версии каталога');return;}
    if(state.selected?.id===id && $('#flat-dialog').open)return;
    state.selected=a;
    if(location.hash!==`#flat${id}`)history.pushState(null,'',location.pathname+location.search+`#flat${id}`);
    $('#flat-title').textContent=`${roomName(a)} · ${number.format(a.area)} м²`;
    $('#flat-subtitle').textContent=`Квартира №${a.number} · Корпус 6`;
    $('#detail-price').innerHTML=priceMarkup(a)+paymentMarkup(a);
    $('#flat-facts').innerHTML=[['Подъезд',a.entrance],['Этаж',a.floor],['Площадь',`${number.format(a.area)} м²`],['Площадь кухни',`${number.format(a.kitchenArea)} м²`],['Потолки',`${number.format(a.ceilingHeight)} м`],['Отделка',a.finish],['Окна',a.view.replaceAll(',',', ')]].map(([key,value])=>`<div><dt>${escape(key)}</dt><dd>${escape(value)}</dd></div>`).join('');
    $('#official-flat').href=a.sourceURL;
    const favorite=$('#detail-favorite');favorite.dataset.favorite=String(a.id);favorite.innerHTML=heart+'<span>В избранное</span>';
    if(!$('#flat-dialog').open)$('#flat-dialog').showModal();
    document.body.classList.add('dialog-open');setPlanMode('plan');syncFavoriteButtons();
    requestAnimationFrame(resetZoom);
    window.dispatchEvent(new CustomEvent('k6:flat',{detail:a}));
  }
  function closeFlat() {
    if($('#flat-dialog').open)$('#flat-dialog').close();state.selected=null;document.body.classList.remove('dialog-open');
    if(/^#flat\d+$/.test(location.hash))history.replaceState(null,'',location.pathname+location.search+'#apartments');
  }
  function routeHash() { const match=location.hash.match(/^#flat(\d+)$/);if(match)openFlat(Number(match[1]));else if($('#flat-dialog').open)closeFlat(); }
  function bindViewer() {
    const viewport=$('#plan-viewport');
    $('#zoom-in').addEventListener('click',()=>zoomTo(zoom.scale*1.35));
    $('#zoom-out').addEventListener('click',()=>zoomTo(zoom.scale/1.35));
    $('#zoom-reset').addEventListener('click',resetZoom);
    viewport.addEventListener('wheel',event=>{event.preventDefault();const rect=viewport.getBoundingClientRect();zoomTo(zoom.scale*Math.exp(-event.deltaY*0.002),event.clientX-rect.left-rect.width/2,event.clientY-rect.top-rect.height/2);},{passive:false});
    viewport.addEventListener('dblclick',()=>zoomTo(zoom.scale>1?1:2.2));
    viewport.addEventListener('pointerdown',event=>{if(event.button!==0)return;zoom.pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});viewport.setPointerCapture(event.pointerId);zoom.distance=0;zoom.midpoint=null;});
    viewport.addEventListener('pointermove',event=>{
      const previous=zoom.pointers.get(event.pointerId);if(!previous)return;
      zoom.pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});const points=[...zoom.pointers.values()];
      if(points.length===2){
        const distance=Math.hypot(points[0].x-points[1].x,points[0].y-points[1].y);const midpoint={x:(points[0].x+points[1].x)/2,y:(points[0].y+points[1].y)/2};
        if(zoom.distance){const rect=viewport.getBoundingClientRect();zoomTo(zoom.scale*distance/zoom.distance,midpoint.x-rect.left-rect.width/2,midpoint.y-rect.top-rect.height/2);if(zoom.midpoint){zoom.x+=midpoint.x-zoom.midpoint.x;zoom.y+=midpoint.y-zoom.midpoint.y;applyZoom();}}
        zoom.distance=distance;zoom.midpoint=midpoint;
      }else if(points.length===1&&zoom.scale>1){zoom.x+=event.clientX-previous.x;zoom.y+=event.clientY-previous.y;applyZoom();}
    });
    const release=event=>{zoom.pointers.delete(event.pointerId);zoom.distance=0;zoom.midpoint=null;};
    viewport.addEventListener('pointerup',release);viewport.addEventListener('pointercancel',release);
    viewport.addEventListener('keydown',event=>{if(['+','=','-','Home','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)){event.preventDefault();if(event.key==='+'||event.key==='=')zoomTo(zoom.scale*1.3);else if(event.key==='-')zoomTo(zoom.scale/1.3);else if(event.key==='Home')resetZoom();else{zoom.x+=event.key==='ArrowRight'?-40:event.key==='ArrowLeft'?40:0;zoom.y+=event.key==='ArrowDown'?-40:event.key==='ArrowUp'?40:0;applyZoom();}}});
    $$('[data-plan-mode]').forEach(button=>{
      button.addEventListener('click',()=>setPlanMode(button.dataset.planMode));
      button.addEventListener('keydown',event=>{if(event.key==='ArrowRight'||event.key==='ArrowLeft'){event.preventDefault();const next=button.dataset.planMode==='plan'?'floor':'plan';setPlanMode(next);$(`[data-plan-mode="${next}"]`).focus();}});
    });
  }
  function bindEvents() {
    document.addEventListener('click',event=>{
      const budgetButton=event.target.closest('button[data-budget-mode]');if(budgetButton){state.budgetMode=budgetButton.dataset.budgetMode==='payment'?'payment':'price';state.limit=12;render({urlMode:'push'});return;}
      const favorite=event.target.closest('[data-favorite]');if(favorite){event.preventDefault();toggleFavorite(Number(favorite.dataset.favorite));return;}
      const room=event.target.closest('[data-room]');if(room){const key=room.dataset.room;if(key==='all')state.rooms.clear();else {const value=Number(key);if(state.rooms.has(value))state.rooms.delete(value);else state.rooms.add(value);}state.limit=12;render({urlMode:'push'});return;}
      const modeButton=event.target.closest('button[data-view-mode]');if(modeButton){state.mode=modeButton.dataset.viewMode;state.limit=12;render({urlMode:'push'});return;}
      const entrance=event.target.closest('[data-entrance]');if(entrance){chooseEntrance(Number(entrance.dataset.entrance));return;}
      const favoriteToggle=event.target.closest('[data-show-favorites]');if(favoriteToggle){state.onlyFavorites=!state.onlyFavorites;state.limit=12;render({urlMode:'push'});$('#apartments').scrollIntoView({behavior:'smooth'});return;}
      const imageButton=event.target.closest('[data-lightbox]');if(imageButton){$('#lightbox-image').src=imageButton.dataset.lightbox;$('#lightbox-image').alt=imageButton.dataset.caption;$('#lightbox-caption').textContent=imageButton.dataset.caption;$('#image-dialog').showModal();document.body.classList.add('dialog-open');}
    });
    $('#filter-form').addEventListener('submit',event=>event.preventDefault());
    let timer;$('#filter-form').addEventListener('input',event=>{if(event.target.type==='checkbox')return;clearTimeout(timer);timer=setTimeout(()=>{state.limit=12;render();},100);});
    $('#sort-order').addEventListener('change',()=>{state.limit=12;render({urlMode:'push'});});
    $('#filter-form').addEventListener('change',event=>{if(event.target.id==='filter-discount'){state.onlyDiscount=event.target.checked;state.limit=12;render({urlMode:'push'});}else if(event.target.tagName==='SELECT'){state.limit=12;render({urlMode:'push'});}});
    $('#save-search').addEventListener('click',saveSearch);$('#load-search').addEventListener('click',loadSearch);
    try{$('#load-search').disabled=!localStorage.getItem(SEARCH_KEY);}catch(_){}
    $$('[data-reset-filters]').forEach(button=>button.addEventListener('click',resetFilters));
    $('#show-more').addEventListener('click',()=>{state.limit+=12;render();});
    $('#close-flat').addEventListener('click',closeFlat);
    $('#flat-dialog').addEventListener('cancel',event=>{event.preventDefault();closeFlat();});
    $('#flat-dialog').addEventListener('click',event=>{if(event.target===$('#flat-dialog'))closeFlat();});
    $('#close-image').addEventListener('click',()=>$('#image-dialog').close());
    $('#image-dialog').addEventListener('close',()=>document.body.classList.remove('dialog-open'));
    $('#image-dialog').addEventListener('click',event=>{if(event.target===$('#image-dialog'))$('#image-dialog').close();});
    window.addEventListener('hashchange',routeHash);window.addEventListener('popstate',()=>{readURL();render({urlMode:'none'});routeHash();});window.addEventListener('resize',()=>{if(state.selected)resetZoom();});
    const menuButton=$('#menu-button');menuButton?.addEventListener('click',()=>{const open=menuButton.getAttribute('aria-expanded')!=='true';menuButton.setAttribute('aria-expanded',String(open));$('#main-navigation').classList.toggle('is-open',open);});
    $$('#main-navigation a').forEach(link=>link.addEventListener('click',()=>{$('#main-navigation').classList.remove('is-open');menuButton?.setAttribute('aria-expanded','false');}));
    bindViewer();
  }
  async function init() {
    try {
      const response=await fetch('./catalogue.json');if(!response.ok)throw new Error('catalogue');const data=await response.json();
      state.apartments=data.apartments;state.sections=data.sections;
      favorites=new Set([...favorites].filter(id=>state.apartments.some(a=>a.id===id)));
      $('#filter-entrance').innerHTML='<option value="">Все подъезды</option>'+state.sections.map(s=>`<option value="${s.entrance_number}">Подъезд ${s.entrance_number}</option>`).join('');
      $('#entrance-grid').innerHTML=state.sections.map(s=>{const count=state.apartments.filter(a=>a.entrance===s.entrance_number).length;return `<button type="button" class="entrance-button" data-entrance="${s.entrance_number}" aria-pressed="false"><strong>Подъезд ${s.entrance_number}</strong><span>${count} в каталоге</span></button>`;}).join('');
      [['#filter-finish','finish'],['#filter-view','view'],['#filter-orientation','windowOrientation']].forEach(([id,key])=>{const values=[...new Set(state.apartments.flatMap(a=>String(a[key]||'').split(',').map(v=>v.trim()).filter(Boolean)))].sort();$(id).innerHTML='<option value="">Любая</option>'+values.map(value=>`<option value="${escape(value)}">${escape(value)}</option>`).join('');});
      $('#catalogue-loading').hidden=true;$('#filter-form').hidden=false;$('#catalogue-toolbar').hidden=false;
      bindEvents();readURL();render({urlMode:'none'});routeHash();
      window.dispatchEvent(new CustomEvent('k6:ready',{detail:window.PublicistK6}));
    } catch(error) {
      $('#catalogue-loading').innerHTML='Не удалось загрузить каталог. <a href="https://publicist.ru/apartments" target="_blank" rel="noopener noreferrer">Открыть квартиры на сайте DOGMA</a>.';
    }
  }
  window.PublicistK6={state,get favorites(){return favorites;},filteredApartments,render,openFlat,closeFlat,announce,money,number,roomName,escape,toggleFavorite,getPaymentScenario,paymentForApartment,updateURL,apartments:()=>state.apartments};
  init();
})();
