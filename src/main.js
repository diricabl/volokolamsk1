import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const CENTER_LAT = 56.038;
const CENTER_LON = 35.957;
const METERS_PER_DEG_LAT = 111320;
const METERS_PER_DEG_LON = 111320 * Math.cos((CENTER_LAT * Math.PI) / 180);

function project(lon, lat) {
  return [
    (lon - CENTER_LON) * METERS_PER_DEG_LON,
    -(lat - CENTER_LAT) * METERS_PER_DEG_LAT,
  ];
}

// Простой рельеф: выраженный холм/вал в районе Кремля (0, 0)
function getTerrainHeight(x, z) {
  const d = Math.hypot(x, z);
  if (d < 95) return 18;
  if (d < 175) {
    const t = (d - 95) / 80;
    return 18 * (1 - t * t * (3 - 2 * t));
  }
  return 0;
}

const statusEl = document.getElementById('status');
const scene = new THREE.Scene();
scene.background = new THREE.Color('#2b3446');
scene.fog = new THREE.FogExp2('#c89c78', 0.00055);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 1, 9000);
camera.position.set(320, 220, 380);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.getElementById('app').appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI * 0.48;
controls.target.set(0, 20, 0);

// Свет
const hemiLight = new THREE.HemisphereLight('#ffe5c4', '#3b4f3a', 0.9);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight('#ffd096', 2.0);
sunLight.position.set(450, 320, 280);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.left = -900;
sunLight.shadow.camera.right = 900;
sunLight.shadow.camera.top = 900;
sunLight.shadow.camera.bottom = -900;
scene.add(sunLight);

// Земля + холм кремля
const groundGeo = new THREE.PlaneGeometry(5200, 5200, 120, 120);
groundGeo.rotateX(-Math.PI / 2);
const pos = groundGeo.attributes.position;
for (let i = 0; i < pos.count; i++) {
  pos.setY(i, getTerrainHeight(pos.getX(i), pos.getZ(i)));
}
groundGeo.computeVertexNormals();
const groundMat = new THREE.MeshStandardMaterial({ color: '#4b6344', roughness: 0.95 });
const ground = new THREE.Mesh(groundGeo, groundMat);
ground.receiveShadow = true;
scene.add(ground);

// Процедурный ансамбль Волоколамского кремля на вершине вала
function addKremlinLandmarks() {
  const group = new THREE.Group();
  const baseH = getTerrainHeight(0, 0);
  const whiteMat = new THREE.MeshStandardMaterial({ color: '#ebe6dc', roughness: 0.8 });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#2f5d4b', roughness: 0.65 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#d8a845', metalness: 0.8, roughness: 0.25 });

  // Воскресенский собор (упрощённо)
  const vBody = new THREE.Mesh(new THREE.BoxGeometry(20, 16, 20), whiteMat);
  vBody.position.set(-18, baseH + 8, 8);
  vBody.castShadow = true;
  group.add(vBody);
  const vDome = new THREE.Mesh(new THREE.SphereGeometry(5.5, 16, 12), goldMat);
  vDome.position.set(-18, baseH + 20, 8);
  group.add(vDome);

  // Никольский собор (краснокирпичный акцент)
  const nMat = new THREE.MeshStandardMaterial({ color: '#9c4a3b', roughness: 0.82 });
  const nBody = new THREE.Mesh(new THREE.BoxGeometry(16, 12, 26), nMat);
  nBody.position.set(22, baseH + 6, -12);
  nBody.castShadow = true;
  group.add(nBody);
  const nRoof = new THREE.Mesh(new THREE.ConeGeometry(13, 8, 4), roofMat);
  nRoof.position.set(22, baseH + 16, -12);
  nRoof.rotation.y = Math.PI / 4;
  group.add(nRoof);

  // Колокольня со шпилем
  const t1 = new THREE.Mesh(new THREE.BoxGeometry(10, 22, 10), whiteMat);
  t1.position.set(4, baseH + 11, 22);
  t1.castShadow = true;
  group.add(t1);
  const t2 = new THREE.Mesh(new THREE.BoxGeometry(7.5, 18, 7.5), whiteMat);
  t2.position.set(4, baseH + 31, 22);
  t2.castShadow = true;
  group.add(t2);
  const t3 = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.2, 14, 12), whiteMat);
  t3.position.set(4, baseH + 47, 22);
  group.add(t3);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(2.4, 22, 12), goldMat);
  spire.position.set(4, baseH + 65, 22);
  group.add(spire);

  scene.add(group);
}
addKremlinLandmarks();

// Материалы зданий (ночью подсветим окна через emissive)
const wallMat = new THREE.MeshStandardMaterial({
  color: '#d8cfc0',
  roughness: 0.88,
  emissive: new THREE.Color('#ffbe6b'),
  emissiveIntensity: 0.0,
});
const roadMat = new THREE.LineBasicMaterial({ color: '#3b414c' });
const waterMat = new THREE.MeshStandardMaterial({ color: '#2b5f87', roughness: 0.25, metalness: 0.2 });

async function loadMap() {
  try {
    const res = await fetch('https://raw.githubusercontent.com/diricabl/volokolamsk1/main/public/volokolamsk.geojson');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    let buildings = 0;
    let roads = 0;
    const buildingsGroup = new THREE.Group();
    const roadsGroup = new THREE.Group();

    for (const f of data.features || []) {
      const g = f.geometry;
      const p = f.properties || {};
      if (!g) continue;

      if (p.building && (g.type === 'Polygon' || g.type === 'MultiPolygon')) {
        const rings = g.type === 'Polygon' ? [g.coordinates[0]] : g.coordinates.map((c) => c[0]);
        const levels = parseFloat(p['building:levels']);
        const hTag = parseFloat(p.height);
        const height = !isNaN(hTag) ? hTag : !isNaN(levels) ? levels * 3.2 : 6 + Math.random() * 6;

        for (const ring of rings) {
          if (!ring || ring.length < 4) continue;
          const shape = new THREE.Shape();
          let cx = 0, cz = 0;
          ring.forEach(([lon, lat], idx) => {
            const [x, z] = project(lon, lat);
            cx += x; cz += z;
            if (idx === 0) shape.moveTo(x, -z);
            else shape.lineTo(x, -z);
          });
          cx /= ring.length; cz /= ring.length;
          const geo = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false });
          geo.rotateX(-Math.PI / 2);
          const mesh = new THREE.Mesh(geo, wallMat);
          mesh.position.y = getTerrainHeight(cx, cz) + 0.1;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          buildingsGroup.add(mesh);
          buildings++;
        }
      } else if (p.highway && g.type === 'LineString') {
        const pts = g.coordinates.map(([lon, lat]) => {
          const [x, z] = project(lon, lat);
          return new THREE.Vector3(x, getTerrainHeight(x, z) + 0.35, z);
        });
        const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
        roadsGroup.add(new THREE.Line(lineGeo, roadMat));
        roads++;
      } else if ((p.natural === 'water' || p.waterway) && g.type === 'Polygon') {
        const ring = g.coordinates[0];
        if (!ring || ring.length < 4) continue;
        const shape = new THREE.Shape();
        ring.forEach(([lon, lat], idx) => {
          const [x, z] = project(lon, lat);
          if (idx === 0) shape.moveTo(x, -z);
          else shape.lineTo(x, -z);
        });
        const geo = new THREE.ShapeGeometry(shape);
        geo.rotateX(-Math.PI / 2);
        const mesh = new THREE.Mesh(geo, waterMat);
        mesh.position.y = 0.25;
        scene.add(mesh);
      }
    }

    scene.add(buildingsGroup);
    scene.add(roadsGroup);
    statusEl.textContent = `Загружено: ${buildings} зданий · ${roads} дорог`;
  } catch (err) {
    statusEl.textContent = `Ошибка загрузки карты: ${err.message}`;
  }
}
loadMap();

// Переключатель День / Закат / Ночь
const modes = {
  day: { bg: '#8db9e6', fog: '#b9d4ee', fogD: 0.00035, sun: '#fff6e5', sunI: 2.2, hemiI: 1.1, winI: 0.0, sunPos: [500, 650, 300] },
  sunset: { bg: '#2b3446', fog: '#c89c78', fogD: 0.00055, sun: '#ffd096', sunI: 2.0, hemiI: 0.9, winI: 0.15, sunPos: [450, 320, 280] },
  night: { bg: '#0c1220', fog: '#141c2f', fogD: 0.00075, sun: '#6b84b8', sunI: 0.45, hemiI: 0.35, winI: 0.45, sunPos: [-300, 420, -250] },
};

document.querySelectorAll('[data-mode]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-mode]').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    const m = modes[btn.dataset.mode];
    scene.background.set(m.bg);
    scene.fog.color.set(m.fog);
    scene.fog.density = m.fogD;
    sunLight.color.set(m.sun);
    sunLight.intensity = m.sunI;
    sunLight.position.set(...m.sunPos);
    hemiLight.intensity = m.hemiI;
    wallMat.emissiveIntensity = m.winI;
  });
});

// Кнопка плавного облёта кремля
let autoOrbit = false;
let angle = 0.6;
const orbitBtn = document.getElementById('orbitBtn');
orbitBtn.addEventListener('click', () => {
  autoOrbit = !autoOrbit;
  orbitBtn.classList.toggle('active', autoOrbit);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function animate() {
  requestAnimationFrame(animate);
  if (autoOrbit) {
    angle += 0.0025;
    camera.position.x = Math.cos(angle) * 340;
    camera.position.z = Math.sin(angle) * 340;
    camera.position.y = 170;
    controls.target.set(0, 28, 0);
  }
  controls.update();
  renderer.render(scene, camera);
}
animate();
