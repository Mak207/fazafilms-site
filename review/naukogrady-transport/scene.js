import * as THREE from "three";
import { GLTFLoader } from "./assets/GLTFLoader.js";
import { MeshoptDecoder } from "./assets/meshopt_decoder.js";
import { clone as cloneSkeleton } from "./assets/SkeletonUtils.js";

/* ------------------------------------------------------------------ *
 *  ЦФО — зал «Центр и Черноземье»
 *  Галерея «Путешествие по России», зоны 3.1 «Транспортная
 *  инфраструктура» и 3.3 «Наукограды».
 *  Векторный контур 19.12.24 с метрической привязкой к DXF; высоты предварительные.
 * ------------------------------------------------------------------ */

const canvas = document.getElementById("exhibitionCanvas");
const shell = document.querySelector(".viewer-shell");

const HALL_H = 4.2;

/* контур зала в метрах: x — запад→восток, z — север→юг */
const HALL=[[20.4935,1.7403],[19.121,0.0],[5.1102,9.4787],[4.721,9.8966],[4.4866,10.2446],[4.2855,10.6821],[4.2112,10.9333],[4.1616,11.2053],[4.149,11.6988],[4.2111,12.0938],[4.3367,12.4759],[4.5244,12.8412],[4.7726,13.1854],[4.9891,13.4192],[5.4389,13.7833],[5.4389,17.6268],[0.0,17.6268],[0.0,31.8817],[11.6329,31.8817],[11.6441,28.7525],[11.7305,28.3632],[11.8942,28.0083],[12.126,27.6973],[12.4163,27.4393],[12.7558,27.2435],[13.135,27.1193],[13.5446,27.0758],[20.5412,27.0758],[20.5412,1.7403]];
const SOURCE_WALLS=[[[20.348,1.7486],[18.9677,0.0098],[16.1932,1.8882],[16.2995,2.0453],[18.9339,0.262],[20.206,1.8749],[20.206,13.6256],[16.2091,13.6256],[16.2091,13.8153],[20.206,13.8153],[20.206,26.906],[17.9925,26.906],[17.9925,27.0841],[20.3957,27.0841],[20.3957,1.7486]],[[11.3092,31.7508],[1.4103,31.7508],[1.4103,31.3715],[0.6261,31.3715],[0.6261,28.867],[0.2719,28.867],[0.2719,17.8248],[5.4831,17.8248],[5.4831,13.8153],[14.7926,13.8153],[14.7926,13.6256],[5.3626,13.6256],[5.121,13.4415],[4.763,13.0801],[4.5036,12.7154],[4.3187,12.3308],[4.2086,11.9278],[4.174,11.5076],[4.1947,11.2142],[4.2478,10.9429],[4.327,10.6944],[4.5375,10.268],[4.7749,9.9395],[5.0685,9.6402],[14.5397,3.2342],[14.4333,3.0771],[4.9647,9.487],[4.5756,9.905],[4.3412,10.2529],[4.1401,10.6905],[4.0658,10.9416],[4.0162,11.2137],[4.0036,11.7072],[4.0656,12.1021],[4.1913,12.4843],[4.3789,12.8495],[4.6271,13.1937],[4.8437,13.4275],[5.2934,13.7916],[5.2934,17.6351],[-0.1455,17.6351],[-0.1455,31.89],[11.4874,31.89],[11.4986,28.7609],[11.585,28.3715],[11.7488,28.0167],[11.9805,27.7057],[12.2708,27.4476],[12.6103,27.2519],[12.9895,27.1276],[13.3992,27.0842],[15.058,27.0842],[15.058,26.906],[13.1858,26.9166],[12.7784,26.9987],[12.4038,27.1549],[12.0705,27.3769],[11.787,27.6562],[11.5618,27.9846],[11.4033,28.3538],[11.32,28.7553]]];
const FP={"10":[[6.975,21.2665],[6.8185,21.2807],[6.6713,21.3216],[6.5357,21.3862],[6.527,21.3751],[6.3702,21.4194],[6.2034,21.4351],[5.981,21.4077],[5.7785,21.3302],[5.6024,21.2091],[5.4594,21.0512],[5.2969,20.6282],[4.978,20.0453],[4.5789,19.5312],[4.1109,19.0934],[3.5851,18.7397],[3.013,18.4776],[2.4058,18.3148],[1.987,18.2652],[1.4466,18.2749],[1.4466,25.8644],[1.7747,25.8794],[2.3254,25.8378],[2.905,25.7089],[3.271,25.5468],[3.8178,25.2052],[4.3413,24.7654],[4.8187,24.25],[5.4741,23.3345],[5.811,22.9744],[5.9943,22.848],[6.171,22.7984],[6.4138,22.83],[6.5676,22.8855],[6.7077,22.9655],[6.975,23.0095],[7.1749,22.9865],[7.3583,22.9209],[7.5201,22.8181],[7.6551,22.6831],[7.758,22.5213],[7.8235,22.3379],[7.8465,22.138],[7.8235,21.9382],[7.758,21.7547],[7.6551,21.5929],[7.5201,21.458],[7.3583,21.3551],[7.1749,21.2895]],"11":[[12.2508,23.4716],[12.0396,23.4574],[11.8371,23.416],[11.6451,23.3493],[11.4654,23.2591],[11.2999,23.1473],[11.1504,23.0158],[11.0188,22.8663],[10.9071,22.7008],[10.8169,22.5211],[10.7502,22.3291],[10.7088,22.1265],[10.6946,21.9154],[10.7088,21.7042],[10.7502,21.5016],[10.8169,21.3096],[10.9071,21.1299],[11.0188,20.9643],[11.1504,20.8149],[11.2999,20.6833],[11.4654,20.5715],[11.6451,20.4814],[11.8371,20.4146],[12.0396,20.3733],[12.2508,20.3591],[12.462,20.3733],[12.6645,20.4146],[12.8565,20.4814],[13.0362,20.5715],[13.2018,20.6833],[13.3512,20.8149],[13.4828,20.9643],[13.5945,21.1299],[13.6847,21.3096],[13.7514,21.5016],[13.7928,21.7042],[13.807,21.9154],[13.7928,22.1265],[13.7514,22.3291],[13.6847,22.5211],[13.5945,22.7008],[13.4828,22.8663],[13.3512,23.0158],[13.2018,23.1473],[13.0362,23.2591],[12.8565,23.3493],[12.6645,23.416],[12.462,23.4574]],"12":[[12.3892,27.1595],[12.2398,26.7916],[11.9062,26.2098],[11.6562,25.878],[11.4892,25.7014],[11.2888,25.5278],[10.907,25.2852],[10.5239,25.1275],[9.7836,24.9586],[9.1399,24.8888],[7.7418,24.9187],[4.4062,25.4197],[2.8902,25.7555],[1.5241,25.9073],[1.4103,31.7509],[11.314,31.7509],[11.3181,28.7686],[11.3824,28.4398],[11.5434,28.0298],[11.6745,27.8109],[11.8274,27.614],[12.1359,27.3259]],"13":[[17.0628,1.4008],[16.9267,1.7851],[16.8834,1.9964],[16.8659,2.2159],[16.8812,2.4401],[16.9364,2.6657],[17.0276,2.8674],[17.1419,3.0306],[17.6836,3.5212],[17.8035,3.6592],[17.9026,3.8256],[17.9735,4.0317],[18.0075,4.3588],[17.9292,5.0457],[17.7585,6.0049],[17.7853,6.1715],[17.905,6.4446],[18.3199,7.0917],[18.5663,7.6543],[18.6818,8.0665],[18.7761,8.7934],[18.8824,9.0721],[18.967,9.2198],[19.0956,9.3854],[19.2763,9.5465],[19.5233,9.6831],[19.7657,9.7544],[19.9846,9.7788],[20.2756,9.7615],[20.2882,1.8308],[18.9727,0.098]],"14":[[12.0098,11.058],[12.1518,11.2623],[12.3269,11.4026],[12.5789,11.488],[12.8577,11.4668],[13.0545,11.3793],[13.1481,11.3109],[15.9687,8.2246],[16.0919,7.9782],[16.1836,7.7368],[16.2442,7.5048],[16.2736,7.2862],[16.2721,7.0854],[16.2397,6.9064],[16.1764,6.7536],[16.0826,6.631],[15.878,6.4944],[15.6273,6.4286],[15.3722,6.4654],[15.19,6.5569],[15.096,6.631],[12.2899,8.2296],[12.1472,8.3337],[11.9895,8.4939],[11.8453,8.7179],[11.7536,8.9722],[11.7223,9.198],[11.7272,9.3766]],"15":[[8.8097,9.2112],[8.4299,9.2112],[7.9749,9.7172],[8.2026,10.0208],[8.3492,10.0208],[8.367,10.7417],[8.544,10.7923],[8.3416,11.0453],[8.582,11.8421],[8.329,12.386],[8.5061,12.7149],[8.6294,12.771],[8.8097,12.7898],[9.1006,12.386],[10.649,11.4937],[10.922,11.2603],[11.0991,10.7923],[11.2256,10.1346],[11.4532,9.9448],[11.4153,9.616],[10.7955,9.4389],[10.201,9.1101],[9.9101,8.6168],[9.5433,8.642]],"16":[[8.2026,11.3931],[8.1902,11.6077],[8.0953,12.0138],[7.916,12.3797],[7.6635,12.6944],[7.3488,12.947],[6.9828,13.1262],[6.5768,13.2211],[6.3622,13.2335],[6.1475,13.2211],[5.7415,13.1262],[5.3756,12.947],[5.0608,12.6944],[4.8083,12.3797],[4.6291,12.0138],[4.5342,11.6077],[4.5218,11.3931],[4.5342,11.1785],[4.6291,10.7724],[4.8083,10.4065],[5.0608,10.0918],[5.3756,9.8393],[5.7415,9.66],[6.1475,9.5651],[6.3622,9.5527],[6.5768,9.5651],[6.9828,9.66],[7.3488,9.8393],[7.6635,10.0918],[7.916,10.4065],[8.0953,10.7724],[8.1902,11.1785]],"19":[[14.1474,3.3929],[15.058,4.6801],[7.393,9.8684],[6.4413,8.6168]],"29":[[19.7127,2.0332],[19.6945,2.2367],[19.6419,2.4282],[19.5581,2.6046],[19.4465,2.7626],[19.31,2.8991],[19.152,3.0107],[18.9757,3.0945],[18.7841,3.1471],[18.5806,3.1653],[18.3772,3.1471],[18.1857,3.0945],[18.0093,3.0107],[17.8513,2.8991],[17.7149,2.7626],[17.6032,2.6046],[17.5195,2.4282],[17.4669,2.2367],[17.4487,2.0332],[17.4669,1.8297],[17.5195,1.6382],[17.6032,1.4618],[17.7149,1.3038],[17.8513,1.1674],[18.0093,1.0557],[18.1857,0.972],[18.3772,0.9194],[18.5806,0.9012],[18.7841,0.9194],[18.9757,0.972],[19.152,1.0557],[19.31,1.1674],[19.4465,1.3038],[19.5581,1.4618],[19.6419,1.6382],[19.6945,1.8297]],"30":[[19.3585,4.3289],[19.3585,8.4021],[19.2481,8.4514],[19.2027,8.5639],[19.2481,8.6763],[19.3585,8.7257],[19.3585,8.7711],[19.2481,8.8205],[19.2027,8.933],[19.2481,9.0454],[19.3585,9.0948],[19.3585,9.1402],[19.2481,9.1896],[19.2027,9.302],[19.2481,9.4145],[19.3585,9.4639],[19.3585,9.5275],[20.2059,9.5275],[20.2059,4.3289]],"34":[[18.3087,13.7268],[18.2771,13.4964],[18.2964,13.3281],[18.334,13.2208],[18.4011,13.1116],[18.6375,12.8794],[18.9232,12.6535],[18.9917,12.5631],[19.0457,12.3371],[19.0297,12.133],[18.9032,11.7156],[18.9198,11.4995],[19.0037,11.2928],[19.1435,11.1212],[19.2765,11.0315],[19.4264,10.9789],[19.9838,10.9244],[20.2692,10.9441],[20.2819,13.6509]],"38":[[5.8922,13.8406],[11.5122,13.8406],[11.7059,13.893],[11.8436,14.0307],[11.896,14.2244],[11.896,17.7067],[11.8436,17.9004],[11.7059,18.0381],[11.5122,18.0905],[5.8922,18.0905],[5.6985,18.0381],[5.5608,17.9004],[5.5084,17.7067],[5.5084,14.2244],[5.5608,14.0307],[5.6985,13.893]],"43":[[19.3459,17.2557],[18.993,17.2854],[18.5791,17.4072],[18.3524,17.5224],[18.1279,17.6843],[17.9166,17.9007],[17.7502,18.1456],[17.638,18.3899],[17.57,18.623],[17.5259,19.0126],[17.5179,22.1055],[17.5781,22.5207],[17.6567,22.7564],[17.7792,22.9986],[17.9545,23.2384],[18.165,23.4434],[18.385,23.5975],[18.6045,23.7078],[19.0022,23.8266],[19.3459,23.8582],[19.3459,23.1626],[19.039,23.0379],[18.8322,22.9002],[18.6249,22.6946],[18.4718,22.4625],[18.3779,22.2374],[18.3107,21.8751],[18.2904,18.9808],[18.3309,18.7861],[18.4197,18.567],[18.5743,18.3435],[18.7605,18.1742],[18.9495,18.0624],[19.3459,17.9514]],"57":[[10.5557,31.1817],[2.2066,31.1817],[2.0389,31.1546],[1.8932,31.0793],[1.7783,30.9644],[1.703,30.8187],[1.6759,30.651],[1.6759,27.5385],[1.703,27.3707],[1.7783,27.225],[1.8932,27.1101],[2.0389,27.0348],[2.2066,27.0077],[10.5557,27.0077],[10.7234,27.0348],[10.8691,27.1101],[10.984,27.225],[11.0593,27.3707],[11.0864,27.5385],[11.0864,30.651],[11.0593,30.8187],[10.984,30.9644],[10.8691,31.0793],[10.7234,31.1546]],"65":[[3.7414,22.1604],[3.7219,22.3541],[3.6659,22.5346],[3.5772,22.6979],[3.4598,22.8402],[3.3176,22.9576],[3.1543,23.0462],[2.9738,23.1022],[2.7801,23.1217],[2.5864,23.1022],[2.4059,23.0462],[2.2427,22.9576],[2.1004,22.8402],[1.983,22.6979],[1.8944,22.5346],[1.8384,22.3541],[1.8188,22.1604],[1.8384,21.9667],[1.8944,21.7862],[1.983,21.6229],[2.1004,21.4806],[2.2427,21.3633],[2.4059,21.2746],[2.5864,21.2186],[2.7801,21.1991],[2.9738,21.2186],[3.1543,21.2746],[3.3176,21.3633],[3.4598,21.4806],[3.5772,21.6229],[3.6659,21.7862],[3.7219,21.9667]],"69":[[13.9448,13.8041],[13.9448,14.8528],[12.8994,14.8528],[12.8994,14.7569],[12.3294,14.7569],[12.3294,16.1128],[12.1945,16.2082],[12.0897,16.3355],[12.0219,16.488],[11.9978,16.6592],[12.0219,16.8305],[12.0897,16.9831],[12.1945,17.1104],[12.3294,17.2057],[12.3294,18.2999],[11.3631,18.2999],[11.3631,18.6748],[12.3294,18.6748],[12.3294,19.3166],[12.8994,19.3166],[12.8994,17.2057],[13.0343,17.1104],[13.139,16.9831],[13.2068,16.8305],[13.2309,16.6593],[13.2068,16.488],[13.139,16.3355],[13.0343,16.2082],[12.8994,16.1128],[12.8994,15.2205],[13.9448,15.2205],[13.9448,15.8263],[14.3342,15.8263],[14.3342,13.8041]]};
const HALL_W=20.5412,HALL_D=31.8817;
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
renderer.toneMappingExposure = 1.12;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x111210);
scene.fog=new THREE.Fog(0x111210,52,105);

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

function seededRandom(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
function floorTexture(bump=false){
 const c=makeCanvas(1024,1024),ctx=c.getContext("2d"),rnd=seededRandom(18641);
 ctx.fillStyle=bump?"#888888":"#c5c2b9";ctx.fillRect(0,0,1024,1024);
 for(let y=0;y<4;y++)for(let x=0;x<4;x++){let v=Math.floor(185+rnd()*18);ctx.fillStyle=bump?"#909090":`rgb(${v+9},${v+6},${v-2})`;ctx.fillRect(x*256+2,y*256+2,252,252);}
 for(let i=0;i<18000;i++){ctx.globalAlpha=.16;ctx.fillStyle=bump?(i%4?"#bbb":"#555"):(i%7===0?"#807f78":i%3===0?"#9c9284":"#e7e4dc");ctx.beginPath();ctx.arc(rnd()*1024,rnd()*1024,.35+rnd()*1.5,0,Math.PI*2);ctx.fill();}
 ctx.globalAlpha=1;return c;
}
/* Окна макетов зданий */
function windowsTexture(seed) {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#b9b9ae";
  ctx.fillRect(0, 0, 256, 256);
  const cols = 6;
  const rows = 8;
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const lit = ((x * 7 + y * 5 + seed * 13) % 5) > 1;
      const px=18+x*37,py=14+y*29;
      ctx.fillStyle="#62666b";ctx.fillRect(px-2,py-2,26,19);
      const gr=ctx.createLinearGradient(px,py,px,py+15);gr.addColorStop(0,lit?"#fff0c8":"#677b8e");gr.addColorStop(1,lit?"#d4ba91":"#293f51");ctx.fillStyle=gr;ctx.fillRect(px,py,22,15);
      ctx.fillStyle="#d0d0c4";ctx.fillRect(px+10,py,1,15);ctx.fillRect(px,py+7,22,1);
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

// PBR reflection environment generated once, with no external assets.
const envScene=new THREE.Scene();envScene.background=new THREE.Color(0x626568);
function envPanel(w,h,x,y,z,rx,ry,rgb){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:new THREE.Color().setRGB(...rgb),side:THREE.DoubleSide}));m.position.set(x,y,z);m.rotation.set(rx,ry,0);envScene.add(m);}
envPanel(18,12,0,8,0,Math.PI/2,0,[3,2.8,2.5]);envPanel(9,8,-8,2,1,0,Math.PI/2,[1.55,1.72,1.9]);envPanel(7,9,7,3,-4,0,-Math.PI/2,[2.1,1.78,1.36]);
try{const pmrem=new THREE.PMREMGenerator(renderer);scene.environment=pmrem.fromScene(envScene,.06,.1,80).texture;scene.environmentIntensity=.30;pmrem.dispose();}catch(e){console.warn("Environment unavailable",e);}
envScene.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});
scene.add(new THREE.HemisphereLight(0xe4eeff,0x514b43,.42));
const keyLight=new THREE.DirectionalLight(0xfff1dc,.52);keyLight.position.set(8,19,24);keyLight.target.position.set(10,0,15);keyLight.castShadow=true;
keyLight.shadow.mapSize.set(mobileGPU?1024:2048,mobileGPU?1024:2048);Object.assign(keyLight.shadow.camera,{left:-22,right:22,top:25,bottom:-25,near:.5,far:65});keyLight.shadow.bias=-.00015;keyLight.shadow.normalBias=.026;keyLight.shadow.radius=3;scene.add(keyLight,keyLight.target);
const fillLight=new THREE.DirectionalLight(0xd6e8ff,.18);fillLight.position.set(-12,10,5);scene.add(fillLight);
function shapeFrom(points,ox=0,oz=0){const sh=new THREE.Shape();points.forEach(([x,z],i)=>{if(!i)sh.moveTo(x-ox,-(z-oz));else sh.lineTo(x-ox,-(z-oz));});sh.closePath();return sh;}
function flatGeometry(points){const geo=new THREE.ShapeGeometry(shapeFrom(points));geo.rotateX(-Math.PI/2);return geo;}
function extruded(points,height,material,ox=0,oz=0,bevel=0){const geo=new THREE.ExtrudeGeometry(shapeFrom(points,ox,oz),{depth:height,bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel,bevelSegments:2,steps:1});geo.rotateX(-Math.PI/2);const mesh=new THREE.Mesh(geo,material);mesh.castShadow=true;mesh.receiveShadow=true;return mesh;}
function roundedPoints(w,d,r){const p=[];for(const [x,z,start] of [[w/2-r,d/2-r,0],[-w/2+r,d/2-r,Math.PI/2],[-w/2+r,-d/2+r,Math.PI],[w/2-r,-d/2+r,Math.PI*1.5]])for(let i=0;i<=6;i++){const a=start+i*Math.PI/12;p.push([x+r*Math.cos(a),z+r*Math.sin(a)]);}return p;}
function roundBase(w,d,h,r,mat,y=0){const m=extruded(roundedPoints(w,d,r),h,mat,0,0,.008);m.position.y=y;return m;}
function box(w,h,d,mat,x=0,y=0,z=0){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;return m;}
const metalDark=new THREE.MeshStandardMaterial({color:0x242b31,roughness:.38,metalness:.64});
const satinWhite=new THREE.MeshStandardMaterial({color:0xe9e9e3,roughness:.4,metalness:.08});
const darkGlass=new THREE.MeshPhysicalMaterial({color:0x20323b,roughness:.15,metalness:.45,clearcoat:1,clearcoatRoughness:.1});
const aluminum=new THREE.MeshStandardMaterial({color:0xbfc4c6,roughness:.29,metalness:.8});
const hallGeometry=flatGeometry(HALL),positions=hallGeometry.attributes.position,uv=hallGeometry.attributes.uv;
for(let i=0;i<positions.count;i++)uv.setXY(i,positions.getX(i)/2.4,positions.getZ(i)/2.4);uv.needsUpdate=true;
const lmUv=new Float32Array(positions.count*2);for(let i=0;i<positions.count;i++){lmUv[i*2]=positions.getX(i)/HALL_W;lmUv[i*2+1]=positions.getZ(i)/HALL_D;}
hallGeometry.setAttribute("uv1",new THREE.BufferAttribute(lmUv,2));
const bumpMap=new THREE.CanvasTexture(floorTexture(true));bumpMap.wrapS=bumpMap.wrapT=THREE.RepeatWrapping;
const finishLoader=new THREE.TextureLoader();
const finishMaps=await Promise.allSettled(["concrete-color.jpg","concrete-normal.jpg","concrete-roughness.jpg"].map(name=>finishLoader.loadAsync("./assets/photoreal/"+name)));
const finishTextures=finishMaps.map((r,i)=>{
 if(r.status!=="fulfilled")return null;
 const t=r.value;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());t.colorSpace=i===0?THREE.SRGBColorSpace:THREE.NoColorSpace;return t;
});
const [concreteColor,concreteNormal,concreteRough]=finishTextures;

const floorFinish=new THREE.MeshPhysicalMaterial({color:0x777e85,map:concreteColor||canvasTexture(floorTexture(),[1,1]),normalMap:concreteNormal,normalScale:new THREE.Vector2(.36,.36),roughnessMap:concreteRough,roughness:.67,metalness:.025,clearcoat:.27,clearcoatRoughness:.30});
if(!concreteNormal){floorFinish.bumpMap=bumpMap;floorFinish.bumpScale=.007;}
const floor=new THREE.Mesh(hallGeometry,floorFinish);floor.name="Exhibition floor";floor.receiveShadow=true;scene.add(floor);

const ceiling=new THREE.Mesh(flatGeometry(HALL),new THREE.MeshStandardMaterial({color:0x202428,emissive:0x101419,emissiveIntensity:.06,roughness:.91,side:THREE.BackSide}));ceiling.position.y=HALL_H;scene.add(ceiling);
function wallFinishTexture(){
 const c=makeCanvas(512,1024),g=c.getContext("2d"),rnd=seededRandom(9127);
 g.fillStyle="#7a7c7c";g.fillRect(0,0,512,1024);
 const img=g.getImageData(0,0,512,1024);
 for(let i=0;i<img.data.length;i+=4){const d=(rnd()-.5)*8;img.data[i]+=d;img.data[i+1]+=d;img.data[i+2]+=d;}
 g.putImageData(img,0,0);g.fillStyle="#55595b";g.fillRect(0,0,3,1024);g.fillStyle="#888a8b";g.fillRect(3,0,1,1024);
 return canvasTexture(c,[1,1]);
}
const wallsGroup=new THREE.Group(),wallMaterial=new THREE.MeshStandardMaterial({color:0x656b71,map:wallFinishTexture(),roughness:.78,metalness:.025}),skirtMaterial=new THREE.MeshStandardMaterial({color:0x41464a,roughness:.52,metalness:.22});
SOURCE_WALLS.forEach(poly=>{const wall=extruded(poly,HALL_H-.12,wallMaterial);wall.position.y=.12;wall.castShadow=false;wallsGroup.add(wall);const skirt=extruded(poly,.12,skirtMaterial);skirt.castShadow=false;wallsGroup.add(skirt);});scene.add(wallsGroup);
const stripLight=new THREE.Group(),diffuser=new THREE.MeshStandardMaterial({color:0xffffff,emissive:0xfff0cc,emissiveIntensity:2,roughness:.45});
const fixtures=[[14.9,4.7],[10.5,8.2],[15.4,10.6],[8.8,16.2],[15.9,17.4],[4,21.6],[12.3,22.4],[17.5,23.6],[6.4,28.5]];
const spots=[];
const spotTargets=[[18.5,0,6.6],[10.75,0,6.6],[14.02,0,8.97],[8.7,.8,15.97],[18.4,1,16.9],[3.85,.7,22],[12.25,.8,21.92],[18.3,.5,21],[6.38,1,29.1]];
const ceilingTech=new THREE.Group();ceilingTech.name="Open technical ceiling";
fixtures.forEach(([x,z],i)=>{
 const length=i===3?4.8:3;
 const rail=box(length,.085,.075,metalDark,x,HALL_H-.13,z);rail.castShadow=false;stripLight.add(rail);
 for(const k of [-.38,.0,.38]){
  const lamp=new THREE.Mesh(new THREE.CylinderGeometry(.065,.092,.18,18),metalDark);lamp.position.set(x+length*k,HALL_H-.27,z);lamp.castShadow=false;stripLight.add(lamp);
  const lens=new THREE.Mesh(new THREE.CircleGeometry(.069,18),diffuser);lens.rotation.x=Math.PI/2;lens.position.set(x+length*k,HALL_H-.365,z);stripLight.add(lens);
 }
 const l=new THREE.SpotLight(i%3===0?0xffead1:0xf4f7ff,mobileGPU?105:145,17,Math.PI/4,.56,2);
 l.position.set(x,HALL_H-.32,z);l.target.position.set(...spotTargets[i]);
 if(!mobileGPU&&[3,5,6].includes(i)){
  l.castShadow=true;l.shadow.mapSize.set(1024,1024);l.shadow.bias=-.00015;l.shadow.normalBias=.018;l.shadow.radius=3;l.shadow.camera.near=.12;
 }
 spots.push(l);scene.add(l,l.target);
});scene.add(stripLight);
// Technical ceiling: clip the rows to the same polygon, no changes to the envelope.
function rowIntervals(z){
 const xs=[];
 for(let i=0,j=HALL.length-1;i<HALL.length;j=i++){const a=HALL[i],b=HALL[j];if((a[1]>z)!==(b[1]>z))xs.push(a[0]+(z-a[1])*(b[0]-a[0])/(b[1]-a[1]));}
 xs.sort((a,b)=>a-b);return xs.flatMap((x,i)=>i%2===0&&i+1<xs.length&&xs[i+1]-x>.5?[[x+.12,xs[i+1]-.12]]:[]);
}
const ceilingSteel=new THREE.MeshStandardMaterial({color:0x24272b,roughness:.54,metalness:.58});
for(let z=2.2;z<HALL_D;z+=2.35)for(const [a,b] of rowIntervals(z)){
 const length=b-a,mid=(a+b)/2;
 const beam=box(length,.16,.12,ceilingSteel,mid,HALL_H-.10,z);beam.castShadow=false;ceilingTech.add(beam);
 for(const k of [-1,1]){const flange=box(length,.025,.21,ceilingSteel,mid,HALL_H-.10+k*.085,z);flange.castShadow=false;ceilingTech.add(flange);}
}
scene.add(ceilingTech);
// Exhibit graphics are original, schematic content, not copied from the installed gallery.
const exhibitGraphicGroup=new THREE.Group();exhibitGraphicGroup.name="Illustrative exhibit graphics";
function graphicCanvas(kind){
 const c=makeCanvas(2048,768),ctx=c.getContext("2d");
 const science=kind==="science",accent=science?"#69d5bc":"#75bdf4";
 const gr=ctx.createLinearGradient(0,0,2048,768);gr.addColorStop(0,science?"#102b2b":"#101c30");gr.addColorStop(.58,"#1b303a");gr.addColorStop(1,"#17242b");ctx.fillStyle=gr;ctx.fillRect(0,0,2048,768);
 ctx.strokeStyle="rgba(176,207,222,.10)";ctx.lineWidth=1;
 for(let x=0;x<2048;x+=64){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,768);ctx.stroke();}
 for(let y=0;y<768;y+=64){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(2048,y);ctx.stroke();}
 ctx.fillStyle=accent;ctx.fillRect(62,60,8,90);ctx.font="600 30px Inter, Arial";ctx.fillText("ЦЕНТР И ЧЕРНОЗЕМЬЕ    /    "+(science?"3.3":"3.1"),95,90);
 ctx.font="700 84px Inter, Arial";ctx.fillStyle="#edf3f4";ctx.fillText(science?"НАУКОГРАДЫ":"ТРАНСПОРТ",92,196);
 ctx.font="400 34px Inter, Arial";ctx.fillStyle="#b6c8d0";ctx.fillText(science?"Города будущего · образование · технологии":"Инфраструктура · дороги · железные дороги · логистика",95,250);
 if(science){
  for(const [x,y,r] of [[420,470,140],[1010,482,124],[1600,478,130]]){ctx.strokeStyle="rgba(112,223,203,.35)";ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.stroke();for(let j=0;j<3;j++){ctx.save();ctx.translate(x,y);ctx.rotate(j*Math.PI/3);ctx.beginPath();ctx.ellipse(0,0,r*.86,r*.34,0,0,Math.PI*2);ctx.stroke();ctx.restore();}ctx.fillStyle=accent;ctx.beginPath();ctx.arc(x,y,13,0,Math.PI*2);ctx.fill();}
 }else{
  const paths=[[[95,490],[320,490],[530,360],[815,420],[1100,310],[1390,380],[1660,310],[1940,420]],[[95,580],[370,580],[590,510],[850,560],[1100,480],[1390,530],[1680,440],[1940,500]],[[95,390],[300,410],[570,300],[850,350],[1100,400],[1390,330],[1660,390],[1940,330]]];
  paths.forEach((path,i)=>{ctx.lineWidth=i===0?8:3;ctx.strokeStyle=i===0?"#78c5ff":i===1?"#c3dce6":"#75b5a4";ctx.setLineDash(i===2?[16,10]:[]);ctx.beginPath();path.forEach(([x,y],j)=>j?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();ctx.setLineDash([]);path.forEach(([x,y])=>{ctx.fillStyle="#1a354c";ctx.beginPath();ctx.arc(x,y,10,0,Math.PI*2);ctx.fill();ctx.strokeStyle=accent;ctx.lineWidth=3;ctx.stroke();});});
 }
 ctx.font="600 27px Inter, Arial";ctx.fillStyle="#d2e0e5";ctx.fillText(science?"КАМПУС":"МАГИСТРАЛИ",92,695);ctx.fillText(science?"ЛАБОРАТОРИИ":"УЗЛЫ И ТЕРМИНАЛЫ",770,695);ctx.fillText(science?"ГОРОДА":"СВЯЗЬ РЕГИОНОВ",1470,695);
 return canvasTexture(c);
}
function wallGraphic(kind,w,h,x,y,z,yaw){
 const holder=new THREE.Group();holder.position.set(x,y,z);holder.rotation.y=yaw;
 const frame=box(w+.045,h+.045,.032,metalDark,0,0,-.015);frame.castShadow=false;holder.add(frame);
 const tex=graphicCanvas(kind);
 const face=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({map:tex,emissiveMap:tex,emissive:0xffffff,emissiveIntensity:.42,roughness:.68,metalness:.01}));face.position.z=.004;holder.add(face);
 exhibitGraphicGroup.add(holder);
}
wallGraphic("transport",8.6,2.6,10.10,2.18,13.835,0);
wallGraphic("science",5.2,2.25,.285,2.19,22.0,Math.PI/2);
scene.add(exhibitGraphicGroup);
const sourceInlays=new THREE.Group();
for(const [id,color] of Object.entries({"10":0x536e67,"11":0x526e63,"12":0x657785,"13":0x9f896b,"14":0x81766e,"15":0x8c8179,"16":0x617b91,"29":0x739384,"34":0x89766b,"43":0x667c56,"57":0x657e94,"69":0x6a8290})){const m=new THREE.Mesh(flatGeometry(FP[id]),new THREE.MeshStandardMaterial({color,roughness:.8}));m.position.y=id==="57"?.013:.009;m.receiveShadow=true;m.material.roughness=.85;sourceInlays.add(m);}scene.add(sourceInlays);
const planOverlay=new THREE.Group();
for(const [id,color] of Object.entries({"10":0x4ea986,"11":0x4ea986,"19":0xc1a36b,"38":0x617b97,"43":0x8eaa56,"57":0x678fd0})){planOverlay.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(FP[id].map(([x,z])=>new THREE.Vector3(x,.027,z))),new THREE.LineBasicMaterial({color,transparent:true,opacity:.8})));}planOverlay.visible=false;scene.add(planOverlay);
/* ------------------------------------------------------------------ *
 *  Зона 2 «Золотое кольцо России» — диагональная панорама
 * ------------------------------------------------------------------ */

const goldGroup = new THREE.Group();
goldGroup.position.set(10.75,0,6.631);goldGroup.rotation.y=.595;
scene.add(goldGroup);

const goldBand = new THREE.Mesh(
  new THREE.BoxGeometry(9.28,1.05,1.42),
  new THREE.MeshStandardMaterial({ color: 0x3c4043, roughness: 0.65 })
);
goldBand.position.y=.54;goldBand.castShadow=true;goldBand.receiveShadow=true;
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
  new THREE.PlaneGeometry(9.08,.91),
  new THREE.MeshStandardMaterial({ map: goldTexture, emissive: 0xffffff, emissiveMap: goldTexture, emissiveIntensity: 1.05, roughness: 0.5 })
);
goldScreen.position.set(0,.57,.721);
goldScreen.userData.exhibitId = "ring-panorama";
goldGroup.add(goldScreen);goldGroup.add(box(9.28,.045,1.42,aluminum,0,1.085,0));

/* лавра — круглый макет у западного конца панорамы */
const lavra = new THREE.Group();
lavra.position.set(6.362,0,11.393);
const lavraBase = new THREE.Mesh(new THREE.CylinderGeometry(1.77,1.83,.18,64), new THREE.MeshStandardMaterial({ color: 0xcfc7b4, roughness: 0.85 }));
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
const goldMetal=new THREE.MeshPhysicalMaterial({color:0xc9a258,roughness:.24,metalness:.82,clearcoat:.26});
lavraDome.material=goldMetal;lavraDome.scale.y=1.35;lavraDome.position.y=1.23;
lavra.add(box(1.46,.11,1.46,metalDark,0,.98,0));
for(const [x,z] of [[-.43,-.43],[.43,-.43],[-.43,.43],[.43,.43]]){const t=new THREE.Mesh(new THREE.CylinderGeometry(.13,.15,.41,20),satinWhite);t.position.set(x,1.18,z);lavra.add(t);const d=new THREE.Mesh(new THREE.SphereGeometry(.21,24,16),goldMetal);d.scale.set(.84,1.12,.84);d.position.set(x,1.46,z);lavra.add(d);lavra.add(box(.026,.20,.026,goldMetal,x,1.78,z));lavra.add(box(.13,.025,.025,goldMetal,x,1.82,z));}
lavra.add(box(.035,.25,.035,goldMetal,0,1.97,0));lavra.add(box(.20,.03,.03,goldMetal,0,2.02,0));scene.add(lavra);

/* звонница — небольшие колоколообразные объёмы */
const bellRoots=[];
[-0.9, 0, 0.9].forEach(function (offset, i) {
  const bell = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16 + i * 0.03, 0.3 + i * 0.04, 0.7, 18),
    new THREE.MeshStandardMaterial({ color: 0xd8c59a, metalness: 0.5, roughness: 0.4 })
  );
  bell.position.set(14.02+offset,.6,8.97);bell.material.roughness=.29;bell.material.metalness=.83;bell.castShadow=true;
  bell.userData.exhibitId = "ring-bells";
  const holder=new THREE.Group();holder.position.set(bell.position.x,0,bell.position.z);
  bell.position.set(0,.6,0);holder.add(bell);scene.add(holder);bellRoots.push(holder);
});

/* ------------------------------------------------------------------ *
 *  Зона 1 «Плодородное Черноземье» — северо-восток
 * ------------------------------------------------------------------ */

const binoc = new THREE.Group();
binoc.position.set(18.58,0,2.03);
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
drone.position.set(18.55,1.75,4.2);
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
torum.position.set(18.65,0,7.3);torum.rotation.y=Math.PI/2;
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
torum.add(box(.64,.53,.74,darkGlass,-.40,1.02,0));torum.add(box(.75,.075,.82,satinWhite,-.4,1.33,0));for(let i=0;i<11;i++)torum.add(box(.045,.065,1.52,metalDark,.66+i*.026,.37,0));scene.add(torum);

/* ------------------------------------------------------------------ *
 *  Зона 3.1 «Транспортная инфраструктура» — модуль в центре
 * ------------------------------------------------------------------ */

const transport=new THREE.Group(),TX=8.702,TZ=15.966,TW=6.388,TD=4.25;
transport.position.set(TX,0,TZ);scene.add(transport);
const baseMat=new THREE.MeshStandardMaterial({color:0x293d54,metalness:.18,roughness:.48});
const topMat=new THREE.MeshPhysicalMaterial({color:0xe3e7e8,roughness:.38,metalness:.12,clearcoat:.3,clearcoatRoughness:.3});
const toe=extruded(FP["38"],.12,metalDark,TX,TZ);transport.add(toe);
const body=extruded(FP["38"],.58,baseMat,TX,TZ);body.position.y=.12;body.userData.exhibitId="transport-module";transport.add(body);
transport.add(roundBase(TW-.12,TD-.12,.10,.31,topMat,.70));
for(const sign of [-1,1]){const z=sign*(TD/2-.055);transport.add(box(TW-.6,.57,.085,metalDark,0,.405,z));const plane=new THREE.Mesh(new THREE.PlaneGeometry(TW-.75,.49),new THREE.MeshStandardMaterial({map:stripTexture,emissive:0xffffff,emissiveMap:stripTexture,emissiveIntensity:.92,roughness:.26}));plane.position.set(0,.405,sign*(TD/2+.012));plane.rotation.y=sign>0?0:Math.PI;plane.userData.exhibitId="transport-module";transport.add(plane);transport.add(box(TW-.52,.03,.035,aluminum,0,.72,z+sign*.022));}
const road=box(5.65,.025,1.17,new THREE.MeshStandardMaterial({color:0x343a3e,roughness:.88,map:concreteColor,normalMap:concreteNormal,normalScale:new THREE.Vector2(.25,.25)}),0,.825,0);road.userData.exhibitId="transport-road";transport.add(road);
const paintMat=new THREE.MeshStandardMaterial({color:0xece9df,roughness:.8});
for(let x=-2.45;x<2.6;x+=.42)transport.add(box(.22,.006,.035,paintMat,x,.841,0));
for(const z of [-.53,.53])transport.add(box(5.55,.006,.028,paintMat,0,.841,z));
for(const z of [1.32,1.57]){const rail=box(5.3,.035,.038,aluminum,0,.84,z);rail.userData.exhibitId="transport-rail";transport.add(rail);}
for(let x=-2.55;x<2.6;x+=.26)transport.add(box(.075,.023,.34,metalDark,x,.817,1.445));
function miniCar(x,z,color,length=.37){const m=new THREE.Group();m.position.set(x,.86,z);m.add(box(length,.11,.17,new THREE.MeshPhysicalMaterial({color,metalness:.25,roughness:.27,clearcoat:.7}),0,.09,0));m.add(box(length*.52,.085,.15,darkGlass,-length*.03,.175,0));for(const a of [-1,1])for(const b of [-1,1]){const tire=new THREE.Mesh(new THREE.CylinderGeometry(.047,.047,.03,12),metalDark);tire.rotation.x=Math.PI/2;tire.position.set(a*length*.28,.047,b*.088);m.add(tire);}transport.add(m);}
miniCar(-2.2,.25,0xe9e8e1);miniCar(-.65,-.25,0x3a668a);miniCar(1.42,.25,0xc17a45,.43);
const trainWhite=new THREE.MeshPhysicalMaterial({color:0xcad3d6,metalness:.35,roughness:.28,clearcoat:.65});
const trainBlue=new THREE.MeshPhysicalMaterial({color:0x315b78,metalness:.25,roughness:.33,clearcoat:.5});
const trainGlass=new THREE.MeshPhysicalMaterial({color:0x223946,roughness:.19,metalness:.28,clearcoat:1});
function trainUnit(x,len,head){
 const unit=new THREE.Group();unit.position.set(x,.86,1.445);
 const body=roundBase(len,.235,.245,.09,trainWhite,.09);unit.add(body);
 unit.add(box(len-.11,.07,.247,trainBlue,0,.225,0));
 for(const side of [-1,1]){
  const n=Math.floor((len-.18)/.125);
  for(let i=0;i<n;i++){const pane=box(.088,.063,.009,trainGlass,-(n-1)*.0625+i*.125,.266,side*.122);pane.castShadow=false;unit.add(pane);}
 }
 for(const x0 of [-len*.31,len*.31]){
  unit.add(box(.14,.075,.22,metalDark,x0,.046,0));
  for(const z0 of [-.097,.097]){const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.051,.051,.035,16),metalDark);wheel.rotation.x=Math.PI/2;wheel.position.set(x0,.055,z0);unit.add(wheel);}
 }
 if(head){
  const nose=new THREE.Mesh(new THREE.SphereGeometry(.122,20,12),trainWhite);nose.scale.set(1.65,.91,1);nose.position.set(-len*.5+.025,.222,0);unit.add(nose);
  const visor=new THREE.Mesh(new THREE.SphereGeometry(.115,20,12),trainGlass);visor.scale.set(1.12,.42,.90);visor.position.set(-len*.5-.045,.261,0);unit.add(visor);
  const lampMat=new THREE.MeshStandardMaterial({color:0xe9f3ff,emissive:0xa9d3ff,emissiveIntensity:.7});
  for(const z of [-.065,.065]){const lamp=new THREE.Mesh(new THREE.SphereGeometry(.018,10,8),lampMat);lamp.position.set(-len*.5-.145,.174,z);unit.add(lamp);}
 }
 transport.add(unit);
}
trainUnit(-1.6,1.33,true);trainUnit(-.20,1.30,false);trainUnit(1.16,1.32,false);

const bridge=new THREE.Group();bridge.position.set(1.60,.83,0);bridge.add(box(1.48,.085,1.2,topMat,0,.41,0));for(const z of [-.55,.55])bridge.add(box(1.49,.045,.045,aluminum,0,.57,z));for(const x of [-.59,.59])bridge.add(box(.11,.40,1.12,metalDark,x,.2,0));bridge.children[0].userData.exhibitId="transport-road";transport.add(bridge);
for(let i=0;i<7;i++){const mat=new THREE.MeshStandardMaterial({color:[0x69838c,0xa36b50,0x78918b,0xc2b7a0][i%4],roughness:.6,metalness:.22});transport.add(box(.4,.16,.18,mat,-2.36+(i%4)*.43,.89,-1.34-Math.floor(i/4)*.24));}
// Scale model detail: guardrails, lamp standards, railway signals, windows and container seams.
const modelGlass=new THREE.MeshPhysicalMaterial({color:0x526b7a,metalness:.38,roughness:.23,clearcoat:.65});
for(let x=-2.6;x<2.8;x+=.65){
 for(const z of [-.67,.67]){
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(.012,.017,.32,10),aluminum);pole.position.set(x,1.01,z);transport.add(pole);
  const top=box(.12,.025,.045,satinWhite,x+.036,1.175,z);top.castShadow=false;transport.add(top);
 }
}
for(const x of [-2.46,2.38]){
 const sig=box(.055,.34,.06,metalDark,x,1.00,1.82);transport.add(sig);
 const bulb=new THREE.Mesh(new THREE.SphereGeometry(.024,12,10),new THREE.MeshStandardMaterial({color:0x6debb1,emissive:0x39d18d,emissiveIntensity:1.6}));bulb.position.set(x,1.13,1.785);transport.add(bulb);
}
const terminal=roundBase(1.18,.92,.24,.05,satinWhite,.81);terminal.position.set(.9,.81,-1.31);transport.add(terminal);transport.add(box(1.24,.045,.98,darkGlass,.9,1.08,-1.31));
for(let i=0;i<5;i++)transport.add(box(.14,.125,.012,modelGlass,.43+i*.205,.96,-.843));
const trimMat=new THREE.MeshStandardMaterial({color:0xc9dce6,emissive:0x779ebc,emissiveIntensity:1.5,roughness:.45});
for(const sign of [-1,1]){const led=box(TW-.65,.025,.018,trimMat,0,.135,sign*(TD/2-.012));led.castShadow=false;transport.add(led);}
const transportGlow=new THREE.PointLight(0x5ca8ff,3.8,5,2);transportGlow.position.set(0,1.0,TD/2+.24);transport.add(transportGlow);

const overheadGroup=new THREE.Group();overheadGroup.position.set(.2,3.04,-.55);const overheadTex=overheadTexture(0);overheadGroup.add(box(3.28,1.86,.13,metalDark));
const overheadScreen=new THREE.Mesh(new THREE.PlaneGeometry(3.2,1.8),new THREE.MeshStandardMaterial({map:overheadTex,emissive:0xffffff,emissiveMap:overheadTex,emissiveIntensity:.93,roughness:.24}));overheadScreen.position.z=.071;overheadScreen.userData.exhibitId="transport-module";overheadGroup.add(overheadScreen);for(const x of [-1.32,1.32]){const cable=new THREE.Mesh(new THREE.CylinderGeometry(.014,.014,.29,10),aluminum);cable.position.set(x,1.065,0);overheadGroup.add(cable);}transport.add(overheadGroup);
/* ------------------------------------------------------------------ *
 *  Зона 3.3 «Наукограды» — площадка на юго-западе
 * ------------------------------------------------------------------ */

const naukograds = new THREE.Group();
naukograds.position.set(3.85,0,22);
scene.add(naukograds);

const platform=roundBase(4.2,3.6,.38,.18,new THREE.MeshStandardMaterial({color:0x718a83,roughness:.51,metalness:.1}));
platform.castShadow = true;
platform.receiveShadow = true;
platform.userData.exhibitId = "naukograd-platform";
naukograds.add(platform);

const platformTop=roundBase(4.05,3.45,.045,.15,new THREE.MeshStandardMaterial({color:0xbfcfc2,roughness:.78}),.38);
naukograds.add(platformTop);
const scienceTrim=new THREE.MeshStandardMaterial({color:0xb6ece0,emissive:0x70c9b9,emissiveIntensity:1.5,roughness:.4});
for(const z of [-1.77,1.77]){const trim=box(3.86,.025,.021,scienceTrim,0,.10,z);trim.castShadow=false;naukograds.add(trim);}
const scienceGlow=new THREE.PointLight(0x79e8cf,2.9,4,2);scienceGlow.position.set(1.0,.8,1.65);naukograds.add(scienceGlow);
const pathMat=new THREE.MeshStandardMaterial({color:0xb5b7b2,roughness:.89});naukograds.add(box(3.55,.013,.26,pathMat,0,.436,-.08));naukograds.add(box(.25,.013,2.90,pathMat,.53,.437,0));
const treeMat=new THREE.MeshStandardMaterial({color:0x617e5e,roughness:.88}),trunkMat=new THREE.MeshStandardMaterial({color:0x7c6f5c,roughness:.95});
for(const [x,z] of [[-1.82,-.6],[-1.85,.85],[-1.1,-.38],[-.45,.25],[.9,-.35],[1.72,.1],[1.62,1.43]]){const t=new THREE.Mesh(new THREE.CylinderGeometry(.025,.035,.23,8),trunkMat);t.position.set(x,.55,z);naukograds.add(t);const c=new THREE.Mesh(new THREE.IcosahedronGeometry(.15,1),treeMat);c.scale.y=1.16;c.position.set(x,.74,z);c.castShadow=true;naukograds.add(c);}

const buildingMats = [
  new THREE.MeshStandardMaterial({ color: 0xe8e4d8, roughness: 0.85 }),
  new THREE.MeshStandardMaterial({ color: 0xcfd7d1, roughness: 0.85 }),
  new THREE.MeshStandardMaterial({ color: 0xb9c9c0, roughness: 0.85 })
];
const buildings=[
 [-1.52,-1.08,.61,.66,.57,"brick"],[-.83,-1.20,.47,.44,.47,"white"],[-.20,-1.08,.53,.74,.54,"glass"],
 [.53,-1.10,.75,.53,.61,"white"],[1.42,-1.10,.66,.70,.51,"glass"],
 [-1.43,.27,.68,.44,.76,"brick"],[-.59,.66,.54,.52,.52,"white"],[.11,.75,.55,.57,.53,"glass"],
 [1.01,.70,.54,.42,.61,"white"],[1.62,1.17,.38,.48,.42,"brick"]
];
const facadeBrick=new THREE.MeshStandardMaterial({color:0xaf8e75,roughness:.82}),facadeWhite=new THREE.MeshStandardMaterial({color:0xd9d8cb,roughness:.74}),facadeGlass=new THREE.MeshPhysicalMaterial({color:0x527080,metalness:.26,roughness:.25,clearcoat:.65});
const frameMat=new THREE.MeshStandardMaterial({color:0xc4c9c5,roughness:.55,metalness:.13});
const roofMat=new THREE.MeshStandardMaterial({color:0x616d72,roughness:.82});
const warmPane=new THREE.MeshStandardMaterial({color:0xb8a78c,emissive:0xa28b62,emissiveIntensity:.17,roughness:.48});
const coolPane=new THREE.MeshPhysicalMaterial({color:0x344c61,roughness:.18,metalness:.34,clearcoat:.7});
buildings.forEach(([x,z,w,h,d,kind],i)=>{
 const facade=kind==="brick"?facadeBrick:kind==="glass"?facadeGlass:facadeWhite;
 const b=box(w,h,d,facade,x,.442+h/2,z);b.userData.exhibitId="naukograd-campus";naukograds.add(b);
 const roof=box(w+.025,.035,d+.025,roofMat,x,.452+h,z);naukograds.add(roof);
 const floors=Math.max(2,Math.round(h/.115)),rows=Math.max(2,Math.round(w/.115)),sideRows=Math.max(2,Math.round(d/.115));
 for(const side of [-1,1]){
  const tex=canvasTexture(windowsTexture(i+2));tex.anisotropy=4;
  const facadePane=new THREE.Mesh(new THREE.PlaneGeometry(w*.91,h*.88),new THREE.MeshStandardMaterial({map:tex,roughness:.63,metalness:.03}));facadePane.position.set(x,.442+h/2,z+side*(d/2+.001));facadePane.rotation.y=side>0?0:Math.PI;naukograds.add(facadePane);
  const sPane=new THREE.Mesh(new THREE.PlaneGeometry(d*.91,h*.88),new THREE.MeshStandardMaterial({map:tex,roughness:.63,metalness:.03}));sPane.position.set(x+side*(w/2+.001),.442+h/2,z);sPane.rotation.y=side*Math.PI/2;naukograds.add(sPane);
  for(let n=1;n<floors;n++){
   const y=.44+n*h/floors;
   const band=box(w+.006,.009,.012,frameMat,x,y,z+side*(d/2+.006));band.castShadow=false;naukograds.add(band);
   const band2=box(.012,.009,d+.006,frameMat,x+side*(w/2+.006),y,z);band2.castShadow=false;naukograds.add(band2);
  }
  for(let n=1;n<rows;n++){const beam=box(.008,h*.86,.012,frameMat,x-w/2+n*w/rows,.442+h/2,z+side*(d/2+.005));beam.castShadow=false;naukograds.add(beam);}
  for(let n=1;n<sideRows;n++){const beam=box(.012,h*.86,.008,frameMat,x+side*(w/2+.005),.442+h/2,z-d/2+n*d/sideRows);beam.castShadow=false;naukograds.add(beam);}
 }
 const entry=box(.10,.12,.014,coolPane,x,.505,z+d/2+.009);entry.castShadow=false;naukograds.add(entry);
 const awning=box(.17,.016,.09,aluminum,x,.567,z+d/2+.048);naukograds.add(awning);
 if(i%2===0){naukograds.add(box(w*.34,.075,d*.32,frameMat,x,.49+h,z));naukograds.add(box(w*.22,.025,d*.16,metalDark,x,.54+h,z));}
});
// Miniature planted landscape, paths and roof equipment.
const gardenMat=new THREE.MeshStandardMaterial({color:0x5e7957,roughness:.96});
for(const [x,z,w,d] of [[-.96,-.16,.60,.27],[.18,-.16,.38,.28],[1.22,-.13,.5,.32],[-.27,1.3,.52,.26]]){
 const patch=box(w,.012,d,gardenMat,x,.445,z);patch.castShadow=false;naukograds.add(patch);
}
const leafMats=[0x476640,0x69865d,0x80966b].map(color=>new THREE.MeshStandardMaterial({color,roughness:.95}));
const leafGeo=new THREE.IcosahedronGeometry(.075,1);
for(const [x,z] of [[-1.7,-.15],[-1.2,-.25],[-.72,-.16],[-.15,-.2],[.4,-.14],[1.0,-.15],[1.7,-.12],[-.2,1.35],[.55,1.36]]){
 const tree=new THREE.Group();tree.position.set(x,.45,z);
 const stem=new THREE.Mesh(new THREE.CylinderGeometry(.009,.013,.13,7),trunkMat);stem.position.y=.065;tree.add(stem);
 for(let n=0;n<5;n++){const a=n*Math.PI*2/5;const leaf=new THREE.Mesh(leafGeo,leafMats[n%3]);leaf.position.set(Math.cos(a)*.045,.14+((n%2)*.027),Math.sin(a)*.045);leaf.scale.set(1,1.2,1);leaf.castShadow=false;tree.add(leaf);}
 naukograds.add(tree);
}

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
naukogradsScreen.position.set(2.25,0,-1.17);
naukogradsScreen.rotation.y = -.60;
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
naukogradsScreen.add(box(1.92,1.10,.10,metalDark,0,1.55,-.043));naukogradsScreen.add(kioskScreen);const kioskBack=kioskScreen.clone();kioskBack.position.z=-.101;kioskBack.rotation.y=Math.PI;naukogradsScreen.add(kioskBack);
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

const wallPanelRoots=[];
function wallPanel(id, label, color, z) {
  const holder=new THREE.Group();holder.position.set(20.13,0,z);
  const texture = contextPanelTexture(label, color);
  const panel = new THREE.Mesh(
    new THREE.PlaneGeometry(2.2, 1.65),
    new THREE.MeshStandardMaterial({ map: texture, emissive: 0xffffff, emissiveMap: texture, emissiveIntensity: 1.0, roughness: 0.5 })
  );
  panel.position.set(0,1.7,0);
  panel.rotation.y = -Math.PI / 2;
  panel.userData.exhibitId = id;
  holder.add(panel);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(2.34, 1.79, 0.06), new THREE.MeshStandardMaterial({ color: 0x2b2f31, roughness: 0.6 }));
  frame.position.set(.05,1.7,0);
  frame.rotation.y = -Math.PI / 2;
  holder.add(frame);scene.add(holder);wallPanelRoots.push({holder,id,label});
}
wallPanel("context-education", "3.2 Образование", "#b7df78", 15.7);
wallPanel("context-it", "3.5 IT-кластер", "#52d5d7", 20.55);
wallPanel("context-medicine", "3.6 Медицина", "#e5a39b", 24.8);

/* «Нитя» */
const nityaGroup = new THREE.Group();
nityaGroup.position.set(12.251,1.75,21.915);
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
const nityaPlinth=roundBase(3.03,3.03,.15,1.46,new THREE.MeshStandardMaterial({color:0x80968e,roughness:.45,metalness:.15}));nityaPlinth.position.y=-1.75;nityaGroup.add(nityaPlinth);nitya.material=new THREE.MeshPhysicalMaterial({color:0xd7e9e5,metalness:.68,roughness:.19,clearcoat:.9,clearcoatRoughness:.14});nitya.scale.setScalar(1.15);scene.add(nityaGroup);

/* «Моя поликлиника» */
const clinic=new THREE.Group();clinic.position.set(6.381,0,29.095);
clinic.add(roundBase(8.9,3.86,.07,.45,new THREE.MeshStandardMaterial({color:0xb2c4cd,roughness:.62})));
const counter=roundBase(5.2,1.03,1,.24,satinWhite,.07);counter.position.z=.42;counter.userData.exhibitId="context-medicine";clinic.add(counter);
const top=roundBase(5.28,1.11,.055,.26,new THREE.MeshPhysicalMaterial({color:0xf2f2eb,roughness:.29,clearcoat:.34}),1.07);top.position.z=.42;clinic.add(top);
clinic.add(box(5.15,.055,.025,new THREE.MeshStandardMaterial({color:0x67b5ac,emissive:0x3b827c,emissiveIntensity:.6}),0,.83,.951));
const clinicWall=box(6.9,2.6,.19,satinWhite,0,1.37,1.78);clinicWall.userData.exhibitId="context-medicine";clinic.add(clinicWall);
const clinicTex=contextPanelTexture("МОЯ ПОЛИКЛИНИКА","#8fd4cc");const clinicScreen=new THREE.Mesh(new THREE.PlaneGeometry(3.7,1.7),new THREE.MeshStandardMaterial({map:clinicTex,emissive:0xffffff,emissiveMap:clinicTex,emissiveIntensity:.72,roughness:.3}));clinicScreen.rotation.y=Math.PI;clinicScreen.position.set(0,1.67,1.67);clinicScreen.userData.exhibitId="context-medicine";clinic.add(clinicScreen);scene.add(clinic);
// Merge repeated static details by material, preserving geometry, UV and shadow flags.
function batchDetails(group){
 const buckets=new Map();
 for(const o of group.children.slice()){
  if(!o.isMesh||o.isSkinnedMesh||o.userData.exhibitId||Array.isArray(o.material)||!o.geometry.attributes.normal||!o.geometry.attributes.uv)continue;
  const key=o.material.uuid+"|"+o.castShadow+"|"+o.receiveShadow;
  if(!buckets.has(key))buckets.set(key,[]);
  buckets.get(key).push(o);
 }
 for(const items of buckets.values()){
  if(items.length<4)continue;
  const attrs={position:[],normal:[],uv:[]};
  for(const o of items){
   o.updateMatrix();
   const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
   g.applyMatrix4(o.matrix);
   for(const name of Object.keys(attrs))attrs[name].push(g.attributes[name].array.slice());
   g.dispose();
  }
  const geo=new THREE.BufferGeometry();
  for(const [name,arrays] of Object.entries(attrs)){
   const size=arrays.reduce((n,a)=>n+a.length,0),all=new Float32Array(size);let offset=0;
   for(const a of arrays){all.set(a,offset);offset+=a.length;}
   geo.setAttribute(name,new THREE.BufferAttribute(all,name==="uv"?2:3));
  }
  geo.computeBoundingBox();geo.computeBoundingSphere();
  const mesh=new THREE.Mesh(geo,items[0].material);mesh.castShadow=items[0].castShadow;mesh.receiveShadow=items[0].receiveShadow;
  for(const o of items)group.remove(o);
  group.add(mesh);
 }
}
batchDetails(transport);batchDetails(naukograds);batchDetails(ceilingTech);batchDetails(stripLight);

/* посетители: два деловых аватара из «Парка впечатлений» */
const loader = new GLTFLoader();
const visualBells=bellRoots.map(o=>o.children[0]);
const bellVisualReady=loader.loadAsync("../../golden-ring/interactives/art/production/bells.glb").then(gltf=>{
 visualBells.forEach((placeholder,i)=>{
  const copy=gltf.scene.clone(true);copy.updateMatrixWorld(true);
  const bounds=new THREE.Box3().setFromObject(copy),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
  const scale=Math.min(.59/size.x,.68/size.z,(.78+i*.06)/size.y);
  const holder=new THREE.Group();holder.position.set(placeholder.position.x,.25,placeholder.position.z);
  copy.scale.setScalar(scale);copy.position.set(-center.x*scale,-bounds.min.y*scale,-center.z*scale);
  copy.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.userData.exhibitId="ring-bells";}});
  holder.add(copy);placeholder.parent.add(holder);placeholder.visible=false;
  holder.userData.visualAnalogue=true;
 });
 return true;
}).catch(e=>{console.warn("Detailed bell analogue unavailable",e);return false;});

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
const mirrorCamera=new THREE.PerspectiveCamera();
const reflectionMatrix=new THREE.Matrix4();
const reflectionTarget=mobileGPU?null:new THREE.WebGLRenderTarget(640,360,{type:THREE.HalfFloatType,depthBuffer:true,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});
const reflectUniforms={mirrorMap:{value:reflectionTarget?.texture||null},mirrorVP:{value:reflectionMatrix},mirrorStrength:{value:0},mirrorPixel:{value:new THREE.Vector2(1/640,1/360)},mirrorGain:{value:1}};
if(reflectionTarget){
 floorFinish.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,reflectUniforms);
  shader.vertexShader="varying vec3 vMirrorWorld;\n"+shader.vertexShader.replace("#include <worldpos_vertex>","#include <worldpos_vertex>\nvMirrorWorld=(modelMatrix*vec4(transformed,1.0)).xyz;");
  shader.fragmentShader="varying vec3 vMirrorWorld;uniform sampler2D mirrorMap;uniform mat4 mirrorVP;uniform float mirrorStrength;uniform vec2 mirrorPixel;uniform float mirrorGain;\n"+shader.fragmentShader.replace("#include <opaque_fragment>",`
   vec4 mirrorClip=mirrorVP*vec4(vMirrorWorld,1.0);
   vec2 mirrorUV=mirrorClip.xy/max(mirrorClip.w,0.001)*0.5+0.5;
   if(mirrorClip.w>0.0 && all(greaterThan(mirrorUV,vec2(0.01))) && all(lessThan(mirrorUV,vec2(0.99)))){
    vec2 blur=mirrorPixel*2.7;
    vec3 reflection=texture2D(mirrorMap,mirrorUV).rgb*.40;
    reflection+=texture2D(mirrorMap,mirrorUV+vec2(blur.x,0.)).rgb*.15;
    reflection+=texture2D(mirrorMap,mirrorUV-vec2(blur.x,0.)).rgb*.15;
    reflection+=texture2D(mirrorMap,mirrorUV+vec2(0.,blur.y)).rgb*.15;
    reflection+=texture2D(mirrorMap,mirrorUV-vec2(0.,blur.y)).rgb*.15;
    float grazing=pow(1.-clamp(abs(dot(normalize(cameraPosition-vMirrorWorld),vec3(0.,1.,0.))),0.,1.),4.);
    outgoingLight=mix(outgoingLight,reflection,mirrorStrength*mirrorGain*(.045+.25*grazing));
   }
   #include <opaque_fragment>`);
 };
 floorFinish.customProgramCacheKey=()=>"pavilion-planar-v1";
}
let lastMirror=-1000,mirrorPasses=0;
function renderFloorReflection(now){
 if(!reflectionTarget||currentCamera==="plan"||currentCamera==="axon"||camera.position.y<.3||camera.position.y>HALL_H){reflectUniforms.mirrorStrength.value=0;return;}
 if(now-lastMirror<90){reflectUniforms.mirrorStrength.value=1;return;}
 lastMirror=now;mirrorPasses++;camera.updateMatrixWorld(true);
 mirrorCamera.copy(camera,false);mirrorCamera.position.copy(camera.position);mirrorCamera.position.y*=-1;
 const dir=camera.getWorldDirection(new THREE.Vector3());dir.y*=-1;
 const up=new THREE.Vector3(0,1,0).applyQuaternion(camera.quaternion);up.y*=-1;mirrorCamera.up.copy(up);
 mirrorCamera.lookAt(mirrorCamera.position.clone().add(dir));mirrorCamera.updateMatrixWorld(true);mirrorCamera.projectionMatrix.copy(camera.projectionMatrix);
 reflectionMatrix.multiplyMatrices(mirrorCamera.projectionMatrix,mirrorCamera.matrixWorldInverse);
 const oldTarget=renderer.getRenderTarget(),oldShadow=renderer.shadowMap.autoUpdate;
 const saved=[];scene.traverse(o=>{if(o===floor||o===sourceInlays||o===planOverlay||o===editBox||o.userData.nonPhysical||o.material===contactMaterial||o.material===aoMaterial){saved.push([o,o.visible]);o.visible=false;}});
 renderer.shadowMap.autoUpdate=false;
 try{renderer.setRenderTarget(reflectionTarget);renderer.clear();renderer.render(scene,mirrorCamera);}
 finally{renderer.setRenderTarget(oldTarget);renderer.shadowMap.autoUpdate=oldShadow;saved.forEach(([o,v])=>o.visible=v);}
 reflectUniforms.mirrorStrength.value=1;
}

const aoMaterial=contactMaterial.clone();aoMaterial.opacity=.64;
for(const [root,x,z,w,d] of [[transport,TX,TZ,TW+1,TD+1],[naukograds,3.85,22,5.6,4.4],[nityaGroup,12.25,21.92,4.1,4.1]]){
 const m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),aoMaterial);m.rotation.x=-Math.PI/2;m.position.set(x-root.position.x,.023-root.position.y,z-root.position.z);m.userData.nonPhysical=true;root.add(m);
}

const modeParams=new URLSearchParams(location.search);
const archiveRequested=modeParams.get("archive")==="1"||modeParams.get("cfo")==="0"||modeParams.get("proposals")==="1";
const extendedRequested=!archiveRequested&&modeParams.get("extended")!=="0";
const PARK_PEOPLE = [
 {file:"aisha",speed:.94,start:0},{file:"daniel",speed:.86,start:1},
 ...(extendedRequested?[{file:"emma",speed:.91,start:2},{file:"kenji",speed:.82,start:3},{file:"mia",speed:.88,start:4},{file:"carlos",speed:.96,start:5}]:[])
];
const AVATAR_ROOT = "./assets/models/park/";

/* Visitor navigation: clearance-aware grid, independent destinations. */
const AVATAR_RADIUS=extendedRequested?.62:.42;
const PEER_CLEARANCE=extendedRequested?1.24:.84;
const GRID=.29;
const NX=Math.ceil(HALL_W/GRID),NZ=Math.ceil(HALL_D/GRID);
const obstacles=[];
const cfoMode=!archiveRequested;
const proposalMode=!cfoMode&&new URLSearchParams(location.search).get("proposals")==="1";
const extendedMode=cfoMode&&extendedRequested;
const cfo=cfoMode?(await import("./cfo-concepts.js?v=20261212-16")).buildCfoConcepts(THREE,scene):null;
if(extendedMode)(await import("./cfo-experience.js?v=20261212-16")).extendCfo(THREE,scene,cfo);
let cinema=null;
if(extendedMode){
 const film=await import("./cfo-cinema.js?v=20261212-16");
 film.finishExhibits(THREE,cfo);
 renderer.toneMappingExposure=.97;
 scene.background.setHex(0x11151a);scene.fog.color.copy(scene.background);
 scene.environmentIntensity=.49;
 floorFinish.color.setHex(0x626d77);floorFinish.roughness=.53;floorFinish.clearcoat=.34;floorFinish.clearcoatRoughness=.28;
 floorFinish.normalScale.set(.27,.27);reflectUniforms.mirrorGain.value=1.32;
 wallMaterial.color.setHex(0x666d77);wallMaterial.roughness=.66;
 keyLight.color.setHex(0xffe6ca);keyLight.intensity=.34;
 fillLight.color.setHex(0xc0ddff);fillLight.intensity=.24;
 scene.traverse(o=>{if(o.isHemisphereLight)o.intensity=.34;});
 const layout=[
 [0xffd4ba,49,14,1.3,8.8],[0xb6d8ff,76,13,1.8,8.8],[0xffecd4,95,14,1.9,8.8],
 [0xe8f5ff,83,8.7,.88,20],[0xffe4c2,84,16.9,.95,19.5],[0xc1f2eb,92,3,.99,22],
 [0x9bd5ff,45,8.7,.90,20],[0xc2e6ff,40,16.9,.95,19.5],[0xffdfac,76,5.2,1.0,27.9]
 ];
 spots.forEach((l,i)=>{const [col,power,x,y,z]=layout[i];l.color.setHex(col);l.intensity=power*.86;l.target.position.set(x,y,z);l.angle=Math.PI*.235;l.penumbra=.82;l.distance=10;});
 cinema=film.createCinema(THREE,renderer,scene,canvas,mobileGPU);
 const quality=document.getElementById("cinemaQuality");
 if(quality){
   for(const [id,title] of Object.entries(cinema.modes))quality.add(new Option(title,id));
   quality.value=cinema.quality;quality.addEventListener("change",()=>{cinema.setQuality(quality.value);document.body.dataset.cfoQuality=cinema.quality;});
   document.body.dataset.cfoQuality=cinema.quality;
 }
 const status=document.getElementById("cinemaVersion");if(status)status.hidden=false;
}

document.body.dataset.cfoExtended=String(extendedMode);
document.body.dataset.cfo=String(cfoMode);
if(cfoMode)document.querySelector(".geometry-audit[aria-label=\"Геометрическая привязка\"] > p").textContent="Габариты получены из векторной схемы 19.12.2024 с оценочной привязкой к DXF сборочного DWG. Медианное расхождение привязки около 0,68 м. Высота 4,2 м предварительная. Новые интерактивы и отделка — авторские концепты, а не утверждённые конструктивные решения. Аксонометрия показывает условный разрез стен.";
if(cfoMode){
 document.title="ЦФО · новые интерактивы — ФАЗА";
 document.getElementById("page-title").innerHTML="ЦФО<span>.</span><br>Технологии<br>для человека<span>.</span>";
 document.querySelector(".hero-lead").textContent="Новый вариант наполнения. Пять тематических зон, коллективное участие, физические действия и кинетические шоу. На этой стадии показаны "+(extendedMode?"пять":"два")+" рабочих виртуальных прототипов.";
 document.getElementById("interactive-title").textContent="Новые интерактивы · 3D-лаборатория";
 document.querySelector(".interactive-heading > p").textContent=extendedMode?"Пять прототипов: цифровые услуги, городские сети, CityScope, кинетическая поверхность и роботизированное шоу. Шесть виртуальных посетителей переходят между стендами. Все сценарии — учебные и концептуальные.":"Роборуки с кинетическими медиа-скульптурами и город с блокируемыми коммуникациями. Геометрия зала сохранена; прежняя экспозиция скрыта в отдельном режиме, чтобы сравнивать новые варианты.";
}
const PROPOSALS=[{"id":"barge","title":"Бурлацкая лямка","description":"Канат с ограниченным ходом и датчиком усилия; тяга перемещает баржу в экранном сюжете.","foot":[2.254,2.117],"x":15.162,"z":17.7,"yaw":4.71238898038469,"working":[2.8,4.0],"workCenter":[14.4,17.7],"approach":[13.483,17.7],"sourceZone":"6 · Ярославская область","sourcePosition":[-8.2,-1.8],"sourceYaw":28.0,"sourceStatus":"зафиксированная привязка; применен ранее пропущенный поворот 28°"},{"id":"glass","title":"Дыхание стекла","description":"Ручной мех, сопло и датчик давления; выдувание, огранка и преломление света.","foot":[0.934,1.514],"x":1.937,"z":18.9,"yaw":1.5707963267948966,"working":[1.6,3.0],"workCenter":[2.5,18.900000000000002],"approach":[3.314,18.9],"sourceZone":"12 · Мастерская","sourcePosition":[10.49,-11.9],"sourceYaw":180.0,"sourceStatus":"размещается; тыльный сервис остается вне потока"},{"id":"regional","title":"Окна на Волгу","description":"Три арочных окна, датчик жеста и сценарий раскрытия пейзажей Волги.","foot":[5.803,0.626],"x":17.693,"z":17.6,"yaw":1.5707963267948966,"working":[6.2,2.4],"workCenter":[18.400000000000002,17.6],"approach":[18.626,17.6],"sourceZone":"5 · Тверская область","sourcePosition":[-18.6,11.5],"sourceYaw":180.0,"sourceStatus":"выведено из плоскости северной перегородки и развернуто экранной стороной к посетителю"},{"id":"bells","title":"Голоса колоколов","description":"Три полноразмерных корпуса с независимыми голосами и местами участников.","foot":[6.383,1.631],"x":13.9,"z":9.196,"yaw":0.0,"working":[7.1,3.8],"workCenter":[13.9,10.100000000000001],"approach":[13.9,10.631],"sourceZone":"7 · Московская область","sourcePosition":[-20.2,-12.4],"sourceYaw":180.0,"sourceStatus":"новая оболочка заменяет дублирующую звонницу; три голоса сохраняются"},{"id":"craft","title":"Городецкая роза","description":"Деревянное блюдо, кисть и камера над рабочей поверхностью.","foot":[1.801,0.998],"x":6.1,"z":26.221,"yaw":3.141592653589793,"working":[2.4,2.8],"workCenter":[6.1000000000000005,25.5],"approach":[6.1,25.102],"sourceZone":"12 · Мастерская","sourcePosition":[13.89,-11.9],"sourceYaw":180.0,"sourceStatus":"размещается в отдельной ячейке"},{"id":"passport","title":"Билет путешественника","description":"Стол, штамп и считывающая камера; выбор остановок путешествия.","foot":[1.844,0.939],"x":16.399,"z":24.8,"yaw":1.5707963267948966,"working":[2.5,2.9],"workCenter":[17.2,24.8],"approach":[17.489,24.8],"sourceZone":"13 · Выбор путешествия","sourcePosition":[18.35,0.2],"sourceYaw":0.0,"sourceStatus":"рабочая проектная привязка; требует финального утверждения"},{"id":"loom","title":"Узор в четыре руки","description":"Ткацкая рама, две рукоятки, челнок и поочерёдные проходы.","foot":[2.621,1.687],"x":8.623,"z":23.4,"yaw":1.5707963267948966,"working":[5.1,2.4],"workCenter":[8.8,23.400000000000002],"approach":[10.087,23.4],"sourceZone":"12 · Текстильная мастерская","sourcePosition":[17.29,-11.9],"sourceYaw":90.0,"sourceStatus":"зафиксирована поперечная постановка"},{"id":"soundmap","title":"Волга на слух","description":"Рельефная карта Волги, три клавиши выбора участка и звуковое сопровождение.","foot":[1.916,1.149],"x":15.5,"z":20.655,"yaw":0.0,"working":[2.6,3.0],"workCenter":[15.5,21.400000000000002],"approach":[15.5,21.849],"sourceZone":"3 · Карта Золотого кольца","sourcePosition":[25.8,10.5],"sourceYaw":0.0,"sourceStatus":"показан как вариант замены конфликтующего наполнения, не как дополнительный объект"},{"id":"shadow","title":"Оживи Нижегородскую ярмарку","description":"Оптическая скамья, каретка и фигура зазывалы; запуск панорамы ярмарки.","foot":[1.607,1.084],"x":16.0,"z":7.228,"yaw":3.141592653589793,"working":[2.4,2.7],"workCenter":[16.0,6.6000000000000005],"approach":[16.0,6.066],"sourceZone":"11 · Праздник","sourcePosition":[5.8,-6.2],"sourceYaw":18.0,"sourceStatus":"прибор размещается; панорама требует подтверждения стены"}];
const proposalAssemblies=[];
const proposalFailures=[];
const proposalAssetRoot="../../golden-ring/interactives/art/production/";
function centerModel(model){
 model.updateMatrixWorld(true);
 const b=new THREE.Box3().setFromObject(model),c=b.getCenter(new THREE.Vector3());
 model.position.x-=c.x;model.position.y-=b.min.y;model.position.z-=c.z;
 return model;
}
if(proposalMode){
 const results=await Promise.allSettled(PROPOSALS.map(async p=>{
  const gltf=await loader.loadAsync(proposalAssetRoot+p.id+".glb");
  const root=new THREE.Group(),copies=p.id==="bells"?[-2.1665,0,2.1665]:p.id==="regional"?[-2.021,0,2.021]:[0];
  const body=new THREE.Group();
  for(const x of copies){
   const model=centerModel(gltf.scene.clone(true));model.position.x+=x;
   if(p.id==="shadow")model.position.y+=.78;
   model.traverse(o=>{if(o.isMesh){o.castShadow=!mobileGPU;o.receiveShadow=true;}});
   body.add(model);
  }
  if(p.id==="shadow"){
   const stand=roundBase(1.59,1.067,.78,.045,new THREE.MeshStandardMaterial({color:0x282e30,roughness:.52,metalness:.18}));
   body.add(stand);
  }
  root.add(body);root.position.set(p.x,0,p.z);root.rotation.y=p.yaw;
  root.name="FAZA / "+p.title;root.userData.proposal=p;
  const [ww,dd]=p.working;const dx=p.workCenter[0]-p.x,dz=p.workCenter[1]-p.z;
  const localX=Math.cos(p.yaw)*dx-Math.sin(p.yaw)*dz,localZ=Math.sin(p.yaw)*dx+Math.cos(p.yaw)*dz;
  const pts=[[-ww/2,-dd/2],[ww/2,-dd/2],[ww/2,dd/2],[-ww/2,dd/2]].map(([x,z])=>new THREE.Vector3(x+localX,.04,z+localZ));
  const line=new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineBasicMaterial({color:0x67d9c0,transparent:true,opacity:.75,depthTest:false}));
  line.visible=false;line.userData.nonPhysical=true;line.renderOrder=980;root.add(line);
  scene.add(root);return {p,root,line};
 }));
 results.forEach((r,i)=>{if(r.status==="fulfilled")proposalAssemblies.push(r.value);else{proposalFailures.push(PROPOSALS[i].title);console.warn("Proposal asset failed",PROPOSALS[i].id,r.reason);}});
}
const EDIT_KEY=extendedMode?"faza.cfo.layout.extended.v1":cfoMode?"faza.cfo.layout.concepts.v1":proposalMode?"faza.cfo.layout.proposals.v1":"faza.cfo.layout.v1";
const editable=new Map();
function makeRoot(id,name,root,card,foot=null,wall=false){
 const entry={id,name,root,card,foot,wall,origin:root.position.clone(),removed:false,modeHidden:cfoMode?!id.startsWith("cfo-"):proposalMode&&id.startsWith("bell-")&&proposalAssemblies.some(a=>a.p.id==="bells")};
 root.userData.editId=id;editable.set(id,entry);return entry;
}
makeRoot("transport","Транспортный модуль",transport,"transport-module",FP["38"]);
makeRoot("campus","Наукограды — макет кампуса",naukograds,"naukograd-platform");
makeRoot("panorama","Панорама «Золотое кольцо»",goldGroup,"ring-panorama",FP["19"]);
makeRoot("lavra","Троице-Сергиева лавра",lavra,"ring-lavra",FP["16"]);
bellRoots.forEach((root,i)=>makeRoot("bell-"+(i+1),"Колокол "+(i+1),root,"ring-bells"));
makeRoot("binocular","Бинокль",binoc,"context-education");
makeRoot("drone","Беспилотник",drone,"context-education");
makeRoot("combine","Комбайн TORUM 785",torum,"context-torum");
makeRoot("it","Скульптура «Нити»",nityaGroup,"context-it",FP["11"]);
makeRoot("clinic","Экспозиция «Моя поликлиника»",clinic,"context-medicine");
wallPanelRoots.forEach(({holder,id,label})=>makeRoot("panel-"+id,"Экран · "+label,holder,id,null,true));
for(const a of proposalAssemblies){const p=a.p;
 const poly=[[-p.foot[0]/2,-p.foot[1]/2],[p.foot[0]/2,-p.foot[1]/2],[p.foot[0]/2,p.foot[1]/2],[-p.foot[0]/2,p.foot[1]/2]].map(([x,z])=>[p.x+Math.cos(p.yaw)*x+Math.sin(p.yaw)*z,p.z-Math.sin(p.yaw)*x+Math.cos(p.yaw)*z]);
 const entry=makeRoot("proposal-"+p.id,"ФАЗА · "+p.title,a.root,null,poly);entry.proposal=p;entry.workingLine=a.line;
}
if(cfo)for(const a of cfo.rootList){
 const [w,d]=a.foot,x=a.root.position.x,z=a.root.position.z;
 const poly=[[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2]];
 const e=makeRoot(a.id,a.name,a.root,null,poly);e.cfo=true;
}
scene.updateMatrixWorld(true);
function convexHull(points){
 const p=points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 const lo=[],hi=[];
 for(const a of p){while(lo.length>1&&cross(lo.at(-2),lo.at(-1),a)<=1e-8)lo.pop();lo.push(a);}
 for(const a of p.slice().reverse()){while(hi.length>1&&cross(hi.at(-2),hi.at(-1),a)<=1e-8)hi.pop();hi.push(a);}
 return lo.slice(0,-1).concat(hi.slice(0,-1));
}
function initialFootprint(e){
 if(e.proposal)return e.foot.map(p=>p.slice());
 const points=e.foot?e.foot.map(p=>p.slice()):[];
 e.root.traverse(o=>{
  if(!o.isMesh||o.userData.nonPhysical)return;
  for(let n=o;n&&n!==e.root;n=n.parent)if(!n.visible)return;
  if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
  const b=o.geometry.boundingBox;
  if(!b||b.isEmpty())return;
  const corners=[];
  for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z])corners.push(new THREE.Vector3(x,y,z).applyMatrix4(o.matrixWorld));
  if(Math.max(...corners.map(v=>v.y))<=.075||Math.min(...corners.map(v=>v.y))>=2.15)return;
  corners.forEach(v=>points.push([v.x,v.z]));
 });
 if(points.length<3)points.push([e.origin.x-.15,e.origin.z-.15],[e.origin.x+.15,e.origin.z-.15],[e.origin.x+.15,e.origin.z+.15],[e.origin.x-.15,e.origin.z+.15]);
 return convexHull(points);
}
for(const e of editable.values())e.basePoly=initialFootprint(e);
function footprintAt(e,x=e.root.position.x,z=e.root.position.z){const dx=x-e.origin.x,dz=z-e.origin.z;return e.basePoly.map(p=>[p[0]+dx,p[1]+dz]);}
function loadLayout(){
 try{const data=JSON.parse(localStorage.getItem(EDIT_KEY)||"null");if(!data||data.version!==1)return;
  for(const e of editable.values()){
   const p=data.objects?.[e.id];if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.z)||p.x<-.5||p.x>HALL_W+.5||p.z<-.5||p.z>HALL_D+.5)continue;
   e.root.position.x=e.wall?e.origin.x:p.x;e.root.position.z=e.wall?Math.max(14.98,Math.min(25.57,p.z)):p.z;e.removed=p.removed===true;e.root.visible=!e.removed;
  }
 }catch(e){console.warn("Layout storage unavailable",e);}
}
function persistLayout(){
 try{localStorage.setItem(EDIT_KEY,JSON.stringify({version:1,objects:Object.fromEntries([...editable].map(([id,e])=>[id,{x:e.root.position.x,z:e.root.position.z,removed:e.removed}]))}));return true;}catch(_){return false;}
}
loadLayout();for(const e of editable.values())e.root.visible=!e.removed&&!e.modeHidden;scene.updateMatrixWorld(true);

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
// The obstacle polygons now follow each assembly and disappear on removal.

function inPoly(x,z,poly){let inside=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [ax,az]=poly[i],[bx,bz]=poly[j];if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)inside=!inside;}return inside;}
function pointInHall(x,z){return inPoly(x,z,HALL);}
function edgesOf(poly){return poly.map((a,i)=>{const b=poly[(i+1)%poly.length];return {a,b,x0:Math.min(a[0],b[0]),x1:Math.max(a[0],b[0]),z0:Math.min(a[1],b[1]),z1:Math.max(a[1],b[1])};});}
const hallEdges=edgesOf(HALL);
function polyRecord(poly){return {poly,edges:edgesOf(poly),x0:Math.min(...poly.map(p=>p[0])),x1:Math.max(...poly.map(p=>p[0])),z0:Math.min(...poly.map(p=>p[1])),z1:Math.max(...poly.map(p=>p[1]))};}
const fixedWallPolygons=SOURCE_WALLS.map(polyRecord);
let navPolygons=[];
function refreshObstacles(){
 navPolygons=[...fixedWallPolygons,...[...editable.values()].filter(e=>!e.removed&&!e.modeHidden).map(e=>polyRecord(footprintAt(e)))];
 obstacles.length=0;
}
// Reject old saved placements that are now geometrically invalid; keep original layout as fallback.
function validateLoadedLayout(){
 const active=[...editable.values()].filter(e=>!e.modeHidden&&!e.removed);
 for(const e of active){
  if(e.root.position.distanceTo(e.origin)<.001)continue;
  const poly=footprintAt(e);
  if(!e.wall&&(poly.some(([x,z])=>!pointInHall(x,z))||SOURCE_WALLS.some(w=>polygonsOverlap(poly,w)))||
     active.some(o=>o!==e&&polygonsOverlap(poly,footprintAt(o)))){
    e.root.position.copy(e.origin);
  }
 }
 scene.updateMatrixWorld(true);
}
validateLoadedLayout();refreshObstacles();
function nearEdges(x,z,r,edges){const r2=r*r;for(const e of edges){if(x<e.x0-r||x>e.x1+r||z<e.z0-r||z>e.z1+r)continue;const a=e.a,b=e.b,dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));if((x-a[0]-t*dx)**2+(z-a[1]-t*dz)**2<r2)return true;}return false;}
function navigable(x,z,extra=0){const r=AVATAR_RADIUS+extra;if(!pointInHall(x,z)||nearEdges(x,z,r,hallEdges))return false;for(const b of navPolygons){if(x<b.x0-r||x>b.x1+r||z<b.z0-r||z>b.z1+r)continue;if(inPoly(x,z,b.poly)||nearEdges(x,z,r,b.edges))return false;}for(const b of obstacles){const dx=Math.max(b.x0-x,0,x-b.x1),dz=Math.max(b.z0-z,0,z-b.z1);if(dx*dx+dz*dz<r*r)return false;}return true;}

function clearSegment(a,b,avoid=null,extra=0) {
  const n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/0.045));
  for(let i=0;i<=n;i++) {
    const x=a.x+(b.x-a.x)*i/n,z=a.z+(b.z-a.z)*i/n;
    if(!navigable(x,z,extra)) return false;
    if(avoid&&(Array.isArray(avoid)?avoid:[avoid]).some(o=>Math.hypot(x-o.x,z-o.z)<PEER_CLEARANCE-.0001))return false;
  }
  return true;
}
const grid = Array.from({length:NX*NZ},(_,i)=>({id:i,x:(i%NX+0.5)*GRID,z:(Math.floor(i/NX)+0.5)*GRID,edges:[]}));
let cells=[],connected=new Set(),walkable=[],navRevision=0;
function buildNavigation(){
 refreshObstacles();
 for(const p of grid){p.edges.length=0;p.free=navigable(p.x,p.z,.045);}
 cells=grid.filter(p=>p.free);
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
 connected=new Set(component);walkable=component.map(id=>grid[id]);navRevision++;
}
buildNavigation();
function nearest(x,z,avoid=null,from=null) {
  let best=null,dist=Infinity;
  for(const p of walkable) {
    const d=(p.x-x)**2+(p.z-z)**2;
    if(d>=dist || (avoid&&(Array.isArray(avoid)?avoid:[avoid]).some(o=>Math.hypot(p.x-o.x,p.z-o.z)<PEER_CLEARANCE+.08)))continue;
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
let POIS=[];
function updatePOIS(){
 POIS=[...editable.values()].filter(e=>!e.removed&&!e.modeHidden).flatMap(e=>{
  const x=e.root.position.x,z=e.root.position.z,a=polyRecord(footprintAt(e)),ww=a.x1-a.x0,dd=a.z1-a.z0;
  let candidates=[[a.x0-.82,z],[a.x1+.82,z],[x,a.z0-.82],[x,a.z1+.82]];
  if(extendedMode){
   candidates=[];
   for(const t of [-.31,0,.31]){candidates.push([x+t*ww,a.z0-1.08],[x+t*ww,a.z1+1.08]);}
   for(const t of [-.26,.26])candidates.push([a.x0-1.08,z+t*dd],[a.x1+1.08,z+t*dd]);
  }
  const found=[];for(const [ax,az] of candidates){const n=nearest(ax,az);if(!n||Math.hypot(n.x-ax,n.z-az)>.64||found.some(p=>Math.hypot(p.x-n.x,p.z-n.z)<(extendedMode?1.08:.82)))continue;found.push(n);}
  return found.map((node,i)=>({id:e.id+":"+i,station:e.id,node,look:[x,z]}));
 });
}
updatePOIS();
const visitors=[];
function peers(v){return visitors.filter(o=>o!==v);}
function peerClear(v,q,limit=PEER_CLEARANCE){
 return peers(v).every(o=>{
  const dx=q.x-v.x,dz=q.z-v.z,den=dx*dx+dz*dz;
  const t=den?Math.max(0,Math.min(1,((o.x-v.x)*dx+(o.z-v.z)*dz)/den)):0;
  return Math.hypot(v.x+t*dx-o.x,v.z+t*dz-o.z)>=limit-1e-8;
 });
}
function chooseDestination(v,avoid=null) {
 const others=peers(v);
 const freeGoal=n=>others.every(o=>Math.hypot(n.x-o.x,n.z-o.z)>PEER_CLEARANCE+.20&&(!o.goal||Math.hypot(n.x-o.goal.x,n.z-o.goal.z)>PEER_CLEARANCE+.16));
 const eligible=POIS.filter(p=>Math.hypot(p.node.x-v.x,p.node.z-v.z)>1.6&&freeGoal(p.node)&&p.station!==v.lastStation);
 let options=eligible.filter(p=>!v.recent.includes(p.station));
 if(!options.length)options=eligible;
 options=options.map(p=>({node:p.node,poi:p,score:Math.hypot(p.node.x-v.x,p.node.z-v.z)+Math.random()*5+others.filter(o=>o.poi?.station===p.station).length*2}));
 options.sort((a,b)=>a.score-b.score);
 // Reserve independent approach slots. Only wander if every stand is unavailable.
 if(!options.length||(!extendedMode&&Math.random()<.30)){
  for(let i=0;i<24;i++){const p=walkable[Math.floor(Math.random()*walkable.length)];if(p&&Math.hypot(p.x-v.x,p.z-v.z)>2.0&&freeGoal(p))options.push({node:p,poi:null});}
 }
 for(const option of options.slice(0,18)){
  const route=planPath(v,option.node,avoid);
  if(!route||!route.length)continue;
  v.path=route;v.goal=option.node;v.poi=option.poi;v.state="walk";v.wait=0;v.stuck=0;v.didInteract=false;v.trips++;
  return true;
 }
 v.path=[];v.goal=null;v.poi=null;v.state="idle";v.wait=.65+Math.random()*.7;return false;
}
function initVisitor(holder, person, mixer, walk, idle, play) {
 const seeds=[[16.1,11.9],[9.4,25.4],[13.2,17.1],[17.5,23.5],[5.3,25.7],[10.4,9.8]];
 const a=seeds[person.start%seeds.length],start=nearest(a[0],a[1],visitors);
 if(!start)throw Error("No valid visitor spawn");
 const v={holder,mixer,walk,idle,play,x:start.x,z:start.z,yaw:person.start%2?Math.PI:0,speed:person.speed,velocity:0,path:[],goal:null,poi:null,recent:[],lastStation:null,state:"idle",wait:.35+person.start*.31,stuck:0,trips:0,walkWeight:0,gestureWeight:0,gesture:null,didInteract:false,arrivals:0,history:[],index:person.start};
 holder.position.set(v.x,0,v.z);holder.rotation.y=v.yaw;
 v.rig=mixer?holder.children[0]:null;v.rigBase=v.rig?.position.clone();v.gaitSpeed=walk?.cfoStrideSpeed||.98;
 v.feet=v.rig?[v.rig.getObjectByName("mixamorigLeftToeBase"),v.rig.getObjectByName("mixamorigRightToeBase")].filter(Boolean):[];
 v.lock=null;v.distanceTraveled=0;v.phaseTravel=0;
 scene.add(holder);visitors.push(v);return v;
}
function applyGait(v,dt,moved,yawDelta){
 if(!v.mixer)return;
 const stepDistance=moved>1e-7?moved:Math.abs(yawDelta)*.22;
 const active=stepDistance>1e-7,weight=active?1:0;
 v.walkWeight+=(weight-v.walkWeight)*(1-Math.exp(-dt*(active?24:12)));
 // No idle clip advancing in a translated pose. Walk phase comes from measured displacement.
 const gestureTarget=!active&&v.state==="idle"&&v.didInteract&&v.wait>.55&&v.gesture?1:0;
 v.gestureWeight+=(gestureTarget-v.gestureWeight)*(1-Math.exp(-dt*5));
 const gw=(1-v.walkWeight)*v.gestureWeight;
 if(v.walk&&v.idle&&v.walk!==v.idle){
  v.walk.setEffectiveWeight(v.walkWeight);
  v.idle.setEffectiveWeight(Math.max(0,1-v.walkWeight-gw));
  v.walk.setEffectiveTimeScale(dt>0?stepDistance/(dt*v.gaitSpeed):0);
 }
 if(v.play)for(const a of v.play)if(a)a.setEffectiveWeight(a===v.gesture?gw:0);
 v.mixer.update(dt);v.distanceTraveled+=moved;v.phaseTravel+=stepDistance;
 // Small planted-toe correction in holder-local space. It cannot change the path center.
 if(v.rig&&v.rigBase){
  v.holder.updateMatrixWorld(true);
  const feet=v.feet.map(b=>({bone:b,world:b.getWorldPosition(new THREE.Vector3())})).sort((a,b)=>a.world.y-b.world.y);
  const f=feet[0];
  const straight=moved>1e-6&&Math.abs(yawDelta)<.045&&v.walkWeight>.92&&f&&f.world.y<.045;
  if(straight){
   if(v.lock?.bone!==f.bone)v.lock={bone:f.bone,anchor:f.world.clone()};
   const err=v.lock.anchor.clone().sub(f.world);err.y=0;err.applyQuaternion(v.holder.quaternion.clone().invert());
   const offset=v.rig.position.clone().sub(v.rigBase).add(err);offset.y=0;if(offset.length()>.065)offset.setLength(.065);
   v.rig.position.copy(v.rigBase).add(offset);
  }else{
   v.lock=null;v.rig.position.lerp(v.rigBase,1-Math.exp(-dt*9));
  }
  v.holder.updateMatrixWorld(true);
 }
}
let cityActor=null,cityActorStatus="Готов к показу",cityActorCompleted=0;
const cityNames=["Аиша","Даниэль","Эмма","Кенджи","Миа","Карлос"];
function cityDemoLabel(stage,v){
 const t=cfo?.city.traffic;if(!t)return;
 t.state.demoStage=stage;t.state.actor=v?cityNames[v.index]:"";
 const labels={approach:"Подходит к стенду",turn:"Поворачивается к консоли",present:"Предъявляет блок",observe:"Смотрит на очереди",press:"Включает адаптивные фазы",result:"Сравнивает результат",done:"Демонстрация завершена",cancelled:"Демонстрация остановлена"};
 t.state.phase=labels[stage]||"Свободное движение";cityActorStatus=t.state.phase;
}
function cancelCityActor(){
 if(!cityActor)return;
 const v=cityActor.v;v.cityDemo=null;v.wait=.7;v.poi=null;v.path=[];v.state="idle";v.goal=null;v.velocity=0;
 cfo.city.traffic.barrier.visible=false;cityActor=null;cityDemoLabel("cancelled",null);
}
function pickCityEdge(){
 // Near edge of the road grid; choose an edge actually used by the road service.
 const p=cfo.city.state.paths.find(p=>p.layer==="road"&&p.path.length>1);
 const a=p?.path[0],b=p?.path[1];
 return cfo.city.edges.find(e=>(e.a===a&&e.b===b)||(e.a===b&&e.b===a))?.id??0;
}
function startCityActor(){
 if(scopeShow.active)cancelScopeShow("Остановлен: выбран показ города.");
 if(!extendedMode||cityActor||!cfo?.city.traffic||!isActuallyVisible(cfo.city.root))return false;
 const root=cfo.city.root,x=root.position.x,z=root.position.z,others=visitors;
 const bounds=navPolygons.find(b=>inPoly(x,z,b.poly));
 const nearZ=(bounds?.z1??z+1.725)+AVATAR_RADIUS+.008;
 const goals=[0,-.06,.06].map(dx=>({x:x+dx,z:nearZ})).filter(g=>navigable(g.x,g.z));
 const candidates=[];
 for(const v of others){
  if(!v.rig)continue;const avoid=peers(v);
  for(const goal of goals){
   if(avoid.some(o=>Math.hypot(goal.x-o.x,goal.z-o.z)<PEER_CLEARANCE+.20))continue;
   const node=nearest(goal.x,goal.z,avoid);
   if(!node||Math.hypot(node.x-goal.x,node.z-goal.z)>.65||!clearSegment(node,goal,avoid))continue;
   candidates.push({v,node,goal,score:Math.hypot(v.x-goal.x,v.z-goal.z)});
  }
 }
 candidates.sort((a,b)=>a.score-b.score);
 for(const o of candidates){
  const route=planPath(o.v,o.node,peers(o.v));if(!route)continue;
  const v=o.v;v.path=[...route,o.goal];v.goal=o.goal;v.poi=null;v.state="walk";v.wait=0;v.stuck=0;v.didInteract=false;v.velocity=0;
  cityActor={v,stage:"approach",t:0,total:0,edge:0,handError:1e6,contacts:[],points:[],done:false};
  v.cityDemo=cityActor;cityDemoLabel("approach",v);cfo.manual("cfo-city");
  cfo.city.reset();cfo.city.setLayer("road");cfo.city.traffic.setView("traffic");cfo.city.traffic.setController("fixed");
  cityActor.edge=pickCityEdge();cfo.city.traffic.state.phase="Посетитель подходит к консоли";
  return true;
 }
 cityActorStatus="Нет свободного подхода. Освободите место у консоли.";return false;
}
function aimBone(bone,child,goal,w){
 const orig=bone.quaternion.clone();
 const origin=bone.getWorldPosition(new THREE.Vector3()),end=child.getWorldPosition(new THREE.Vector3());
 const from=end.sub(origin),to=goal.clone().sub(origin);if(from.lengthSq()<1e-10||to.lengthSq()<1e-10)return;
 const delta=new THREE.Quaternion().setFromUnitVectors(from.normalize(),to.normalize());
 const world=delta.multiply(bone.getWorldQuaternion(new THREE.Quaternion()));
 const local=bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(world);
 bone.quaternion.copy(orig).slerp(local,w);bone.updateMatrixWorld(true);
}
function cityReach(v,goal,weight,preferredSide=null){
 v.holder.updateMatrixWorld(true);
 // The visitor leans slightly toward the high, near-edge reader.
 const spine=v.rig?.getObjectByName("mixamorigSpine1")||v.rig?.getObjectByName("mixamorigSpine");
 if(spine){
  const dir=goal.clone().sub(spine.getWorldPosition(new THREE.Vector3()));dir.y=0;dir.normalize();
  const axis=new THREE.Vector3(0,1,0).cross(dir).normalize();
  const world=new THREE.Quaternion().setFromAxisAngle(axis,.17*weight).multiply(spine.getWorldQuaternion(new THREE.Quaternion()));
  spine.quaternion.copy(spine.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(world));
  v.holder.updateMatrixWorld(true);
 }
 const arms=["Left","Right"].map(side=>{
  const b=v.rig?.getObjectByName("mixamorig"+side+"Arm"),el=v.rig?.getObjectByName("mixamorig"+side+"ForeArm"),hand=v.rig?.getObjectByName("mixamorig"+side+"Hand");
  return {side,b,el,hand,dist:b?b.getWorldPosition(new THREE.Vector3()).distanceTo(goal):Infinity};
 }).filter(o=>o.b&&o.el&&o.hand&&(!preferredSide||o.side===preferredSide)).sort((a,b)=>a.dist-b.dist);
 if(!arms.length)return null;
 const {side,b,el,hand}=arms[0];
 const a=b.getWorldPosition(new THREE.Vector3()),e=el.getWorldPosition(new THREE.Vector3()),h=hand.getWorldPosition(new THREE.Vector3());
 const l=a.distanceTo(e),r=e.distanceTo(h),axis=goal.clone().sub(a),dist=axis.length(),d=THREE.MathUtils.clamp(dist,Math.abs(l-r)+.001,l+r-.002);
 if(dist<1e-6||l<.01||r<.01)return null;
 axis.normalize();const p=(l*l-r*r+d*d)/(2*d),height=Math.sqrt(Math.max(0,l*l-p*p));
 const down=new THREE.Vector3(0,-1,0).addScaledVector(axis,axis.y).normalize();
 const desiredElbow=a.clone().addScaledVector(axis,p).addScaledVector(down,height),desiredHand=a.clone().addScaledVector(axis,d);
 aimBone(b,el,desiredElbow,weight);aimBone(el,hand,desiredHand,weight);v.holder.updateMatrixWorld(true);
 const finger=v.rig.getObjectByName("mixamorig"+side+"HandMiddle1");
 if(finger){const contact=goal.clone().add(new THREE.Vector3(0,-.04,-.15));aimBone(hand,finger,contact,weight);v.holder.updateMatrixWorld(true);}
 return {point:hand.getWorldPosition(new THREE.Vector3()),error:hand.getWorldPosition(new THREE.Vector3()).distanceTo(goal),side,length:l+r,required:dist};
}
function actorTarget(stage,v){
 const root=cfo.city.root;
 // A safe outside-edge touch point, just in front of the physical-style dock.
 const xx=stage==="press"?root.position.x+.20:root.position.x-.20;
 const z=root.position.z+1.835;
 return new THREE.Vector3(xx,1.153,z);
}
function cityActorTick(v,dt,animateRig){
 const a=v.cityDemo;if(!a||cityActor!==a)return;
 a.total+=dt;
 if(a.total>90||!isActuallyVisible(cfo.city.root)||!navigable(v.x,v.z)){cancelCityActor();return;}
 if(a.stage==="approach"){
  if(v.state==="idle"){a.stage="turn";a.t=0;cityDemoLabel("turn",v);}
  return;
 }
 if(a.stage==="turn"){
  if(Math.abs(Math.atan2(Math.sin(Math.atan2(cfo.city.root.position.x-v.x,cfo.city.root.position.z-v.z)-v.yaw),Math.cos(Math.atan2(cfo.city.root.position.x-v.x,cfo.city.root.position.z-v.z)-v.yaw)))<.10){a.stage="present";a.t=0;cityDemoLabel("present",v);}
  return;
 }
 a.t+=dt;
 const t=cfo.city.traffic,token=t.barrier,root=cfo.city.root;
 if(a.stage==="present"||a.stage==="press"){
  const stage=a.stage,goal=actorTarget(stage,v),weight=THREE.MathUtils.smoothstep(a.t,0,.65)*(1-THREE.MathUtils.smoothstep(a.t,1.8,2.4));
  let reach=null;if(animateRig)reach=cityReach(v,goal,weight);
  if(reach){
   a.handError=Math.min(a.handError,reach.error);a.reachDebug={side:reach.side,length:reach.length,required:reach.required,error:reach.error};
   if(stage==="present"&&a.t<1.1){token.visible=true;const local=root.worldToLocal(reach.point.clone().add(new THREE.Vector3(0,-.045,-.065)));if(a.t>.85)local.lerp(new THREE.Vector3(-.20,1.13,1.63),THREE.MathUtils.smoothstep(a.t,.85,1.1));token.position.copy(local);}
  }
  if(a.t>=1.1&&!a.committed){
   // The slot acknowledges the visible near-edge action, rather than a click on a distant road.
   if(animateRig&&(!reach||reach.error>.14)){cancelCityActor();cityActorStatus="Показ остановлен: консоль вне досягаемости";return;}
   a.committed=true;
   a.contacts.push({stage,time:a.total,error:reach?.error??null,detail:a.reachDebug});
   if(stage==="present"){
    token.visible=true;token.position.set(-.20,1.13,1.63);
    cfo.city.toggleBlock(a.edge);t.state.phase="Блок принят · машины объезжают";
   }else{t.setController("adaptive");t.state.phase="Адаптивные фазы включены";}
  }
  if(a.t>=2.4){
   a.stage=stage==="present"?"observe":"result";a.t=0;a.committed=false;cityDemoLabel(a.stage,v);
  }
  return;
 }
 if(a.stage==="observe"&&a.t>=9){a.stage="press";a.t=0;a.handError=1e6;cityDemoLabel("press",v);}
 else if(a.stage==="result"&&a.t>=12){
  a.done=true;cityActorCompleted++;cityActorLast={actor:cityNames[v.index],contacts:a.contacts.slice(),elapsed:a.total,completed:cityActorCompleted,edge:a.edge};
  cityDemoLabel("done",v);v.cityDemo=null;v.wait=2;v.poi=null;v.goal=null;cityActor=null;
 }
}
let cityActorLast=null;
// Four-role CityScope presentation. All commits require a reachable console gesture.
const scopePlan=[{tile:10,type:"school",label:"Образование"},{tile:4,type:"clinic",label:"Здравоохранение"},{tile:17,type:"park",label:"Экология"},{tile:5,type:"home",label:"Жильё"}];
const scopeShow={active:false,phase:"idle",status:"Готов к коллективному показу",cursor:0,log:[],used:[],total:0,wait:0,attempts:0,actor:null};
function scopeLabel(phase,status){scopeShow.phase=phase;scopeShow.status=status;}
function releaseScopeActor(retry=false){
 const a=scopeShow.actor;if(!a)return;
 const v=a.v;v.scopeDemo=null;v.poi=null;v.goal=null;v.path=[];v.state="idle";v.velocity=0;v.wait=.12;v.stuck=0;
 cfo.scope.planning.token.visible=false;scopeShow.actor=null;
 if(retry){scopeShow.attempts++;scopeShow.wait=.65;scopeLabel("waiting","Освобождаем подход к консоли…");}
}
function cancelScopeShow(reason="Показ остановлен"){
 if(!scopeShow.active)return;releaseScopeActor();scopeShow.active=false;scopeLabel("cancelled",reason);
}
function startScopeShow(){
 if(!extendedMode||scopeShow.active||!isActuallyVisible(cfo.scope.root))return false;
 if(cityActor)cancelCityActor();
 cfo.manual("cfo-scope");cfo.scope.reset();cfo.scope.saveBaseline();
 Object.assign(scopeShow,{active:true,cursor:0,log:[],used:[],total:0,wait:0,attempts:0,actor:null});scopeLabel("waiting","Вариант А сохранён. Приглашаем первого участника.");
 return true;
}
function chooseScopeActor(){
 const r=cfo.scope.root,b=navPolygons.find(o=>inPoly(r.position.x,r.position.z,o.poly)),plan=scopePlan[scopeShow.cursor];
 const z=(b?.z1??r.position.z+1.4)+AVATAR_RADIUS+.008,candidates=[];
 for(const v of visitors){
  if(!v.rig||v.cityDemo||scopeShow.used.includes(v.index))continue;
  const avoid=peers(v);
  for(const [di,dock] of cfo.scope.planning.docks.entries()){
   const goal={x:r.position.x+dock.x,z};
   if(!navigable(goal.x,goal.z)||Math.hypot(goal.x-v.x,goal.z-v.z)<.18||avoid.some(o=>Math.hypot(goal.x-o.x,goal.z-o.z)<PEER_CLEARANCE+.10))continue;
   const node=nearest(goal.x,goal.z,avoid);
   if(!node||Math.hypot(node.x-goal.x,node.z-goal.z)>.65||!clearSegment(node,goal,avoid))continue;
   candidates.push({v,node,goal,dock,di,score:Math.hypot(v.x-goal.x,v.z-goal.z)+(di===scopeShow.cursor%2?0:.35)});
  }
 }
 candidates.sort((a,b)=>a.score-b.score);
 for(const o of candidates){
  const path=planPath(o.v,o.node,peers(o.v));if(!path||!path.length)continue;
  const v=o.v;Object.assign(v,{path:[...path,o.goal],goal:o.goal,poi:null,state:"walk",wait:0,stuck:0,didInteract:false,velocity:0,gesture:null});
  const a={v,plan,dock:o.dock,goal:o.goal,stage:"approach",t:0,total:0,distance:0,contact:null,committed:false,origin:r.position.clone()};
  v.scopeDemo=a;scopeShow.actor=a;
  scopeLabel("approach",cityNames[v.index]+" · "+plan.label+": подходит с модулем");
  cfo.scope.planning.tokenType(plan.type);
  return true;
 }
 return false;
}
function advanceScopeShow(dt){
 if(!scopeShow.active)return;
 scopeShow.total+=dt;
 if(scopeShow.total>165||!isActuallyVisible(cfo.scope.root)||scopeShow.attempts>12){cancelScopeShow("Не удалось освободить подход. Запустите показ повторно.");return;}
 if(scopeShow.actor)return;
 scopeShow.wait-=dt;if(scopeShow.wait>0)return;
 if(scopeShow.cursor>=scopePlan.length){scopeShow.active=false;cfo.scope.planning.setView("all");scopeLabel("done","Четыре решения приняты. Сравните A и B.");return;}
 if(!chooseScopeActor()){scopeShow.wait=.6;scopeShow.attempts++;scopeLabel("waiting","Ожидаем свободный подход к столу");}
}
function scopeActorTick(v,dt,animateRig,moved){
 const a=v.scopeDemo;if(!a||scopeShow.actor!==a)return;
 const s=cfo.scope,r=s.root,token=s.planning.token;
 a.total+=dt;a.distance+=moved;
 if(a.total>55||!isActuallyVisible(r)||r.position.distanceTo(a.origin)>.001||!navigable(v.x,v.z)){releaseScopeActor(true);return;}
 const wrist=new THREE.Vector3(r.position.x+a.dock.x,1.168,r.position.z+1.52);
 if(a.stage==="approach"){
  if(v.state==="idle"){a.stage="turn";a.t=0;scopeLabel("turn",cityNames[v.index]+": поворачивается к модульной консоли");}
  return;
 }
 if(a.stage==="turn"){
  const angle=Math.atan2(r.position.x+a.dock.x-v.x,r.position.z+a.dock.z-v.z)-v.yaw;
  if(Math.abs(Math.atan2(Math.sin(angle),Math.cos(angle)))<.10){a.stage="present";a.t=0;scopeLabel("present",cityNames[v.index]+": устанавливает модуль «"+s.planning.names[a.plan.type]+"»");}
  return;
 }
 a.t+=dt;
 if(a.stage==="present"){
  const weight=THREE.MathUtils.smoothstep(a.t,0,.68)*(1-THREE.MathUtils.smoothstep(a.t,1.8,2.4));
  const reach=animateRig?cityReach(v,wrist,weight,a.side??null):null;
  if(reach){
   if(a.t>=.25&&!a.side)a.side=reach.side;
   if(a.t<1.10){
    token.visible=true;const local=r.worldToLocal(reach.point.clone().add(new THREE.Vector3(0,-.045,-.065)));
    if(a.t>.85)local.lerp(new THREE.Vector3(a.dock.x,1.119,a.dock.z),THREE.MathUtils.smoothstep(a.t,.85,1.10));token.position.copy(local);
   }
  }
  if(a.t>=1.10&&!a.committed){
   if(!reach||reach.error>.14){releaseScopeActor(true);return;}
   const before=s.state.tiles[a.plan.tile];
   if(!s.act(a.plan.tile,a.plan.type)){cancelScopeShow("Квартал уже изменён. Запустите новый показ.");return;}
   a.committed=true;a.contact=reach.error;token.visible=true;token.position.set(a.dock.x,1.119,a.dock.z);
   s.planning.setView(a.plan.type==="home"?"access":a.plan.type);
   scopeShow.used.push(v.index);scopeShow.log.push({actor:cityNames[v.index],index:v.index,tile:a.plan.tile,from:before,to:a.plan.type,contact:reach.error,distance:a.distance,access:s.state.access,green:s.state.green,jobs:s.state.jobs,minutes:{...s.state.minutes}});
   scopeShow.cursor++;scopeLabel("swap","Квартал "+(a.plan.tile+1)+" заменён: "+s.planning.names[before]+" → "+s.planning.names[a.plan.type]);
  }
  if(a.t>=2.4){a.stage="watch";a.t=0;scopeLabel("watch",cityNames[v.index]+": оценивает новые маршруты");}
 }else if(a.stage==="watch"&&a.t>=3.0){
  releaseScopeActor();scopeShow.wait=.7;scopeShow.attempts=0;
  scopeLabel("waiting","Решение "+scopeShow.cursor+"/4 принято. Следующий участник.");
 }
}

function updateVisitor(v,dt,animateRig=true) {
 let moved=0;const oldYaw=v.yaw;
 if(v.state==="idle"&&v.scopeDemo){
  v.velocity=0;v.wait=1;const a=v.scopeDemo;turnVisitor(v,cfo.scope.root.position.x+a.dock.x,cfo.scope.root.position.z+a.dock.z,dt);
 }else if(v.state==="idle"&&v.cityDemo){
  v.velocity=0;v.wait=1;
  turnVisitor(v,cfo.city.root.position.x,cfo.city.root.position.z,dt);
 }else if(v.state==="idle"){
  v.velocity=0;v.wait-=dt;
  if(v.poi&&v.wait>0){
   const angle=turnVisitor(v,v.poi.look[0],v.poi.look[1],dt);
   if(!v.didInteract&&Math.abs(angle)<.16){
    v.didInteract=true;v.lastStation=v.poi.station;v.recent.push(v.lastStation);if(v.recent.length>3)v.recent.shift();
    v.history.push(v.lastStation);v.arrivals++;
    const waveSafe=navigable(v.x,v.z,.22)&&peers(v).every(o=>Math.hypot(o.x-v.x,o.z-v.z)>PEER_CLEARANCE+.35);
    v.gesture=v.play?.[waveSafe?v.index%2:0]||null;if(v.gesture){v.gesture.reset().play();}
    if(extendedMode&&v.lastStation.startsWith("cfo-"))cfo.avatarInteract(v.lastStation,v.index);
   }
  }
  if(v.wait<=0)chooseDestination(v);
 }else{
  while(v.path.length&&Math.hypot(v.path[0].x-v.x,v.path[0].z-v.z)<.022)v.path.shift();
  const p=v.path[0];
  if(!p){v.state="idle";v.wait=v.poi?3.4+Math.random()*4.1:.4+Math.random();v.velocity=0;v.didInteract=false;}
  else{
   const dx=p.x-v.x,dz=p.z-v.z,d=Math.hypot(dx,dz),desired=Math.atan2(dx,dz);turnVisitor(v,p.x,p.z,dt);
   const angle=Math.abs(Math.atan2(Math.sin(desired-v.yaw),Math.cos(desired-v.yaw)));
   // Turn first, then advance. Never translate sideways while playing a forward walk.
   if(angle>.16){v.velocity=0;v.stuck=0;}
   else{
    let target=v.speed*Math.cos(angle);
    if(v.path.length===1)target=Math.min(target,Math.sqrt(2*1.05*d));
    else if(d<.58){const q=v.path[1],next=Math.atan2(q.x-p.x,q.z-p.z),bend=Math.abs(Math.atan2(Math.sin(next-v.yaw),Math.cos(next-v.yaw)));target=Math.min(target,v.speed*(1-Math.min(1,bend/Math.PI)*.74));}
    const others=peers(v),forward=others.filter(o=>((o.x-v.x)*dx+(o.z-v.z)*dz)>0).map(o=>Math.hypot(o.x-v.x,o.z-v.z)),near=forward.length?Math.min(...forward):99;
    if(near<PEER_CLEARANCE+.62)target=Math.min(target,Math.max(.06,(near-PEER_CLEARANCE)*1.5));
    v.velocity+=Math.max(-1.9*dt,Math.min(1.05*dt,target-v.velocity));
    const step=Math.min(d,v.velocity*dt),candidate={x:v.x+dx/d*step,z:v.z+dz/d*step};
    const safe=step>0&&clearSegment(v,candidate)&&peerClear(v,candidate);
    if(safe){v.x=candidate.x;v.z=candidate.z;moved=step;v.stuck=0;}
    else{v.velocity=0;v.stuck+=dt;}
    if(v.stuck>.85+v.index*.19){
     const close=others.filter(o=>Math.hypot(o.x-v.x,o.z-v.z)<PEER_CLEARANCE+.32);
     if(close.length){
      const retreat=walkable.filter(q=>{const d=Math.hypot(q.x-v.x,q.z-v.z);return d>.28&&d<2.1&&others.every(o=>Math.hypot(q.x-o.x,q.z-o.z)>PEER_CLEARANCE+.16)&&peerClear(v,q)&&clearSegment(v,q);}).sort((a,b)=>Math.hypot(a.x-v.x,a.z-v.z)-Math.hypot(b.x-v.x,b.z-v.z))[0];
      if(retreat){if(v.cityDemo)cancelCityActor();if(v.scopeDemo)releaseScopeActor(true);v.state="walk";v.path=[retreat];v.goal=retreat;v.poi=null;v.stuck=0;}
      else {if(v.cityDemo)cancelCityActor();if(v.scopeDemo)releaseScopeActor(true);chooseDestination(v,others);}
     }else {if(v.cityDemo)cancelCityActor();if(v.scopeDemo)releaseScopeActor(true);chooseDestination(v,others.filter(o=>Math.hypot(o.x-v.x,o.z-v.z)<3.2));}
    }
   }
  }
 }
 v.holder.position.set(v.x,0,v.z);v.holder.rotation.y=v.yaw;
 if(animateRig)applyGait(v,dt,moved,v.yaw-oldYaw);
 if(v.cityDemo)cityActorTick(v,dt,animateRig);
 if(v.scopeDemo)scopeActorTick(v,dt,animateRig,moved);
}

function turnVisitor(v,x,z,dt) {
  const desired=Math.atan2(x-v.x,z-v.z);
  const diff=Math.atan2(Math.sin(desired-v.yaw),Math.cos(desired-v.yaw));
  v.yaw+=Math.max(-2.45*dt,Math.min(2.45*dt,diff));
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
    mesh.castShadow = !mobileGPU;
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
  const hips=rig.getObjectByName("mixamorigHips");
  const rest=hips?hips.position.clone():new THREE.Vector3();
  const rootAudit=[];
  const makeAction=function(name){
    const original=THREE.AnimationClip.findByName(gltf.animations||[],name);
    if(!original)return null;
    const clip=original.clone();let stride=.98;
    // The exported Walk clip starts with an absolute translation of -1.2/-1.45 m.
    // Remove BOTH the constant origin offset and the accumulated travel; holder owns world motion.
    clip.tracks.forEach(track=>{
      if(!/Hips.*\.position$/i.test(track.name)||track.getValueSize()!==3)return;
      const values=track.values,n=track.times.length,duration=Math.max(1e-6,track.times[n-1]-track.times[0]);
      const first=[values[0],values[2]],last=[values[(n-1)*3],values[(n-1)*3+2]];
      if(name==="Walk"){const measured=Math.hypot(last[0]-first[0],last[1]-first[1])/duration;if(measured>.25&&measured<3)stride=measured;}
      for(let i=0;i<n;i++){
       const t=(track.times[i]-track.times[0])/duration;
       values[i*3]=rest.x+THREE.MathUtils.clamp(values[i*3]-(first[0]+(last[0]-first[0])*t),-.075,.075);
       values[i*3+2]=rest.z+THREE.MathUtils.clamp(values[i*3+2]-(first[1]+(last[1]-first[1])*t),-.085,.085);
      }
      rootAudit.push({clip:name,first,last,stride});
    });
    const action=mixer.clipAction(clip).play();action.cfoStrideSpeed=stride;return action;
  };
  holder.userData.rootMotionAudit=rootAudit;

  const idle=makeAction("Idle"),walk=makeAction("Walk")||idle;const gestures=[makeAction("Talk"),makeAction("Wave")];gestures.forEach(a=>a?.setEffectiveWeight(0));
  if(idle)idle.setEffectiveWeight(1);
  if(walk&&walk!==idle)walk.setEffectiveWeight(0);
  initVisitor(holder,person,mixer,walk,idle,gestures);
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

const CAMERAS={plan:{pos:new THREE.Vector3(10.27,37,15.951),target:new THREE.Vector3(10.27,0,15.94)},axon:{pos:new THREE.Vector3(31,29,39),target:new THREE.Vector3(10.27,.5,15.94)},overview:{pos:new THREE.Vector3(10.4,3.25,25.9),target:new THREE.Vector3(8.6,.90,16)},transport:{pos:new THREE.Vector3(13.8,2.1,20.1),target:new THREE.Vector3(8.702,1,15.966)},naukograds:{pos:new THREE.Vector3(7.7,2.55,25.0),target:new THREE.Vector3(3.8,.85,21.8)},ring:{pos:new THREE.Vector3(13.2,2.1,11.8),target:new THREE.Vector3(10.75,.85,6.631)},visitor:{pos:new THREE.Vector3(9.6,1.65,25.7),target:new THREE.Vector3(8.7,1.25,15.97)}};
function applyArchitectureMode(name){const cut=name==="plan"||name==="axon"||name.endsWith("Top");ceiling.visible=!cut;stripLight.visible=!cut;ceilingTech.visible=!cut;exhibitGraphicGroup.visible=!cut&&!cfoMode;sourceInlays.visible=cut&&!cfoMode;wallsGroup.scale.y=name==="axon"?.38:1;planOverlay.visible=name==="plan"&&!cfoMode;for(const a of proposalAssemblies)a.line.visible=name==="plan";}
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
if(cfoMode){
 CAMERAS.overview={pos:new THREE.Vector3(12.5,3.3,25.9),target:new THREE.Vector3(8.7,1.05,20)};
 CAMERAS.robots={pos:new THREE.Vector3(17.6,2.85,12.3),target:new THREE.Vector3(14,1.65,8.8)};
 CAMERAS.city={pos:new THREE.Vector3(11.9,3.45,25.25),target:new THREE.Vector3(8.7,1.02,20)};
 CAMERAS.cityTop={pos:new THREE.Vector3(8.7,7.8,20.001),target:new THREE.Vector3(8.7,.80,20)};
}
function cfoCamera(name,id,top=false){
 if(!extendedMode)return;
 const e=editable.get(id);if(!e)return;const x=e.root.position.x,z=e.root.position.z;
 const target=new THREE.Vector3(x,top?.84:id==="cfo-transform"?1.82:1.07,z);
 let pos=top?new THREE.Vector3(x,7.65,z+.001):new THREE.Vector3(x+(id==="cfo-transform"?4.55:id==="cfo-family"?2.7:id==="cfo-city"?3.45:3.0),id==="cfo-family"?3.35:id==="cfo-city"?3.35:3.10,z+(id==="cfo-family"?3.1:id==="cfo-city"?4.40:3.75));
 if(id==="cfo-transform"&&!top){
  // Front three-quarter view: local +Z faces the room after the wall's 90-degree rotation.
  const rel=new THREE.Vector3(-1.82,2.42,5.25).applyAxisAngle(new THREE.Vector3(0,1,0),e.root.rotation.y);
  pos=new THREE.Vector3(x+rel.x,2.42,z+rel.z);target.set(x-.12,1.94,z);
 }
 if(!top){const q=nearest(pos.x,pos.z);if(q){pos.x=q.x;pos.z=q.z;}}
 CAMERAS[name]={pos,target};
}
function refreshCfoCameras(){if(!extendedMode)return;CAMERAS.axon={pos:new THREE.Vector3(26.1,22.0,33.4),target:new THREE.Vector3(10.27,.55,15.94)};for(const [name,id] of [["family","cfo-family"],["scope","cfo-scope"],["transform","cfo-transform"],["city","cfo-city"]]){cfoCamera(name,id);cfoCamera(name+"Top",id,true);}
 const se=editable.get("cfo-scope");if(se){const x=se.root.position.x,z=se.root.position.z;CAMERAS.scopeActor={pos:new THREE.Vector3(x-3.1,3.55,z+4.9),target:new THREE.Vector3(x,.96,z+.45)};}
 const ce=editable.get("cfo-city");if(ce){const x=ce.root.position.x,z=ce.root.position.z;CAMERAS.cityActor={pos:new THREE.Vector3(x+4.9,3.55,z+5.0),target:new THREE.Vector3(x,.96,z+.38)};}
 const e=editable.get("cfo-robots");if(e){const d=e.root.position.clone().sub(e.origin);CAMERAS.robots={pos:new THREE.Vector3(15.65,2.62,13.35).add(d),target:new THREE.Vector3(14,1.95,8.8).add(d)};CAMERAS.robotsDepth={pos:new THREE.Vector3(17.65,2.95,12.55).add(d),target:new THREE.Vector3(14,1.98,9.20).add(d)};}
}
refreshCfoCameras();
const initialCameraName=CAMERAS[hashName]?hashName:CAMERAS[sharedState?.camera]?sharedState.camera:CAMERAS[sharedState?.zone]?sharedState.zone:(cfoMode?"axon":"overview");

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
  applyArchitectureMode(currentCamera);
  if(currentCamera==="plan")preset.pos.y=Math.max(37,22/Math.max(.35,camera.aspect));
  if(currentCamera==="scopeTop")preset.pos.y=Math.max(5.45,.90+5.25/(2*Math.tan(THREE.MathUtils.degToRad(camera.fov*.5))*Math.max(.35,camera.aspect)));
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
  pos: new THREE.Vector3(9.6,1.65,25.7),
  keys: new Set(),
  dragging: false
};

let pointerStart=null,suppressClick=false,panPointer=null;
const activePointers=new Map();
let pinchDistance=0;
function syncOrbitFromCamera(){
 view.anim=null;const dir=camera.position.clone().sub(view.target);orbit.center.copy(view.target);
 orbit.radius=dir.length();orbit.theta=Math.atan2(dir.x,dir.z);orbit.phi=Math.acos(Math.max(-1,Math.min(1,dir.y/Math.max(.001,dir.length()))));
}
canvas.addEventListener("contextmenu",event=>event.preventDefault());
function zoomOrbit(factor) {
  if(walk.active)return;
  view.anim=null;
  orbit.radius=Math.max(3,Math.min(65,orbit.radius*factor));
}
canvas.addEventListener("pointerdown",event=>{
  if(event.pointerType==="mouse"&&event.button===2&&!walk.active){
    event.preventDefault();syncOrbitFromCamera();panPointer={id:event.pointerId,x:event.clientX,y:event.clientY};
    canvas.setPointerCapture?.(event.pointerId);canvas.style.cursor="grabbing";suppressClick=true;return;
  }
  if(event.button!==0&&event.pointerType==="mouse")return;
  if(beginEditPointer(event))return;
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
  if(panPointer?.id===event.pointerId){panPointer=null;canvas.style.cursor=selectedEdit?"grab":"";return;}
  if(endEditPointer(event))return;
  activePointers.delete(event.pointerId);orbit.dragging=false;walk.dragging=false;pinchDistance=0;
}
canvas.addEventListener("pointerup",endPointer);
canvas.addEventListener("pointercancel",endPointer);
canvas.addEventListener("lostpointercapture",endPointer);
canvas.addEventListener("pointermove",event=>{
  if(panPointer?.id===event.pointerId){
   const dx=event.clientX-panPointer.x,dy=event.clientY-panPointer.y;
   panPointer.x=event.clientX;panPointer.y=event.clientY;
   const scale=2*orbit.radius*Math.tan(THREE.MathUtils.degToRad(camera.fov/2))/Math.max(1,canvas.clientHeight);
   const right=new THREE.Vector3(1,0,0).applyQuaternion(camera.quaternion),up=new THREE.Vector3(0,1,0).applyQuaternion(camera.quaternion);
   orbit.center.addScaledVector(right,-dx*scale).addScaledVector(up,dy*scale);
   updateOrbit();view.target.copy(orbit.center);view.position.copy(orbit.position);applyCamera();return;
  }
  if(moveEditPointer(event))return;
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
  if(active)clearEditSelection();
  walk.active=active;clearWalkKeys();view.anim=null;
  if(shell)shell.dataset.walking=String(active);
  if(walkButton){walkButton.setAttribute("aria-pressed",String(active));walkButton.classList.toggle("is-active",active);}
  if(active){
    applyArchitectureMode("visitor");
    document.querySelectorAll("[data-camera]").forEach(b=>{b.classList.remove("is-active");b.setAttribute("aria-pressed","false");});
    const p=nearest(9.6,25.7);walk.pos.set(p.x,1.65,p.z);walk.yaw=-.9;walk.pitch=-.02;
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
  if(suppressClick||walk.active||selectedEdit)return;
  if(proposalMode){const picked=pickEditable(event);if(picked?.entry?.proposal){selectEdit(picked.entry);return;}}
  const rect = canvas.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(clickables, false).filter(h=>isActuallyVisible(h.object));
  if (hits.length) {
    document.dispatchEvent(new CustomEvent("exhibit:select", { detail: { id: hits[0].object.userData.exhibitId } }));
  }
});

// Layout editor: non-destructive, floor-plane placement and restore.
const editSelect=document.getElementById("layoutObject");
const editPanel=document.getElementById("layoutPanel");
const editToolbar=document.getElementById("editToolbar");
const editTitle=document.getElementById("editObjectTitle");
const editStatus=document.getElementById("layoutStatus");
const editHint=document.getElementById("editHint");
const deletedList=document.getElementById("deletedExhibits");
const deletedCount=document.getElementById("deletedCount");
const editMove=document.getElementById("editMove");
const editDelete=document.getElementById("editDelete");
const editCancel=document.getElementById("editCancel");
let selectedEdit=null,editDrag=null,placeMode=false,editBox=null;
function isActuallyVisible(o){for(let p=o;p;p=p.parent)if(!p.visible)return false;return true;}
function editMessage(msg,error=false){editStatus.textContent=msg;editStatus.dataset.error=String(error);editHint.textContent=msg;}
function rayAt(e){
 const rect=canvas.getBoundingClientRect();camera.updateMatrixWorld(true);
 pointer.set((e.clientX-rect.left)/rect.width*2-1,-((e.clientY-rect.top)/rect.height)*2+1);
 raycaster.setFromCamera(pointer,camera);return raycaster.ray;
}
function editRootOf(o){for(let p=o;p;p=p.parent)if(p.userData?.editId)return editable.get(p.userData.editId);return null;}
function pickEditable(e){
 rayAt(e);const meshes=[];
 scene.traverse(o=>{if(o.isMesh&&isActuallyVisible(o)&&!o.userData.nonPhysical&&o!==editBox&&o.material!==contactMaterial&&o.material!==aoMaterial)meshes.push(o);});
 const hits=raycaster.intersectObjects(meshes,false);
 for(const h of hits){
  const entry=editRootOf(h.object);
  if(entry&&!entry.removed)return {entry,point:h.point.clone()};
  // Opaque architecture and other meshes occlude a hidden exhibit.
  if(h.object!==floor&&h.object.material?.transparent!==true)return null;
  if(h.object===floor)return null;
 }
 return null;
}
function rayPlane(e,y){return rayAt(e).intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),-y),new THREE.Vector3());}
function refreshEditBox(valid=true){
 if(editBox){scene.remove(editBox);editBox.geometry.dispose();editBox.material.dispose();editBox=null;}
 if(!selectedEdit||selectedEdit.removed)return;
 const e=selectedEdit,poly=footprintAt(e);
 const points=poly.map(([x,z])=>new THREE.Vector3(x,.045,z));
 editBox=new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:valid?0xffbc62:0xff5463,depthTest:false,transparent:true,opacity:.95}));
 editBox.renderOrder=999;editBox.userData.nonPhysical=true;scene.add(editBox);
}
function refreshEditPanel(){
 const selected=selectedEdit?.id||"";
 editSelect.replaceChildren(new Option("Выбрать экспонат…",""));
 for(const e of editable.values())if(!e.removed&&!e.modeHidden)editSelect.add(new Option(e.name,e.id));
 editSelect.value=selected;
 deletedList.replaceChildren();
 const removed=[...editable.values()].filter(e=>e.removed&&!e.modeHidden);
 deletedCount.textContent=String(removed.length);
 if(!removed.length){const p=document.createElement("p");p.className="layout-empty";p.textContent="Нет удалённых экспонатов.";deletedList.append(p);}
 for(const e of removed){const btn=document.createElement("button");btn.type="button";btn.dataset.restore=e.id;btn.textContent="↶ Вернуть · "+e.name;btn.addEventListener("click",()=>restoreEdit(e));deletedList.append(btn);}
 editToolbar.hidden=!selectedEdit;editTitle.textContent=selectedEdit?.name||"";
 editMove.setAttribute("aria-pressed",String(placeMode));
 shell.dataset.editing=String(!!selectedEdit);
}
const proposalPanel=document.getElementById("proposalDetails");
const proposalInfo=document.getElementById("proposalInfo");
const proposalMechanism=document.getElementById("proposalMechanism");
function updateProposalDetails(e){
 const p=e?.proposal;proposalPanel.hidden=!p;
 if(!p)return;
 proposalInfo.textContent=p.description+" Исходная зона: "+p.sourceZone+". Рабочий конверт "+p.working.join(" × ")+" м. "+p.sourceStatus+".";
 proposalMechanism.href="https://fazafilms.ru/golden-ring/interactives/apparatus.html?scene="+encodeURIComponent(p.id);
}
function selectEdit(e){
 if(!e||e.removed||e.modeHidden)return;
 if(walk.active)setWalk(false,false);
 selectedEdit=e;placeMode=false;editDrag=null;canvas.style.cursor="grab";if(cfoMode){cityInteract=false;if(extendedMode){activeStation=null;showStationPanel(e.id,true);syncExtendedUi();}syncCfoUi();}
 refreshEditBox();refreshEditPanel();highlight(e.card);updateProposalDetails(e);
 editMessage(e.wall?"Экран: перетащите вдоль стены или нажмите «Переместить».":"Перетащите экспонат левой кнопкой или нажмите «Переместить» и укажите место.");
}
function clearEditSelection(){
 if(editDrag){editDrag.entry.root.position.copy(editDrag.start);editDrag=null;}
 selectedEdit=null;placeMode=false;canvas.style.cursor="";refreshEditBox();refreshEditPanel();updateProposalDetails(null);
}
function orient(a,b,c){return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);}
function intersects(a,b,c,d){
 const eps=1e-7;
 if(Math.max(a[0],b[0])+eps<Math.min(c[0],d[0])||Math.max(c[0],d[0])+eps<Math.min(a[0],b[0])||Math.max(a[1],b[1])+eps<Math.min(c[1],d[1])||Math.max(c[1],d[1])+eps<Math.min(a[1],b[1]))return false;
 return orient(a,b,c)*orient(a,b,d)<=eps&&orient(c,d,a)*orient(c,d,b)<=eps;
}
function polygonsOverlap(a,b){
 if(a.some(p=>inPoly(...p,b))||b.some(p=>inPoly(...p,a)))return true;
 const edges=edgesOf(b);return edgesOf(a).some(e=>edges.some(f=>intersects(e.a,e.b,f.a,f.b)));
}
function validPlacement(e,x,z,ignoreVisitors=false){
 if(!Number.isFinite(x)||!Number.isFinite(z))return "Не удалось определить точку.";
 const poly=footprintAt(e,x,z);
 if(e.wall){
  if(Math.abs(x-e.origin.x)>.001||z<14.98||z>25.57)return "Экран перемещается только вдоль своей стены.";
 }else{
  if(poly.some(([x,z])=>!pointInHall(x,z)))return "Экспонат выходит за контур павильона.";
  if(edgesOf(poly).some(a=>hallEdges.some(b=>intersects(a.a,a.b,b.a,b.b))))return "Экспонат пересекает границу зала.";
  if(SOURCE_WALLS.some(p=>polygonsOverlap(poly,p)))return "Экспонат пересекает стену.";
 }
 for(const other of editable.values())if(other!==e&&!other.removed&&!other.modeHidden&&polygonsOverlap(poly,footprintAt(other)))return "Место занято: "+other.name+".";
 if(!ignoreVisitors){
  const edges=edgesOf(poly);
  if(visitors.some(v=>inPoly(v.x,v.z,poly)||nearEdges(v.x,v.z,AVATAR_RADIUS+.03,edges)))return "На этом месте посетитель. Выберите другое место.";
 }
 return "";
}
function recalcAfterEdit(){
 if(extendedMode&&scopeShow.active)cancelScopeShow("Расстановка изменена.");
 if(cityActor)cancelCityActor();
 buildNavigation();updatePOIS();refreshCfoCameras();
 for(const v of visitors){
  v.path=[];v.goal=null;v.poi=null;v.state="idle";v.wait=.15;v.velocity=0;v.stuck=0;v.recent=[];
  if(!navigable(v.x,v.z)){const near=nearest(v.x,v.z,peers(v));if(near){v.x=near.x;v.z=near.z;v.holder.position.set(v.x,0,v.z);}}
 }
 if(walk.active&&!navigable(walk.pos.x,walk.pos.z)){const near=nearest(walk.pos.x,walk.pos.z);if(near)walk.pos.set(near.x,1.65,near.z);}
 lastMirror=-1000;refreshEditBox();refreshEditPanel();return persistLayout();
}
function commitPosition(e,x,z){
 if(e.wall){x=e.origin.x;z=Math.max(14.98,Math.min(25.57,z));}
 const issue=validPlacement(e,x,z);
 if(issue){editMessage(issue,true);return false;}
 const old=e.root.position.clone();
 e.root.position.x=x;e.root.position.z=z;scene.updateMatrixWorld(true);
 // Reject any layout that removes the usable hall or splits the occupied north/south areas.
 buildNavigation();
 if(walkable.length<500||!walkable.some(p=>p.z<13)||!walkable.some(p=>p.z>18)){
  e.root.position.copy(old);buildNavigation();updatePOIS();editMessage("Перестановка перекрывает основной проход.",true);return false;
 }
 const saved=recalcAfterEdit();
 editMessage(saved?"Перестановка сохранена. Маршруты пересчитаны.":"Перестановка выполнена, но браузер не сохранил её.");
 return true;
}
function removeEdit(e){
 if(!e||e.removed||e.modeHidden)return;
 e.removed=true;e.root.visible=false;clearEditSelection();
 const saved=recalcAfterEdit();editMessage(saved?"Удалено: "+e.name+". Вернуть можно в панели.":"Удалено в текущем сеансе.");
}
function restoreEdit(e){
 if(!e.removed)return;
 let x=e.root.position.x,z=e.root.position.z;
 let issue=validPlacement(e,x,z);
 // Original layout contained a few close/overlapping decorative shapes. A saved original may be restored
 // if all other intersecting exhibits remain in their original positions.
 const baseline=Math.abs(x-e.origin.x)<1e-6&&Math.abs(z-e.origin.z)<1e-6;
 if(issue&&baseline){
  const original=footprintAt(e),movedConflict=[...editable.values()].some(o=>o!==e&&!o.removed&&!o.modeHidden&&(o.root.position.distanceTo(o.origin)>.001)&&polygonsOverlap(original,footprintAt(o)));
  const personConflict=visitors.some(v=>inPoly(v.x,v.z,original)||nearEdges(v.x,v.z,AVATAR_RADIUS+.03,edgesOf(original)));
  if(!movedConflict&&!personConflict)issue="";
 }
 if(issue){editMessage("Нельзя вернуть на прежнее место: "+issue+" Освободите место.",true);return;}
 e.removed=false;e.root.visible=true;const saved=recalcAfterEdit();selectEdit(e);editMessage(saved?"Возвращён: "+e.name+".":"Возвращён в текущем сеансе.");
}
function beginEditPointer(ev){
 if(walk.active||!selectedEdit||ev.button!==0)return false;
 const e=selectedEdit;
 if(placeMode){
  const q=rayPlane(ev,0);suppressClick=true;
  if(q&&commitPosition(e,q.x,q.z)){placeMode=false;refreshEditPanel();}
  else if(!q)editMessage("Не видно пола. Выберите вид сверху.",true);
  return true;
 }
 const hit=pickEditable(ev);
 if(hit?.entry!==e)return false;
 const y=e.wall?1.7:Math.max(.12,Math.min(hit.point.y,2.7));
 const q=rayPlane(ev,y);if(!q){editMessage("Выберите вид сверху для точной перестановки.",true);return true;}
 editDrag={entry:e,id:ev.pointerId,start:e.root.position.clone(),anchor:q.clone(),y,screenX:ev.clientX,screenY:ev.clientY,moved:false,valid:true};
 canvas.setPointerCapture?.(ev.pointerId);suppressClick=true;canvas.style.cursor="grabbing";return true;
}
function moveEditPointer(ev){
 if(!editDrag||editDrag.id!==ev.pointerId)return false;
 const d=editDrag;
 if(!d.moved&&Math.hypot(ev.clientX-d.screenX,ev.clientY-d.screenY)<4)return true;
 const q=rayPlane(ev,d.y);if(!q)return true;
 d.moved=true;
 let x=d.start.x+q.x-d.anchor.x,z=d.start.z+q.z-d.anchor.z;
 if(d.entry.wall){x=d.entry.origin.x;z=Math.max(14.98,Math.min(25.57,z));}
 d.issue=validPlacement(d.entry,x,z);d.valid=!d.issue;
 if(d.valid){d.entry.root.position.x=x;d.entry.root.position.z=z;}else{d.entry.root.position.copy(d.start);}
 refreshEditBox(d.valid);editMessage(d.valid?"Отпустите кнопку, чтобы сохранить новое место.":d.issue,!d.valid);return true;
}
function endEditPointer(ev){
 if(!editDrag||editDrag.id!==ev.pointerId)return false;
 const d=editDrag;editDrag=null;canvas.style.cursor="grab";
 const target=d.entry.root.position.clone();d.entry.root.position.copy(d.start);
 if(ev.type==="pointerup"&&d.moved&&d.valid)commitPosition(d.entry,target.x,target.z);
 else {refreshEditBox();if(d.moved)editMessage(d.issue||"Перемещение отменено.",!!d.issue);}
 return true;
}
canvas.addEventListener("dblclick",ev=>{
 if(walk.active||ev.button!==0)return;ev.preventDefault();ev.stopPropagation();
 const h=pickEditable(ev);if(h)selectEdit(h.entry);else clearEditSelection();
});
editSelect.addEventListener("change",()=>{const e=editable.get(editSelect.value);if(e)selectEdit(e);else clearEditSelection();});
editMove.addEventListener("click",()=>{if(!selectedEdit)return;placeMode=!placeMode;refreshEditPanel();editMessage(placeMode?"Щёлкните по новому месту на полу. Esc — отмена.":"Перетащите экспонат левой кнопкой.");});
editDelete.addEventListener("click",()=>removeEdit(selectedEdit));
editCancel.addEventListener("click",()=>{clearEditSelection();editMessage("Выбор снят.");});
document.getElementById("resetLayout").addEventListener("click",()=>{
 if(!confirm("Вернуть все экспонаты в исходное положение?"))return;
 clearEditSelection();for(const e of editable.values()){e.root.position.copy(e.origin);e.removed=false;e.root.visible=!e.modeHidden;}
 recalcAfterEdit();editMessage("Исходная расстановка восстановлена.");
});
document.getElementById("layoutTopView").addEventListener("click",()=>moveCamera("plan"));
window.addEventListener("keydown",ev=>{
 if(!selectedEdit||ev.target?.matches?.("input,textarea,select,[contenteditable=true]"))return;
 if(ev.key==="Escape"){ev.preventDefault();clearEditSelection();editMessage("Выбор снят.");}
 else if(ev.key==="Delete"){ev.preventDefault();removeEdit(selectedEdit);}
});
refreshEditPanel();
const cfoPanel=document.getElementById("cfoPanel");
const cfoToggle=document.getElementById("cfoModeButton");
cfoToggle.textContent=cfoMode?"Архив · исходная экспозиция":"Вернуться в новый ЦФО";
cfoToggle.addEventListener("click",()=>{const u=new URL(location.href);u.searchParams.delete("proposals");u.searchParams.delete("extended");u.searchParams.delete("archive");u.searchParams.delete("cfo");if(cfoMode)u.searchParams.set("archive","1");u.hash="interactive";location.href=u.href;});
const cityPanel=document.getElementById("cfoCityPanel"),robotPanel=document.getElementById("cfoRobotPanel");
cityPanel.hidden=robotPanel.hidden=!cfoMode;
document.querySelectorAll("[data-cfo-camera]").forEach(b=>b.hidden=!cfoMode);
let cityInteract=false;
let cfoLastUi="";
function syncCfoUi(){
 if(!cfo)return;
 const s=cfo.city.state,r=cfo.robot.state,summary=[s.blocked.size,s.initialServed,s.served,s.rerouted,Math.ceil(s.remaining),s.playing,s.finished,Math.floor(r.elapsed),r.mode,r.join,r.variant,r.phaseLabel,s.level,s.peakLoss,Math.round(s.disruptionTime),cityInteract,Math.floor(cfo.city.traffic.state.elapsed*2),cfo.city.traffic.state.view,cfo.city.traffic.state.controller,cfo.city.traffic.state.phase,cfo.city.traffic.state.actor,cityActorStatus].join("|");
 if(summary===cfoLastUi)return;cfoLastUi=summary;
 document.getElementById("cityBlocks").textContent=s.blocked.size+"/"+s.budget;
 document.getElementById("cityBefore").textContent=s.initialServed+"/10";
 document.getElementById("cityAfter").textContent=s.served+"/10";
 document.getElementById("cityReroute").textContent=String(s.rerouted);
 document.getElementById("cityClock").textContent=Math.ceil(s.remaining)+" с";
 document.getElementById("cityResult").textContent=s.finished?("ФИНАЛ · "+(s.served===10?"город сохранил все 10 услуг":"команда нарушила "+(10-s.served)+" услуг")+". Пик потерь: "+s.peakLoss+"."):s.blocked.size?"Обходы подсвечены. Недоступно: "+(10-s.served)+" из 10.":"Выберите сеть и поставьте препятствие.";
 document.getElementById("cityScore").textContent="Максимум недоступных: "+s.peakLoss+" · Потери: "+Math.round(s.disruptionTime)+" усл.·с";
 const tr=cfo.city.traffic,report=tr.report();
 document.getElementById("cityView").value=tr.state.view;
 document.getElementById("cityAdaptive").setAttribute("aria-pressed",String(tr.state.controller==="adaptive"));
 document.getElementById("cityAdaptive").textContent=tr.state.controller==="adaptive"?"Фазы: адаптивные":"Фазы: обычные";
 document.getElementById("cityTrafficMetrics").hidden=tr.state.view!=="traffic";
 document.getElementById("cityNetworkMetrics").hidden=tr.state.view!=="networks";
 document.getElementById("cityTrafficDemand").textContent=report.demand+" · "+Math.floor(report.elapsed)+"/60 с";
 document.getElementById("cityWaitFixed").textContent=report.fixed.average.toFixed(1)+" с";
 document.getElementById("cityWaitAdaptive").textContent=report.adaptive.average.toFixed(1)+" с";
 document.getElementById("cityQueue").textContent=report.fixed.queued+" / "+report.adaptive.queued;
 document.getElementById("cityDone").textContent=report.fixed.done+" / "+report.adaptive.done;
 document.getElementById("cityActorStatus").textContent=(tr.state.actor?tr.state.actor+": ":"")+cityActorStatus;
 document.getElementById("cityActorDemo").disabled=!!cityActor||!extendedMode;
 document.getElementById("cityActorCancel").disabled=!cityActor;
 if(tr.state.view==="traffic")document.getElementById("cityResult").textContent=tr.state.phase+" · обходов машин: "+report.fixed.reroutes;
 document.getElementById("robotVariantInfo").textContent=cfo.robot.media.descriptions[r.variant];
 document.getElementById("robotState").textContent=r.running?r.phaseLabel+" · "+Math.floor(r.elapsed)+" / "+r.duration+" с":r.mode==="done"?"Шоу завершено":r.mode==="paused"?"Пауза · "+r.phaseLabel:"Готово · "+r.phaseLabel;
 document.getElementById("cityInteract").setAttribute("aria-pressed",String(cityInteract));
 document.getElementById("cityInteract").textContent=cityInteract?"Блокировка включена · щёлкайте по улицам":"Включить блокировку на столе";
}
if(cfo){
 const layers=document.getElementById("cityLayer");
 for(const l of cfo.city.layers){const opt=new Option(l.name,l.id);layers.add(opt);}
 layers.addEventListener("change",()=>{cancelCityActor();cfo.city.setLayer(layers.value);syncCfoUi();});
 const tv=document.getElementById("cityView");
 tv.addEventListener("change",()=>{cancelCityActor();if(tv.value==="traffic"){layers.value="road";cfo.city.setLayer("road");}cfo.city.traffic.setView(tv.value);syncCfoUi();});
 document.getElementById("cityAdaptive").addEventListener("click",()=>{cancelCityActor();cfo.city.traffic.setView("traffic");cfo.city.traffic.setController(cfo.city.traffic.state.controller==="fixed"?"adaptive":"fixed");syncCfoUi();});
 document.getElementById("cityActorDemo").addEventListener("click",()=>{cityInteract=false;clearEditSelection();if(walk.active)setWalk(false,false);if(startCityActor())moveCamera("cityActor");syncCfoUi();});
 document.getElementById("cityActorCancel").addEventListener("click",()=>{cancelCityActor();syncCfoUi();});
 const lv=document.getElementById("cityLevel");for(const [id,p] of Object.entries(cfo.city.levels))lv.add(new Option(p.label+" · "+p.budget+" блоков / "+p.time+" с",id));lv.value=cfo.city.state.level;
 lv.addEventListener("change",()=>{if(extendedMode)cfo.manual("cfo-city");cfo.city.setLevel(lv.value);syncCfoUi();});
 const variants=document.getElementById("robotVariant");for(const [id,name] of Object.entries(cfo.robot.media.names))variants.add(new Option(name,id));variants.value=cfo.robot.state.variant;
 variants.addEventListener("change",()=>{if(extendedMode)cfo.manual("cfo-robots");cityInteract=false;clearEditSelection();cfo.robot.setVariant(variants.value);moveCamera("robots");syncCfoUi();});
 function enableCity(){clearEditSelection();if(walk.active)setWalk(false,false);cityInteract=true;moveCamera("cityTop");syncCfoUi();}
 document.getElementById("cityInteract").addEventListener("click",()=>{if(cityInteract){cityInteract=false;syncCfoUi();}else enableCity();});
 document.getElementById("cityStart").addEventListener("click",()=>{cancelCityActor();cfo.city.start();enableCity();});
 document.getElementById("cityReset").addEventListener("click",()=>{cancelCityActor();cfo.city.traffic.barrier.visible=false;cfo.city.reset();cityActorStatus="Готов к показу";syncCfoUi();});
 document.getElementById("robotStart").addEventListener("click",()=>{cityInteract=false;clearEditSelection();if(walk.active)setWalk(false,false);moveCamera("robots");cfo.robot.start();syncCfoUi();});
 document.getElementById("robotPause").addEventListener("click",()=>{cfo.robot.stop();syncCfoUi();});
 document.getElementById("robotReset").addEventListener("click",()=>{cfo.robot.reset();syncCfoUi();});
 canvas.addEventListener("click",ev=>{
  if(selectedEdit||walk.active||suppressClick||!isActuallyVisible(cfo.city.root))return;
  if(!cityInteract&&!["city","cityTop","cityActor"].includes(currentCamera))return;
  rayAt(ev);
  if(cfo.city.traffic.state.view==="traffic"){
   const control=raycaster.intersectObjects(cfo.city.traffic.consoleTargets,false)[0];
   if(control){ev.stopImmediatePropagation();ev.preventDefault();cancelCityActor();if(extendedMode)cfo.manual("cfo-city");
    if(control.object.userData.cityConsole==="adaptive")cfo.city.traffic.setController(cfo.city.traffic.state.controller==="fixed"?"adaptive":"fixed");
    else{cfo.city.setLayer("road");cfo.city.toggleBlock(pickCityEdge());}
    syncCfoUi();return;
   }
  }
  if(!cityInteract)return;const hits=raycaster.intersectObjects(cfo.city.edgeTargets,false);
  if(!hits.length)return;ev.stopImmediatePropagation();ev.preventDefault();cfo.city.toggleBlock(hits[0].object.userData.cfoCityEdge);syncCfoUi();
 },true);
 document.getElementById("cityDemo").addEventListener("click",()=>{
  if(!isActuallyVisible(cfo.city.root))return;
  const layer=cfo.city.state.layer,p=cfo.city.state.paths.find(p=>p.layer===layer&&p.path.length>1);
  if(p){const a=p.path[0],b=p.path[1],e=cfo.city.edges.find(e=>(e.a===a&&e.b===b)||(e.a===b&&e.b===a));if(e)cfo.city.toggleBlock(e.id);}
  syncCfoUi();
 });
 syncCfoUi();
}
const extButton=document.getElementById("extendedModeButton");
extButton.textContent=extendedMode?"Базовая версия · 2 прототипа":"Расширенная версия · 5 прототипов";
extButton.addEventListener("click",()=>{const u=new URL(location.href);u.searchParams.delete("proposals");u.searchParams.delete("archive");u.searchParams.delete("cfo");u.searchParams.set("extended",extendedMode?"0":"1");u.hash="interactive";location.href=u.href;});
const extPanel=document.getElementById("cfoExtendedPanel"),catalog=document.getElementById("cfoCatalog");
extPanel.hidden=catalog.hidden=!extendedMode;
document.querySelectorAll("[data-extended-camera]").forEach(b=>b.hidden=!extendedMode);
const qualityBar=document.getElementById("cinemaControls");if(qualityBar)qualityBar.hidden=!extendedMode;
let activeStation=null,extLast="",panelStation=null;
const panelCameras={"cfo-family":"family","cfo-scope":"scope","cfo-transform":"transform","cfo-robots":"robots","cfo-city":"city"};
function stationForCamera(name){return Object.keys(panelCameras).find(id=>name.startsWith(panelCameras[id]))||null;}
function showStationPanel(id,scroll=false){
 if(!extendedMode||!Object.hasOwn(panelCameras,id))return;
 const changed=panelStation!==id;panelStation=id;
 document.querySelectorAll("[data-station-panel]").forEach(el=>{el.hidden=el.dataset.stationPanel!==id;});
 const select=document.getElementById("stationPanelSelect");if(select)select.value=id;
 if(scroll&&changed){const panel=document.querySelector(".viewer-panel");if(panel&&panel.scrollHeight>panel.clientHeight+10)panel.scrollTop=0;}
}

function syncExtendedUi(){
 if(!extendedMode)return;
 const f=cfo.family.state,s=cfo.scope.state,t=cfo.transform.state;
 const key=[visitors.length,f.completed,f.done,s.access,s.distance,s.green,s.changes,s.baseline?.access,s.baseline?.distance,s.baseline?.green,s.homes,s.jobs,JSON.stringify(s.minutes),scopeShow.phase,scopeShow.status,scopeShow.cursor,cfo.scope.planning.view,t.active,t.changes,t.mode,t.auto,activeStation,cfo.getAuto(),...Object.values(cfo.interactionCounts)].join("|");
 if(key===extLast)return;extLast=key;
 document.getElementById("familyCount").textContent=f.completed+"/10";
 document.getElementById("familyStatus").textContent=f.done?"Доставка получена":f.completed===10?"Ровер движется":"Все десять ролей доступны одновременно.";
 document.getElementById("scopeAccess").textContent=s.access+"%";
 document.getElementById("scopeDistance").textContent=s.homes?s.distance.toFixed(1):"—";
 document.getElementById("scopeHomes").textContent=s.homes+" / 24";
 document.getElementById("scopeJobs").textContent=s.jobs+" / 24";
 const mins=n=>n===null||n===undefined?"—":n.toFixed(1)+" мин";
 for(const type of ["school","clinic","park","work"]){
  const el=document.querySelector('[data-scope-time="'+type+'"]');el.textContent=mins(s.minutes[type]);
  document.querySelector('[data-scope-cover="'+type+'"]').textContent=s.coverage[type]+"%";
  document.querySelector('[data-scope-before="'+type+'"]').textContent=s.baseline?mins(s.baseline.minutes[type]):"—";
 }
 document.getElementById("scopeOverlay").value=cfo.scope.planning.view;
 document.getElementById("scopeShowStatus").textContent=scopeShow.status;
 document.getElementById("scopeActorDemo").disabled=scopeShow.active;
 document.getElementById("scopeActorCancel").disabled=!scopeShow.active;
 document.getElementById("scopeProgress").textContent=scopeShow.cursor+"/4";
 document.querySelectorAll("[data-scope-role]").forEach((el,i)=>{const a=scopeShow.log[i];el.textContent=a?(a.actor+" · "+cfo.scope.planning.names[a.to]+" ✓"):(i+1)+". "+scopePlan[i].label;el.dataset.done=String(!!a);});

 document.getElementById("scopeGreen").textContent=s.green+"%";
 const signed=n=>n>0?"+"+n:String(n);const b=s.baseline;document.getElementById("scopeCompare").textContent=b?"B − A: доступность "+signed(s.access-b.access)+" п.п. · парки "+signed(s.green-b.green)+" п.п. · рабочие кварталы "+signed(s.jobs-b.jobs)+" · жильё "+signed(s.homes-b.homes):"Сохраните вариант А, затем измените кварталы.";
 document.getElementById("transformCount").textContent=t.active+"/10";
 document.getElementById("transformMode").value=t.mode;
 document.getElementById("transformAuto").setAttribute("aria-pressed",String(t.auto));
 document.getElementById("transformAuto").textContent=t.auto?"Автогалерея: вкл.":"Автогалерея: выкл.";
 document.getElementById("transformPicture").textContent=cfo.transform.modes[t.mode];
 document.getElementById("avatarCount").textContent=visitors.length+"/6";
 document.getElementById("avatarVisits").textContent=Object.values(cfo.interactionCounts).reduce((a,b)=>a+b,0);
 document.querySelectorAll("[data-family-role]").forEach(b=>{const yes=f.roles[Number(b.dataset.familyRole)];b.setAttribute("aria-pressed",String(yes));b.disabled=yes;});
 document.querySelectorAll("[data-transform-role]").forEach(b=>b.setAttribute("aria-pressed",String(t.roles[Number(b.dataset.transformRole)])));
 document.querySelectorAll("[data-station-mode]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.stationMode===activeStation)));
 document.getElementById("autoVisitors").setAttribute("aria-pressed",String(cfo.getAuto()));
 document.getElementById("autoVisitors").textContent=cfo.getAuto()?"Автодемо посетителей: вкл.":"Автодемо посетителей: выкл.";
}
if(extendedMode){
 const $=id=>document.getElementById(id);
 for(const [id,title] of Object.entries({"cfo-family":"Один день семьи","cfo-scope":"CityScope · планировка","cfo-transform":"Кинетическая стена","cfo-robots":"Роборуки","cfo-city":"Город против ИИ"}))$("stationPanelSelect").add(new Option(title,id));
 $("stationPanelSelect").addEventListener("change",()=>{const id=$("stationPanelSelect").value;clearEditSelection();moveCamera(panelCameras[id]);});
 window.addEventListener("camera:change",e=>{
  const id=stationForCamera(e.detail.camera);
  if(id){if(selectedEdit)clearEditSelection();showStationPanel(id,true);activeStation=["cfo-family","cfo-scope","cfo-transform"].includes(id)?id:null;if(id!=="cfo-city")cityInteract=false;syncExtendedUi();}
 });
 showStationPanel(stationForCamera(currentCamera)||"cfo-family");
 function engage(id,cam){clearEditSelection();if(walk.active)setWalk(false,false);cityInteract=false;activeStation=id;cfo.manual(id);moveCamera(cam);syncCfoUi();syncExtendedUi();}
 const roleButtons=$("familyRoles");
 cfo.family.roles.forEach((name,i)=>{const b=document.createElement("button");b.type="button";b.dataset.familyRole=i;b.textContent=(i+1)+". "+name;b.addEventListener("click",()=>{cfo.manual("cfo-family");cfo.family.act(i);syncExtendedUi();});roleButtons.append(b);});
 for(let i=0;i<10;i++){const b=document.createElement("button");b.type="button";b.dataset.transformRole=i;b.textContent=String(i+1);b.addEventListener("click",()=>{cfo.manual("cfo-transform");cfo.transform.act(i);syncExtendedUi();});$("transformRoles").append(b);}
 cfo.scope.types.forEach(t=>$("scopeType").add(new Option(t.name,t.id)));
 $("scopeSave").addEventListener("click",()=>{cancelScopeShow();cfo.manual("cfo-scope");cfo.scope.saveBaseline();syncExtendedUi();});
 $("scopeOverlay").addEventListener("change",()=>{cfo.scope.planning.setView($("scopeOverlay").value);syncExtendedUi();});
 $("scopeActorDemo").addEventListener("click",()=>{clearEditSelection();if(walk.active)setWalk(false,false);cityInteract=false;activeStation=null;if(startScopeShow()){moveCamera("scopeActor");activeStation=null;}syncExtendedUi();});
 $("scopeActorCancel").addEventListener("click",()=>{cancelScopeShow();syncExtendedUi();});

 for(const [id,name] of Object.entries(cfo.transform.modes))$("transformMode").add(new Option(name,id));
 $("transformMode").value=cfo.transform.state.mode;
 $("transformMode").addEventListener("change",()=>{cfo.manual("cfo-transform");cfo.transform.setMode($("transformMode").value);syncExtendedUi();});
 $("transformAuto").addEventListener("click",()=>{cfo.manual("cfo-transform");cfo.transform.setAuto(!cfo.transform.state.auto);syncExtendedUi();});
 $("transformNext").addEventListener("click",()=>{cfo.manual("cfo-transform");const r=cfo.transform,ids=r.sequence,i=ids.indexOf(r.state.mode);r.setMode(ids[(i+1)%ids.length]);syncExtendedUi();});
 $("scopeType").addEventListener("change",()=>{cancelScopeShow();cfo.manual("cfo-scope");cfo.scope.state.selected=$("scopeType").value;});
 $("familyFocus").addEventListener("click",()=>engage("cfo-family","familyTop"));
 $("scopeFocus").addEventListener("click",()=>engage("cfo-scope","scopeTop"));
 $("transformFocus").addEventListener("click",()=>engage("cfo-transform","transform"));
 $("familyReset").addEventListener("click",()=>{cfo.manual("cfo-family");cfo.family.reset();syncExtendedUi();});
 $("scopeReset").addEventListener("click",()=>{cancelScopeShow();Object.assign(scopeShow,{cursor:0,log:[],used:[],phase:"idle",status:"Готов к коллективному показу"});cfo.manual("cfo-scope");cfo.scope.reset();syncExtendedUi();});
 $("transformReset").addEventListener("click",()=>{cfo.manual("cfo-transform");cfo.transform.reset();syncExtendedUi();});
 $("scopeDemo").addEventListener("click",()=>{cancelScopeShow();cfo.manual("cfo-scope");const i=cfo.scope.state.tiles.findIndex(t=>t!==cfo.scope.state.selected);if(i>=0)cfo.scope.act(i);syncExtendedUi();});
 $("autoVisitors").addEventListener("click",()=>{cfo.setAuto(!cfo.getAuto());syncExtendedUi();});
 for(const id of ["cityStart","cityReset","cityDemo","cityInteract","robotStart","robotPause","robotReset"]){
  $(id).addEventListener("click",()=>{const station=id.startsWith("city")?"cfo-city":"cfo-robots";showStationPanel(station);cfo.manual(station);activeStation=null;syncExtendedUi();},true);
 }
 canvas.addEventListener("click",ev=>{
  if(!activeStation||selectedEdit||walk.active||suppressClick)return;
  const st=activeStation,entry=editable.get(st);if(!entry||entry.removed)return;
  rayAt(ev);let targets=[],type="",action=null;
  if(st==="cfo-family"){targets=cfo.family.pads;type="cfoRole";action=i=>cfo.family.act(i);}
  else if(st==="cfo-scope"){if(scopeShow.active)return;targets=cfo.scope.targets;type="cfoScopeTile";action=i=>cfo.scope.act(i);}
  else if(st==="cfo-transform"){targets=cfo.transform.pads;type="cfoTransformRole";action=i=>cfo.transform.act(i);}
  const hits=raycaster.intersectObjects(targets,true);if(!hits.length)return;
  let o=hits[0].object;while(o&&o.userData[type]===undefined)o=o.parent;if(!o)return;
  ev.stopImmediatePropagation();ev.preventDefault();cfo.manual(st);action(o.userData[type]);syncExtendedUi();
 },true);
 canvas.addEventListener("click",ev=>{
  if(selectedEdit||walk.active||suppressClick)return;
  const hit=pickEditable(ev);if(hit&&Object.hasOwn(panelCameras,hit.entry.id)){
   showStationPanel(hit.entry.id,true);syncExtendedUi();
  }
 });
 for(const [id,p] of Object.entries(cfo.specs)){
  const art=document.createElement("article");art.className="cfo-spec";
  const tag=document.createElement("p");tag.className="eyebrow";tag.textContent=p.theme;
  const heading=document.createElement("h3");heading.textContent=p.title;
  const meta=document.createElement("p");meta.className="cfo-spec-meta";meta.textContent=p.roles+" · "+p.duration+" · "+p.foot;
  art.append(tag,heading,meta);
  for(const [label,key] of [["Смысл","meaning"],["Механика","mechanic"],["Физическая версия","hardware"],["Граница прототипа","limit"]]){const d=document.createElement("p"),b=document.createElement("strong");b.textContent=label+": ";d.append(b,document.createTextNode(p[key]));art.append(d);}
  const button=document.createElement("button");button.type="button";button.textContent="Показать в зале";
  button.addEventListener("click",()=>{document.getElementById("interactive").scrollIntoView();const name={"cfo-family":"family","cfo-city":"city","cfo-scope":"scope","cfo-transform":"transform","cfo-robots":"robots"}[id];moveCamera(name);});art.append(button);$("cfoSpecList").append(art);
 }
 $("cfoBrief").hidden=false;$("cfoBrief").querySelector("h3").textContent="Пять прототипов из двадцати точек";
 $("cfoBrief").querySelector("p:last-child").textContent="Текущая 3D-лаборатория: пять виртуальных прототипов, шесть посетителей. Рабочая цель — 20 точек по пяти темам. Это не утверждённая расстановка и не испытание группы из 10 человек.";
 syncExtendedUi();
}
const modeButton=document.getElementById("proposalModeButton");
modeButton.textContent=proposalMode?"Исходная расстановка":"Показать 9 предложений";
modeButton.addEventListener("click",()=>{const u=new URL(location.href);u.searchParams.set("archive","1");u.searchParams.delete("cfo");u.searchParams.delete("extended");if(proposalMode)u.searchParams.delete("proposals");else u.searchParams.set("proposals","1");location.href=u.href;});
const proposalStatus=document.getElementById("proposalStatus");
proposalStatus.textContent=proposalMode?("Предложения Фазы: "+proposalAssemblies.length+" из 9 моделей"+(proposalFailures.length?". Не загружены: "+proposalFailures.join(", "):". Расстановка — отдельный концептуальный вариант.")):"Исходная экспозиция. Предложения Фазы доступны отдельным вариантом.";
document.getElementById("proposalList").hidden=!proposalMode;
for(const a of proposalAssemblies){
 const b=document.createElement("button");b.type="button";b.dataset.proposal=a.p.id;b.textContent=a.p.title;
 b.addEventListener("click",()=>{const e=editable.get("proposal-"+a.p.id);if(e.removed){editMessage("Объект удалён. Верните его из списка удалённых.",true);return;}moveCamera("plan");selectEdit(e);});document.getElementById("proposalList").append(b);
}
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
  if(cinema)cinema.resize(w,h);else renderer.setSize(w, h, false);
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

function renderFrame(){if(cinema)cinema.render(camera,currentCamera==="plan"||currentCamera==="axon"||currentCamera.endsWith("Top"));else renderer.render(scene,camera);}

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

  if(cfo&&!editDrag){cfo.update(dt);syncCfoUi();if(extendedMode)syncExtendedUi();}
  if(!motionPaused&&!editDrag) {
  visitors.forEach(v => updateVisitor(v, dt));
 if(extendedMode)advanceScopeShow(dt);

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

  renderFloorReflection(now);
  renderFrame();
  requestAnimationFrame(animate);
}

resize();
if (shell) shell.dataset.viewerState = "ready";
const loading = document.getElementById("viewerLoading");
if (loading) loading.style.display = "none";

applyArchitectureMode(initialCameraName);
if(initialCameraName==="plan"){CAMERAS.plan.pos.y=Math.max(37,22/Math.max(.35,camera.aspect));view.position.copy(CAMERAS.plan.pos);orbit.radius=presetOrbit(CAMERAS.plan).radius;}
updateOrbit();
applyCamera();
if(sharedState?.exhibitId)highlight(sharedState.exhibitId);
requestAnimationFrame(animate);













