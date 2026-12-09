import * as THREE from "three";
import { GLTFLoader } from "./assets/GLTFLoader.js";
import { MeshoptDecoder } from "./assets/meshopt_decoder.js";
import { clone as cloneSkeleton } from "./assets/SkeletonUtils.js";

/* ------------------------------------------------------------------ *
 *  ЦФО — зал «Центр и Черноземье»
 *  Галерея «Путешествие по России», зоны 3.1 «Транспортная
 *  инфраструктура» и 3.3 «Наукограды».
 *  Контур зала снят со схемы-сетки 19.12.24 (15,2 × 23,6 м, высота 4,2 м).
 * ------------------------------------------------------------------ */

const canvas = document.getElementById("exhibitionCanvas");
const shell = document.querySelector(".viewer-shell");

const HALL_H = 4.2;

/* контур зала в метрах: x — запад→восток, z — север→юг */
const HALL = [
  [15.17, 1.29],
  [14.16, 0.00],
  [9.33, 3.26],
  [3.78, 7.01],
  [3.07, 7.69],
  [3.07, 8.51],
  [3.53, 9.76],
  [4.02, 10.20],
  [4.02, 13.05],
  [0.00, 13.05],
  [0.00, 23.60],
  [8.61, 23.60],
  [8.61, 21.43],
  [9.24, 20.04],
  [15.20, 20.04],
  [15.20, 1.29]
];

const C = {
  floor: 0xe7e3d9,
  wall: 0xf1ede3,
  wallShade: 0xe4dfd2,
  ceiling: 0xf6f3ec,
  dark: 0x2a2f33,
  transport: 0x466fb8,
  transportDark: 0x22345c,
  naukograds: 0x2f9fa8,
  accent: 0xff8a45,
  gold: 0xcdb788,
  asphalt: 0x3b3f42,
  white: 0xf6f4ed
};

/* ------------------------------------------------------------------ *
 *  Рендер и сцена
 * ------------------------------------------------------------------ */

let renderer;
try {renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false});}
catch(error){
  if(shell)shell.dataset.viewerState="error";
  const loading=document.getElementById("viewerLoading");
  if(loading)loading.textContent="3D недоступно: включите WebGL или откройте страницу в другом браузере. Реестр и согласование доступны ниже.";
  throw error;
}
const mobileGPU = matchMedia("(max-width: 760px), (pointer: coarse)").matches;
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobileGPU ? 1.35 : 1.75));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x111210);
scene.fog = new THREE.Fog(0x111210, 30, 60);

const camera = new THREE.PerspectiveCamera(54, 1, 0.1, 140);

/* ------------------------------------------------------------------ *
 *  Текстуры на canvas
 * ------------------------------------------------------------------ */

function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

function canvasTexture(canvas, repeat) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  if (repeat) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeat[0], repeat[1]);
  }
  return texture;
}

/* Пол: светлый полированный бетон с плитами */
function floorTexture() {
  const c = makeCanvas(1024, 1024);
  const ctx = c.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 1024, 1024);
  g.addColorStop(0, "#efece3");
  g.addColorStop(0.5, "#e7e3d8");
  g.addColorStop(1, "#ece8dd");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 1024);
  ctx.globalAlpha = 0.5;
  for (let i = 0; i < 2400; i += 1) {
    ctx.fillStyle = i % 7 === 0 ? "#d9d4c7" : "#f5f2e9";
    ctx.beginPath();
    ctx.arc(Math.random() * 1024, Math.random() * 1024, 1 + Math.random() * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = "rgba(160,152,136,0.28)";
  ctx.lineWidth = 2;
  for (let i = 1; i < 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo((i * 1024) / 4, 0);
    ctx.lineTo((i * 1024) / 4, 1024);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, (i * 1024) / 4);
    ctx.lineTo(1024, (i * 1024) / 4);
    ctx.stroke();
  }
  return c;
}

/* Окна макетов зданий */
function windowsTexture(seed) {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#d9d4c6";
  ctx.fillRect(0, 0, 256, 256);
  const cols = 6;
  const rows = 8;
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const lit = ((x * 7 + y * 5 + seed * 13) % 5) > 1;
      ctx.fillStyle = lit ? "#fff2c9" : "#a9b3b8";
      ctx.fillRect(18 + x * 37, 14 + y * 29, 22, 15);
    }
  }
  return c;
}

/* Живая экранная лента модуля «Транспортная инфраструктура» */
const stripCanvas = makeCanvas(2048, 256);
const stripTexture = new THREE.CanvasTexture(stripCanvas);
stripTexture.colorSpace = THREE.SRGBColorSpace;

function paintTransportStrip(phase) {
  const ctx = stripCanvas.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 2048, 0);
  g.addColorStop(0, "#152a52");
  g.addColorStop(0.5, "#1d3a6e");
  g.addColorStop(1, "#12233f");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 2048, 256);
  ctx.strokeStyle = "rgba(137,168,255,0.5)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 186);
  for (let x = 0; x <= 2048; x += 32) {
    ctx.lineTo(x, 186 + Math.sin(x / 90 + phase) * 18);
  }
  ctx.stroke();
  const nodes = [[240, 128], [640, 78], [1040, 150], [1480, 96], [1860, 138]];
  nodes.forEach(function (node, i) {
    ctx.fillStyle = i === Math.floor(phase % 5) ? "#ffd9a8" : "#89a8ff";
    ctx.beginPath();
    ctx.arc(node[0], node[1], 12, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = "#eaf0ff";
  ctx.font = "700 54px Inter, Arial, sans-serif";
  ctx.fillText("ТРАНСПОРТНАЯ ИНФРАСТРУКТУРА · 3.1", 64, 58);
  ctx.fillStyle = "#9db8e8";
  ctx.font = "500 32px Inter, Arial, sans-serif";
  ctx.fillText("магистрали · мосты · терминалы", 64, 104);
  stripTexture.needsUpdate = true;
}
paintTransportStrip(0);

/* Экран площадки «Наукограды» */
function naukogradScreenTexture(phase) {
  const c = makeCanvas(1024, 1024);
  const ctx = c.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 0, 1024);
  g.addColorStop(0, "#0e2f33");
  g.addColorStop(1, "#0a2023");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 1024);
  ctx.strokeStyle = "rgba(82,213,215,0.35)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(512, 470, 210, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(512, 470, 120, 0, Math.PI * 2);
  ctx.stroke();
  const t = phase * 0.7;
  for (let i = 0; i < 3; i += 1) {
    ctx.save();
    ctx.translate(512, 470);
    ctx.rotate(t + i * (Math.PI / 3));
    ctx.strokeStyle = "rgba(82,213,215,0.8)";
    ctx.beginPath();
    ctx.ellipse(0, 0, 210, 78, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = "#bff5f1";
  ctx.beginPath();
  ctx.arc(512, 470, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#e8fffe";
  ctx.font = "700 66px Inter, Arial, sans-serif";
  ctx.fillText("НАУКОГРАДЫ · 3.3", 210, 840);
  ctx.fillStyle = "#7fd6d4";
  ctx.font = "500 34px Inter, Arial, sans-serif";
  ctx.fillText("кампус · лаборатории · города", 300, 900);
  return canvasTexture(c);
}

/* Навесной экран */
function overheadTexture(phase) {
  const c = makeCanvas(1024, 576);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#101a2f";
  ctx.fillRect(0, 0, 1024, 576);
  ctx.strokeStyle = "rgba(137,168,255,0.38)";
  ctx.lineWidth = 3;
  for (let i = 0; i < 5; i += 1) {
    ctx.beginPath();
    ctx.moveTo(60, 120 + i * 84);
    ctx.lineTo(964, 120 + i * 84);
    ctx.stroke();
  }
  const x = ((phase * 120) % 904) + 60;
  ctx.fillStyle = "#ffd9a8";
  ctx.beginPath();
  ctx.arc(x, 372, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f2f6ff";
  ctx.font = "700 64px Inter, Arial, sans-serif";
  ctx.fillText("ЗОНА 3", 64, 84);
  ctx.fillStyle = "#d6e2ff";
  ctx.font = "500 40px Inter, Arial, sans-serif";
  ctx.fillText("Дороги, мосты, порты и связь", 64, 520);
  return canvasTexture(c);
}

/* Панели окружения */
function contextPanelTexture(label, color) {
  const c = makeCanvas(1024, 768);
  const ctx = c.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 0, 768);
  g.addColorStop(0, "#3a413a");
  g.addColorStop(1, "#21261f");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 768);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 1024, 26);
  ctx.fillStyle = "#f3f0e7";
  ctx.font = "700 76px Inter, Arial, sans-serif";
  ctx.fillText(label, 64, 150);
  ctx.fillStyle = "rgba(243,240,231,0.6)";
  ctx.font = "500 38px Inter, Arial, sans-serif";
  ctx.fillText("ЦФО · зона «Города будущего»", 64, 214);
  return canvasTexture(c);
}

/* Купол лавры */
function lavraTexture() {
  const c = makeCanvas(512, 256);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#d8c59a";
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = "#b99f6c";
  for (let x = 0; x < 512; x += 32) {
    ctx.fillRect(x, 0, 10, 256);
  }
  return canvasTexture(c);
}

/* ------------------------------------------------------------------ *
 *  Свет
 * ------------------------------------------------------------------ */

scene.add(new THREE.HemisphereLight(0xfffaf0, 0x2b2a25, 1.0));

const keyLight = new THREE.DirectionalLight(0xfff3e0, 2.0);
keyLight.position.set(16, 15, 10);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(mobileGPU ? 1024 : 2048, mobileGPU ? 1024 : 2048);
keyLight.shadow.camera.left = -24;
keyLight.shadow.camera.right = 24;
keyLight.shadow.camera.top = 24;
keyLight.shadow.camera.bottom = -24;
keyLight.shadow.bias = -0.0005;
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0xdfe8ff, 0.65);
fillLight.position.set(-10, 9, -12);
scene.add(fillLight);

[[5, 4.0, 8], [11, 4.0, 12], [7, 4.0, 19]].forEach(function (p) {
  const lamp = new THREE.PointLight(0xfff1d6, 26, 16, 2);
  lamp.position.set(p[0], p[1], p[2]);
  scene.add(lamp);
});

/* ------------------------------------------------------------------ *
 *  Оболочка зала: контур, стены, потолок
 * ------------------------------------------------------------------ */

const hallShape = new THREE.Shape();
HALL.forEach(function (p, i) {
  if (i === 0) hallShape.moveTo(p[0], p[1]);
  else hallShape.lineTo(p[0], p[1]);
});
hallShape.closePath();

const hallGeometry = new THREE.ShapeGeometry(hallShape);
hallGeometry.rotateX(Math.PI / 2); /* плоскость XY → XZ, нормаль вниз */

const floor = new THREE.Mesh(
  hallGeometry,
  new THREE.MeshStandardMaterial({ map: canvasTexture(floorTexture(), [3, 3]), color: 0xffffff, roughness: 0.9, metalness: 0.04, side: THREE.DoubleSide })
);
floor.position.y = 0;
floor.receiveShadow = true;
scene.add(floor);

/* потолок — та же форма, нормаль вниз, чтобы сверху сцена читалась как разрез */
const ceiling = new THREE.Mesh(
  hallGeometry.clone(),
  new THREE.MeshStandardMaterial({ color: C.ceiling, roughness: 0.96, side: THREE.FrontSide })
);
ceiling.position.y = HALL_H;
scene.add(ceiling);

/* световая полоса потолка */
const stripLight = new THREE.Mesh(
  new THREE.BoxGeometry(11.0, 0.06, 0.5),
  new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3da, emissiveIntensity: 1.5 })
);
stripLight.position.set(8.0, HALL_H - 0.06, 9.0);
scene.add(stripLight);

/* стены по контуру */
const wallMaterial = new THREE.MeshStandardMaterial({ color: C.wall, roughness: 0.93, side: THREE.DoubleSide });
const wallMaterialShade = new THREE.MeshStandardMaterial({ color: C.wallShade, roughness: 0.95, side: THREE.DoubleSide });

for (let i = 0; i < HALL.length; i += 1) {
  const a = HALL[i];
  const b = HALL[(i + 1) % HALL.length];
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const len = Math.hypot(dx, dz);
  if (len < 0.2) continue;
  const wallMesh = new THREE.Mesh(new THREE.PlaneGeometry(len, HALL_H), i % 2 ? wallMaterial : wallMaterialShade);
  wallMesh.position.set((a[0] + b[0]) / 2, HALL_H / 2, (a[1] + b[1]) / 2);
  wallMesh.rotation.y = Math.atan2(-dz, dx);
  wallMesh.receiveShadow = true;
  scene.add(wallMesh);
  /* плинтус */
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(len, 0.14, 0.05), new THREE.MeshStandardMaterial({ color: 0xbdb6a6, roughness: 0.8 }));
  skirt.position.set((a[0] + b[0]) / 2, 0.07, (a[1] + b[1]) / 2);
  skirt.rotation.y = Math.atan2(-dz, dx);
  scene.add(skirt);
}

/* ------------------------------------------------------------------ *
 *  Зона 2 «Золотое кольцо России» — диагональная панорама
 * ------------------------------------------------------------------ */

const goldGroup = new THREE.Group();
goldGroup.position.set(9.4, 0, 4.25);
goldGroup.rotation.y = Math.atan2(-7.0, 10.4);
scene.add(goldGroup);

const goldBand = new THREE.Mesh(
  new THREE.BoxGeometry(11.4, 0.95, 0.4),
  new THREE.MeshStandardMaterial({ color: 0x3c4043, roughness: 0.65 })
);
goldBand.position.y = 0.48;
goldGroup.add(goldBand);

const goldCanvas = makeCanvas(2048, 256);
const goldCtx = goldCanvas.getContext("2d");
function paintGold() {
  const ctx = goldCtx;
  ctx.fillStyle = "#3c4043";
  ctx.fillRect(0, 0, 2048, 256);
  ctx.fillStyle = "#f1e9d6";
  ctx.font = "700 56px Inter, Arial, sans-serif";
  ctx.fillText("ЗОЛОТОЕ КОЛЬЦО РОССИИ", 56, 70);
  ctx.fillStyle = "#cdb788";
  for (let i = 0; i < 10; i += 1) {
    ctx.beginPath();
    ctx.arc(120 + i * 190, 150, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i % 2 ? "#8d7d5f" : "#cdb788";
  }
  ctx.strokeStyle = "rgba(205,183,136,0.6)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(90, 150);
  ctx.lineTo(1960, 150);
  ctx.stroke();
}
paintGold();
const goldTexture = canvasTexture(goldCanvas);

const goldScreen = new THREE.Mesh(
  new THREE.PlaneGeometry(11.2, 0.86),
  new THREE.MeshStandardMaterial({ map: goldTexture, emissive: 0xffffff, emissiveMap: goldTexture, emissiveIntensity: 1.05, roughness: 0.5 })
);
goldScreen.position.set(0, 0.5, 0.22);
goldScreen.userData.exhibitId = "ring-panorama";
goldGroup.add(goldScreen);

/* лавра — круглый макет у западного конца панорамы */
const lavra = new THREE.Group();
lavra.position.set(5.0, 0, 8.1);
const lavraBase = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.6, 0.18, 36), new THREE.MeshStandardMaterial({ color: 0xcfc7b4, roughness: 0.85 }));
lavraBase.position.y = 0.09;
lavra.add(lavraBase);
const lavraBody = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.85, 1.1), new THREE.MeshStandardMaterial({ color: 0xf1ece0, roughness: 0.8 }));
lavraBody.position.y = 0.6;
lavraBody.castShadow = true;
lavraBody.userData.exhibitId = "ring-lavra";
lavra.add(lavraBody);
const lavraDome = new THREE.Mesh(new THREE.SphereGeometry(0.45, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ map: lavraTexture(), metalness: 0.35, roughness: 0.45 }));
lavraDome.position.y = 1.02;
lavra.add(lavraDome);
scene.add(lavra);

/* звонница — небольшие колоколообразные объёмы */
[-0.9, 0, 0.9].forEach(function (offset, i) {
  const bell = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16 + i * 0.03, 0.3 + i * 0.04, 0.7, 18),
    new THREE.MeshStandardMaterial({ color: 0xd8c59a, metalness: 0.5, roughness: 0.4 })
  );
  bell.position.set(8.6 + offset, 0.6, 5.6);
  bell.userData.exhibitId = "ring-bells";
  scene.add(bell);
});

/* ------------------------------------------------------------------ *
 *  Зона 1 «Плодородное Черноземье» — северо-восток
 * ------------------------------------------------------------------ */

const binoc = new THREE.Group();
binoc.position.set(13.6, 0, 3.6);
const binocPost = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.1, 10), new THREE.MeshStandardMaterial({ color: 0x6d7378, metalness: 0.5, roughness: 0.4 }));
binocPost.position.y = 0.55;
binoc.add(binocPost);
[-0.16, 0.16].forEach(function (x) {
  const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.5, 14), new THREE.MeshStandardMaterial({ color: 0x2f3438, metalness: 0.4, roughness: 0.5 }));
  scope.rotation.x = Math.PI / 2;
  scope.position.set(x, 1.22, 0);
  binoc.add(scope);
});
binoc.userData.exhibitId = "context-education";
scene.add(binoc);

const drone = new THREE.Group();
drone.position.set(14.2, 1.6, 5.4);
const droneBody = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.34), new THREE.MeshStandardMaterial({ color: 0x30363a, metalness: 0.3, roughness: 0.5 }));
drone.add(droneBody);
[[-0.32, -0.32], [0.32, -0.32], [-0.32, 0.32], [0.32, 0.32]].forEach(function (p) {
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, 0.05), new THREE.MeshStandardMaterial({ color: 0x3c4247 }));
  arm.position.set(p[0] / 2, 0, p[1] / 2);
  arm.rotation.y = Math.atan2(p[1], p[0]);
  drone.add(arm);
  const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.015, 16), new THREE.MeshStandardMaterial({ color: 0x9aa0a3, metalness: 0.6, roughness: 0.3 }));
  rotor.position.set(p[0], 0.03, p[1]);
  drone.add(rotor);
});
scene.add(drone);

/* TORUM 785 */
const torum = new THREE.Group();
torum.position.set(12.6, 0, 7.4);
torum.rotation.y = -0.5;
const torumBody = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.6, 0.95), new THREE.MeshStandardMaterial({ color: 0xc9a227, roughness: 0.5 }));
torumBody.position.y = 0.55;
torumBody.castShadow = true;
torumBody.userData.exhibitId = "context-torum";
torum.add(torumBody);
const torumHead = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.4, 1.6), new THREE.MeshStandardMaterial({ color: 0xd9b437, roughness: 0.5 }));
torumHead.position.set(0.9, 0.5, 0);
torum.add(torumHead);
[[-0.6, 0.42], [0.6, 0.42], [-0.6, -0.42], [0.6, -0.42]].forEach(function (p) {
  const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.15, 16), new THREE.MeshStandardMaterial({ color: 0x2b2f33, roughness: 0.8 }));
  wheel.rotation.x = Math.PI / 2;
  wheel.position.set(p[0], 0.26, p[1]);
  torum.add(wheel);
});
scene.add(torum);

/* ------------------------------------------------------------------ *
 *  Зона 3.1 «Транспортная инфраструктура» — модуль в центре
 * ------------------------------------------------------------------ */

const transport = new THREE.Group();
transport.position.set(7.8, 0, 14.6);
scene.add(transport);

const road = new THREE.Mesh(new THREE.BoxGeometry(13.0, 0.02, 1.6), new THREE.MeshStandardMaterial({ color: C.asphalt, roughness: 0.85 }));
road.position.set(0, 0.01, 0);
road.receiveShadow = true;
transport.add(road);
const dashMat = new THREE.MeshStandardMaterial({ color: 0xf3efe2, emissive: 0xf3efe2, emissiveIntensity: 0.22 });
for (let x = -6.0; x <= 6.0; x += 0.95) {
  const dash = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.012, 0.1), dashMat);
  dash.position.set(x, 0.025, 0);
  transport.add(dash);
}

const body = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.62, 2.6), new THREE.MeshStandardMaterial({ color: C.transport, roughness: 0.5, metalness: 0.15 }));
body.position.y = 0.31;
body.castShadow = true;
body.receiveShadow = true;
body.userData.exhibitId = "transport-module";
transport.add(body);

const deck = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.06, 2.7), new THREE.MeshStandardMaterial({ color: 0xdfe7f2, roughness: 0.7 }));
deck.position.y = 0.63;
deck.castShadow = true;
transport.add(deck);

const wheelMat = new THREE.MeshStandardMaterial({ color: 0x2b2f33, roughness: 0.8 });
[[-3.4, 1.05], [3.4, 1.05], [-3.4, -1.05], [3.4, -1.05], [-1.2, 1.05], [1.2, 1.05], [-1.2, -1.05], [1.2, -1.05]].forEach(function (p) {
  const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.16, 20), wheelMat);
  wheel.rotation.x = Math.PI / 2;
  wheel.position.set(p[0], 0.34, p[1]);
  wheel.castShadow = true;
  transport.add(wheel);
});

function moduleStrip(z) {
  const plane = new THREE.Mesh(
    new THREE.PlaneGeometry(7.9, 0.55),
    new THREE.MeshStandardMaterial({ map: stripTexture, emissive: 0xffffff, emissiveMap: stripTexture, emissiveIntensity: 1.2, roughness: 0.4 })
  );
  plane.position.set(0, 0.93, z);
  plane.rotation.y = z > 0 ? Math.PI : 0;
  plane.userData.exhibitId = "transport-module";
  transport.add(plane);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(8.0, 0.62, 0.05), new THREE.MeshStandardMaterial({ color: 0x1d2c4c, roughness: 0.5 }));
  frame.position.set(0, 0.93, z + (z > 0 ? 0.03 : -0.03));
  transport.add(frame);
}
moduleStrip(1.31);
moduleStrip(-1.31);

/* навесной экран */
const overheadGroup = new THREE.Group();
overheadGroup.position.set(0.6, 3.15, -0.4);
const overheadTex = overheadTexture(0);
const overheadScreen = new THREE.Mesh(
  new THREE.PlaneGeometry(2.8, 1.55),
  new THREE.MeshStandardMaterial({ map: overheadTex, emissive: 0xffffff, emissiveMap: overheadTex, emissiveIntensity: 1.25, roughness: 0.4 })
);
overheadScreen.userData.exhibitId = "transport-module";
overheadGroup.add(overheadScreen);
const overheadBar = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.06, 0.08), new THREE.MeshStandardMaterial({ color: 0x33383c, metalness: 0.6, roughness: 0.4 }));
overheadBar.position.set(0, 0.82, 0.02);
overheadGroup.add(overheadBar);
[-1.2, 1.2].forEach(function (x) {
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.95, 6), new THREE.MeshStandardMaterial({ color: 0x444a4e }));
  cable.position.set(x, 1.3, 0.02);
  overheadGroup.add(cable);
});
transport.add(overheadGroup);

/* мост с эстакадой у восточного конца полотна */
const bridge = new THREE.Group();
bridge.position.set(5.1, 0, 0);
const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.16, 1.7), new THREE.MeshStandardMaterial({ color: 0xd7d3c8, roughness: 0.8 }));
bridgeDeck.position.y = 1.15;
bridgeDeck.castShadow = true;
bridgeDeck.userData.exhibitId = "transport-road";
bridge.add(bridgeDeck);
[-0.78, 0.78].forEach(function (z) {
  const rail = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.05, 0.05), new THREE.MeshStandardMaterial({ color: 0xb8b3a6, roughness: 0.6, metalness: 0.3 }));
  rail.position.set(0, 1.45, z);
  bridge.add(rail);
});
[-0.85, 0.85].forEach(function (x) {
  const pier = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.15, 1.6), new THREE.MeshStandardMaterial({ color: 0xbdb8ab, roughness: 0.85 }));
  pier.position.set(x, 0.58, 0);
  pier.castShadow = true;
  bridge.add(pier);
});
transport.add(bridge);

/* рельсы вдоль полотна */
[-2.6, 2.6].forEach(function () {
  const rail = new THREE.Mesh(new THREE.BoxGeometry(12.4, 0.05, 0.1), new THREE.MeshStandardMaterial({ color: 0xa9b0b6, metalness: 0.7, roughness: 0.45 }));
  rail.position.set(0, 0.03, 3.1);
  transport.add(rail);
});

/* ------------------------------------------------------------------ *
 *  Зона 3.3 «Наукограды» — площадка на юго-западе
 * ------------------------------------------------------------------ */

const naukograds = new THREE.Group();
naukograds.position.set(3.4, 0, 18.6);
scene.add(naukograds);

const platform = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.4, 3.6), new THREE.MeshStandardMaterial({ color: 0xcfd8d2, roughness: 0.8 }));
platform.position.y = 0.2;
platform.castShadow = true;
platform.receiveShadow = true;
platform.userData.exhibitId = "naukograd-platform";
naukograds.add(platform);

const platformTop = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.04, 3.4), new THREE.MeshStandardMaterial({ color: 0xe4e9e1, roughness: 0.9 }));
platformTop.position.y = 0.42;
naukograds.add(platformTop);

const buildingMats = [
  new THREE.MeshStandardMaterial({ color: 0xe8e4d8, roughness: 0.85 }),
  new THREE.MeshStandardMaterial({ color: 0xcfd7d1, roughness: 0.85 }),
  new THREE.MeshStandardMaterial({ color: 0xb9c9c0, roughness: 0.85 })
];
const buildings = [
  [-1.5, 0.75, -1.1, 0.62, 1.5, 0.62],
  [-1.5, 0.5, -1.7, 0.4, 1.0, 0.4],
  [-0.6, 0.55, -1.35, 0.7, 1.1, 0.5],
  [-0.6, 0.9, -0.9, 0.5, 1.8, 0.5],
  [0.35, 0.6, -1.25, 0.8, 1.2, 0.6],
  [1.2, 0.45, -1.05, 0.5, 0.9, 0.5],
  [1.6, 0.7, -1.55, 0.42, 1.4, 0.42],
  [-1.7, 0.35, 0.35, 0.9, 0.7, 0.8],
  [-0.9, 0.42, 0.75, 0.5, 0.84, 0.5],
  [0.1, 0.5, 0.9, 0.6, 1.0, 0.42],
  [0.95, 0.4, 0.65, 0.55, 0.8, 0.55],
  [1.55, 0.55, 1.25, 0.4, 1.1, 0.4]
];
buildings.forEach(function (b, i) {
  const geo = new THREE.BoxGeometry(b[3], b[4], b[5]);
  const mesh = new THREE.Mesh(geo, buildingMats[i % buildingMats.length]);
  mesh.position.set(b[0], 0.44 + b[4] / 2, b[2]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.exhibitId = "naukograd-campus";
  naukograds.add(mesh);
  const win = new THREE.Mesh(
    new THREE.PlaneGeometry(b[3] * 0.82, b[4] * 0.8),
    new THREE.MeshStandardMaterial({ map: canvasTexture(windowsTexture(i)), emissive: 0xfff3c4, emissiveIntensity: 0.22, roughness: 0.6 })
  );
  win.position.set(b[0], 0.44 + b[4] / 2, b[2] + b[5] / 2 + 0.005);
  naukograds.add(win);
});

/* «Атом» */
const atom = new THREE.Group();
atom.position.set(0.1, 1.15, 0.1);
const nucleus = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 18), new THREE.MeshStandardMaterial({ color: 0x6be3d8, emissive: 0x2fa79c, emissiveIntensity: 0.8, roughness: 0.35 }));
atom.add(nucleus);
const orbitMat = new THREE.MeshStandardMaterial({ color: 0xd9fffb, emissive: 0x7fe8df, emissiveIntensity: 0.55, roughness: 0.4 });
for (let i = 0; i < 3; i += 1) {
  const orbit = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.012, 8, 60), orbitMat);
  orbit.rotation.x = Math.PI / 2 + i * 0.9;
  orbit.rotation.y = i * 0.7;
  atom.add(orbit);
}
atom.userData.exhibitId = "naukograd-atom";
naukograds.add(atom);

/* тарелка связи */
const dish = new THREE.Group();
dish.position.set(-1.45, 0.9, 1.15);
const dishMast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.75, 10), new THREE.MeshStandardMaterial({ color: 0x8f979b, metalness: 0.6, roughness: 0.4 }));
dishMast.position.y = 0.38;
dish.add(dishMast);
const dishBowl = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2.2), new THREE.MeshStandardMaterial({ color: 0xdfe4e6, metalness: 0.3, roughness: 0.35, side: THREE.DoubleSide }));
dishBowl.rotation.x = -2.1;
dishBowl.position.y = 0.86;
dish.add(dishBowl);
dish.userData.exhibitId = "naukograd-dish";
naukograds.add(dish);

/* ветрогенератор */
const wind = new THREE.Group();
wind.position.set(1.15, 0.9, 1.0);
const windMast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 1.7, 10), new THREE.MeshStandardMaterial({ color: 0xd9dcda, roughness: 0.5 }));
windMast.position.y = 0.85;
wind.add(windMast);
const rotor = new THREE.Group();
rotor.position.y = 1.72;
for (let i = 0; i < 3; i += 1) {
  const pivot = new THREE.Group();
  pivot.rotation.z = i * ((Math.PI * 2) / 3);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.62, 0.02), new THREE.MeshStandardMaterial({ color: 0xf0f2ee, roughness: 0.4 }));
  blade.position.y = 0.31;
  pivot.add(blade);
  rotor.add(pivot);
}
rotor.add(new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), new THREE.MeshStandardMaterial({ color: 0x9aa0a3, metalness: 0.7, roughness: 0.3 })));
wind.add(rotor);
wind.userData.exhibitId = "naukograd-wind";
naukograds.add(wind);

/* экран площадки */
const naukogradsScreen = new THREE.Group();
naukogradsScreen.position.set(2.3, 0, -0.2);
naukogradsScreen.rotation.y = -0.95;
const postMat = new THREE.MeshStandardMaterial({ color: 0x4b5457, metalness: 0.5, roughness: 0.4 });
[-0.8, 0.8].forEach(function (x) {
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 8), postMat);
  post.position.set(x, 0.8, 0);
  naukogradsScreen.add(post);
});
const kioskTex = naukogradScreenTexture(0);
const kioskScreen = new THREE.Mesh(
  new THREE.PlaneGeometry(1.8, 1.0),
  new THREE.MeshStandardMaterial({ map: kioskTex, emissive: 0xffffff, emissiveMap: kioskTex, emissiveIntensity: 1.15, roughness: 0.4 })
);
kioskScreen.position.set(0, 1.55, 0.02);
kioskScreen.userData.exhibitId = "naukograd-screen";
naukogradsScreen.add(kioskScreen);
naukograds.add(naukogradsScreen);

/* аудиогид */
const guideStand = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.1, 0.42), new THREE.MeshStandardMaterial({ color: C.naukograds, roughness: 0.5, metalness: 0.2 }));
guideStand.position.set(1.75, 0.55, 1.45);
guideStand.castShadow = true;
guideStand.userData.exhibitId = "naukograd-guide";
naukograds.add(guideStand);
const guideScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.4), new THREE.MeshStandardMaterial({ color: 0xbff5f1, emissive: 0x7fe8df, emissiveIntensity: 0.7 }));
guideScreen.position.set(1.75, 0.86, 1.67);
naukograds.add(guideScreen);

/* ------------------------------------------------------------------ *
 *  Окружение зоны 3 и вход
 * ------------------------------------------------------------------ */

function wallPanel(id, label, color, z) {
  const texture = contextPanelTexture(label, color);
  const panel = new THREE.Mesh(
    new THREE.PlaneGeometry(2.2, 1.65),
    new THREE.MeshStandardMaterial({ map: texture, emissive: 0xffffff, emissiveMap: texture, emissiveIntensity: 1.0, roughness: 0.5 })
  );
  panel.position.set(15.14, 1.7, z);
  panel.rotation.y = -Math.PI / 2;
  panel.userData.exhibitId = id;
  scene.add(panel);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(2.34, 1.79, 0.06), new THREE.MeshStandardMaterial({ color: 0x2b2f31, roughness: 0.6 }));
  frame.position.set(15.18, 1.7, z);
  frame.rotation.y = -Math.PI / 2;
  scene.add(frame);
}
wallPanel("context-education", "3.2 Образование", "#b7df78", 8.6);
wallPanel("context-it", "3.5 IT-кластер", "#52d5d7", 11.8);
wallPanel("context-medicine", "3.6 Медицина", "#e5a39b", 15.0);

/* «Нитя» */
const nityaGroup = new THREE.Group();
nityaGroup.position.set(12.9, 1.7, 10.6);
const nityaBase = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.62, 1.1, 28), new THREE.MeshStandardMaterial({ color: 0xdad9d2, roughness: 0.75 }));
nityaBase.position.y = -1.15;
nityaBase.castShadow = true;
nityaGroup.add(nityaBase);
const nitya = new THREE.Mesh(
  new THREE.TorusKnotGeometry(0.75, 0.16, 120, 18),
  new THREE.MeshStandardMaterial({ color: 0xf4f6f1, roughness: 0.35, metalness: 0.1, emissive: 0x9fe8dd, emissiveIntensity: 0.18 })
);
nitya.castShadow = true;
nitya.userData.exhibitId = "context-it";
nityaGroup.add(nitya);
const nityaRing = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.03, 8, 60), new THREE.MeshStandardMaterial({ color: 0x52d5d7, emissive: 0x2f9fa8, emissiveIntensity: 0.6 }));
nityaRing.rotation.x = Math.PI / 2.2;
nityaRing.position.y = -0.4;
nityaGroup.add(nityaRing);
scene.add(nityaGroup);

/* «Моя поликлиника» */
const clinic = new THREE.Group();
clinic.position.set(2.4, 0, 21.8);
const clinicBody = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.3, 2.2), new THREE.MeshStandardMaterial({ color: 0xf2f4ef, roughness: 0.75 }));
clinicBody.position.y = 1.15;
clinicBody.castShadow = true;
clinicBody.userData.exhibitId = "context-medicine";
clinic.add(clinicBody);
const clinicBand = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.1, 2.3), new THREE.MeshStandardMaterial({ color: C.naukograds, emissive: C.naukograds, emissiveIntensity: 0.3 }));
clinicBand.position.y = 2.24;
clinic.add(clinicBand);
scene.add(clinic);

/* посетители: два деловых аватара из «Парка впечатлений» */
const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);

const shadowTexture = (function () {
  const c = makeCanvas(128, 128);
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(64, 64, 12, 64, 64, 64);
  g.addColorStop(0, "rgba(42,38,34,0.54)");
  g.addColorStop(0.64, "rgba(52,47,43,0.27)");
  g.addColorStop(1, "rgba(52,47,43,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
})();
const contactMaterial = new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false, toneMapped: false });

const PARK_PEOPLE = [
  { file: "aisha", speed: 0.92, start: 0 },
  { file: "daniel", speed: 0.84, start: 8 }
];
const AVATAR_ROOT = "./assets/models/park/";

/* Visitor navigation: clearance-aware grid, independent destinations. */
const AVATAR_RADIUS = 0.34;
const GRID = 0.24;
const NX = Math.ceil(15.2 / GRID), NZ = Math.ceil(23.6 / GRID);
const obstacles = [];
scene.updateMatrixWorld(true);
function addBounds(object, whole = false) {
  function add(mesh) {
    const b = new THREE.Box3().setFromObject(mesh);
    // Flat road paint and floor markings are not solid obstacles.
    if (b.max.y <= 0.075 || b.min.y >= 1.98 || b.isEmpty()) return;
    obstacles.push({x0:b.min.x,x1:b.max.x,z0:b.min.z,z1:b.max.z});
  }
  if (whole) add(object);
  else object.traverse(o => { if (o.isMesh) add(o); });
}
[goldGroup, lavra, binoc, torum, transport, naukograds, clinic].forEach(o => addBounds(o));
addBounds(nityaGroup, true);
addBounds(drone, true);
// The bell meshes and wall-mounted panels are separate scene children.
scene.children.forEach(o => {
  if (o.isMesh && (o.userData.exhibitId || o.geometry?.type === "BoxGeometry")) {
    if (o.position.y > 0.08 && o.position.y < 2.0) addBounds(o, true);
  }
});
function pointInHall(x,z) {
  let inside = false;
  for (let i=0,j=HALL.length-1;i<HALL.length;j=i++) {
    const [ax,az]=HALL[i], [bx,bz]=HALL[j];
    if ((az>z)!==(bz>z) && x<(bx-ax)*(z-az)/(bz-az)+ax) inside=!inside;
  }
  return inside;
}
function wallDistance2(x,z,a,b) {
  const dx=b[0]-a[0], dz=b[1]-a[1];
  const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));
  return (x-a[0]-t*dx)**2+(z-a[1]-t*dz)**2;
}
function navigable(x,z,extra=0) {
  const r=AVATAR_RADIUS+extra;
  if (!pointInHall(x,z)) return false;
  for(let i=0;i<HALL.length;i++) if(wallDistance2(x,z,HALL[i],HALL[(i+1)%HALL.length])<r*r) return false;
  for(const b of obstacles) {
    const dx=Math.max(b.x0-x,0,x-b.x1), dz=Math.max(b.z0-z,0,z-b.z1);
    if(dx*dx+dz*dz<r*r) return false;
  }
  return true;
}
function clearSegment(a,b,avoid=null,extra=0) {
  const n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/0.045));
  for(let i=0;i<=n;i++) {
    const x=a.x+(b.x-a.x)*i/n,z=a.z+(b.z-a.z)*i/n;
    if(!navigable(x,z,extra)) return false;
    if(avoid && Math.hypot(x-avoid.x,z-avoid.z)<0.78) return false;
  }
  return true;
}
const grid = Array.from({length:NX*NZ},(_,i)=>({id:i,x:(i%NX+0.5)*GRID,z:(Math.floor(i/NX)+0.5)*GRID,edges:[]}));
for(const p of grid) p.free=navigable(p.x,p.z,0.045);
const cells=grid.filter(p=>p.free);
for(const p of cells) {
  const col=p.id%NX,row=Math.floor(p.id/NX);
  for(let dz=-1;dz<=1;dz++) for(let dx=-1;dx<=1;dx++) {
    if(!dx&&!dz) continue;
    if(col+dx<0||col+dx>=NX||row+dz<0||row+dz>=NZ) continue;
    const q=grid[p.id+dx+dz*NX];
    if(q.free && clearSegment(p,q,null,0.025)) p.edges.push(q.id);
  }
}
// Keep the largest connected component; no unreachable destinations.
let component=[];
const seen=new Set();
for(const p of cells) {
  if(seen.has(p.id)) continue;
  const stack=[p.id];seen.add(p.id);
  for(let k=0;k<stack.length;k++) for(const id of grid[stack[k]].edges) if(!seen.has(id)){seen.add(id);stack.push(id);}
  if(stack.length>component.length) component=stack;
}
const connected=new Set(component), walkable=component.map(id=>grid[id]);
function nearest(x,z,avoid=null,from=null) {
  let best=null,dist=Infinity;
  for(const p of walkable) {
    const d=(p.x-x)**2+(p.z-z)**2;
    if(d>=dist || (avoid&&Math.hypot(p.x-avoid.x,p.z-avoid.z)<0.78))continue;
    if(from&&!clearSegment(from,p,avoid))continue;
    best=p;dist=d;
  }
  return best;
}
function planPath(start,goal,avoid=null) {
  if(clearSegment(start,goal,avoid)) return [goal];
  const a=nearest(start.x,start.z,avoid,start);
  if(!a||!goal||!connected.has(goal.id))return null;
  const costs=new Float64Array(grid.length).fill(Infinity),prev=new Int32Array(grid.length).fill(-1);
  const closed=new Uint8Array(grid.length),open=[a.id];
  costs[a.id]=0;
  while(open.length) {
    let best=0,score=Infinity;
    for(let i=0;i<open.length;i++){const p=grid[open[i]],s=costs[p.id]+Math.hypot(p.x-goal.x,p.z-goal.z);if(s<score){score=s;best=i;}}
    const id=open[best];open[best]=open[open.length-1];open.pop();
    if(closed[id])continue;closed[id]=1;
    if(id===goal.id) {
      const raw=[];for(let k=id;k!==-1;k=prev[k])raw.push(grid[k]);raw.reverse();
      const path=[];let anchor=start;
      for(let i=0;i<raw.length;) {
        let j=raw.length-1;
        while(j>i&&!clearSegment(anchor,raw[j],avoid))j--;
        if(!clearSegment(anchor,raw[j],avoid))return null;
        path.push(raw[j]);anchor=raw[j];i=j+1;
      }
      return path;
    }
    const p=grid[id];
    for(const n of p.edges) {
      if(closed[n]||!connected.has(n))continue;
      const q=grid[n];
      if(avoid&&!clearSegment(p,q,avoid))continue;
      const cost=costs[id]+Math.hypot(p.x-q.x,p.z-q.z);
      if(cost<costs[n]){costs[n]=cost;prev[n]=id;open.push(n);}
    }
  }
  return null;
}
const POIS=[
  [7.6,12.4,7.8,14.6],[7.8,16.9,7.8,14.6],
  [6.9,18.5,3.4,18.6],[4.4,21.5,2.4,21.8],
  [10.6,7.1,12.6,7.4],[10.9,10.6,12.9,10.6],
  [13.9,16.6,15.2,15],[7.1,8.5,5,8.1],
  [11.4,4.0,13.6,3.6],[5.6,22.4,3.4,18.6]
].map(([x,z,lx,lz],id)=>({id,node:nearest(x,z),look:[lx,lz]})).filter(p=>p.node);
const visitors=[];
function chooseDestination(v,avoid=null) {
  const other=visitors.find(o=>o!==v);
  const fresh=POIS.filter(p=>!v.recent.includes(p.id)&&Math.hypot(p.node.x-v.x,p.node.z-v.z)>2.0&&(!other||Math.hypot(p.node.x-other.x,p.node.z-other.z)>1.3)&&(!other?.goal||other.goal.id!==p.node.id));
  const options=fresh.map(p=>({node:p.node,poi:p}));
  // Alternate exhibits with open-floor wandering; no shared cyclic itinerary.
  if(Math.random()<0.45||!options.length) {
    for(let i=0;i<18;i++) {const p=walkable[Math.floor(Math.random()*walkable.length)];if(p&&Math.hypot(p.x-v.x,p.z-v.z)>2.4&&(!other||Math.hypot(p.x-other.x,p.z-other.z)>1.5))options.unshift({node:p,poi:null});}
  }
  for(let i=options.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[options[i],options[j]]=[options[j],options[i]];}
  for(const option of options) {
    const route=planPath(v,option.node,avoid);
    if(!route||!route.length)continue;
    v.path=route;v.goal=option.node;v.poi=option.poi;v.state="walk";v.wait=0;v.stuck=0;
    if(option.poi){v.recent.push(option.poi.id);if(v.recent.length>5)v.recent.shift();}
    v.trips++;return true;
  }
  v.path=[];v.state="idle";v.wait=0.8+Math.random();return false;
}
function initVisitor(holder, person, mixer, walk, idle, play) {
  const start=nearest(person.start===0?7.4:5.7,person.start===0?11.8:22.3);
  const v={holder,mixer,walk,idle,play,x:start.x,z:start.z,yaw:person.start===0?0:Math.PI,speed:person.speed,velocity:0,path:[],goal:null,poi:null,recent:[],state:"idle",wait:0.2+Math.random(),stuck:0,trips:0,walkWeight:0};
  holder.position.set(v.x,0,v.z);holder.rotation.y=v.yaw;
  scene.add(holder);visitors.push(v);return v;
}
function updateVisitor(v,dt,animateRig=true) {
  let moved=0;
  if(v.state==="idle") {
    v.velocity=0;v.wait-=dt;
    if(v.poi&&v.wait>0)turnVisitor(v,v.poi.look[0],v.poi.look[1],dt);
    if(v.wait<=0)chooseDestination(v);
  } else {
    while(v.path.length&&Math.hypot(v.path[0].x-v.x,v.path[0].z-v.z)<0.025)v.path.shift();
    const p=v.path[0];
    if(!p) {v.state="idle";v.wait=v.poi?2.5+Math.random()*4:0.3+Math.random()*1.1;v.velocity=0;}
    else {
      const dx=p.x-v.x,dz=p.z-v.z,d=Math.hypot(dx,dz);
      const angle=turnVisitor(v,p.x,p.z,dt);
      // Slow at sharp bends and at the final destination; continuous speed otherwise.
      const turnScale=Math.max(0.10,Math.cos(Math.min(Math.PI/2,Math.abs(angle))));
      let target=v.speed*turnScale;
      if(v.path.length===1)target=Math.min(target,Math.sqrt(2*1.1*d));
      else if(d<0.45) {
        const q=v.path[1],next=Math.atan2(q.x-p.x,q.z-p.z);
        const bend=Math.abs(Math.atan2(Math.sin(next-v.yaw),Math.cos(next-v.yaw)));
        target=Math.min(target,v.speed*(1-Math.min(1,bend/Math.PI)*0.65));
      }
      v.velocity+=Math.max(-1.6*dt,Math.min(1.0*dt,target-v.velocity));
      const step=Math.min(d,v.velocity*dt);
      const candidate={x:v.x+dx/d*step,z:v.z+dz/d*step};
      const other=visitors.find(o=>o!==v);
      const safe=clearSegment(v,candidate)&&(!other||Math.hypot(candidate.x-other.x,candidate.z-other.z)>=0.76);
      if(safe&&step>0){v.x=candidate.x;v.z=candidate.z;moved=step;v.stuck=0;}
      else {v.velocity=0;v.stuck+=dt;}
      if(v.stuck>0.9+(visitors.indexOf(v)*0.35)) {
        // Yield and pick a genuinely different reachable destination.
        // If too close to apply an avoidance disc, retreat from the other agent first.
        if(other&&Math.hypot(v.x-other.x,v.z-other.z)<1.0) {
          const retreat=walkable.filter(q=>Math.hypot(q.x-v.x,q.z-v.z)>0.25&&Math.hypot(q.x-v.x,q.z-v.z)<1.8&&Math.hypot(q.x-other.x,q.z-other.z)>1.1&&clearSegment(v,q)).sort((a,b)=>Math.hypot(a.x-v.x,a.z-v.z)-Math.hypot(b.x-v.x,b.z-v.z))[0];
          if(retreat){v.path=[retreat];v.goal=retreat;v.poi=null;v.stuck=0;}else chooseDestination(v);
        } else chooseDestination(v,other||null);
      }
    }
  }
  v.holder.position.set(v.x,0,v.z);
  v.holder.rotation.y=v.yaw;
  const actualSpeed=dt>0?moved/dt:0;
  const weight=Math.min(1,actualSpeed/0.18);
  v.walkWeight+=(weight-v.walkWeight)*(1-Math.exp(-dt*9));
  if(animateRig&&v.mixer) {
    if(v.walk&&v.idle&&v.walk!==v.idle){
      v.walk.setEffectiveWeight(v.walkWeight);
      v.idle.setEffectiveWeight(1-v.walkWeight);
      v.walk.setEffectiveTimeScale(Math.max(0.15,Math.min(1.4,actualSpeed/0.9)));
    }
    v.mixer.update(dt);
  }
}
function turnVisitor(v,x,z,dt) {
  const desired=Math.atan2(x-v.x,z-v.z);
  const diff=Math.atan2(Math.sin(desired-v.yaw),Math.cos(desired-v.yaw));
  v.yaw+=Math.max(-2.8*dt,Math.min(2.8*dt,diff));
  return diff;
}

function createParkVisitor(person, gltf) {
  const holder = new THREE.Group();
  holder.name = "ParkVisitor_" + person.file;
  const rig = cloneSkeleton(gltf.scene);

  /* как в «Парке впечатлений»: показываем только один комплект одежды — деловой.
     В моделях лежат слоями Outfit_original/Outfit_formal, Top_shirt/Top_tee и
     Skin_shirt/Skin_tee; без фильтра они накладываются и дают «пятнистый» вид. */
  const meshes = [];
  rig.traverse(function (object) { if (object.isMesh) meshes.push(object); });
  const hasMesh = function (name) { return meshes.some(function (mesh) { return mesh.name === name; }); };
  const keep = new Set(["Body", "Hair"]);
  if (hasMesh("Outfit_formal")) {
    keep.add("Outfit_formal");
    keep.add("Skin_formal");
  } else if (hasMesh("Outfit_original")) {
    keep.add("Outfit_original");
    keep.add("Skin_original");
  } else {
    keep.add("Trousers");
    keep.add("Shoes");
    keep.add("Top_shirt");
    keep.add("Skin_shirt");
  }
  meshes.forEach(function (mesh) {
    if (!keep.has(mesh.name)) {
      mesh.removeFromParent();
      return;
    }
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    if (/^Hair/.test(mesh.name) && mesh.material) {
      mesh.material.transparent = false;
      mesh.material.alphaTest = 0.38;
      mesh.material.side = THREE.DoubleSide;
      mesh.material.depthWrite = true;
    }
  });
  holder.add(rig);

  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.56), contactMaterial);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.012;
  holder.add(shadow);

  const mixer = new THREE.AnimationMixer(rig);
  const makeAction = function(name) {
    const original=THREE.AnimationClip.findByName(gltf.animations||[],name);
    if(!original)return null;
    const clip=original.clone();
    // Holder owns world locomotion; remove drift from horizontal hip motion.
    clip.tracks.forEach(track=>{
      if(!/Hips.*\.position$/i.test(track.name)||track.getValueSize()!==3)return;
      const values=track.values,n=track.times.length;
      for(const axis of [0,2]){
        const first=values[axis],last=values[(n-1)*3+axis];
        for(let i=0;i<n;i++)values[i*3+axis]-=(last-first)*(track.times[i]-track.times[0])/Math.max(1e-6,track.times[n-1]-track.times[0]);
      }
    });
    return mixer.clipAction(clip).play();
  };
  const idle=makeAction("Idle"),walk=makeAction("Walk")||idle;
  if(idle)idle.setEffectiveWeight(1);
  if(walk&&walk!==idle)walk.setEffectiveWeight(0);
  initVisitor(holder,person,mixer,walk,idle,null);
}
Promise.allSettled(PARK_PEOPLE.map(person=>loader.loadAsync(AVATAR_ROOT+person.file+".crowd.glb"))).then(results=>{
  results.forEach((result,i)=>{
    const person=PARK_PEOPLE[i];
    if(result.status==="fulfilled")createParkVisitor(person,result.value);
    else {
      console.warn("Visitor model failed",person.file,result.reason);
      const g=new THREE.Group();
      const body=new THREE.Mesh(new THREE.CapsuleGeometry(0.16,0.62,6,12),new THREE.MeshStandardMaterial({color:0x3c4a55}));
      body.position.y=0.72;g.add(body);
      const head=new THREE.Mesh(new THREE.SphereGeometry(0.13,16,12),new THREE.MeshStandardMaterial({color:0xd9b79c}));
      head.position.y=1.28;g.add(head);
      initVisitor(g,person,null,null,null,null);
    }
  });
});


/* ------------------------------------------------------------------ *
 *  Камеры, орбита и прогулка
 * ------------------------------------------------------------------ */

const CAMERAS = {
  plan: {pos:new THREE.Vector3(7.6,29,11.81),target:new THREE.Vector3(7.6,0,11.8)},
  overview: { pos: new THREE.Vector3(5.4, 3.1, 22.6), target: new THREE.Vector3(9.6, 0.6, 6.2) },
  transport: { pos: new THREE.Vector3(7.8, 2.1, 20.2), target: new THREE.Vector3(7.8, 0.9, 14.6) },
  naukograds: { pos: new THREE.Vector3(7.2, 2.0, 15.0), target: new THREE.Vector3(3.4, 0.9, 18.6) },
  ring: { pos: new THREE.Vector3(9.8, 2.0, 10.4), target: new THREE.Vector3(9.4, 0.8, 4.3) },
  visitor: { pos: new THREE.Vector3(5.2, 1.7, 22.4), target: new THREE.Vector3(8.6, 1.15, 11.6) }
};

function presetOrbit(preset) {
  const dir = preset.pos.clone().sub(preset.target);
  return {
    center: preset.target.clone(),
    radius: dir.length(),
    theta: Math.atan2(dir.x, dir.z),
    phi: Math.acos(Math.max(-1, Math.min(1, dir.y / Math.max(0.0001, dir.length()))))
  };
}

let hashName="";
try {hashName=decodeURIComponent((location.hash||"").replace(/^#/,""));} catch (_) {}
let sharedState=null;
try {sharedState=JSON.parse(hashName);} catch (_) {}
const initialCameraName=CAMERAS[hashName]?hashName:CAMERAS[sharedState?.camera]?sharedState.camera:CAMERAS[sharedState?.zone]?sharedState.zone:"overview";

const view = {
  target: CAMERAS[initialCameraName].target.clone(),
  position: CAMERAS[initialCameraName].pos.clone(),
  anim: null
};

function applyCamera() {
  camera.position.copy(view.position);
  camera.lookAt(view.target);
}
applyCamera();

function moveCamera(name) {
  if(walk.active) setWalk(false,false);
  const preset = CAMERAS[name] || CAMERAS.overview;
  currentCamera=CAMERAS[name]?name:"overview";
  document.querySelectorAll("[data-camera]").forEach(b=>{const active=b.dataset.camera===currentCamera;b.classList.toggle("is-active",active);b.setAttribute("aria-pressed",String(active));});
  window.dispatchEvent(new CustomEvent("camera:change",{detail:{camera:currentCamera}}));
  ceiling.visible=currentCamera!=="plan";
  stripLight.visible=currentCamera!=="plan";
  if(currentCamera==="plan") preset.pos.y=Math.max(29,18/Math.max(.35,camera.aspect));
  view.anim = {
    fromPos: camera.position.clone(),
    toPos: preset.pos.clone(),
    fromTarget: camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(Math.max(1,camera.position.distanceTo(view.target))).add(camera.position),
    toTarget: preset.target.clone(),
    preset: preset,
    t: 0
  };
  view.target.copy(view.anim.fromTarget);
}

let currentCamera=initialCameraName;
const initialOrbit = presetOrbit(CAMERAS[initialCameraName]);
const orbit = {
  dragging: false,
  lastX: 0,
  lastY: 0,
  theta: initialOrbit.theta,
  phi: initialOrbit.phi,
  radius: initialOrbit.radius,
  center: initialOrbit.center.clone()
};
document.querySelectorAll("[data-camera]").forEach(function (button) {
  button.classList.toggle("is-active", button.dataset.camera === initialCameraName);
  button.setAttribute("aria-pressed",String(button.dataset.camera===initialCameraName));
});

function updateOrbit() {
  orbit.position ||= new THREE.Vector3();
  orbit.position.set(
    orbit.center.x + orbit.radius * Math.sin(orbit.phi) * Math.sin(orbit.theta),
    orbit.center.y + orbit.radius * Math.cos(orbit.phi),
    orbit.center.z + orbit.radius * Math.sin(orbit.phi) * Math.cos(orbit.theta)
  );
}

let walk = {
  active: false,
  yaw: -0.9,
  pitch: -0.02,
  pos: new THREE.Vector3(5.2, 1.65, 22.4),
  keys: new Set(),
  dragging: false
};

let pointerStart=null, suppressClick=false;
const activePointers=new Map();
let pinchDistance=0;
function zoomOrbit(factor) {
  if(walk.active)return;
  view.anim=null;
  orbit.radius=Math.max(3,Math.min(65,orbit.radius*factor));
}
canvas.addEventListener("pointerdown",event=>{
  if(event.button!==0&&event.pointerType==="mouse")return;
  activePointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
  canvas.setPointerCapture?.(event.pointerId);
  if(activePointers.size===2){
    const [a,b]=[...activePointers.values()];pinchDistance=Math.hypot(a.x-b.x,a.y-b.y);suppressClick=true;return;
  }
  if(activePointers.size!==1)return;
  pointerStart={x:event.clientX,y:event.clientY};suppressClick=false;
  if(walk.active){walk.dragging=document.pointerLockElement!==canvas;walk.lastX=event.clientX;walk.lastY=event.clientY;}
  else {view.anim=null;const dir=camera.position.clone().sub(view.target);orbit.center.copy(view.target);orbit.radius=dir.length();orbit.theta=Math.atan2(dir.x,dir.z);orbit.phi=Math.acos(Math.max(-1,Math.min(1,dir.y/Math.max(.001,dir.length()))));orbit.dragging=true;orbit.lastX=event.clientX;orbit.lastY=event.clientY;}
});
function endPointer(event){
  activePointers.delete(event.pointerId);orbit.dragging=false;walk.dragging=false;pinchDistance=0;
}
canvas.addEventListener("pointerup",endPointer);
canvas.addEventListener("pointercancel",endPointer);
canvas.addEventListener("lostpointercapture",endPointer);
canvas.addEventListener("pointermove",event=>{
  if(!activePointers.has(event.pointerId))return;
  activePointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
  if(activePointers.size===2){
    const [a,b]=[...activePointers.values()];const d=Math.hypot(a.x-b.x,a.y-b.y);
    if(pinchDistance>0&&d>0)zoomOrbit(pinchDistance/d);
    pinchDistance=d;suppressClick=true;return;
  }
  if(pointerStart&&Math.hypot(event.clientX-pointerStart.x,event.clientY-pointerStart.y)>5)suppressClick=true;
  if(walk.active&&walk.dragging){
    walk.yaw-= (event.clientX-walk.lastX)*.004;
    walk.pitch=Math.max(-1.1,Math.min(1.1,walk.pitch-(event.clientY-walk.lastY)*.003));
    walk.lastX=event.clientX;walk.lastY=event.clientY;
  } else if(orbit.dragging){
    orbit.theta-=(event.clientX-orbit.lastX)*.005;
    orbit.phi=Math.max(.035,Math.min(1.5,orbit.phi+(event.clientY-orbit.lastY)*.004));
    orbit.lastX=event.clientX;orbit.lastY=event.clientY;
  }
});
canvas.addEventListener("wheel",event=>{if(walk.active)return;event.preventDefault();zoomOrbit(Math.exp(event.deltaY*.0012));},{passive:false});
document.querySelectorAll("[data-camera]").forEach(function (button) {
  button.addEventListener("click", function () { moveCamera(button.dataset.camera); });
});

const walkButton = document.getElementById("walkMode");
const walkHint = document.getElementById("walkHint");
const pads = Array.from(document.querySelectorAll(".walk-pad [data-move]"));

function clearWalkKeys(){walk.keys.clear();walk.dragging=false;}
function setWalk(active,returnToOverview=true) {
  walk.active=active;clearWalkKeys();view.anim=null;
  if(shell)shell.dataset.walking=String(active);
  if(walkButton){walkButton.setAttribute("aria-pressed",String(active));walkButton.classList.toggle("is-active",active);}
  if(active){
    ceiling.visible=true;stripLight.visible=true;
    document.querySelectorAll("[data-camera]").forEach(b=>{b.classList.remove("is-active");b.setAttribute("aria-pressed","false");});
    const p=nearest(5.2,22.4);walk.pos.set(p.x,1.65,p.z);walk.yaw=-.9;walk.pitch=-.02;
    if(!mobileGPU&&canvas.requestPointerLock) {try{const result=canvas.requestPointerLock();result?.catch?.(()=>{});}catch(_){}}
  }else{
    if(document.pointerLockElement===canvas)document.exitPointerLock?.();
    if(returnToOverview)moveCamera("overview");
  }
}
if(walkButton)walkButton.addEventListener("click",()=>setWalk(!walk.active));
document.addEventListener("mousemove",event=>{
  if(!walk.active||document.pointerLockElement!==canvas)return;
  walk.yaw-=event.movementX*.0022;walk.pitch=Math.max(-1.2,Math.min(1.2,walk.pitch-event.movementY*.002));
});
document.addEventListener("pointerlockchange",()=>{clearWalkKeys();if(!document.pointerLockElement)walk.dragging=false;});
const keyMap={forward:"KeyW",back:"KeyS",left:"KeyA",right:"KeyD"};
pads.forEach(pad=>{
  const key=keyMap[pad.dataset.move];
  pad.addEventListener("pointerdown",event=>{if(!walk.active)return;event.preventDefault();pad.setPointerCapture?.(event.pointerId);walk.keys.add(key);});
  for(const name of ["pointerup","pointercancel","lostpointercapture"])pad.addEventListener(name,()=>walk.keys.delete(key));
});
const motionKeys=new Set(["KeyW","KeyA","KeyS","KeyD","ArrowUp","ArrowDown","ArrowLeft","ArrowRight","ShiftLeft","ShiftRight"]);
window.addEventListener("keydown",event=>{
  if(!walk.active||event.target?.matches?.("input,textarea,select,[contenteditable=true]"))return;
  if(event.code==="Escape"){setWalk(false);return;}
  if(motionKeys.has(event.code)){event.preventDefault();walk.keys.add(event.code);}
});
window.addEventListener("keyup",event=>walk.keys.delete(event.code));
window.addEventListener("blur",clearWalkKeys);
document.addEventListener("visibilitychange",clearWalkKeys);
function moveWalk(dt){
  const forward=(walk.keys.has("KeyW")||walk.keys.has("ArrowUp")?1:0)-(walk.keys.has("KeyS")||walk.keys.has("ArrowDown")?1:0);
  const lateral=(walk.keys.has("KeyD")||walk.keys.has("ArrowRight")?1:0)-(walk.keys.has("KeyA")||walk.keys.has("ArrowLeft")?1:0);
  const magnitude=Math.hypot(forward,lateral);
  if(!magnitude)return;
  const speed=(walk.keys.has("ShiftLeft")||walk.keys.has("ShiftRight")?3.5:1.75)*dt/magnitude;
  const dx=(-Math.sin(walk.yaw)*forward+Math.cos(walk.yaw)*lateral)*speed;
  const dz=(-Math.cos(walk.yaw)*forward-Math.sin(walk.yaw)*lateral)*speed;
  const a={x:walk.pos.x,z:walk.pos.z},b={x:a.x+dx,z:a.z+dz};
  if(clearSegment(a,b)){walk.pos.x=b.x;walk.pos.z=b.z;return;}
  for(const q of [{x:a.x+dx,z:a.z},{x:a.x,z:a.z+dz}]){
    const from={x:walk.pos.x,z:walk.pos.z};
    if(clearSegment(from,q)){walk.pos.x=q.x;walk.pos.z=q.z;break;}
  }
}
const fullscreenButton=document.getElementById("viewerFullscreen");
let fallbackFullscreen=false;
function syncFullscreen(){
  const active=document.fullscreenElement===shell||fallbackFullscreen;
  fullscreenButton?.setAttribute("aria-pressed",String(active));
  if(fullscreenButton)fullscreenButton.textContent=active?"Выйти из экрана":"На весь экран";
}
function setFallback(active){fallbackFullscreen=active;shell.classList.toggle("is-fullscreen-fallback",active);document.body.classList.toggle("viewer-fallback-active",active);syncFullscreen();resize();}
if(fullscreenButton&&shell){
  fullscreenButton.addEventListener("click",async()=>{
    if(fallbackFullscreen){setFallback(false);return;}
    if(document.fullscreenElement){await document.exitFullscreen?.();return;}
    try {if(!shell.requestFullscreen)throw Error("unsupported");await shell.requestFullscreen();}
    catch(_){setFallback(true);}
    syncFullscreen();
  });
  document.addEventListener("fullscreenchange",()=>{syncFullscreen();resize();});
  window.addEventListener("keydown",event=>{if(event.key==="Escape"&&fallbackFullscreen)setFallback(false);});
}
/* ------------------------------------------------------------------ *
 *  Рейкаст и подсветка
 * ------------------------------------------------------------------ */

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const clickables = [];
scene.traverse(function (object) {
  if (object.userData && object.userData.exhibitId) clickables.push(object);
});

const originalMaterials=new Map();
clickables.forEach(object=>{
  if(!object.isMesh||!object.material?.emissive)return;
  object.material=object.material.clone();
  originalMaterials.set(object,{color:object.material.emissive.clone(),intensity:object.material.emissiveIntensity});
});
function highlight(id) {
  originalMaterials.forEach((base,object)=>{
    object.material.emissive.copy(base.color);object.material.emissiveIntensity=base.intensity;
    if(object.userData.exhibitId===id){
      object.material.emissive.lerp(new THREE.Color(0xff9a55),.28);
      object.material.emissiveIntensity=Math.max(base.intensity,.55);
    }
  });
}
canvas.addEventListener("click", function (event) {
  if(suppressClick||walk.active)return;
  const rect = canvas.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(clickables, false);
  if (hits.length) {
    document.dispatchEvent(new CustomEvent("exhibit:select", { detail: { id: hits[0].object.userData.exhibitId } }));
  }
});

document.addEventListener("exhibit:focus", function (event) {
  if (event.detail && event.detail.id) highlight(event.detail.id);
});

document.addEventListener("zone:change", function (event) {
  const zone = event.detail && event.detail.zone;
  if (zone === "transport") moveCamera("transport");
  else if (zone === "naukograds") moveCamera("naukograds");
  else if (zone === "ring") moveCamera("ring");
});

/* ------------------------------------------------------------------ *
 *  Анимация
 * ------------------------------------------------------------------ */

let transportPhase = 0;
let lastScreen = 0;
let last = performance.now();

function resize() {
  const w = canvas.clientWidth || (shell ? shell.clientWidth : 0);
  const h = canvas.clientHeight || (shell ? shell.clientHeight : 0);
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener("resize", resize);
if(window.ResizeObserver)new ResizeObserver(resize).observe(canvas);
let inView=true;
if(window.IntersectionObserver)new IntersectionObserver(entries=>{inView=entries[0].isIntersecting;last=performance.now();},{threshold:.01}).observe(canvas);
const pauseButton=document.getElementById("pauseMotion");
let motionPaused=matchMedia("(prefers-reduced-motion: reduce)").matches;
function syncPause(){if(pauseButton){pauseButton.setAttribute("aria-pressed",String(motionPaused));pauseButton.textContent=motionPaused?"Продолжить движение":"Пауза движения";}}
pauseButton?.addEventListener("click",()=>{motionPaused=!motionPaused;syncPause();});
syncPause();

function animate(now) {
  const dt = Math.max(0,Math.min(0.05,(now-last)/1000));
  last=now;
  if(document.hidden||!inView){requestAnimationFrame(animate);return;}

  if (view.anim) {
    view.anim.t = Math.min(1, view.anim.t + dt * 1.05);
    const ease = 1 - Math.pow(1 - view.anim.t, 3);
    view.position.lerpVectors(view.anim.fromPos, view.anim.toPos, ease);
    view.target.lerpVectors(view.anim.fromTarget, view.anim.toTarget, ease);
    applyCamera();
    if (view.anim.t >= 1) {
      const orbitTo = presetOrbit(view.anim.preset);
      orbit.center.copy(orbitTo.center);
      orbit.radius = orbitTo.radius;
      orbit.theta = orbitTo.theta;
      orbit.phi = orbitTo.phi;
      view.anim = null;
      updateOrbit();
      camera.position.copy(orbit.position);
      camera.lookAt(orbit.center);
    }
  } else if (walk.active) {
    moveWalk(dt);
    camera.position.set(walk.pos.x, walk.pos.y, walk.pos.z);
    camera.rotation.order = "YXZ";
    camera.rotation.set(walk.pitch, walk.yaw, 0);
  } else {
    updateOrbit();
    view.position.copy(orbit.position);
    view.target.copy(orbit.center);
    camera.position.copy(orbit.position);
    camera.lookAt(orbit.center);
  }

  if(!motionPaused) {
  visitors.forEach(v => updateVisitor(v, dt));

  if (now - lastScreen > 2200) {
    lastScreen = now;
    transportPhase += 1;
    paintTransportStrip(transportPhase * 0.55);
  }

  rotor.rotation.z += dt * 1.5;
  atom.rotation.y += dt * 0.4;
  nitya.rotation.y += dt * 0.25;
  drone.rotation.y += dt * 0.6;
  }

  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

resize();
if (shell) shell.dataset.viewerState = "ready";
const loading = document.getElementById("viewerLoading");
if (loading) loading.style.display = "none";

if(initialCameraName==="plan"){ceiling.visible=false;stripLight.visible=false;CAMERAS.plan.pos.y=Math.max(29,18/Math.max(.35,camera.aspect));view.position.copy(CAMERAS.plan.pos);orbit.radius=presetOrbit(CAMERAS.plan).radius;}
updateOrbit();
applyCamera();
if(sharedState?.exhibitId)highlight(sharedState.exhibitId);
requestAnimationFrame(animate);













