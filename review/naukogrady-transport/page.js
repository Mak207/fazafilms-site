(function () {
  "use strict";

  const items = [
    // Транспортная инфраструктура — позиция 3.1
    { id: "transport-module", zone: "transport", title: "Модуль «Транспортная инфраструктура»", text: "Скруглённое пятно по схеме 19.12.2024 с двумя экранными лентами по длинным сторонам и навесным экраном. Собирает вокруг себя маршруты, узлы и терминалы страны.", size: "≈ 6,4 × 4,25 м (пятно плана)", placement: "у разделительной стены, южная сторона", status: "рабочая сцена" },
    { id: "transport-road", zone: "transport", title: "Дорожное полотно и развязки", text: "Полотно проходит сквозь модуль и уходит в глубину зала; эстакада и мост показывают связки между регионами.", size: "схематический макет в пределах подиума", placement: "пол зала", status: "рабочая сцена" },
    { id: "transport-rail", zone: "transport", title: "Железнодорожные магистрали", text: "Рельсовые нити на полу и схема на экранной ленте: узловые станции, грузовые и пассажирские коридоры.", size: "2 нити · компоновка предварительная", placement: "пол зала", status: "рабочая сцена" },
    { id: "transport-sea", zone: "transport", title: "Морские и речные пути", text: "Порт, контейнеры и причал на экранной ленте; связка с логистическими узлами и мостами.", size: "сюжет ленты", placement: "нижняя лента", status: "рабочая сцена" },
    { id: "transport-air", zone: "transport", title: "Воздушные перевозки", text: "Аэропорт и воздушные суда как отдельный сюжет цикла: маршруты, хабы и терминалы.", size: "сюжет ленты", placement: "верхняя лента", status: "рабочая сцена" },
    { id: "transport-city", zone: "transport", title: "Городской транспорт", text: "Автобусы, трамваи и электробусы: короткий блок о городской мобильности и остановочной инфраструктуре.", size: "сюжет ленты", placement: "нижняя лента", status: "рабочая сцена" },
    { id: "transport-hub", zone: "transport", title: "Терминалы и логистические узлы", text: "Складские и перегрузочные узлы: где встречаются дорога, железная дорога и вода.", size: "сюжет ленты", placement: "нижняя лента", status: "рабочая сцена" },
    { id: "transport-hsm", zone: "transport", title: "Скоростные магистрали", text: "Высокоскоростные поезда и контурные схемы движения: скорость как отдельная тема цикла.", size: "сюжет ленты", placement: "верхняя лента", status: "рабочая сцена" },

    // Наукограды — позиция 3.3
    { id: "naukograd-platform", zone: "naukograds", title: "Площадка «Наукограды»", text: "Низкий подиум 4,2 × 3,6 м с макетами городского кампуса: жилые и лабораторные корпуса, «атом», тарелка связи и ветрогенератор.", size: "4,2 × 3,6 × 0,4 м (концепт); зона ≈ 6,4 × 7,6 м", placement: "юго-запад зала", status: "рабочая сцена" },
    { id: "naukograd-atom", zone: "naukograds", title: "Скульптура «Атом»", text: "Ядро и три орбиты: визуальный знак науки и ядерных технологий, вокруг которого собирается кампус.", size: "2,0 × 2,0 × 2,4 м", placement: "центр площадки", status: "рабочая сцена" },
    { id: "naukograd-dish", zone: "naukograds", title: "Тарелка связи", text: "Спутниковая антенна как знак связи и данных: наукоград смотрит в небо и на орбиту.", size: "1,4 × 1,4 × 1,9 м", placement: "юго-запад площадки", status: "рабочая сцена" },
    { id: "naukograd-wind", zone: "naukograds", title: "Ветрогенератор", text: "Модель ветроустановки: энергия как часть инфраструктуры города будущего.", size: "1,2 × 1,2 × 2,6 м", placement: "север площадки", status: "рабочая сцена" },
    { id: "naukograd-campus", zone: "naukograds", title: "Кампус и лаборатории", text: "Макеты корпусов: учебные, исследовательские и производственные здания с подсветкой окон.", size: "макет 1:100", placement: "площадка", status: "рабочая сцена" },
    { id: "naukograd-screen", zone: "naukograds", title: "Экран «Города будущего»", text: "Экран 1,8 × 1,0 м на стойках: история наукоградов и их роль в экономике страны.", size: "1,8 × 1,0 м", placement: "у площадки", status: "рабочая сцена" },
    { id: "naukograd-guide", zone: "naukograds", title: "Аудиогид", text: "Точка аудиогида у площадки: короткий рассказ о каждом макете и городе.", size: "стойка 0,4 × 0,4 × 1,1 м", placement: "вход на площадку", status: "рабочая сцена" },


    // Золотое кольцо России — позиция 2.2 и окружение зоны 2
    { id: "ring-panorama", zone: "ring", title: "2.2 Золотое кольцо России", text: "Диагональная панорама вдоль северной стены зала: города кольца, световые маркеры и общий маршрут путешествия.", size: "панорама ≈ 9,3 м по плану", placement: "северная диагональ", status: "рабочая сцена" },
    { id: "ring-bells", zone: "ring", title: "2.1 Звонница", text: "Колоколообразные объёмы вдоль панорамы: разные размеры и тембры складываются в общий перезвон.", size: "3 объёма · h 0,7 м", placement: "центр панорамы", status: "рабочая сцена" },
    { id: "ring-lavra", zone: "ring", title: "2.3 Троице-Сергиева лавра", text: "Круглый макет у западного конца панорамы: узнаваемый силуэт лавры как точка обзора.", size: "Ø 3,0 м", placement: "запад панорамы", status: "рабочая сцена" },
    { id: "ring-lace", zone: "ring", title: "2.4 Кружево истории", text: "Низкая полка у панорамы с образцами кружева и историей промысла.", size: "полка 2,4 × 0,5 м", placement: "юг панорамы", status: "рабочая сцена" },

    // Окружение зала
    { id: "context-education", zone: "context", title: "3.2 Образование и профессии будущего", text: "Экранная панель с профессиями будущего и образовательными программами региона.", size: "2,2 × 1,6 м", placement: "восточная стена", status: "рабочая сцена" },
    { id: "context-it", zone: "context", title: "3.5 IT-кластер", text: "Объект «Нитя»: бело-зелёная инсталляция, символизирующая цифровую среду и связи данных.", size: "остров ≈ Ø 3,1 м (идентификация предварительная)", placement: "нижний зал", status: "рабочая сцена" },
    { id: "context-medicine", zone: "context", title: "3.6 Медицина", text: "Модуль «Моя поликлиника»: белый объём с подсветкой и медицинской символикой.", size: "≈ 9,4 × 4,2 м (пятно зоны)", placement: "южная часть зала", status: "рабочая сцена" },
    { id: "context-ring", zone: "context", title: "2.2 Золотое кольцо России", text: "Диагональная панорамная панель с городами Золотого кольца и световыми маркерами.", size: "≈ 9,3 м (план)", placement: "северная часть", status: "рабочая сцена" },
    { id: "context-lavra", zone: "context", title: "2.3 Троице-Сергиева лавра", text: "Круглый объект-макет и точка обзора: узнаваемый силуэт лавры в общей панораме.", size: "Ø 3,0 м", placement: "северо-запад", status: "рабочая сцена" },
    { id: "context-torum", zone: "context", title: "1.2 Макет беспилотного комбайна TORUM 785", text: "Макет сельскохозяйственной техники с автономным управлением: связка «наука — производство».", size: "макет 1:20", placement: "северо-восток", status: "рабочая сцена" }
  ];

  const zoneLabels = {
    transport: "Транспорт",
    naukograds: "Наукограды",
    ring: "Золотое кольцо",
    context: "Окружение"
  };

  const zoneColors = {
    transport: "#89a8ff",
    naukograds: "#52d5d7",
    ring: "#cdb788",
    context: "#cdb788"
  };

  const zoneProgram = {
    context:{subtitle:"Смежные экспонаты зала",kpis:[["зона","Окружение"],["статус","рабочая сцена"]],beats:[]},
    ring: {
      subtitle: "Города, звон и кружево",
      kpis: [["позиция", "2.2"], ["панорама", "≈ 9,3 м (план)"], ["макет", "Ø 3,0 м"], ["сюжетов", "3"]],
      beats: [
        ["00:00", "города", "Золотое кольцо России: города и маршрут"],
        ["00:14", "звон", "Звонница: три голоса и общий перезвон"],
        ["00:26", "кружево", "Кружево истории: образцы и промысел"]
      ]
    },
    transport: {
      subtitle: "Магистрали, мосты и терминалы",
      kpis: [["позиция", "3.1"], ["ленты", "2 × 0,55 м"], ["навесной экран", "3,2 × 1,8 м"], ["сюжетов", "3"]],
      beats: [
        ["00:00", "магистрали", "Дороги и железные дороги: линии, узлы и скорости"],
        ["00:12", "мосты", "Мосты и развязки: связки между регионами"],
        ["00:24", "терминалы", "Порты, аэропорты и логистические узлы"]
      ]
    },
    naukograds: {
      subtitle: "Кампус, лаборатории и города",
      kpis: [["позиция", "3.3"], ["пятно зоны", "≈ 6,4 × 7,6 м"], ["экран", "1,8 × 1,0 м"], ["сюжетов", "3"]],
      beats: [
        ["00:00", "кампус", "Жилые и учебные корпуса, лаборатории"],
        ["00:10", "наука", "Атом, тарелка связи и энергия"],
        ["00:22", "города", "Наукограды как города будущего"]
      ]
    }
  };

  const grid = document.getElementById("exhibitGrid");
  const search = document.getElementById("search");
  const resultCount = document.getElementById("resultCount");
  const emptyState = document.getElementById("emptyState");
  const filters = Array.from(document.querySelectorAll(".filter"));
  let activeZone = "all";

  const numbers = { all: 0, transport: 0, naukograds: 0, ring: 0, context: 0 };
  items.forEach(function (item) { numbers[item.zone] += 1; });
  numbers.all = items.length;
  ["all", "transport", "naukograds", "ring", "context"].forEach(function (key) {
    const el = document.getElementById("count" + key.charAt(0).toUpperCase() + key.slice(1));
    if (el) el.textContent = String(numbers[key]);
  });

  function escapeHTML(value) {
    return String(value).replace(/[&<>"]/g, function (symbol) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" }[symbol];
    });
  }

  grid.innerHTML = items.map(function (item, index) {
    return '<article class="exhibit-card" data-zone="' + item.zone + '" data-id="' + item.id + '" style="--zone:' + zoneColors[item.zone] + '">' +
      '<div class="exhibit-top"><span>' + zoneLabels[item.zone] + '</span><span class="exhibit-number">' + String(index + 1).padStart(2, "0") + '</span></div>' +
      '<h3>' + escapeHTML(item.title) + '</h3><p>' + escapeHTML(item.text) + '</p></article>';
  }).join("");

  const physicalRegister = document.getElementById("physicalRegister");
  if (physicalRegister) {
    physicalRegister.innerHTML = items.filter(function (item) { return item.zone !== "context"; }).map(function (item) {
      return '<article style="--zone:' + zoneColors[item.zone] + '"><span>' + zoneLabels[item.zone] + '</span>' +
        '<strong>' + escapeHTML(item.title) + '</strong><small>' + escapeHTML(item.size || "Габарит уточняется") + '</small></article>';
    }).join("");
  }

  const scenarioGrid = document.getElementById("scenarioGrid");
  if (scenarioGrid) {
    scenarioGrid.innerHTML = Object.keys(zoneProgram).filter(z=>z!=="context").map(function (zone) {
      const program = zoneProgram[zone];
      return '<article style="--zone:' + zoneColors[zone] + '"><div class="scenario-head"><span>' + zoneLabels[zone] + '</span><strong>' + escapeHTML(program.subtitle) + '</strong></div>' +
        '<ol>' + program.beats.map(function (beat) {
          return '<li class="' + beat[1].replace(/\s+/g, "-") + '"><time>' + beat[0] + '</time><span>' + escapeHTML(beat[1]) + ' · ' + escapeHTML(beat[2]) + '</span></li>';
        }).join("") + '</ol></article>';
    }).join("");
  }

  const programKpis = document.getElementById("programKpis");
  const programSubtitle = document.getElementById("programSubtitle");
  const programState = document.getElementById("programState");
  const screenPeriod = document.getElementById("screenPeriod");
  const screenIndex = document.getElementById("screenIndex");
  const screenTitle = document.getElementById("screenTitle");
  const screenBody = document.getElementById("screenBody");
  const screenSelect = document.getElementById("screenSelect");
  const modelTitle = document.getElementById("modelTitle");
  const modelSize = document.getElementById("modelSize");
  const modelPlacement = document.getElementById("modelPlacement");
  const modelStatus = document.getElementById("modelStatus");

  let shared=null;
  try {shared=JSON.parse(decodeURIComponent(location.hash.slice(1)));}catch(_){}
  let zone=zoneProgram[shared?.zone]?shared.zone:"transport";
  let selectedIndex=Number.isInteger(shared?.index)&&shared.index>=0?shared.index:0;
  if(shared?.exhibitId){const item=items.find(i=>i.id===shared.exhibitId);if(item){zone=item.zone;selectedIndex=items.filter(i=>i.zone===zone).indexOf(item);}}
  let currentCamera=shared?.camera||"overview";
  window.addEventListener("camera:change",e=>{currentCamera=e.detail.camera;});

  function zoneItems(currentZone) {
    return items.filter(function (item) { return item.zone === currentZone; });
  }

  function renderKpis(currentZone) {
    if (!programKpis) return;
    programKpis.innerHTML = zoneProgram[currentZone].kpis.map(function (pair) {
      return '<div><span>' + escapeHTML(pair[0]) + '</span><strong>' + escapeHTML(pair[1]) + '</strong></div>';
    }).join("");
  }

  function renderSelect(currentZone) {
    if (!screenSelect) return;
    screenSelect.innerHTML = zoneItems(currentZone).map(function (item, index) {
      return '<option value="' + index + '">' + escapeHTML(item.title) + '</option>';
    }).join("");
  }

  function renderCard(currentZone, index) {
    const list = zoneItems(currentZone);
    if (!list.length) return;
    selectedIndex=Math.max(0,Math.min(Number.isFinite(index)?Math.floor(index):0,list.length-1));
    const item=list[selectedIndex];
    if (screenTitle) screenTitle.textContent = item.title;
    if (screenBody) screenBody.textContent = item.text;
    if(screenPeriod)screenPeriod.textContent={transport:"позиция 3.1",naukograds:"позиция 3.3",ring:"зона 2",context:"окружение"}[item.zone];
    if (screenIndex) screenIndex.textContent = String(selectedIndex + 1).padStart(2, "0") + " / " + String(list.length).padStart(2, "0");
    if (modelTitle) modelTitle.textContent = item.title;
    if (modelSize) modelSize.textContent = item.size || "Габарит уточняется";
    if (modelPlacement) modelPlacement.textContent = item.placement || "уточняется";
    if (modelStatus) modelStatus.textContent = item.status || "рабочая сцена";
    if (screenSelect) screenSelect.value = String(selectedIndex);
    if(window.PAGE_STATE){window.PAGE_STATE={zone,index:selectedIndex};paintReview();}
  }

  function renderProgram(currentZone) {
    if (programSubtitle) programSubtitle.textContent = zoneProgram[currentZone].subtitle;
    if (programState) programState.textContent = "в эфире";
    renderKpis(currentZone);
  }

  function setZone(nextZone, index=0, move=true) {
    if(!zoneProgram[nextZone])return;
    zone = nextZone;
    document.querySelectorAll(".viewer-zone-tabs [data-zone]").forEach(function (button) {
      const active = button.dataset.zone === zone;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", String(active));
    });
    renderProgram(zone);
    renderSelect(zone);
    renderCard(zone,index);
    if(move)document.dispatchEvent(new CustomEvent("zone:change",{detail:{zone}}));
  }

  document.querySelectorAll(".viewer-zone-tabs [data-zone]").forEach(function (button) {
    button.addEventListener("click", function () { setZone(button.dataset.zone); });
  });

  if (screenSelect) {
    screenSelect.addEventListener("change", function () {
      renderCard(zone, Number(screenSelect.value));
      document.dispatchEvent(new CustomEvent("exhibit:focus", { detail: { id: zoneItems(zone)[selectedIndex].id } }));
    });
  }

  document.addEventListener("exhibit:select", function (event) {
    const id = event.detail && event.detail.id;
    if (!id) return;
    const item = items.find(function (entry) { return entry.id === id; });
    if (!item) return;
    setZone(item.zone,zoneItems(item.zone).indexOf(item),false);
    document.dispatchEvent(new CustomEvent("exhibit:focus",{detail:{id:item.id}}));
  });

  // Camera buttons are handled by scene.js; here we only update active state.
  document.querySelectorAll("[data-camera]").forEach(function (button) {
    button.addEventListener("click", function () {
      document.querySelectorAll("[data-camera]").forEach(function (other) {
        other.classList.toggle("is-active", other === button);
      });
    });
  });

  const cards = Array.from(grid.querySelectorAll(".exhibit-card"));

  function positionWord(number) {
    const lastTwo = number % 100;
    const last = number % 10;
    if (lastTwo >= 11 && lastTwo <= 14) return "позиций";
    if (last === 1) return "позиция";
    if (last >= 2 && last <= 4) return "позиции";
    return "позиций";
  }

  function applyFilter() {
    const query = search.value.trim().toLocaleLowerCase("ru");
    let visible = 0;
    cards.forEach(function (card, index) {
      const item = items[index];
      const zoneMatch = activeZone === "all" || item.zone === activeZone;
      const textMatch = !query || (item.title + " " + item.text).toLocaleLowerCase("ru").includes(query);
      const show = zoneMatch && textMatch;
      card.hidden = !show;
      if (show) visible += 1;
    });
    if (resultCount) resultCount.textContent = "Показано " + visible + " " + positionWord(visible);
    if (emptyState) emptyState.hidden = visible !== 0;
  }

  filters.forEach(function (button) {
    button.addEventListener("click", function () {
      activeZone = button.dataset.zone;
      filters.forEach(function (item) {
        const active = item === button;
        item.classList.toggle("is-active", active);
        item.setAttribute("aria-pressed", String(active));
      });
      applyFilter();
    });
  });

  if (search) search.addEventListener("input", applyFilter);

  cards.forEach(card=>{
    card.tabIndex=0;card.setAttribute("role","button");card.setAttribute("aria-label",card.querySelector("h3").textContent);
    function select(){
      const item=items.find(i=>i.id===card.dataset.id);
      if(!item)return;
      setZone(item.zone,zoneItems(item.zone).indexOf(item));
      document.dispatchEvent(new CustomEvent("exhibit:focus",{detail:{id:item.id}}));
    }
    card.addEventListener("click",select);
    card.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();select();}});
  });
  // --- Решение заказчика (локально) ---
  const reviewForm = document.getElementById("reviewForm");
  const reviewNote = document.getElementById("reviewNote");
  const reviewSaved = document.getElementById("reviewSaved");
  const STORAGE_KEY="faza.naukogrady-transport.review.v2";
  let reviews={};
  try{
    const raw=localStorage.getItem(STORAGE_KEY);
    if(raw)reviews=JSON.parse(raw)||{};
    else{
      const legacy=JSON.parse(localStorage.getItem("faza.naukogrady-transport.review.v1")||"null");
      const item=legacy&&zoneItems(legacy.zone)[legacy.index||0];
      if(item)reviews[item.id]=legacy;
      localStorage.setItem(STORAGE_KEY,JSON.stringify(reviews));
    }
  }catch(_){}
  function currentItem(){return zoneItems(zone)[selectedIndex];}
  function currentReview(){return reviews[currentItem()?.id]||{decision:"",note:"",savedAt:""};}
  function paintReview(){
    if(!reviewForm)return;
    const review=currentReview();
    reviewForm.querySelectorAll("[data-review]").forEach(b=>{const active=b.dataset.review===review.decision;b.classList.toggle("is-active",active);b.setAttribute("aria-pressed",String(active));});
    if(reviewNote&&reviewNote.value!==(review.note||""))reviewNote.value=review.note||"";
    if(reviewSaved)reviewSaved.textContent=review.savedAt?"Сохранено "+new Date(review.savedAt).toLocaleString("ru-RU"):"";
  }
  function saveReview(patch){
    const item=currentItem();if(!item)return;
    reviews[item.id]={...currentReview(),...patch,zone,index:selectedIndex,exhibitId:item.id,savedAt:new Date().toISOString()};
    try{localStorage.setItem(STORAGE_KEY,JSON.stringify(reviews));paintReview();}
    catch(_){paintReview();if(reviewSaved)reviewSaved.textContent="Хранилище недоступно: скачайте решения до закрытия страницы.";}
  }
  reviewForm.querySelectorAll("[data-review]").forEach(b=>b.addEventListener("click",()=>saveReview({decision:b.dataset.review})));
  reviewNote?.addEventListener("input",()=>saveReview({note:reviewNote.value}));
  const copyReviewLink = document.getElementById("copyReviewLink");
  if (copyReviewLink) {
    copyReviewLink.addEventListener("click", function () {
      const state={zone,index:selectedIndex,exhibitId:currentItem()?.id,camera:currentCamera};
      const url = location.origin + location.pathname + "#" + encodeURIComponent(JSON.stringify(state));
      navigator.clipboard.writeText(url).then(function () {
        if (reviewSaved) reviewSaved.textContent = "Ссылка на вид скопирована.";
      }).catch(function () {
        if (reviewSaved) reviewSaved.textContent = "Скопируйте ссылку вручную: " + url;
      });
    });
  }

  const downloadReview = document.getElementById("downloadReview");
  if (downloadReview) {
    downloadReview.addEventListener("click", function () {
      const payload={project:"Наукограды и транспортная инфраструктура",state:{zone,index:selectedIndex,exhibitId:currentItem()?.id},reviews:Object.values(reviews)};
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = "naukogrady-transport-review.json";
      link.click();
      setTimeout(function () { URL.revokeObjectURL(link.href); }, 1000);
    });
  }

  // Сцена опрашивает это состояние при старте
  window.PAGE_STATE={zone,index:selectedIndex};
  setZone(zone,selectedIndex,false);
  paintReview();
})();

