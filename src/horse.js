import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createLeatherPBR, createMetalPBR, createCanvasFabricPBR } from './textures.js?v=34';

// Deterministic PRNG
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Generate a high-detail 512x512 PBR horse coat texture set (albedo + bump + roughness).
// Uses bumpMap instead of tangent-space normalMap so morph-target Horse.glb never turns black.
function createHorseCoatPBR(baseHex, accentHex, highlightHex, seed = 1) {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  const heightCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  colorCanvas.width = heightCanvas.width = roughCanvas.width = size;
  colorCanvas.height = heightCanvas.height = roughCanvas.height = size;

  const cCtx = colorCanvas.getContext('2d');
  const hCtx = heightCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');
  const rand = mulberry32(seed);

  const base = new THREE.Color(baseHex);
  const accent = new THREE.Color(accentHex);
  const hi = new THREE.Color(highlightHex);

  // Rich vertical gradient: sunlit warm back -> deep chestnut flank -> darker lower legs/belly
  const grad = cCtx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0.0, '#' + hi.clone().lerp(base, 0.35).getHexString());
  grad.addColorStop(0.32, '#' + base.getHexString());
  grad.addColorStop(0.7, '#' + base.clone().lerp(accent, 0.45).getHexString());
  grad.addColorStop(1.0, '#' + accent.getHexString());
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, size, size);

  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);
  // Satin healthy coat roughness (~0.50–0.72)
  rCtx.fillStyle = '#9c9c9c';
  rCtx.fillRect(0, 0, size, size);

  // Broad muscular shading bands (shoulder, barrel, hindquarters)
  for (let i = 0; i < 6; i++) {
    const cx = (i + 0.5) * (size / 6);
    const cy = size * (0.28 + (rand() - 0.5) * 0.16);
    const rad = size * (0.14 + rand() * 0.08);
    const mg = cCtx.createRadialGradient(cx, cy, rad * 0.1, cx, cy, rad);
    mg.addColorStop(0, 'rgba(255,225,190,0.16)');
    mg.addColorStop(1, 'rgba(0,0,0,0)');
    cCtx.fillStyle = mg;
    cCtx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
  }

  // High-contrast organic horse coat dapples
  for (let i = 0; i < 160; i++) {
    const x = rand() * size;
    const y = rand() * size * 0.9;
    const r = 8 + rand() * 24;
    const bright = rand() > 0.44;
    const cg = cCtx.createRadialGradient(x, y, 0, x, y, r);
    cg.addColorStop(0, bright ? 'rgba(255,240,215,0.22)' : 'rgba(18,9,4,0.24)');
    cg.addColorStop(1, 'rgba(0,0,0,0)');
    cCtx.fillStyle = cg;
    cCtx.fillRect(x - r, y - r, r * 2, r * 2);

    const rg = rCtx.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, bright ? 'rgba(92,92,92,0.55)' : 'rgba(198,198,198,0.5)');
    rg.addColorStop(1, 'rgba(156,156,156,0)');
    rCtx.fillStyle = rg;
    rCtx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Rich, visible directional fur & coat hair strands (albedo + deep bump + roughness)
  for (let i = 0; i < 20000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 7 + rand() * 18;
    const dx = (rand() - 0.5) * 4.5;
    const bright = rand() > 0.46;
    cCtx.strokeStyle = bright ? 'rgba(255,242,220,0.22)' : 'rgba(18,9,4,0.26)';
    cCtx.lineWidth = 0.9 + rand() * 1.3;
    cCtx.beginPath();
    cCtx.moveTo(x, y);
    cCtx.quadraticCurveTo(x + dx * 0.6, y + len * 0.5, x + dx, y + len);
    cCtx.stroke();

    hCtx.strokeStyle = bright ? 'rgba(242,242,242,0.68)' : 'rgba(30,30,30,0.68)';
    hCtx.lineWidth = 1.0 + rand() * 0.9;
    hCtx.beginPath();
    hCtx.moveTo(x, y);
    hCtx.lineTo(x + dx, y + len);
    hCtx.stroke();

    rCtx.strokeStyle = bright ? 'rgba(88,88,88,0.5)' : 'rgba(210,210,210,0.5)';
    rCtx.lineWidth = 1.1;
    rCtx.beginPath();
    rCtx.moveTo(x, y);
    rCtx.lineTo(x + dx, y + len);
    rCtx.stroke();
  }

  const finalize = (canvas, isColor) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 2);
    tex.anisotropy = 8;
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  return {
    map: finalize(colorCanvas, true),
    bumpMap: finalize(heightCanvas, false),
    roughnessMap: finalize(roughCanvas, false),
  };
}

// Always compute clean side-projected UVs for Horse.glb so the coat texture wraps cleanly
function applyProjectedHorseUVs(geometry) {
  const pos = geometry.attributes.position;
  if (!pos) return;
  geometry.computeBoundingBox();
  const bb = geometry.boundingBox;
  const size = new THREE.Vector3();
  bb.getSize(size);
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const z = (pos.getZ(i) - bb.min.z) / (size.z || 1);
    const y = (pos.getY(i) - bb.min.y) / (size.y || 1);
    uvs[i * 2] = z;
    uvs[i * 2 + 1] = 1.0 - y;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
}

export const HORSE_PRESETS = [
  {
    id: 'white',
    name: 'Biely',
    coatHex: '#e8e2d8',
    accentHex: '#b9b1a5',
    highlightHex: '#fcf9f4',
    maneHex: '#d5cdc0',
    saddleHex: '#59321b',
    blanketHex: '#8d2f23',
    roughness: 0.66,
    metalness: 0.02,
    envMapIntensity: 1.25,
    topSpeed: 15.2,
    jumpPower: 8.9,
    scale: 1.0,
    seed: 101,
  },
  {
    id: 'black',
    name: 'Čierny',
    coatHex: '#35302d',
    accentHex: '#1f1b19',
    highlightHex: '#7d736b',
    maneHex: '#1b1816',
    saddleHex: '#592919',
    blanketHex: '#c7953e',
    roughness: 0.5,
    metalness: 0.08,
    envMapIntensity: 1.55,
    topSpeed: 16.2,
    jumpPower: 9.2,
    scale: 1.03,
    seed: 202,
  },
  {
    id: 'brown',
    name: 'Hnedý',
    coatHex: '#8f4c28',
    accentHex: '#572b14',
    highlightHex: '#da9464',
    maneHex: '#2b1b12',
    saddleHex: '#4b2a16',
    blanketHex: '#2f6b6c',
    roughness: 0.62,
    metalness: 0.03,
    envMapIntensity: 1.3,
    topSpeed: 15.6,
    jumpPower: 9.0,
    scale: 1.01,
    seed: 303,
  },
];

// Shared Horse.glb loader so all 3 horses share one download
const HORSE_MODEL_URLS = [
  'https://threejs.org/examples/models/gltf/Horse.glb',
  'https://cdn.jsdelivr.net/gh/mrdoob/three.js@0.170.0/examples/models/gltf/Horse.glb',
];
let cachedHorsePromise = null;

function loadHorseGLB() {
  if (cachedHorsePromise) return cachedHorsePromise;
  const loader = new GLTFLoader();
  loader.setCrossOrigin('anonymous');

  cachedHorsePromise = new Promise((resolve, reject) => {
    function tryLoad(idx) {
      if (idx >= HORSE_MODEL_URLS.length) {
        reject(new Error('Failed to load Horse.glb'));
        return;
      }
      loader.load(
        HORSE_MODEL_URLS[idx],
        (gltf) => resolve(gltf),
        undefined,
        () => tryLoad(idx + 1)
      );
    }
    tryLoad(0);
  });
  return cachedHorsePromise;
}

// Sculpted curved Western leather saddle (NO blocky boxes!)
function buildWesternSaddle(saddleMat, blanketMat, metalMat) {
  const g = new THREE.Group();
  g.name = 'WesternSaddle';

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a44a,
    roughness: 0.28,
    metalness: 0.9,
  });

  // Contoured woven saddle blanket draped smoothly over the back
  const blanket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.325, 0.325, 0.7, 22, 1, true, -Math.PI * 0.45, Math.PI * 0.9),
    blanketMat
  );
  blanket.rotation.x = Math.PI / 2;
  blanket.rotation.z = Math.PI / 2;
  blanket.position.set(0, -0.18, 0.0);
  blanket.scale.set(1.06, 1.0, 1.0);
  blanket.castShadow = true;
  g.add(blanket);

  // Rounded leather skirts & tapered stirrup fenders hugging the barrel
  const skirtShape = new THREE.Shape();
  skirtShape.moveTo(-0.24, 0.06);
  skirtShape.quadraticCurveTo(0, 0.12, 0.24, 0.06);
  skirtShape.quadraticCurveTo(0.28, -0.12, 0.2, -0.22);
  skirtShape.quadraticCurveTo(0, -0.26, -0.2, -0.22);
  skirtShape.quadraticCurveTo(-0.28, -0.12, -0.24, 0.06);
  const skirtGeo = new THREE.ExtrudeGeometry(skirtShape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 3,
  });
  skirtGeo.center();

  const fenderShape = new THREE.Shape();
  fenderShape.moveTo(-0.045, 0.22);
  fenderShape.lineTo(0.045, 0.22);
  fenderShape.quadraticCurveTo(0.085, 0.0, 0.065, -0.16);
  fenderShape.quadraticCurveTo(0, -0.22, -0.065, -0.16);
  fenderShape.quadraticCurveTo(-0.085, 0.0, -0.045, 0.22);
  const fenderGeo = new THREE.ExtrudeGeometry(fenderShape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  fenderGeo.center();

  [-1, 1].forEach((side) => {
    const skirt = new THREE.Mesh(skirtGeo, saddleMat);
    skirt.position.set(side * 0.305, -0.08, -0.01);
    skirt.rotation.y = side * (Math.PI / 2);
    skirt.rotation.z = side * -0.32;
    skirt.castShadow = true;
    g.add(skirt);

    // Antique brass decorative concho rivets on skirt
    [-0.14, 0.14].forEach((cz) => {
      const concho = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.012, 12), brassMat);
      concho.rotation.z = Math.PI / 2;
      concho.position.set(side * 0.34, -0.12, cz);
      g.add(concho);
    });

    // Sculpted leather fender + strap
    const fender = new THREE.Mesh(fenderGeo, saddleMat);
    fender.position.set(side * 0.345, -0.3, 0.055);
    fender.rotation.y = side * (Math.PI / 2);
    fender.rotation.z = side * -0.1;
    fender.castShadow = true;
    g.add(fender);

    // Curved metal stirrup iron
    const stirrup = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.014, 8, 16), metalMat);
    stirrup.position.set(side * 0.36, -0.54, 0.055);
    stirrup.rotation.y = Math.PI / 2;
    stirrup.scale.set(0.82, 1.15, 1);
    stirrup.castShadow = true;
    g.add(stirrup);
  });

  // Rounded leather cinch girth wrapping under the belly
  const cinch = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.024, 8, 22), saddleMat);
  cinch.scale.set(0.95, 1.12, 1.0);
  cinch.position.set(0, -0.3, 0.1);
  g.add(cinch);

  // Sculpted curved dished leather saddle seat (organic beveled shape)
  const seatShape = new THREE.Shape();
  seatShape.moveTo(-0.14, 0.21);
  seatShape.quadraticCurveTo(0, 0.25, 0.14, 0.21);
  seatShape.quadraticCurveTo(0.21, 0.0, 0.16, -0.2);
  seatShape.quadraticCurveTo(0, -0.26, -0.16, -0.2);
  seatShape.quadraticCurveTo(-0.21, 0.0, -0.14, 0.21);
  const seatGeo = new THREE.ExtrudeGeometry(seatShape, {
    depth: 0.055,
    bevelEnabled: true,
    bevelThickness: 0.028,
    bevelSize: 0.025,
    bevelSegments: 4,
  });
  const seat = new THREE.Mesh(seatGeo, saddleMat);
  seat.rotation.x = Math.PI / 2;
  seat.position.set(0, 0.13, -0.02);
  seat.castShadow = true;
  seat.receiveShadow = true;
  g.add(seat);

  // Rounded curved leather pommel swell + wrapped horn
  const pommel = new THREE.Mesh(
    new THREE.TorusGeometry(0.145, 0.052, 12, 20, Math.PI),
    saddleMat
  );
  pommel.position.set(0, 0.13, 0.19);
  pommel.rotation.x = 0.22;
  pommel.castShadow = true;
  g.add(pommel);

  const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.042, 0.11, 14), saddleMat);
  horn.position.set(0, 0.3, 0.22);
  horn.castShadow = true;
  g.add(horn);
  const hornCollar = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.008, 8, 14), brassMat);
  hornCollar.rotation.x = Math.PI / 2;
  hornCollar.position.set(0, 0.26, 0.22);
  g.add(hornCollar);
  const hornCap = new THREE.Mesh(new THREE.SphereGeometry(0.044, 14, 12), saddleMat);
  hornCap.scale.set(1.05, 0.52, 1.05);
  hornCap.position.set(0, 0.355, 0.224);
  g.add(hornCap);

  // Coiled leather lasso rope strapped beside the horn
  const lassoMat = new THREE.MeshStandardMaterial({ color: 0xb99a69, roughness: 0.94 });
  const lasso = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.014, 8, 18), lassoMat);
  lasso.position.set(0.19, 0.15, 0.19);
  lasso.rotation.y = Math.PI * 0.35;
  lasso.rotation.x = 0.25;
  lasso.castShadow = true;
  g.add(lasso);

  // Curved rounded leather cantle bowl
  const cantle = new THREE.Mesh(
    new THREE.TorusGeometry(0.155, 0.044, 12, 20, Math.PI),
    saddleMat
  );
  cantle.position.set(0, 0.14, -0.23);
  cantle.rotation.x = -0.45;
  cantle.castShadow = true;
  g.add(cantle);

  return g;
}

// Sculpted flowing mane hair strands & multi-lock tail attached to modelPivot
function buildHorseManeAndTail(maneMat) {
  const maneGroup = new THREE.Group();
  maneGroup.name = 'HorseMane';

  // Layered curved hair locks cascading along the upper neck crest
  const lockCount = 11;
  for (let i = 0; i < lockCount; i++) {
    const t = i / (lockCount - 1);
    const zPos = 0.34 + t * 0.72;
    const yPos = 1.98 + Math.sin(t * Math.PI * 0.72) * 0.56;
    const side = i % 2 === 0 ? 1 : -1;
    const len = 0.32 + (1 - Math.abs(t - 0.45)) * 0.24;

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, yPos, zPos),
      new THREE.Vector3(side * 0.11, yPos - len * 0.35, zPos - 0.06),
      new THREE.Vector3(side * 0.16, yPos - len * 0.82, zPos - 0.12),
    ]);
    const strand = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 8, 0.046 - t * 0.012, 6, false),
      maneMat
    );
    strand.castShadow = true;
    maneGroup.add(strand);
  }

  // Soft forelock tuft sweeping across the forehead
  const foreCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 2.7, 1.05),
    new THREE.Vector3(0.03, 2.55, 1.2),
    new THREE.Vector3(0.04, 2.38, 1.28),
  ]);
  const forelock = new THREE.Mesh(new THREE.TubeGeometry(foreCurve, 7, 0.036, 6, false), maneMat);
  maneGroup.add(forelock);

  // Flowing multi-strand layered horse tail
  const tailGroup = new THREE.Group();
  tailGroup.name = 'HorseTail';
  tailGroup.position.set(0, 1.72, -1.08);
  const tailLocks = [
    { x: 0, z: -0.26, len: 1.05, r: 0.068 },
    { x: -0.05, z: -0.22, len: 0.96, r: 0.054 },
    { x: 0.05, z: -0.22, len: 0.96, r: 0.054 },
    { x: -0.08, z: -0.16, len: 0.82, r: 0.042 },
    { x: 0.08, z: -0.16, len: 0.82, r: 0.042 },
  ];
  tailLocks.forEach((tl, idx) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(tl.x * 0.8, -tl.len * 0.38, tl.z * 0.72),
      new THREE.Vector3(tl.x * 1.15, -tl.len * 0.82, tl.z * 1.05 - (idx % 2) * 0.04),
      new THREE.Vector3(tl.x * 1.2, -tl.len, tl.z * 1.18),
    ]);
    const lock = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, tl.r, 6, false), maneMat);
    lock.castShadow = true;
    tailGroup.add(lock);
  });

  return { maneGroup, tailGroup };
}

export function createHorse(preset, x, z, rotY = 0) {
  const root = new THREE.Group();
  root.name = `Horse_${preset.id}`;
  root.position.set(x, 0, z);
  root.rotation.y = rotY;
  root.scale.setScalar((preset.scale || 1.0) * 0.84);

  // Ground contact shadow
  const shadowGeo = new THREE.CircleGeometry(1.0, 24);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x241609,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(1.06, 2.22, 1);
  shadow.position.y = 0.018;
  root.add(shadow);

  // Pivot for breathing, galloping pitch & jump motion
  const modelPivot = new THREE.Group();
  root.add(modelPivot);

  // High-detail PBR fur coat material (crisp hair strands + deep bumpMap)
  const coatPBR = createHorseCoatPBR(preset.coatHex, preset.accentHex, preset.highlightHex, preset.seed);
  const coatMat = new THREE.MeshStandardMaterial({
    map: coatPBR.map,
    bumpMap: coatPBR.bumpMap,
    bumpScale: 0.095,
    roughnessMap: coatPBR.roughnessMap,
    roughness: preset.roughness ?? 0.66,
    metalness: preset.metalness ?? 0.03,
    envMapIntensity: preset.envMapIntensity ?? 1.3,
    flatShading: false,
    vertexColors: false,
  });

  // Layered mane & tail hair PBR material
  const manePBR = createHorseCoatPBR(preset.maneHex || '#241812', preset.accentHex, preset.highlightHex, preset.seed + 55);
  const maneMat = new THREE.MeshStandardMaterial({
    map: manePBR.map,
    bumpMap: manePBR.bumpMap,
    bumpScale: 0.12,
    roughness: 0.78,
    metalness: 0.04,
  });

  const saddlePBR = createLeatherPBR(preset.saddleHex, preset.seed + 17);
  const saddleMat = new THREE.MeshStandardMaterial({
    map: saddlePBR.map,
    normalMap: saddlePBR.normalMap,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughnessMap: saddlePBR.roughnessMap,
    roughness: 0.92,
    metalness: 0.08,
  });

  const blanketPBR = createCanvasFabricPBR(preset.blanketHex, preset.seed + 29, 2, 2);
  const blanketMat = new THREE.MeshStandardMaterial({
    map: blanketPBR.map,
    normalMap: blanketPBR.normalMap,
    roughnessMap: blanketPBR.roughnessMap,
    roughness: 1.0,
    metalness: 0.02,
  });

  const metalPBR = createMetalPBR('#b8b2a8', preset.seed + 41, 0.3, 0.45);
  const metalMat = new THREE.MeshStandardMaterial({
    map: metalPBR.map,
    normalMap: metalPBR.normalMap,
    roughnessMap: metalPBR.roughnessMap,
    metalness: 0.88,
    roughness: 1.0,
  });

  // Fitted sculpted leather saddle perched at natural back height
  const saddleGroup = buildWesternSaddle(saddleMat, blanketMat, metalMat);
  saddleGroup.scale.setScalar(1.42);
  saddleGroup.position.set(0, 2.16, -0.02);
  modelPivot.add(saddleGroup);

  // Flowing sculpted mane hair & multi-lock tail
  const { maneGroup, tailGroup } = buildHorseManeAndTail(maneMat);
  modelPivot.add(maneGroup, tailGroup);

  // Anchor where rider's hips sit directly on the saddle seat
  const seatAnchor = new THREE.Object3D();
  seatAnchor.position.set(0, 2.34, -0.03);
  modelPivot.add(seatAnchor);

  // Animation & sleep state (horses in corral start sitting down & sleeping)
  let mixer = null;
  let runAction = null;
  let horseMesh = null;
  let restInfluences = null;
  let currentGaitAmp = 0;
  let gaitPhase = Math.random() * Math.PI * 2;
  let loaded = false;
  let idleTime = Math.random() * 20;
  let hasLeftCorral = false;
  let facing = rotY;
  let wanderTarget = null;
  let wanderPause = 1.5 + Math.random() * 3.0;
  let currentSpeed = 0;

  let sleepState = 'sleeping'; // 'sleeping' | 'waking' | 'awake'
  let sleepBlend = 1.0; // 1 = fully seated & sleeping, 0 = standing awake
  let wakeTimer = 0;
  const WAKE_DURATION = 0.85;
  let kickJoltTimer = 0;
  let seatBounceTimer = 0;
  const SEAT_BOUNCE_DURATION = 0.34;
  const restSide = Math.random() < 0.5 ? 1 : -1;
  const SLEEP_LEG_TIME = 0.45; // folded-leg phase inside Horse.glb clip

  loadHorseGLB()
    .then((gltf) => {
      const cloned = gltf.scene.clone(true);

      // Clone geometry per horse, project clean UVs, and apply high-detail PBR coat
      let primaryMesh = null;
      cloned.traverse((node) => {
        if (node.isMesh) {
          node.geometry = node.geometry.clone();
          applyProjectedHorseUVs(node.geometry);
          node.geometry.computeVertexNormals();
          node.material = coatMat;
          node.castShadow = true;
          node.receiveShadow = true;
          node.frustumCulled = false;
          if (!primaryMesh) primaryMesh = node;
        }
      });

      // Measure REAL standing bounds directly from raw vertex positions (ignoring inflated morph bounds!)
      let minX = Infinity, maxX = -Infinity;
      let minY = Infinity, maxY = -Infinity;
      let minZ = Infinity, maxZ = -Infinity;
      if (primaryMesh && primaryMesh.geometry.attributes.position) {
        const pos = primaryMesh.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i);
          const y = pos.getY(i);
          const z = pos.getZ(i);
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          if (z < minZ) minZ = z;
          if (z > maxZ) maxZ = z;
        }
      }

      const rawW = maxX - minX;
      const rawH = maxY - minY;
      const rawL = maxZ - minZ;
      const rawCX = (minX + maxX) * 0.5;
      const rawCZ = (minZ + maxZ) * 0.5;

      // Also sample exact spine/back height in the middle of the torso so the saddle sits flush
      let backMaxY = minY + rawH * 0.65;
      if (primaryMesh && primaryMesh.geometry.attributes.position && isFinite(rawL) && rawL > 0.001) {
        const pos = primaryMesh.geometry.attributes.position;
        let foundBack = -Infinity;
        for (let i = 0; i < pos.count; i++) {
          const z = pos.getZ(i);
          if (Math.abs(z - rawCZ) < rawL * 0.12) {
            const y = pos.getY(i);
            if (y > foundBack) foundBack = y;
          }
        }
        if (isFinite(foundBack) && foundBack > minY) backMaxY = foundBack;
      }

      // Remove any nested scale on the mesh inside gltf.scene and normalize cleanly
      // Target: horse head/ears reach ~3.1m (back/withers ~2.0m — clearly taller than the 1.8m cowboy!)
      const targetHeight = 3.1;
      const normScale = isFinite(rawH) && rawH > 0.001 ? targetHeight / rawH : 0.015;

      // Drop slightly so hooves always plant solidly on the ground (never floating)
      if (primaryMesh) {
        primaryMesh.position.set(-rawCX, -minY, -rawCZ);
        primaryMesh.rotation.set(0, 0, 0);
        primaryMesh.scale.setScalar(1);
      }
      cloned.position.set(0, -0.18, 0);
      cloned.rotation.set(0, 0, 0);
      cloned.scale.setScalar(normScale);
      modelPivot.add(cloned);

      // Snap saddle & rider seat anchor directly to the measured spine height (matching grounded offset)
      const actualBackY = (backMaxY - minY) * normScale - 0.18;
      const actualWidth = Math.max(0.65, rawW * normScale);
      const saddleScale = THREE.MathUtils.clamp(actualWidth * 1.65, 1.15, 1.55);
      saddleGroup.scale.setScalar(saddleScale);
      saddleGroup.position.set(0, actualBackY - 0.04, 0);
      seatAnchor.position.set(0, actualBackY + 0.14 * saddleScale, -0.02);

      if (gltf.animations && gltf.animations.length > 0) {
        mixer = new THREE.AnimationMixer(cloned);
        runAction = mixer.clipAction(gltf.animations[0]);
        runAction.play();
        runAction.time = 0.0;
        runAction.timeScale = 0;
        mixer.update(0.0);
        if (primaryMesh && primaryMesh.morphTargetInfluences) {
          horseMesh = primaryMesh;
          restInfluences = Array.from(primaryMesh.morphTargetInfluences);
        }
      }

      loaded = true;
    })
    .catch((err) => {
      console.warn('Horse.glb failed to load:', err);
    });

  // Idle behavior state: stand planted, alternate breathing / grazing / pawing
  let idleMode = 'graze'; // 'stand' | 'graze' | 'paw'
  let idleModeTimer = 2.0 + Math.random() * 4.0;
  let idlePhaseOffset = Math.random() * Math.PI * 2;

  function updateAnimation(dt, speedRatio, isGrounded, velY, elapsed) {
    idleTime += dt;
    const lerp = THREE.MathUtils.lerp;
    const clamp = THREE.MathUtils.clamp;
    const blend = Math.min(1, dt * 8);

    // Advance sleep/wake transition smoothly
    if (sleepState === 'waking') {
      wakeTimer += dt;
      const t = clamp(wakeTimer / WAKE_DURATION, 0, 1);
      // Smooth ease-in-out stand-up curve
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      sleepBlend = 1.0 - ease;
      if (t >= 1) {
        sleepState = 'awake';
        sleepBlend = 0.0;
        idleMode = 'stand';
        idleModeTimer = 2.5;
      }
    } else if (sleepState === 'sleeping') {
      sleepBlend = lerp(sleepBlend, 1.0, Math.min(1, dt * 5));
    } else {
      sleepBlend = lerp(sleepBlend, 0.0, Math.min(1, dt * 8));
    }

    if (kickJoltTimer > 0) {
      kickJoltTimer = Math.max(0, kickJoltTimer - dt);
    }
    if (seatBounceTimer > 0) {
      seatBounceTimer = Math.max(0, seatBounceTimer - dt);
    }

    // Blend stride amplitude based on gait: calm short steps at walk, medium at trot, full at gallop
    const targetGaitAmp = !isGrounded
      ? 0.92
      : speedRatio < 0.05
        ? idleMode === 'paw'
          ? 0.55
          : 0.0
        : speedRatio < 0.48
          ? lerp(0.24, 0.42, (speedRatio - 0.05) / 0.43)
          : speedRatio < 0.78
            ? lerp(0.42, 0.78, (speedRatio - 0.48) / 0.3)
            : lerp(0.78, 1.0, clamp((speedRatio - 0.78) / 0.22, 0, 1));
    currentGaitAmp = lerp(currentGaitAmp, targetGaitAmp, Math.min(1, dt * 8));

    if (loaded && mixer && runAction) {
      if (sleepBlend > 0.02) {
        // Folded-leg resting pose while sleeping, smoothly blending back to planted standing pose
        runAction.timeScale = 0.0;
        runAction.time = lerp(runAction.time, SLEEP_LEG_TIME * sleepBlend, Math.min(1, dt * 7));
        mixer.update(0.0);
      } else if (!isGrounded) {
        runAction.timeScale = 0.9;
        mixer.update(dt);
      } else if (speedRatio < 0.05) {
        // When standing still, gently paw in 'paw' mode, otherwise stay firmly planted
        if (idleMode === 'paw') {
          runAction.timeScale = 0.72;
          mixer.update(dt);
          if (runAction.time > 0.24) {
            runAction.time = 0.0;
          }
        } else {
          runAction.timeScale = 0.0;
          runAction.time = lerp(runAction.time, 0.0, Math.min(1, dt * 6));
          mixer.update(0.0);
        }
      } else if (speedRatio < 0.48) {
        // Calm slow walk: relaxed cadence, not slow-mo gallop
        const walkRate = lerp(0.58, 0.92, (speedRatio - 0.05) / 0.43);
        runAction.timeScale = lerp(runAction.timeScale, walkRate, blend);
        mixer.update(dt);
      } else if (speedRatio < 0.78) {
        // Brisk trot / canter
        const trotRate = lerp(0.92, 1.42, (speedRatio - 0.48) / 0.3);
        runAction.timeScale = lerp(runAction.timeScale, trotRate, blend);
        mixer.update(dt);
      } else {
        // Full gallop
        const gallopRate = lerp(1.42, 2.02, clamp((speedRatio - 0.78) / 0.22, 0, 1));
        runAction.timeScale = lerp(runAction.timeScale, gallopRate, blend);
        mixer.update(dt);
      }

      // Scale morph-target stride deformation toward the standing pose so slow walking
      // takes short, natural steps instead of a slow-motion sprint
      if (sleepBlend <= 0.02 && horseMesh && horseMesh.morphTargetInfluences && restInfluences) {
        const inf = horseMesh.morphTargetInfluences;
        for (let i = 0; i < inf.length; i++) {
          inf[i] = lerp(restInfluences[i] ?? 0, inf[i], currentGaitAmp);
        }
      }
    }

    // Subtle breeze & gallop sway on the flowing mane hair & layered tail
    const breeze = Math.sin(idleTime * (2.0 + speedRatio * 5.0) + idlePhaseOffset);
    const activeFactor = 1.0 - sleepBlend * 0.85;
    maneGroup.rotation.z = breeze * (0.04 + speedRatio * 0.08) * activeFactor;
    tailGroup.rotation.z = Math.sin(idleTime * 1.65 + idlePhaseOffset) * (0.14 + speedRatio * 0.1) * activeFactor;
    tailGroup.rotation.x = lerp(tailGroup.rotation.x, speedRatio * 0.55 * activeFactor, blend);

    // Subtle startle jolt when gently kicked awake
    const joltAmt = kickJoltTimer > 0 ? Math.sin((kickJoltTimer / 0.28) * Math.PI) : 0;
    // Subtle suspension dip when rider settles into the saddle
    const bounceAmt =
      seatBounceTimer > 0
        ? Math.sin((1 - seatBounceTimer / SEAT_BOUNCE_DURATION) * Math.PI) *
          Math.exp(-(1 - seatBounceTimer / SEAT_BOUNCE_DURATION) * 2.2)
        : 0;

    if (sleepBlend > 0.02) {
      // Sitting / sleeping pose: belly lowered to sand, gentle resting tilt, slow deep breath
      const s = sleepBlend;
      const deepBreath = Math.sin(idleTime * 1.15 + idlePhaseOffset);
      const standPush = sleepState === 'waking' ? Math.sin((1.0 - s) * Math.PI) * 0.18 : 0;
      modelPivot.position.y = lerp(0, -0.96, s) + joltAmt * 0.07;
      modelPivot.rotation.x = lerp(0, 0.16, s) - standPush - joltAmt * 0.09;
      modelPivot.rotation.z = lerp(0, restSide * 0.22, s) + joltAmt * -restSide * 0.11;
      modelPivot.scale.y = lerp(1.0, 0.84 + deepBreath * 0.032, s);
      // Flatten & widen contact shadow while resting on ground
      shadow.scale.set(1.06 + s * 0.36, 2.22 + s * 0.14, 1);
      shadowMat.opacity = 0.32 + s * 0.14;
    } else if (!isGrounded) {
      const ascend = clamp(velY / 8.0, -1, 1);
      modelPivot.rotation.x = lerp(modelPivot.rotation.x, -ascend * 0.24, blend);
      modelPivot.rotation.z = lerp(modelPivot.rotation.z, 0, blend);
      modelPivot.position.y = lerp(modelPivot.position.y, 0.04, blend);
      modelPivot.scale.y = lerp(modelPivot.scale.y, 1.0, blend);
    } else if (speedRatio < 0.05) {
      // Firmly grounded idle: calm breathing, grazing/eating dip, or light hoof pawing
      const breath = Math.sin(idleTime * 1.9 + idlePhaseOffset);
      if (idleMode === 'graze') {
        const chew = Math.sin(idleTime * 5.2 + idlePhaseOffset) * 0.025;
        modelPivot.rotation.x = lerp(modelPivot.rotation.x, 0.14 + chew, Math.min(1, dt * 2.5));
        modelPivot.rotation.z = lerp(modelPivot.rotation.z, Math.sin(idleTime * 1.1 + idlePhaseOffset) * 0.02, blend);
        modelPivot.position.y = lerp(modelPivot.position.y, -0.06, Math.min(1, dt * 3));
      } else if (idleMode === 'paw') {
        const stomp = Math.sin(idleTime * 7.0 + idlePhaseOffset) * 0.03;
        modelPivot.rotation.x = lerp(modelPivot.rotation.x, 0.03 + stomp, blend);
        modelPivot.rotation.z = lerp(modelPivot.rotation.z, stomp * 0.6, blend);
        modelPivot.position.y = lerp(modelPivot.position.y, -0.02, blend);
      } else {
        modelPivot.rotation.x = lerp(modelPivot.rotation.x, 0, Math.min(1, dt * 2.8));
        modelPivot.rotation.z = lerp(modelPivot.rotation.z, Math.sin(idleTime * 0.7 + idlePhaseOffset) * 0.015, blend);
        modelPivot.position.y = lerp(modelPivot.position.y, -bounceAmt * 0.14, Math.min(1, dt * 16));
      }
      modelPivot.scale.y = lerp(modelPivot.scale.y, 1.0 + breath * 0.01 - bounceAmt * 0.035, blend);
    } else {
      // Distinct body rhythm per gait: gentle lateral sway at walk, rhythmic bounce at trot, rock at gallop
      const gaitFreq = speedRatio < 0.48 ? 3.8 : speedRatio < 0.78 ? 6.8 : 10.6;
      gaitPhase += dt * gaitFreq;
      modelPivot.scale.y = lerp(modelPivot.scale.y, 1.0, blend);
      if (speedRatio < 0.48) {
        // Walk: calm lateral hip sway + subtle head/neck nod
        modelPivot.rotation.x = lerp(modelPivot.rotation.x, Math.sin(gaitPhase * 2) * 0.016, blend);
        modelPivot.rotation.z = lerp(modelPivot.rotation.z, Math.sin(gaitPhase) * 0.024, blend);
        modelPivot.position.y = lerp(modelPivot.position.y, Math.abs(Math.sin(gaitPhase)) * 0.018, blend);
      } else if (speedRatio < 0.78) {
        // Trot / canter: crisp 2-beat bounce
        modelPivot.rotation.x = lerp(modelPivot.rotation.x, Math.sin(gaitPhase) * 0.032, blend);
        modelPivot.rotation.z = lerp(modelPivot.rotation.z, Math.sin(gaitPhase * 0.5) * 0.015, blend);
        modelPivot.position.y = lerp(modelPivot.position.y, Math.abs(Math.sin(gaitPhase * 0.5)) * 0.034, blend);
      } else {
        // Full gallop: sweeping forward-back rock & suspension
        modelPivot.rotation.x = lerp(modelPivot.rotation.x, Math.sin(gaitPhase) * speedRatio * 0.052, blend);
        modelPivot.rotation.z = lerp(modelPivot.rotation.z, 0, blend);
        modelPivot.position.y = lerp(modelPivot.position.y, Math.abs(Math.sin(gaitPhase * 0.5)) * speedRatio * 0.05, blend);
      }
    }
  }

  function updateIdleAI(dt, elapsed, corralBounds, otherHorses, getTerrainHeight) {
    currentSpeed = 0;
    if (sleepState === 'awake') {
      idleModeTimer -= dt;
      if (idleModeTimer <= 0) {
        const r = Math.random();
        if (r < 0.45) {
          idleMode = 'graze';
          idleModeTimer = 4.5 + Math.random() * 5.0;
        } else if (r < 0.75) {
          idleMode = 'paw';
          idleModeTimer = 1.8 + Math.random() * 2.2;
        } else {
          idleMode = 'stand';
          idleModeTimer = 3.0 + Math.random() * 4.0;
        }
      }
    }

    // Always snap firmly onto the exact terrain surface (never floating!)
    const gy = getTerrainHeight(root.position.x, root.position.z);
    root.position.y = gy;
    updateAnimation(dt, 0, true, 0, elapsed);
  }

  function wakeUp() {
    if (sleepState !== 'sleeping') return;
    sleepState = 'waking';
    wakeTimer = 0;
    kickJoltTimer = 0.28;
  }

  function triggerSeatBounce() {
    seatBounceTimer = SEAT_BOUNCE_DURATION;
  }

  const api = {
    id: preset.id,
    name: preset.name,
    preset,
    root,
    seatAnchor,
    get facing() {
      return facing;
    },
    set facing(v) {
      facing = v;
      root.rotation.y = v;
    },
    get hasLeftCorral() {
      return hasLeftCorral;
    },
    set hasLeftCorral(v) {
      hasLeftCorral = v;
    },
    get isSleeping() {
      return sleepState === 'sleeping';
    },
    get isWaking() {
      return sleepState === 'waking';
    },
    get sleepBlend() {
      return sleepBlend;
    },
    wakeUp,
    triggerSeatBounce,
    updateAnimation,
    updateIdleAI,
    setShadowHeightOffset(heightAboveGround) {
      const s = THREE.MathUtils.clamp(1 - heightAboveGround * 0.2, 0.45, 1);
      shadow.scale.set(1.06 * s, 2.22 * s, 1);
      shadow.position.y = -heightAboveGround + 0.018;
      shadowMat.opacity = 0.32 * s;
    },
    getSeatWorldPosition(out = new THREE.Vector3()) {
      root.updateMatrixWorld(true);
      return seatAnchor.getWorldPosition(out);
    },
    getMountSidePosition(side = -1, out = new THREE.Vector3()) {
      const localOffset = new THREE.Vector3(side * 1.24, 0, -0.04);
      localOffset.applyAxisAngle(new THREE.Vector3(0, 1, 0), facing);
      out.set(root.position.x + localOffset.x, root.position.y, root.position.z + localOffset.z);
      return out;
    },
  };

  return api;
}
