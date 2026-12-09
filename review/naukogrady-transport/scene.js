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

const renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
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
keyLight.shadow.mapSize.set(2048, 2048);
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
  new THREE.MeshStandardMaterial({ map: canvasTexture(floorTexture(), [3, 3]), color: 0xffffff, roughness: 0.9, metalness: 0.04 })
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
goldScreen.userData.exhibitId = "context-ring";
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
lavraBody.userData.exhibitId = "context-lavra";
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
  bell.userData.exhibitId = "context-ring";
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

/* маршрут посетителя — замкнутая петля вокруг транспортного модуля */
const routePoints = [
  new THREE.Vector3(6.0, 0, 22.4),
  new THREE.Vector3(9.4, 0, 21.2),
  new THREE.Vector3(12.9, 0, 17.2),
  new THREE.Vector3(13.0, 0, 12.0),
  new THREE.Vector3(11.2, 0, 8.2),
  new THREE.Vector3(8.8, 0, 5.0),
  new THREE.Vector3(6.0, 0, 6.8),
  new THREE.Vector3(3.8, 0, 10.2),
  new THREE.Vector3(3.3, 0, 13.9),
  new THREE.Vector3(6.6, 0, 16.4)
];
const routeCurve = new THREE.CatmullRomCurve3(routePoints, true);
routeCurve.arcLengthDivisions = 640;
const routeGeo = new THREE.BufferGeometry().setFromPoints(routeCurve.getPoints(320));
const routeLine = new THREE.Line(routeGeo, new THREE.LineDashedMaterial({ color: 0xd8503c, dashSize: 0.26, gapSize: 0.2 }));
routeLine.computeLineDistances();
routeLine.position.y = 0.045;
scene.add(routeLine);

/* посетители: аватары из «Парка впечатлений» (crowd) с поведением парка:
   идут по свободным коридорам, останавливаются у экспоната, смотрят и фотографируют */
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
  { file: "daniel", speed: 0.86, start: 2 },
  { file: "olivia", speed: 0.98, start: 4 },
  { file: "marcus", speed: 0.88, start: 7 }
];
const AVATAR_ROOT = "./assets/models/park/";

/* петля обхода: свободные коридоры вокруг модуля, с точками остановки */
const LOOP = [
  { x: 7.6, z: 12.4, poi: { look: [7.8, 14.6], kind: "photo" } },
  { x: 13.6, z: 11.8, poi: { look: [15.2, 11.8], kind: "look" } },
  { x: 9.4, z: 6.6, poi: { look: [9.4, 4.3], kind: "photo" } },
  { x: 14.2, z: 10.6 },
  { x: 14.2, z: 16.8 },
  { x: 8.4, z: 19.8 },
  { x: 7.4, z: 22.0 },
  { x: 6.6, z: 18.6, poi: { look: [3.4, 18.6], kind: "photo" } },
  { x: 6.6, z: 16.4 },
  { x: 3.2, z: 16.4 },
  { x: 3.2, z: 12.6 }
];

/* прямоугольники объектов: сквозь них не ходим */
const OBSTACLES = [
  { x0: 3.6, x1: 12.0, z0: 13.3, z1: 15.9 },   /* модуль «Транспортная инфраструктура» */
  { x0: 1.3, x1: 5.5, z0: 16.8, z1: 20.4 },     /* площадка «Наукограды» */
  { x0: 1.3, x1: 3.5, z0: 20.7, z1: 22.9 },     /* «Моя поликлиника» */
  { x0: 12.3, x1: 13.5, z0: 10.0, z1: 11.2 },   /* «Нитя» */
  { x0: 11.6, x1: 13.6, z0: 6.3, z1: 8.5 },     /* TORUM 785 */
  { x0: 3.4, x1: 6.6, z0: 6.5, z1: 9.7 }        /* лавра */
];
const AVATAR_RADIUS = 0.28;

/* точки маршрута, попавшие в препятствие, помечаем и обходим при выборе */
LOOP.forEach(function (node) {
  node.blocked = blockedAt(node.x, node.z) || !pointInHall(node.x, node.z);
});


function pointInHall(x, z) {
  let inside = false;
  for (let i = 0, j = HALL.length - 1; i < HALL.length; j = i, i += 1) {
    const xi = HALL[i][0], zi = HALL[i][1];
    const xj = HALL[j][0], zj = HALL[j][1];
    const intersect = ((zi > z) !== (zj > z)) && (x < ((xj - xi) * (z - zi)) / ((zj - zi) || 1e-9) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

function blockedAt(x, z) {
  for (const box of OBSTACLES) {
    if (x > box.x0 - AVATAR_RADIUS && x < box.x1 + AVATAR_RADIUS &&
        z > box.z0 - AVATAR_RADIUS && z < box.z1 + AVATAR_RADIUS) return true;
  }
  return false;
}

const visitors = [];
const fallbackVisitors = [];

function makeFallbackVisitor(color) {
  const g = new THREE.Group();
  const bodyMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.62, 6, 12), new THREE.MeshStandardMaterial({ color: color, roughness: 0.65 }));
  bodyMesh.position.y = 0.72;
  g.add(bodyMesh);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), new THREE.MeshStandardMaterial({ color: 0xd9b79c, roughness: 0.6 }));
  head.position.y = 1.28;
  g.add(head);
  scene.add(g);
  return { mesh: g, t: 0, speed: 0.7 };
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
  const clip = function (name) { return THREE.AnimationClip.findByName(gltf.animations || [], name); };
  const actions = {};
  ["Idle", "Walk", "Wave", "Talk"].forEach(function (name) {
    const found = clip(name);
    if (found) actions[name] = mixer.clipAction(found);
  });
  const idle = actions.Idle || actions.Talk;
  const walk = actions.Walk || actions.Idle;
  const wave = actions.Wave || actions.Talk || actions.Idle;
  const talk = actions.Talk || actions.Idle;
  [walk, idle, wave, talk].forEach(function (action) {
    if (action) { action.enabled = true; action.setEffectiveWeight(0); action.play(); }
  });
  function play(action) {
    if (!action) return;
    ["Idle", "Walk", "Wave", "Talk"].forEach(function (name) { if (actions[name]) actions[name].setEffectiveWeight(0); });
    action.setEffectiveWeight(1);
  }

  const node = LOOP[person.start % LOOP.length];
  const index = person.start % LOOP.length;
  const actor = {
    holder: holder,
    mixer: mixer,
    play: play,
    walk: walk,
    idle: idle,
    wave: wave,
    talk: talk,
    x: node.x,
    z: node.z,
    yaw: 0,
    speed: person.speed,
    index: (index + 1) % LOOP.length,
    state: "walk",
    timer: 0,
    waveDone: false,
    look: null,
    phase: person.start * 0.17
  };
  holder.position.set(actor.x, 0, actor.z);
  scene.add(holder);
  play(walk);
  visitors.push(actor);
}

Promise.all(PARK_PEOPLE.map(function (person) {
  return loader.loadAsync(AVATAR_ROOT + person.file + ".crowd.glb").then(function (gltf) {
    return { person: person, gltf: gltf };
  });
})).then(function (loaded) {
  loaded.forEach(function (entry) { createParkVisitor(entry.person, entry.gltf); });
  fallbackVisitors.forEach(function (fallback) { fallback.mesh.visible = false; });
}).catch(function (err) {
  fallbackVisitors.forEach(function (fallback) { fallback.mesh.visible = true; });
  const debugLabel = document.getElementById("viewerLoading");
  if (debugLabel) {
    debugLabel.style.display = "block";
    debugLabel.textContent = "VISITORS ERROR: " + (err && err.message ? err.message : err);
  }
});

fallbackVisitors.push(makeFallbackVisitor(0x3c4a55));
fallbackVisitors.push(makeFallbackVisitor(0x5a4a3c));

/* ------------------------------------------------------------------ *
 *  Камеры, орбита и прогулка
 * ------------------------------------------------------------------ */

const CAMERAS = {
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

const hashName = decodeURIComponent((location.hash || "").replace(/^#/, ""));
const initialCameraName = CAMERAS[hashName] ? hashName : "overview";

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
  const preset = CAMERAS[name] || CAMERAS.overview;
  view.anim = {
    fromPos: camera.position.clone(),
    toPos: preset.pos.clone(),
    fromTarget: (view.anim ? view.anim.toTarget : view.target).clone(),
    toTarget: preset.target.clone(),
    preset: preset,
    t: 0
  };
  view.target.copy(view.anim.fromTarget);
}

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
});

function updateOrbit() {
  orbit.position = new THREE.Vector3(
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

canvas.addEventListener("pointerdown", function (event) {
  if (walk.active) {
    walk.dragging = true;
    walk.lastX = event.clientX;
    walk.lastY = event.clientY;
    return;
  }
  orbit.dragging = true;
  orbit.lastX = event.clientX;
  orbit.lastY = event.clientY;
});

window.addEventListener("pointerup", function () {
  orbit.dragging = false;
  walk.dragging = false;
});

window.addEventListener("pointermove", function (event) {
  if (walk.active && walk.dragging) {
    walk.yaw -= (event.clientX - walk.lastX) * 0.004;
    walk.pitch = Math.max(-1.1, Math.min(1.1, walk.pitch - (event.clientY - walk.lastY) * 0.003));
    walk.lastX = event.clientX;
    walk.lastY = event.clientY;
    return;
  }
  if (orbit.dragging) {
    orbit.theta -= (event.clientX - orbit.lastX) * 0.005;
    orbit.phi = Math.max(0.1, Math.min(1.45, orbit.phi + (event.clientY - orbit.lastY) * 0.004));
    orbit.lastX = event.clientX;
    orbit.lastY = event.clientY;
  }
});

canvas.addEventListener("wheel", function (event) {
  if (walk.active) return;
  event.preventDefault();
  orbit.radius = Math.max(4, Math.min(45, orbit.radius + event.deltaY * 0.02));
}, { passive: false });

document.querySelectorAll("[data-camera]").forEach(function (button) {
  button.addEventListener("click", function () { moveCamera(button.dataset.camera); });
});

const walkButton = document.getElementById("walkMode");
const walkHint = document.getElementById("walkHint");
const pads = Array.from(document.querySelectorAll(".walk-pad [data-move]"));

function setWalk(active) {
  walk.active = active;
  if (walkButton) {
    walkButton.setAttribute("aria-pressed", String(active));
    walkButton.classList.toggle("is-active", active);
  }
  if (walkHint) walkHint.classList.toggle("is-visible", active);
  if (active) {
    walk.pos.set(5.2, 1.65, 22.4);
    walk.yaw = -0.9;
    walk.pitch = -0.02;
    try { canvas.requestPointerLock(); } catch (error) { /* noop */ }
  } else {
    try { document.exitPointerLock(); } catch (error) { /* noop */ }
    moveCamera("overview");
  }
}

if (walkButton) walkButton.addEventListener("click", function () { setWalk(!walk.active); });

document.addEventListener("mousemove", function (event) {
  if (!walk.active || document.pointerLockElement !== canvas) return;
  walk.yaw -= event.movementX * 0.0022;
  walk.pitch = Math.max(-1.2, Math.min(1.2, walk.pitch - event.movementY * 0.002));
});

pads.forEach(function (pad) {
  const keyMap = { forward: "KeyW", back: "KeyS", left: "KeyA", right: "KeyD" };
  pad.addEventListener("pointerdown", function () { walk.keys.add(keyMap[pad.dataset.move]); });
  pad.addEventListener("pointerup", function () { walk.keys.delete(keyMap[pad.dataset.move]); });
  pad.addEventListener("pointerleave", function () { walk.keys.delete(keyMap[pad.dataset.move]); });
});

window.addEventListener("keydown", function (event) { if (walk.active) walk.keys.add(event.code); });
window.addEventListener("keyup", function (event) { walk.keys.delete(event.code); });

const fullscreenButton = document.getElementById("viewerFullscreen");
if (fullscreenButton && shell) {
  fullscreenButton.addEventListener("click", function () {
    if (!document.fullscreenElement) {
      shell.requestFullscreen().then(function () {
        fullscreenButton.setAttribute("aria-pressed", "true");
      }).catch(function () { /* noop */ });
    } else {
      document.exitFullscreen().then(function () {
        fullscreenButton.setAttribute("aria-pressed", "false");
      }).catch(function () { /* noop */ });
    }
  });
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

function highlight(id) {
  clickables.forEach(function (object) {
    if (object.material && object.material.emissive && object.material.emissiveIntensity !== undefined) {
      object.material.emissiveIntensity = Math.max(0, object.material.emissiveIntensity - 0.35);
    }
  });
  const targets = clickables.filter(function (object) { return object.userData.exhibitId === id; });
  targets.forEach(function (object) {
    if (object.material && object.material.emissive) {
      object.material.emissive.setHex(0xff9a55);
      object.material.emissiveIntensity = 0.9;
    }
  });
}

canvas.addEventListener("click", function (event) {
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

function animate(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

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
    const forward = new THREE.Vector3(Math.sin(walk.yaw), 0, Math.cos(walk.yaw));
    const right = new THREE.Vector3(Math.cos(walk.yaw), 0, -Math.sin(walk.yaw));
    const speed = (walk.keys.has("ShiftLeft") || walk.keys.has("ShiftRight") ? 4.8 : 2.7) * dt;
    const move = new THREE.Vector3();
    let moved = false;
    if (walk.keys.has("KeyW") || walk.keys.has("ArrowUp")) { move.add(forward); moved = true; }
    if (walk.keys.has("KeyS") || walk.keys.has("ArrowDown")) { move.sub(forward); moved = true; }
    if (walk.keys.has("KeyD") || walk.keys.has("ArrowRight")) { move.add(right); moved = true; }
    if (walk.keys.has("KeyA") || walk.keys.has("ArrowLeft")) { move.sub(right); moved = true; }
    if (moved) {
      move.normalize().multiplyScalar(speed);
      walk.pos.x = Math.max(0.6, Math.min(14.6, walk.pos.x + move.x));
      walk.pos.z = Math.max(0.6, Math.min(23.0, walk.pos.z + move.z));
    }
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

  visitors.forEach(function (v) {
    if (v.mixer) v.mixer.update(dt);
    const targetYawTo = function (tx, tz) {
      return Math.atan2(tx - v.x, tz - v.z);
    };
    if (v.state === "walk") {
      const node = LOOP[v.index];
      const dx = node.x - v.x;
      const dz = node.z - v.z;
      const distance = Math.hypot(dx, dz);
      if (distance < 0.14) {
        v.x = node.x;
        v.z = node.z;
        if (node.poi) {
          v.state = "stopped";
          v.look = node.poi.look;
          v.phases = node.poi.kind === "photo"
            ? [{ action: v.idle, duration: 2.0 }, { action: v.wave, duration: 2.4 }, { action: v.talk, duration: 2.2 }]
            : [{ action: v.idle, duration: 3.2 }, { action: v.talk, duration: 2.0 }];
          v.phaseIndex = 0;
          v.timer = v.phases[0].duration;
          v.play(v.phases[0].action);
        } else {
          v.index = (v.index + 1) % LOOP.length;
        }
      } else {
        const step = Math.min(v.speed * dt, distance);
        let nx = v.x + (dx / distance) * step;
        let nz = v.z + (dz / distance) * step;
        if (!pointInHall(nx, nz)) {
          /* за контур зала не выходим: шагаем к ближайшей точке коридора */
          const toward = v.safe || { x: v.x, z: v.z };
          nx = toward.x;
          nz = toward.z;
        }
        v.x = nx;
        v.z = nz;
        /* запоминаем последнюю точку внутри контура */
        if (pointInHall(v.x, v.z)) v.safe = { x: v.x, z: v.z };

        /* вахтдог: если к точке маршрута нет прогресса — переходим к следующей */
        const remaining = Math.hypot(node.x - v.x, node.z - v.z);
        if (v.lastRemaining !== undefined && remaining > v.lastRemaining - 0.0015) {
          v.stuck = (v.stuck || 0) + dt;
        } else {
          v.stuck = 0;
        }
        v.lastRemaining = remaining;
        if (v.stuck > 1.1) {
          v.index = (v.index + 1) % LOOP.length;
          v.stuck = 0;
          v.lastRemaining = undefined;
        }

        const desired = Math.atan2(dx, dz);
        let diff = ((desired - v.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        v.yaw += diff * Math.min(1, dt * 5);
        if (v.walk) v.play(v.walk);
      }
    } else if (v.state === "stopped") {
      if (v.look) {
        const desired = targetYawTo(v.look[0], v.look[1]);
        let diff = ((desired - v.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        v.yaw += diff * Math.min(1, dt * 4);
      }
      v.timer -= dt;
      if (v.timer <= 0) {
        v.phaseIndex += 1;
        if (v.phases && v.phaseIndex < v.phases.length) {
          v.timer = v.phases[v.phaseIndex].duration;
          v.play(v.phases[v.phaseIndex].action);
        } else {
          v.state = "walk";
          v.index = (v.index + 1) % LOOP.length;
          v.play(v.walk);
        }
      }
    }
    v.holder.position.set(v.x, 0, v.z);
    v.holder.rotation.y = v.yaw;
  });
  fallbackVisitors.forEach(function (v, i) {
    v.t = (v.t + v.speed * dt * 0.013 + (i === 0 ? 0.05 : 0.52)) % 1;
    const p = routeCurve.getPointAt(v.t);
    const tangent = routeCurve.getTangentAt(v.t);
    v.mesh.position.set(p.x, 0, p.z);
    v.mesh.rotation.y = Math.atan2(tangent.x, tangent.z);
  });

  if (now - lastScreen > 2200) {
    lastScreen = now;
    transportPhase += 1;
    paintTransportStrip(transportPhase * 0.55);
  }

  rotor.rotation.z += dt * 1.5;
  atom.rotation.y += dt * 0.4;
  nitya.rotation.y += dt * 0.25;
  drone.rotation.y += dt * 0.6;

  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

resize();
if (shell) shell.dataset.viewerState = "ready";
const loading = document.getElementById("viewerLoading");
if (loading) loading.style.display = "none";

updateOrbit();
applyCamera();
requestAnimationFrame(animate);











