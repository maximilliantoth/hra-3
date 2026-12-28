import * as THREE from 'three';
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

// High-detail 512x512 PBR horse coat texture set (albedo + bump + roughness)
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

  const grad = cCtx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0.0, '#' + hi.clone().lerp(base, 0.35).getHexString());
  grad.addColorStop(0.32, '#' + base.getHexString());
  grad.addColorStop(0.7, '#' + base.clone().lerp(accent, 0.45).getHexString());
  grad.addColorStop(1.0, '#' + accent.getHexString());
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, size, size);

  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#9c9c9c';
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 140; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 8 + rand() * 22;
    const bright = rand() > 0.45;
    const cg = cCtx.createRadialGradient(x, y, 0, x, y, r);
    cg.addColorStop(0, bright ? 'rgba(255,240,215,0.2)' : 'rgba(18,9,4,0.22)');
    cg.addColorStop(1, 'rgba(0,0,0,0)');
    cCtx.fillStyle = cg;
    cCtx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  for (let i = 0; i < 16000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 6 + rand() * 16;
    const dx = (rand() - 0.5) * 4;
    const bright = rand() > 0.46;
    cCtx.strokeStyle = bright ? 'rgba(255,242,220,0.2)' : 'rgba(18,9,4,0.24)';
    cCtx.lineWidth = 0.85 + rand() * 1.1;
    cCtx.beginPath();
    cCtx.moveTo(x, y);
    cCtx.lineTo(x + dx, y + len);
    cCtx.stroke();

    hCtx.strokeStyle = bright ? 'rgba(240,240,240,0.62)' : 'rgba(32,32,32,0.62)';
    hCtx.lineWidth = 0.9 + rand() * 0.8;
    hCtx.beginPath();
    hCtx.moveTo(x, y);
    hCtx.lineTo(x + dx, y + len);
    hCtx.stroke();

    rCtx.strokeStyle = bright ? 'rgba(90,90,90,0.48)' : 'rgba(205,205,205,0.48)';
    rCtx.lineWidth = 1.0;
    rCtx.beginPath();
    rCtx.moveTo(x, y);
    rCtx.lineTo(x + dx, y + len);
    rCtx.stroke();
  }

  const finalize = (canvas, isColor) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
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

export const HORSE_PRESETS = [
  {
    id: 'white',
    name: 'Biely',
    coatHex: '#e8e2d8',
    accentHex: '#b9b1a5',
    highlightHex: '#fcf9f4',
    maneHex: '#cfc6b8',
    saddleHex: '#59321b',
    blanketHex: '#8d2f23',
    roughness: 0.64,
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
    maneHex: '#191614',
    saddleHex: '#592919',
    blanketHex: '#c7953e',
    roughness: 0.5,
    metalness: 0.08,
    envMapIntensity: 1.5,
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
    roughness: 0.6,
    metalness: 0.03,
    envMapIntensity: 1.3,
    topSpeed: 15.6,
    jumpPower: 9.0,
    scale: 1.01,
    seed: 303,
  },
];

// Sculpted curved Western leather saddle
function buildWesternSaddle(saddleMat, blanketMat, metalMat) {
  const g = new THREE.Group();
  g.name = 'WesternSaddle';

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a44a,
    roughness: 0.28,
    metalness: 0.9,
  });

  // Contoured woven saddle blanket
  const blanket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.355, 0.355, 0.72, 22, 1, true, -Math.PI * 0.45, Math.PI * 0.9),
    blanketMat
  );
  blanket.rotation.x = Math.PI / 2;
  blanket.rotation.z = Math.PI / 2;
  blanket.position.set(0, -0.19, 0.0);
  blanket.scale.set(1.04, 1.0, 1.0);
  blanket.castShadow = true;
  g.add(blanket);

  const skirtShape = new THREE.Shape();
  skirtShape.moveTo(-0.24, 0.06);
  skirtShape.quadraticCurveTo(0, 0.12, 0.24, 0.06);
  skirtShape.quadraticCurveTo(0.28, -0.12, 0.2, -0.22);
  skirtShape.quadraticCurveTo(0, -0.26, -0.2, -0.22);
  skirtShape.quadraticCurveTo(-0.28, -0.12, -0.24, 0.06);
  const skirtGeo = new THREE.ExtrudeGeometry(skirtShape, {
    depth: 0.03,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 3,
  });
  skirtGeo.center();

  const fenderShape = new THREE.Shape();
  fenderShape.moveTo(-0.045, 0.22);
  fenderShape.lineTo(0.045, 0.22);
  fenderShape.quadraticCurveTo(0.08, 0.0, 0.062, -0.16);
  fenderShape.quadraticCurveTo(0, -0.22, -0.062, -0.16);
  fenderShape.quadraticCurveTo(-0.08, 0.0, -0.045, 0.22);
  const fenderGeo = new THREE.ExtrudeGeometry(fenderShape, {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  fenderGeo.center();

  [-1, 1].forEach((side) => {
    const skirt = new THREE.Mesh(skirtGeo, saddleMat);
    skirt.position.set(side * 0.33, -0.07, -0.01);
    skirt.rotation.y = side * (Math.PI / 2);
    skirt.rotation.z = side * -0.3;
    skirt.castShadow = true;
    g.add(skirt);

    [-0.14, 0.14].forEach((cz) => {
      const concho = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.012, 12), brassMat);
      concho.rotation.z = Math.PI / 2;
      concho.position.set(side * 0.365, -0.11, cz);
      g.add(concho);
    });

    const fender = new THREE.Mesh(fenderGeo, saddleMat);
    fender.position.set(side * 0.365, -0.29, 0.05);
    fender.rotation.y = side * (Math.PI / 2);
    fender.rotation.z = side * -0.08;
    fender.castShadow = true;
    g.add(fender);

    const stirrup = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.013, 8, 16), metalMat);
    stirrup.position.set(side * 0.375, -0.52, 0.05);
    stirrup.rotation.y = Math.PI / 2;
    stirrup.scale.set(0.82, 1.15, 1);
    stirrup.castShadow = true;
    g.add(stirrup);
  });

  // Cinch girth wrapping under the belly
  const cinch = new THREE.Mesh(new THREE.TorusGeometry(0.355, 0.022, 8, 22), saddleMat);
  cinch.scale.set(0.95, 1.05, 1.0);
  cinch.position.set(0, -0.28, 0.09);
  g.add(cinch);

  // Dished leather saddle seat
  const seatShape = new THREE.Shape();
  seatShape.moveTo(-0.14, 0.21);
  seatShape.quadraticCurveTo(0, 0.25, 0.14, 0.21);
  seatShape.quadraticCurveTo(0.21, 0.0, 0.16, -0.2);
  seatShape.quadraticCurveTo(0, -0.26, -0.16, -0.2);
  seatShape.quadraticCurveTo(-0.21, 0.0, -0.14, 0.21);
  const seatGeo = new THREE.ExtrudeGeometry(seatShape, {
    depth: 0.052,
    bevelEnabled: true,
    bevelThickness: 0.026,
    bevelSize: 0.024,
    bevelSegments: 4,
  });
  const seat = new THREE.Mesh(seatGeo, saddleMat);
  seat.rotation.x = Math.PI / 2;
  seat.position.set(0, 0.14, -0.02);
  seat.castShadow = true;
  seat.receiveShadow = true;
  g.add(seat);

  // Pommel swell & wrapped horn
  const pommel = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.048, 12, 20, Math.PI), saddleMat);
  pommel.position.set(0, 0.14, 0.19);
  pommel.rotation.x = 0.22;
  pommel.castShadow = true;
  g.add(pommel);

  const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.04, 0.11, 14), saddleMat);
  horn.position.set(0, 0.3, 0.22);
  horn.castShadow = true;
  g.add(horn);
  const hornCollar = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 8, 14), brassMat);
  hornCollar.rotation.x = Math.PI / 2;
  hornCollar.position.set(0, 0.26, 0.22);
  g.add(hornCollar);
  const hornCap = new THREE.Mesh(new THREE.SphereGeometry(0.042, 14, 12), saddleMat);
  hornCap.scale.set(1.05, 0.52, 1.05);
  hornCap.position.set(0, 0.355, 0.224);
  g.add(hornCap);

  // Coiled lasso rope
  const lassoMat = new THREE.MeshStandardMaterial({ color: 0xb99a69, roughness: 0.94 });
  const lasso = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.013, 8, 18), lassoMat);
  lasso.position.set(0.19, 0.16, 0.19);
  lasso.rotation.y = Math.PI * 0.35;
  lasso.rotation.x = 0.25;
  lasso.castShadow = true;
  g.add(lasso);

  // Cantle bowl
  const cantle = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.042, 12, 20, Math.PI), saddleMat);
  cantle.position.set(0, 0.15, -0.23);
  cantle.rotation.x = -0.45;
  cantle.castShadow = true;
  g.add(cantle);

  return g;
}

// Helper to build one articulated horse leg (upperPivot -> lowerPivot -> hoof)
// Hoof bottom sits at exact local Y = -(upperLen + lowerLen + hoofH)
function buildArticulatedLeg({ x, y, z, upperLen, lowerLen, upperRTop, upperRBot, lowerRTop, lowerRBot, hoofH, coatMat, hoofMat, isBack }) {
  const upperPivot = new THREE.Group();
  upperPivot.position.set(x, y, z);

  // Muscular upper shoulder/thigh cap
  const jointTop = new THREE.Mesh(new THREE.SphereGeometry(upperRTop * 1.06, 12, 10), coatMat);
  jointTop.scale.set(isBack ? 1.08 : 0.96, 1.15, isBack ? 1.32 : 1.08);
  jointTop.castShadow = true;
  jointTop.receiveShadow = true;
  upperPivot.add(jointTop);

  // Tapered upper leg (forearm / thigh)
  const upperMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(upperRTop, upperRBot, upperLen, 12),
    coatMat
  );
  upperMesh.position.y = -upperLen * 0.5;
  upperMesh.scale.set(0.92, 1, isBack ? 1.18 : 1.05);
  upperMesh.castShadow = true;
  upperMesh.receiveShadow = true;
  upperPivot.add(upperMesh);

  // Knee / hock pivot
  const lowerPivot = new THREE.Group();
  lowerPivot.position.set(0, -upperLen, 0);
  upperPivot.add(lowerPivot);

  const kneeSphere = new THREE.Mesh(new THREE.SphereGeometry(upperRBot * 1.05, 10, 8), coatMat);
  kneeSphere.castShadow = true;
  lowerPivot.add(kneeSphere);

  // Slender lower cannon bone
  const lowerMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(lowerRTop, lowerRBot, lowerLen, 10),
    coatMat
  );
  lowerMesh.position.y = -lowerLen * 0.5;
  lowerMesh.castShadow = true;
  lowerMesh.receiveShadow = true;
  lowerPivot.add(lowerMesh);

  // Fetlock joint tuft
  const fetlock = new THREE.Mesh(new THREE.SphereGeometry(lowerRBot * 1.18, 9, 8), coatMat);
  fetlock.position.set(0, -lowerLen + 0.04, -0.008);
  lowerPivot.add(fetlock);

  // Flared dark hoof seated cleanly on ground
  const hoof = new THREE.Mesh(
    new THREE.CylinderGeometry(lowerRBot * 1.05, lowerRBot * 1.48, hoofH, 10),
    hoofMat
  );
  hoof.position.set(0, -lowerLen - hoofH * 0.5, 0.015);
  hoof.castShadow = true;
  hoof.receiveShadow = true;
  lowerPivot.add(hoof);

  return { upperPivot, lowerPivot };
}

export function createHorse(preset, x, z, rotY = 0) {
  const root = new THREE.Group();
  root.name = `Horse_${preset.id}`;
  root.position.set(x, 0, z);
  root.rotation.y = rotY;
  root.scale.setScalar((preset.scale || 1.0) * 1.0);

  // Ground contact shadow
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.92, 24),
    new THREE.MeshBasicMaterial({
      color: 0x241609,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(0.88, 1.55, 1);
  shadow.position.y = 0.018;
  root.add(shadow);

  // PBR Materials
  const coatPBR = createHorseCoatPBR(preset.coatHex, preset.accentHex, preset.highlightHex, preset.seed);
  const coatMat = new THREE.MeshStandardMaterial({
    map: coatPBR.map,
    bumpMap: coatPBR.bumpMap,
    bumpScale: 0.045,
    roughnessMap: coatPBR.roughnessMap,
    roughness: preset.roughness ?? 0.62,
    metalness: preset.metalness ?? 0.03,
    envMapIntensity: preset.envMapIntensity ?? 1.25,
  });

  const manePBR = createHorseCoatPBR(preset.maneHex || '#241812', preset.accentHex, preset.highlightHex, preset.seed + 55);
  const maneMat = new THREE.MeshStandardMaterial({
    map: manePBR.map,
    bumpMap: manePBR.bumpMap,
    bumpScale: 0.09,
    roughness: 0.78,
    metalness: 0.04,
  });

  const muzzleMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(preset.coatHex).lerp(new THREE.Color('#2a211d'), 0.42),
    roughness: 0.68,
    metalness: 0.02,
  });

  const hoofMat = new THREE.MeshStandardMaterial({
    color: 0x241d18,
    roughness: 0.55,
    metalness: 0.08,
  });

  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x16110e,
    roughness: 0.14,
    metalness: 0.1,
  });

  const saddlePBR = createLeatherPBR(preset.saddleHex, preset.seed + 17);
  const saddleMat = new THREE.MeshStandardMaterial({
    map: saddlePBR.map,
    normalMap: saddlePBR.normalMap,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughnessMap: saddlePBR.roughnessMap,
    roughness: 0.9,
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

  // --- Articulated Horse Body Hierarchy ---
  const STAND_BODY_Y = 1.24;
  const SLEEP_BODY_Y = 0.42;

  const bodyGroup = new THREE.Group();
  bodyGroup.position.set(0, STAND_BODY_Y, 0);
  root.add(bodyGroup);

  // Muscular barrel (center torso)
  const barrel = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.325, 0.72, 14, 24),
    coatMat
  );
  barrel.rotation.x = Math.PI / 2;
  barrel.scale.set(0.96, 1.0, 1.08);
  barrel.position.set(0, 0.0, 0.0);
  barrel.castShadow = true;
  barrel.receiveShadow = true;
  bodyGroup.add(barrel);

  // Broad chest / shoulders
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.34, 18, 16), coatMat);
  chest.scale.set(0.94, 1.06, 1.12);
  chest.position.set(0, 0.03, 0.52);
  chest.castShadow = true;
  chest.receiveShadow = true;
  bodyGroup.add(chest);

  // Rounded muscular hindquarters / rump
  const rump = new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 16), coatMat);
  rump.scale.set(0.96, 1.02, 1.16);
  rump.position.set(0, 0.04, -0.52);
  rump.castShadow = true;
  rump.receiveShadow = true;
  bodyGroup.add(rump);

  // Subtle withers crest where neck meets saddle
  const withers = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), coatMat);
  withers.scale.set(0.84, 1.0, 1.35);
  withers.position.set(0, 0.24, 0.38);
  withers.castShadow = true;
  bodyGroup.add(withers);

  // Western Saddle perched flush on the horse's back
  const saddleGroup = buildWesternSaddle(saddleMat, blanketMat, metalMat);
  saddleGroup.scale.setScalar(1.02);
  saddleGroup.position.set(0, 0.34, -0.02);
  bodyGroup.add(saddleGroup);

  // Rider seat anchor directly on the saddle seat
  const seatAnchor = new THREE.Object3D();
  seatAnchor.position.set(0, 0.52, -0.03);
  bodyGroup.add(seatAnchor);

  // --- Articulated Neck & Head ---
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.14, 0.62);
  bodyGroup.add(neckPivot);

  // Sculpted tapered neck arching up and forward
  const neckMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.135, 0.25, 0.82, 16),
    coatMat
  );
  neckMesh.position.set(0, 0.36, 0.16);
  neckMesh.rotation.x = 0.44;
  neckMesh.scale.set(0.82, 1.0, 1.15);
  neckMesh.castShadow = true;
  neckMesh.receiveShadow = true;
  neckPivot.add(neckMesh);

  // Flowing layered mane locks running down the neck crest
  const maneGroup = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    const t = i / 7;
    const ny = 0.14 + t * 0.6;
    const nz = -0.02 + t * 0.24;
    const side = i % 2 === 0 ? 1 : -1;
    const lockLen = 0.26 + (1 - Math.abs(t - 0.45)) * 0.14;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, ny, nz),
      new THREE.Vector3(side * 0.08, ny - lockLen * 0.35, nz - 0.06),
      new THREE.Vector3(side * 0.11, ny - lockLen * 0.85, nz - 0.1),
    ]);
    const strand = new THREE.Mesh(new THREE.TubeGeometry(curve, 6, 0.036 - t * 0.008, 6, false), maneMat);
    strand.castShadow = true;
    maneGroup.add(strand);
  }
  neckPivot.add(maneGroup);

  // Head pivot at top of neck
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.72, 0.34);
  neckPivot.add(headPivot);

  // Rounded cranium / cheek
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.165, 16, 14), coatMat);
  skull.scale.set(0.84, 0.94, 1.12);
  skull.castShadow = true;
  headPivot.add(skull);

  // Tapered bridge of nose & muzzle
  const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.132, 0.38, 14), coatMat);
  snout.position.set(0, -0.1, 0.22);
  snout.rotation.x = 1.98;
  snout.scale.set(0.86, 1.0, 1.04);
  snout.castShadow = true;
  headPivot.add(snout);

  // Soft darker muzzle tip & nostrils
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), muzzleMat);
  muzzle.position.set(0, -0.17, 0.39);
  muzzle.scale.set(0.95, 0.85, 1.08);
  headPivot.add(muzzle);

  // Dark expressive eyes
  [-1, 1].forEach((side) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), eyeMat);
    eye.position.set(side * 0.118, 0.04, 0.09);
    headPivot.add(eye);
  });

  // Alert pointed ears (pivoted for ear flicks!)
  const ears = [];
  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.15, 8), coatMat);
    ear.position.set(side * 0.082, 0.175, -0.02);
    ear.rotation.z = side * -0.18;
    ear.rotation.x = 0.2;
    ear.castShadow = true;
    headPivot.add(ear);
    ears.push(ear);
  });

  // Forelock tuft
  const foreCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.13, 0.08),
    new THREE.Vector3(0.02, 0.04, 0.17),
    new THREE.Vector3(0.01, -0.07, 0.2),
  ]);
  headPivot.add(new THREE.Mesh(new THREE.TubeGeometry(foreCurve, 6, 0.026, 6, false), maneMat));

  // Simple leather bridle straps
  const noseband = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.011, 8, 18), saddleMat);
  noseband.position.set(0, -0.13, 0.3);
  noseband.rotation.x = 0.44;
  headPivot.add(noseband);
  const headstall = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.01, 8, 18), saddleMat);
  headstall.position.set(0, 0.04, 0.02);
  headstall.rotation.y = Math.PI / 2;
  headstall.rotation.x = 0.35;
  headPivot.add(headstall);

  // --- Articulated Flowing Tail ---
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.14, -0.84);
  bodyGroup.add(tailPivot);

  const tailLocks = [
    { x: 0, z: -0.18, len: 0.92, r: 0.056 },
    { x: -0.045, z: -0.15, len: 0.84, r: 0.044 },
    { x: 0.045, z: -0.15, len: 0.84, r: 0.044 },
    { x: -0.07, z: -0.11, len: 0.72, r: 0.036 },
    { x: 0.07, z: -0.11, len: 0.72, r: 0.036 },
  ];
  tailLocks.forEach((tl, idx) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(tl.x * 0.8, -tl.len * 0.36, tl.z * 0.7),
      new THREE.Vector3(tl.x * 1.1, -tl.len * 0.78, tl.z * 1.0 - (idx % 2) * 0.03),
      new THREE.Vector3(tl.x * 1.15, -tl.len, tl.z * 1.1),
    ]);
    const lock = new THREE.Mesh(new THREE.TubeGeometry(curve, 8, tl.r, 6, false), maneMat);
    lock.castShadow = true;
    tailPivot.add(lock);
  });

  // --- 4 Articulated Legs (Exact Ground Contact at y = 0) ---
  // Front shoulders at local y = -0.14 (world y = 1.10); 0.54 + 0.48 + 0.08 = 1.10
  const fl = buildArticulatedLeg({
    x: 0.22, y: -0.14, z: 0.56,
    upperLen: 0.54, lowerLen: 0.48,
    upperRTop: 0.11, upperRBot: 0.068,
    lowerRTop: 0.06, lowerRBot: 0.044, hoofH: 0.08,
    coatMat, hoofMat, isBack: false,
  });
  const fr = buildArticulatedLeg({
    x: -0.22, y: -0.14, z: 0.56,
    upperLen: 0.54, lowerLen: 0.48,
    upperRTop: 0.11, upperRBot: 0.068,
    lowerRTop: 0.06, lowerRBot: 0.044, hoofH: 0.08,
    coatMat, hoofMat, isBack: false,
  });
  // Back hips at local y = -0.06 (world y = 1.18); 0.58 + 0.52 + 0.08 = 1.18
  const bl = buildArticulatedLeg({
    x: 0.23, y: -0.06, z: -0.56,
    upperLen: 0.58, lowerLen: 0.52,
    upperRTop: 0.135, upperRBot: 0.072,
    lowerRTop: 0.064, lowerRBot: 0.045, hoofH: 0.08,
    coatMat, hoofMat, isBack: true,
  });
  const br = buildArticulatedLeg({
    x: -0.23, y: -0.06, z: -0.56,
    upperLen: 0.58, lowerLen: 0.52,
    upperRTop: 0.135, upperRBot: 0.072,
    lowerRTop: 0.064, lowerRBot: 0.045, hoofH: 0.08,
    coatMat, hoofMat, isBack: true,
  });
  bodyGroup.add(fl.upperPivot, fr.upperPivot, bl.upperPivot, br.upperPivot);

  // --- Animation & Sleep State ---
  let idleTime = Math.random() * 20;
  let gaitPhase = Math.random() * Math.PI * 2;
  let hasLeftCorral = false;
  let facing = rotY;
  let idleMode = 'stand';
  let idleModeTimer = 2.0 + Math.random() * 4.0;
  const idlePhaseOffset = Math.random() * Math.PI * 2;

  let sleepState = 'sleeping'; // 'sleeping' | 'waking' | 'awake'
  let sleepBlend = 1.0; // 1 = fully lying down & sleeping, 0 = standing awake
  let wakeTimer = 0;
  const WAKE_DURATION = 0.92;
  let kickJoltTimer = 0;
  let seatBounceTimer = 0;
  const SEAT_BOUNCE_DURATION = 0.34;
  const restSide = Math.random() < 0.5 ? 1 : -1;

  function applyLegPose(leg, upperX, lowerX, blendRate) {
    leg.upperPivot.rotation.x = THREE.MathUtils.lerp(leg.upperPivot.rotation.x, upperX, blendRate);
    leg.lowerPivot.rotation.x = THREE.MathUtils.lerp(leg.lowerPivot.rotation.x, lowerX, blendRate);
  }

  function updateAnimation(dt, speedRatio, isGrounded, velY, elapsed) {
    idleTime += dt;
    const lerp = THREE.MathUtils.lerp;
    const clamp = THREE.MathUtils.clamp;
    const blend = Math.min(1, dt * 11);

    // Advance sleep/wake transition
    if (sleepState === 'waking') {
      wakeTimer += dt;
      const t = clamp(wakeTimer / WAKE_DURATION, 0, 1);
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

    if (kickJoltTimer > 0) kickJoltTimer = Math.max(0, kickJoltTimer - dt);
    if (seatBounceTimer > 0) seatBounceTimer = Math.max(0, seatBounceTimer - dt);

    const joltAmt = kickJoltTimer > 0 ? Math.sin((kickJoltTimer / 0.28) * Math.PI) : 0;
    const bounceAmt =
      seatBounceTimer > 0
        ? Math.sin((1 - seatBounceTimer / SEAT_BOUNCE_DURATION) * Math.PI) *
          Math.exp(-(1 - seatBounceTimer / SEAT_BOUNCE_DURATION) * 2.2)
        : 0;

    // Gentle ear twitch
    const earTwitch = Math.sin(idleTime * 2.3 + idlePhaseOffset) > 0.94 ? 0.16 : 0;
    ears[0].rotation.x = lerp(ears[0].rotation.x, 0.2 + earTwitch - speedRatio * 0.14, blend);
    ears[1].rotation.x = lerp(ears[1].rotation.x, 0.2 - speedRatio * 0.14, blend);

    // Flowing mane & tail sway
    const breeze = Math.sin(idleTime * (2.1 + speedRatio * 4.5) + idlePhaseOffset);
    const activeFactor = 1.0 - sleepBlend * 0.85;
    maneGroup.rotation.z = breeze * (0.04 + speedRatio * 0.08) * activeFactor;
    tailPivot.rotation.z = Math.sin(idleTime * 1.6 + idlePhaseOffset) * (0.14 + speedRatio * 0.12) * activeFactor;
    tailPivot.rotation.x = lerp(tailPivot.rotation.x, speedRatio * 0.72 * activeFactor - sleepBlend * 0.15, blend);

    if (sleepBlend > 0.01) {
      // --- Lying Down / Sleeping Pose ---
      // Smoothly fold front legs under chest & back legs under flank, rest neck/head low
      const s = sleepBlend;
      const breath = Math.sin(idleTime * 1.2 + idlePhaseOffset);

      bodyGroup.position.y = lerp(STAND_BODY_Y, SLEEP_BODY_Y, s) + joltAmt * 0.08;
      bodyGroup.rotation.z = lerp(0, restSide * 0.14, s) + joltAmt * -restSide * 0.09;
      // When waking up, lift chest slightly first before hindquarters push up
      const wakePitch = sleepState === 'waking' ? Math.sin((1 - s) * Math.PI) * -0.22 : 0;
      bodyGroup.rotation.x = lerp(0, 0.04, s) + wakePitch;
      barrel.scale.set(
        0.96 + breath * 0.02 * s,
        1.0,
        1.08 + breath * 0.022 * s
      );

      // Folded front legs: shoulder forward/down, knee tucked sharply back under chest
      applyLegPose(fl, -0.82 * s, 2.18 * s, blend);
      applyLegPose(fr, -0.78 * s, 2.12 * s, blend);
      // Folded back legs: hip angled forward, hock/lower tucked cleanly backward along belly
      applyLegPose(bl, -1.18 * s, 1.92 * s, blend);
      applyLegPose(br, -1.12 * s, 1.88 * s, blend);

      // Relaxed sleeping neck & head lowered toward the ground
      neckPivot.rotation.x = lerp(neckPivot.rotation.x, 0.72 * s - joltAmt * 0.35, Math.min(1, dt * 6));
      neckPivot.rotation.z = lerp(neckPivot.rotation.z, restSide * 0.16 * s, Math.min(1, dt * 5));
      headPivot.rotation.x = lerp(headPivot.rotation.x, 0.24 * s, Math.min(1, dt * 6));

      shadow.scale.set(0.88 + s * 0.28, 1.55 + s * 0.16, 1);
      shadow.material.opacity = 0.34 + s * 0.14;
      return;
    }

    // Reset barrel breathing scale when awake
    const awakeBreath = Math.sin(idleTime * 1.9 + idlePhaseOffset);
    barrel.scale.set(0.96 + awakeBreath * 0.01, 1.0, 1.08);
    shadow.scale.set(0.88, 1.55, 1);
    shadow.material.opacity = 0.34;

    if (!isGrounded) {
      // --- Jumping Pose ---
      const ascend = clamp(velY / 8.0, -1, 1);
      bodyGroup.position.y = lerp(bodyGroup.position.y, STAND_BODY_Y + 0.04, blend);
      bodyGroup.rotation.x = lerp(bodyGroup.rotation.x, -ascend * 0.22, blend);
      bodyGroup.rotation.z = lerp(bodyGroup.rotation.z, 0, blend);
      neckPivot.rotation.x = lerp(neckPivot.rotation.x, 0.22, blend);
      neckPivot.rotation.z = lerp(neckPivot.rotation.z, 0, blend);
      headPivot.rotation.x = lerp(headPivot.rotation.x, -0.06, blend);

      // Front legs tuck neatly up; back legs push back then tuck on descent
      applyLegPose(fl, -0.68, 1.25, blend);
      applyLegPose(fr, -0.62, 1.18, blend);
      applyLegPose(bl, ascend > 0 ? 0.58 : -0.32, ascend > 0 ? 0.38 : 0.72, blend);
      applyLegPose(br, ascend > 0 ? 0.52 : -0.28, ascend > 0 ? 0.34 : 0.68, blend);
      return;
    }

    if (speedRatio < 0.05) {
      // --- Standing Idle / Grazing / Pawing ---
      bodyGroup.position.y = lerp(bodyGroup.position.y, STAND_BODY_Y - bounceAmt * 0.1, Math.min(1, dt * 14));
      bodyGroup.rotation.x = lerp(bodyGroup.rotation.x, 0, blend);
      bodyGroup.rotation.z = lerp(bodyGroup.rotation.z, Math.sin(idleTime * 0.7 + idlePhaseOffset) * 0.012, blend);

      if (idleMode === 'graze') {
        const chew = Math.sin(idleTime * 5.0 + idlePhaseOffset) * 0.04;
        neckPivot.rotation.x = lerp(neckPivot.rotation.x, 0.68 + chew, Math.min(1, dt * 3));
        headPivot.rotation.x = lerp(headPivot.rotation.x, 0.25, Math.min(1, dt * 3));
      } else {
        neckPivot.rotation.x = lerp(neckPivot.rotation.x, 0.05, Math.min(1, dt * 4));
        headPivot.rotation.x = lerp(headPivot.rotation.x, 0.04, Math.min(1, dt * 4));
      }
      neckPivot.rotation.z = lerp(neckPivot.rotation.z, 0, blend);

      // All 4 hooves solidly planted on y = 0 (slight pawing on FR in 'paw' mode)
      applyLegPose(fl, 0, 0, blend);
      if (idleMode === 'paw') {
        const p = Math.sin(idleTime * 5.8 + idlePhaseOffset);
        applyLegPose(fr, Math.min(0, p * 0.38), Math.max(0, -p * 0.55), blend);
      } else {
        applyLegPose(fr, 0, 0, blend);
      }
      applyLegPose(bl, 0, 0, blend);
      applyLegPose(br, 0, 0, blend);
      return;
    }

    // --- True Articulated Horse Gaits ---
    // Helper: realistic swing/stance joint angles for one leg given its cycle phase (0..2*PI)
    function sampleLegGait(phase, swingAmp, kneeLiftAmp, isFront) {
      const s = Math.sin(phase); // -1..+1 (forward/back swing)
      const c = Math.cos(phase); // positive during swing-forward lift
      // Negative upperX swings leg FORWARD (+Z); positive upperX pushes BACK (-Z)
      const upperX = -s * swingAmp;
      // Lift knee/hock ONLY when moving forward (swing phase), straight on ground stance!
      const lift = Math.max(0, c);
      const lowerX = isFront
        ? lift * kneeLiftAmp + Math.max(0, -s) * 0.08
        : lift * (kneeLiftAmp * 0.85) + Math.max(0, s) * 0.06;
      return { upperX, lowerX };
    }

    if (speedRatio < 0.48) {
      // === 4-BEAT WALK (Calm, natural grounded steps!) ===
      const t = (speedRatio - 0.05) / 0.43;
      gaitPhase += dt * lerp(3.4, 5.2, t);
      const swing = lerp(0.24, 0.36, t);
      const lift = lerp(0.38, 0.56, t);

      // Lateral 4-beat phase offsets: BL -> FL -> BR -> FR
      const pBL = sampleLegGait(gaitPhase, swing, lift, false);
      const pFL = sampleLegGait(gaitPhase + Math.PI * 0.5, swing, lift, true);
      const pBR = sampleLegGait(gaitPhase + Math.PI, swing, lift, false);
      const pFR = sampleLegGait(gaitPhase + Math.PI * 1.5, swing, lift, true);

      applyLegPose(bl, pBL.upperX, pBL.lowerX, blend);
      applyLegPose(fl, pFL.upperX, pFL.lowerX, blend);
      applyLegPose(br, pBR.upperX, pBR.lowerX, blend);
      applyLegPose(fr, pFR.upperX, pFR.lowerX, blend);

      bodyGroup.position.y = lerp(bodyGroup.position.y, STAND_BODY_Y + Math.abs(Math.sin(gaitPhase * 2)) * 0.025, blend);
      bodyGroup.rotation.x = lerp(bodyGroup.rotation.x, Math.sin(gaitPhase * 2) * 0.014, blend);
      bodyGroup.rotation.z = lerp(bodyGroup.rotation.z, Math.sin(gaitPhase) * 0.028, blend);
      neckPivot.rotation.x = lerp(neckPivot.rotation.x, 0.14 + Math.sin(gaitPhase * 2) * 0.045, blend);
      neckPivot.rotation.z = lerp(neckPivot.rotation.z, 0, blend);
      headPivot.rotation.x = lerp(headPivot.rotation.x, 0.04 - Math.sin(gaitPhase * 2) * 0.03, blend);
    } else if (speedRatio < 0.78) {
      // === 2-BEAT TROT (Crisp diagonal pairs!) ===
      const t = (speedRatio - 0.48) / 0.3;
      gaitPhase += dt * lerp(6.8, 9.2, t);
      const swing = lerp(0.42, 0.56, t);
      const lift = lerp(0.68, 0.92, t);

      // Diagonal pairs: (FL + BR) together, (FR + BL) together
      const pairA_F = sampleLegGait(gaitPhase, swing, lift, true);
      const pairA_B = sampleLegGait(gaitPhase, swing, lift, false);
      const pairB_F = sampleLegGait(gaitPhase + Math.PI, swing, lift, true);
      const pairB_B = sampleLegGait(gaitPhase + Math.PI, swing, lift, false);

      applyLegPose(fl, pairA_F.upperX, pairA_F.lowerX, blend);
      applyLegPose(br, pairA_B.upperX, pairA_B.lowerX, blend);
      applyLegPose(fr, pairB_F.upperX, pairB_F.lowerX, blend);
      applyLegPose(bl, pairB_B.upperX, pairB_B.lowerX, blend);

      bodyGroup.position.y = lerp(bodyGroup.position.y, STAND_BODY_Y + Math.abs(Math.sin(gaitPhase)) * 0.06, blend);
      bodyGroup.rotation.x = lerp(bodyGroup.rotation.x, Math.sin(gaitPhase * 2) * 0.025, blend);
      bodyGroup.rotation.z = lerp(bodyGroup.rotation.z, Math.sin(gaitPhase) * 0.018, blend);
      neckPivot.rotation.x = lerp(neckPivot.rotation.x, 0.1 + Math.sin(gaitPhase * 2) * 0.03, blend);
      neckPivot.rotation.z = lerp(neckPivot.rotation.z, 0, blend);
      headPivot.rotation.x = lerp(headPivot.rotation.x, -0.02, blend);
    } else {
      // === FULL GALLOP / SPRINT (Powerful bounding stride!) ===
      const t = clamp((speedRatio - 0.78) / 0.22, 0, 1);
      gaitPhase += dt * lerp(10.5, 13.8, t);
      const swing = lerp(0.66, 0.88, t);
      const lift = lerp(0.95, 1.28, t);

      // Asymmetric gallop lead: hind pair pushes together, front pair reaches out
      const pBL = sampleLegGait(gaitPhase, swing, lift, false);
      const pBR = sampleLegGait(gaitPhase + 0.35, swing, lift, false);
      const pFL = sampleLegGait(gaitPhase + Math.PI * 0.9, swing, lift, true);
      const pFR = sampleLegGait(gaitPhase + Math.PI * 1.15, swing, lift, true);

      applyLegPose(bl, pBL.upperX, pBL.lowerX, blend);
      applyLegPose(br, pBR.upperX, pBR.lowerX, blend);
      applyLegPose(fl, pFL.upperX, pFL.lowerX, blend);
      applyLegPose(fr, pFR.upperX, pFR.lowerX, blend);

      bodyGroup.position.y = lerp(bodyGroup.position.y, STAND_BODY_Y + Math.abs(Math.sin(gaitPhase)) * 0.11, blend);
      bodyGroup.rotation.x = lerp(bodyGroup.rotation.x, Math.sin(gaitPhase) * 0.095, blend);
      bodyGroup.rotation.z = lerp(bodyGroup.rotation.z, 0, blend);
      // Neck stretches forward energetically during sprint
      neckPivot.rotation.x = lerp(neckPivot.rotation.x, 0.34 + Math.sin(gaitPhase) * 0.06, blend);
      neckPivot.rotation.z = lerp(neckPivot.rotation.z, 0, blend);
      headPivot.rotation.x = lerp(headPivot.rotation.x, -0.18, blend);
    }
  }

  function updateIdleAI(dt, elapsed, corralBounds, otherHorses, getTerrainHeight) {
    if (sleepState === 'awake') {
      idleModeTimer -= dt;
      if (idleModeTimer <= 0) {
        const r = Math.random();
        if (r < 0.42) {
          idleMode = 'graze';
          idleModeTimer = 4.5 + Math.random() * 5.0;
        } else if (r < 0.68) {
          idleMode = 'paw';
          idleModeTimer = 1.8 + Math.random() * 2.2;
        } else {
          idleMode = 'stand';
          idleModeTimer = 3.0 + Math.random() * 4.0;
        }
      }
    }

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

  return {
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
      shadow.scale.set(0.88 * s, 1.55 * s, 1);
      shadow.position.y = -heightAboveGround + 0.018;
      shadow.material.opacity = 0.34 * s;
    },
    getSeatWorldPosition(out = new THREE.Vector3()) {
      root.updateMatrixWorld(true);
      return seatAnchor.getWorldPosition(out);
    },
    getMountSidePosition(side = -1, out = new THREE.Vector3()) {
      const localOffset = new THREE.Vector3(side * 1.18, 0, -0.04);
      localOffset.applyAxisAngle(new THREE.Vector3(0, 1, 0), facing);
      out.set(root.position.x + localOffset.x, root.position.y, root.position.z + localOffset.z);
      return out;
    },
  };
}
