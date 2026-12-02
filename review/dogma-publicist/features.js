/* Local additions to the verified corpus 6 catalogue. No forms or remote writes. */
(() => {
  'use strict';
  const MAX_COMPARE = 4;
  const STORAGE_KEY = 'publicist-corpus6-compare-v1';
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  let api, initialized = false, compare = new Set(), toastTimer, printBusy = false;
  const mortgageState = new Map();
  const icons = {
    compare: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M5 20V10m7 10V4m7 16V7"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M12 16V3m-5 5 5-5 5 5M5 13v7h14v-7"/></svg>',
    print: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6z"/></svg>'
  };

  function calculateMortgage({ price, downPayment, annualRate, years }) {
    const errors = {};
    const validNumber = value => typeof value === 'number' && Number.isFinite(value);
    if (!validNumber(price) || price <= 0) errors.price = 'Цена должна быть больше нуля.';
    if (!validNumber(downPayment) || downPayment < 0 || downPayment > price) errors.downPayment = 'Взнос должен быть от 0 до полной стоимости квартиры.';
    if (!validNumber(annualRate) || annualRate < 0 || annualRate > 100) errors.annualRate = 'Введите годовую ставку от 0 до 100%.';
    if (!validNumber(years) || !Number.isInteger(years) || years < 1 || years > 40) errors.years = 'Введите целое число лет от 1 до 40.';
    if (Object.keys(errors).length) return { valid: false, errors };
    const principal = price - downPayment, months = years * 12, rate = annualRate / 1200;
    const monthly = principal === 0 ? 0 : rate === 0 ? principal / months : principal * rate / -Math.expm1(-months * Math.log1p(rate));
    const totalPayments = monthly * months;
    return { valid: true, errors: {}, price, downPayment, annualRate, years, principal, months, monthly,
      totalPayments, totalInterest: Math.max(0, totalPayments - principal), totalPaid: totalPayments + downPayment };
  }

  function priceOf(a) { return Number(a.displayPrice ?? a.price); }
  function similarApartments(a, all, limit = 3) {
    const score = item => (item.rooms === a.rooms ? 0 : 6 + Math.abs(item.rooms - a.rooms))
      + Math.abs(item.area - a.area) / Math.max(1, a.area)
      + Math.abs(priceOf(item) - priceOf(a)) / Math.max(1, priceOf(a))
      + Math.abs(item.floor - a.floor) / 100;
    return all.filter(item => item.id !== a.id).sort((left, right) => score(left) - score(right) || left.id - right.id).slice(0, limit);
  }

  const escape = value => api.escape(value == null ? '' : value);
  const money = value => api.money.format(value);
  const number = value => api.number.format(value);
  const allApartments = () => api.apartments();
  const getApartment = id => allApartments().find(a => a.id === Number(id));
  const compareApartments = () => [...compare].map(getApartment).filter(Boolean);
  const readable = value => value == null || value === '' ? 'Не указано' : String(value).split(',').map(s => s.trim()).join(', ');
  const measurement = (value, unit) => Number.isFinite(Number(value)) && value != null && value !== '' ? `${number(Number(value))} ${unit}` : 'Не указано';

  function notify(message, anchor = null) {
    let toast = $('#k6-toast');
    if (!toast) {
      toast = document.createElement('div'); toast.id = 'k6-toast'; toast.className = 'k6-toast';
    }
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-atomic', 'true');
    const activeDialog = $$('dialog[open]').at(-1), anchorDialog = anchor?.closest('dialog');
    const visibleAnchor = anchor?.isConnected && (!anchorDialog || anchorDialog.open) ? anchor : null;
    const actions = visibleAnchor?.closest('.k6-flat-actions, .k6-comparison-actions, .k6-catalogue-actions')
      || activeDialog?.querySelector('.k6-flat-actions, .k6-comparison-actions');
    toast.classList.toggle('k6-toast-inline', !!actions);
    if (actions) actions.after(toast);
    else (activeDialog || document.body).append(toast);
    toast.hidden = false;
    toast.textContent = message;
    clearTimeout(toastTimer);
    // Sharing feedback stays beside its button until the next action or view change.
    if (!anchor) toastTimer = setTimeout(() => { toast.hidden = true; }, 5000);
  }

  function idsFrom(value) {
    const known = new Set(allApartments().map(a => a.id));
    return [...new Set(String(value || '').split(',').map(Number).filter(id => Number.isSafeInteger(id) && known.has(id)))].slice(0, MAX_COMPARE);
  }

  function writeCompareState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify([...compare])); } catch (_) { /* Selection still works in memory. */ }
    const url = new URL(location.href);
    if (compare.size) url.searchParams.set('k6_compare', [...compare].join(','));
    else url.searchParams.delete('k6_compare');
    history.replaceState(history.state, '', url.href);
  }

  function toggleCompare(id) {
    id = Number(id);
    const a = getApartment(id);
    if (!a) return;
    if (compare.has(id)) { compare.delete(id); notify(`Квартира №${a.number} убрана из сравнения`); }
    else if (compare.size >= MAX_COMPARE) { notify('Можно сравнить до 4 квартир. Уберите одну квартиру из подборки.'); return; }
    else { compare.add(id); notify(`Квартира №${a.number} добавлена в сравнение — ${compare.size} из 4`); }
    writeCompareState();
    refreshComparisonControls();
    if ($('#k6-compare-dialog').open) renderComparison();
  }

  function refreshComparisonControls() {
    $$('[data-k6-compare]').forEach(button => {
      const id = Number(button.dataset.k6Compare), selected = compare.has(id), a = getApartment(id);
      button.setAttribute('aria-pressed', String(selected));
      button.classList.toggle('is-active', selected);
      button.title = selected ? 'Убрать из сравнения' : 'Можно выбрать до 4 квартир';
      button.innerHTML = `${icons.compare}<span>${selected ? 'В сравнении' : 'Сравнить'}</span>`;
      button.setAttribute('aria-label', `${selected ? 'Убрать' : 'Добавить'} квартиру №${a ? a.number : id} ${selected ? 'из сравнения' : 'в сравнение'}`);
    });
    $$('[data-k6-compare-count]').forEach(el => { el.textContent = compare.size; });
    const tray = $('#k6-compare-tray');
    tray.hidden = !compare.size;
    document.body.classList.toggle('k6-has-comparison', !!compare.size);
    $('#k6-tray-flats').textContent = compareApartments().map(a => `№${a.number}`).join(' · ');
    const toolbarButton = $('#k6-open-compare');
    if (toolbarButton) toolbarButton.disabled = !compare.size;
    const detailButton = $('#k6-detail-open-compare');
    if (detailButton) { detailButton.hidden = !compare.size; detailButton.textContent = `Открыть сравнение · ${compare.size}`; }
  }

  function enhanceCatalogue() {
    if (!initialized) return;
    const toolbar = $('#catalogue-toolbar');
    if (toolbar && !$('#k6-catalogue-actions')) {
      const actions = document.createElement('div');
      actions.className = 'k6-catalogue-actions'; actions.id = 'k6-catalogue-actions';
      actions.innerHTML = `<button type="button" class="k6-action" id="k6-open-compare" data-k6-action="compare-open">${icons.compare}<span>Сравнение <b data-k6-compare-count>0</b></span></button><button type="button" class="k6-action" data-k6-action="share-search">${icons.share}<span>Поделиться поиском</span></button><span class="k6-action-hint">Выберите до 4 квартир для сравнения</span>`;
      toolbar.append(actions);
    }
    $$('article.apartment-card[data-flat-id]').forEach(card => {
      if (card.querySelector('[data-k6-compare]')) return;
      const button = document.createElement('button');
      button.type = 'button'; button.className = 'k6-action k6-card-compare'; button.dataset.k6Compare = card.dataset.flatId;
      card.append(button);
    });
    const shareSearch = $('[data-k6-action="share-search"]');
    if (shareSearch) shareSearch.disabled = !api.filteredApartments().length;
    refreshComparisonControls();
  }

  function comparisonRows() {
    return [
      ['Цена', a => money(priceOf(a))],
      ['За м²', a => money(priceOf(a) / a.area)],
      ['Площадь', a => measurement(a.area, 'м²')],
      ['Комнаты', a => api.roomName(a)],
      ['Этаж', a => String(a.floor)],
      ['Подъезд', a => String(a.entrance)],
      ['Жилая площадь', a => measurement(a.livingArea, 'м²')],
      ['Кухня', a => measurement(a.kitchenArea, 'м²')],
      ['Потолки', a => measurement(a.ceilingHeight, 'м')],
      ['Отделка', a => readable(a.finish)],
      ['Вид из окон', a => readable(a.view)],
      ['Стороны света', a => readable(a.windowOrientation)]
    ];
  }

  function renderComparison() {
    const apartments = compareApartments(), content = $('#k6-comparison-content');
    $('#k6-comparison-note').textContent = apartments.length < 2
      ? 'Добавьте ещё квартиру, чтобы сопоставить планы и параметры. Можно выбрать до 4.'
      : `${apartments.length} квартиры корпуса 6. Цены показаны с опубликованными скидками.`;
    $$('[data-k6-action="share-compare"], [data-k6-action="print-compare"]').forEach(button => { button.disabled = !apartments.length; });
    if (!apartments.length) {
      content.innerHTML = '<div class="k6-comparison-empty"><p>В сравнении пока нет квартир.</p><button class="k6-action" type="button" data-k6-action="compare-close">Вернуться к выбору</button></div>';
      return;
    }
    content.innerHTML = `<div class="k6-table-scroll" tabindex="0" role="region" aria-label="Сравнение квартир. Таблицу можно прокручивать по горизонтали."><table class="k6-comparison-table"><caption class="k6-visually-hidden">Сравнение квартир корпуса 6</caption><thead><tr><th scope="col">Квартира</th>${apartments.map(a => `<th scope="col"><button type="button" class="k6-compare-flat" data-k6-action="open-flat" data-k6-id="${a.id}"><img src="${escape(a.thumbAsset || a.planAsset || a.planURL)}" alt="Планировка квартиры №${a.number}" width="200" height="170"><strong>№ ${a.number}</strong><span>${escape(api.roomName(a))}</span></button><div class="k6-column-actions"><button type="button" class="k6-text-button" data-k6-favorite="${a.id}" aria-pressed="${api.favorites.has(a.id)}">${api.favorites.has(a.id) ? 'В избранном' : 'В избранное'}</button><button type="button" class="k6-remove" data-k6-action="compare-remove" data-k6-id="${a.id}" aria-label="Убрать квартиру №${a.number} из сравнения">Убрать</button></div></th>`).join('')}</tr></thead><tbody>${comparisonRows().map(([label, getter]) => `<tr><th scope="row">${escape(label)}</th>${apartments.map(a => `<td>${escape(getter(a))}</td>`).join('')}</tr>`).join('')}<tr><th scope="row">Официальная карточка</th>${apartments.map(a => `<td><a href="${escape(a.sourceURL)}" target="_blank" rel="noopener noreferrer">Открыть на сайте DOGMA</a></td>`).join('')}</tr></tbody></table></div>`;
  }

  function openComparison(updateUrl = true) {
    api.closeFlat();
    renderComparison();
    const dialog = $('#k6-compare-dialog');
    if (!dialog.open) dialog.showModal();
    document.body.classList.add('k6-modal-open');
    if (updateUrl) {
      const url = new URL(location.href); url.hash = 'comparison';
      if (compare.size) url.searchParams.set('k6_compare', [...compare].join(','));
      history.pushState(history.state, '', url.href);
    }
  }

  function closeComparison() {
    const dialog = $('#k6-compare-dialog');
    if (dialog.open) dialog.close();
    document.body.classList.remove('k6-modal-open');
    if (location.hash === '#comparison') {
      const url = new URL(location.href); url.hash = 'apartments'; history.replaceState(history.state, '', url.href);
    }
  }

  function mortgageValues(a) {
    const shared = api.getPaymentScenario?.();
    const sharedKey = shared?.active && shared.valid ? JSON.stringify([shared.downPayment, shared.annualRate, shared.years]) : null;
    const previous = mortgageState.get(a.id);
    if (sharedKey && (!previous || previous.sharedKey !== sharedKey)) {
      mortgageState.set(a.id, { downPayment: String(Math.min(priceOf(a), shared.downPayment)), annualRate: String(shared.annualRate), years: String(shared.years), touched: false, sharedKey });
    } else if (!previous) mortgageState.set(a.id, { downPayment: String(Math.round(priceOf(a) * 0.3)), annualRate: '18', years: '20', touched: false, sharedKey: null });
    return mortgageState.get(a.id);
  }

  function mortgageResult(a) {
    const values = mortgageValues(a), numeric = {};
    for (const key of ['downPayment', 'annualRate', 'years']) numeric[key] = String(values[key]).trim() === '' ? NaN : Number(String(values[key]).replace(',', '.'));
    return calculateMortgage({ price: priceOf(a), ...numeric });
  }

  function mortgageMarkup(a) {
    const values = mortgageValues(a);
    const fields = [
      ['downPayment', 'Первоначальный взнос, ₽', '0', String(priceOf(a)), '1'],
      ['annualRate', 'Годовая ставка, %', '0', '100', '0.1'],
      ['years', 'Срок, лет', '1', '40', '1']
    ];
    return `<details class="k6-mortgage"><summary>Рассчитать платёж<span aria-hidden="true">＋</span></summary><div class="k6-mortgage-inner"><p class="k6-small">${api.getPaymentScenario?.().active && api.getPaymentScenario().valid ? `Условия из подбора для квартиры №${a.number}. Можно уточнить расчёт для этой квартиры.` : `Ваш сценарий для квартиры №${a.number}. Измените ставку, взнос и срок.`}</p><div class="k6-mortgage-fields">${fields.map(([key, label, min, max, step]) => `<label class="k6-field" for="k6-m-${key}"><span>${label}</span><input id="k6-m-${key}" data-k6-mortgage="${key}" type="number" inputmode="decimal" min="${min}" max="${max}" step="${step}" value="${escape(values[key])}" aria-describedby="k6-m-${key}-error"><small id="k6-m-${key}-error" class="k6-field-error" hidden></small></label>`).join('')}</div><div class="k6-down-presets" role="group" aria-label="Варианты первоначального взноса"><span>Взнос</span>${[20, 30, 50].map(percent => `<button type="button" data-k6-action="mortgage-percent" data-k6-percent="${percent}">${percent}%</button>`).join('')}</div><div id="k6-mortgage-result" aria-live="polite" aria-atomic="true"></div><p class="k6-small k6-mortgage-note">Расчёт с постоянной ставкой и равными ежемесячными платежами. Страхование и комиссии не учтены. Сценарий не является предложением банка.</p></div></details>`;
  }

  function updateMortgage(a) {
    const result = mortgageResult(a);
    for (const key of ['downPayment', 'annualRate', 'years']) {
      const input = $(`#k6-m-${key}`), error = $(`#k6-m-${key}-error`);
      if (!input || !error) continue;
      input.setAttribute('aria-invalid', String(!!result.errors[key]));
      error.hidden = !result.errors[key]; error.textContent = result.errors[key] || '';
    }
    const output = $('#k6-mortgage-result');
    if (!output) return;
    if (!result.valid) { output.innerHTML = '<p class="k6-calculation-error">Проверьте выделенные значения — после исправления появится расчёт.</p>'; return; }
    output.innerHTML = `<p class="k6-payment"><span>Ежемесячный платёж</span><strong>${money(result.monthly)}<small> / мес.</small></strong></p><dl class="k6-calculation-facts"><div><dt>Сумма кредита</dt><dd>${money(result.principal)}</dd></div><div><dt>Взнос от цены</dt><dd>${number(result.downPayment / result.price * 100)}%</dd></div><div><dt>Проценты за весь срок</dt><dd>${money(result.totalInterest)}</dd></div><div><dt>Выплаты банку за ${result.years} лет</dt><dd>${money(result.totalPayments)}</dd></div></dl>${result.principal === 0 ? '<p class="k6-small">При взносе 100% кредит не требуется.</p>' : ''}`;
  }

  function enhanceFlat(a) {
    if (!initialized || !a) return;
    const details = $('aside.flat-details');
    if (!details) return;
    let extras = $('#k6-flat-extras');
    if (!extras) { extras = document.createElement('div'); extras.id = 'k6-flat-extras'; details.append(extras); }
    const similar = similarApartments(a, allApartments());
    extras.innerHTML = `<div class="k6-flat-actions"><button type="button" class="k6-action" data-k6-compare="${a.id}"></button><button type="button" class="k6-action" data-k6-action="share-flat" data-k6-id="${a.id}">${icons.share}<span>Поделиться</span></button><button type="button" class="k6-action" data-k6-action="print-flat" data-k6-id="${a.id}">${icons.print}<span>Печать / PDF</span></button></div><button type="button" class="k6-text-button" id="k6-detail-open-compare" data-k6-action="compare-open" hidden>Открыть сравнение</button>${mortgageMarkup(a)}<section class="k6-similar" aria-labelledby="k6-similar-title"><h3 id="k6-similar-title">Похожие квартиры</h3><p class="k6-small">По комнатности, площади и цене в корпусе 6</p><div>${similar.map(item => `<button class="k6-similar-card" type="button" data-k6-action="open-flat" data-k6-id="${item.id}"><img src="${escape(item.thumbAsset || item.planAsset || item.planURL)}" alt="" loading="lazy" width="84" height="84"><span><strong>${number(item.area)} м² · №${item.number}</strong><small>${escape(api.roomName(item))} · ${item.floor} этаж</small><b>${money(priceOf(item))}</b></span></button>`).join('')}</div></section>`;
    updateMortgage(a);
    refreshComparisonControls();
  }

  function linkForFlat(a) {
    api.updateURL?.();
    const url = new URL(location.href);
    url.searchParams.delete('k6_compare');
    url.hash = `flat${a.id}`;
    return url.href;
  }

  function linkForComparison() {
    api.updateURL?.();
    const url = new URL(location.href);
    url.searchParams.set('k6_compare', [...compare].join(',')); url.hash = 'comparison';
    return url.href;
  }

  function linkForSearch() {
    api.updateURL?.();
    const url = new URL(location.href);
    url.searchParams.delete('k6_compare'); url.hash = 'apartments';
    if (api.state.onlyFavorites) {
      url.searchParams.delete('favorites');
      url.searchParams.set('ids', api.filteredApartments().map(a => a.id).join(','));
    }
    return url.href;
  }

  async function shareLink(data, trigger) {
    if (typeof navigator.share === 'function') {
      try { await navigator.share(data); notify('Ссылкой поделились', trigger); return; }
      catch (error) { if (error && error.name === 'AbortError') return; }
    }
    try {
      if (!navigator.clipboard || !navigator.clipboard.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(data.url); notify('Ссылка скопирована', trigger); return;
    } catch (_) { /* Manual copying works without clipboard permissions. */ }
    const dialog = $('#k6-copy-dialog');
    $('#k6-copy-title').textContent = data.title || 'Поделиться ссылкой';
    $('#k6-copy-link').value = data.url;
    if (!dialog.open) dialog.showModal();
    $('#k6-copy-link').focus(); $('#k6-copy-link').select();
  }

  function printFacts(a) {
    return comparisonRows().map(([label, getter]) => `<div><dt>${escape(label)}</dt><dd>${escape(getter(a))}</dd></div>`).join('');
  }

  function mortgagePrint(a) {
    if (!mortgageValues(a).touched) return '';
    const r = mortgageResult(a);
    if (!r.valid) return '';
    return `<section class="k6-print-mortgage"><h3>Сценарный расчёт платежа</h3><p>Ставка ${number(r.annualRate)}% · Взнос ${money(r.downPayment)} · ${r.years} лет</p><p><strong>${money(r.monthly)} / мес.</strong> · Кредит ${money(r.principal)} · Проценты за весь срок ${money(r.totalInterest)}</p><small>Постоянная ставка, равные платежи. Без страховки и комиссий. Не предложение банка.</small></section>`;
  }

  async function printSelection(apartments, comparison) {
    if (printBusy || !apartments.length) return;
    printBusy = true;
    const root = $('#k6-print-root');
    root.className = comparison ? 'k6-print-root k6-print-comparison' : 'k6-print-root k6-print-apartment';
    const footer = '<p class="k6-print-note">Данные опубликованного каталога корпуса 6. Цены и наличие уточняйте у DOGMA. Схемы квартир предоставлены застройщиком.</p>';
    const header = `<header><p>ПУБЛИЦИСТ · КОРПУС 6</p><h1>${comparison ? 'Сравнение квартир' : `Квартира №${apartments[0].number}`}</h1></header>`;
    if (comparison) {
      root.innerHTML = `${header}<table><thead><tr><th scope="col">Квартира</th>${apartments.map(a => `<th scope="col"><img src="${escape(a.planAsset || a.planURL)}" alt="Планировка №${a.number}"><strong>№${a.number}</strong></th>`).join('')}</tr></thead><tbody>${comparisonRows().map(([label, getter]) => `<tr><th scope="row">${escape(label)}</th>${apartments.map(a => `<td>${escape(getter(a))}</td>`).join('')}</tr>`).join('')}</tbody></table><div class="k6-print-sources">${apartments.map(a => `<p>№${a.number}: <a href="${escape(a.sourceURL)}">${escape(a.sourceURL)}</a></p>`).join('')}</div>${footer}`;
    } else {
      const a = apartments[0];
      root.innerHTML = `${header}<div class="k6-print-overview"><img src="${escape(a.planAsset || a.planURL)}" alt="Планировка №${a.number}"><dl>${printFacts(a)}</dl></div>${mortgagePrint(a)}<p class="k6-print-source">Официальная карточка: <a href="${escape(a.sourceURL)}">${escape(a.sourceURL)}</a></p>${footer}`;
    }
    try {
      await Promise.all($$('img', root).map(img => img.decode ? img.decode().catch(() => {}) : Promise.resolve()));
      document.body.dataset.k6Printing = 'true';
      window.print();
    } catch (_) { notify('Окно печати недоступно в этом браузере. Попробуйте открыть страницу в обычной вкладке.'); }
    finally { delete document.body.dataset.k6Printing; printBusy = false; }
  }

  function createContainers() {
    const host = document.createElement('div');
    host.id = 'k6-feature-dialogs';
    host.innerHTML = `<dialog id="k6-compare-dialog" class="k6-dialog" aria-labelledby="k6-comparison-title"><div class="k6-dialog-inner"><header class="k6-dialog-header"><div><p class="k6-kicker">Корпус 6</p><h2 id="k6-comparison-title">Сравнение квартир</h2></div><button type="button" class="close-button" data-k6-action="compare-close" aria-label="Закрыть сравнение">×</button></header><p id="k6-comparison-note" class="k6-small"></p><div class="k6-comparison-actions"><button type="button" class="k6-action" data-k6-action="share-compare">${icons.share}<span>Поделиться подборкой</span></button><button type="button" class="k6-action" data-k6-action="print-compare">${icons.print}<span>Печать / PDF</span></button><button type="button" class="k6-text-button" data-k6-action="compare-close">Продолжить выбор</button></div><div id="k6-comparison-content"></div><p class="k6-small k6-pdf-help">Чтобы получить PDF, выберите «Сохранить как PDF» в окне печати.</p></div></dialog><dialog id="k6-copy-dialog" class="k6-dialog k6-copy-dialog" aria-labelledby="k6-copy-title"><div class="k6-dialog-inner"><header class="k6-dialog-header"><h2 id="k6-copy-title">Поделиться ссылкой</h2><button type="button" class="close-button" data-k6-action="copy-close" aria-label="Закрыть">×</button></header><label for="k6-copy-link" class="k6-small">Ссылка для открытия этой подборки</label><input id="k6-copy-link" type="text" readonly><p class="k6-small">Скопируйте выделенную ссылку: Ctrl+C или «Копировать» в меню выделения.</p><button type="button" class="k6-action" data-k6-action="copy-select">Выделить ссылку</button></div></dialog>`;
    document.body.append(host);
    const tray = document.createElement('aside');
    tray.id = 'k6-compare-tray'; tray.className = 'k6-compare-tray'; tray.hidden = true; tray.setAttribute('aria-label', 'Выбранные квартиры для сравнения');
    tray.innerHTML = '<div><strong>В сравнении <b data-k6-compare-count>0</b> из 4</strong><span id="k6-tray-flats"></span></div><button type="button" class="k6-tray-open" data-k6-action="compare-open">Сравнить</button><button type="button" class="k6-tray-clear" data-k6-action="compare-clear" aria-label="Очистить сравнение">×</button>';
    document.body.append(tray);
    const toast = document.createElement('div'); toast.id = 'k6-toast'; toast.className = 'k6-toast'; toast.hidden = true; document.body.append(toast);
    const print = document.createElement('section'); print.id = 'k6-print-root'; print.className = 'k6-print-root'; print.setAttribute('aria-label', 'Версия для печати'); document.body.append(print);
    $('#k6-compare-dialog').addEventListener('cancel', event => { event.preventDefault(); closeComparison(); });
    $('#k6-compare-dialog').addEventListener('click', event => { if (event.target === event.currentTarget) closeComparison(); });
    $('#k6-compare-dialog').addEventListener('close', () => document.body.classList.remove('k6-modal-open'));
    $('#k6-copy-dialog').addEventListener('click', event => { if (event.target === event.currentTarget) event.currentTarget.close(); });
  }

  function onClick(event) {
    const compareButton = event.target.closest('[data-k6-compare]');
    if (compareButton) { event.preventDefault(); toggleCompare(compareButton.dataset.k6Compare); return; }
    const favoriteButton = event.target.closest('[data-k6-favorite]');
    if (favoriteButton) { api.toggleFavorite(Number(favoriteButton.dataset.k6Favorite)); renderComparison(); return; }
    if (event.target.closest('[data-favorite]')) queueMicrotask(() => { if ($('#k6-compare-dialog').open) renderComparison(); });
    const button = event.target.closest('[data-k6-action]');
    if (!button || button.disabled) return;
    const action = button.dataset.k6Action, a = getApartment(button.dataset.k6Id);
    switch (action) {
      case 'compare-open': openComparison(); break;
      case 'compare-close': closeComparison(); break;
      case 'compare-remove': toggleCompare(button.dataset.k6Id); break;
      case 'compare-clear': compare.clear(); writeCompareState(); refreshComparisonControls(); notify('Сравнение очищено'); if ($('#k6-compare-dialog').open) renderComparison(); break;
      case 'open-flat': if (a) { closeComparison(); api.openFlat(a.id); const dialog = $('#flat-dialog'); if (dialog) dialog.scrollTop = 0; } break;
      case 'share-flat': if (a) shareLink({ title: `Публицист · квартира №${a.number}`, text: `${api.roomName(a)}, ${number(a.area)} м², корпус 6`, url: linkForFlat(a) }, button); break;
      case 'share-compare': if (compare.size) shareLink({ title: 'Публицист · сравнение квартир', text: `Корпус 6: ${compareApartments().map(item => `№${item.number}`).join(', ')}`, url: linkForComparison() }, button); break;
      case 'share-search': if (api.filteredApartments().length) shareLink({ title: 'Публицист · подбор квартир', text: 'Подборка квартир корпуса 6', url: linkForSearch() }, button); break;
      case 'print-flat': if (a) printSelection([a], false); break;
      case 'print-compare': printSelection(compareApartments(), true); break;
      case 'copy-close': $('#k6-copy-dialog').close(); break;
      case 'copy-select': $('#k6-copy-link').focus(); $('#k6-copy-link').select(); break;
      case 'mortgage-percent': {
        const selected = api.state.selected;
        if (!selected) break;
        const values = mortgageValues(selected);
        values.downPayment = String(Math.round(priceOf(selected) * Number(button.dataset.k6Percent) / 100)); values.touched = true;
        $('#k6-m-downPayment').value = values.downPayment; updateMortgage(selected); break;
      }
    }
  }

  function routeFeatures() {
    if (!initialized) return;
    const value = new URL(location.href).searchParams.get('k6_compare');
    if (value !== null) { compare = new Set(idsFrom(value)); refreshComparisonControls(); }
    if (location.hash === '#comparison') openComparison(false);
    else if ($('#k6-compare-dialog').open) { $('#k6-compare-dialog').close(); document.body.classList.remove('k6-modal-open'); }
  }

  function initialize() {
    api = window.PublicistK6;
    if (initialized || !api || !api.apartments().length) return;
    initialized = true;
    createContainers();
    const fromURL = new URL(location.href).searchParams.get('k6_compare');
    let fromStorage = [];
    try { const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); if (Array.isArray(raw)) fromStorage = raw; } catch (_) {}
    compare = new Set(idsFrom(fromURL === null ? fromStorage.join(',') : fromURL));
    document.addEventListener('click', onClick);
    document.addEventListener('input', event => {
      const key = event.target.dataset.k6Mortgage;
      if (!key || !api.state.selected || !['downPayment', 'annualRate', 'years'].includes(key)) return;
      const values = mortgageValues(api.state.selected); values[key] = event.target.value; values.touched = true; updateMortgage(api.state.selected);
    });
    window.addEventListener('popstate', routeFeatures);
    window.addEventListener('hashchange', routeFeatures);
    enhanceCatalogue();
    if (api.state.selected) enhanceFlat(api.state.selected);
    if (location.hash === '#comparison') openComparison(false);
  }

  window.PublicistK6Features = Object.freeze({ calculateMortgage, similarApartments, getCompareIds: () => [...compare] });
  window.addEventListener('k6:ready', initialize);
  window.addEventListener('k6:render', () => { if (!initialized) initialize(); else enhanceCatalogue(); });
  window.addEventListener('k6:flat', event => { if (initialized) enhanceFlat(event.detail); });
  if (window.PublicistK6 && window.PublicistK6.apartments().length) initialize();
})();
