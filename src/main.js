import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createOldShatterhandCharacter } from './character.js?v=36';
import { createWesternTown } from './town.js?v=52';
import { setTextureAnisotropy } from './textures.js?v=37';
import { createHorse, HORSE_PRESETS } from './horse.js?v=48';
import { createHDRISky } from './sky.js?v=4';
import { createDustSystem } from './dust.js?v=1';
import { createWorldMap } from './map.js?v=10';

// --- DOM Elements ---
const canvas = document.getElementById('game-canvas');
const mountPromptEl = document.getElementById('mount-prompt');

// --- Renderer ---
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
setTextureAnisotropy(renderer.capabilities.getMaxAnisotropy());

// --- Scene & Golden-Hour Desert Atmosphere ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xe6be8a);
scene.fog = new THREE.FogExp2(0xe2b884, 0.0019);

// Elaborate procedural HDRI sky dome + live PMREM IBL environment map
const hdriSky = createHDRISky(renderer, scene);
scene.environmentIntensity = 0.72;

// Lighting: warm late-afternoon desert sun + generous sky/sand bounce
const hemiLight = new THREE.HemisphereLight(0xd9e8f5, 0xd4a46a, 1.15);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xffdfb0, 2.05);
sunLight.position.set(55, 38, -68);
sunLight.castShadow = true;
sunLight.shadow.mapSize.width = 2048;
sunLight.shadow.mapSize.height = 2048;
sunLight.shadow.camera.near = 10;
sunLight.shadow.camera.far = 220;
sunLight.shadow.camera.left = -64;
sunLight.shadow.camera.right = 64;
sunLight.shadow.camera.top = 64;
sunLight.shadow.camera.bottom = -64;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);
scene.add(sunLight.target);

// --- Camera ---
const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.2, 2600);

// --- Post-Processing: HDR Emissive Bloom ---
const composerTarget = new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight, {
  type: THREE.HalfFloatType,
  samples: 4,
});
const composer = new EffectComposer(renderer, composerTarget);
composer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
composer.setSize(window.innerWidth, window.innerHeight);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.34, // strength (animated between day & night)
  0.55, // radius
  0.96  // threshold (animated so lanterns/windows glow richly at night)
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

// --- Day / Night Cycle Configuration ---
const DAY_CYCLE_SECONDS = 1200; // Full 24h cycle in 20 minutes (10 min day + 10 min night)
let timeOfDay = 0.68; // Start at warm golden afternoon (0.0=midnight, 0.25=sunrise, 0.5=noon, 0.75=sunset)

const CYCLE_KEYS = [
  { t: 0.00, top: 0x050a18, mid: 0x0d1b33, hor: 0x16243d, gnd: 0x141118, sun: 0x8fb0e8, sunI: 0.62, cLit: 0x3b4f78, cShd: 0x0f1629, hSky: 0x22365c, hGnd: 0x141118, hI: 0.42, envI: 0.18, fogD: 0.0022, exp: 0.96, night: 1.0, twi: 0.0 },
  { t: 0.20, top: 0x0a1328, mid: 0x1f2847, hor: 0x3f324d, gnd: 0x1e181e, sun: 0x9ab0e0, sunI: 0.55, cLit: 0x5c537a, cShd: 0x1f2036, hSky: 0x2d3c61, hGnd: 0x1e181e, hI: 0.45, envI: 0.20, fogD: 0.0021, exp: 0.98, night: 0.92, twi: 0.22 },
  { t: 0.26, top: 0x2a4570, mid: 0xb86f5e, hor: 0xf5ad76, gnd: 0x8a5e3c, sun: 0xffb878, sunI: 1.55, cLit: 0xffd0a1, cShd: 0x70586d, hSky: 0xd9a895, hGnd: 0x8a5e3c, hI: 0.85, envI: 0.50, fogD: 0.0019, exp: 1.08, night: 0.22, twi: 0.92 },
  { t: 0.36, top: 0x3c79b5, mid: 0x8ebde0, hor: 0xe8dfc8, gnd: 0xc9a16d, sun: 0xfff1d6, sunI: 2.35, cLit: 0xfff9ee, cShd: 0x9eb4cc, hSky: 0xdcebf7, hGnd: 0xc9a16d, hI: 1.15, envI: 0.72, fogD: 0.0014, exp: 1.04, night: 0.0, twi: 0.12 },
  { t: 0.50, top: 0x2c6eb2, mid: 0x7cb4e0, hor: 0xe6e0cf, gnd: 0xd2a870, sun: 0xfff6e5, sunI: 2.55, cLit: 0xffffff, cShd: 0x9eb6d1, hSky: 0xe3f0fa, hGnd: 0xd2a870, hI: 1.25, envI: 0.78, fogD: 0.0012, exp: 1.02, night: 0.0, twi: 0.0 },
  { t: 0.66, top: 0x4a7ea8, mid: 0xdca977, hor: 0xf4cfa0, gnd: 0xb98c58, sun: 0xffdfb0, sunI: 2.15, cLit: 0xffe8c7, cShd: 0x877b8f, hSky: 0xd9e8f5, hGnd: 0xd4a46a, hI: 1.12, envI: 0.70, fogD: 0.0017, exp: 1.08, night: 0.0, twi: 0.45 },
  { t: 0.75, top: 0x223863, mid: 0xc96c45, hor: 0xf59d5e, gnd: 0x7d4c32, sun: 0xff9f59, sunI: 1.50, cLit: 0xffb37a, cShd: 0x5c4766, hSky: 0xe09673, hGnd: 0x7d4c32, hI: 0.78, envI: 0.44, fogD: 0.0020, exp: 1.12, night: 0.32, twi: 1.0 },
  { t: 0.82, top: 0x0c152e, mid: 0x2a274d, hor: 0x5c374e, gnd: 0x1d161c, sun: 0x8ea8e0, sunI: 0.58, cLit: 0x615278, cShd: 0x211e38, hSky: 0x2c385e, hGnd: 0x1d161c, hI: 0.46, envI: 0.22, fogD: 0.0021, exp: 0.98, night: 0.88, twi: 0.35 },
  { t: 1.00, top: 0x050a18, mid: 0x0d1b33, hor: 0x16243d, gnd: 0x141118, sun: 0x8fb0e8, sunI: 0.62, cLit: 0x3b4f78, cShd: 0x0f1629, hSky: 0x22365c, hGnd: 0x141118, hI: 0.42, envI: 0.18, fogD: 0.0022, exp: 0.96, night: 1.0, twi: 0.0 },
];

const _tmpColorA = new THREE.Color();
const _tmpColorB = new THREE.Color();
const _sunDir = new THREE.Vector3();
const _moonDir = new THREE.Vector3();

function lerpCycleColor(target, hexA, hexB, f) {
  _tmpColorA.setHex(hexA);
  _tmpColorB.setHex(hexB);
  target.copy(_tmpColorA).lerp(_tmpColorB, f);
}

function updateDayNightCycle(dt, elapsedSec) {
  timeOfDay = (timeOfDay + dt / DAY_CYCLE_SECONDS) % 1;

  // Locate surrounding keyframes
  let k0 = CYCLE_KEYS[0];
  let k1 = CYCLE_KEYS[1];
  for (let i = 0; i < CYCLE_KEYS.length - 1; i++) {
    if (timeOfDay >= CYCLE_KEYS[i].t && timeOfDay <= CYCLE_KEYS[i + 1].t) {
      k0 = CYCLE_KEYS[i];
      k1 = CYCLE_KEYS[i + 1];
      break;
    }
  }
  const span = Math.max(0.0001, k1.t - k0.t);
  const f = (timeOfDay - k0.t) / span;
  const smoothF = f * f * (3 - 2 * f);

  // Sun travels east -> overhead -> west on a tilted desert arc
  const sunAngle = (timeOfDay - 0.25) * Math.PI * 2;
  _sunDir.set(
    Math.cos(sunAngle),
    Math.sin(sunAngle) * 0.85,
    Math.sin(sunAngle) * 0.32 - 0.55
  ).normalize();
  _moonDir.copy(_sunDir).negate();

  const u = hdriSky.uniforms;
  u.uSunDir.value.copy(_sunDir);
  u.uMoonDir.value.copy(_moonDir);
  u.uTime.value = elapsedSec;

  const nightFactor = THREE.MathUtils.lerp(k0.night, k1.night, smoothF);
  u.uNightFactor.value = nightFactor;
  u.uTwilightFactor.value = THREE.MathUtils.lerp(k0.twi, k1.twi, smoothF);

  lerpCycleColor(u.uTopColor.value, k0.top, k1.top, smoothF);
  lerpCycleColor(u.uMidColor.value, k0.mid, k1.mid, smoothF);
  lerpCycleColor(u.uHorizonColor.value, k0.hor, k1.hor, smoothF);
  lerpCycleColor(u.uGroundColor.value, k0.gnd, k1.gnd, smoothF);
  lerpCycleColor(u.uSunColor.value, k0.sun, k1.sun, smoothF);
  lerpCycleColor(u.uCloudLitColor.value, k0.cLit, k1.cLit, smoothF);
  lerpCycleColor(u.uCloudShadeColor.value, k0.cShd, k1.cShd, smoothF);

  // Re-bake live HDRI IBL reflections periodically as sky, clouds & sun evolve
  hdriSky.bakeEnvironment(false, elapsedSec);

  scene.background.copy(u.uHorizonColor.value);
  scene.fog.color.copy(u.uHorizonColor.value);
  scene.fog.density = THREE.MathUtils.lerp(k0.fogD, k1.fogD, smoothF);

  // Directional light follows sun during day and cool moon at night (reusing shadow map!)
  // Tracks player position so dynamic shadows stay crisp across the entire open world
  const activeDir = _sunDir.y >= -0.05 ? _sunDir : _moonDir;
  const focusX = typeof playerPos !== 'undefined' ? Math.round(playerPos.x / 2) * 2 : 0;
  const focusZ = typeof playerPos !== 'undefined' ? Math.round(playerPos.z / 2) * 2 : 0;
  sunLight.target.position.set(focusX, 0, focusZ);
  sunLight.position.copy(activeDir).multiplyScalar(96).add(sunLight.target.position);
  sunLight.target.updateMatrixWorld();
  lerpCycleColor(sunLight.color, k0.sun, k1.sun, smoothF);
  sunLight.intensity = THREE.MathUtils.lerp(k0.sunI, k1.sunI, smoothF);

  lerpCycleColor(hemiLight.color, k0.hSky, k1.hSky, smoothF);
  lerpCycleColor(hemiLight.groundColor, k0.hGnd, k1.hGnd, smoothF);
  hemiLight.intensity = THREE.MathUtils.lerp(k0.hI, k1.hI, smoothF);

  scene.environmentIntensity = THREE.MathUtils.lerp(k0.envI, k1.envI, smoothF);
  renderer.toneMappingExposure = THREE.MathUtils.lerp(k0.exp, k1.exp, smoothF);

  // Tune bloom dynamically: crisp subtle halo in daylight, rich glowing aura at night
  bloomPass.strength = THREE.MathUtils.lerp(0.24, 0.72, nightFactor);
  bloomPass.threshold = THREE.MathUtils.lerp(1.06, 0.76, nightFactor);

  return nightFactor;
}

// --- Build World & Character ---
const town = createWesternTown();
scene.add(town.group);
const dustSystem = createDustSystem(scene, town.getTerrainHeight);
const worldMap = createWorldMap({
  mapData: town.mapData,
  locations: town.locations,
  getTerrainHeight: town.getTerrainHeight,
});

const playerChar = createOldShatterhandCharacter();
const playerPos = new THREE.Vector3(0, 0, 12);
let playerVelY = 0;
let playerFacing = Math.PI; // Facing North (-Z) down the main Western street
let isGrounded = true;
playerChar.root.position.copy(playerPos);
playerChar.root.rotation.y = playerFacing;
scene.add(playerChar.root);

// --- 3 Distinct Horses inside the Village Corral ---
const horses = [
  createHorse(HORSE_PRESETS[0], -4.2, -44.2, 0.45),
  createHorse(HORSE_PRESETS[1], 0.0, -46.8, 0.12),
  createHorse(HORSE_PRESETS[2], 4.2, -43.8, -0.55),
];
horses.forEach((h) => scene.add(h.root));

// --- Riding & Mounting State ---
let mountState = 'foot'; // 'foot' | 'kicking' | 'waiting_wake' | 'mounting' | 'mounted' | 'dismounting'
let activeHorse = null;
let mountTimer = 0;
let kickTriggeredWake = false;
const KICK_DURATION = 0.48;
const MOUNT_DURATION = 0.88;
const DISMOUNT_DURATION = 0.68;
const mountStartPos = new THREE.Vector3();
const mountSidePos = new THREE.Vector3();
const mountEndPos = new THREE.Vector3();
let horseSpeed = 0;
let horseVelY = 0;
let horseGrounded = true;
let nearestHorse = null;

function findNearestMountableHorse(maxDist = 3.1) {
  let best = null;
  let bestDist = maxDist;
  for (let i = 0; i < horses.length; i++) {
    const h = horses[i];
    const d = Math.hypot(playerPos.x - h.root.position.x, playerPos.z - h.root.position.z);
    if (d < bestDist) {
      bestDist = d;
      best = h;
    }
  }
  return best;
}

function tryToggleMount() {
  if (mountState === 'foot') {
    const target = findNearestMountableHorse(3.2);
    if (!target) return;
    activeHorse = target;
    playerVelY = 0;
    isGrounded = true;
    mountTimer = 0;

    if (target.isSleeping) {
      // Gently kick sleeping horse awake, let it stand up, then auto-mount
      mountState = 'kicking';
      kickTriggeredWake = false;
    } else {
      mountState = 'mounting';
      mountStartPos.copy(playerPos);
      activeHorse.getMountSidePosition(-1, mountSidePos);
      mountSidePos.y = town.getTerrainHeight(mountSidePos.x, mountSidePos.z);
      activeHorse.getSeatWorldPosition(mountEndPos);
    }
  } else if (mountState === 'mounted' && horseGrounded) {
    mountState = 'dismounting';
    mountTimer = 0;
    activeHorse.getSeatWorldPosition(mountStartPos);
    activeHorse.getMountSidePosition(-1, mountEndPos);
    resolveCollisions(mountEndPos, 0.48);
    mountEndPos.y = town.getTerrainHeight(mountEndPos.x, mountEndPos.z);
    horseSpeed = 0;
  }
}

// --- Realistic Volumetric Dust Trail State ---
let dustTimer = 0;
let footSide = 1;

// --- Input State ---
const keys = {};
let isPlaying = true;
let isDragging = false;
let lastMouseX = 0;
let lastMouseY = 0;
let camYaw = 0; // 0 looks toward -Z from behind player
let camPitch = 0.2;
const camDistances = [3.3, 5.2, 2.4];
let camDistIndex = 0;
let camDist = camDistances[camDistIndex];

window.addEventListener('keydown', (e) => {
  const wasDown = !!keys[e.code];
  keys[e.code] = true;
  if (e.code === 'KeyM' && isPlaying && !wasDown) {
    worldMap.toggle();
    e.preventDefault();
    return;
  }
  if (e.code === 'Escape' && worldMap.isOpen()) {
    worldMap.close();
    e.preventDefault();
    return;
  }
  if (worldMap.isOpen()) return;
  if (e.code === 'KeyV' && isPlaying) {
    camDistIndex = (camDistIndex + 1) % camDistances.length;
  }
  if (e.code === 'KeyE' && isPlaying && !wasDown) {
    tryToggleMount();
  }
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
    e.preventDefault();
  }
});

window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});

function handleLookDelta(dx, dy) {
  // One comfortable swipe (~40% of screen width) rotates ~180 degrees (PI rad)
  const yawSens = Math.PI / Math.max(260, window.innerWidth * 0.4);
  const pitchSens = Math.PI / Math.max(260, window.innerHeight * 0.7);
  camYaw -= dx * yawSens;
  // Allow looking smoothly upward (-0.55 rad) at rooftops & sky, and downward (1.15 rad)
  camPitch = THREE.MathUtils.clamp(camPitch + dy * pitchSens, -0.55, 1.15);
}

canvas.addEventListener('mousedown', (e) => {
  if (!isPlaying || worldMap.isOpen()) return;
  isDragging = true;
  lastMouseX = e.clientX;
  lastMouseY = e.clientY;
});

canvas.addEventListener('click', () => {
  if (isPlaying && !worldMap.isOpen() && !document.pointerLockElement && canvas.requestPointerLock) {
    try {
      const maybePromise = canvas.requestPointerLock();
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch(() => {
          // Drag-look continues working seamlessly if pointer lock is blocked
        });
      }
    } catch {
      // Drag-look continues working seamlessly if pointer lock is blocked
    }
  }
});

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('mouseup', () => {
  isDragging = false;
});

let hasLastMouse = false;

window.addEventListener('mousemove', (e) => {
  if (!isPlaying || worldMap.isOpen()) return;
  if (document.pointerLockElement === canvas) {
    handleLookDelta(e.movementX, e.movementY);
    return;
  }
  if (!hasLastMouse) {
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
    hasLastMouse = true;
    return;
  }
  const dx = e.clientX - lastMouseX;
  const dy = e.clientY - lastMouseY;
  lastMouseX = e.clientX;
  lastMouseY = e.clientY;
  // Ignore huge jump when cursor re-enters window from outside
  if (Math.abs(dx) < 160 && Math.abs(dy) < 160) {
    handleLookDelta(dx, dy);
  }
});

window.addEventListener('mouseleave', () => {
  hasLastMouse = false;
});

// Touch-drag look support for trackpads/touchscreens
canvas.addEventListener(
  'touchstart',
  (e) => {
    if (!isPlaying || e.touches.length !== 1) return;
    isDragging = true;
    lastMouseX = e.touches[0].clientX;
    lastMouseY = e.touches[0].clientY;
  },
  { passive: true }
);
canvas.addEventListener(
  'touchmove',
  (e) => {
    if (!isPlaying || !isDragging || e.touches.length !== 1) return;
    handleLookDelta(e.touches[0].clientX - lastMouseX, e.touches[0].clientY - lastMouseY);
    lastMouseX = e.touches[0].clientX;
    lastMouseY = e.touches[0].clientY;
  },
  { passive: true }
);
canvas.addEventListener('touchend', () => {
  isDragging = false;
});

canvas.addEventListener(
  'wheel',
  (e) => {
    if (!isPlaying) return;
    camDist = THREE.MathUtils.clamp(camDist + e.deltaY * 0.004, 3.6, 11.5);
  },
  { passive: true }
);

// Starts immediately into gameplay without title overlay

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
  bloomPass.resolution.set(window.innerWidth, window.innerHeight);
});

// --- Collision Resolution (Circle vs AABB) ---
function resolveCollisions(pos, radius = 0.45) {
  for (let i = 0; i < town.colliders.length; i++) {
    const c = town.colliders[i];
    if (pos.y > c.maxY) continue;
    const closestX = THREE.MathUtils.clamp(pos.x, c.minX, c.maxX);
    const closestZ = THREE.MathUtils.clamp(pos.z, c.minZ, c.maxZ);
    const dx = pos.x - closestX;
    const dz = pos.z - closestZ;
    const distSq = dx * dx + dz * dz;
    if (distSq < radius * radius) {
      const dist = Math.sqrt(distSq);
      if (dist > 0.0001) {
        const push = radius - dist;
        pos.x += (dx / dist) * push;
        pos.z += (dz / dist) * push;
      } else {
        // Fallback push outward along shallowest axis
        const penLeft = Math.abs(pos.x - c.minX);
        const penRight = Math.abs(c.maxX - pos.x);
        const penFront = Math.abs(pos.z - c.minZ);
        const penBack = Math.abs(c.maxZ - pos.z);
        const m = Math.min(penLeft, penRight, penFront, penBack);
        if (m === penLeft) pos.x = c.minX - radius;
        else if (m === penRight) pos.x = c.maxX + radius;
        else if (m === penFront) pos.z = c.minZ - radius;
        else pos.z = c.maxZ + radius;
      }
    }
  }
  // Keep player inside the expanded world (~2-minute horse-sprint diameter ≈ 1880m)
  // (northern valley pass stays open into the vast green plains behind the mountains!)
  const worldLimit = 940;
  pos.x = THREE.MathUtils.clamp(pos.x, -worldLimit, worldLimit);
  pos.z = THREE.MathUtils.clamp(pos.z, -worldLimit, worldLimit);

  // Softly prevent climbing sheer high mountain walls (> 32m) while allowing walking foothills & north pass
  const hHere = town.getTerrainHeight(pos.x, pos.z);
  if (hHere > 32) {
    const step = 1.6;
    const gx = town.getTerrainHeight(pos.x + step, pos.z) - town.getTerrainHeight(pos.x - step, pos.z);
    const gz = town.getTerrainHeight(pos.x, pos.z + step) - town.getTerrainHeight(pos.x, pos.z - step);
    const gLen = Math.hypot(gx, gz);
    if (gLen > 0.01) {
      const push = Math.min(2.2, (hHere - 32) * 0.6 + 0.35);
      pos.x -= (gx / gLen) * push;
      pos.z -= (gz / gLen) * push;
    }
  }
}

// --- HUD disabled for clean view ---
function updateHUD() {}

// --- Shortest Angle Helper ---
function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

// --- Persistence (Auto-Save & Restore across page refresh) ---
const SAVE_STORAGE_KEY = 'zapadny-obzor-save-v1';
const SAVE_INTERVAL_SEC = 0.5;
const WORLD_SAVE_LIMIT = 940;
let saveTimer = 0;

function isFiniteNum(v) {
  return typeof v === 'number' && Number.isFinite(v);
}

function loadSavedState() {
  try {
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object' || data.version !== 1) return null;
    return data;
  } catch {
    return null;
  }
}

function saveGameState() {
  try {
    const isMounted = mountState === 'mounted' && !!activeHorse;
    const payload = {
      version: 1,
      savedAt: Date.now(),
      timeOfDay,
      player: {
        x: playerPos.x,
        y: playerPos.y,
        z: playerPos.z,
        facing: playerFacing,
      },
      camera: {
        yaw: camYaw,
        pitch: camPitch,
        distIndex: camDistIndex,
        dist: camDist,
      },
      mount: {
        state: isMounted ? 'mounted' : 'foot',
        activeHorseId: isMounted ? activeHorse.id : null,
      },
      horses: horses.map((h) => ({
        id: h.id,
        x: h.root.position.x,
        y: h.root.position.y,
        z: h.root.position.z,
        facing: h.facing,
        hasLeftCorral: !!h.hasLeftCorral,
        sleepState: h.isSleeping ? 'sleeping' : 'awake',
      })),
      waypoint: worldMap.getWaypoint(),
    };
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

function restoreSavedState() {
  const saved = loadSavedState();
  if (!saved) return;

  if (isFiniteNum(saved.timeOfDay)) {
    timeOfDay = ((saved.timeOfDay % 1) + 1) % 1;
  }

  if (saved.camera && typeof saved.camera === 'object') {
    if (isFiniteNum(saved.camera.yaw)) camYaw = saved.camera.yaw;
    if (isFiniteNum(saved.camera.pitch)) {
      camPitch = THREE.MathUtils.clamp(saved.camera.pitch, -0.55, 1.15);
    }
    if (
      isFiniteNum(saved.camera.distIndex) &&
      saved.camera.distIndex >= 0 &&
      saved.camera.distIndex < camDistances.length
    ) {
      camDistIndex = Math.floor(saved.camera.distIndex);
    }
    if (isFiniteNum(saved.camera.dist)) {
      camDist = THREE.MathUtils.clamp(saved.camera.dist, 2.0, 12.0);
    } else {
      camDist = camDistances[camDistIndex];
    }
  }

  if (Array.isArray(saved.horses)) {
    for (let i = 0; i < saved.horses.length; i++) {
      const sh = saved.horses[i];
      if (!sh || typeof sh !== 'object') continue;
      const horse = horses.find((h) => h.id === sh.id);
      if (!horse) continue;
      if (isFiniteNum(sh.x) && isFiniteNum(sh.z)) {
        const hx = THREE.MathUtils.clamp(sh.x, -WORLD_SAVE_LIMIT, WORLD_SAVE_LIMIT);
        const hz = THREE.MathUtils.clamp(sh.z, -WORLD_SAVE_LIMIT, WORLD_SAVE_LIMIT);
        horse.root.position.set(hx, town.getTerrainHeight(hx, hz), hz);
      }
      if (isFiniteNum(sh.facing)) {
        horse.facing = sh.facing;
      }
      if (typeof sh.hasLeftCorral === 'boolean') {
        horse.hasLeftCorral = sh.hasLeftCorral;
      }
      if (sh.sleepState === 'awake' || sh.sleepState === 'sleeping') {
        horse.setSleepState(sh.sleepState);
      }
    }
  }

  if (saved.waypoint !== undefined) {
    worldMap.setWaypoint(saved.waypoint);
  }

  const savedHorse =
    saved.mount && saved.mount.state === 'mounted' && saved.mount.activeHorseId
      ? horses.find((h) => h.id === saved.mount.activeHorseId)
      : null;

  if (savedHorse) {
    savedHorse.setSleepState('awake');
    mountState = 'mounted';
    activeHorse = savedHorse;
    horseSpeed = 0;
    horseVelY = 0;
    horseGrounded = true;
    savedHorse.getSeatWorldPosition(playerPos);
    playerFacing = savedHorse.facing;
    playerChar.root.position.copy(playerPos);
    playerChar.root.rotation.y = playerFacing;
    playerChar.setShadowHeightOffset(2.5);
    playerChar.updateAnimation(0.016, 0, true, 0, true, 1);
  } else if (saved.player && isFiniteNum(saved.player.x) && isFiniteNum(saved.player.z)) {
    const px = THREE.MathUtils.clamp(saved.player.x, -WORLD_SAVE_LIMIT, WORLD_SAVE_LIMIT);
    const pz = THREE.MathUtils.clamp(saved.player.z, -WORLD_SAVE_LIMIT, WORLD_SAVE_LIMIT);
    playerPos.set(px, town.getTerrainHeight(px, pz), pz);
    if (isFiniteNum(saved.player.facing)) {
      playerFacing = saved.player.facing;
    }
    resolveCollisions(playerPos, 0.48);
    playerPos.y = town.getTerrainHeight(playerPos.x, playerPos.z);
    isGrounded = true;
    playerVelY = 0;
    playerChar.root.position.copy(playerPos);
    playerChar.root.rotation.y = playerFacing;
    playerChar.setShadowHeightOffset(0);
  }
}

window.addEventListener('pagehide', saveGameState);
window.addEventListener('beforeunload', saveGameState);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    saveGameState();
  }
});

// --- Main Loop ---
const clock = new THREE.Clock();
let elapsed = 0;
const smoothCamPos = new THREE.Vector3(0, 2.6, 15.2);
const smoothLookAt = new THREE.Vector3(0, 1.8, 12);

// Restore saved player progress & world positions before rendering first frame
restoreSavedState();
{
  const horizontalDist = Math.cos(camPitch) * camDist;
  const verticalOffset = Math.sin(camPitch) * camDist;
  const camHeightOffset = mountState === 'mounted' ? 1.15 : 1.7;
  smoothCamPos.set(
    playerPos.x + Math.sin(camYaw) * horizontalDist,
    playerPos.y + camHeightOffset + verticalOffset,
    playerPos.z + Math.cos(camYaw) * horizontalDist
  );
  const camGround = town.getTerrainHeight(smoothCamPos.x, smoothCamPos.z);
  if (smoothCamPos.y < camGround + 0.45) {
    smoothCamPos.y = camGround + 0.45;
  }
  const lookUpBoost = Math.max(0, -camPitch) * 6.5;
  const lookForward = Math.max(0, -camPitch) * 3.5;
  const lookYOffset = mountState === 'mounted' ? 0.95 : 1.55;
  smoothLookAt.set(
    playerPos.x - Math.sin(camYaw) * lookForward,
    playerPos.y + lookYOffset + lookUpBoost,
    playerPos.z - Math.cos(camYaw) * lookForward
  );
  camera.position.copy(smoothCamPos);
  camera.lookAt(smoothLookAt);
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;

  // Allow smooth keyboard camera turning (Q left, R/F up/down; E mounts/dismounts horses)
  const controlsActive = isPlaying && !worldMap.isOpen();
  if (controlsActive) {
    if (keys['KeyQ']) camYaw += 3.4 * dt;
    if (keys['KeyR']) camPitch = THREE.MathUtils.clamp(camPitch - 2.2 * dt, -0.55, 1.15);
    if (keys['KeyF']) camPitch = THREE.MathUtils.clamp(camPitch + 2.2 * dt, -0.55, 1.15);
  }

  // Smooth zoom distance target & subtle dynamic FOV kick at full gallop
  const rideZoomBoost = mountState === 'mounted' || mountState === 'mounting' ? 2.1 : 0;
  const targetDist = camDistances[camDistIndex] + rideZoomBoost;
  camDist = THREE.MathUtils.lerp(camDist, targetDist, dt * 4);
  const gallopFovBoost =
    mountState === 'mounted' && activeHorse
      ? THREE.MathUtils.clamp(horseSpeed / activeHorse.preset.topSpeed, 0, 1) * 5.5
      : 0;
  const desiredFov = 58 + gallopFovBoost;
  if (Math.abs(camera.fov - desiredFov) > 0.05) {
    camera.fov = THREE.MathUtils.lerp(camera.fov, desiredFov, Math.min(1, dt * 5));
    camera.updateProjectionMatrix();
  }

  // Movement input
  let moveX = 0;
  let moveZ = 0;
  if (controlsActive) {
    if (keys['KeyW'] || keys['ArrowUp']) moveZ -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) moveZ += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) moveX -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) moveX += 1;
  }

  const hasInput = moveX !== 0 || moveZ !== 0;
  const sprinting = !!(keys['ShiftLeft'] || keys['ShiftRight']);
  let speedRatio = 0;
  let speedMode = 'Stojí';

  if (mountState === 'kicking' && activeHorse) {
    mountTimer += dt;
    const t = Math.min(1, mountTimer / KICK_DURATION);
    const dx = activeHorse.root.position.x - playerPos.x;
    const dz = activeHorse.root.position.z - playerPos.z;
    const faceHorse = Math.atan2(dx, dz);
    playerFacing = lerpAngle(playerFacing, faceHorse, Math.min(1, dt * 14));

    const groundY = town.getTerrainHeight(playerPos.x, playerPos.z);
    playerPos.y = THREE.MathUtils.lerp(playerPos.y, groundY, Math.min(1, dt * 14));

    if (!kickTriggeredWake && t >= 0.42) {
      kickTriggeredWake = true;
      activeHorse.wakeUp();
      dustSystem.spawnBurst(
        (playerPos.x + activeHorse.root.position.x) * 0.5,
        groundY,
        (playerPos.z + activeHorse.root.position.z) * 0.5,
        6, 1.5, 0.55, 0.85
      );
      dustSystem.spawnBurst(
        activeHorse.root.position.x,
        groundY,
        activeHorse.root.position.z,
        8, 2.0, 0.7, 1.1
      );
    }

    playerChar.root.position.copy(playerPos);
    playerChar.root.rotation.y = playerFacing;
    playerChar.setShadowHeightOffset(0);
    playerChar.updateAnimation(dt, 0, true, 0, false, 0, t);

    if (t >= 1) {
      mountState = 'waiting_wake';
      mountTimer = 0;
    }
  } else if (mountState === 'waiting_wake' && activeHorse) {
    mountTimer += dt;
    const dx = activeHorse.root.position.x - playerPos.x;
    const dz = activeHorse.root.position.z - playerPos.z;
    playerFacing = lerpAngle(playerFacing, Math.atan2(dx, dz), Math.min(1, dt * 10));

    const groundY = town.getTerrainHeight(playerPos.x, playerPos.z);
    playerPos.y = THREE.MathUtils.lerp(playerPos.y, groundY, Math.min(1, dt * 14));

    playerChar.root.position.copy(playerPos);
    playerChar.root.rotation.y = playerFacing;
    playerChar.setShadowHeightOffset(0);
    playerChar.updateAnimation(dt, 0, true, 0, false, 0, 0);

    if (!activeHorse.isWaking && !activeHorse.isSleeping) {
      mountState = 'mounting';
      mountTimer = 0;
      mountStartPos.copy(playerPos);
      activeHorse.getMountSidePosition(-1, mountSidePos);
      mountSidePos.y = town.getTerrainHeight(mountSidePos.x, mountSidePos.z);
      activeHorse.getSeatWorldPosition(mountEndPos);
    }
  } else if (mountState === 'mounting' && activeHorse) {
    mountTimer += dt;
    const t = Math.min(1, mountTimer / MOUNT_DURATION);
    activeHorse.getSeatWorldPosition(mountEndPos);

    let mountPhase = 0;
    let swingLeg = 0;

    if (t < 0.28) {
      // Phase 1: step neatly to the left stirrup spot & crouch slightly to push off
      const u = t / 0.28;
      const easeU = u * u * (3 - 2 * u);
      playerPos.lerpVectors(mountStartPos, mountSidePos, easeU);
      playerPos.y -= Math.sin(u * Math.PI) * 0.08;
      // Face inward toward the horse's saddle
      const faceSaddle = Math.atan2(
        mountEndPos.x - playerPos.x,
        mountEndPos.z - playerPos.z
      );
      playerFacing = lerpAngle(playerFacing, faceSaddle, Math.min(1, dt * 12));
      mountPhase = easeU * 0.16;
      swingLeg = 0;
    } else if (t < 0.72) {
      // Phase 2: push off the stirrup & swing right leg wide and high over the cantle
      const u = (t - 0.28) / 0.44;
      const easeOut = 1 - Math.pow(1 - u, 3);
      playerPos.lerpVectors(mountSidePos, mountEndPos, easeOut * 0.86);
      playerPos.y = THREE.MathUtils.lerp(mountSidePos.y, mountEndPos.y, easeOut) + Math.sin(u * Math.PI) * 0.34;
      const sideFacing = Math.atan2(
        mountEndPos.x - mountSidePos.x,
        mountEndPos.z - mountSidePos.z
      );
      playerFacing = lerpAngle(playerFacing, activeHorse.facing, u * 0.75);
      if (u < 0.25) {
        playerFacing = lerpAngle(playerFacing, sideFacing, Math.min(1, dt * 8));
      }
      mountPhase = 0.16 + easeOut * 0.68;
      swingLeg = Math.sin(u * Math.PI);
    } else {
      // Phase 3: settle softly into the leather saddle seat & face forward
      const u = (t - 0.72) / 0.28;
      const easeInOut = u * u * (3 - 2 * u);
      playerPos.lerpVectors(mountSidePos, mountEndPos, 0.86 + easeInOut * 0.14);
      playerPos.y = mountEndPos.y + (1 - easeInOut) * 0.16;
      playerFacing = lerpAngle(playerFacing, activeHorse.facing, Math.min(1, dt * 14));
      mountPhase = 0.84 + easeInOut * 0.16;
      swingLeg = (1 - easeInOut) * 0.2;
    }

    const groundAtPlayer = town.getTerrainHeight(playerPos.x, playerPos.z);
    playerChar.root.position.copy(playerPos);
    playerChar.root.rotation.y = playerFacing;
    playerChar.setShadowHeightOffset(Math.max(0, playerPos.y - groundAtPlayer));
    playerChar.updateAnimation(dt, 0, true, 0, false, mountPhase, 0, swingLeg);

    if (t >= 1) {
      mountState = 'mounted';
      horseSpeed = 0;
      horseVelY = 0;
      horseGrounded = true;
      activeHorse.triggerSeatBounce();
      dustSystem.spawnBurst(activeHorse.root.position.x, groundAtPlayer, activeHorse.root.position.z, 7, 1.6, 0.5, 0.95);
      saveGameState();
    }
  } else if (mountState === 'dismounting' && activeHorse) {
    mountTimer += dt;
    const t = Math.min(1, mountTimer / DISMOUNT_DURATION);
    activeHorse.getSeatWorldPosition(mountStartPos);

    let mountPhase = 1;
    let swingLeg = 0;
    if (t < 0.52) {
      // Swing right leg back over the cantle & lift slightly off the seat
      const u = t / 0.52;
      const easeU = u * u * (3 - 2 * u);
      playerPos.lerpVectors(mountStartPos, mountEndPos, easeU * 0.55);
      playerPos.y = THREE.MathUtils.lerp(mountStartPos.y, mountEndPos.y, easeU * 0.35) + Math.sin(u * Math.PI) * 0.28;
      mountPhase = 1 - easeU * 0.45;
      swingLeg = Math.sin(u * Math.PI);
    } else {
      // Step gently down onto the left side of the horse
      const u = (t - 0.52) / 0.48;
      const easeU = u * u * (3 - 2 * u);
      playerPos.lerpVectors(mountStartPos, mountEndPos, 0.55 + easeU * 0.45);
      playerPos.y = THREE.MathUtils.lerp(mountStartPos.y, mountEndPos.y, 0.35 + easeU * 0.65);
      mountPhase = 0.55 * (1 - easeU);
      swingLeg = 0;
    }

    playerFacing = lerpAngle(playerFacing, activeHorse.facing, Math.min(1, dt * 10));

    playerChar.root.position.copy(playerPos);
    playerChar.root.rotation.y = playerFacing;
    playerChar.setShadowHeightOffset(Math.max(0, playerPos.y - mountEndPos.y));
    playerChar.updateAnimation(dt, 0, true, 0, false, mountPhase, 0, swingLeg);

    if (t >= 1) {
      mountState = 'foot';
      playerPos.copy(mountEndPos);
      isGrounded = true;
      playerVelY = 0;
      activeHorse.triggerSeatBounce();
      dustSystem.spawnBurst(mountEndPos.x, mountEndPos.y, mountEndPos.z, 6, 1.4, 0.45, 0.85);
      activeHorse = null;
      saveGameState();
    }
  } else if (mountState === 'mounted' && activeHorse) {
    const h = activeHorse;
    const maxHorseSpeed = sprinting ? h.preset.topSpeed : 6.4;

    if (hasInput) {
      const len = Math.hypot(moveX, moveZ);
      moveX /= len;
      moveZ /= len;

      const sinY = Math.sin(camYaw);
      const cosY = Math.cos(camYaw);
      const worldDirX = moveX * cosY + moveZ * sinY;
      const worldDirZ = -moveX * sinY + moveZ * cosY;

      const targetFacing = Math.atan2(worldDirX, worldDirZ);
      h.facing = lerpAngle(h.facing, targetFacing, Math.min(1, dt * (sprinting ? 4.8 : 6.2)));
      horseSpeed = THREE.MathUtils.lerp(horseSpeed, maxHorseSpeed, Math.min(1, dt * 5.2));
    } else {
      horseSpeed = THREE.MathUtils.lerp(horseSpeed, 0, Math.min(1, dt * 6.0));
      if (horseSpeed < 0.08) horseSpeed = 0;
    }

    // Move horse along its facing direction for natural turning radius
    if (horseSpeed > 0.02) {
      h.root.position.x += Math.sin(h.facing) * horseSpeed * dt;
      h.root.position.z += Math.cos(h.facing) * horseSpeed * dt;
      resolveCollisions(h.root.position, 0.85);

      const cb = town.corralBounds;
      if (
        h.root.position.x < cb.minX - 0.5 ||
        h.root.position.x > cb.maxX + 0.5 ||
        h.root.position.z < cb.minZ - 0.5 ||
        h.root.position.z > cb.maxZ + 0.5
      ) {
        h.hasLeftCorral = true;
      }

      if (horseGrounded && horseSpeed > 1.8) {
        dustTimer += dt;
        const speedNorm = THREE.MathUtils.clamp(horseSpeed / h.preset.topSpeed, 0.25, 1.0);
        const interval = THREE.MathUtils.lerp(0.18, 0.065, speedNorm);
        if (dustTimer >= interval) {
          dustTimer = 0;
          dustSystem.spawnHorseStep(
            h.root.position.x,
            h.root.position.y,
            h.root.position.z,
            Math.sin(h.facing),
            Math.cos(h.facing),
            speedNorm
          );
        }
      }
    }

    // Horse ground height & jumping physics
    const hGroundY = town.getTerrainHeight(h.root.position.x, h.root.position.z);
    if (isPlaying && keys['Space'] && horseGrounded) {
      horseVelY = h.preset.jumpPower;
      horseGrounded = false;
      dustSystem.spawnBurst(h.root.position.x, h.root.position.y, h.root.position.z, 10, 2.2, 0.8, 1.2);
    }

    if (!horseGrounded) {
      horseVelY -= 19.5 * dt;
      h.root.position.y += horseVelY * dt;
      if (h.root.position.y <= hGroundY) {
        h.root.position.y = hGroundY;
        horseVelY = 0;
        horseGrounded = true;
        dustSystem.spawnBurst(h.root.position.x, h.root.position.y, h.root.position.z, 12, 2.6, 0.9, 1.35);
      }
    } else {
      h.root.position.y = THREE.MathUtils.lerp(h.root.position.y, hGroundY, Math.min(1, dt * 14));
    }

    const hSpeedRatio = THREE.MathUtils.clamp(horseSpeed / h.preset.topSpeed, 0, 1);
    const fSin = Math.sin(h.facing);
    const fCos = Math.cos(h.facing);
    const hFrontY = town.getTerrainHeight(h.root.position.x + fSin * 1.1, h.root.position.z + fCos * 1.1);
    const hBackY = town.getTerrainHeight(h.root.position.x - fSin * 1.1, h.root.position.z - fCos * 1.1);
    const terrainSlope = Math.atan2(hFrontY - hBackY, 2.2);
    h.setShadowHeightOffset(Math.max(0, h.root.position.y - hGroundY));
    h.updateAnimation(dt, hSpeedRatio, horseGrounded, horseVelY, elapsed, terrainSlope);

    // Seat rider directly on the saddle anchor
    h.getSeatWorldPosition(playerPos);
    playerFacing = h.facing;
    playerChar.root.position.copy(playerPos);
    playerChar.root.rotation.y = playerFacing;
    playerChar.setShadowHeightOffset(Math.max(0, h.root.position.y - hGroundY) + 2.5);
    playerChar.updateAnimation(dt, hSpeedRatio, horseGrounded, horseVelY, true, 1);

    speedRatio = hSpeedRatio;
    speedMode = horseSpeed > 8.5 ? 'Cval' : horseSpeed > 0.5 ? 'Krok' : 'V sedle';
  } else {
    // On foot
    const maxSpeed = sprinting ? 9.4 : 4.8;
    if (hasInput) {
      const len = Math.hypot(moveX, moveZ);
      moveX /= len;
      moveZ /= len;

      // Rotate input by camera yaw
      const sinY = Math.sin(camYaw);
      const cosY = Math.cos(camYaw);
      const worldDirX = moveX * cosY + moveZ * sinY;
      const worldDirZ = -moveX * sinY + moveZ * cosY;

      playerPos.x += worldDirX * maxSpeed * dt;
      playerPos.z += worldDirZ * maxSpeed * dt;

      // Smoothly turn Old Shatterhand toward movement direction
      const targetFacing = Math.atan2(worldDirX, worldDirZ);
      playerFacing = lerpAngle(playerFacing, targetFacing, Math.min(1, dt * 11));

      speedRatio = sprinting ? 1.0 : 0.55;
      speedMode = sprinting ? 'Beh' : 'Chôdza';

      // Spawn realistic alternating boot dust plumes when moving on ground
      if (isGrounded) {
        dustTimer += dt;
        const interval = sprinting ? 0.085 : 0.22;
        if (dustTimer >= interval) {
          dustTimer = 0;
          footSide = -footSide;
          dustSystem.spawnFootstep(
            playerPos.x,
            playerPos.y,
            playerPos.z,
            worldDirX,
            worldDirZ,
            sprinting ? 0.95 : 0.48,
            footSide
          );
        }
      }
    }

    // Collisions with buildings & desert boulders
    resolveCollisions(playerPos, 0.48);

    // Gentle separation from horses when on foot
    for (let i = 0; i < horses.length; i++) {
      const hp = horses[i].root.position;
      const dx = playerPos.x - hp.x;
      const dz = playerPos.z - hp.z;
      const dist = Math.hypot(dx, dz);
      const minDist = 1.08;
      if (dist > 0.001 && dist < minDist) {
        const push = minDist - dist;
        playerPos.x += (dx / dist) * push;
        playerPos.z += (dz / dist) * push;
      }
    }

    // Ground height & jumping physics
    const groundY = town.getTerrainHeight(playerPos.x, playerPos.z);
    if (isPlaying && keys['Space'] && isGrounded) {
      playerVelY = 7.4;
      isGrounded = false;
      dustSystem.spawnBurst(playerPos.x, playerPos.y, playerPos.z, 7, 1.5, 0.55, 0.85);
    }

    if (!isGrounded) {
      playerVelY -= 19.5 * dt;
      playerPos.y += playerVelY * dt;
      if (playerPos.y <= groundY) {
        playerPos.y = groundY;
        playerVelY = 0;
        isGrounded = true;
        dustSystem.spawnBurst(playerPos.x, playerPos.y, playerPos.z, 10, 2.0, 0.72, 1.05);
      }
    } else {
      playerPos.y = THREE.MathUtils.lerp(playerPos.y, groundY, Math.min(1, dt * 14));
    }

    // Update character transform & procedural animation
    playerChar.root.position.copy(playerPos);
    playerChar.root.rotation.y = playerFacing;
    playerChar.setShadowHeightOffset(Math.max(0, playerPos.y - groundY));
    playerChar.updateAnimation(dt, speedRatio, isGrounded, playerVelY, false, 0);
  }

  // Update all unmounted horses peacefully in the corral (or idle where parked)
  for (let i = 0; i < horses.length; i++) {
    const h = horses[i];
    if (h === activeHorse && mountState !== 'foot') {
      if (
        mountState === 'kicking' ||
        mountState === 'waiting_wake' ||
        mountState === 'mounting' ||
        mountState === 'dismounting'
      ) {
        h.updateAnimation(dt, 0, true, 0, elapsed);
      }
      continue;
    }
    h.updateIdleAI(dt, elapsed, town.corralBounds, horses, town.getTerrainHeight);
  }

  // Update diegetic mount/dismount prompt
  if (mountPromptEl) {
    if (mountState === 'mounted' && activeHorse) {
      mountPromptEl.innerHTML = `<kbd>E</kbd> Zosadnúť · ${activeHorse.name}`;
      mountPromptEl.classList.remove('hidden');
    } else if (mountState === 'foot') {
      nearestHorse = findNearestMountableHorse(3.2);
      if (nearestHorse) {
        if (nearestHorse.isSleeping) {
          mountPromptEl.innerHTML = `<kbd>E</kbd> Zobudiť a nasadnúť · ${nearestHorse.name}`;
        } else {
          mountPromptEl.innerHTML = `<kbd>E</kbd> Nasadnúť · ${nearestHorse.name}`;
        }
        mountPromptEl.classList.remove('hidden');
      } else {
        mountPromptEl.classList.add('hidden');
      }
    } else {
      mountPromptEl.classList.add('hidden');
    }
  }

  // Update day/night cycle & sky atmosphere
  const nightFactor = updateDayNightCycle(dt, elapsed);

  // Update living world (emissive glow, lantern flicker, swinging saloon doors, rolling tumbleweeds)
  town.update(dt, elapsed, playerPos, nightFactor);

  // Update volumetric dust plumes & ballistic sand grit
  dustSystem.update(dt, elapsed, {
    sunDir: _sunDir.y >= -0.05 ? _sunDir : _moonDir,
    sunColor: sunLight.color,
    hemiSky: hemiLight.color,
    hemiGround: hemiLight.groundColor,
    fogColor: scene.fog.color,
    fogDensity: scene.fog.density,
    nightFactor,
  });

  // Third-person camera positioning
  let desiredCamPos;
  let desiredLookAt;
  if (!isPlaying) {
    // Cinematic slow pan showing Old Shatterhand standing in front of the Western town
    const angle = Math.sin(elapsed * 0.22) * 0.32;
    desiredCamPos = new THREE.Vector3(
      playerPos.x + Math.sin(angle) * 6.4,
      playerPos.y + 3.0,
      playerPos.z + Math.cos(angle) * 6.4
    );
    desiredLookAt = new THREE.Vector3(playerPos.x, playerPos.y + 1.85, playerPos.z - 6.0);
  } else {
    const horizontalDist = Math.cos(camPitch) * camDist;
    const verticalOffset = Math.sin(camPitch) * camDist;
    const camHeightOffset = mountState === 'mounted' || mountState === 'mounting' ? 1.15 : 1.7;
    desiredCamPos = new THREE.Vector3(
      playerPos.x + Math.sin(camYaw) * horizontalDist,
      playerPos.y + camHeightOffset + verticalOffset,
      playerPos.z + Math.cos(camYaw) * horizontalDist
    );
    // Keep camera above desert sand while letting player look up at rooftops/sky
    const camGround = town.getTerrainHeight(desiredCamPos.x, desiredCamPos.z);
    if (desiredCamPos.y < camGround + 0.45) {
      desiredCamPos.y = camGround + 0.45;
    }
    const lookUpBoost = Math.max(0, -camPitch) * 6.5;
    const lookForward = Math.max(0, -camPitch) * 3.5;
    const lookYOffset = mountState === 'mounted' || mountState === 'mounting' ? 0.95 : 1.55;
    desiredLookAt = new THREE.Vector3(
      playerPos.x - Math.sin(camYaw) * lookForward,
      playerPos.y + lookYOffset + lookUpBoost,
      playerPos.z - Math.cos(camYaw) * lookForward
    );
  }

  smoothCamPos.lerp(desiredCamPos, Math.min(1, dt * 18));
  smoothLookAt.lerp(desiredLookAt, Math.min(1, dt * 20));
  camera.position.copy(smoothCamPos);
  camera.lookAt(smoothLookAt);

  // Keep sky dome centered on camera so the sky covers the entire world infinitely
  hdriSky.skyMesh.position.copy(camera.position);

  if (isPlaying) {
    updateHUD(isGrounded ? speedMode : 'Skok');
  }

  // Update corner minimap & full-screen interactive world map
  worldMap.update(elapsed, playerPos, playerFacing, horses, activeHorse);

  // Periodically auto-save progress & position
  saveTimer += dt;
  if (saveTimer >= SAVE_INTERVAL_SEC) {
    saveTimer = 0;
    saveGameState();
  }

  composer.render();
}

animate();
