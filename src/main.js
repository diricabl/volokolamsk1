import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// === ЦЕНТР КООРДИНАТ (Волоколамский кремль) ===
const CENTER_LAT = 56.0345;
const CENTER_LON = 35.9508;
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
camera.position.set(1600, 950, 2100);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
document.body.appendChild(renderer.domElement);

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

// === ЗЕМЛЯ ===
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

// === ПРОЦЕДУРНЫЙ ВОЛОКОЛАМСКИЙ КРЕМЛЬ ===
function buildKremlin() {
  const group = new THREE.Group();
  const baseY = getTerrainHeight(0, 0);
  const wallMat = new THREE.MeshStandardMaterial({ color: '#efe7d8', roughness: 0.8 });
  const roofGreenMat = new THREE.MeshStandardMaterial({ color: '#3f6a4f', roughness: 0.65 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#d8a641', roughness: 0.3, metalness: 0.8 });
  const brickMat = new THREE.MeshStandardMaterial({ color: '#b05b46', roughness: 0.85 });

  const nikolsky = new THREE.Mesh(new THREE.BoxGeometry(26, 20, 24), brickMat);
  nikolsky.position.set(36, baseY + 10, 6);
  nikolsky.castShadow = true;
  group.add(nikolsky);

  const nikolskyRoof = new THREE.Mesh(new THREE.ConeGeometry(20, 9, 4), roofGreenMat);
  nikolskyRoof.rotation.y = Math.PI / 4;
  nikolskyRoof.position.set(36, baseY + 24.5, 6);
  nikolskyRoof.castShadow = true;
  group.add(nikolskyRoof);

  const voskresensky = new THREE.Mesh(new THREE.BoxGeometry(28, 22, 26), wallMat);
  voskresensky.position.set(-14, baseY + 11, -10);
  voskresensky.castShadow = true;
  group.add(voskresensky);

  const drum = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 6, 12, 16), wallMat);
  drum.position.set(-14, baseY + 28, -10);
  group.add(drum);

  const dome = new THREE.Mesh(new THREE.SphereGeometry(6.2, 16, 16), goldMat);
  dome.scale.set(1, 1.25, 1);
  dome.position.set(-14, baseY + 36, -10);
  group.add(dome);

  const bellBase = new THREE.Mesh(new THREE.BoxGeometry(12, 34, 12), wallMat);
  bellBase.position.set(8, baseY + 17, -20);
  bellBase.castShadow = true;
  group.add(bellBase);

  const bellTop = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 5.5, 22, 8), wallMat);
  bellTop.position.set(8, baseY + 45, -20);
  group.add(bellTop);

  const spire = new THREE.Mesh(new THREE.ConeGeometry(4.2, 24, 8), goldMat);
  spire.position.set(8, baseY + 68, -20);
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
  el.style.color = isError ? '#fca5a5' : '#e5e7eb
