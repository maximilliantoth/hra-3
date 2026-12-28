import * as THREE from 'three';
import {
  createBuckskinPBR,
  createLeatherPBR,
  createCanvasFabricPBR,
  createMetalPBR,
  createWoodPlankPBR,
  createSkinPBR,
  createHairPBR,
  createEyeTexture,
} from './textures.js?v=15';

function makePBRMaterial(pbr, extra = {}) {
  return new THREE.MeshStandardMaterial({
    map: pbr.map,
    normalMap: pbr.normalMap,
    roughnessMap: pbr.roughnessMap,
    roughness: 1.0,
    metalness: 0.0,
    ...extra,
  });
}

// Helper to create a smooth tapered anatomical limb segment (LatheGeometry)
function createTaperedLimb(points, segments = 16, scaleX = 1.0, scaleZ = 1.0) {
  const vecs = points.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(vecs, segments);
  geo.scale(scaleX, 1.0, scaleZ);
  geo.computeVertexNormals();
  return geo;
}

// Add curved buckskin fringe strips arranged smoothly around an arc
function addCurvedFringe(parent, count, radiusX, radiusZ, y, length, mat, angleStart, angleEnd, droop = 0.02) {
  const geo = new THREE.CylinderGeometry(0.0045, 0.0022, length, 5);
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const a = THREE.MathUtils.lerp(angleStart, angleEnd, t);
    const strip = new THREE.Mesh(geo, mat);
    strip.position.set(
      Math.sin(a) * radiusX,
      y - length * 0.5,
      Math.cos(a) * radiusZ
    );
    strip.rotation.z = -Math.sin(a) * droop * 5;
    strip.rotation.x = Math.cos(a) * droop * 5;
    strip.castShadow = true;
    parent.add(strip);
  }
}

// Build a sculpted cowboy / cattleman frontier hat using LatheGeometry + vertex shaping
function createFrontierHat(hatMat, bandMat, brassMat) {
  const hatGroup = new THREE.Group();

  // Wide contoured brim with classic western side curl and subtle front/back dip
  const brimGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.092, 0.005),
      new THREE.Vector2(0.115, 0.008),
      new THREE.Vector2(0.155, 0.002),
      new THREE.Vector2(0.195, -0.002),
      new THREE.Vector2(0.228, 0.004),
      new THREE.Vector2(0.236, 0.008),
      new THREE.Vector2(0.228, 0.011),
      new THREE.Vector2(0.115, 0.014),
    ],
    36
  );
  const bPos = brimGeo.attributes.position;
  for (let i = 0; i < bPos.count; i++) {
    const x = bPos.getX(i);
    const y = bPos.getY(i);
    const z = bPos.getZ(i);
    const r = Math.hypot(x, z);
    const edgeFactor = THREE.MathUtils.clamp((r - 0.1) / 0.135, 0, 1);
    const angle = Math.atan2(x, z);
    // Curl upward on left/right sides, dip gently at front & back
    const sideCurl = Math.pow(Math.abs(Math.sin(angle)), 1.8) * 0.052 * Math.pow(edgeFactor, 1.5);
    const frontDip = Math.pow(Math.abs(Math.cos(angle)), 2.2) * 0.018 * Math.pow(edgeFactor, 1.6);
    bPos.setY(i, y + sideCurl - frontDip);
    bPos.setZ(i, z * 1.12);
    bPos.setX(i, x * 0.96);
  }
  brimGeo.computeVertexNormals();
  const brim = new THREE.Mesh(brimGeo, hatMat);
  brim.castShadow = true;
  brim.receiveShadow = true;
  hatGroup.add(brim);

  // Sculpted pinched cattleman crown
  const crownGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.098, 0.005),
      new THREE.Vector2(0.097, 0.032),
      new THREE.Vector2(0.091, 0.085),
      new THREE.Vector2(0.083, 0.125),
      new THREE.Vector2(0.068, 0.145),
      new THREE.Vector2(0.02, 0.148),
      new THREE.Vector2(0.0, 0.142),
    ],
    32
  );
  const cPos = crownGeo.attributes.position;
  for (let i = 0; i < cPos.count; i++) {
    let x = cPos.getX(i);
    let y = cPos.getY(i);
    let z = cPos.getZ(i);
    // Slight oval head shape
    x *= 0.92;
    z *= 1.12;
    // Center cattleman crease along top
    if (y > 0.11) {
      const crease = Math.exp(-(x * x) / 0.0014) * ((y - 0.11) / 0.04) * 0.028;
      y -= crease;
    }
    // Front pinch dimples
    if (z > 0.02 && y > 0.055 && y < 0.135) {
      const pinch = Math.exp(-Math.pow((z - 0.065) / 0.04, 2)) * Math.exp(-Math.pow((y - 0.095) / 0.035, 2));
      x *= 1.0 - pinch * 0.28;
    }
    cPos.setXYZ(i, x, y, z);
  }
  crownGeo.computeVertexNormals();
  const crown = new THREE.Mesh(crownGeo, hatMat);
  crown.castShadow = true;
  crown.receiveShadow = true;
  hatGroup.add(crown);

  // Tooled leather hatband hugging crown base
  const bandGeo = new THREE.CylinderGeometry(0.099, 0.101, 0.024, 28, 1, true);
  bandGeo.scale(0.92, 1.0, 1.12);
  const band = new THREE.Mesh(bandGeo, bandMat);
  band.position.y = 0.02;
  hatGroup.add(band);

  // Brass side concho / pin
  const concho = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.005, 14), brassMat);
  concho.position.set(0.089, 0.02, 0.028);
  concho.rotation.z = Math.PI / 2;
  concho.rotation.y = -0.25;
  hatGroup.add(concho);

  return hatGroup;
}

// Build a sculpted realistic hand (palm + thumb + 4 articulated curled fingers)
function createRealisticHand(side, skinMat) {
  const hand = new THREE.Group();

  const palm = new THREE.Mesh(
    new THREE.SphereGeometry(0.042, 14, 12),
    skinMat
  );
  palm.scale.set(0.82, 1.18, 0.5);
  palm.position.set(0, -0.042, 0.004);
  palm.castShadow = true;
  hand.add(palm);

  // 4 naturally slightly curled fingers
  const fingerSpecs = [
    { x: -0.024, len: 0.068, r: 0.0085 },
    { x: -0.008, len: 0.074, r: 0.009 },
    { x: 0.009, len: 0.07, r: 0.0086 },
    { x: 0.024, len: 0.056, r: 0.0074 },
  ];
  fingerSpecs.forEach((f) => {
    const fBase = new THREE.Mesh(new THREE.CapsuleGeometry(f.r, f.len * 0.45, 5, 8), skinMat);
    fBase.position.set(f.x, -0.095, 0.008);
    fBase.rotation.x = 0.28;
    fBase.castShadow = true;
    hand.add(fBase);

    const fTip = new THREE.Mesh(new THREE.CapsuleGeometry(f.r * 0.85, f.len * 0.35, 5, 8), skinMat);
    fTip.position.set(f.x, -0.125, 0.022);
    fTip.rotation.x = 0.72;
    hand.add(fTip);
  });

  // Thumb oriented inward toward thigh
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.0095, 0.042, 5, 8), skinMat);
  thumb.position.set(-side * 0.032, -0.052, 0.024);
  thumb.rotation.z = side * 0.6;
  thumb.rotation.x = 0.42;
  hand.add(thumb);

  return hand;
}

// Build a sculpted realistic western riding boot with heel, welt sole, vamp, and brass spur
function createCowboyBoot(leatherMat, soleMat, brassMat) {
  const foot = new THREE.Group();

  // Upper foot vamp & toe box
  const vampGeo = new THREE.SphereGeometry(0.055, 16, 12);
  vampGeo.scale(0.95, 0.72, 1.95);
  const vamp = new THREE.Mesh(vampGeo, leatherMat);
  vamp.position.set(0, 0.044, 0.068);
  vamp.castShadow = true;
  vamp.receiveShadow = true;
  foot.add(vamp);

  // Rounded heel counter
  const heelCup = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.05, 0.09, 14), leatherMat);
  heelCup.position.set(0, 0.055, -0.015);
  heelCup.castShadow = true;
  foot.add(heelCup);

  // Leather welt sole under forefoot
  const sole = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.016, 0.175), soleMat);
  sole.position.set(0, 0.008, 0.072);
  sole.castShadow = true;
  foot.add(sole);

  // Stacked riding heel (classic slight forward pitch)
  const heel = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.038, 0.068), soleMat);
  heel.position.set(0, 0.019, -0.025);
  heel.castShadow = true;
  foot.add(heel);

  // Curved brass spur strap & rowel wheel
  const spurBand = new THREE.Mesh(
    new THREE.TorusGeometry(0.05, 0.0055, 6, 16, Math.PI * 1.15),
    brassMat
  );
  spurBand.rotation.x = Math.PI / 2;
  spurBand.rotation.z = Math.PI * 0.92;
  spurBand.position.set(0, 0.042, -0.018);
  foot.add(spurBand);

  const spurShank = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.005, 0.036, 6), brassMat);
  spurShank.rotation.x = Math.PI / 2;
  spurShank.position.set(0, 0.04, -0.078);
  foot.add(spurShank);

  const rowel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.004, 10), brassMat);
  rowel.rotation.z = Math.PI / 2;
  rowel.position.set(0, 0.04, -0.096);
  foot.add(rowel);

  return foot;
}

// Detailed Henry-style lever-action rifle ("Henrystovka")
function createHenryRifle(woodMat, brassMat, steelMat, leatherMat) {
  const rifle = new THREE.Group();

  // Shaped walnut buttstock
  const stockShape = new THREE.Shape();
  stockShape.moveTo(0, 0);
  stockShape.lineTo(0.038, 0);
  stockShape.lineTo(0.052, -0.31);
  stockShape.lineTo(-0.026, -0.32);
  stockShape.lineTo(-0.008, -0.08);
  stockShape.closePath();
  const stockGeo = new THREE.ExtrudeGeometry(stockShape, {
    depth: 0.03,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.005,
    bevelSegments: 2,
  });
  stockGeo.translate(-0.015, 0, -0.015);
  const stock = new THREE.Mesh(stockGeo, woodMat);
  stock.rotation.y = Math.PI / 2;
  stock.position.set(0, -0.17, 0);
  stock.castShadow = true;
  rifle.add(stock);

  // Curved brass buttplate
  const buttPlate = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.012, 0.084), brassMat);
  buttPlate.position.set(0, -0.49, 0.012);
  rifle.add(buttPlate);

  // Classic brass Henry receiver frame
  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.16, 0.054), brassMat);
  receiver.position.set(0, -0.1, 0);
  receiver.castShadow = true;
  rifle.add(receiver);

  // Lever-action finger loop
  const lever = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0045, 6, 12), brassMat);
  lever.scale.set(0.55, 1.5, 1.0);
  lever.rotation.y = Math.PI / 2;
  lever.position.set(0, -0.19, -0.038);
  rifle.add(lever);

  // Octagonal steel barrel
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.72, 8), steelMat);
  barrel.position.set(0, 0.34, 0.008);
  barrel.castShadow = true;
  rifle.add(barrel);

  // Brass under-barrel magazine tube
  const magTube = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.66, 8), brassMat);
  magTube.position.set(0, 0.31, -0.012);
  rifle.add(magTube);

  // Barrel band & front sight blade
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.022, 10), brassMat);
  band.position.set(0, 0.52, -0.002);
  rifle.add(band);
  const sight = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.018, 0.014), brassMat);
  sight.position.set(0, 0.68, 0.022);
  rifle.add(sight);

  // Leather sling strap
  const slingCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.018, -0.42, 0.028),
    new THREE.Vector3(0.032, -0.08, 0.052),
    new THREE.Vector3(0.018, 0.38, 0.028),
  ]);
  const sling = new THREE.Mesh(new THREE.TubeGeometry(slingCurve, 16, 0.008, 6, false), leatherMat);
  rifle.add(sling);

  return rifle;
}

export function createOldShatterhandCharacter() {
  const root = new THREE.Group();
  root.name = 'OldShatterhand';

  // --- PBR Materials ---
  const buckskinMat = makePBRMaterial(createBuckskinPBR('#c49660', 501), {
    normalScale: new THREE.Vector2(0.8, 0.8),
    metalness: 0.02,
  });
  const buckskinDarkMat = makePBRMaterial(createBuckskinPBR('#95693c', 502), {
    normalScale: new THREE.Vector2(0.85, 0.85),
    metalness: 0.02,
  });
  const fringeMat = makePBRMaterial(createBuckskinPBR('#a97a46', 503), {
    normalScale: new THREE.Vector2(0.55, 0.55),
    metalness: 0.0,
  });
  const leatherDarkMat = makePBRMaterial(createLeatherPBR('#382012', 601), {
    normalScale: new THREE.Vector2(0.9, 0.9),
    metalness: 0.06,
  });
  const soleMat = makePBRMaterial(createLeatherPBR('#1d120b', 602), {
    normalScale: new THREE.Vector2(0.7, 0.7),
    metalness: 0.02,
  });
  const hatMat = makePBRMaterial(createBuckskinPBR('#4a301d', 504), {
    normalScale: new THREE.Vector2(0.7, 0.7),
    metalness: 0.02,
  });
  const shirtMat = makePBRMaterial(createCanvasFabricPBR('#dcc7a4', 701, 1, 1), {
    normalScale: new THREE.Vector2(0.55, 0.55),
  });
  const bandanaMat = makePBRMaterial(createCanvasFabricPBR('#8c2a1f', 703, 1, 1), {
    normalScale: new THREE.Vector2(0.65, 0.65),
  });
  const skinMat = makePBRMaterial(createSkinPBR('#cfa07b', 950), {
    normalScale: new THREE.Vector2(0.55, 0.55),
    metalness: 0.0,
  });
  const hairMat = makePBRMaterial(createHairPBR('#3b2617', 960), {
    normalScale: new THREE.Vector2(1.0, 1.0),
    metalness: 0.04,
  });
  const eyeMat = new THREE.MeshPhysicalMaterial({
    map: createEyeTexture('#4c6f82'),
    roughness: 0.08,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });
  const brassMat = makePBRMaterial(createMetalPBR('#d4a44a', 910, 0.2, 0.38), {
    metalness: 0.92,
    normalScale: new THREE.Vector2(0.35, 0.35),
  });
  const steelMat = makePBRMaterial(createMetalPBR('#484c52', 911, 0.26, 0.48), {
    metalness: 0.88,
    normalScale: new THREE.Vector2(0.4, 0.4),
  });
  const woodStockMat = makePBRMaterial(createWoodPlankPBR('#5c341a', 920, true, 1, 1), {
    normalScale: new THREE.Vector2(0.65, 0.65),
    metalness: 0.04,
  });

  // =========================================================
  // HIERARCHICAL SKELETON RIG (~1.84m realistic proportions)
  // =========================================================
  const pelvis = new THREE.Group();
  pelvis.name = 'bone_pelvis';
  pelvis.position.y = 0.96;
  root.add(pelvis);

  // Sculpted hips / pelvis under coat skirt
  const pelvisMesh = new THREE.Mesh(
    createTaperedLimb([
      [0.0, -0.09],
      [0.145, -0.075],
      [0.165, 0.0],
      [0.155, 0.08],
      [0.145, 0.12],
    ], 20, 1.05, 0.72),
    buckskinDarkMat
  );
  pelvisMesh.castShadow = true;
  pelvisMesh.receiveShadow = true;
  pelvis.add(pelvisMesh);

  // Flared buckskin coat skirt wrapping hips (sways slightly with motion)
  const skirtPivot = new THREE.Group();
  skirtPivot.position.y = 0.05;
  pelvis.add(skirtPivot);

  const skirtGeo = createTaperedLimb([
    [0.215, -0.27],
    [0.205, -0.18],
    [0.18, -0.06],
    [0.162, 0.04],
  ], 24, 1.04, 0.76);
  const skirtMesh = new THREE.Mesh(skirtGeo, buckskinMat);
  skirtMesh.castShadow = true;
  skirtMesh.receiveShadow = true;
  skirtPivot.add(skirtMesh);

  // Hem fringes wrapped around the lower coat edge
  addCurvedFringe(skirtPivot, 14, 0.21, 0.158, -0.265, 0.095, fringeMat, -Math.PI * 0.44, Math.PI * 0.44, 0.018);
  addCurvedFringe(skirtPivot, 14, 0.21, 0.158, -0.265, 0.095, fringeMat, Math.PI * 0.56, Math.PI * 1.44, 0.018);

  // Contoured heavy leather gun belt
  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.168, 0.174, 0.065, 24),
    leatherDarkMat
  );
  belt.scale.set(1.06, 1.0, 0.76);
  belt.position.y = 0.065;
  belt.castShadow = true;
  pelvis.add(belt);

  // Ornate brass belt buckle
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.062, 0.022), brassMat);
  buckle.position.set(0, 0.065, 0.132);
  pelvis.add(buckle);
  const buckleInner = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.036, 0.026), leatherDarkMat);
  buckleInner.position.set(0, 0.065, 0.133);
  pelvis.add(buckleInner);

  // .44 brass cartridge loops along front/back of gun belt
  const cartGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.032, 6);
  for (let i = 0; i < 14; i++) {
    const a = 0.45 + (i / 13) * (Math.PI * 1.65);
    if (Math.abs(Math.sin(a)) < 0.25 && Math.cos(a) > 0) continue; // skip buckle
    const cart = new THREE.Mesh(cartGeo, brassMat);
    cart.position.set(Math.sin(a) * 0.182, 0.068, Math.cos(a) * 0.134);
    pelvis.add(cart);
  }

  // Sculpted leather holster + detailed revolver on right hip (-X when facing +Z)
  const holsterGroup = new THREE.Group();
  holsterGroup.position.set(-0.205, -0.02, 0.015);
  holsterGroup.rotation.z = 0.16;
  holsterGroup.rotation.x = 0.08;
  const holster = new THREE.Mesh(
    createTaperedLimb([
      [0.028, -0.14],
      [0.044, -0.04],
      [0.052, 0.06],
    ], 12, 0.68, 1.1),
    leatherDarkMat
  );
  holster.castShadow = true;
  holsterGroup.add(holster);

  // Revolver frame, cylinder & walnut grip protruding from holster
  const revCylinder = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.04, 10), steelMat);
  revCylinder.rotation.x = Math.PI / 2;
  revCylinder.position.set(0, 0.068, -0.008);
  holsterGroup.add(revCylinder);

  const revGrip = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.088, 0.04), woodStockMat);
  revGrip.position.set(0, 0.11, -0.032);
  revGrip.rotation.x = -0.45;
  revGrip.castShadow = true;
  holsterGroup.add(revGrip);

  const legTie = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.006, 6, 16), leatherDarkMat);
  legTie.rotation.x = Math.PI / 2;
  legTie.position.set(0.03, -0.125, -0.005);
  holsterGroup.add(legTie);
  pelvis.add(holsterGroup);

  // Leather ammo pouch / satchel on left hip (+X)
  const pouch = new THREE.Group();
  pouch.position.set(0.205, -0.015, -0.01);
  pouch.rotation.z = -0.1;
  const pBody = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.14, 0.13), leatherDarkMat);
  pBody.castShadow = true;
  pouch.add(pBody);
  const pFlap = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.065, 0.136), buckskinDarkMat);
  pFlap.position.y = 0.045;
  pouch.add(pFlap);
  const pClasp = new THREE.Mesh(new THREE.SphereGeometry(0.01, 8, 8), brassMat);
  pClasp.position.set(0.042, 0.015, 0);
  pouch.add(pClasp);
  pelvis.add(pouch);

  // --- SPINE & CHEST ---
  const spine = new THREE.Group();
  spine.name = 'bone_spine';
  spine.position.y = 0.11;
  pelvis.add(spine);

  const waistMesh = new THREE.Mesh(
    createTaperedLimb([
      [0.148, 0.0],
      [0.156, 0.08],
      [0.172, 0.16],
    ], 20, 1.04, 0.74),
    buckskinMat
  );
  waistMesh.castShadow = true;
  waistMesh.receiveShadow = true;
  spine.add(waistMesh);

  const chest = new THREE.Group();
  chest.name = 'bone_chest';
  chest.position.y = 0.15;
  spine.add(chest);

  // Broad athletic ribcage / buckskin hunting coat torso
  const torsoGeo = createTaperedLimb([
    [0.17, 0.0],
    [0.195, 0.11],
    [0.212, 0.22],
    [0.205, 0.3],
    [0.145, 0.36],
    [0.082, 0.38],
  ], 24, 1.12, 0.72);
  const torsoMesh = new THREE.Mesh(torsoGeo, buckskinMat);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  chest.add(torsoMesh);

  // Darker suede shoulder yoke wrapping across upper chest & back
  const yokeGeo = createTaperedLimb([
    [0.215, 0.21],
    [0.214, 0.285],
    [0.158, 0.355],
    [0.085, 0.385],
  ], 24, 1.14, 0.74);
  const yoke = new THREE.Mesh(yokeGeo, buckskinDarkMat);
  yoke.castShadow = true;
  chest.add(yoke);

  // Subtle V-neck front opening showing frontier linen shirt
  const shirtV = new THREE.Mesh(
    new THREE.ConeGeometry(0.068, 0.24, 4),
    shirtMat
  );
  shirtV.rotation.x = Math.PI;
  shirtV.rotation.y = Math.PI / 4;
  shirtV.scale.set(1.0, 1.0, 0.45);
  shirtV.position.set(0, 0.28, 0.142);
  chest.add(shirtV);

  // Iconic Old Shatterhand buckskin FRINGES across chest & back yoke
  const chestFringePivot = new THREE.Group();
  chest.add(chestFringePivot);
  addCurvedFringe(chestFringePivot, 13, 0.225, 0.16, 0.225, 0.098, fringeMat, -Math.PI * 0.42, Math.PI * 0.42, 0.015);
  addCurvedFringe(chestFringePivot, 13, 0.225, 0.16, 0.225, 0.105, fringeMat, Math.PI * 0.58, Math.PI * 1.42, 0.015);

  // Cross-body leather bandolier strap hugging torso contour
  const bandolier = new THREE.Mesh(
    new THREE.TorusGeometry(0.245, 0.022, 8, 32),
    leatherDarkMat
  );
  bandolier.scale.set(1.02, 1.15, 0.68);
  bandolier.position.set(0, 0.15, 0.0);
  bandolier.rotation.z = 0.52;
  bandolier.castShadow = true;
  chest.add(bandolier);

  // Burgundy neckerchief / bandana around collar
  const bandana = new THREE.Mesh(
    new THREE.TorusGeometry(0.088, 0.032, 10, 22),
    bandanaMat
  );
  bandana.rotation.x = Math.PI / 2 + 0.12;
  bandana.position.set(0, 0.37, 0.008);
  bandana.castShadow = true;
  chest.add(bandana);

  const bandanaTailPivot = new THREE.Group();
  bandanaTailPivot.position.set(0, 0.365, 0.112);
  const bandanaKnot = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 10), bandanaMat);
  bandanaTailPivot.add(bandanaKnot);
  const bandanaFront = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.135, 6), bandanaMat);
  bandanaFront.scale.set(1.05, 1.0, 0.38);
  bandanaFront.rotation.x = Math.PI - 0.16;
  bandanaFront.position.set(0, -0.058, 0.018);
  bandanaTailPivot.add(bandanaFront);
  chest.add(bandanaTailPivot);

  // Slung Henry lever-action rifle on back (with subtle bounce pivot)
  const riflePivot = new THREE.Group();
  riflePivot.position.set(0.04, 0.14, -0.172);
  riflePivot.rotation.z = -0.62;
  riflePivot.rotation.y = 0.08;
  const rifle = createHenryRifle(woodStockMat, brassMat, steelMat, leatherDarkMat);
  riflePivot.add(rifle);
  chest.add(riflePivot);

  // --- NECK & REALISTIC SCULPTED HEAD ---
  const neck = new THREE.Group();
  neck.name = 'bone_neck';
  neck.position.set(0, 0.38, 0.0);
  chest.add(neck);

  const neckMesh = new THREE.Mesh(
    createTaperedLimb([
      [0.066, -0.02],
      [0.056, 0.045],
      [0.055, 0.095],
    ], 16, 0.96, 1.02),
    skinMat
  );
  neckMesh.castShadow = true;
  neck.add(neckMesh);

  const head = new THREE.Group();
  head.name = 'bone_head';
  head.position.set(0, 0.095, 0.012);
  neck.add(head);

  // Anatomically shaped cranium & jaw (deformed sphere — no box!)
  const craniumGeo = new THREE.SphereGeometry(0.105, 28, 22);
  const hp = craniumGeo.attributes.position;
  for (let i = 0; i < hp.count; i++) {
    let x = hp.getX(i);
    let y = hp.getY(i);
    let z = hp.getZ(i);

    // Human head aspect ratio
    x *= 0.85;
    y *= 1.18;
    z *= 0.99;

    // Jawline taper & stronger chin
    if (y < 0.0) {
      const jt = Math.min(1, -y / 0.12);
      x *= 1.0 - jt * 0.24;
      if (z > 0) z += jt * 0.014;
    }
    // Subtle brow ridge & cheek structure
    if (z > 0.055 && y > 0.015 && y < 0.055) {
      z += 0.008;
    }
    hp.setXYZ(i, x, y, z);
  }
  craniumGeo.computeVertexNormals();
  const cranium = new THREE.Mesh(craniumGeo, skinMat);
  cranium.position.y = 0.11;
  cranium.castShadow = true;
  cranium.receiveShadow = true;
  head.add(cranium);

  // Sculpted ears
  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 10), skinMat);
    ear.scale.set(0.45, 1.15, 0.72);
    ear.position.set(side * 0.088, 0.105, -0.005);
    ear.rotation.y = side * 0.2;
    head.add(ear);
  });

  // Sculpted nose bridge & tip
  const noseBridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.032, 6, 8), skinMat);
  noseBridge.position.set(0, 0.112, 0.103);
  noseBridge.rotation.x = -0.26;
  head.add(noseBridge);
  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.013, 10, 10), skinMat);
  noseTip.position.set(0, 0.095, 0.114);
  noseTip.scale.set(1.15, 0.85, 0.95);
  head.add(noseTip);

  // Realistic glossy textured eyes recessed under brow
  [-1, 1].forEach((side) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0145, 14, 14), eyeMat);
    eye.position.set(side * 0.034, 0.128, 0.089);
    // Rotate UV front (+Z) toward viewer
    eye.rotation.y = -Math.PI / 2;
    head.add(eye);

    // Eyebrows
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.0055, 0.028, 4, 6), hairMat);
    brow.rotation.z = Math.PI / 2 + side * 0.1;
    brow.position.set(side * 0.035, 0.149, 0.093);
    head.add(brow);
  });

  // Rugged trimmed woodsman beard & sculpted mustache hugging jaw
  const beardGeo = new THREE.SphereGeometry(0.088, 20, 14, 0, Math.PI * 2, Math.PI * 0.35, Math.PI * 0.65);
  beardGeo.scale(0.95, 1.05, 0.96);
  const beard = new THREE.Mesh(beardGeo, hairMat);
  beard.position.set(0, 0.072, 0.022);
  beard.castShadow = true;
  head.add(beard);

  const mustacheL = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.028, 5, 8), hairMat);
  mustacheL.position.set(-0.02, 0.074, 0.099);
  mustacheL.rotation.z = Math.PI / 2 - 0.32;
  const mustacheR = mustacheL.clone();
  mustacheR.position.x = 0.02;
  mustacheR.rotation.z = Math.PI / 2 + 0.32;
  head.add(mustacheL, mustacheR);

  // Layered hair at back & sides under hat brim
  const hairBack = new THREE.Mesh(
    new THREE.SphereGeometry(0.104, 20, 14, Math.PI * 0.5, Math.PI * 1.0, Math.PI * 0.25, Math.PI * 0.62),
    hairMat
  );
  hairBack.scale.set(0.9, 1.12, 0.98);
  hairBack.position.set(0, 0.118, -0.01);
  hairBack.rotation.y = Math.PI * 0.5;
  hairBack.castShadow = true;
  head.add(hairBack);

  // Sculpted sideburns
  [-1, 1].forEach((side) => {
    const sb = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.048, 5, 8), hairMat);
    sb.position.set(side * 0.079, 0.108, 0.024);
    head.add(sb);
  });

  // Sculpted wide-brimmed Western frontier hat
  const hat = createFrontierHat(hatMat, leatherDarkMat, brassMat);
  hat.position.set(0, 0.195, -0.004);
  hat.rotation.x = -0.06;
  head.add(hat);

  // --- RIGGED ARMS (Shoulder -> UpperArm -> Elbow -> Forearm -> Wrist -> Hand) ---
  function createRiggedArm(side) {
    const shoulder = new THREE.Group();
    shoulder.name = side > 0 ? 'bone_shoulder_L' : 'bone_shoulder_R';
    shoulder.position.set(side * 0.245, 0.315, 0.0);

    // Smooth shoulder cap / deltoid joint sphere (eliminates gaps)
    const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.072, 16, 14), buckskinDarkMat);
    deltoid.scale.set(1.0, 1.08, 0.98);
    deltoid.castShadow = true;
    shoulder.add(deltoid);

    // Tapered upper arm sleeve
    const upperGeo = createTaperedLimb([
      [0.052, -0.3],
      [0.06, -0.15],
      [0.068, 0.0],
    ], 16, 0.95, 1.0);
    const upperArm = new THREE.Mesh(upperGeo, buckskinMat);
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    // Outer sleeve fringes
    for (let i = 0; i < 6; i++) {
      const fr = new THREE.Mesh(new THREE.CylinderGeometry(0.0038, 0.0018, 0.068, 5), fringeMat);
      fr.position.set(side * 0.072, -0.05 - i * 0.045, -0.008);
      fr.rotation.z = side * 0.55;
      shoulder.add(fr);
    }

    // Elbow joint pivot
    const elbow = new THREE.Group();
    elbow.name = side > 0 ? 'bone_elbow_L' : 'bone_elbow_R';
    elbow.position.set(0, -0.3, 0);
    shoulder.add(elbow);

    const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 12), buckskinMat);
    elbow.add(elbowCap);

    // Tapered forearm sleeve
    const foreGeo = createTaperedLimb([
      [0.04, -0.25],
      [0.048, -0.12],
      [0.052, 0.0],
    ], 16, 0.95, 1.0);
    const forearm = new THREE.Mesh(foreGeo, buckskinMat);
    forearm.castShadow = true;
    elbow.add(forearm);

    // Dark leather wrist bracer / cuff
    const cuffGeo = createTaperedLimb([
      [0.043, -0.255],
      [0.051, -0.145],
    ], 16, 0.96, 1.0);
    const cuff = new THREE.Mesh(cuffGeo, buckskinDarkMat);
    cuff.castShadow = true;
    elbow.add(cuff);

    // Wrist & sculpted hand
    const wrist = new THREE.Group();
    wrist.name = side > 0 ? 'bone_wrist_L' : 'bone_wrist_R';
    wrist.position.set(0, -0.255, 0);
    elbow.add(wrist);

    const hand = createRealisticHand(side, skinMat);
    wrist.add(hand);

    return { shoulder, elbow, wrist };
  }

  const armL = createRiggedArm(1);
  const armR = createRiggedArm(-1);
  chest.add(armL.shoulder, armR.shoulder);

  // --- RIGGED LEGS (Hip -> Thigh -> Knee -> Shin/Boot -> Ankle -> Foot) ---
  function createRiggedLeg(side) {
    const hip = new THREE.Group();
    hip.name = side > 0 ? 'bone_hip_L' : 'bone_hip_R';
    hip.position.set(side * 0.105, -0.04, 0.0);

    const hipCap = new THREE.Mesh(new THREE.SphereGeometry(0.088, 14, 12), buckskinDarkMat);
    hip.add(hipCap);

    // Muscular tapered thigh in buckskin trousers
    const thighGeo = createTaperedLimb([
      [0.068, -0.44],
      [0.082, -0.22],
      [0.092, 0.0],
    ], 18, 0.96, 1.02);
    const thigh = new THREE.Mesh(thighGeo, buckskinDarkMat);
    thigh.castShadow = true;
    thigh.receiveShadow = true;
    hip.add(thigh);

    // Outer trouser seam fringes
    for (let i = 0; i < 6; i++) {
      const fr = new THREE.Mesh(new THREE.CylinderGeometry(0.0038, 0.0018, 0.056, 5), fringeMat);
      fr.position.set(side * 0.095, -0.08 - i * 0.056, 0.0);
      fr.rotation.z = side * 0.65;
      hip.add(fr);
    }

    // Knee joint pivot
    const knee = new THREE.Group();
    knee.name = side > 0 ? 'bone_knee_L' : 'bone_knee_R';
    knee.position.set(0, -0.44, 0);
    hip.add(knee);

    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 12), buckskinDarkMat);
    knee.add(kneeCap);

    // Sculpted calf / boot shaft
    const shinGeo = createTaperedLimb([
      [0.056, -0.4],
      [0.064, -0.25],
      [0.072, -0.08],
      [0.068, 0.0],
    ], 18, 0.96, 1.04);
    const bootShaft = new THREE.Mesh(shinGeo, leatherDarkMat);
    bootShaft.castShadow = true;
    bootShaft.receiveShadow = true;
    knee.add(bootShaft);

    // Scalloped cowboy boot collar rim
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.069, 0.008, 8, 18), leatherDarkMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = -0.02;
    knee.add(collar);

    // Ankle joint & sculpted cowboy boot
    const ankle = new THREE.Group();
    ankle.name = side > 0 ? 'bone_ankle_L' : 'bone_ankle_R';
    ankle.position.set(0, -0.48, 0);
    knee.add(ankle);

    const boot = createCowboyBoot(leatherDarkMat, soleMat, brassMat);
    ankle.add(boot);

    return { hip, knee, ankle };
  }

  const legL = createRiggedLeg(1);
  const legR = createRiggedLeg(-1);
  pelvis.add(legL.hip, legR.hip);

  // Subtle grounded contact shadow blob
  const shadowGeo = new THREE.CircleGeometry(0.42, 24);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x2c1b0c,
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
  });
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.015;
  root.add(contactShadow);

  // =========================================================
  // NATURAL BIOMECHANICAL ANIMATION ENGINE (Cowboy / Zálesák)
  // =========================================================
  let gaitPhase = 0;
  let idleTime = 0;
  let wasGrounded = true;
  let airTime = 0;
  let lastAirVelY = 0;
  let landingTimer = 0;
  let landingStrength = 0;

  const lerp = THREE.MathUtils.lerp;
  const clamp = THREE.MathUtils.clamp;
  const smoothstep = (edge0, edge1, x) => {
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  };

  function updateAnimation(dt, speedRatio, isGrounded, velY = 0) {
    const k = Math.min(1, dt * 10);
    const kFast = Math.min(1, dt * 16);

    // Detect landing transition to trigger realistic shock-absorbing crouch
    if (!wasGrounded && isGrounded) {
      landingTimer = 0.34;
      landingStrength = clamp(Math.abs(lastAirVelY) / 9.0, 0.35, 1.0);
    }
    wasGrounded = isGrounded;

    if (!isGrounded) {
      airTime += dt;
      lastAirVelY = velY;

      // Normalized vertical phase: +1 (strong ascent) -> 0 (apex) -> -1 (fast descent)
      const vNorm = clamp(velY / 7.4, -1.2, 1.0);
      const ascend = smoothstep(0.05, 0.78, vNorm);   // explosive takeoff
      const descend = smoothstep(-0.05, -0.82, vNorm); // preparing to land
      const apex = clamp(1 - ascend - descend, 0, 1);  // weightless tuck at top

      // Slight lead/trail leg switch based on current gait phase for organic variety
      const sideSign = Math.sin(gaitPhase) >= 0 ? 1 : -1;

      // Spine & chest dynamics (extend on takeoff, tuck at apex, lean forward on landing prep)
      const targetSpineX = ascend * -0.08 + apex * 0.14 + descend * 0.22;
      const targetChestX = ascend * -0.06 + apex * 0.08 + descend * 0.1;
      const targetPelvisY = 0.96 + ascend * 0.025 + apex * 0.04 - descend * 0.02;

      pelvis.position.y = lerp(pelvis.position.y, targetPelvisY, kFast);
      pelvis.rotation.z = lerp(pelvis.rotation.z, sideSign * apex * 0.04, k);
      pelvis.rotation.y = lerp(pelvis.rotation.y, sideSign * 0.08 * (ascend + apex), k);

      spine.rotation.x = lerp(spine.rotation.x, targetSpineX, kFast);
      spine.rotation.y = lerp(spine.rotation.y, -sideSign * 0.08 * (ascend + apex), k);
      chest.rotation.x = lerp(chest.rotation.x, targetChestX, kFast);
      chest.rotation.y = lerp(chest.rotation.y, -sideSign * 0.06 * apex, k);

      neck.rotation.x = lerp(neck.rotation.x, descend * -0.2 + ascend * 0.08, k);
      head.rotation.x = lerp(head.rotation.x, apex * -0.1, k);

      // Lead & trail legs across Takeoff -> Apex -> Descent
      const leadHip = ascend * -0.62 + apex * -0.78 + descend * -0.28;
      const leadKnee = ascend * 0.92 + apex * 1.18 + descend * 0.34;
      const leadAnkle = ascend * 0.35 + apex * 0.22 + descend * -0.28;

      const trailHip = ascend * 0.42 + apex * -0.34 + descend * -0.18;
      const trailKnee = ascend * 0.22 + apex * 0.88 + descend * 0.26;
      const trailAnkle = ascend * 0.55 + apex * 0.32 + descend * -0.22;

      const leftIsLead = sideSign > 0;
      legL.hip.rotation.x = lerp(legL.hip.rotation.x, leftIsLead ? leadHip : trailHip, kFast);
      legL.knee.rotation.x = lerp(legL.knee.rotation.x, leftIsLead ? leadKnee : trailKnee, kFast);
      legL.ankle.rotation.x = lerp(legL.ankle.rotation.x, leftIsLead ? leadAnkle : trailAnkle, kFast);

      legR.hip.rotation.x = lerp(legR.hip.rotation.x, leftIsLead ? trailHip : leadHip, kFast);
      legR.knee.rotation.x = lerp(legR.knee.rotation.x, leftIsLead ? trailKnee : leadKnee, kFast);
      legR.ankle.rotation.x = lerp(legR.ankle.rotation.x, leftIsLead ? trailAnkle : leadAnkle, kFast);

      // Arms drive up on takeoff, flare outward at apex for balance, pull slightly back on descent
      const armDrive = ascend * -0.95 + apex * -0.42 + descend * 0.28;
      const armFlare = ascend * 0.18 + apex * 0.46 + descend * 0.32;
      const elbowBend = ascend * -1.05 + apex * -0.78 + descend * -0.52;

      armL.shoulder.rotation.x = lerp(armL.shoulder.rotation.x, armDrive + (leftIsLead ? 0.18 : -0.22), kFast);
      armL.shoulder.rotation.z = lerp(armL.shoulder.rotation.z, armFlare, kFast);
      armL.elbow.rotation.x = lerp(armL.elbow.rotation.x, elbowBend, kFast);

      armR.shoulder.rotation.x = lerp(armR.shoulder.rotation.x, armDrive + (leftIsLead ? -0.22 : 0.18), kFast);
      armR.shoulder.rotation.z = lerp(armR.shoulder.rotation.z, -armFlare, kFast);
      armR.elbow.rotation.x = lerp(armR.elbow.rotation.x, elbowBend, kFast);

      // Secondary inertia on rifle, buckskin coat skirt, fringes & bandana
      const floatLag = clamp(-velY * 0.032, -0.18, 0.28);
      riflePivot.rotation.x = lerp(riflePivot.rotation.x, floatLag * 0.7 + ascend * -0.08, kFast);
      skirtPivot.rotation.x = lerp(skirtPivot.rotation.x, floatLag * 1.15 + apex * 0.1, kFast);
      skirtPivot.rotation.z = lerp(skirtPivot.rotation.z, -sideSign * apex * 0.06, k);
      chestFringePivot.rotation.x = lerp(chestFringePivot.rotation.x, floatLag * 1.4 + 0.06, kFast);
      bandanaTailPivot.rotation.x = lerp(bandanaTailPivot.rotation.x, floatLag * 1.6 + 0.12, kFast);
      return;
    }

    airTime = 0;

    // Realistic landing crouch absorption overlay (fades cleanly back into walk/run/idle)
    if (landingTimer > 0) {
      landingTimer = Math.max(0, landingTimer - dt);
      const t = landingTimer / 0.34; // 1 -> 0
      // Quick drop down, smooth athletic stand-up curve
      const crouch = Math.sin(t * Math.PI) * (0.45 + 0.55 * t) * landingStrength;

      pelvis.position.y = lerp(pelvis.position.y, 0.96 - crouch * 0.17, kFast);
      spine.rotation.x = lerp(spine.rotation.x, crouch * 0.32, kFast);
      chest.rotation.x = lerp(chest.rotation.x, crouch * 0.14, kFast);
      neck.rotation.x = lerp(neck.rotation.x, -crouch * 0.22, kFast);

      legL.hip.rotation.x = lerp(legL.hip.rotation.x, -crouch * 0.58, kFast);
      legL.knee.rotation.x = lerp(legL.knee.rotation.x, crouch * 1.05, kFast);
      legL.ankle.rotation.x = lerp(legL.ankle.rotation.x, -crouch * 0.42, kFast);

      legR.hip.rotation.x = lerp(legR.hip.rotation.x, -crouch * 0.54, kFast);
      legR.knee.rotation.x = lerp(legR.knee.rotation.x, crouch * 1.0, kFast);
      legR.ankle.rotation.x = lerp(legR.ankle.rotation.x, -crouch * 0.4, kFast);

      armL.shoulder.rotation.x = lerp(armL.shoulder.rotation.x, -crouch * 0.38, kFast);
      armL.shoulder.rotation.z = lerp(armL.shoulder.rotation.z, 0.12 + crouch * 0.22, kFast);
      armL.elbow.rotation.x = lerp(armL.elbow.rotation.x, -0.35 - crouch * 0.45, kFast);

      armR.shoulder.rotation.x = lerp(armR.shoulder.rotation.x, -crouch * 0.38, kFast);
      armR.shoulder.rotation.z = lerp(armR.shoulder.rotation.z, -0.12 - crouch * 0.22, kFast);
      armR.elbow.rotation.x = lerp(armR.elbow.rotation.x, -0.35 - crouch * 0.45, kFast);

      riflePivot.rotation.x = lerp(riflePivot.rotation.x, crouch * 0.16, kFast);
      skirtPivot.rotation.x = lerp(skirtPivot.rotation.x, crouch * 0.24, kFast);
      chestFringePivot.rotation.x = lerp(chestFringePivot.rotation.x, crouch * 0.28, kFast);
      bandanaTailPivot.rotation.x = lerp(bandanaTailPivot.rotation.x, crouch * 0.32, kFast);
      return;
    }

    if (speedRatio > 0.05) {
      const isRun = speedRatio > 0.72;
      const freq = isRun ? 10.6 : 6.4;
      gaitPhase += dt * freq;

      const s = Math.sin(gaitPhase);
      const c = Math.cos(gaitPhase);

      // Opposite phase for right leg
      const sR = Math.sin(gaitPhase + Math.PI);
      const cR = Math.cos(gaitPhase + Math.PI);

      // Natural double-frequency vertical bob
      const bobAmp = isRun ? 0.055 : 0.028;
      pelvis.position.y = lerp(pelvis.position.y, 0.96 - bobAmp * 0.45 + Math.abs(c) * bobAmp, k);
      // Pelvic roll & yaw twist
      pelvis.rotation.z = lerp(pelvis.rotation.z, s * (isRun ? 0.055 : 0.032), k);
      pelvis.rotation.y = lerp(pelvis.rotation.y, -s * (isRun ? 0.12 : 0.075), k);

      // Counter-rotating spine & athletic forward lean
      spine.rotation.y = lerp(spine.rotation.y, s * (isRun ? 0.16 : 0.095), k);
      spine.rotation.x = lerp(spine.rotation.x, isRun ? 0.18 : 0.05, k);
      chest.rotation.y = lerp(chest.rotation.y, s * (isRun ? 0.11 : 0.06), k);
      chest.rotation.x = lerp(chest.rotation.x, isRun ? 0.06 : 0.02, k);

      // Stabilize head toward horizon
      neck.rotation.y = lerp(neck.rotation.y, -s * (isRun ? 0.12 : 0.07), k);
      head.rotation.x = lerp(head.rotation.x, isRun ? -0.18 : -0.05, k);

      // Left leg: hip swing, natural knee flexion during swing, heel-to-toe ankle pitch
      const hipAmp = isRun ? 0.68 : 0.42;
      legL.hip.rotation.x = -s * hipAmp;
      legL.knee.rotation.x = Math.max(0.06, (c * 0.5 + 0.5) * (isRun ? 1.15 : 0.68));
      legL.ankle.rotation.x = s * (isRun ? 0.34 : 0.22) - legL.knee.rotation.x * 0.28;

      // Right leg
      legR.hip.rotation.x = -sR * hipAmp;
      legR.knee.rotation.x = Math.max(0.06, (cR * 0.5 + 0.5) * (isRun ? 1.15 : 0.68));
      legR.ankle.rotation.x = sR * (isRun ? 0.34 : 0.22) - legR.knee.rotation.x * 0.28;

      // Arms counter-swing with realistic bent elbows
      const armAmp = isRun ? 0.65 : 0.34;
      armL.shoulder.rotation.x = s * armAmp;
      armL.shoulder.rotation.z = lerp(armL.shoulder.rotation.z, isRun ? 0.14 : 0.08, k);
      armL.elbow.rotation.x = isRun
        ? -1.15 + s * 0.25
        : -0.22 - Math.max(0, -s) * 0.35;

      armR.shoulder.rotation.x = sR * armAmp;
      armR.shoulder.rotation.z = lerp(armR.shoulder.rotation.z, isRun ? -0.14 : -0.08, k);
      armR.elbow.rotation.x = isRun
        ? -1.15 + sR * 0.25
        : -0.22 - Math.max(0, -sR) * 0.35;

      // Subtle secondary motion on slung rifle, coat hem, fringes, and bandana
      riflePivot.rotation.x = lerp(riflePivot.rotation.x, Math.abs(c) * (isRun ? 0.12 : 0.045), k);
      skirtPivot.rotation.x = lerp(skirtPivot.rotation.x, isRun ? 0.14 : 0.04, k);
      skirtPivot.rotation.z = lerp(skirtPivot.rotation.z, -s * (isRun ? 0.08 : 0.03), k);
      chestFringePivot.rotation.x = lerp(chestFringePivot.rotation.x, isRun ? 0.22 : 0.08, k);
      bandanaTailPivot.rotation.x = lerp(bandanaTailPivot.rotation.x, isRun ? 0.32 : 0.1 + Math.abs(s) * 0.06, k);
    } else {
      // Relaxed, alive human idle with gentle breathing & subtle weight shift
      idleTime += dt;
      const breathe = Math.sin(idleTime * 1.65);
      const sway = Math.sin(idleTime * 0.7);

      pelvis.position.y = lerp(pelvis.position.y, 0.96 + breathe * 0.004, k);
      pelvis.rotation.z = lerp(pelvis.rotation.z, sway * 0.018, k * 0.5);
      pelvis.rotation.y = lerp(pelvis.rotation.y, 0, k);

      spine.rotation.x = lerp(spine.rotation.x, 0.015 + breathe * 0.012, k);
      spine.rotation.y = lerp(spine.rotation.y, sway * 0.025, k * 0.5);
      chest.rotation.x = lerp(chest.rotation.x, breathe * 0.016, k);
      chest.rotation.y = lerp(chest.rotation.y, 0, k);

      // Gentle observant head look-around
      neck.rotation.y = lerp(neck.rotation.y, Math.sin(idleTime * 0.52) * 0.09, k * 0.4);
      head.rotation.x = lerp(head.rotation.x, -0.02 + breathe * 0.01, k);

      // Relaxed natural stance (tiny knee softness)
      legL.hip.rotation.x = lerp(legL.hip.rotation.x, -0.03, k);
      legL.knee.rotation.x = lerp(legL.knee.rotation.x, 0.06, k);
      legL.ankle.rotation.x = lerp(legL.ankle.rotation.x, -0.03, k);

      legR.hip.rotation.x = lerp(legR.hip.rotation.x, 0.02, k);
      legR.knee.rotation.x = lerp(legR.knee.rotation.x, 0.03, k);
      legR.ankle.rotation.x = lerp(legR.ankle.rotation.x, -0.04, k);

      // Arms hang naturally with slight relaxed elbow bend
      armL.shoulder.rotation.x = lerp(armL.shoulder.rotation.x, 0.04 + breathe * 0.012, k);
      armL.shoulder.rotation.z = lerp(armL.shoulder.rotation.z, 0.09 + breathe * 0.008, k);
      armL.elbow.rotation.x = lerp(armL.elbow.rotation.x, -0.22, k);

      armR.shoulder.rotation.x = lerp(armR.shoulder.rotation.x, -0.02 + breathe * 0.012, k);
      armR.shoulder.rotation.z = lerp(armR.shoulder.rotation.z, -0.09 - breathe * 0.008, k);
      armR.elbow.rotation.x = lerp(armR.elbow.rotation.x, -0.2, k);

      riflePivot.rotation.x = lerp(riflePivot.rotation.x, 0, k);
      skirtPivot.rotation.x = lerp(skirtPivot.rotation.x, 0, k);
      skirtPivot.rotation.z = lerp(skirtPivot.rotation.z, 0, k);
      chestFringePivot.rotation.x = lerp(chestFringePivot.rotation.x, 0, k);
      bandanaTailPivot.rotation.x = lerp(bandanaTailPivot.rotation.x, Math.max(0, breathe * 0.04), k);
    }
  }

  return {
    root,
    updateAnimation,
    setShadowHeightOffset(heightAboveGround) {
      const s = THREE.MathUtils.clamp(1 - heightAboveGround * 0.25, 0.45, 1);
      contactShadow.scale.set(s, s, 1);
      contactShadow.position.y = -heightAboveGround + 0.015;
      shadowMat.opacity = 0.3 * s;
    },
  };
}
