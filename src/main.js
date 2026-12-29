import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

// === ЦЕНТР КООРДИНАТ (Волоколамский кремль) ===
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

// === ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ ГЕОМЕТРИИ ===
function cleanRing(ring) {
  const pts = [];
  for (const c of ring || []) {
    if (!c || c.length < 2) continue;
    const { x, z } = project(c[0], c[1]);
    if (!Number.isFinite(x) || !Number.isFinite(z)) continue;
    const v = new THREE.Vector2(x, -z);
    if (!pts.length || v.distanceTo(pts[pts.length - 1]) > 0.05) {
      pts.push(v);
    }
  }
  if (pts.length > 1 && pts[0].distanceTo(pts[pts.length - 1]) <= 0.05) {
    pts.pop();
  }
  return pts.length >= 3 ? pts : null;
}

function polygonsOf(geom) {
  if (geom.type === 'Polygon') return [geom.coordinates];
  if (geom.type === 'MultiPolygon') return geom.coordinates;
  return [];
}

function getBuildingHeight(props) {
  const h = parseFloat(props.height);
  if (Number.isFinite(h) && h > 0) return Math.max(3, Math.min(h, 65));

  const levels = parseFloat(props['building:levels']);
  if (Number.isFinite(levels) && levels > 0) {
    return Math.max(3, Math.min(levels * 3.1, 65));
  }

  const type = String(props.building || '').toLowerCase();
  if (type === 'apartments') return 15;
  if (type === 'church' || type === 'cathedral') return 18;
  if (type === 'school' || type === 'hospital' || type === 'public' || type === 'office') return 10;
  if (type === 'industrial' || type === 'warehouse' || type === 'commercial' || type === 'retail') return 7.5;
  if (type === 'garage' || type === 'garages' || type === 'shed' || type === 'greenhouse' || type === 'hut') return 3.2;
  if (type === 'house' || type === 'detached' || type === 'cabin' || type === 'bungalow' || type === 'residential') return 4.8;
  return 5.5;
}

// Безопасное наложение полигона (леса/воды) на рельеф без перегрузки памяти
function drape(pts, holes, lift, outChunks) {
  const allPts = holes.length ? pts.concat(...holes) : pts;
  const tris = THREE.ShapeUtils.triangulateShape(pts, holes);
  if (!tris || !tris.length) return;

  const verts = [];
  const maxEdgeSq = 450 * 450;

  const addTri = (a, b, c, depth) => {
    const ab = a.distanceToSquared(b);
    const bc = b.distanceToSquared(c);
    const ca = c.distanceToSquared(a);
    const max = Math.max(ab, bc, ca);

    if (max > maxEdgeSq && depth < 5) {
      if (max === ab) {
        const m = a.clone().add(b).multiplyScalar(0.5);
        addTri(a, m, c, depth + 1);
        addTri(m, b, c, depth + 1);
      } else if (max === bc) {
        const m = b.clone().add(c).multiplyScalar(0.5);
        addTri(a, b, m, depth + 1);
        addTri(a, m, c, depth + 1);
      } else {
        const m = c.clone().add(a).multiplyScalar(0.5);
        addTri(a, b, m, depth + 1);
        addTri(m, b, c, depth + 1);
      }
      return;
    }

    const ccw = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) > 0;
    const ordered = ccw ? [a, b, c] : [a, c, b];
    for (const p of ordered) {
      verts.push(p.x, getTerrainHeight(p.x, -p.y) + lift, -p.y);
    }
  };

  for (const [i, j, k] of tris) {
    addTri(allPts[i], allPts[j], allPts[k], 0);
  }

  if (verts.length) {
    outChunks.push(new Float32Array(verts));
  }
}

function mergeChunks(chunks) {
  let total = 0;
  for (const arr of chunks) total += arr.length;
  if (total === 0) return null;

  const merged = new Float32Array(total);
  let offset = 0;
  for (const arr of chunks) {
    merged.set(arr, offset);
    offset += arr.length;
  }
  return merged;
}

function addMergedMesh(chunks, materialParams, castShadow = false) {
  const positions = mergeChunks(chunks);
  if (!positions) return;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial(materialParams));
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  scene.add(mesh);
}

// === ЗАГРУЗКА И ПОСТРОЕНИЕ КАРТЫ ===
async function loadMap() {
  setStatus('Скачивание карты (11 МБ)...');
  try {
    const res = await fetch(GEOJSON_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    setStatus('Сборка 3D-геометрии...');
    await new Promise((r) => setTimeout(r, 20));

    const buildingChunks = [];
    const waterChunks = [];
    const forestChunks = [];
    const riverVerts = [];
    const roadVerts = [];
    const motorwayVerts = [];

    let buildingsCount = 0;
    let roadsCount = 0;
    let skipped = 0;

    const features = data.features || [];
    for (const f of features) {
      const props = f.properties || {};
      const geom = f.geometry;
      if (!geom) continue;

      // Здания (с поддержкой вырезов/дворов)
      if (props.building) {
        const height = getBuildingHeight(props);
        for (const poly of polygonsOf(geom)) {
          try {
            const outer = cleanRing(poly[0]);
            if (!outer) {
              skipped++;
              continue;
            }

            // Центр здания для высоты и проверки перекрытия с процедурным Кремлём
            let cx = 0;
            let cz = 0;
            for (const p of outer) {
              cx += p.x;
              cz += -p.y;
            }
            cx /= outer.length;
            cz /= outer.length;
            if (cx * cx + cz * cz < 52 * 52) continue;

            const shape = new THREE.Shape(outer);
            for (let hIdx = 1; hIdx < poly.length; hIdx++) {
              const hole = cleanRing(poly[hIdx]);
              if (hole) shape.holes.push(new THREE.Path(hole));
            }

            const geo = new THREE.ExtrudeGeometry(shape, {
              depth: height,
              bevelEnabled: false,
            });
            geo.rotateX(-Math.PI / 2);
            geo.translate(0, getTerrainHeight(cx, cz) - 0.8, 0);

            const nonIndexed = geo.index ? geo.toNonIndexed() : geo;
            buildingChunks.push(new Float32Array(nonIndexed.attributes.position.array));

            if (nonIndexed !== geo) nonIndexed.dispose();
            geo.dispose();
            buildingsCount++;
          } catch (_) {
            skipped++;
          }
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
          if (!coords || coords.length < 2) continue;
          let prev = null;
          for (let i = 0; i < coords.length; i++) {
            const p = project(coords[i][0], coords[i][1]);
            if (!Number.isFinite(p.x) || !Number.isFinite(p.z)) continue;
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

      // Вода, леса и парки
      const isWater = Boolean(props.natural === 'water' || props.water || props.waterway);
      const isForest = Boolean(
        props.natural === 'wood' || props.landuse === 'forest' || props.leisure === 'park'
      );

      if (isWater || isForest) {
        for (const poly of polygonsOf(geom)) {
          try {
            const outer = cleanRing(poly[0]);
            if (!outer) continue;
            const holes = [];
            for (let hIdx = 1; hIdx < poly.length; hIdx++) {
              const hole = cleanRing(poly[hIdx]);
              if (hole) holes.push(hole);
            }
            drape(outer, holes, isWater ? 0.55 : 0.25, isWater ? waterChunks : forestChunks);
          } catch (_) {
            skipped++;
          }
        }

        if (props.waterway && geom.type === 'LineString') {
          let prev = null;
          for (const c of geom.coordinates || []) {
            const p = project(c[0], c[1]);
            if (!Number.isFinite(p.x) || !Number.isFinite(p.z)) continue;
            const y = getTerrainHeight(p.x, p.z) + 0.75;
            if (prev) {
              riverVerts.push(prev.x, prev.y, prev.z, p.x, y, p.z);
            }
            prev = { x: p.x, y, z: p.z };
          }
        }
      }
    }

    addMergedMesh(forestChunks, { color: '#3f5232', roughness: 0.98 });
    addMergedMesh(waterChunks, { color: '#345e7d', roughness: 0.25, metalness: 0.4 });

    if (riverVerts.length) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(riverVerts, 3));
      scene.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#4f86ad' })));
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

    addMergedMesh(buildingChunks, { color: '#d8be9e', roughness: 0.85, metalness: 0.05 }, true);

    if (skipped) {
      console.warn(`Пропущено битых контуров: ${skipped}`);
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
  document.querySelectorAll('[data-mode]').forEach((b) => {
    b.classList.toggle('active', b.dataset.mode === key);
  });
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
  if (label.includes('день') || btn.id.includes('day') || btn.dataset.mode === 'day') {
    btn.addEventListener('click', () => {
      applyMode('day');
      orbitingKremlin = false;
    });
  } else if (label.includes('закат') || btn.id.includes('sunset') || btn.dataset.mode === 'sunset') {
    btn.addEventListener('click', () => {
      applyMode('sunset');
      orbitingKremlin = false;
    });
  } else if (label.includes('ночь') || btn.id.includes('night') || btn.dataset.mode === 'night') {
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
