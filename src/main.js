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

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 1, 25000);
camera.position.set(1400, 820, 1800);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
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

// === ЗЕМЛЯ (20000 x 20000, сетка 120 x 120) ===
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

// === ПРОЦЕДУРНАЯ ТЕКСТУРА ОКОН ===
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

  aCtx.fillStyle = '#ffffff';
  aCtx.fillRect(0, 0, size, size);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  let seed = 4217;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const warmColors = ['#ffdf91', '#ffd070', '#ffe9b8', '#ffbd59', '#e6f0ff'];

  for (let r = 0; r < rows; r++) {
    aCtx.fillStyle = 'rgba(0, 0, 0, 0.07)';
    aCtx.fillRect(0, r * cellH, size, 2);

    for (let c = 0; c < cols; c++) {
      const wx = c * cellW + cellW * 0.22;
      const wy = r * cellH + cellH * 0.2;
      const ww = cellW * 0.56;
      const wh = cellH * 0.56;

      aCtx.fillStyle = '#2b3645';
      aCtx.fillRect(wx, wy, ww, wh);

      aCtx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      aCtx.fillRect(wx + ww * 0.48, wy, 2, wh);
      aCtx.fillRect(wx, wy + wh * 0.35, ww, 1.5);

      if (rand() < 0.42) {
        eCtx.fillStyle = warmColors[Math.floor(rand() * warmColors.length)];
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
  emissiveIntensity: 0.55,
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
  const goldMat = new THREE.MeshStandardMaterial({ color: '#d8a641', roughness: 0.3, metalness: 0.8 });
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

// === ЦВЕТА И ВЫСОТЫ ЗДАНИЙ ===
const OSM_COLOR_ALIASES = {
  cream: '#efe4c8',
  ochre: '#cc9c58',
  terracotta: '#b8634a',
  brick: '#a85744',
  slate: '#4f5a66',
  copper: '#4e806b',
  lightbrown: '#b58d6b',
  darkbrown: '#5c4030',
  lightgrey: '#c8ccd0',
  lightgray: '#c8ccd0',
  darkgrey: '#585e66',
  darkgray: '#585e66',
};

const tmpColor = new THREE.Color();

function parseOsmColor(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw.split(';')[0].trim().toLowerCase().replace(/[\s_-]+/g, '');
  if (!cleaned) return null;
  const mapped = OSM_COLOR_ALIASES[cleaned] || cleaned;
  if (typeof CSS !== 'undefined' && CSS.supports && !CSS.supports('color', mapped)) return null;
  try {
    tmpColor.set(mapped);
    return tmpColor.clone();
  } catch (_) {
    return null;
  }
}

function hashCoord(x, z) {
  const n = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return n - Math.floor(n);
}

function pickPalette(list, h) {
  return list[Math.floor(h * list.length) % list.length];
}

const PALETTES = {
  apartmentsWall: ['#e4dfd5', '#d9d3c7', '#d8c5a8', '#c9a68c', '#c77a63', '#dcdce0'],
  apartmentsRoof: ['#52565c', '#5e6268', '#484c52'],
  houseWall: ['#d9c7ab', '#c9a882', '#b88c65', '#e3d8c5', '#c59272', '#d2c2ad'],
  houseRoof: ['#6e3b34', '#3f5745', '#4c5259', '#634a3a', '#7a3f38', '#465249'],
  publicWall: ['#e6decb', '#dcd3bc', '#d4c3a3', '#e2c5a8'],
  publicRoof: ['#4f5c52', '#5c4b44', '#555b63'],
  industrialWall: ['#adb3b8', '#9ea4aa', '#b8b5ad', '#969ca3'],
  industrialRoof: ['#4a4f54', '#575c61', '#42464a'],
  garageWall: ['#9c9ea1', '#a8a59e', '#8e9196'],
  garageRoof: ['#4c5054', '#5a5d61'],
};

function getBuildingStyle(props, cx, cz) {
  const type = String(props.building || '').toLowerCase();
  const mat = String(props['building:material'] || '').toLowerCase();
  const h1 = hashCoord(cx, cz);
  const h2 = hashCoord(cx + 31.7, cz - 19.3);

  const isGarage =
    type === 'garage' || type === 'garages' || type === 'shed' ||
    type === 'greenhouse' || type === 'hut' || type === 'roof' || type === 'barn';
  const isIndustrial =
    type === 'industrial' || type === 'warehouse' || type === 'factory' || type === 'manufacture';
  const isPublic =
    type === 'school' || type === 'hospital' || type === 'public' || type === 'civic' ||
    type === 'office' || type === 'commercial' || type === 'retail' || type === 'kindergarten';
  const isApartment = type === 'apartments' || type === 'dormitory';

  let wallColor = parseOsmColor(props['building:colour']);
  if (!wallColor) {
    if (mat === 'brick') {
      wallColor = new THREE.Color(pickPalette(['#b86d54', '#c48364', '#a85d48'], h1));
    } else if (mat === 'wood') {
      wallColor = new THREE.Color(pickPalette(['#b58b60', '#9e764e', '#c49b6c'], h1));
    } else if (isGarage) {
      wallColor = new THREE.Color(pickPalette(PALETTES.garageWall, h1));
    } else if (isIndustrial) {
      wallColor = new THREE.Color(pickPalette(PALETTES.industrialWall, h1));
    } else if (isApartment) {
      wallColor = new THREE.Color(pickPalette(PALETTES.apartmentsWall, h1));
    } else if (isPublic) {
      wallColor = new THREE.Color(pickPalette(PALETTES.publicWall, h1));
    } else {
      wallColor = new THREE.Color(pickPalette(PALETTES.houseWall, h1));
    }
  }

  let roofColor = parseOsmColor(props['roof:colour']);
  if (!roofColor) {
    if (isGarage) roofColor = new THREE.Color(pickPalette(PALETTES.garageRoof, h2));
    else if (isIndustrial) roofColor = new THREE.Color(pickPalette(PALETTES.industrialRoof, h2));
    else if (isApartment) roofColor = new THREE.Color(pickPalette(PALETTES.apartmentsRoof, h2));
    else if (isPublic) roofColor = new THREE.Color(pickPalette(PALETTES.publicRoof, h2));
    else roofColor = new THREE.Color(pickPalette(PALETTES.houseRoof, h2));
  }

  return {
    wallColor,
    roofColor,
    hasWindows: !isGarage && !isIndustrial,
    uvOffset: Math.floor(h2 * 8) / 8,
  };
}

function getBuildingHeight(props) {
  const h = parseFloat(props.height);
  if (Number.isFinite(h) && h > 0) return Math.max(3, Math.min(h, 65));

  const levels = parseFloat(props['building:levels']);
  if (Number.isFinite(levels) && levels > 0) return Math.max(3.1, Math.min(levels * 3.1, 65));

  const type = String(props.building || '').toLowerCase();
  if (type === 'apartments') return 15.5;
  if (type === 'church' || type === 'cathedral') return 18;
  if (type === 'school' || type === 'hospital' || type === 'public' || type === 'office') return 9.3;
  if (type === 'industrial' || type === 'warehouse' || type === 'commercial' || type === 'retail') return 6.8;
  if (type === 'garage' || type === 'garages' || type === 'shed' || type === 'greenhouse' || type === 'hut') return 3.1;
  if (type === 'house' || type === 'detached' || type === 'cabin' || type === 'bungalow' || type === 'residential') return 4.6;
  return 5.5;
}

// === СБОРЩИК ГЕОМЕТРИИ ===
class GeometryAccumulator {
  constructor(withUV = false) {
    this.withUV = withUV;
    this.pos = [];
    this.col = [];
    this.uv = withUV ? [] : null;
  }

  pushVertex(x, y, z, r, g, b, u = 0, v = 0) {
    this.pos.push(x, y, z);
    this.col.push(r, g, b);
    if (this.withUV) this.uv.push(u, v);
  }

  toMesh(material, castShadow = false) {
    if (!this.pos.length) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    if (this.withUV) geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, material);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    return mesh;
  }
}

function cleanRing(ring) {
  const pts = [];
  for (const c of ring || []) {
    if (!c || c.length < 2) continue;
    const { x, z } = project(c[0], c[1]);
    if (!Number.isFinite(x) || !Number.isFinite(z)) continue;
    const v = new THREE.Vector2(x, -z);
    if (!pts.length || v.distanceTo(pts[pts.length - 1]) > 0.05) pts.push(v);
  }
  if (pts.length > 1 && pts[0].distanceTo(pts[pts.length - 1]) <= 0.05) pts.pop();
  return pts.length >= 3 ? pts : null;
}

function polygonsOf(geom) {
  if (geom.type === 'Polygon') return [geom.coordinates];
  if (geom.type === 'MultiPolygon') return geom.coordinates;
  return [];
}

function addBuildingWallRing(ring, y0, y1, color, acc, uvOffset, wantCW) {
  const isCW = THREE.ShapeUtils.isClockWise(ring);
  const ordered = isCW === wantCW ? ring : ring.slice().reverse();
  const cr = color.r;
  const cg = color.g;
  const cb = color.b;
  const vTop = (y1 - y0) / (3.1 * 8);

  for (let i = 0; i < ordered.length; i++) {
    const a = ordered[i];
    const b = ordered[(i + 1) % ordered.length];
    const ax = a.x;
    const az = -a.y;
    const bx = b.x;
    const bz = -b.y;
    const len = Math.hypot(bx - ax, bz - az);
    const u0 = uvOffset;
    const u1 = uvOffset + len / (3.0 * 8);

    acc.pushVertex(ax, y0, az, cr, cg, cb, u0, 0);
    acc.pushVertex(ax, y1, az, cr, cg, cb, u0, vTop);
    acc.pushVertex(bx, y1, bz, cr, cg, cb, u1, vTop);

    acc.pushVertex(ax, y0, az, cr, cg, cb, u0, 0);
    acc.pushVertex(bx, y1, bz, cr, cg, cb, u1, vTop);
    acc.pushVertex(bx, y0, bz, cr, cg, cb, u1, 0);
  }
}

function addBuildingToAccumulators(outer, holes, baseY, height, style, wallAcc, roofAcc) {
  const y0 = baseY;
  const y1 = baseY + height;

  addBuildingWallRing(outer, y0, y1, style.wallColor, wallAcc, style.uvOffset, true);
  for (const hole of holes) {
    addBuildingWallRing(hole, y0, y1, style.wallColor, wallAcc, style.uvOffset, false);
  }

  const allPts = holes.length ? outer.concat(...holes) : outer;
  const tris = THREE.ShapeUtils.triangulateShape(outer, holes);
  const rr = style.roofColor.r;
  const rg = style.roofColor.g;
  const rb = style.roofColor.b;

  for (const [i, j, k] of tris) {
    const a = allPts[i];
    const b = allPts[j];
    const c = allPts[k];
    const ccw = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) > 0;
    const tri = ccw ? [a, b, c] : [a, c, b];
    for (const p of tri) roofAcc.pushVertex(p.x, y1, -p.y, rr, rg, rb);
  }
}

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

  for (const [i, j, k] of tris) addTri(allPts[i], allPts[j], allPts[k], 0);
  if (verts.length) outChunks.push(new Float32Array(verts));
}

function addMergedMesh(chunks, materialParams, castShadow = false) {
  let total = 0;
  for (const arr of chunks) total += arr.length;
  if (total === 0) return;

  const positions = new Float32Array(total);
  let offset = 0;
  for (const arr of chunks) {
    positions.set(arr, offset);
    offset += arr.length;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial(materialParams));
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  scene.add(mesh);
}

// === ЗАГРУЗКА КАРТЫ ===
async function loadMap() {
  setStatus('Скачивание карты (11 МБ)...');
  try {
    const res = await fetch(GEOJSON_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    setStatus('Сборка 3D-геометрии и фасадов...');
    await new Promise((r) => setTimeout(r, 20));

    const windowedWalls = new GeometryAccumulator(true);
    const plainWalls = new GeometryAccumulator(false);
    const roofs = new GeometryAccumulator(false);

    const waterChunks = [];
    const forestChunks = [];
    const riverVerts = [];
    const roadVerts = [];
    const motorwayVerts = [];

    let buildingsCount = 0;
    let roadsCount = 0;
    let skipped = 0;

    for (const f of data.features || []) {
      const props = f.properties || {};
      const geom = f.geometry;
      if (!geom) continue;

      if (props.building) {
        const height = getBuildingHeight(props);
        for (const poly of polygonsOf(geom)) {
          try {
            const outer = cleanRing(poly[0]);
            if (!outer) {
              skipped++;
              continue;
            }

            let cx = 0;
            let cz = 0;
            for (const p of outer) {
              cx += p.x;
              cz += -p.y;
            }
            cx /= outer.length;
            cz /= outer.length;

            if (cx * cx + cz * cz < 52 * 52) continue;

            const holes = [];
            for (let hIdx = 1; hIdx < poly.length; hIdx++) {
              const hole = cleanRing(poly[hIdx]);
              if (hole) holes.push(hole);
            }

            const baseY = getTerrainHeight(cx, cz) - 0.8;
            const style = getBuildingStyle(props, cx, cz);
            const wallAcc = style.hasWindows ? windowedWalls : plainWalls;

            addBuildingToAccumulators(outer, holes, baseY, height, style, wallAcc, roofs);
            buildingsCount++;
          } catch (_) {
            skipped++;
          }
        }
        continue;
      }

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
            if (prev) target.push(prev.x, prev.y, prev.z, p.x, y, p.z);
            prev = { x: p.x, y, z: p.z };
          }
          roadsCount++;
        }
        continue;
      }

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
            if (prev) riverVerts.push(prev.x, prev.y, prev.z, p.x, y, p.z);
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

    const windowedMesh = windowedWalls.toMesh(windowedWallMat, true);
    if (windowedMesh) scene.add(windowedMesh);

    const plainMesh = plainWalls.toMesh(plainWallMat, true);
    if (plainMesh) scene.add(plainMesh);

    const roofMesh = roofs.toMesh(roofMat, true);
    if (roofMesh) scene.add(roofMesh);

    if (skipped) console.warn(`Пропущено битых контуров: ${skipped}`);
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
    winGlow: 0.0,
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
    winGlow: 0.55,
  },
  night: {
    bg: '#0c1220',
    fog: '#0f172a',
    fogD: 0.00028,
    sun: '#7fa8e8',
    sunI: 0.55,
    sunPos: [800, 1200, -900],
    hemiSky: '#2c3e66',
    hemiGround: '#11161d',
    hemiI: 0.4,
    ground: '#262d26',
    winGlow: 1.45,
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
  windowedWallMat.emissiveIntensity = m.winGlow;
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