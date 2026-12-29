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

// === ЗЕМЛЯ (20000 x 20000) ===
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
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#d8a641',
    roughness: 0.3,
    metalness: 0.8,
  });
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
  el.style.color = isError ? '#fca5a5' : '#e5e7eb';
}

function createPolygonShape(ring) {
  const shape = new THREE.Shape();
  for (let i = 0; i < ring.length; i++) {
    const { x, z } = project(ring[i][0], ring[i][1]);
    if (i === 0) shape.moveTo(x, -z);
    else shape.lineTo(x, -z);
  }
  return shape;
}

function prepForMerge(geo) {
  const out = geo.index ? geo.toNonIndexed() : geo;
  if (out !== geo) geo.dispose();
  if (out.attributes.uv) out.deleteAttribute('uv');
  if (!out.attributes.normal) out.computeVertexNormals();
  return out;
}

// === ОПТИМИЗИРОВАННАЯ ЗАГРУЗКА КАРТЫ ===
async function loadMap() {
  setStatus('Скачивание карты (11 МБ)...');
  try {
    const res = await fetch(GEOJSON_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    setStatus('Сборка 3D-геометрии...');
    await new Promise((r) => setTimeout(r, 20));

    const buildingGeos = [];
    const waterGeos = [];
    const forestGeos = [];
    const roadVerts = [];
    const motorwayVerts = [];

    let buildingsCount = 0;
    let roadsCount = 0;

    const features = data.features || [];
    for (const f of features) {
      const props = f.properties || {};
      const geom = f.geometry;
      if (!geom) continue;

      // Здания
      if (props.building && (geom.type === 'Polygon' || geom.type === 'MultiPolygon')) {
        const polygons = geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates;
        const levels = parseFloat(props['building:levels']) || 0;
        const rawHeight = parseFloat(props.height) || (levels > 0 ? levels * 3.2 : 6.5);
        const height = Math.max(4, Math.min(rawHeight, 65));

        for (const poly of polygons) {
          if (!poly[0] || poly[0].length < 3) continue;
          const shape = createPolygonShape(poly[0]);
          const geo = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false });
          geo.rotateX(-Math.PI / 2);
          const p0 = project(poly[0][0][0], poly[0][0][1]);
          geo.translate(0, getTerrainHeight(p0.x, p0.z) - 0.5, 0);
          buildingGeos.push(prepForMerge(geo));
          buildingsCount++;
        }
        continue;
      }

      // Дороги и ж/д
      if (
        (props.highway || props.railway) &&
        (geom.type === 'LineString' || geom.type === 'MultiLineString')
      ) {
        const lines = geom.type === 'LineString' ? [geom.coordinates] : geom.coordinates;
        const isMain =
          props.highway === 'motorway' ||
          props.highway === 'trunk' ||
          props.highway === 'primary';
        const target = isMain ? motorwayVerts : roadVerts;

        for (const coords of lines) {
          if (coords.length < 2) continue;
          let prev = null;
          for (let i = 0; i < coords.length; i++) {
            const p = project(coords[i][0], coords[i][1]);
            const y = getTerrainHeight(p.x, p.z) + 0.9;
            if (prev) {
              target.push(prev.x, prev.y, prev.z, p.x, y, p.z);
            }
            prev = { x: p.x, y, z: p.z };
          }
          roadsCount++;
        }
        continue;
      }

      // Вода
      if (
        (props.natural === 'water' || props.waterway) &&
        (geom.type === 'Polygon' || geom.type === 'MultiPolygon')
      ) {
        const polygons = geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates;
        for (const poly of polygons) {
          if (!poly[0] || poly[0].length < 3) continue;
          const shape = createPolygonShape(poly[0]);
          const geo = new THREE.ShapeGeometry(shape);
          geo.rotateX(-Math.PI / 2);
          const p0 = project(poly[0][0][0], poly[0][0][1]);
          geo.translate(0, getTerrainHeight(p0.x, p0.z) + 0.4, 0);
          waterGeos.push(prepForMerge(geo));
        }
        continue;
      }

      // Леса и парки
      if (
        (props.natural === 'wood' || props.landuse === 'forest' || props.leisure === 'park') &&
        (geom.type === 'Polygon' || geom.type === 'MultiPolygon')
      ) {
        const polygons = geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates;
        for (const poly of polygons) {
          if (!poly[0] || poly[0].length < 3) continue;
          const shape = createPolygonShape(poly[0]);
          const geo = new THREE.ShapeGeometry(shape);
          geo.rotateX(-Math.PI / 2);
          const p0 = project(poly[0][0][0], poly[0][0][1]);
          geo.translate(0, getTerrainHeight(p0.x, p0.z) + 0.2, 0);
          forestGeos.push(prepForMerge(geo));
        }
      }
    }

    if (forestGeos.length) {
      const merged = mergeGeometries(forestGeos, false);
      forestGeos.forEach((g) => g.dispose());
      if (merged) {
        scene.add(
          new THREE.Mesh(
            merged,
            new THREE.MeshStandardMaterial({ color: '#3f5232', roughness: 0.98 })
          )
        );
      }
    }

    if (waterGeos.length) {
      const merged = mergeGeometries(waterGeos, false);
      waterGeos.forEach((g) => g.dispose());
      if (merged) {
        scene.add(
          new THREE.Mesh(
            merged,
            new THREE.MeshStandardMaterial({ color: '#345e7d', roughness: 0.25, metalness: 0.4 })
          )
        );
      }
    }

    if (roadVerts.length) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(roadVerts, 3));
      scene.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#e6d8be' })));
    }

    if (motorwayVerts.length) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(motorwayVerts, 3));
      scene.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#f4c078' })));
    }

    if (buildingGeos.length) {
      const merged = mergeGeometries(buildingGeos, false);
      buildingGeos.forEach((g) => g.dispose());
      if (merged) {
        const buildingsMesh = new THREE.Mesh(
          merged,
          new THREE.MeshStandardMaterial({ color: '#d8be9e', roughness: 0.85, metalness: 0.05 })
        );
        buildingsMesh.castShadow = true;
        buildingsMesh.receiveShadow = true;
        scene.add(buildingsMesh);
      }
    }

    setStatus(`Загружено: ${buildingsCount} зданий · ${roadsCount} дорог`);
  } catch (err) {
    console.error(err);
    setStatus(`Ошибка загрузки карты: ${err.message}`, true);
  }
}

loadMap();

// === РЕЖИМЫ ОСВЕЩЕНИЯ ===
const modes = {
  day: {
    bg: '#8cb8e0',
    fog: '#b9d4ec',
    fogD: 0.00012,
    sun: '#fff5e0',
    sunI: 2.1,
    sunPos: [1500, 2200, 1200],
    hemiSky: '#cfe4ff',
    hemiGround: '#596b45',
    hemiI: 0.9,
    ground: '#6a7a4c',
  },
  sunset: {
    bg: '#2c3a4f',
    fog: '#c89c78',
    fogD: 0.00018,
    sun: '#ffb978',
    sunI: 1.85,
    sunPos: [-1400, 850, 1100],
    hemiSky: '#ffdcb8',
    hemiGround: '#3e4a35',
    hemiI: 0.75,
    ground: '#5a6342',
  },
  night: {
    bg: '#0c1220',
    fog: '#0f172a',
    fogD: 0.00028,
    sun: '#7fa8e8',
    sunI: 0.65,
    sunPos: [800, 1200, -900],
    hemiSky: '#2c3e66',
    hemiGround: '#11161d',
    hemiI: 0.45,
    ground: '#262d26',
  },
};

function applyMode(key) {
  const m = modes[key];
  if (!m) return;
  scene.background.set(m.bg);
  scene.fog.color.set(m.fog);
  scene.fog.density = m.fogD;
  sunLight.color.set(m.sun);
  sunLight.intensity = m.sunI;
  sunLight.position.set(...m.sunPos);
  hemiLight.color.set(m.hemiSky);
  hemiLight.groundColor.set(m.hemiGround);
  hemiLight.intensity = m.hemiI;
  groundMat.color.set(m.ground);
}

// === КНОПКИ ===
let orbitingKremlin = false;
let orbitAngle = 0;

document.querySelectorAll('button').forEach((btn) => {
  const label = btn.textContent.trim().toLowerCase();
  if (label.includes('день') || btn.id.includes('day')) {
    btn.addEventListener('click', () => {
      applyMode('day');
      orbitingKremlin = false;
    });
  } else if (label.includes('закат') || btn.id.includes('sunset')) {
    btn.addEventListener('click', () => {
      applyMode('sunset');
      orbitingKremlin = false;
    });
  } else if (label.includes('ночь') || btn.id.includes('night')) {
    btn.addEventListener('click', () => {
      applyMode('night');
      orbitingKremlin = false;
    });
  } else if (label.includes('облёт') || label.includes('кремл') || btn.id.includes('fly')) {
    btn.addEventListener('click', () => {
      orbitingKremlin = !orbitingKremlin;
    });
  }
});

// === РЕСАЙЗ И АНИМАЦИЯ ===
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function animate() {
  requestAnimationFrame(animate);
  if (orbitingKremlin) {
    orbitAngle += 0.004;
    const radius = 260;
    camera.position.set(
      Math.cos(orbitAngle) * radius,
      getTerrainHeight(0, 0) + 120,
      Math.sin(orbitAngle) * radius
    );
    controls.target.set(0, getTerrainHeight(0, 0) + 20, 0);
  }
  controls.update();
  renderer.render(scene, camera);
}

animate();