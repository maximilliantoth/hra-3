import * as THREE from 'three';
import { createLeatherPBR, createMetalPBR, createCanvasFabricPBR } from './textures.js?v=24';

function makeCoatTexture(baseHex, bellyHex, seed = 1) {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');

  const base = new THREE.Color(baseHex);
  const belly = new THREE.Color(bellyHex);

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#' + base.getHexString());
  grad.addColorStop(0.65, '#' + base.clone().lerp(belly, 0.25).getHexString());
  grad.addColorStop(1, '#' + belly.getHexString());
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Fine glossy coat hair strokes
  let s = seed * 1664525 + 1013904223;
  const rand = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };

  for (let i = 0; i < 2600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 4 + rand() * 9;
    const bright = rand() > 0.45;
    ctx.strokeStyle = bright ? 'rgba(255,245,225,0.06)' : 'rgba(18,10,5,0.09)';
    ctx.lineWidth = 0.8 + rand() * 0.7;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 1.5, y + len);
    ctx.stroke();
  }

  // Subtle dappled muscle sheen spots
  for (let i = 0; i < 28; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 10 + rand() * 24;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rand() > 0.5 ? 'rgba(255,240,215,0.06)' : 'rgba(15,8,4,0.07)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

export const HORSE_PRESETS = [
  {
    id: 'bay',
    name: 'Hnedák',
    coatHex: '#6b381e',
    bellyHex: '#4f2713',
    pointsHex: '#221712',
    maneHex: '#1b1410',
    saddleHex: '#4c2b16',
    blanketHex: '#8d2f23',
    hasBlaze: false,
    hasSocks: false,
    topSpeed: 14.5,
    jumpPower: 8.6,
    scale: 1.0,
    seed: 101,
  },
  {
    id: 'palomino',
    name: 'Plavák',
    coatHex: '#c89b56',
    bellyHex: '#b38543',
    pointsHex: '#8f6732',
    maneHex: '#eadbb8',
    saddleHex: '#6a3f1f',
    blanketHex: '#2f6b6c',
    hasBlaze: true,
    hasSocks: false,
    topSpeed: 15.2,
    jumpPower: 8.9,
    scale: 0.98,
    seed: 202,
  },
  {
    id: 'black',
    name: 'Vraník',
    coatHex: '#201c1a',
    bellyHex: '#161311',
    pointsHex: '#141110',
    maneHex: '#110f0e',
    saddleHex: '#592919',
    blanketHex: '#c7953e',
    hasBlaze: true,
    hasSocks: true,
    topSpeed: 16.0,
    jumpPower: 9.2,
    scale: 1.04,
    seed: 303,
  },
];

function makeLeg(upperMat, lowerMat, hoofMat, sockMat, hasSocks, isBack) {
  const upperPivot = new THREE.Group();

  const upperLen = isBack ? 0.54 : 0.5;
  const upperTopR = isBack ? 0.145 : 0.12;
  const upperBotR = isBack ? 0.08 : 0.072;
  const upperMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(upperTopR, upperBotR, upperLen, 10),
    upperMat
  );
  upperMesh.position.y = -upperLen * 0.5;
  upperMesh.castShadow = true;
  upperMesh.receiveShadow = true;
  upperPivot.add(upperMesh);

  // Subtle muscle joint sphere
  const knee = new THREE.Mesh(
    new THREE.SphereGeometry(upperBotR * 1.04, 8, 8),
    isBack ? upperMat : lowerMat
  );
  knee.position.y = -upperLen;
  upperPivot.add(knee);

  const lowerPivot = new THREE.Group();
  lowerPivot.position.y = -upperLen;
  upperPivot.add(lowerPivot);

  const lowerLen = isBack ? 0.48 : 0.44;
  const cannonMat = hasSocks ? sockMat : lowerMat;
  const lowerMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(upperBotR * 0.88, 0.055, lowerLen, 9),
    cannonMat
  );
  lowerMesh.position.y = -lowerLen * 0.5;
  lowerMesh.castShadow = true;
  lowerMesh.receiveShadow = true;
  lowerPivot.add(lowerMesh);

  // Fetlock joint
  const fetlock = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), cannonMat);
  fetlock.position.y = -lowerLen + 0.02;
  lowerPivot.add(fetlock);

  // Sculpted hoof
  const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.076, 0.1, 10), hoofMat);
  hoof.position.set(0, -lowerLen - 0.04, 0.015);
  hoof.castShadow = true;
  lowerPivot.add(hoof);

  return { upperPivot, lowerPivot };
}

export function createHorse(preset, x, z, rotY = 0) {
  const root = new THREE.Group();
  root.name = `Horse_${preset.id}`;
  root.position.set(x, 0, z);
  root.rotation.y = rotY;
  root.scale.setScalar(preset.scale || 1.0);

  // Materials
  const coatTex = makeCoatTexture(preset.coatHex, preset.bellyHex, preset.seed);
  const coatMat = new THREE.MeshStandardMaterial({
    map: coatTex,
    roughness: 0.62,
    metalness: 0.04,
  });
  const pointsMat = new THREE.MeshStandardMaterial({
    color: preset.pointsHex,
    roughness: 0.68,
    metalness: 0.04,
  });
  const maneMat = new THREE.MeshStandardMaterial({
    color: preset.maneHex,
    roughness: 0.88,
    metalness: 0.02,
  });
  const hoofMat = new THREE.MeshStandardMaterial({
    color: 0x241d18,
    roughness: 0.42,
    metalness: 0.1,
  });
  const sockMat = new THREE.MeshStandardMaterial({
    color: 0xdfd5c5,
    roughness: 0.78,
  });
  const blazeMat = new THREE.MeshStandardMaterial({
    color: 0xebe3d5,
    roughness: 0.72,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x100c09,
    roughness: 0.12,
    metalness: 0.25,
  });

  const saddlePBR = createLeatherPBR(preset.saddleHex, preset.seed + 17);
  const saddleMat = new THREE.MeshStandardMaterial({
    map: saddlePBR.map,
    normalMap: saddlePBR.normalMap,
    roughnessMap: saddlePBR.roughnessMap,
    roughness: 1.0,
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

  // Ground contact shadow
  const shadowGeo = new THREE.CircleGeometry(0.95, 24);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x241609,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(0.72, 1.35, 1);
  shadow.position.y = 0.018;
  root.add(shadow);

  // Body pivot (moves & pitches with breathing, trot, gallop, jump)
  const bodyPivot = new THREE.Group();
  bodyPivot.position.set(0, 1.24, 0);
  root.add(bodyPivot);

  // Sculpted torso: barrel + rounded chest + rounded hindquarters
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.31, 1.06, 16), coatMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.scale.set(0.96, 1.0, 1.06);
  barrel.castShadow = true;
  barrel.receiveShadow = true;
  bodyPivot.add(barrel);

  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.33, 16, 14), coatMat);
  chest.position.set(0, 0.03, 0.52);
  chest.scale.set(0.95, 1.08, 1.02);
  chest.castShadow = true;
  chest.receiveShadow = true;
  bodyPivot.add(chest);

  const croup = new THREE.Mesh(new THREE.SphereGeometry(0.35, 16, 14), coatMat);
  croup.position.set(0, 0.05, -0.5);
  croup.scale.set(0.96, 1.04, 1.06);
  croup.castShadow = true;
  croup.receiveShadow = true;
  bodyPivot.add(croup);

  // --- Western Saddle, Blanket & Stirrups ---
  const saddleGroup = new THREE.Group();
  saddleGroup.position.set(0, 0.14, 0.05);
  bodyPivot.add(saddleGroup);

  // Saddle blanket draped over back
  const blanket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.355, 0.355, 0.72, 16, 1, true, -Math.PI * 0.42, Math.PI * 0.84),
    blanketMat
  );
  blanket.rotation.x = Math.PI / 2;
  blanket.rotation.z = Math.PI / 2;
  blanket.position.set(0, -0.08, -0.02);
  blanket.scale.set(1.06, 1.0, 1.02);
  blanket.castShadow = true;
  saddleGroup.add(blanket);

  // Leather saddle skirts
  [-1, 1].forEach((side) => {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.32, 0.48), saddleMat);
    skirt.position.set(side * 0.34, 0.02, -0.01);
    skirt.rotation.z = side * 0.24;
    skirt.castShadow = true;
    saddleGroup.add(skirt);

    // Stirrup leather strap + metal stirrup iron
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.48, 0.06), saddleMat);
    strap.position.set(side * 0.37, -0.22, 0.08);
    strap.rotation.z = side * 0.08;
    saddleGroup.add(strap);

    const stirrup = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.016, 6, 10), metalMat);
    stirrup.position.set(side * 0.39, -0.47, 0.08);
    stirrup.rotation.y = Math.PI / 2;
    stirrup.scale.set(0.8, 1.1, 1);
    saddleGroup.add(stirrup);
  });

  // Cinch belt under belly
  const cinch = new THREE.Mesh(new THREE.TorusGeometry(0.335, 0.026, 6, 20), saddleMat);
  cinch.scale.set(0.96, 1.05, 1.0);
  cinch.position.set(0, -0.14, 0.14);
  saddleGroup.add(cinch);

  // Saddle seat, front pommel + horn, rear cantle
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.46), saddleMat);
  seat.position.set(0, 0.22, -0.02);
  seat.castShadow = true;
  saddleGroup.add(seat);

  const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.19, 0.14, 12), saddleMat);
  pommel.position.set(0, 0.29, 0.19);
  pommel.rotation.x = 0.25;
  saddleGroup.add(pommel);

  const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.04, 0.11, 8), saddleMat);
  horn.position.set(0, 0.39, 0.22);
  saddleGroup.add(horn);
  const hornCap = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), saddleMat);
  hornCap.scale.set(1.0, 0.55, 1.0);
  hornCap.position.set(0, 0.445, 0.225);
  saddleGroup.add(hornCap);

  const cantle = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.07), saddleMat);
  cantle.position.set(0, 0.31, -0.25);
  cantle.rotation.x = -0.35;
  saddleGroup.add(cantle);

  // Anchor where the rider's hips sit when mounted
  const seatAnchor = new THREE.Object3D();
  seatAnchor.position.set(0, 0.26, -0.01);
  saddleGroup.add(seatAnchor);

  // --- Neck, Mane & Head ---
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.16, 0.62);
  neckPivot.rotation.x = 0.58; // Proud arched neck
  bodyPivot.add(neckPivot);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.24, 0.78, 12), coatMat);
  neck.position.set(0, 0.34, 0.02);
  neck.scale.set(0.84, 1.0, 1.06);
  neck.castShadow = true;
  neck.receiveShadow = true;
  neckPivot.add(neck);

  // Flowing layered mane tufts along the back of the neck
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const tuft = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.19, 0.16), maneMat);
    tuft.position.set(0.02, 0.12 + t * 0.56, -0.17 + t * 0.04);
    tuft.rotation.x = -0.12;
    tuft.rotation.z = -0.18;
    tuft.castShadow = true;
    neckPivot.add(tuft);
  }

  // Head pivot
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.72, 0.04);
  headPivot.rotation.x = -0.82; // Angle head forward naturally
  neckPivot.add(headPivot);

  // Cranium / jaw
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.3), coatMat);
  skull.position.set(0, -0.02, 0.12);
  skull.castShadow = true;
  headPivot.add(skull);

  // Forehead tuft (forelock)
  const forelock = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.16, 7), maneMat);
  forelock.position.set(0, 0.11, 0.2);
  forelock.rotation.x = 2.4;
  headPivot.add(forelock);

  // Elongated snout / muzzle
  const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.105, 0.34, 10), coatMat);
  snout.rotation.x = Math.PI / 2;
  snout.position.set(0, -0.03, 0.38);
  snout.scale.set(0.95, 1.0, 1.02);
  snout.castShadow = true;
  headPivot.add(snout);

  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.076, 10, 8), pointsMat);
  muzzle.position.set(0, -0.03, 0.54);
  muzzle.scale.set(0.98, 0.92, 0.95);
  headPivot.add(muzzle);

  // Optional white forehead blaze
  if (preset.hasBlaze) {
    const blaze = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.025, 0.38), blazeMat);
    blaze.position.set(0, 0.078, 0.29);
    blaze.rotation.x = 0.08;
    headPivot.add(blaze);
  }

  // Expressive eyes
  [-1, 1].forEach((side) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), eyeMat);
    eye.position.set(side * 0.108, 0.03, 0.21);
    headPivot.add(eye);
  });

  // Pointed horse ears (with pivot for twitch)
  const ears = [];
  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.16, 6), pointsMat);
    ear.position.set(side * 0.075, 0.15, 0.03);
    ear.rotation.z = side * -0.18;
    ear.rotation.x = 0.15;
    ear.castShadow = true;
    headPivot.add(ear);
    ears.push(ear);
  });

  // Leather bridle & bit rings
  const noseBand = new THREE.Mesh(new THREE.TorusGeometry(0.084, 0.012, 6, 14), saddleMat);
  noseBand.position.set(0, -0.03, 0.44);
  headPivot.add(noseBand);

  const browBand = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.01, 6, 14), saddleMat);
  browBand.position.set(0, 0.04, 0.13);
  headPivot.add(browBand);

  [-1, 1].forEach((side) => {
    const cheekStrap = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.022, 0.34), saddleMat);
    cheekStrap.position.set(side * 0.102, 0.0, 0.29);
    headPivot.add(cheekStrap);

    const bitRing = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.006, 6, 10), metalMat);
    bitRing.position.set(side * 0.085, -0.045, 0.48);
    bitRing.rotation.y = Math.PI / 2;
    headPivot.add(bitRing);
  });

  // Subtle draped reins from saddle horn side back toward bit (shown nicer when mounted)
  const reinsGroup = new THREE.Group();
  [-1, 1].forEach((side) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.09, 0.25, 0.72),
      new THREE.Vector3(side * 0.22, 0.12, 0.42),
      new THREE.Vector3(side * 0.12, 0.38, 0.22),
    ]);
    const rein = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.01, 5, false), saddleMat);
    reinsGroup.add(rein);
  });
  bodyPivot.add(reinsGroup);

  // --- Tail ---
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.18, -0.78);
  bodyPivot.add(tailPivot);

  const tailTop = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.085, 0.42, 8), maneMat);
  tailTop.position.set(0, -0.18, -0.08);
  tailTop.rotation.x = -0.35;
  tailTop.castShadow = true;
  tailPivot.add(tailTop);

  const tailBottom = new THREE.Mesh(new THREE.ConeGeometry(0.115, 0.65, 9), maneMat);
  tailBottom.position.set(0, -0.58, -0.18);
  tailBottom.rotation.x = Math.PI + 0.18;
  tailBottom.castShadow = true;
  tailPivot.add(tailBottom);

  // --- 4 Articulated Legs ---
  const fl = makeLeg(coatMat, pointsMat, hoofMat, sockMat, preset.hasSocks, false);
  fl.upperPivot.position.set(-0.18, -0.18, 0.48);
  const fr = makeLeg(coatMat, pointsMat, hoofMat, sockMat, preset.hasSocks, false);
  fr.upperPivot.position.set(0.18, -0.18, 0.48);
  const bl = makeLeg(coatMat, pointsMat, hoofMat, sockMat, preset.hasSocks, true);
  bl.upperPivot.position.set(-0.19, -0.16, -0.48);
  const br = makeLeg(coatMat, pointsMat, hoofMat, sockMat, preset.hasSocks, true);
  br.upperPivot.position.set(0.19, -0.16, -0.48);
  bodyPivot.add(fl.upperPivot, fr.upperPivot, bl.upperPivot, br.upperPivot);

  // State
  let gaitPhase = Math.random() * Math.PI * 2;
  let idleTime = Math.random() * 20;
  let hasLeftCorral = false;
  let facing = rotY;
  let wanderTarget = null;
  let wanderPause = 1.5 + Math.random() * 3.0;
  let currentSpeed = 0;

  function setPoseLeg(leg, upperX, lowerX) {
    leg.upperPivot.rotation.x = upperX;
    leg.lowerPivot.rotation.x = lowerX;
  }

  function updateAnimation(dt, speedRatio, isGrounded, velY, elapsed) {
    idleTime += dt;
    const lerp = THREE.MathUtils.lerp;
    const clamp = THREE.MathUtils.clamp;
    const blend = Math.min(1, dt * 10);

    // Subtle ear twitch
    ears.forEach((ear, i) => {
      const twitch = Math.sin(elapsed * 2.1 + preset.seed + i * 2.4);
      ear.rotation.x = 0.15 + (twitch > 0.92 ? 0.25 : 0);
    });

    if (!isGrounded) {
      // Athletic horse jump pose
      const ascend = clamp(velY / 8.0, -1, 1);
      bodyPivot.rotation.x = lerp(bodyPivot.rotation.x, -ascend * 0.28, blend);
      bodyPivot.position.y = lerp(bodyPivot.position.y, 1.28, blend);
      neckPivot.rotation.x = lerp(neckPivot.rotation.x, 0.72, blend);
      headPivot.rotation.x = lerp(headPivot.rotation.x, -0.78, blend);
      tailPivot.rotation.x = lerp(tailPivot.rotation.x, 0.55, blend);

      setPoseLeg(fl, -0.95, 1.15);
      setPoseLeg(fr, -0.82, 1.05);
      setPoseLeg(bl, 0.78, 0.35);
      setPoseLeg(br, 0.88, 0.42);
      return;
    }

    if (speedRatio < 0.05) {
      // Calm breathing idle
      const breath = Math.sin(idleTime * 1.9);
      const graze = Math.sin(idleTime * 0.55) * 0.08;
      bodyPivot.position.y = lerp(bodyPivot.position.y, 1.24 + breath * 0.015, blend);
      bodyPivot.rotation.x = lerp(bodyPivot.rotation.x, 0, blend);
      neckPivot.rotation.x = lerp(neckPivot.rotation.x, 0.58 + graze, blend);
      headPivot.rotation.x = lerp(headPivot.rotation.x, -0.82 - graze * 0.6, blend);
      tailPivot.rotation.x = lerp(tailPivot.rotation.x, 0.08, blend);
      tailPivot.rotation.z = Math.sin(idleTime * 1.6) * 0.16;

      setPoseLeg(fl, lerp(fl.upperPivot.rotation.x, 0.03, blend), lerp(fl.lowerPivot.rotation.x, 0, blend));
      setPoseLeg(fr, lerp(fr.upperPivot.rotation.x, -0.02, blend), lerp(fr.lowerPivot.rotation.x, 0, blend));
      setPoseLeg(bl, lerp(bl.upperPivot.rotation.x, 0.02, blend), lerp(bl.lowerPivot.rotation.x, 0.08, blend));
      setPoseLeg(br, lerp(br.upperPivot.rotation.x, -0.03, blend), lerp(br.lowerPivot.rotation.x, 0.1, blend));
    } else if (speedRatio < 0.52) {
      // Smooth 4-beat western walk
      const freq = 5.4 + speedRatio * 3.0;
      gaitPhase += dt * freq;
      const amp = 0.28 + speedRatio * 0.18;

      bodyPivot.position.y = 1.24 + Math.abs(Math.sin(gaitPhase * 2)) * 0.04;
      bodyPivot.rotation.x = Math.sin(gaitPhase * 2) * 0.03;
      neckPivot.rotation.x = 0.6 + Math.sin(gaitPhase * 2) * 0.05;
      headPivot.rotation.x = -0.82 - Math.sin(gaitPhase * 2) * 0.04;
      tailPivot.rotation.x = 0.22;
      tailPivot.rotation.z = Math.sin(gaitPhase) * 0.14;

      const sFL = Math.sin(gaitPhase);
      const sFR = Math.sin(gaitPhase + Math.PI);
      const sBL = Math.sin(gaitPhase + Math.PI * 0.5);
      const sBR = Math.sin(gaitPhase + Math.PI * 1.5);

      setPoseLeg(fl, sFL * amp, Math.max(0, -sFL) * 0.55);
      setPoseLeg(fr, sFR * amp, Math.max(0, -sFR) * 0.55);
      setPoseLeg(bl, sBL * amp, Math.max(0, sBL) * 0.48);
      setPoseLeg(br, sBR * amp, Math.max(0, sBR) * 0.48);
    } else {
      // Powerful rocking gallop / canter
      const freq = 8.5 + speedRatio * 4.2;
      gaitPhase += dt * freq;
      const amp = 0.56 + (speedRatio - 0.5) * 0.48;

      const sFL = Math.sin(gaitPhase);
      const sFR = Math.sin(gaitPhase + 0.42);
      const sBL = Math.sin(gaitPhase + Math.PI + 0.15);
      const sBR = Math.sin(gaitPhase + Math.PI + 0.55);

      bodyPivot.position.y = 1.24 + Math.sin(gaitPhase) * 0.11;
      bodyPivot.rotation.x = Math.cos(gaitPhase) * 0.11;
      neckPivot.rotation.x = 0.78 + Math.sin(gaitPhase - 0.4) * 0.11;
      headPivot.rotation.x = -0.78 - Math.sin(gaitPhase - 0.4) * 0.08;
      tailPivot.rotation.x = 0.65 + Math.sin(gaitPhase) * 0.14;
      tailPivot.rotation.z = Math.sin(gaitPhase * 0.5) * 0.1;

      setPoseLeg(fl, sFL * amp, Math.max(0, -sFL) * 0.92 + 0.12);
      setPoseLeg(fr, sFR * amp, Math.max(0, -sFR) * 0.92 + 0.12);
      setPoseLeg(bl, sBL * amp, Math.max(0, sBL) * 0.72 + 0.14);
      setPoseLeg(br, sBR * amp, Math.max(0, sBR) * 0.72 + 0.14);
    }
  }

  function updateIdleAI(dt, elapsed, corralBounds, otherHorses, getTerrainHeight) {
    if (hasLeftCorral) {
      currentSpeed = THREE.MathUtils.lerp(currentSpeed, 0, Math.min(1, dt * 6));
      updateAnimation(dt, currentSpeed, true, 0, elapsed);
      const gy = getTerrainHeight(root.position.x, root.position.z);
      root.position.y = THREE.MathUtils.lerp(root.position.y, gy, Math.min(1, dt * 12));
      return;
    }

    // Peacefully stroll around inside the paddock
    if (!wanderTarget) {
      wanderPause -= dt;
      currentSpeed = THREE.MathUtils.lerp(currentSpeed, 0, Math.min(1, dt * 5));
      if (wanderPause <= 0) {
        for (let tries = 0; tries < 6; tries++) {
          const tx = THREE.MathUtils.lerp(corralBounds.minX + 2.0, corralBounds.maxX - 2.0, Math.random());
          const tz = THREE.MathUtils.lerp(corralBounds.minZ + 2.0, corralBounds.maxZ - 2.0, Math.random());
          let clear = true;
          for (const other of otherHorses) {
            if (other === api) continue;
            if (Math.hypot(tx - other.root.position.x, tz - other.root.position.z) < 3.0) {
              clear = false;
              break;
            }
          }
          if (clear) {
            wanderTarget = { x: tx, z: tz };
            break;
          }
        }
        if (!wanderTarget) wanderPause = 1.5;
      }
    } else {
      const dx = wanderTarget.x - root.position.x;
      const dz = wanderTarget.z - root.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.6) {
        wanderTarget = null;
        wanderPause = 3.0 + Math.random() * 5.0;
      } else {
        const targetAngle = Math.atan2(dx, dz);
        let diff = ((targetAngle - facing + Math.PI) % (Math.PI * 2)) - Math.PI;
        if (diff < -Math.PI) diff += Math.PI * 2;
        facing += diff * Math.min(1, dt * 3.0);
        root.rotation.y = facing;

        const walkSpeed = 1.55;
        root.position.x += (dx / dist) * walkSpeed * dt;
        root.position.z += (dz / dist) * walkSpeed * dt;
        currentSpeed = THREE.MathUtils.lerp(currentSpeed, 0.28, Math.min(1, dt * 5));
      }
    }

    const gy = getTerrainHeight(root.position.x, root.position.z);
    root.position.y = THREE.MathUtils.lerp(root.position.y, gy, Math.min(1, dt * 12));
    updateAnimation(dt, currentSpeed, true, 0, elapsed);
  }

  const api = {
    id: preset.id,
    name: preset.name,
    preset,
    root,
    bodyPivot,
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
    updateAnimation,
    updateIdleAI,
    setShadowHeightOffset(heightAboveGround) {
      const s = THREE.MathUtils.clamp(1 - heightAboveGround * 0.2, 0.45, 1);
      shadow.scale.set(0.72 * s, 1.35 * s, 1);
      shadow.position.y = -heightAboveGround + 0.018;
      shadowMat.opacity = 0.32 * s;
    },
    getSeatWorldPosition(out = new THREE.Vector3()) {
      root.updateMatrixWorld(true);
      return seatAnchor.getWorldPosition(out);
    },
    getMountSidePosition(side = -1, out = new THREE.Vector3()) {
      // side = -1 is left (traditional western mounting side), +1 is right
      const localOffset = new THREE.Vector3(side * 1.15, 0, -0.05);
      localOffset.applyAxisAngle(new THREE.Vector3(0, 1, 0), facing);
      out.set(root.position.x + localOffset.x, root.position.y, root.position.z + localOffset.z);
      return out;
    },
  };

  return api;
}
