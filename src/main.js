import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

// === ЦЕНТР КООРДИНАТ (Волоколамский кремль, Соборная горка) ===
const CENTER_LAT = 56.0378;
const CENTER_LON = 35.9577;
const METERS_PER_DEG_LAT = 111320;
const METERS_PER_DEG_LON = Math.cos((CENTER_LAT * Math.PI) / 180) * 111320;

const GEOJSON_URL =
  'https://raw.githubusercontent.com/diricabl/volokolamsk1/main/public/volokolamsk.geojson';

function project(lon, lat) {
  return {
    x: (lon - CENTER_LON) * METERS_PER_DEG_LON,
    z: -(lat - CENTER_LAT) * METERS_PER_DEG_LAT,
  };
}

function getTerrainHeight(x, z) {
  const distSq = x * x + z * z;
  const kremlinHill = 14 * Math.exp(-distSq / (240 * 240));
  const rolling =
    Math.sin(x * 0.0007) * Math.cos(z * 0.0006) * 12 +
    Math.sin(x * 0.0018 + z * 0.0012) * 3.5;
  return kremlinHill + rolling;
}

// === СЦЕНА, КАМЕРА, РЕНДЕРЕР ===
const scene = new THREE.Scene();
scene.background = new THREE.Color('#2c3a4f');
scene.fog = new THREE.FogExp2('#c89c78', 0.00018);

const camera = new THREE.PerspectiveCamera(
  50,
  window.innerWidth / window.innerHeight,
  1,
  25000
);
camera.position.set(1400, 820, 1800);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
(document.getElementById('app') || document.body).appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.maxPolarAngle = Math.PI / 2 - 0.02;
controls.minDistance = 40;
controls.maxDistance = 12000;
controls.target.set(0, 15, 0);

// === ОСВЕЩЕНИЕ ===
const hemiLight = new THREE.HemisphereLight('#ffdcb8', '#3e4a35', 0.75);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight('#ffb978', 1.85);
sunLight.position.set(-1400, 850, 1100);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(1024, 1024);
sunLight.shadow.camera.near = 100;
sunLight.shadow.camera.far = 7000;
const shadowBounds = 2800;
sunLight.shadow.camera.left = -shadowBounds;
sunLight.shadow.camera.right = shadowBounds;
sunLight.shadow.camera.top = shadowBounds;
sunLight.shadow.camera.bottom = -shadowBounds;
scene.add(sunLight);

// === ЗЕМЛЯ (20000 x 20000, лёгкая сетка 120 x 120) ===
const groundGeo = new THREE.PlaneGeometry(20000, 20000, 120, 120);
groundGeo.rotateX(-Math.PI / 2);
const posAttr = groundGeo.attributes.position;
for (let i = 0; i < posAttr.count; i++) {
  posAttr.setY(i, getTerrainHeight(posAttr.getX(i), posAttr.getZ(i)));
}
groundGeo.computeVertexNormals();

const groundMat = new THREE.MeshStandardMaterial({
  color: '#5a6342',
  roughness: 0.96,
  metalness: 0.02,
});
const groundMesh = new THREE.Mesh(groundGeo, groundMat);
groundMesh.receiveShadow = true;
scene.add(groundMesh);

// === ПРОЦЕДУРНАЯ ТЕКСТУРА ОКОН (ДЕНЬ + НОЧНОЕ СВЕЧЕНИЕ) ===
function createWindowTextures() {
  const size = 512;
  const cols = 8;
  const rows = 8;
  const cellW = size / cols;
  const cellH = size / rows;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d');

  const emissiveCanvas = document.createElement('canvas');
  emissiveCanvas.width = size;
  emissiveCanvas.height = size;
  const eCtx = emissiveCanvas.getContext('2d');

  // Белый фон стен (умножится на цвет здания из vertexColors)
  aCtx.fillStyle = '#ffffff';
  aCtx.fillRect(0, 0, size, size);

  // Чёрный фон для карты свечения
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  // Детерминированный генератор для естественного разброса горящих окон
  let seed = 4217;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let r = 0; r < rows; r++) {
    // Лёгкая межэтажная полоса
    aCtx.fillStyle = 'rgba(0, 0, 0, 0.07)';
    aCtx.fillRect(0, r * cellH, size, 2);

    for (let c = 0; c < cols; c++) {
      const wx = c * cellW + cellW * 0.22;
      const wy = r * cellH + cellH * 0.2;
      const ww = cellW * 0.56;
      const wh = cellH * 0.56;

      // Тёмное стекло днём
      aCtx.fillStyle = '#2b3645';
      aCtx.fillRect(wx, wy, ww, wh);

      // Лёгкая рама / переплёт
      aCtx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      aCtx.fillRect(wx + ww * 0.48, wy, 2, wh);
      aCtx.fillRect(wx, wy + wh * 0.35, ww, 1.5);

      // Часть окон светится тёплым светом вечером/ночью
      const p = rand();
      if (p < 0.42) {
        const warmColors = ['#ffdf91', '#ffd070', '#ffe9b8', '#ffbd59', '#e6f0ff'];
        const col = warmColors[Math.floor(rand() * warmColors.length)];
        eCtx.fillStyle = col;
        eCtx.fillRect(wx + 1.5, wy + 1.5, ww - 3, wh - 3);
      }
    }
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const emissiveMap = new THREE.CanvasTexture(emissiveCanvas);
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.wrapT = THREE.RepeatWrapping;
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.anisotropy = 4;

  return { map, emissiveMap };
}

const windowTextures = createWindowTextures();

const windowedWallMat = new THREE.MeshStandardMaterial({
  color: '#ffffff',
  vertexColors: true,
  map: windowTextures.map,
  emissive: new THREE.Color('#ffcf75'),
  emissiveMap: windowTextures.emissiveMap,
  emissiveIntensity: 0.55, // режим "Закат" на старте
  roughness: 0.85,
  metalness: 0.06,
});

const plainWallMat = new THREE.MeshStandardMaterial({
  color: '#ffffff',
  vertexColors: true,
  roughness: 0.92,
  metalness: 0.03,
});

const roofMat = new THREE.MeshStandardMaterial({
  color: '#ffffff',
  vertexColors: true,
  roughness: 0.78,
  metalness: 0.08,
});

// === ПРОЦЕДУРНЫЙ ВОЛОКОЛАМСКИЙ КРЕМЛЬ ===
function buildKremlin() {
  const group = new THREE.Group();
  const baseY = getTerrainHeight(0, 0);
  const wallMat = new THREE.MeshStandardMaterial({ color: '#efe7d8', roughness: 0.8 });
  const roofGreenMat = new THREE.MeshStandardMaterial({ color: '#3f6a4f', roughness: 0.65 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#d8a641',
    roughness: 0.3,
    metalness: 0.8,
  });
  const brickMat = new THREE.MeshStandardMaterial({ color: '#b05b46', roughness: 0.85 });

  const nikolsky = new THREE.Mesh(new THREE.BoxGeometry(24, 18, 22), brickMat);
  nikolsky.position.set(28, baseY + 9, 8);
  nikolsky.castShadow = true;
  nikolsky.receiveShadow = true;
  group.add(nikolsky);

  const nikolskyRoof = new THREE.Mesh(new THREE.ConeGeometry(18, 8, 4), roofGreenMat);
  nikolskyRoof.rotation.y = Math.PI / 4;
  nikolskyRoof.position.set(28, baseY + 22, 8);
  nikolskyRoof.castShadow = true;
  group.add(nikolskyRoof);

  const voskresensky = new THREE.Mesh(new THREE.BoxGeometry(24, 20, 24), wallMat);
  voskresensky.position.set(-14, baseY + 10, -6);
  voskresensky.castShadow = true;
  voskresensky.receiveShadow = true;
  group.add(voskresensky);

  const drum = new THREE.Mesh(new THREE.CylinderGeometry(5, 5.5, 11, 16), wallMat);
  drum.position.set(-14, baseY + 25.5, -6);
  group.add(drum);

  const dome = new THREE.Mesh(new THREE.SphereGeometry(5.8, 16, 16), goldMat);
  dome.scale.set(1, 1.25, 1);
  dome.position.set(-14, baseY + 33, -6);
  group.add(dome);

  const bellBase = new THREE.Mesh(new THREE.BoxGeometry(11, 32, 11), wallMat);
  bellBase.position.set(8, baseY + 16, -16);
  bellBase.castShadow = true;
  group.add(bellBase);

  const bellTop = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 5.2, 20, 8), wallMat);
  bellTop.position.set(8, baseY + 42, -16);
  group.add(bellTop);

  const spire = new THREE.Mesh(new THREE.ConeGeometry(3.8, 22, 8), goldMat);
  spire.position.set(8, baseY + 63, -16);
  group.add(spire);

  scene.add(group);
}

buildKremlin();

// === СТАТУС-БАР ===
function setStatus(text, isError = false) {
  let el =
    document.getElementById('status') ||
    document.querySelector('.status') ||
    document.querySelector('#info');

  if (!el) {
    el = document.createElement('div');
    el.id = 'status';
    Object.assign(el.style, {
      position: 'fixed',
      left: '14px',
      bottom: '14px',
      padding: '7px 12px',
      borderRadius: '8px',
      background: 'rgba(18, 22, 30, 0.78)',
      color: '#e5e7eb',
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '12px',
      zIndex: '100',
      backdropFilter: 'blur(6px)',
      pointerEvents: 'none',
    });
    document.body.appendChild(el);
  }

  el.textContent = text;
  el.style.color = isError ? '#fca5a5' : '#e5e7eb';
}

// === ЦВЕТА ЗДАНИЙ (OSM + ПОДМОСКОВНАЯ ПАЛИТРА) ===
const OSM_COLOR_ALIASES = {
  cream: '#efe4c8',
  ochre: '#cc9c58',
  terracotta: '#b8634a',
  brick: '#a85744',
  slate: '#4f5a