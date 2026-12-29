import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import * as THREE from 'three';

// === ЦЕНТР КООРДИНАТ (Волоколамский кремль, Соборная горка) ===
const CENTER_LAT = 56.0378;
const CENTER_LON = 35.9577;
const KREMLIN_LNGLAT = [CENTER_LON, CENTER_LAT];

const GEOJSON_URL =
  'https://raw.githubusercontent.com/diricabl/volokolamsk1/main/public/volokolamsk.geojson';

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

// Убедимся, что контейнер #app занимает весь экран
const container = document.getElementById('app') || document.body;
if (container !== document.body) {
  container.style.position = 'fixed';
  container.style.inset = '0';
  container.style.width = '100vw';
  container.style.height = '100vh';
}

// === ИНИЦИАЛИЗАЦИЯ КАРТЫ MAPLIBRE ===
const map = new maplibregl.Map({
  container,
  style: {
    version: 8,
    sources: {
      satellite: {
        type: 'raster',
        tiles: [
          'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        ],
        tileSize: 256,
        maxzoom: 19,
        attribution: 'Imagery © Esri',
      },
      terrainSource: {
        type: 'raster-dem',
        tiles: [
          'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',
        ],
        encoding: 'terrarium',
        tileSize: 256,
        maxzoom: 15,
      },
    },
    layers: [
      {
        id: 'satellite-layer',
        type: 'raster',
        source: 'satellite',
        paint: {
          'raster-brightness-max': 0.88,
          'raster-saturation': -0.08,
          'raster-contrast': 0.12,
        },
      },
    ],
    terrain: {
      source: 'terrainSource',
      exaggeration: 1.25,
    },
    sky: {
      'sky-color': '#2c3a4f',
      'sky-horizon-blend': 0.55,
      'horizon-color': '#c89c78',
      'horizon-fog-blend': 0.45,
      'fog-color': '#9b7b66',
      'fog-ground-blend': 0.5,
    },
    light: {
      anchor: 'viewport',
      color: '#ffd0a0',
      intensity: 0.45,
      position: [1.3, 210, 65],
    },
  },
  center: KREMLIN_LNGLAT,
  zoom: 14.3,
  pitch: 58,
  bearing: -25,
  maxPitch: 80,
  antialias: true,
});

map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');

// === ПОМОЩНИКИ ДЛЯ ЗДАНИЙ ===
function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function getBuildingHeight(props) {
  const h = parseFloat(props.height);
  if (Number.isFinite(h) && h > 0) return Math.max(3, Math.min(h, 65));

  const levels = parseFloat(props['building:levels']);
  if (Number.isFinite(levels) && levels > 0) return Math.max(3.1, Math.min(levels * 3.1, 65));

  const type = String(props.building || '').toLowerCase();
  if (type === 'apartments' || type === 'dormitory') return 15.5;
  if (type === 'church' || type === 'cathedral') return 18;
  if (type === 'school' || type === 'hospital' || type === 'public' || type === 'office') return 9.3;
  if (type === 'industrial' || type === 'warehouse' || type === 'commercial' || type === 'retail') return 6.8;
  if (type === 'garage' || type === 'garages' || type === 'shed' || type === 'greenhouse' || type === 'hut') return 3.1;
  if (type === 'house' || type === 'detached' || type === 'cabin' || type === 'bungalow' || type === 'residential') return 4.6;
  return 5.5;
}

const PALETTES = {
  apartments: ['#e4dfd5', '#d9d3c7', '#d8c5a8', '#c9a68c', '#c77a63', '#d5d8de'],
  house: ['#c9b59a', '#b89872', '#a87d58', '#d6c9b5', '#b88565', '#c2b29b'],
  public: ['#e6decb', '#dcd3bc', '#d4c3a3', '#e2c5a8'],
  industrial: ['#9ea4aa', '#8f969e', '#aba8a0', '#8b9198'],
  garage: ['#8d9094', '#9a9790', '#808388'],
};

function getBuildingColor(props, key) {
  const raw = props['building:colour'];
  if (raw && typeof raw === 'string') {
    const clean = raw.split(';')[0].trim().toLowerCase();
    if (CSS.supports('color', clean)) return clean;
  }

  const type = String(props.building || '').toLowerCase();
  const h = hashStr(key);
  if (type === 'apartments' || type === 'dormitory') return PALETTES.apartments[h % PALETTES.apartments.length];
  if (type === 'garage' || type === 'garages' || type === 'shed' || type === 'greenhouse' || type === 'hut') {
    return PALETTES.garage[h % PALETTES.garage.length];
  }
  if (type === 'industrial' || type === 'warehouse' || type === 'factory') {
    return PALETTES.industrial[h % PALETTES.industrial.length];
  }
  if (type === 'school' || type === 'hospital' || type === 'public' || type === 'office' || type === 'commercial' || type === 'retail') {
    return PALETTES.public[h % PALETTES.public.length];
  }
  return PALETTES.house[h % PALETTES.house.length];
}

function getFirstCoord(geom) {
  if (geom.type === 'Polygon') return geom.coordinates?.[0]?.[0];
  if (geom.type === 'MultiPolygon') return geom.coordinates?.[0]?.[0]?.[0];
  return null;
}

function isNearKremlin(lon, lat) {
  const dx = (lon - CENTER_LON) * Math.cos((CENTER_LAT * Math.PI) / 180) * 111320;
  const dz = (lat - CENTER_LAT) * 111320;
  return dx * dx + dz * dz < 52 * 52;
}

// === CUSTOM THREE.JS СЛОЙ: ВОЛОКОЛАМСКИЙ КРЕМЛЬ ===
const kremlinLayer = {
  id: 'volokolamsk-kremlin-3d',
  type: 'custom',
  renderingMode: '3d',

  onAdd(m, gl) {
    this.map = m;
    this.camera = new THREE.Camera();
    this.scene = new THREE.Scene();

    const hemi = new THREE.HemisphereLight('#ffe9cc', '#3e4a35', 1.1);
    this.scene.add(hemi);
    this.hemi = hemi;

    const sun = new THREE.DirectionalLight('#ffd09e', 1.9);
    sun.position.set(-120, 180, 100).normalize();
    this.scene.add(sun);
    this.sun = sun;

    const group = new THREE.Group();
    const wallMat = new THREE.MeshStandardMaterial({ color: '#efe7d8', roughness: 0.78 });
    const roofGreenMat = new THREE.MeshStandardMaterial({ color: '#3f6a4f', roughness: 0.62 });
    const goldMat = new THREE.MeshStandardMaterial({ color: '#d8a641', roughness: 0.28, metalness: 0.8 });
    const brickMat = new THREE.MeshStandardMaterial({ color: '#b05b46', roughness: 0.84 });

    // Никольский собор
    const nikolsky = new THREE.Mesh(new THREE.BoxGeometry(24, 18, 22), brickMat);
    nikolsky.position.set(28, 9, 8);
    group.add(nikolsky);

    const nikolskyRoof = new THREE.Mesh(new THREE.ConeGeometry(18, 8, 4), roofGreenMat);
    nikolskyRoof.rotation.y = Math.PI / 4;
    nikolskyRoof.position.set(28, 22, 8);
    group.add(nikolskyRoof);

    // Воскресенский собор
    const voskresensky = new THREE.Mesh(new THREE.BoxGeometry(24, 20, 24), wallMat);
    voskresensky.position.set(-14, 10, -6);
    group.add(voskresensky);

    const drum = new THREE.Mesh(new THREE.CylinderGeometry(5, 5.5, 11, 16), wallMat);
    drum.position.set(-14, 25.5, -6);
    group.add(drum);

    const dome = new THREE.Mesh(new THREE.SphereGeometry(5.8, 16, 16), goldMat);
    dome.scale.set(1, 1.25, 1);
    dome.position.set(-14, 33, -6);
    group.add(dome);

    // Колокольня
    const bellBase = new THREE.Mesh(new THREE.BoxGeometry(11, 32, 11), wallMat);
    bellBase.position.set(8, 16, -16);
    group.add(bellBase);

    const bellTop = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 5.2, 20, 8), wallMat);
    bellTop.position.set(8, 42, -16);
    group.add(bellTop);

    const spire = new THREE.Mesh(new THREE.ConeGeometry(3.8, 22, 8), goldMat);
    spire.position.set(8, 63, -16);
    group.add(spire);

    this.scene.add(group);

    this.renderer = new THREE.WebGLRenderer({
      canvas: m.getCanvas(),
      context: gl,
      antialias: true,
    });
    this.renderer.autoClear = false;
  },

  render(gl, matrixOrArgs) {
    const rawMatrix =
      Array.isArray(matrixOrArgs) ||
      matrixOrArgs instanceof Float32Array ||
      matrixOrArgs instanceof Float64Array
        ? matrixOrArgs
        : matrixOrArgs?.defaultProjectionData?.mainMatrix;

    if (!rawMatrix) return;

    const elevation = this.map.queryTerrainElevation(KREMLIN_LNGLAT) || 0;
    const merc = maplibregl.MercatorCoordinate.fromLngLat(KREMLIN_LNGLAT, elevation);
    const scale = merc.meterInMercatorCoordinateUnits();

    const rotX = new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(1, 0, 0), Math.PI / 2);
    const m = new THREE.Matrix4().fromArray(rawMatrix);
    const l = new THREE.Matrix4()
      .makeTranslation(merc.x, merc.y, merc.z)
      .scale(new THREE.Vector3(scale, -scale, scale))
      .multiply(rotX);

    this.camera.projectionMatrix = m.multiply(l);
    this.renderer.resetState();
    this.renderer.render(this.scene, this.camera);
    this.map.triggerRepaint();
  },
};

// === ЗАГРУЗКА ЗДАНИЙ ИЗ ТВОЕГО GEOJSON ===
async function loadBuildings() {
  setStatus('Скачивание зданий (11 МБ)...');
  try {
    const res = await fetch(GEOJSON_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    const buildingFeatures = [];
    let roadsCount = 0;

    for (const f of data.features || []) {
      const props = f.properties || {};
      const geom = f.geometry;
      if (!geom) continue;

      if (props.highway || props.railway) {
        roadsCount++;
        continue;
      }

      if (!props.building) continue;
      if (geom.type !== 'Polygon' && geom.type !== 'MultiPolygon') continue;

      const c0 = getFirstCoord(geom);
      if (!c0) continue;
      if (isNearKremlin(c0[0], c0[1])) continue;

      const key = `${c0[0].toFixed(5)},${c0[1].toFixed(5)}`;
      buildingFeatures.push({
        type: 'Feature',
        geometry: geom,
        properties: {
          h: getBuildingHeight(props),
          col: getBuildingColor(props, key),
        },
      });
    }

    map.addSource('volokolamsk-buildings', {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: buildingFeatures },
    });

    map.addLayer({
      id: 'buildings-3d',
      type: 'fill-extrusion',
      source: 'volokolamsk-buildings',
      minzoom: 11,
      paint: {
        'fill-extrusion-color': ['get', 'col'],
        'fill-extrusion-height': [
          'interpolate',
          ['linear'],
          ['zoom'],
          11,
          0,
          12.5,
          ['get', 'h'],
        ],
        'fill-extrusion-base': 0,
        'fill-extrusion-opacity': 0.92,
      },
    });

    setStatus(`Загружено: ${buildingFeatures.length} зданий · спутник + рельеф`);
  } catch (err) {
    console.error(err);
    setStatus(`Ошибка загрузки зданий: ${err.message}`, true);
  }
}

map.on('load', () => {
  map.addLayer(kremlinLayer);
  loadBuildings();
});

// === РЕЖИМЫ ОСВЕЩЕНИЯ ===
const modes = {
  day: {
    sky: {
      'sky-color': '#5da0db',
      'sky-horizon-blend': 0.5,
      'horizon-color': '#cfe6fa',
      'horizon-fog-blend': 0.4,
      'fog-color': '#b8d4ec',
      'fog-ground-blend': 0.45,
    },
    light: { anchor: 'viewport', color: '#fff5e0', intensity: 0.45, position: [1.5, 160, 45] },
    satBrightness: 1.0,
    satSat: 0.0,
    sunColor: '#fff5e0',
    sunI: 2.1,
    hemiI: 1.2,
  },
  sunset: {
    sky: {
      'sky-color': '#2c3a4f',
      'sky-horizon-blend': 0.55,
      'horizon-color': '#c89c78',
      'horizon-fog-blend': 0.45,
      'fog-color': '#9b7b66',
      'fog-ground-blend': 0.5,
    },
    light: { anchor: 'viewport', color: '#ffd0a0', intensity: 0.45, position: [1.3, 210, 65] },
    satBrightness: 0.85,
    satSat: -0.08,
    sunColor: '#ffb978',
    sunI: 1.9,
    hemiI: 0.95,
  },
  night: {
    sky: {
      'sky-color': '#0b1020',
      'sky-horizon-blend': 0.5,
      'horizon-color': '#18243c',
      'horizon-fog-blend': 0.4,
      'fog-color': '#0f172a',
      'fog-ground-blend': 0.5,
    },
    light: { anchor: 'viewport', color: '#7fa8e8', intensity: 0.35, position: [1.2, 60, 50] },
    satBrightness: 0.32,
    satSat: -0.35,
    sunColor: '#7fa8e8',
    sunI: 0.75,
    hemiI: 0.45,
  },
};

function applyMode(key) {
  const m = modes[key];
  if (!m) return;
  document.querySelectorAll('[data-mode]').forEach((b) => {
    b.classList.toggle('active', b.dataset.mode === key);
  });
  if (map.isStyleLoaded()) {
    map.setSky(m.sky);
    map.setLight(m.light);
    map.setPaintProperty('satellite-layer', 'raster-brightness-max', m.satBrightness);
    map.setPaintProperty('satellite-layer', 'raster-saturation', m.satSat);
  }
  if (kremlinLayer.sun) {
    kremlinLayer.sun.color.set(m.sunColor);
    kremlinLayer.sun.intensity = m.sunI;
  }
  if (kremlinLayer.hemi) {
    kremlinLayer.hemi.intensity = m.hemiI;
  }
}

// === КНОПКИ И ОБЛЁТ КРЕМЛЯ ===
let orbiting = false;
let orbitFrame = null;

function stopOrbit() {
  orbiting = false;
  if (orbitFrame) {
    cancelAnimationFrame(orbitFrame);
    orbitFrame = null;
  }
}

function startOrbit() {
  if (orbiting) {
    stopOrbit();
    return;
  }
  orbiting = true;
  map.flyTo({ center: KREMLIN_LNGLAT, zoom: 16.4, pitch: 65, duration: 900 });

  const step = () => {
    if (!orbiting) return;
    map.setBearing((map.getBearing() + 0.18) % 360);
    orbitFrame = requestAnimationFrame(step);
  };
  setTimeout(() => {
    if (orbiting) orbitFrame = requestAnimationFrame(step);
  }, 950);
}

map.on('mousedown', stopOrbit);
map.on('touchstart', stopOrbit);
map.on('wheel', stopOrbit);

document.querySelectorAll('button').forEach((btn) => {
  const label = btn.textContent.trim().toLowerCase();
  if (label.includes('день') || btn.id.includes('day') || btn.dataset.mode === 'day') {
    btn.addEventListener('click', () => {
      stopOrbit();
      applyMode('day');
    });
  } else if (label.includes('закат') || btn.id.includes('sunset') || btn.dataset.mode === 'sunset') {
    btn.addEventListener('click', () => {
      stopOrbit();
      applyMode('sunset');
    });
  } else if (label.includes('ночь') || btn.id.includes('night') || btn.dataset.mode === 'night') {
    btn.addEventListener('click', () => {
      stopOrbit();
      applyMode('night');
    });
  } else if (label.includes('облёт') || label.includes('кремл') || btn.id.includes('fly')) {
    btn.addEventListener('click', startOrbit);
  }
});