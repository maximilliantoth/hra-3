import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  createSandGravelTextures,
  createRoadGravelPBR,
  createWoodPlankPBR,
  createStonePBR,
  createRoofPBR,
  createStripedAwningPBR,
  createCanvasFabricPBR,
  createDesertRockPBR,
  createCactusPBR,
  createMetalPBR,
  createMeadowGrassPBR,
  createForestFloorPBR,
  createAlpineGranitePBR,
  createTreeBarkPBR,
  createPineFoliagePBR,
  createLeafCanopyPBR,
  createWaterRippleNormal,
} from './textures.js?v=37';
import { createClothSimulation } from './cloth.js?v=34';

function makePBRMaterial(pbr, extra = {}) {
  const matParams = {
    map: pbr.map,
    normalMap: pbr.normalMap,
    roughnessMap: pbr.roughnessMap,
    roughness: 1.0,
    metalness: 0.0,
    ...extra,
  };
  if (pbr.aoMap) {
    matParams.aoMap = pbr.aoMap;
    matParams.aoMapIntensity = extra.aoMapIntensity ?? 0.65;
  }
  return new THREE.MeshStandardMaterial(matParams);
}

function addBox(parent, w, h, d, mat, x, y, z, shadow = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = shadow;
  mesh.receiveShadow = shadow;
  parent.add(mesh);
  return mesh;
}

function buildWindow(parent, w, h, x, y, z, trimMat, glassMat, shutterMat = null, barred = false) {
  const g = new THREE.Group();
  g.position.set(x, y, z);

  // Outer frame
  addBox(g, w + 0.16, h + 0.16, 0.1, trimMat, 0, 0, 0, false);
  // Sill
  addBox(g, w + 0.28, 0.1, 0.18, trimMat, 0, -h / 2 - 0.08, 0.05, false);
  // Glass pane
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glassMat);
  glass.position.z = 0.055;
  g.add(glass);

  // Mullions (cross)
  addBox(g, 0.06, h, 0.03, trimMat, 0, 0, 0.065, false);
  addBox(g, w, 0.06, 0.03, trimMat, 0, 0, 0.065, false);

  if (shutterMat) {
    addBox(g, w * 0.42, h + 0.04, 0.05, shutterMat, -(w / 2 + w * 0.24), 0, 0.04, false);
    addBox(g, w * 0.42, h + 0.04, 0.05, shutterMat, w / 2 + w * 0.24, 0, 0.04, false);
  }

  if (barred) {
    const barMat = new THREE.MeshStandardMaterial({ color: 0x262423, roughness: 0.55, metalness: 0.7 });
    for (let i = -2; i <= 2; i++) {
      addBox(g, 0.04, h, 0.04, barMat, i * (w * 0.18), 0, 0.08, false);
    }
  }

  parent.add(g);
}

function addBalconyRailing(parent, width, depth, y, zFront, mat) {
  const railH = 0.92;
  // Top & bottom rails
  addBox(parent, width, 0.08, 0.09, mat, 0, y + railH, zFront, true);
  addBox(parent, width, 0.07, 0.08, mat, 0, y + 0.18, zFront, false);

  // Side rails
  const sideZ = zFront - depth / 2;
  addBox(parent, 0.09, 0.08, depth, mat, -width / 2, y + railH, sideZ, false);
  addBox(parent, 0.09, 0.08, depth, mat, width / 2, y + railH, sideZ, false);

  // Front balusters
  const count = Math.max(4, Math.floor(width / 0.55));
  for (let i = 0; i <= count; i++) {
    const px = -width / 2 + (i / count) * width;
    const thick = i === 0 || i === count ? 0.11 : 0.06;
    addBox(parent, thick, railH, thick, mat, px, y + railH / 2, zFront, false);
  }

  // Side balusters
  const sideCount = Math.max(2, Math.floor(depth / 0.6));
  for (let i = 1; i < sideCount; i++) {
    const pz = zFront - (i / sideCount) * depth;
    addBox(parent, 0.06, railH, 0.06, mat, -width / 2, y + railH / 2, pz, false);
    addBox(parent, 0.06, railH, 0.06, mat, width / 2, y + railH / 2, pz, false);
  }
}

function addBarrel(parent, x, y, z, woodMat, hoopMat) {
  const group = new THREE.Group();
  group.position.set(x, y + 0.45, z);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.25, 0.9, 12), woodMat);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);
  [-0.28, 0.28].forEach((hy) => {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.268, 0.018, 6, 14), hoopMat);
    hoop.rotation.x = Math.PI / 2;
    hoop.position.y = hy;
    group.add(hoop);
  });
  parent.add(group);
}

function addCrate(parent, x, y, z, s, mat, rotY = 0) {
  const crate = new THREE.Mesh(new THREE.BoxGeometry(s, s * 0.85, s), mat);
  crate.position.set(x, y + s * 0.425, z);
  crate.rotation.y = rotY;
  crate.castShadow = true;
  crate.receiveShadow = true;
  parent.add(crate);
}

function addHitchingRail(parent, x, z, width, mat, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  addBox(g, 0.14, 1.15, 0.14, mat, -width / 2, 0.575, 0, true);
  addBox(g, 0.14, 1.15, 0.14, mat, width / 2, 0.575, 0, true);
  addBox(g, width + 0.3, 0.1, 0.1, mat, 0, 1.0, 0, true);
  parent.add(g);
}

function addLantern(parent, x, y, z, glowMat, darkMat, lanternLights, withLight = false) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  addBox(g, 0.22, 0.05, 0.22, darkMat, 0, 0.18, 0, false);
  addBox(g, 0.18, 0.05, 0.18, darkMat, 0, -0.18, 0, false);
  const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.28, 0.14), glowMat);
  g.add(bulb);
  if (withLight) {
    const light = new THREE.PointLight(0xffb457, 6.5, 11, 1.8);
    light.position.set(0, -0.05, 0.15);
    g.add(light);
    lanternLights.push({ light, baseIntensity: 6.5, phase: Math.random() * Math.PI * 2 });
  }
  parent.add(g);
}

function addLanternPost(parent, x, z, woodMat, darkMat, glowMat, lanternLights) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  addBox(g, 0.16, 3.6, 0.16, woodMat, 0, 1.8, 0, true);
  addBox(g, 0.65, 0.1, 0.1, darkMat, 0.32, 3.35, 0, false);
  addLantern(g, 0.62, 3.08, 0, glowMat, darkMat, lanternLights, true);
  parent.add(g);
}

function addCactus(parent, x, z, scale = 1, mat) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.scale.setScalar(scale);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.29, 3.6, 9), mat);
  trunk.position.y = 1.8;
  trunk.castShadow = true;
  g.add(trunk);
  const topCap = new THREE.Mesh(new THREE.SphereGeometry(0.24, 9, 8), mat);
  topCap.position.y = 3.6;
  g.add(topCap);

  // Left arm
  const arm1 = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 1.2, 8), mat);
  arm1.position.set(-0.52, 2.05, 0);
  arm1.rotation.z = Math.PI / 2;
  arm1.castShadow = true;
  g.add(arm1);
  const arm1Up = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.17, 1.3, 8), mat);
  arm1Up.position.set(-0.98, 2.65, 0);
  arm1Up.castShadow = true;
  g.add(arm1Up);
  const cap1 = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), mat);
  cap1.position.set(-0.98, 3.3, 0);
  g.add(cap1);

  // Right arm
  const arm2 = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.95, 8), mat);
  arm2.position.set(0.45, 1.55, 0);
  arm2.rotation.z = Math.PI / 2;
  arm2.castShadow = true;
  g.add(arm2);
  const arm2Up = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 1.05, 8), mat);
  arm2Up.position.set(0.86, 2.05, 0);
  arm2Up.castShadow = true;
  g.add(arm2Up);
  const cap2 = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), mat);
  cap2.position.set(0.86, 2.57, 0);
  g.add(cap2);

  parent.add(g);
}

function addPrairieWagon(parent, x, z, rotY, woodMat, canvasMat, wheelMat) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;

  // Wagon bed
  addBox(g, 2.1, 0.65, 4.4, woodMat, 0, 1.15, 0, true);
  // Canvas arched cover
  const cover = new THREE.Mesh(
    new THREE.CylinderGeometry(1.12, 1.12, 4.3, 14, 1, false, 0, Math.PI),
    canvasMat
  );
  cover.rotation.z = Math.PI / 2;
  cover.rotation.y = Math.PI / 2;
  cover.position.y = 1.48;
  cover.castShadow = true;
  cover.receiveShadow = true;
  g.add(cover);

  // 4 wooden spoked wheels
  const wheelPositions = [
    [-1.18, 0.62, 1.35],
    [1.18, 0.62, 1.35],
    [-1.18, 0.72, -1.35],
    [1.18, 0.72, -1.35],
  ];
  wheelPositions.forEach(([wx, wy, wz]) => {
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(wy, 0.06, 7, 16), wheelMat);
    wheel.position.set(wx, wy, wz);
    wheel.rotation.y = Math.PI / 2;
    wheel.castShadow = true;
    g.add(wheel);
    for (let s = 0; s < 4; s++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.05, wy * 2, 0.05), wheelMat);
      spoke.position.set(wx, wy, wz);
      spoke.rotation.x = (s * Math.PI) / 4;
      g.add(spoke);
    }
  });

  // Tongue pole
  const pole = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 2.2), woodMat);
  pole.position.set(0, 0.75, 3.0);
  pole.rotation.x = 0.08;
  g.add(pole);

  parent.add(g);
}

function addDesertRock(parent, x, z, sx, sy, sz, mat) {
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), mat);
  rock.scale.set(sx, sy, sz);
  rock.position.set(x, sy * 0.45, z);
  rock.rotation.set(Math.random() * 0.4, Math.random() * Math.PI, Math.random() * 0.4);
  rock.castShadow = true;
  rock.receiveShadow = true;
  parent.add(rock);
}

function createWesternBuilding(config, shared) {
  const {
    name,
    subtitle,
    x,
    z,
    rotY = 0,
    width = 9.5,
    depth = 7.5,
    floors = 3,
    floorHeight = 3.25,
    wallHex = '#8f6b49',
    trimHex = '#4a311f',
    shutterHex = '#465448',
    roofHex = '#4c3525',
    porchDepth = 2.6,
    falseFrontStyle = 'flat', // 'flat', 'stepped', 'gable', 'cornice', 'saloon'
    hasSecondBalcony = true,
    hasSideStairs = false,
    hasAwning = false,
    awningColors = ['#8c3728', '#e8d7b6'],
    hasHoist = false,
    hasChimney = true,
    isStone = false,
    isSaloon = false,
    barredGround = false,
    signTitle = '',
    signSub = '',
    seed = 1,
  } = config;

  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = rotY;

  const totalH = floors * floorHeight;

  const wallPBR = isStone
    ? createStonePBR(wallHex, seed)
    : createWoodPlankPBR(wallHex, seed, false, Math.max(1, width / 5), Math.max(1, totalH / 4.5));
  const wallMat = makePBRMaterial(wallPBR, {
    normalScale: new THREE.Vector2(isStone ? 1.15 : 0.85, isStone ? 1.15 : 0.85),
    metalness: 0.02,
  });
  const sideWallPBR = isStone
    ? createStonePBR(wallHex, seed + 5)
    : createWoodPlankPBR(wallHex, seed + 5, false, Math.max(1, depth / 5), Math.max(1, totalH / 4.5));
  const sideWallMat = makePBRMaterial(sideWallPBR, {
    normalScale: new THREE.Vector2(isStone ? 1.1 : 0.85, isStone ? 1.1 : 0.85),
  });
  const trimMat = makePBRMaterial(createWoodPlankPBR(trimHex, seed + 11, true, 1, 1), {
    normalScale: new THREE.Vector2(0.75, 0.75),
  });
  const shutterMat = makePBRMaterial(createWoodPlankPBR(shutterHex, seed + 15, true, 1, 1), {
    normalScale: new THREE.Vector2(0.65, 0.65),
  });
  const roofMat = makePBRMaterial(createRoofPBR(roofHex, seed + 19), {
    normalScale: new THREE.Vector2(1.05, 1.05),
    aoMapIntensity: 0.75,
  });

  // Main building volume (local +Z is the street-facing front!)
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(width, totalH, depth),
    [sideWallMat, sideWallMat, roofMat, roofMat, wallMat, sideWallMat]
  );
  body.position.set(0, totalH / 2 + 0.2, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Subtle stone/timber foundation skirt
  addBox(group, width + 0.2, 0.38, depth + 0.2, shared.foundationMat, 0, 0.19, 0, true);

  // Corner vertical trim boards
  const halfW = width / 2;
  const halfD = depth / 2;
  [
    [-halfW, halfD],
    [halfW, halfD],
    [-halfW, -halfD],
    [halfW, -halfD],
  ].forEach(([cx, cz]) => {
    addBox(group, 0.24, totalH + 0.2, 0.24, trimMat, cx, totalH / 2 + 0.2, cz, true);
  });

  // Horizontal floor divider cornices
  for (let f = 1; f < floors; f++) {
    const fy = f * floorHeight + 0.2;
    addBox(group, width + 0.28, 0.16, depth + 0.22, trimMat, 0, fy, 0, false);
  }

  // Front facade roofline / false front variation
  const topY = totalH + 0.2;
  if (falseFrontStyle === 'stepped') {
    addBox(group, width + 0.2, 1.3, 0.38, wallMat, 0, topY + 0.65, halfD - 0.12, true);
    addBox(group, width * 0.62, 1.0, 0.4, wallMat, 0, topY + 1.65, halfD - 0.12, true);
    addBox(group, width + 0.45, 0.24, 0.65, trimMat, 0, topY + 1.3, halfD - 0.05, true);
    addBox(group, width * 0.66, 0.24, 0.65, trimMat, 0, topY + 2.15, halfD - 0.05, true);
  } else if (falseFrontStyle === 'gable') {
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-halfW - 0.1, 0);
    gableShape.lineTo(0, 2.3);
    gableShape.lineTo(halfW + 0.1, 0);
    gableShape.closePath();
    const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth, bevelEnabled: false });
    const gableMesh = new THREE.Mesh(gableGeo, wallMat);
    gableMesh.position.set(0, topY, -halfD);
    gableMesh.castShadow = true;
    gableMesh.receiveShadow = true;
    group.add(gableMesh);

    // Pitched roof slopes
    const slopeLen = Math.hypot(halfW + 0.55, 2.35);
    const slopeAngle = Math.atan2(2.35, halfW + 0.55);
    const leftSlope = addBox(group, slopeLen, 0.22, depth + 0.8, roofMat, -(halfW + 0.55) / 2, topY + 1.22, 0, true);
    leftSlope.rotation.z = slopeAngle;
    const rightSlope = addBox(group, slopeLen, 0.22, depth + 0.8, roofMat, (halfW + 0.55) / 2, topY + 1.22, 0, true);
    rightSlope.rotation.z = -slopeAngle;
  } else if (falseFrontStyle === 'cornice') {
    addBox(group, width + 0.35, 1.15, 0.4, wallMat, 0, topY + 0.55, halfD - 0.14, true);
    addBox(group, width + 0.75, 0.34, 0.85, trimMat, 0, topY + 1.18, halfD, true);
    const tri = new THREE.Shape();
    tri.moveTo(-width * 0.36, 0);
    tri.lineTo(0, 1.25);
    tri.lineTo(width * 0.36, 0);
    tri.closePath();
    const pediment = new THREE.Mesh(
      new THREE.ExtrudeGeometry(tri, { depth: 0.46, bevelEnabled: false }),
      trimMat
    );
    pediment.position.set(0, topY + 1.32, halfD - 0.28);
    pediment.castShadow = true;
    group.add(pediment);
  } else if (falseFrontStyle === 'saloon') {
    // Grand iconic saloon crown
    addBox(group, width + 0.4, 1.9, 0.45, wallMat, 0, topY + 0.95, halfD - 0.14, true);
    addBox(group, width * 0.76, 1.2, 0.48, trimMat, 0, topY + 2.15, halfD - 0.14, true);
    const arch = new THREE.Mesh(new THREE.CylinderGeometry(width * 0.24, width * 0.24, 0.48, 16, 1, false, 0, Math.PI), trimMat);
    arch.rotation.z = Math.PI / 2;
    arch.rotation.y = Math.PI / 2;
    arch.position.set(0, topY + 2.55, halfD + 0.1);
    group.add(arch);
    addBox(group, width + 0.8, 0.28, 0.8, trimMat, 0, topY + 1.88, halfD, true);
  } else {
    // Classic flat parapet false front
    addBox(group, width + 0.25, 1.45, 0.38, wallMat, 0, topY + 0.72, halfD - 0.12, true);
    addBox(group, width + 0.55, 0.28, 0.72, trimMat, 0, topY + 1.5, halfD - 0.04, true);
  }

  // Slight rear sloped roof behind false front (when not gable)
  if (falseFrontStyle !== 'gable') {
    const backRoof = addBox(group, width + 0.4, 0.25, depth + 0.4, roofMat, 0, topY + 0.28, -0.05, true);
    backRoof.rotation.x = 0.06;
  }

  // Chimney on some buildings
  if (hasChimney) {
    const chimX = seed % 2 === 0 ? halfW - 1.1 : -halfW + 1.1;
    addBox(group, 0.85, 2.3, 0.85, shared.chimneyMat, chimX, topY + 1.1, -halfD + 1.2, true);
    addBox(group, 1.05, 0.18, 1.05, trimMat, chimX, topY + 2.28, -halfD + 1.2, false);
  }

  // Raised wooden porch / boardwalk deck in front
  const porchH = 0.34;
  const porchDeck = addBox(
    group,
    width + 0.6,
    porchH,
    porchDepth,
    shared.porchDeckMat,
    0,
    porchH / 2,
    halfD + porchDepth / 2,
    true
  );
  porchDeck.receiveShadow = true;

  // Front steps from sand/street onto boardwalk
  addBox(group, 3.2, porchH * 0.5, 0.48, shared.porchDeckMat, 0, porchH * 0.25, halfD + porchDepth + 0.24, true);

  const cosY = Math.cos(rotY);
  const sinY = Math.sin(rotY);
  const extraColliders = [];
  function pushLocalCollider(lx, lz, cw, cd, maxY) {
    const wx = x + lx * cosY + lz * sinY;
    const wz = z - lx * sinY + lz * cosY;
    const extX = (cw * Math.abs(cosY) + cd * Math.abs(sinY)) / 2;
    const extZ = (cw * Math.abs(sinY) + cd * Math.abs(cosY)) / 2;
    extraColliders.push({
      minX: wx - extX,
      maxX: wx + extX,
      minZ: wz - extZ,
      maxZ: wz + extZ,
      maxY,
    });
  }

  // Porch posts & covered roof overhang
  const porchRoofY = floorHeight + 0.3;
  const postCount = width > 10.5 ? 5 : 4;
  for (let i = 0; i < postCount; i++) {
    const px = -halfW + 0.18 + (i / (postCount - 1)) * (width - 0.36);
    const pz = halfD + porchDepth - 0.22;
    addBox(group, 0.22, porchRoofY - porchH, 0.22, trimMat, px, porchH + (porchRoofY - porchH) / 2, pz, true);
    pushLocalCollider(px, pz, 0.26, 0.26, porchRoofY);
  }

  // Porch roof (solid timber roof or striped awning)
  if (hasAwning) {
    const awningMat = makePBRMaterial(createStripedAwningPBR(awningColors[0], awningColors[1]), {
      normalScale: new THREE.Vector2(0.6, 0.6),
      side: THREE.DoubleSide,
    });
    const awning = addBox(group, width + 0.4, 0.1, porchDepth + 0.5, awningMat, 0, porchRoofY + 0.15, halfD + porchDepth / 2 + 0.1, true);
    awning.rotation.x = 0.26;
  } else {
    const pRoof = addBox(group, width + 0.55, 0.2, porchDepth + 0.45, roofMat, 0, porchRoofY + 0.08, halfD + porchDepth / 2 + 0.08, true);
    pRoof.rotation.x = 0.08;
  }

  // Second-floor balcony railing (classic multi-story Western look!)
  if (hasSecondBalcony && !hasAwning) {
    addBalconyRailing(group, width + 0.1, porchDepth - 0.2, porchRoofY + 0.15, halfD + porchDepth - 0.22, trimMat);
  }

  // Ground-floor door
  let batwingDoors = null;
  if (isSaloon) {
    // Dark recessed doorway interior glow
    addBox(group, 2.3, 2.65, 0.18, trimMat, 0, porchH + 1.32, halfD + 0.02, false);
    const doorGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9, 2.45),
      new THREE.MeshBasicMaterial({ color: 0x3b210e })
    );
    doorGlow.position.set(0, porchH + 1.25, halfD + 0.03);
    group.add(doorGlow);

    // Warm interior light bar seen through top of saloon batwing doors
    const warmBackdropMat = shared.windowWarmMat.clone();
    shared.registerWarmWindow(warmBackdropMat, true);
    const warmBackdrop = new THREE.Mesh(
      new THREE.PlaneGeometry(1.8, 0.95),
      warmBackdropMat
    );
    warmBackdrop.position.set(0, porchH + 1.95, halfD + 0.035);
    group.add(warmBackdrop);

    // Iconic swinging batwing doors!
    const doorWoodMat = makePBRMaterial(createWoodPlankPBR('#6e3c1f', seed + 29, true, 1, 1), {
      normalScale: new THREE.Vector2(0.75, 0.75),
    });
    const leftPivot = new THREE.Group();
    leftPivot.position.set(-0.92, porchH + 1.02, halfD + 0.14);
    const leftLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.35, 0.07), doorWoodMat);
    leftLeaf.position.x = 0.43;
    leftLeaf.castShadow = true;
    leftPivot.add(leftLeaf);

    const rightPivot = new THREE.Group();
    rightPivot.position.set(0.92, porchH + 1.02, halfD + 0.14);
    const rightLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.35, 0.07), doorWoodMat);
    rightLeaf.position.x = -0.43;
    rightLeaf.castShadow = true;
    rightPivot.add(rightLeaf);

    group.add(leftPivot, rightPivot);
    batwingDoors = { leftPivot, rightPivot, swing: 0, vel: 0 };
  } else {
    // Solid paneled wooden entrance door
    addBox(group, 1.5, 2.45, 0.14, trimMat, 0, porchH + 1.22, halfD + 0.02, false);
    const doorMat = makePBRMaterial(createWoodPlankPBR('#452815', seed + 31, true, 1, 1), {
      normalScale: new THREE.Vector2(0.8, 0.8),
    });
    addBox(group, 1.22, 2.26, 0.16, doorMat, 0, porchH + 1.15, halfD + 0.04, false);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), shared.brassMat);
    knob.position.set(0.42, porchH + 1.05, halfD + 0.15);
    group.add(knob);
  }

  // Front windows across all 3 floors
  const cols = width >= 11 ? 4 : 3;
  for (let f = 0; f < floors; f++) {
    const wy = porchH + f * floorHeight + 1.62;
    for (let c = 0; c < cols; c++) {
      const wx = -halfW + 1.6 + (c / Math.max(1, cols - 1)) * (width - 3.2);
      // Skip center ground-floor slot where the entrance door sits
      if (f === 0 && Math.abs(wx) < 1.35) continue;

      const isWarm = isSaloon && f === 0 ? true : (seed + f * 3 + c * 7) % 3 !== 0;
      const glassMat = isWarm ? shared.windowWarmMat.clone() : shared.windowDarkMat;
      if (isWarm) shared.registerWarmWindow(glassMat, isSaloon && f === 0);
      const winW = isSaloon && f === 0 ? 1.55 : 1.05;
      const winH = isSaloon && f === 0 ? 1.85 : 1.48;
      buildWindow(
        group,
        winW,
        winH,
        wx,
        wy,
        halfD + 0.02,
        trimMat,
        glassMat,
        isSaloon && f === 0 ? null : shutterMat,
        barredGround && f === 0
      );
    }
  }

  // Side windows for open-world 360-degree depth
  for (let f = 0; f < floors; f++) {
    const wy = porchH + f * floorHeight + 1.62;
    [-1, 1].forEach((side) => {
      const sideGroup = new THREE.Group();
      sideGroup.position.set(side * (halfW + 0.02), wy, 0);
      sideGroup.rotation.y = side * (Math.PI / 2);
      [-1.5, 1.5].forEach((sz, idx) => {
        if (hasSideStairs && side === 1 && f <= 1) return;
        const isWarmSide = (seed + f + idx) % 2 !== 0;
        const gMat = isWarmSide ? shared.windowWarmMat.clone() : shared.windowDarkMat;
        if (isWarmSide) shared.registerWarmWindow(gMat, isSaloon && f === 0);
        buildWindow(sideGroup, 0.95, 1.35, sz, 0, 0, trimMat, gMat, shutterMat, barredGround && f === 0);
      });
      group.add(sideGroup);
    });
  }

  // Optional 3rd-floor cargo hoist beam (General Store variation)
  if (hasHoist) {
    addBox(group, 0.24, 0.24, 2.2, trimMat, 0, topY - 0.15, halfD + 1.0, true);
    const rope = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 2.3, 6),
      new THREE.MeshStandardMaterial({ color: 0xb7996e, roughness: 0.95 })
    );
    rope.position.set(0, topY - 1.3, halfD + 1.95);
    group.add(rope);
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 6, 10), shared.ironMat);
    hook.position.set(0, topY - 2.48, halfD + 1.95);
    group.add(hook);
  }

  // Optional external wooden side staircase (Penzión / Workshop variation)
  if (hasSideStairs) {
    const steps = 11;
    for (let i = 0; i < steps; i++) {
      const sy = porchH + (i + 1) * (floorHeight / steps);
      const sz = -halfD + 0.8 + i * 0.45;
      addBox(group, 1.15, 0.16, 0.42, shared.porchDeckMat, halfW + 0.62, sy, sz, true);
    }
    // Side landing at 2nd floor
    addBox(group, 1.25, 0.18, 2.2, shared.porchDeckMat, halfW + 0.66, porchH + floorHeight, halfD - 1.0, true);
    // Support posts under landing
    addBox(group, 0.16, porchH + floorHeight, 0.16, trimMat, halfW + 1.18, (porchH + floorHeight) / 2, halfD - 0.1, true);
    addBox(group, 0.16, porchH + floorHeight, 0.16, trimMat, halfW + 1.18, (porchH + floorHeight) / 2, halfD - 1.95, true);
    pushLocalCollider(halfW + 1.18, halfD - 0.1, 0.22, 0.22, porchH + floorHeight);
    pushLocalCollider(halfW + 1.18, halfD - 1.95, 0.22, 0.22, porchH + floorHeight);
    // Block walking underneath the stair footprint
    pushLocalCollider(halfW + 0.62, 0.0, 1.15, depth - 1.4, porchH + floorHeight * 0.65);
    // Diagonal rail stringer
    const railLen = Math.hypot(steps * 0.45, floorHeight);
    const railAngle = Math.atan2(floorHeight, steps * 0.45);
    const sRail = addBox(group, 0.09, 0.09, railLen, trimMat, halfW + 1.15, porchH + floorHeight * 0.5 + 0.85, -halfD + 0.8 + steps * 0.225, false);
    sRail.rotation.x = -railAngle;
  }

  // Painted Western signboards removed per user request

  // Warm porch lanterns flanking the doorway
  addLantern(group, -1.65, porchH + 2.35, halfD + 0.35, shared.lanternGlowMat, shared.ironMat, shared.lanternLights, isSaloon);
  addLantern(group, 1.65, porchH + 2.35, halfD + 0.35, shared.lanternGlowMat, shared.ironMat, shared.lanternLights, isSaloon);

  // Subtle porch clutter (barrels & crates unique per building)
  if (seed % 2 === 1) {
    addBarrel(group, -halfW + 0.9, porchH, halfD + 0.75, shared.barrelMat, shared.ironMat);
    addCrate(group, halfW - 1.0, porchH, halfD + 0.78, 0.78, shared.crateMat, 0.18);
    pushLocalCollider(-halfW + 0.9, halfD + 0.75, 0.56, 0.56, porchH + 0.9);
    pushLocalCollider(halfW - 1.0, halfD + 0.78, 0.78, 0.78, porchH + 0.68);
  } else {
    addCrate(group, -halfW + 1.0, porchH, halfD + 0.8, 0.74, shared.crateMat, -0.14);
    addBarrel(group, halfW - 0.85, porchH, halfD + 0.75, shared.barrelMat, shared.ironMat);
    addBarrel(group, halfW - 1.52, porchH, halfD + 0.82, shared.barrelMat, shared.ironMat);
    pushLocalCollider(-halfW + 1.0, halfD + 0.8, 0.74, 0.74, porchH + 0.64);
    pushLocalCollider(halfW - 0.85, halfD + 0.75, 0.56, 0.56, porchH + 0.9);
    pushLocalCollider(halfW - 1.52, halfD + 0.82, 0.56, 0.56, porchH + 0.9);
  }

  // Hitching rail out front in the dusty gravel street
  const railZ = halfD + porchDepth + 1.85;
  addHitchingRail(group, isSaloon ? -2.6 : 0, railZ, isSaloon ? 3.8 : 3.2, shared.railMat);
  pushLocalCollider(isSaloon ? -2.6 : 0, railZ, isSaloon ? 4.0 : 3.4, 0.22, 1.08);
  if (isSaloon) {
    addHitchingRail(group, 2.8, railZ, 3.6, shared.railMat);
    pushLocalCollider(2.8, railZ, 3.8, 0.22, 1.08);
  }

  // Compute world-space collision box for main building body
  const cos = Math.abs(Math.cos(rotY));
  const sin = Math.abs(Math.sin(rotY));
  const extX = (width * cos + depth * sin) / 2;
  const extZ = (width * sin + depth * cos) / 2;
  const collider = {
    minX: x - extX,
    maxX: x + extX,
    minZ: z - extZ,
    maxZ: z + extZ,
    maxY: totalH + 0.5,
  };

  // Compute world-space porch walkable platform
  const porchCenterLocalZ = halfD + porchDepth / 2;
  const pWorldX = x + Math.sin(rotY) * porchCenterLocalZ;
  const pWorldZ = z + Math.cos(rotY) * porchCenterLocalZ;
  const pExtX = ((width + 0.6) * cos + porchDepth * sin) / 2;
  const pExtZ = ((width + 0.6) * sin + porchDepth * cos) / 2;
  const walkable = {
    minX: pWorldX - pExtX,
    maxX: pWorldX + pExtX,
    minZ: pWorldZ - pExtZ,
    maxZ: pWorldZ + pExtZ,
    y: porchH,
  };

  // Front doorway world position (for batwing doors & HUD banner)
  const frontWorldX = x + Math.sin(rotY) * (halfD + porchDepth + 2.0);
  const frontWorldZ = z + Math.cos(rotY) * (halfD + porchDepth + 2.0);

  return {
    group,
    collider,
    extraColliders,
    walkable,
    batwingDoors,
    doorWorld: new THREE.Vector3(x + Math.sin(rotY) * (halfD + 0.6), 0, z + Math.cos(rotY) * (halfD + 0.6)),
    location: {
      name,
      subtitle,
      x: frontWorldX,
      z: frontWorldZ,
      radius: 10.5,
    },
  };
}

// --- Iconic Small Frontier Western Wooden Church ---
function createWesternChurch(cfg, shared) {
  const {
    x = 15.6,
    z = -40.8,
    rotY = 0,
    width = 6.2,
    depth = 9.0,
    wallH = 4.6,
    porchDepth = 2.0,
  } = cfg;

  const group = new THREE.Group();
  group.name = 'WesternChurch';
  group.position.set(x, 0, z);
  group.rotation.y = rotY;

  const halfW = width * 0.5;
  const halfD = depth * 0.5;
  const porchH = 0.34;
  const wallCenterY = porchH + wallH * 0.5;

  // Classic sun-bleached whitewashed timber planks
  const whiteWallMat = makePBRMaterial(createWoodPlankPBR('#e6dcc6', 701, true, 3, 2), {
    normalScale: new THREE.Vector2(0.82, 0.82),
    roughness: 0.94,
  });
  const whiteTrimMat = makePBRMaterial(createWoodPlankPBR('#d8ccb2', 702, false, 2, 1), {
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughness: 0.9,
  });
  const darkTrimMat = makePBRMaterial(createWoodPlankPBR('#5a3b24', 703, true, 1, 2), {
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughness: 0.88,
  });
  const doorWoodMat = makePBRMaterial(createWoodPlankPBR('#4f311c', 704, true, 1, 2), {
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughness: 0.82,
  });
  const roofMat = makePBRMaterial(createRoofPBR('#3d3028', 705, 3, 2), {
    normalScale: new THREE.Vector2(1.05, 1.05),
    roughness: 0.92,
  });
  const plinthMat = makePBRMaterial(createStonePBR('#9e8568', 706, 3, 1), {
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughness: 0.95,
  });
  const brassBellMat = new THREE.MeshStandardMaterial({
    color: 0xc29848,
    metalness: 0.86,
    roughness: 0.32,
  });
  const crossWoodMat = makePBRMaterial(createWoodPlankPBR('#f0e8d4', 707, true, 1, 1), {
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.78,
  });

  // Stone foundation plinth under nave
  addBox(group, width + 0.24, porchH + 0.08, depth + 0.24, plinthMat, 0, (porchH + 0.08) * 0.5, 0, true);

  // Main whitewashed wooden nave
  addBox(group, width, wallH, depth, whiteWallMat, 0, wallCenterY, 0, true);

  // Vertical corner pilasters & board-and-batten accent ribs
  const cornerPosts = [
    [-halfW, -halfD],
    [halfW, -halfD],
    [-halfW, halfD],
    [halfW, halfD],
  ];
  cornerPosts.forEach(([px, pz]) => {
    addBox(group, 0.22, wallH + 0.08, 0.22, whiteTrimMat, px, wallCenterY, pz, true);
  });

  // Subtle horizontal eaves trim band around nave top
  addBox(group, width + 0.28, 0.16, depth + 0.28, darkTrimMat, 0, porchH + wallH, 0, true);

  // Triangular front & rear gables using ExtrudeGeometry
  const roofPeakH = 2.65;
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-halfW, 0);
  gableShape.lineTo(halfW, 0);
  gableShape.lineTo(0, roofPeakH);
  gableShape.closePath();

  const gableGeo = new THREE.ExtrudeGeometry(gableShape, {
    depth: depth,
    bevelEnabled: false,
  });
  gableGeo.translate(0, 0, -halfD);
  const gableMesh = new THREE.Mesh(gableGeo, whiteWallMat);
  gableMesh.position.y = porchH + wallH;
  gableMesh.castShadow = true;
  gableMesh.receiveShadow = true;
  group.add(gableMesh);

  // Pitched shingle roof slopes with generous frontier eaves overhang
  const overhangX = 0.55;
  const overhangZ = 0.55;
  const slopeLen = Math.hypot(halfW + overhangX, roofPeakH * ((halfW + overhangX) / halfW));
  const roofAngle = Math.atan2(roofPeakH, halfW);
  const roofLenZ = depth + overhangZ * 2;
  const slopeThickness = 0.16;

  [-1, 1].forEach((side) => {
    const slope = new THREE.Mesh(
      new THREE.BoxGeometry(slopeLen, slopeThickness, roofLenZ),
      roofMat
    );
    const midX = side * (halfW + overhangX) * 0.5;
    const midY = porchH + wallH + roofPeakH - Math.abs(midX) * Math.tan(roofAngle) + 0.06;
    slope.position.set(midX, midY, 0);
    slope.rotation.z = -side * roofAngle;
    slope.castShadow = true;
    slope.receiveShadow = true;
    group.add(slope);

    // Dark timber fascia edge along front and back gable overhang
    [-1, 1].forEach((fz) => {
      const fascia = new THREE.Mesh(
        new THREE.BoxGeometry(slopeLen, 0.2, 0.12),
        darkTrimMat
      );
      fascia.position.set(midX, midY - 0.05, fz * (halfD + overhangZ));
      fascia.rotation.z = -side * roofAngle;
      fascia.castShadow = true;
      group.add(fascia);
    });
  });

  // Roof ridge cap beam
  addBox(group, 0.22, 0.18, roofLenZ + 0.06, darkTrimMat, 0, porchH + wallH + roofPeakH + 0.14, 0, true);

  // --- Front Porch & Wide Wooden Steps ---
  addBox(group, width + 0.1, porchH, porchDepth, shared.porchDeckMat, 0, porchH * 0.5, halfD + porchDepth * 0.5, true);
  // Two wide steps stepping down to the desert sand
  addBox(group, 2.8, porchH * 0.62, 0.42, shared.porchDeckMat, 0, porchH * 0.31, halfD + porchDepth + 0.2, true);
  addBox(group, 3.05, porchH * 0.3, 0.44, shared.porchDeckMat, 0, porchH * 0.15, halfD + porchDepth + 0.62, true);

  // Subtle porch canopy / awning supported by 4 wooden posts
  const canopyY = porchH + 2.9;
  const canopySlope = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.45, 0.12, porchDepth + 0.35),
    roofMat
  );
  canopySlope.position.set(0, canopyY, halfD + porchDepth * 0.5);
  canopySlope.rotation.x = 0.14;
  canopySlope.castShadow = true;
  canopySlope.receiveShadow = true;
  group.add(canopySlope);

  [-halfW + 0.18, -1.55, 1.55, halfW - 0.18].forEach((px) => {
    const postH = canopyY - porchH - 0.12;
    addBox(group, 0.16, postH, 0.16, whiteTrimMat, px, porchH + postH * 0.5, halfD + porchDepth - 0.14, true);
    // Decorative angled knee braces
    addBox(group, 0.1, 0.55, 0.1, darkTrimMat, px, canopyY - 0.42, halfD + porchDepth - 0.34, false).rotation.x = -0.65;
  });

  // Low front porch railings flanking the center entrance steps
  [-1, 1].forEach((side) => {
    const rx = side * 2.22;
    addBox(group, 1.48, 0.08, 0.1, whiteTrimMat, rx, porchH + 0.84, halfD + porchDepth - 0.14, true);
    addBox(group, 1.48, 0.07, 0.08, whiteTrimMat, rx, porchH + 0.18, halfD + porchDepth - 0.14, false);
    for (let b = -2; b <= 2; b++) {
      addBox(group, 0.06, 0.68, 0.06, whiteTrimMat, rx + b * 0.28, porchH + 0.51, halfD + porchDepth - 0.14, false);
    }
  });

  // --- Front Double Doors & Pointed/Arched Transom ---
  const doorW = 1.68;
  const doorH = 2.42;
  addBox(group, doorW + 0.24, doorH + 0.18, 0.14, darkTrimMat, 0, porchH + doorH * 0.5 + 0.06, halfD + 0.05, true);
  // Left and right paneled door leaves
  [-0.41, 0.41].forEach((dx) => {
    addBox(group, 0.78, doorH - 0.04, 0.08, doorWoodMat, dx, porchH + doorH * 0.5, halfD + 0.09, true);
    // Raised vertical panel framing
    addBox(group, 0.52, 0.9, 0.04, darkTrimMat, dx, porchH + 1.72, halfD + 0.12, false);
    addBox(group, 0.52, 0.82, 0.04, darkTrimMat, dx, porchH + 0.66, halfD + 0.12, false);
  });
  // Brass door handles
  [-0.1, 0.1].forEach((hx) => {
    const handle = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), brassBellMat);
    handle.position.set(hx, porchH + 1.12, halfD + 0.155);
    group.add(handle);
  });

  // Warm porch lanterns flanking the entrance
  addLantern(group, -1.22, porchH + 2.02, halfD + 0.3, shared.lanternGlowMat, shared.ironMat, shared.lanternLights, true);
  addLantern(group, 1.22, porchH + 2.02, halfD + 0.3, shared.lanternGlowMat, shared.ironMat, shared.lanternLights, false);

  // --- Tall Arched Frontier Windows (3 per side + 1 rear rose/arch window) ---
  function addChurchArchWindow(wx, wy, wz, rotYWin, winW = 0.92, winH = 1.95) {
    const wg = new THREE.Group();
    wg.position.set(wx, wy, wz);
    wg.rotation.y = rotYWin;

    const glassMat = shared.windowWarmMat.clone();
    shared.registerWarmWindow(glassMat, false);

    // Outer dark timber frame
    addBox(wg, winW + 0.22, winH + 0.14, 0.12, whiteTrimMat, 0, 0, 0, false);
    // Sill
    addBox(wg, winW + 0.32, 0.1, 0.18, darkTrimMat, 0, -winH * 0.5 - 0.05, 0.04, false);
    // Glowing pane
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(winW, winH), glassMat);
    pane.position.z = 0.068;
    wg.add(pane);
    // Rounded arch top frame & glowing semicircle pane
    const archGlass = new THREE.Mesh(new THREE.CircleGeometry(winW * 0.5, 16, 0, Math.PI), glassMat);
    archGlass.position.set(0, winH * 0.5, 0.069);
    wg.add(archGlass);
    const archFrame = new THREE.Mesh(
      new THREE.TorusGeometry(winW * 0.5 + 0.05, 0.065, 6, 16, Math.PI),
      whiteTrimMat
    );
    archFrame.position.set(0, winH * 0.5, 0.055);
    wg.add(archFrame);

    // Mullion crossbars
    addBox(wg, 0.055, winH + winW * 0.45, 0.04, darkTrimMat, 0, winW * 0.2, 0.08, false);
    addBox(wg, winW, 0.05, 0.04, darkTrimMat, 0, 0.28, 0.08, false);
    addBox(wg, winW, 0.05, 0.04, darkTrimMat, 0, -0.32, 0.08, false);

    group.add(wg);
  }

  [-2.6, 0.0, 2.6].forEach((wz) => {
    addChurchArchWindow(-halfW - 0.03, porchH + 2.18, wz, -Math.PI / 2, 0.9, 1.88);
    addChurchArchWindow(halfW + 0.03, porchH + 2.18, wz, Math.PI / 2, 0.9, 1.88);
  });
  // Rear sanctuary arched window
  addChurchArchWindow(0, porchH + 2.38, -halfD - 0.03, Math.PI, 1.25, 2.2);

  // Small circular front gable window above porch roof
  const roseGlass = shared.windowWarmMat.clone();
  shared.registerWarmWindow(roseGlass, false);
  const roseDisc = new THREE.Mesh(new THREE.CircleGeometry(0.46, 20), roseGlass);
  roseDisc.position.set(0, porchH + wallH + 0.92, halfD + 0.03);
  group.add(roseDisc);
  const roseRim = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.075, 8, 22), whiteTrimMat);
  roseRim.position.set(0, porchH + wallH + 0.92, halfD + 0.05);
  group.add(roseRim);
  addBox(group, 0.06, 0.92, 0.04, darkTrimMat, 0, porchH + wallH + 0.92, halfD + 0.07, false);
  addBox(group, 0.92, 0.06, 0.04, darkTrimMat, 0, porchH + wallH + 0.92, halfD + 0.07, false);

  // --- Classic Square Steeple / Open Belfry Tower ---
  const towerSize = 2.1;
  const towerZ = halfD - towerSize * 0.5 - 0.15;
  const towerBaseY = porchH + wallH + 0.85;
  const towerBoxH = 2.65;

  // Lower enclosed steeple base
  addBox(group, towerSize, towerBoxH, towerSize, whiteWallMat, 0, towerBaseY + towerBoxH * 0.5, towerZ, true);
  // Corner trim on steeple base
  const tHalf = towerSize * 0.5;
  [[-tHalf, -tHalf], [tHalf, -tHalf], [-tHalf, tHalf], [tHalf, tHalf]].forEach(([tx, tz]) => {
    addBox(group, 0.14, towerBoxH + 0.05, 0.14, whiteTrimMat, tx, towerBaseY + towerBoxH * 0.5, towerZ + tz, false);
  });
  // Decorative cornice collar beneath open belfry
  const belfryFloorY = towerBaseY + towerBoxH;
  addBox(group, towerSize + 0.34, 0.18, towerSize + 0.34, darkTrimMat, 0, belfryFloorY + 0.04, towerZ, true);

  // Open 4-post belfry
  const belfryH = 1.65;
  const bpOffset = tHalf - 0.16;
  [[-bpOffset, -bpOffset], [bpOffset, -bpOffset], [-bpOffset, bpOffset], [bpOffset, bpOffset]].forEach(([bx, bz]) => {
    addBox(group, 0.16, belfryH, 0.16, whiteTrimMat, bx, belfryFloorY + 0.12 + belfryH * 0.5, towerZ + bz, true);
  });
  // Low belfry railings
  [
    [0, bpOffset, towerSize - 0.36, 0.08],
    [0, -bpOffset, towerSize - 0.36, 0.08],
    [bpOffset, 0, 0.08, towerSize - 0.36],
    [-bpOffset, 0, 0.08, towerSize - 0.36],
  ].forEach(([rx, rz, rw, rd]) => {
    addBox(group, rw, 0.12, rd, whiteTrimMat, rx, belfryFloorY + 0.48, towerZ + rz, false);
  });

  // Hanging bronze church bell inside open belfry (sways gently in update loop)
  const bellPivot = new THREE.Group();
  bellPivot.position.set(0, belfryFloorY + belfryH - 0.1, towerZ);
  addBox(bellPivot, 0.9, 0.1, 0.1, darkTrimMat, 0, 0.04, 0, false);
  const bellGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.14, -0.04),
      new THREE.Vector2(0.19, -0.22),
      new THREE.Vector2(0.25, -0.44),
      new THREE.Vector2(0.36, -0.6),
      new THREE.Vector2(0.38, -0.64),
      new THREE.Vector2(0.33, -0.64),
    ],
    18
  );
  const bellMesh = new THREE.Mesh(bellGeo, brassBellMat);
  bellMesh.castShadow = true;
  bellPivot.add(bellMesh);
  const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), shared.ironMat);
  clapper.position.y = -0.66;
  bellPivot.add(clapper);
  group.add(bellPivot);

  // Belfry cornice & tapered shingle pyramidal spire
  const spireBaseY = belfryFloorY + 0.12 + belfryH;
  addBox(group, towerSize + 0.38, 0.18, towerSize + 0.38, darkTrimMat, 0, spireBaseY + 0.06, towerZ, true);

  const spireH = 3.45;
  const spireGeo = new THREE.ConeGeometry(towerSize * 0.84, spireH, 4);
  spireGeo.rotateY(Math.PI / 4);
  const spire = new THREE.Mesh(spireGeo, roofMat);
  spire.position.set(0, spireBaseY + 0.14 + spireH * 0.5, towerZ);
  spire.castShadow = true;
  spire.receiveShadow = true;
  group.add(spire);

  // Classic white wooden cross atop the spire
  const crossBaseY = spireBaseY + 0.14 + spireH;
  addBox(group, 0.11, 1.55, 0.11, crossWoodMat, 0, crossBaseY + 0.62, towerZ, true);
  addBox(group, 0.92, 0.11, 0.11, crossWoodMat, 0, crossBaseY + 0.98, towerZ, true);

  // --- Small Humble Frontier Graveyard Markers (east side of church) ---
  const graveGroup = new THREE.Group();
  const extraColliders = [];
  const graves = [
    [halfW + 1.45, -1.6, 0.05, 0.12],
    [halfW + 2.45, -2.5, -0.06, -0.18],
    [halfW + 1.65, -3.5, 0.04, 0.2],
  ];
  graves.forEach(([gx, gz, tiltZ, yaw]) => {
    const gm = new THREE.Group();
    gm.position.set(gx, 0, gz);
    gm.rotation.set(0, yaw, tiltZ);
    addBox(gm, 0.11, 1.05, 0.07, shared.railMat, 0, 0.52, 0, true);
    addBox(gm, 0.52, 0.09, 0.07, shared.railMat, 0, 0.78, 0, true);
    graveGroup.add(gm);
  });
  group.add(graveGroup);

  // World-space collider & porch walkable deck
  const cos = Math.abs(Math.cos(rotY));
  const sin = Math.abs(Math.sin(rotY));
  const extX = (width * cos + depth * sin) / 2;
  const extZ = (width * sin + depth * cos) / 2;
  const collider = {
    minX: x - extX,
    maxX: x + extX,
    minZ: z - extZ,
    maxZ: z + extZ,
    maxY: porchH + wallH + roofPeakH + 4.0,
  };

  const porchCenterLocalZ = halfD + porchDepth * 0.5;
  const pWorldX = x + Math.sin(rotY) * porchCenterLocalZ;
  const pWorldZ = z + Math.cos(rotY) * porchCenterLocalZ;
  const pExtX = ((width + 0.2) * cos + porchDepth * sin) / 2;
  const pExtZ = ((width + 0.2) * sin + porchDepth * cos) / 2;
  const walkable = {
    minX: pWorldX - pExtX,
    maxX: pWorldX + pExtX,
    minZ: pWorldZ - pExtZ,
    maxZ: pWorldZ + pExtZ,
    y: porchH,
  };

  const frontWorldX = x + Math.sin(rotY) * (halfD + porchDepth + 1.8);
  const frontWorldZ = z + Math.cos(rotY) * (halfD + porchDepth + 1.8);

  return {
    group,
    collider,
    extraColliders,
    walkable,
    bellPivot,
    location: {
      name: 'Kostolík sv. Lukáša',
      subtitle: 'Drevený kostol',
      x: frontWorldX,
      z: frontWorldZ,
      radius: 9.5,
    },
  };
}

export function createWesternTown() {
  const group = new THREE.Group();
  const colliders = [];
  const walkables = [];
  const locations = [];
  const lanternLights = [];
  const warmWindows = [];
  const batwingRefs = [];
  const tumbleweeds = [];
  let nightElapsedSec = 0;

  const winWarmColor = new THREE.Color(0xffc978);
  const winDarkColor = new THREE.Color(0x1d2b36);

  function registerWarmWindow(mat, isSaloonGround = false) {
    // Deterministic staggered timing: start dimming around ~60s into the night
    const idx = warmWindows.length;
    const r = Math.abs(Math.sin(idx * 12.9898 + 78.233) * 43758.5453) % 1;
    const r2 = Math.abs(Math.sin(idx * 39.3468 + 11.135) * 24634.6345) % 1;
    const turnOffAt = isSaloonGround ? 120 + r * 40 : 58 + r * 82;
    const fadeDuration = 2.5 + r2 * 4.5;
    warmWindows.push({ mat, turnOffAt, fadeDuration });
  }

  // Shared PBR materials
  const shared = {
    foundationMat: makePBRMaterial(createStonePBR('#8d7358', 300), {
      normalScale: new THREE.Vector2(1.2, 1.2),
      aoMapIntensity: 0.8,
    }),
    chimneyMat: makePBRMaterial(createStonePBR('#7a5341', 310), {
      normalScale: new THREE.Vector2(1.15, 1.15),
      aoMapIntensity: 0.75,
    }),
    porchDeckMat: makePBRMaterial(createWoodPlankPBR('#7b5738', 400, false, 3, 2), {
      normalScale: new THREE.Vector2(0.95, 0.95),
      aoMapIntensity: 0.7,
    }),
    barrelMat: makePBRMaterial(createWoodPlankPBR('#6d4528', 420, true, 1, 1), {
      normalScale: new THREE.Vector2(0.85, 0.85),
    }),
    crateMat: makePBRMaterial(createWoodPlankPBR('#9a7248', 430, false, 1, 1), {
      normalScale: new THREE.Vector2(0.85, 0.85),
    }),
    railMat: makePBRMaterial(createWoodPlankPBR('#5c3e26', 440, false, 1, 1), {
      normalScale: new THREE.Vector2(0.8, 0.8),
    }),
    ironMat: makePBRMaterial(createMetalPBR('#2a2726', 450, 0.42, 0.68), {
      metalness: 0.82,
      normalScale: new THREE.Vector2(0.45, 0.45),
    }),
    brassMat: makePBRMaterial(createMetalPBR('#d9a74a', 460, 0.22, 0.42), {
      metalness: 0.92,
      normalScale: new THREE.Vector2(0.35, 0.35),
    }),
    windowDarkMat: new THREE.MeshPhysicalMaterial({
      color: 0x1d2b36,
      roughness: 0.12,
      metalness: 0.15,
      reflectivity: 0.9,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    }),
    windowWarmMat: new THREE.MeshStandardMaterial({
      color: 0xffc978,
      emissive: 0xff9a2e,
      emissiveIntensity: 0.9,
      roughness: 0.3,
      metalness: 0.05,
    }),
    lanternGlowMat: new THREE.MeshStandardMaterial({
      color: 0xffe8b5,
      emissive: 0xffaa3b,
      emissiveIntensity: 2.2,
      roughness: 0.15,
      metalness: 0.0,
    }),
    lanternLights,
    registerWarmWindow,
  };

  // --- Unified World Height Function: Vast Desert Basin + Massive Mountain Ring + Narrow North Valley Pass ---
  function smoothstep(edge0, edge1, x) {
    const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function getValleyPassCenterX(wz) {
    return Math.sin((wz + 300) * 0.011) * 14;
  }

  function getRingRadius(ang) {
    return 355 + Math.sin(ang * 5 + 0.6) * 18 + Math.cos(ang * 3 - 0.8) * 14;
  }

  const WATER_LEVEL = -1.2;

  function getRiverCenterZ(wx) {
    const ax = Math.abs(wx);
    // Wide sweeping curve cleanly outside the mountain ring, meeting the big southern lake at (0, 635)
    const arch = Math.max(-140, 635 - (ax * ax) / 1450);
    const meander =
      (Math.sin(wx * 0.0085 + 0.4) * 32 +
        Math.cos(wx * 0.017 - 0.6) * 14) *
      smoothstep(150, 320, ax);
    return arch + meander;
  }

  function getRiverDistInfo(wx, wz) {
    const rCenterZ = getRiverCenterZ(wx);
    const eps = 4.0;
    const slope = (getRiverCenterZ(wx + eps) - getRiverCenterZ(wx - eps)) / (2 * eps);
    const perpDist = Math.abs(wz - rCenterZ) / Math.hypot(1, slope);

    const ax = Math.abs(wx);
    // Big river (~56m wide), widening smoothly to ~104m as it pours into the southern lake
    const riverHalfW = 28 + (1 - smoothstep(140, 340, ax)) * 24;
    const riverNorm = perpDist / riverHalfW;

    // Large southern lake receiving the river
    const lx = wx;
    const lz = wz - 635;
    const lAng = Math.atan2(lz, lx);
    const wobble = 1 + Math.sin(lAng * 3 + 0.5) * 0.08 + Math.cos(lAng * 5 - 0.8) * 0.05;
    const lakeNorm = Math.hypot(lx / (220 * wobble), lz / (128 * wobble));

    const waterNorm = Math.min(riverNorm, lakeNorm);
    const isNorthOfRiver = wz < rCenterZ;
    return { waterNorm, riverNorm, lakeNorm, isNorthOfRiver, rCenterZ };
  }

  function getValleyGrassFactor(wx, wz) {
    const r = Math.hypot(wx, wz);
    const ang = Math.atan2(wz, wx);
    const ringR = getRingRadius(ang);
    const river = getRiverDistInfo(wx, wz);

    // 1. Vast green meadow plains continuing behind the mountains, strictly separated by the big river
    const beyondMtn = smoothstep(ringR + 10, ringR + 82, r);
    const northOfRiverFade = smoothstep(river.rCenterZ + 18, river.rCenterZ - 34, wz);
    const bankFade = smoothstep(0.95, 1.32, river.waterNorm);
    const behindGrass = beyondMtn * northOfRiverFade * bankFade;

    // 2. Narrow northern valley pass cutting from the desert through the mountains
    let passGrass = 0;
    if (wz <= -145) {
      const passCenterX = getValleyPassCenterX(wz);
      const dxPass = Math.abs(wx - passCenterX);
      const northProg = smoothstep(-155, -335, wz);
      const pastRing = smoothstep(-375, -510, wz);
      const halfInner = THREE.MathUtils.lerp(11.5, 420, pastRing);
      const halfOuter = THREE.MathUtils.lerp(34, 1100, pastRing);
      const lateral = 1 - smoothstep(halfInner, halfOuter, dxPass);
      passGrass = northProg * lateral * bankFade;
    }

    const base = Math.max(passGrass, behindGrass);
    if (base <= 0.001) return 0;

    // Organic patchy edge so desert transitions naturally into green grass
    const edgeNoise =
      Math.sin(wx * 0.085 + wz * 0.065) * 0.14 +
      Math.cos(wx * 0.042 - wz * 0.052) * 0.10;
    return THREE.MathUtils.clamp(base + edgeNoise * base * 0.85, 0, 1);
  }

  // 3 small meandering brooks winding across the green plain outside the mountain ring into the big border river
  const STREAM_DEFS = [
    {
      // West meadow brook (cleanly outside mountain ring, flows south into the western river arm)
      pts: [
        [-220, -490],
        [-340, -455],
        [-445, -365],
        [-495, -230],
        [-525, -75],
        [-545, 95],
        [-580, 245],
        [-615, 390],
      ],
      halfW: 6.2,
    },
    {
      // East forest brook (cleanly outside mountain ring, flows south into the eastern river arm)
      pts: [
        [195, -495],
        [345, -440],
        [470, -320],
        [540, -155],
        [555, 25],
        [545, 200],
        [535, 325],
        [520, 415],
      ],
      halfW: 6.0,
    },
    {
      // North valley brook (winding gently northward across the northern green plain)
      pts: [
        [-35, -495],
        [25, -565],
        [-5, -645],
        [-55, -725],
        [-40, -805],
        [-15, -885],
      ],
      halfW: 5.4,
    },
  ];

  // Pre-sample dense polylines + bounding boxes for fast distance, carving & ribbon queries
  const STREAM_SAMPLES = 120;
  const streamPolylines = STREAM_DEFS.map((def) => {
    const curve = new THREE.CatmullRomCurve3(
      def.pts.map(([x, z]) => new THREE.Vector3(x, 0, z))
    );
    const pts = [];
    const normals = [];
    const arcLens = [0];
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (let i = 0; i <= STREAM_SAMPLES; i++) {
      const p = curve.getPointAt(i / STREAM_SAMPLES);
      pts.push([p.x, p.z]);
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
      if (i > 0) {
        arcLens.push(arcLens[i - 1] + Math.hypot(p.x - pts[i - 1][0], p.z - pts[i - 1][1]));
      }
    }
    for (let i = 0; i < pts.length; i++) {
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(pts.length - 1, i + 1)];
      let tx = next[0] - prev[0];
      let tz = next[1] - prev[1];
      const tLen = Math.hypot(tx, tz) || 1;
      tx /= tLen;
      tz /= tLen;
      normals.push([-tz, tx]);
    }
    const pad = def.halfW * 3.0;
    return {
      def,
      pts,
      normals,
      arcLens,
      waterYs: new Array(pts.length).fill(WATER_LEVEL),
      minX: minX - pad,
      maxX: maxX + pad,
      minZ: minZ - pad,
      maxZ: maxZ + pad,
    };
  });

  function getStreamInfo(wx, wz) {
    let minNorm = 999;
    let bestHalfW = 6;
    let bestWaterY = WATER_LEVEL;
    for (let s = 0; s < streamPolylines.length; s++) {
      const stPoly = streamPolylines[s];
      if (wx < stPoly.minX || wx > stPoly.maxX || wz < stPoly.minZ || wz > stPoly.maxZ) {
        continue;
      }
      const { def, pts, waterYs } = stPoly;
      for (let i = 0; i < pts.length - 1; i++) {
        const ax = pts[i][0];
        const az = pts[i][1];
        const bx = pts[i + 1][0];
        const bz = pts[i + 1][1];
        const dx = bx - ax;
        const dz = bz - az;
        const lenSq = dx * dx + dz * dz || 1;
        const t = THREE.MathUtils.clamp(((wx - ax) * dx + (wz - az) * dz) / lenSq, 0, 1);
        const cx = ax + dx * t;
        const cz = az + dz * t;
        const d = Math.hypot(wx - cx, wz - cz);
        const n = d / def.halfW;
        if (n < minNorm) {
          minNorm = n;
          bestHalfW = def.halfW;
          bestWaterY = THREE.MathUtils.lerp(waterYs[i], waterYs[i + 1], t);
        }
      }
    }
    return { streamNorm: minNorm, halfW: bestHalfW, waterY: bestWaterY };
  }

  // Eastern dense forest biome factor (on the green plain east of center, north of river)
  function getEastForestFactor(wx, wz) {
    const eastRamp = smoothstep(35, 250, wx);
    if (eastRamp <= 0.001) return 0;
    return eastRamp * getValleyGrassFactor(wx, wz);
  }

  // Western gentle hills with a winding switchback serpentine trail to the summit
  const WEST_SERPENTINE_CURVE = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-475, 0, -110),
    new THREE.Vector3(-615, 0, -165),
    new THREE.Vector3(-755, 0, -210),
    new THREE.Vector3(-770, 0, -268),
    new THREE.Vector3(-630, 0, -310),
    new THREE.Vector3(-505, 0, -352),
    new THREE.Vector3(-512, 0, -408),
    new THREE.Vector3(-645, 0, -432),
    new THREE.Vector3(-745, 0, -472),
    new THREE.Vector3(-718, 0, -525),
    new THREE.Vector3(-625, 0, -548),
  ]);
  const SERPENTINE_SAMPLES = 96;
  const serpentinePts = [];
  for (let i = 0; i <= SERPENTINE_SAMPLES; i++) {
    const p = WEST_SERPENTINE_CURVE.getPointAt(i / SERPENTINE_SAMPLES);
    serpentinePts.push([p.x, p.z]);
  }
  const SERPENTINE_HALF_W = 5.4;

  function getSerpentineInfo(wx, wz) {
    // Fast bbox rejection
    if (wx > -455 || wx < -805 || wz > -90 || wz < -575) {
      return { serpNorm: 999, halfW: SERPENTINE_HALF_W };
    }
    let minNorm = 999;
    for (let i = 0; i < serpentinePts.length - 1; i++) {
      const ax = serpentinePts[i][0];
      const az = serpentinePts[i][1];
      const bx = serpentinePts[i + 1][0];
      const bz = serpentinePts[i + 1][1];
      const dx = bx - ax;
      const dz = bz - az;
      const lenSq = dx * dx + dz * dz || 1;
      const t = THREE.MathUtils.clamp(((wx - ax) * dx + (wz - az) * dz) / lenSq, 0, 1);
      const d = Math.hypot(wx - (ax + dx * t), wz - (az + dz * t));
      const n = d / SERPENTINE_HALF_W;
      if (n < minNorm) minNorm = n;
    }
    return { serpNorm: minNorm, halfW: SERPENTINE_HALF_W };
  }

  function sampleWestHillBonus(wx, wz) {
    if (wx > -290 || wz > 120) return 0;
    // Main broad gentle hill centered around the upper serpentine switchbacks
    const dMain = Math.hypot((wx + 635) / 245, (wz + 470) / 235);
    const mainHill = Math.exp(-dMain * dMain * 1.45) * 18.5;
    // Secondary softer shoulder hill further southwest
    const dShoulder = Math.hypot((wx + 710) / 185, (wz + 195) / 175);
    const shoulderHill = Math.exp(-dShoulder * dShoulder * 1.6) * 8.5;
    // Soft ridge north of the summit
    const dNorth = Math.hypot((wx + 555) / 195, (wz + 650) / 160);
    const northHill = Math.exp(-dNorth * dNorth * 1.55) * 12.0;
    return mainHill + shoulderHill + northHill;
  }

  // Wide flat western meadow plain for the large western village
  const WEST_VILLAGE_CENTER = { x: -705, z: 10 };
  const WEST_VILLAGE_Y = 7.2;

  // Main dirt road connecting the desert town north exit through the canyon pass to the western meadow village
  const DESERT_VILLAGE_ROAD_CURVE = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, -56),
    new THREE.Vector3(0, 0, -110),
    new THREE.Vector3(getValleyPassCenterX(-180), 0, -180),
    new THREE.Vector3(getValleyPassCenterX(-260), 0, -260),
    new THREE.Vector3(getValleyPassCenterX(-340), 0, -340),
    new THREE.Vector3(getValleyPassCenterX(-420), 0, -420),
    new THREE.Vector3(-24, 0, -495),
    new THREE.Vector3(-135, 0, -550),
    new THREE.Vector3(-265, 0, -555),
    new THREE.Vector3(-375, 0, -500),
    new THREE.Vector3(-425, 0, -385),
    new THREE.Vector3(-418, 0, -245),
    new THREE.Vector3(-435, 0, -105),
    new THREE.Vector3(-475, 0, -20),
    new THREE.Vector3(-535, 0, 10),
    new THREE.Vector3(-618, 0, 10),
  ]);
  const VILLAGE_ROAD_SAMPLES = 220;
  const villageRoadPts = [];
  for (let i = 0; i <= VILLAGE_ROAD_SAMPLES; i++) {
    const p = DESERT_VILLAGE_ROAD_CURVE.getPointAt(i / VILLAGE_ROAD_SAMPLES);
    villageRoadPts.push([p.x, p.z]);
  }
  const VILLAGE_ROAD_HALF_W = 5.4;

  function getVillageRoadInfo(wx, wz) {
    // Fast bbox rejection
    if (wx < -632 || wx > 34 || wz < -576 || wz > 28) {
      return { roadNorm: 999, halfW: VILLAGE_ROAD_HALF_W };
    }
    let minNorm = 999;
    for (let i = 0; i < villageRoadPts.length - 1; i++) {
      const ax = villageRoadPts[i][0];
      const az = villageRoadPts[i][1];
      const bx = villageRoadPts[i + 1][0];
      const bz = villageRoadPts[i + 1][1];
      const dx = bx - ax;
      const dz = bz - az;
      const lenSq = dx * dx + dz * dz || 1;
      const t = THREE.MathUtils.clamp(((wx - ax) * dx + (wz - az) * dz) / lenSq, 0, 1);
      const d = Math.hypot(wx - (ax + dx * t), wz - (az + dz * t));
      const n = d / VILLAGE_ROAD_HALF_W;
      if (n < minNorm) minNorm = n;
    }
    return { roadNorm: minNorm, halfW: VILLAGE_ROAD_HALF_W };
  }

  function getWestPlainFactor(wx, wz) {
    const dx = (wx - WEST_VILLAGE_CENTER.x) / 145;
    const dz = (wz - WEST_VILLAGE_CENTER.z) / 155;
    const d = Math.hypot(dx, dz);
    // Completely flat core inside d <= 0.85, tapering softly into rolling meadows by d = 1.65
    return 1 - smoothstep(0.85, 1.65, d);
  }

  function isInWestVillageClearance(wx, wz, pad = 0) {
    const dx = Math.abs(wx - WEST_VILLAGE_CENTER.x);
    const dz = Math.abs(wz - WEST_VILLAGE_CENTER.z);
    // Keep the village core + outer meadow collar clear of dense trees & rocks
    return dx < 106 + pad && dz < 114 + pad;
  }

  function isOnWestVillageRoad(wx, wz, pad = 0) {
    const cx = WEST_VILLAGE_CENTER.x;
    const cz = WEST_VILLAGE_CENTER.z;
    // Main EW road (z = 10)
    if (Math.abs(wx - cx) < 92 + pad && Math.abs(wz - cz) < 5.5 + pad) return true;
    // Main NS road (x = -705)
    if (Math.abs(wz - cz) < 98 + pad && Math.abs(wx - cx) < 5.5 + pad) return true;
    // North lane (z = -48) & South lane (z = 68)
    if (Math.abs(wx - cx) < 84 + pad && (Math.abs(wz - (cz - 58)) < 4.2 + pad || Math.abs(wz - (cz + 58)) < 4.2 + pad)) return true;
    // Central square (28x28)
    if (Math.abs(wx - cx) < 15.5 + pad && Math.abs(wz - cz) < 15.5 + pad) return true;
    return false;
  }

  function sampleTerrainBaseY(wx, wz) {
    const r = Math.hypot(wx, wz);
    const ang = Math.atan2(wz, wx);
    const ringRadius = getRingRadius(ang);

    // 1. Keep the village core flat; gentle desert dunes inside the basin
    const townBlend = THREE.MathUtils.clamp((r - 44) / 48, 0, 1);
    const insideFade = 1 - smoothstep(ringRadius + 20, ringRadius + 110, r);
    const duneH =
      (Math.sin(wx * 0.028) * Math.cos(wz * 0.024) * 3.4 +
        Math.sin((wx + wz) * 0.013) * 2.1 +
        Math.cos(wx * 0.06 - wz * 0.045) * 0.8) *
      townBlend *
      insideFade;

    // 1b. Sweeping rolling hills + smaller lively knolls across the green plain beyond the mountains
    const beyondFade = smoothstep(ringRadius + 28, ringRadius + 125, r);
    const riverForHills = getRiverDistInfo(wx, wz);
    const greenHillBoost = smoothstep(riverForHills.rCenterZ + 10, riverForHills.rCenterZ - 70, wz);
    const smallKnolls =
      (Math.sin(wx * 0.026 + wz * 0.018) * 3.2 +
        Math.cos(wx * 0.041 - wz * 0.031) * 1.9 +
        Math.sin(wx * 0.015 - wz * 0.027) * 3.6) *
      greenHillBoost;
    const meadowH =
      (Math.sin(wx * 0.0085 + 0.4) * Math.cos(wz * 0.0075 - 0.2) * 4.2 +
        Math.sin((wx - wz) * 0.014) * 2.2 +
        Math.cos(wx * 0.022 + wz * 0.019) * 1.1 +
        smallKnolls +
        8.6) *
      beyondFade;

    // 1c. Gentle rideable western hills (climbed by the winding serpentine switchbacks)
    const westHillH = sampleWestHillBonus(wx, wz) * beyondFade * smoothstep(riverForHills.rCenterZ + 10, riverForHills.rCenterZ - 70, wz);

    // 2. Massive mountain ring (~355m from village on every side)
    const distFromRing = Math.abs(r - ringRadius);
    let mtnH = 0;
    if (distFromRing < 125) {
      const bell = Math.exp(-Math.pow(distFromRing / 54, 2));
      const ridge1 = Math.abs(Math.sin(ang * 11 + r * 0.009));
      const ridge2 = Math.abs(Math.cos(ang * 19 - r * 0.016));
      const ridge3 = Math.sin(wx * 0.025 + wz * 0.022) * 0.5 + 0.5;
      const peakFactor = 0.62 + ridge1 * 0.42 + ridge2 * 0.24 + ridge3 * 0.16;
      // Craggy stepped mountain profile soaring 75-135m high
      mtnH = bell * bell * 0.28 * 92 + bell * 96 * peakFactor;
      const terrace = Math.sin(mtnH * 0.14) * 1.4 * bell;
      mtnH += terrace;
    }

    // 3. Narrow winding northern valley / canyon pass through the mountains
    if (wz < -170 && mtnH > 0) {
      const passCenterX = getValleyPassCenterX(wz);
      const dxPass = Math.abs(wx - passCenterX);
      const northFade = smoothstep(-170, -238, wz);
      const wallFactor = smoothstep(9.5, 42, dxPass);
      const carve = THREE.MathUtils.lerp(1, wallFactor, northFade);
      mtnH *= carve;
    }

    let h = duneH + meadowH + westHillH + mtnH;

    // 3b. Flatten a broad, scenic meadow plain in the west for the large village
    const westPlain = getWestPlainFactor(wx, wz);
    if (westPlain > 0.001) {
      h = THREE.MathUtils.lerp(h, WEST_VILLAGE_Y, westPlain);
    }

    // 4. Carve the big border river & large southern lake cleanly below WATER_LEVEL
    if (riverForHills.waterNorm < 1.85) {
      const bankCarve = 1 - smoothstep(0.55, 1.75, riverForHills.waterNorm);
      const targetBed = riverForHills.lakeNorm < 1.05 ? -7.8 : -5.6;
      h = THREE.MathUtils.lerp(h, targetBed, bankCarve * bankCarve * (3 - 2 * bankCarve));
    }

    return h;
  }

  // Precompute smoothed stream water elevations sitting cleanly below the lowest local bank
  // and merging seamlessly into WATER_LEVEL where each brook meets the big border river.
  streamPolylines.forEach((stPoly) => {
    const { def, pts, normals } = stPoly;
    const n = pts.length;
    const rawBankMin = new Array(n);
    const sampleOffset = def.halfW * 1.15;

    for (let i = 0; i < n; i++) {
      const [px, pz] = pts[i];
      const [nx, nz] = normals[i];
      const hC = sampleTerrainBaseY(px, pz);
      const hL = sampleTerrainBaseY(px - nx * sampleOffset, pz - nz * sampleOffset);
      const hR = sampleTerrainBaseY(px + nx * sampleOffset, pz + nz * sampleOffset);
      rawBankMin[i] = Math.min(hC, hL, hR);
    }

    // Smooth along the polyline (3 light moving-average passes) so the stream glides naturally
    let smoothed = rawBankMin.slice();
    for (let pass = 0; pass < 3; pass++) {
      const nextArr = new Array(n);
      for (let i = 0; i < n; i++) {
        let sum = 0;
        let cnt = 0;
        for (let k = -3; k <= 3; k++) {
          const j = Math.max(0, Math.min(n - 1, i + k));
          sum += smoothed[j];
          cnt++;
        }
        nextArr[i] = sum / cnt;
      }
      smoothed = nextArr;
    }

    for (let i = 0; i < n; i++) {
      const [px, pz] = pts[i];
      const river = getRiverDistInfo(px, pz);
      // Sit cleanly below both the smoothed profile and the exact local low bank
      // so the water never floats above the ground on either side
      const refY = Math.min(smoothed[i], rawBankMin[i]);
      const targetWater = Math.max(WATER_LEVEL + 0.04, refY - 0.62);
      // Gently taper to WATER_LEVEL right as the brook enters the big border river
      const mouthBlend = smoothstep(1.85, 0.95, river.waterNorm);
      stPoly.waterYs[i] = THREE.MathUtils.lerp(targetWater, WATER_LEVEL, mouthBlend);
    }
  });

  function sampleTerrainY(wx, wz) {
    let h = sampleTerrainBaseY(wx, wz);

    // 5. Carve recessed stream beds cleanly below each stream's waterY across the green plain
    if (wz < 440) {
      const river = getRiverDistInfo(wx, wz);
      if (river.isNorthOfRiver && river.waterNorm > 0.95) {
        const st = getStreamInfo(wx, wz);
        if (st.streamNorm < 2.6) {
          const targetBedY = st.waterY - 1.15;
          const carve = 1 - smoothstep(0.62, 2.5, st.streamNorm);
          // Smoothly blend down to the recessed bed so banks always wrap higher than the water surface
          if (h > targetBedY) {
            h = THREE.MathUtils.lerp(h, targetBedY, carve);
          }
          // Protect the mouth area from carving deeper than the big river bed
          if (river.waterNorm < 1.35) {
            const safeBlend = smoothstep(1.35, 0.95, river.waterNorm);
            h = THREE.MathUtils.lerp(h, Math.min(h, WATER_LEVEL - 0.5), safeBlend * 0.5);
          }
        }
      }
    }

    return h;
  }

  // --- 1. Huge Sand & Gravel Desert Terrain + Surrounding Mountains + Green Plains Beyond ---
  const sandPBR = createSandGravelTextures();
  sandPBR.map.repeat.set(62, 62);
  sandPBR.normalMap.repeat.set(62, 62);
  sandPBR.roughnessMap.repeat.set(62, 62);

  const terrainGeo = new THREE.PlaneGeometry(2200, 2200, 300, 300);
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    posAttr.setY(i, sampleTerrainY(vx, vz));
  }
  terrainGeo.computeVertexNormals();

  // Slope & elevation vertex colors: golden sand -> ochre talus -> reddish cliff rock -> sunlit ridges
  // plus gradual green meadow grass emerging inside the narrow northern valley pass
  const normAttr = terrainGeo.attributes.normal;
  const terrainColors = new Float32Array(posAttr.count * 3);
  const biomeWeights = new Float32Array(posAttr.count * 4);
  const colSand = new THREE.Color(0xf2e2c8);
  const colTalus = new THREE.Color(0xd19c70);
  const colRock = new THREE.Color(0x9a5c3f);
  const colDarkCliff = new THREE.Color(0x73422f);
  const colRidge = new THREE.Color(0xb88b6d);
  const colDryGrass = new THREE.Color(0xb2b85c);
  const colGreenGrass = new THREE.Color(0x469c3c);
  const colLushGrass = new THREE.Color(0x2d8030);
  const colBankSand = new THREE.Color(0xc2a77f);
  const colRiverBed = new THREE.Color(0x3a524f);
  const colTrailDirt = new THREE.Color(0xc8ae82);
  const colTrailEdge = new THREE.Color(0x9a845e);
  const colForestFloor = new THREE.Color(0x285426);
  // Cool alpine granite & snow (slightly cool-tinted to counter warm sand PBR base)
  const colGrayTalus = new THREE.Color(0x8a959a);
  const colGrayRock = new THREE.Color(0x6d7d8a);
  const colDarkGrayCliff = new THREE.Color(0x434f5a);
  const colSnow = new THREE.Color(0xeaf4ff);
  const tmpTerrainCol = new THREE.Color();
  const tmpGrassCol = new THREE.Color();
  const tmpAlpineCol = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const y = posAttr.getY(i);
    const vz = posAttr.getZ(i);
    const nx = normAttr.getX(i);
    const ny = normAttr.getY(i);
    const nz = normAttr.getZ(i);
    const slope = THREE.MathUtils.clamp((1 - ny) * 2.8, 0, 1);

    tmpTerrainCol.copy(colSand);
    if (y > 6) {
      tmpTerrainCol.lerp(colTalus, smoothstep(6, 26, y));
    }
    if (y > 18 || slope > 0.25) {
      const rockMix = Math.max(smoothstep(18, 52, y), smoothstep(0.22, 0.72, slope));
      tmpTerrainCol.lerp(colRock, rockMix * 0.88);
    }
    if (slope > 0.45) {
      tmpTerrainCol.lerp(colDarkCliff, smoothstep(0.45, 0.9, slope) * 0.55);
    }
    if (y > 72) {
      tmpTerrainCol.lerp(colRidge, smoothstep(72, 118, y) * 0.5);
    }

    // Mountains seen from the green side (outer/north face north of the river): gray granite + snowy peaks
    const riverInfo = getRiverDistInfo(vx, vz);
    const rVert = Math.hypot(vx, vz);
    const angVert = Math.atan2(vz, vx);
    const ringR = getRingRadius(angVert);
    const greenSideNorth = smoothstep(riverInfo.rCenterZ + 12, riverInfo.rCenterZ - 55, vz);
    let wGranite = 0;
    let wSnow = 0;
    if (y > 12 && greenSideNorth > 0.01 && rVert > ringR - 26) {
      const outDirX = rVert > 0.01 ? vx / rVert : 0;
      const outDirZ = rVert > 0.01 ? vz / rVert : 0;
      const outwardFacing = smoothstep(-0.22, 0.45, nx * outDirX + nz * outDirZ);
      const outerSide = smoothstep(ringR - 14, ringR + 20, rVert);
      const greenMtnMask = THREE.MathUtils.clamp(
        greenSideNorth * Math.max(outerSide, smoothstep(ringR - 26, ringR + 4, rVert) * outwardFacing * 0.92),
        0,
        1
      );
      if (greenMtnMask > 0.01) {
        tmpAlpineCol.copy(colGrayTalus);
        tmpAlpineCol.lerp(colGrayRock, Math.max(smoothstep(20, 48, y), smoothstep(0.22, 0.68, slope)));
        if (slope > 0.48) {
          tmpAlpineCol.lerp(colDarkGrayCliff, smoothstep(0.48, 0.92, slope) * 0.55);
        }
        // Organic snowline on upper alpine peaks (leaving steepest cliff faces partly rocky)
        const snowNoise = Math.sin(vx * 0.045 + vz * 0.038) * 6.5 + Math.cos(vx * 0.09 - vz * 0.07) * 3.5;
        const snowElev = smoothstep(50 + snowNoise, 76 + snowNoise, y);
        const snowSlope = 1 - smoothstep(0.58, 0.95, slope) * 0.52;
        const snowMix = snowElev * snowSlope;
        if (snowMix > 0.01) {
          tmpAlpineCol.lerp(colSnow, snowMix);
        }
        const hFade = smoothstep(12, 28, y);
        wGranite = greenMtnMask * hFade * (1 - snowMix);
        wSnow = greenMtnMask * hFade * snowMix;
        tmpTerrainCol.lerp(tmpAlpineCol, greenMtnMask * hFade);
      }
    }

    // Gradual desert -> dry olive -> green meadow grass inside the narrow northern valley & beyond the mountains
    const rawGrass = getValleyGrassFactor(vx, vz);
    let wGrass = 0;
    let wForest = 0;
    if (rawGrass > 0.001) {
      const slopeFade = 1 - smoothstep(0.24, 0.65, slope);
      const elevFade = 1 - smoothstep(22, 42, y);
      const gMix = rawGrass * slopeFade * elevFade;
      if (gMix > 0.001) {
        if (rawGrass < 0.5) {
          tmpGrassCol.copy(colDryGrass).lerp(colGreenGrass, rawGrass * 2.0);
        } else {
          tmpGrassCol.copy(colGreenGrass).lerp(colLushGrass, (rawGrass - 0.5) * 2.0);
        }
        // Richer shaded moss-green forest floor on the dense eastern forest side
        const eastF = getEastForestFactor(vx, vz);
        if (eastF > 0.01) {
          tmpGrassCol.lerp(colForestFloor, eastF * 0.52);
        }
        const gBlend = smoothstep(0.0, 0.92, gMix);
        wForest = gBlend * eastF * 0.85;
        wGrass = gBlend * (1 - eastF * 0.85);
        tmpTerrainCol.lerp(tmpGrassCol, gBlend);
      }
    }

    // Winding dirt serpentine switchback trail climbing up the western hills
    const serpInfo = getSerpentineInfo(vx, vz);
    if (serpInfo.serpNorm < 1.55) {
      const edgeMix = 1 - smoothstep(0.85, 1.5, serpInfo.serpNorm);
      const coreMix = 1 - smoothstep(0.45, 0.92, serpInfo.serpNorm);
      const trailCut = Math.max(edgeMix * 0.6, coreMix);
      wGrass *= 1 - trailCut;
      wForest *= 1 - trailCut;
      tmpTerrainCol.lerp(colTrailEdge, edgeMix * 0.72);
      tmpTerrainCol.lerp(colTrailDirt, coreMix * 0.92);
    }

    // Main dirt road from the desert town through the northern valley pass to the western meadow village
    const vRoadInfo = getVillageRoadInfo(vx, vz);
    if (vRoadInfo.roadNorm < 1.6) {
      const edgeMix = 1 - smoothstep(0.85, 1.55, vRoadInfo.roadNorm);
      const coreMix = 1 - smoothstep(0.48, 0.96, vRoadInfo.roadNorm);
      const roadCut = Math.max(edgeMix * 0.65, coreMix);
      wGrass *= 1 - roadCut;
      wForest *= 1 - roadCut;
      tmpTerrainCol.lerp(colTrailEdge, edgeMix * 0.74);
      tmpTerrainCol.lerp(colTrailDirt, coreMix * 0.94);
    }

    biomeWeights[i * 4] = wGrass;
    biomeWeights[i * 4 + 1] = wForest;
    biomeWeights[i * 4 + 2] = wGranite;
    biomeWeights[i * 4 + 3] = wSnow;

    // Wet sandy bank & dark silt bed for the big border river and southern lake
    if (riverInfo.waterNorm < 1.55) {
      const bankMix = 1 - smoothstep(0.95, 1.48, riverInfo.waterNorm);
      tmpTerrainCol.lerp(colBankSand, bankMix * 0.65);
      if (y < WATER_LEVEL + 0.6) {
        const bedMix = smoothstep(WATER_LEVEL + 0.6, WATER_LEVEL - 2.6, y);
        tmpTerrainCol.lerp(colRiverBed, bedMix * 0.9);
      }
    } else if (riverInfo.isNorthOfRiver && vz < 430) {
      // Pebbly darker bed & mossy banks along the small meadow streams
      const st = getStreamInfo(vx, vz);
      if (st.streamNorm < 1.9) {
        const stBank = 1 - smoothstep(0.8, 1.85, st.streamNorm);
        tmpTerrainCol.lerp(colBankSand, stBank * 0.42);
        const stBed = 1 - smoothstep(0.1, 1.0, st.streamNorm);
        tmpTerrainCol.lerp(colRiverBed, stBed * 0.72);
      }
    }

    terrainColors[i * 3] = tmpTerrainCol.r;
    terrainColors[i * 3 + 1] = tmpTerrainCol.g;
    terrainColors[i * 3 + 2] = tmpTerrainCol.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(terrainColors, 3));
  terrainGeo.setAttribute('aBiomeWeights', new THREE.BufferAttribute(biomeWeights, 4));

  // Rich procedural PBR texture sets for green meadows, dense forest floor, alpine granite & foliage
  const meadowPBR = createMeadowGrassPBR(1101, 1, 1);
  const forestPBR = createForestFloorPBR(1111, 1, 1);
  const granitePBR = createAlpineGranitePBR(1121, 1, 1);
  const barkPBR = createTreeBarkPBR(1131, 1, 2);
  const pinePBR = createPineFoliagePBR(1141, 2, 2);
  const leafPBR = createLeafCanopyPBR(1151, 2, 2);
  const waterRippleNorm = createWaterRippleNormal(1161, 26, 26);
  const streamRippleNorm = createWaterRippleNormal(1165, 10, 10);

  const terrainMat = makePBRMaterial(sandPBR, {
    normalScale: new THREE.Vector2(1.35, 1.35),
    metalness: 0.0,
    vertexColors: true,
  });
  terrainMat.onBeforeCompile = (shader) => {
    shader.uniforms.uGrassMap = { value: meadowPBR.map };
    shader.uniforms.uForestMap = { value: forestPBR.map };
    shader.uniforms.uGraniteMap = { value: granitePBR.map };
    shader.uniforms.uGrassRough = { value: meadowPBR.roughnessMap };
    shader.uniforms.uForestRough = { value: forestPBR.roughnessMap };
    shader.uniforms.uGraniteRough = { value: granitePBR.roughnessMap };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec4 aBiomeWeights;
        varying vec4 vBiomeW;
        varying vec2 vWorldUv;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vBiomeW = aBiomeWeights;
        vWorldUv = position.xz * 0.045;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uGrassMap;
        uniform sampler2D uForestMap;
        uniform sampler2D uGraniteMap;
        uniform sampler2D uGrassRough;
        uniform sampler2D uForestRough;
        uniform sampler2D uGraniteRough;
        varying vec4 vBiomeW;
        varying vec2 vWorldUv;`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        vec3 gTex = texture2D(uGrassMap, vWorldUv * 1.15).rgb;
        vec3 fTex = texture2D(uForestMap, vWorldUv * 1.35).rgb;
        vec3 rTex = texture2D(uGraniteMap, vWorldUv * 0.65).rgb;
        vec3 snowTex = vec3(0.92, 0.96, 1.0);
        float wSum = clamp(vBiomeW.x + vBiomeW.y + vBiomeW.z + vBiomeW.w, 0.0, 1.0);
        if (wSum > 0.001) {
          vec3 blended = (gTex * vBiomeW.x + fTex * vBiomeW.y + rTex * vBiomeW.z + snowTex * vBiomeW.w) / max(0.001, wSum);
          diffuseColor.rgb = mix(diffuseColor.rgb, blended * 1.12, wSum * 0.82);
        }`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float bSum = clamp(vBiomeW.x + vBiomeW.y + vBiomeW.z + vBiomeW.w, 0.0, 1.0);
        if (bSum > 0.001) {
          float gR = texture2D(uGrassRough, vWorldUv * 1.15).g;
          float fR = texture2D(uForestRough, vWorldUv * 1.35).g;
          float rR = texture2D(uGraniteRough, vWorldUv * 0.65).g;
          float snR = 0.62;
          float targetR = (gR * vBiomeW.x + fR * vBiomeW.y + rR * vBiomeW.z + snR * vBiomeW.w) / max(0.001, bSum);
          roughnessFactor = mix(roughnessFactor, targetR, bSum * 0.78);
        }`
      );
  };
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.receiveShadow = true;
  group.add(terrain);

  // Shimmering Water Surface for the big border river & southern lake (tucked underground outside water channels)
  const waterGeo = new THREE.PlaneGeometry(2200, 2200, 220, 220);
  waterGeo.rotateX(-Math.PI / 2);
  const wPos = waterGeo.attributes.position;
  for (let i = 0; i < wPos.count; i++) {
    const vx = wPos.getX(i);
    const vz = wPos.getZ(i);
    const info = getRiverDistInfo(vx, vz);
    if (info.waterNorm < 1.78) {
      wPos.setY(i, WATER_LEVEL);
    } else {
      wPos.setY(i, -26);
    }
  }
  waterGeo.computeVertexNormals();
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x2a6e82,
    normalMap: waterRippleNorm,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.08,
    metalness: 0.08,
    reflectivity: 1.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity: 0.88,
  });
  const worldWater = new THREE.Mesh(waterGeo, waterMat);
  worldWater.receiveShadow = true;
  group.add(worldWater);

  // Shallow meandering water ribbons for the 3 small green-plain streams (1 merged draw call)
  const streamRibbonParts = [];
  streamPolylines.forEach(({ def, pts, normals: polyNormals, arcLens, waterYs }) => {
    const positions = [];
    const indices = [];
    const normals = [];
    const uvs = [];
    const halfSpan = def.halfW * 1.18;
    let validCount = 0;
    for (let i = 0; i < pts.length; i++) {
      const [px, pz] = pts[i];
      const [nx, nz] = polyNormals[i];
      const waterY = waterYs[i];
      const vCoord = arcLens[i] * 0.055;

      positions.push(px - nx * halfSpan, waterY, pz - nz * halfSpan);
      positions.push(px + nx * halfSpan, waterY, pz + nz * halfSpan);
      normals.push(0, 1, 0, 0, 1, 0);
      uvs.push(0, vCoord, 1, vCoord);

      if (i > 0) {
        const a = (validCount - 1) * 2;
        const b = a + 1;
        const c = validCount * 2;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
      validCount++;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(indices);
    streamRibbonParts.push(g.toNonIndexed());
    g.dispose();
  });
  const streamWaterGeo = mergeGeometries(streamRibbonParts, false);
  streamRibbonParts.forEach((g) => g.dispose());
  const streamWaterMat = new THREE.MeshPhysicalMaterial({
    color: 0x3b8ca3,
    normalMap: streamRippleNorm,
    normalScale: new THREE.Vector2(0.38, 0.38),
    roughness: 0.06,
    metalness: 0.06,
    reflectivity: 1.0,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.84,
    side: THREE.DoubleSide,
  });
  const streamWaterMesh = new THREE.Mesh(streamWaterGeo, streamWaterMat);
  streamWaterMesh.receiveShadow = true;
  group.add(streamWaterMesh);

  // Main dusty gravel street running North-South (along Z)
  const roadPBR = createRoadGravelPBR();
  const roadMat = makePBRMaterial(roadPBR, {
    normalScale: new THREE.Vector2(1.0, 1.0),
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(17.5, 115), roadMat);
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.03, 0);
  road.receiveShadow = true;
  group.add(road);

  // Cross dirt path extending out toward the open desert
  const crossRoad = new THREE.Mesh(new THREE.PlaneGeometry(12.5, 92), roadMat);
  crossRoad.rotation.x = -Math.PI / 2;
  crossRoad.rotation.z = Math.PI / 2;
  crossRoad.position.set(0, 0.025, 10);
  crossRoad.receiveShadow = true;
  group.add(crossRoad);

  // --- 2. Realistic Sculpted Red-Rock Mesas, Buttes & Distant Canyon Ridges ---
  const mesaMats = [
    makePBRMaterial(createDesertRockPBR('#b36841', 801, 3, 2), {
      normalScale: new THREE.Vector2(1.45, 1.45),
      aoMapIntensity: 0.9,
      vertexColors: true,
      roughness: 0.95,
    }),
    makePBRMaterial(createDesertRockPBR('#a25b39', 805, 4, 2), {
      normalScale: new THREE.Vector2(1.5, 1.5),
      aoMapIntensity: 0.92,
      vertexColors: true,
      roughness: 0.96,
    }),
    makePBRMaterial(createDesertRockPBR('#c17d52', 809, 3, 3), {
      normalScale: new THREE.Vector2(1.35, 1.35),
      aoMapIntensity: 0.85,
      vertexColors: true,
      roughness: 0.94,
    }),
  ];

  function buildRealisticMesa(m, seed, mat, isPeak = false) {
    const radSegs = 40;
    const hSegs = 18;
    const geo = new THREE.CylinderGeometry(m.rTop, m.rBot, m.h, radSegs, hSegs, false);
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    const colors = new Float32Array(pos.count * 3);

    const colSand = new THREE.Color(0xd2ad84);
    const colCliff = new THREE.Color(0xf2e4d6);
    const colBandDark = new THREE.Color(0x9e7a66);
    const colCap = new THREE.Color(0xc8a484);
    const colPeakRed = new THREE.Color(0xb66c44);
    const colPeakRedDark = new THREE.Color(0x884c30);
    const colPeakGray = new THREE.Color(0x6e7b85);
    const colPeakGrayDark = new THREE.Color(0x46515b);
    const colPeakSnow = new THREE.Color(0xf0f7ff);
    const tmpCol = new THREE.Color();
    const tmpAlpinePeak = new THREE.Color();
    const rotY = seed * 0.7;
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      // t = 0 at base, t = 1 at plateau top
      const t = THREE.MathUtils.clamp((y + m.h / 2) / m.h, 0, 1);
      const r = Math.hypot(x, z);
      const ang = Math.atan2(z, x);

      // Multi-frequency angular silhouette for craggy ridges & erosion gullies
      const ridge1 = Math.sin(ang * 3 + seed * 1.1) * 0.14;
      const ridge2 = Math.cos(ang * 5 - seed * 0.7) * 0.085;
      const ridge3 = Math.sin(ang * 9 + seed * 2.3 + t * 2.4) * 0.048;
      const gully = -Math.pow(Math.abs(Math.sin(ang * 7 + seed * 0.4 + Math.sin(t * 4) * 0.2)), 5) * 0.12 * (1 - t * 0.35);
      const crag = 1 + ridge1 + ridge2 + ridge3 + gully;

      // Iconic Western cliff profile: wide sloping talus apron -> stepped cliff -> sheer caprock
      let profile = 1.0;
      if (!isPeak) {
        if (t < 0.34) {
          // Broad sloping scree / talus fan at bottom
          const f = t / 0.34;
          profile = 1.18 - f * 0.34;
        } else if (t < 0.72) {
          // Stepped sedimentary ledges
          const f = (t - 0.34) / 0.38;
          const step = Math.sin(f * Math.PI * 6) * 0.032;
          profile = 0.84 - f * 0.18 + step;
        } else {
          // Steep sheer upper caprock rim
          const f = (t - 0.72) / 0.28;
          profile = 0.66 - f * 0.08;
        }
      } else {
        // Distant jagged mountain peak silhouette
        const taper = Math.pow(1 - t, 0.72);
        const step = Math.sin(t * Math.PI * 7 + ang * 2) * 0.045;
        profile = 0.28 + taper * 0.92 + step;
      }

      const scaleR = crag * profile;
      const nx = x * scaleR;
      const nz = z * scaleR;

      // Weathered undulating plateau top / craggy ridge peak
      let ny = y;
      if (t > 0.94 && r < m.rTop * 0.99) {
        const edgeFade = THREE.MathUtils.clamp(r / Math.max(0.1, m.rTop), 0, 1);
        const bump =
          (Math.sin(x * 0.18 + seed) * Math.cos(z * 0.16 - seed * 0.5) * 1.4 +
            Math.sin((x + z) * 0.32) * 0.65) *
          (isPeak ? 2.6 : 1.0);
        ny += bump * (isPeak ? 1.2 - edgeFade * 0.4 : 0.45 + 0.55 * edgeFade);
        if (isPeak && edgeFade < 0.45) {
          ny += (0.45 - edgeFade) * m.h * 0.28;
        }
      }

      pos.setXYZ(i, nx, ny, nz);

      // Clean cylindrical UV mapping scaled to rock perimeter & height (avoids stretched streaks)
      const uVal = (ang / (Math.PI * 2) + 0.5) * 2.5;
      const vVal = t * (m.h / 28);
      uv.setXY(i, uVal, vVal);

      // Height-based vertex coloring multiplied by PBR rock texture
      if (!isPeak) {
        if (t < 0.22) {
          tmpCol.copy(colSand).lerp(colCliff, t / 0.22);
        } else if (t < 0.85) {
          const band = 0.5 + 0.5 * Math.sin(t * Math.PI * 10 + seed * 0.9);
          tmpCol.copy(colCliff).lerp(colBandDark, band * 0.38);
        } else {
          tmpCol.copy(colCliff).lerp(colCap, (t - 0.85) / 0.15);
        }
      } else {
        // World-space side check: desert red-rock facing inward vs gray granite + snow facing green side
        const wx = m.x + nx * cosR + nz * sinR;
        const wz = m.z - nx * sinR + nz * cosR;
        const rWorld = Math.hypot(wx, wz);
        const rCenter = Math.hypot(m.x, m.z);
        const riverPeak = getRiverDistInfo(wx, wz);
        const northGreen = smoothstep(riverPeak.rCenterZ + 12, riverPeak.rCenterZ - 55, wz);
        const outwardMask = smoothstep(rCenter - 12, rCenter + 16, rWorld);
        const alpineSide = northGreen * outwardMask;

        const band = 0.5 + 0.5 * Math.sin(t * Math.PI * 10 + seed * 0.9);
        tmpCol.copy(colPeakRed).lerp(colPeakRedDark, band * 0.42);

        if (alpineSide > 0.01) {
          tmpAlpinePeak.copy(colPeakGray).lerp(colPeakGrayDark, band * 0.45);
          const snowN = Math.sin(ang * 5 + seed * 1.4) * 0.07;
          const snowT = smoothstep(0.56 + snowN, 0.78 + snowN, t);
          if (snowT > 0.01) {
            tmpAlpinePeak.lerp(colPeakSnow, snowT);
          }
          tmpCol.lerp(tmpAlpinePeak, alpineSide);
        }
      }
      // Subtle ambient darkening inside vertical erosion gullies
      const aoTint = THREE.MathUtils.clamp(1 + gully * 1.9, 0.72, 1.0);
      colors[i * 3] = tmpCol.r * aoTint;
      colors[i * 3 + 1] = tmpCol.g * aoTint;
      colors[i * 3 + 2] = tmpCol.b * aoTint;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    // Copy UV to uv1 so Three.js PBR aoMap samples properly
    geo.setAttribute('uv1', new THREE.BufferAttribute(uv.array.slice(), 2));
    geo.computeVertexNormals();

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(m.x, m.h / 2 - 3.2, m.z);
    mesh.rotation.y = seed * 0.7;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  const mesaConfigs = [
    { x: -165, z: -155, rTop: 24, rBot: 50, h: 46 },
    { x: -115, z: -210, rTop: 26, rBot: 54, h: 52 },
    { x: 118, z: -195, rTop: 28, rBot: 56, h: 54 },
    { x: 175, z: -125, rTop: 26, rBot: 54, h: 50 },
    { x: 205, z: 38, rTop: 32, rBot: 62, h: 46 },
    { x: 145, z: 185, rTop: 28, rBot: 56, h: 44 },
    { x: -165, z: 155, rTop: 30, rBot: 58, h: 42 },
    { x: -195, z: -8, rTop: 24, rBot: 50, h: 40 },
  ];
  mesaConfigs.forEach((m, i) => {
    const mesa = buildRealisticMesa(m, i + 1, mesaMats[i % mesaMats.length], false);
    group.add(mesa);
    const r = m.rBot * 0.88;
    colliders.push({
      minX: m.x - r,
      maxX: m.x + r,
      minZ: m.z - r,
      maxZ: m.z + r,
      maxY: m.h,
    });
  });

  // Dramatic sculpted high rock peaks crowning the surrounding mountain ring
  // (leaving the northern valley pass around x=0, z<0 completely open!)
  const peakConfigs = [
    { x: -155, z: -340, rTop: 20, rBot: 82, h: 145 },
    { x: -290, z: -235, rTop: 24, rBot: 88, h: 152 },
    { x: -368, z: -60, rTop: 22, rBot: 84, h: 138 },
    { x: -345, z: 140, rTop: 26, rBot: 88, h: 148 },
    { x: -215, z: 310, rTop: 22, rBot: 84, h: 142 },
    { x: -20, z: 365, rTop: 24, rBot: 90, h: 156 },
    { x: 195, z: 318, rTop: 20, rBot: 86, h: 146 },
    { x: 342, z: 155, rTop: 24, rBot: 88, h: 144 },
    { x: 372, z: -45, rTop: 22, rBot: 84, h: 150 },
    { x: 292, z: -235, rTop: 26, rBot: 88, h: 155 },
    { x: 162, z: -338, rTop: 20, rBot: 82, h: 144 },
  ];
  const peakNeutralMat = makePBRMaterial(createAlpineGranitePBR(1125, 3, 2), {
    normalScale: new THREE.Vector2(1.65, 1.65),
    aoMapIntensity: 0.92,
    vertexColors: true,
    roughness: 0.92,
  });
  peakConfigs.forEach((m, i) => {
    const peak = buildRealisticMesa(m, i + 21, peakNeutralMat, true);
    group.add(peak);
  });

  // --- 3. The Saloon + 5 Distinct 3-Story Western Houses ---
  // West side of street faces +X (rotY = Math.PI / 2)
  // East side of street faces -X (rotY = -Math.PI / 2)
  const buildings = [
    // Iconic Saloon (prominent centerpiece on West side)
    {
      name: 'Saloon U Strieborného Bizóna',
      subtitle: 'Hlavná ulica · Saloon',
      x: -14.8,
      z: -4,
      rotY: Math.PI / 2,
      width: 12.2,
      depth: 8.6,
      floors: 3,
      floorHeight: 3.35,
      wallHex: '#7d4d30',
      trimHex: '#3c2112',
      shutterHex: '#5e2319',
      roofHex: '#432d1f',
      porchDepth: 3.0,
      falseFrontStyle: 'saloon',
      hasSecondBalcony: true,
      isSaloon: true,
      signTitle: 'SALOON',
      signSub: 'U STRIEBORNÉHO BIZÓNA',
      seed: 10,
    },
    // House 1: Hotel (East side, opposite Saloon)
    {
      name: 'Hotel Zlatá Podkova',
      subtitle: '3-poschodový hotel',
      x: 14.8,
      z: -6,
      rotY: -Math.PI / 2,
      width: 11.4,
      depth: 8.2,
      floors: 3,
      floorHeight: 3.45,
      wallHex: '#b8945e',
      trimHex: '#5b3c22',
      shutterHex: '#63422b',
      roofHex: '#543c2a',
      porchDepth: 2.7,
      falseFrontStyle: 'stepped',
      hasSecondBalcony: true,
      signTitle: 'HOTEL',
      signSub: 'ZLATÁ PODKOVA',
      seed: 21,
    },
    // House 2: General Store (West side, south of Saloon)
    {
      name: 'Obchod a Zásoby',
      subtitle: 'Zmiešaný tovar',
      x: -14.2,
      z: 16,
      rotY: Math.PI / 2,
      width: 10.6,
      depth: 7.8,
      floors: 3,
      floorHeight: 3.15,
      wallHex: '#7f8368',
      trimHex: '#463726',
      shutterHex: '#575a45',
      roofHex: '#4a3d2f',
      porchDepth: 2.8,
      falseFrontStyle: 'gable',
      hasSecondBalcony: false,
      hasAwning: true,
      awningColors: ['#8c3728', '#e8d7b6'],
      hasHoist: true,
      signTitle: 'ZÁSOBY',
      signSub: 'OBCHOD PRE ZÁLESÁKOV',
      seed: 33,
    },
    // House 3: Sheriff & Telegraph Office (East side, south of Hotel)
    {
      name: 'Dom Šerifa & Telegraf',
      subtitle: 'Úrad a pošta',
      x: 14.4,
      z: 14.5,
      rotY: -Math.PI / 2,
      width: 9.2,
      depth: 7.6,
      floors: 3,
      floorHeight: 3.2,
      wallHex: '#5e6a73',
      trimHex: '#2f3236',
      shutterHex: '#3e4449',
      roofHex: '#3c3530',
      porchDepth: 2.5,
      falseFrontStyle: 'flat',
      hasSecondBalcony: true,
      barredGround: true,
      signTitle: 'ŠERIF',
      signSub: 'TELEGRAF · POŠTA',
      seed: 44,
    },
    // House 4: Frontier Bank (West side, north of Saloon)
    {
      name: 'Pohraničná Banka',
      subtitle: 'Banka a zmenáreň',
      x: -14.0,
      z: -22.5,
      rotY: Math.PI / 2,
      width: 8.6,
      depth: 7.4,
      floors: 3,
      floorHeight: 3.55,
      wallHex: '#b38d68',
      trimHex: '#4d271c',
      shutterHex: '#5a2e22',
      roofHex: '#4c3227',
      porchDepth: 2.4,
      falseFrontStyle: 'cornice',
      hasSecondBalcony: true,
      isStone: true,
      hasChimney: false,
      signTitle: 'BANKA',
      signSub: 'ZLATO & ZMENÁREŇ',
      seed: 55,
    },
    // House 5: Penzión & Dielňa (East side, north of Hotel)
    {
      name: 'Penzión & Dielňa',
      subtitle: 'Ubytovanie a kováč',
      x: 14.6,
      z: -24,
      rotY: -Math.PI / 2,
      width: 9.8,
      depth: 7.5,
      floors: 3,
      floorHeight: 3.05,
      wallHex: '#9e6244',
      trimHex: '#492c1d',
      shutterHex: '#553a2a',
      roofHex: '#463022',
      porchDepth: 2.5,
      falseFrontStyle: 'gable',
      hasSecondBalcony: false,
      hasSideStairs: true,
      signTitle: 'PENZIÓN',
      signSub: 'DIELŇA · UBYTOVANIE',
      seed: 66,
    },
  ];

  buildings.forEach((cfg) => {
    const built = createWesternBuilding(cfg, shared);
    group.add(built.group);
    colliders.push(built.collider);
    if (built.extraColliders) {
      for (let i = 0; i < built.extraColliders.length; i++) {
        colliders.push(built.extraColliders[i]);
      }
    }
    walkables.push(built.walkable);
    locations.push(built.location);
    if (built.batwingDoors) {
      batwingRefs.push({ doors: built.batwingDoors, worldPos: built.doorWorld });
    }
  });

  // Small iconic whitewashed Western wooden church near the north-east edge beside the corral
  const church = createWesternChurch(
    {
      x: 15.6,
      z: -40.8,
      rotY: 0,
      width: 6.2,
      depth: 9.0,
      wallH: 4.6,
      porchDepth: 2.0,
    },
    shared
  );
  group.add(church.group);
  colliders.push(church.collider);
  walkables.push(church.walkable);
  locations.push(church.location);

  // --- 4. Street Props & Open-World Desert Storytelling ---
  // Street lantern posts along the main dusty road
  const postWoodMat = makePBRMaterial(createWoodPlankPBR('#4b311d', 470, true, 1, 2), {
    normalScale: new THREE.Vector2(0.85, 0.85),
  });
  [
    [-8.4, -13.5],
    [8.4, -15],
    [-8.4, 6.2],
    [8.4, 4.5],
    [-8.4, 24.5],
    [8.4, 24],
  ].forEach(([lx, lz]) => {
    addLanternPost(group, lx, lz, postWoodMat, shared.ironMat, shared.lanternGlowMat, lanternLights);
    colliders.push({
      minX: lx - 0.14,
      maxX: lx + 0.14,
      minZ: lz - 0.14,
      maxZ: lz + 0.14,
      maxY: 3.6,
    });
  });

  // Covered prairie wagon parked near the town edge
  const wagonCanvasMat = makePBRMaterial(createCanvasFabricPBR('#e6d4b3', 702, 2, 2), {
    normalScale: new THREE.Vector2(0.65, 0.65),
  });
  addPrairieWagon(group, -6.2, -33.5, 0.25, shared.porchDeckMat, wagonCanvasMat, shared.railMat);
  colliders.push({ minX: -8.0, maxX: -4.4, minZ: -35.8, maxZ: -31.2, maxY: 2.6 });

  // --- Wooden Horse Corral / Paddock at the North End of the Village ---
  const corralBounds = { minX: -9.0, maxX: 9.0, minZ: -52.0, maxZ: -38.0 };
  const corralGroup = new THREE.Group();
  corralGroup.name = 'VillageHorseCorral';
  const fenceWoodMat = makePBRMaterial(createWoodPlankPBR('#6a482c', 485, false, 2, 1), {
    normalScale: new THREE.Vector2(0.95, 0.95),
  });
  const hayMat = makePBRMaterial(createCanvasFabricPBR('#c9a252', 715, 2, 2), {
    normalScale: new THREE.Vector2(0.9, 0.9),
  });

  function addFenceSegment(x1, z1, x2, z2) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const midX = (x1 + x2) / 2;
    const midZ = (z1 + z2) / 2;
    const angle = Math.atan2(dx, dz);

    // Horizontal rails (3-rail western split-rail fence)
    [0.42, 0.88, 1.34].forEach((ry) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, len), fenceWoodMat);
      rail.position.set(midX, ry, midZ);
      rail.rotation.y = angle;
      rail.castShadow = true;
      rail.receiveShadow = true;
      corralGroup.add(rail);
    });

    // Vertical wooden posts along segment
    const postCount = Math.max(2, Math.round(len / 3.0) + 1);
    for (let i = 0; i < postCount; i++) {
      const t = i / (postCount - 1);
      const px = THREE.MathUtils.lerp(x1, x2, t);
      const pz = THREE.MathUtils.lerp(z1, z2, t);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.62, 0.22), postWoodMat);
      post.position.set(px, 0.81, pz);
      post.castShadow = true;
      post.receiveShadow = true;
      corralGroup.add(post);
    }

    // World AABB collider
    const pad = 0.18;
    colliders.push({
      minX: Math.min(x1, x2) - pad,
      maxX: Math.max(x1, x2) + pad,
      minZ: Math.min(z1, z2) - pad,
      maxZ: Math.max(z1, z2) + pad,
      maxY: 1.65,
    });
  }

  // North, West, East fences
  addFenceSegment(corralBounds.minX, corralBounds.minZ, corralBounds.maxX, corralBounds.minZ);
  addFenceSegment(corralBounds.minX, corralBounds.minZ, corralBounds.minX, corralBounds.maxZ);
  addFenceSegment(corralBounds.maxX, corralBounds.minZ, corralBounds.maxX, corralBounds.maxZ);

  // South fence facing the village street with a wide 4.8m open gateway (-2.4 to +2.4)
  addFenceSegment(corralBounds.minX, corralBounds.maxZ, -2.4, corralBounds.maxZ);
  addFenceSegment(2.4, corralBounds.maxZ, corralBounds.maxX, corralBounds.maxZ);

  // Tall western gateway posts + overhead wooden crossbar
  [-2.4, 2.4].forEach((gx) => {
    const gPost = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.3, 0.28), postWoodMat);
    gPost.position.set(gx, 1.65, corralBounds.maxZ);
    gPost.castShadow = true;
    gPost.receiveShadow = true;
    corralGroup.add(gPost);
  });
  const gateBeam = new THREE.Mesh(new THREE.BoxGeometry(5.3, 0.24, 0.24), postWoodMat);
  gateBeam.position.set(0, 3.18, corralBounds.maxZ);
  gateBeam.castShadow = true;
  corralGroup.add(gateBeam);

  // Open wooden gate swinging inward on the right post
  const openGatePivot = new THREE.Group();
  openGatePivot.position.set(2.35, 0, corralBounds.maxZ);
  openGatePivot.rotation.y = Math.PI * 0.62;
  [0.45, 0.9, 1.32].forEach((ry) => {
    const gRail = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.12, 0.09), fenceWoodMat);
    gRail.position.set(-1.18, ry, 0);
    gRail.castShadow = true;
    openGatePivot.add(gRail);
  });
  const gEnd = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.15, 0.11), fenceWoodMat);
  gEnd.position.set(-2.32, 0.88, 0);
  openGatePivot.add(gEnd);
  corralGroup.add(openGatePivot);

  // Subtle packed-dirt ground inside the corral
  const corralFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(17.4, 13.4),
    makePBRMaterial(createRoadGravelPBR(), {
      normalScale: new THREE.Vector2(0.85, 0.85),
      polygonOffset: true,
      polygonOffsetFactor: -2,
    })
  );
  corralFloor.rotation.x = -Math.PI / 2;
  corralFloor.position.set(0, 0.04, -45.0);
  corralFloor.receiveShadow = true;
  corralGroup.add(corralFloor);

  // Water trough inside north-west corner of the corral
  const corralTrough = new THREE.Group();
  corralTrough.position.set(-6.8, 0, -50.2);
  addBox(corralTrough, 2.6, 0.65, 1.0, shared.barrelMat, 0, 0.325, 0, true);
  const corralWater = new THREE.Mesh(
    new THREE.PlaneGeometry(2.3, 0.76),
    new THREE.MeshPhysicalMaterial({
      color: 0x3b6978,
      roughness: 0.06,
      metalness: 0.1,
      reflectivity: 1.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
    })
  );
  corralWater.rotation.x = -Math.PI / 2;
  corralWater.position.y = 0.62;
  corralTrough.add(corralWater);
  corralGroup.add(corralTrough);
  colliders.push({ minX: -8.1, maxX: -5.5, minZ: -50.7, maxZ: -49.7, maxY: 0.8 });

  // Hay bales stacked inside north-east corner of the corral
  [
    [6.6, 0.36, -50.1, 0.08],
    [6.9, 0.36, -48.9, -0.18],
    [6.75, 1.04, -49.5, 0.24],
  ].forEach(([hx, hy, hz, hrot]) => {
    const bale = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.68, 0.9), hayMat);
    bale.position.set(hx, hy, hz);
    bale.rotation.y = hrot;
    bale.castShadow = true;
    bale.receiveShadow = true;
    corralGroup.add(bale);
  });
  colliders.push({ minX: 5.7, maxX: 7.75, minZ: -50.65, maxZ: -48.35, maxY: 1.45 });

  // Warm corner lantern posts flanking the corral gate
  addLanternPost(corralGroup, -3.2, corralBounds.maxZ + 0.55, postWoodMat, shared.ironMat, shared.lanternGlowMat, lanternLights);
  addLanternPost(corralGroup, 3.2, corralBounds.maxZ + 0.55, postWoodMat, shared.ironMat, shared.lanternGlowMat, lanternLights);

  group.add(corralGroup);

  // --- Real-Time Verlet Cloth Simulation across village & open desert ---
  // (Placed after postWoodMat & corralBounds initialization)
  const clothSim = createClothSimulation();
  const makeClothMat = (hex, seed) =>
    makePBRMaterial(createCanvasFabricPBR(hex, seed, 2, 2), {
      normalScale: new THREE.Vector2(0.7, 0.7),
      side: THREE.DoubleSide,
    });

  function addFlagPole(fx, fz, poleH, flagW, flagH, hex, seed, rotY = 0) {
    const fy = sampleTerrainY(fx, fz);
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.08, poleH, 8),
      postWoodMat
    );
    pole.position.set(fx, fy + poleH * 0.5, fz);
    pole.castShadow = true;
    group.add(pole);

    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), shared.brassMat);
    finial.position.set(fx, fy + poleH + 0.06, fz);
    group.add(finial);

    clothSim.addCloth({
      parent: group,
      width: flagW,
      height: flagH,
      segX: 8,
      segY: 5,
      material: makeClothMat(hex, seed),
      position: new THREE.Vector3(fx + 0.05, fy + poleH - flagH * 0.5 - 0.1, fz),
      rotation: new THREE.Euler(0, rotY, 0),
      pinMode: 'left',
      gravity: -2.2,
      windFactor: 1.35,
      damping: 0.94,
    });
  }

  function addClothBannerLine(x1, y1, z1, x2, y2, z2, count, colors) {
    const p1 = new THREE.Vector3(x1, y1, z1);
    const p2 = new THREE.Vector3(x2, y2, z2);
    const ropeLen = p1.distanceTo(p2);
    const mid = p1.clone().add(p2).multiplyScalar(0.5);
    const rope = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, ropeLen, 6),
      shared.railMat
    );
    rope.position.copy(mid);
    rope.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      p2.clone().sub(p1).normalize()
    );
    group.add(rope);

    const dirYaw = Math.atan2(x2 - x1, z2 - z1) - Math.PI / 2;
    for (let i = 0; i < count; i++) {
      const t = (i + 1) / (count + 1);
      const px = THREE.MathUtils.lerp(x1, x2, t);
      const py = THREE.MathUtils.lerp(y1, y2, t) - 0.02;
      const pz = THREE.MathUtils.lerp(z1, z2, t);
      const cw = 0.85 + (i % 2) * 0.25;
      const ch = 0.95 + (i % 3) * 0.22;
      clothSim.addCloth({
        parent: group,
        width: cw,
        height: ch,
        segX: 5,
        segY: 6,
        material: makeClothMat(colors[i % colors.length], 910 + i * 17),
        position: new THREE.Vector3(px, py, pz),
        rotation: new THREE.Euler(0, dirYaw, 0),
        pinMode: 'top',
        gravity: -7.5,
        windFactor: 0.95,
        damping: 0.95,
      });
    }
  }

  // Flags on village buildings & Sheriff/Hotel/Bank/Saloon
  addFlagPole(9.2, 12.2, 6.2, 1.9, 1.15, '#2b4f6e', 751, 0);
  addFlagPole(9.2, -2.0, 5.8, 1.65, 1.0, '#9c3b28', 752, 0.1);
  addFlagPole(-9.0, -19.5, 6.0, 1.75, 1.05, '#c7953e', 753, -0.05);
  addFlagPole(-9.2, 0.8, 5.6, 1.6, 0.95, '#7e2a21', 754, 0.08);

  // Fluttering ranch pennants atop the Horse Corral gate posts
  addFlagPole(-2.4, corralBounds.maxZ, 4.9, 1.35, 0.72, '#b23a28', 761, 0);
  addFlagPole(2.4, corralBounds.maxZ, 4.9, 1.35, 0.72, '#d49d3f', 762, 0);

  // Overhead laundry & western festival cloth banners across the main street
  addClothBannerLine(-9.8, 6.6, -14.8, 9.8, 6.6, -14.8, 6, [
    '#e8d7b6', '#9e3b2a', '#4f6c82', '#d4a14a', '#7c8b68', '#c88c62',
  ]);
  addClothBannerLine(-9.8, 6.4, 6.2, 9.8, 6.4, 6.2, 5, [
    '#d9c39b', '#8d2f23', '#3b5c66', '#cc923b', '#e6d7bd',
  ]);

  // Billowing rear canvas flap on the parked Prairie Wagon
  clothSim.addCloth({
    parent: group,
    width: 1.95,
    height: 1.45,
    segX: 6,
    segY: 6,
    material: makeClothMat('#e6d4b3', 775),
    position: new THREE.Vector3(-5.65, 2.52, -31.35),
    rotation: new THREE.Euler(0, 0.25, 0),
    pinMode: 'top',
    gravity: -7.2,
    windFactor: 0.85,
    damping: 0.95,
  });

  // Open-world desert outpost shade canopies & camp flags
  const campSpots = [
    { x: 0, z: -92, color: '#9c3b28', rot: 0.2 },
    { x: 76, z: 12, color: '#3b6472', rot: -0.4 },
    { x: -78, z: 16, color: '#c7953e', rot: 0.5 },
    { x: 6, z: 86, color: '#7d8a64', rot: -0.15 },
  ];
  campSpots.forEach((camp, idx) => {
    const cy = sampleTerrainY(camp.x, camp.z);
    const cg = new THREE.Group();
    cg.position.set(camp.x, cy, camp.z);
    cg.rotation.y = camp.rot;

    const halfW = 2.4;
    const halfD = 1.9;
    const poleH = 2.9;
    [
      [-halfW, -halfD],
      [halfW, -halfD],
      [-halfW, halfD],
      [halfW, halfD],
    ].forEach(([px, pz]) => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.14, poleH, 0.14), postWoodMat);
      p.position.set(px, poleH * 0.5, pz);
      p.castShadow = true;
      cg.add(p);
    });
    group.add(cg);

    clothSim.addCloth({
      parent: cg,
      width: halfW * 2.02,
      height: halfD * 2.02,
      segX: 8,
      segY: 6,
      material: makeClothMat('#e8d6b4', 780 + idx * 11),
      position: new THREE.Vector3(0, poleH + 0.02, -halfD),
      rotation: new THREE.Euler(-Math.PI / 2, 0, 0),
      pinMode: 'sides',
      gravity: -2.4,
      windFactor: 0.65,
      damping: 0.94,
    });

    clothSim.addCloth({
      parent: cg,
      width: halfW * 1.95,
      height: 1.5,
      segX: 7,
      segY: 5,
      material: makeClothMat(camp.color, 790 + idx * 13),
      position: new THREE.Vector3(0, poleH, -halfD),
      rotation: new THREE.Euler(0, 0, 0),
      pinMode: 'top',
      gravity: -6.8,
      windFactor: 1.1,
      damping: 0.95,
    });

    addFlagPole(camp.x + 3.2, camp.z + 2.0, 5.4, 1.7, 1.0, camp.color, 795 + idx * 7, camp.rot);
  });

  // Populate map data for the minimap & full world map (empty outer world until user adds landmarks)
  const mapData = {
    worldLimit: 940,
    terrainSize: 2200,
    trails: [
      { points: villageRoadPts, width: VILLAGE_ROAD_HALF_W * 2 },
    ],
    mesas: (mesaConfigs || []).map((m) => ({
      x: m.x,
      z: m.z,
      rBot: m.rBot,
      rTop: m.rTop,
      h: m.h,
    })),
    buildings: buildings.map((b) => ({
      name: b.name,
      x: b.x,
      z: b.z,
      w: b.width,
      d: b.depth,
      rotY: b.rotY || 0,
      isSaloon: !!b.isSaloon,
    })),
    corral: corralBounds,
    mainRoads: [
      { x: 0, z: 0, w: 17.5, d: 115 },
      { x: 0, z: 10, w: 92, d: 12.5 },
    ],
    oasis: null,
    getValleyGrassFactor,
    getRiverDistInfo,
    getRingRadius,
    waterLevel: WATER_LEVEL,
    streams: streamPolylines.map((s) => s.pts),
    serpentineTrail: serpentinePts,
  };
  mapData.buildings.push({
    name: 'Drevený Kostolík',
    x: 15.6,
    z: -40.8,
    w: 6.2,
    d: 9.0,
    rotY: 0,
    isChurch: true,
  });

  // =========================================================================
  // --- LARGE WESTERN MEADOW VILLAGE (24 houses + square) ---
  // =========================================================================
  const westVillageGroup = new THREE.Group();
  group.add(westVillageGroup);

  const westCx = WEST_VILLAGE_CENTER.x;
  const westCz = WEST_VILLAGE_CENTER.z;
  const westY = WEST_VILLAGE_Y;

  // Village dirt/gravel streets & central square (raised 0.04m cleanly above flat meadow plain)
  const westRoadMat = makePBRMaterial(roadPBR, {
    normalScale: new THREE.Vector2(0.85, 0.85),
    polygonOffset: true,
    polygonOffsetFactor: -1,
    color: 0xdcc7a4,
  });
  const westRoadDefs = [
    { x: westCx, z: westCz, w: 176, d: 9.6 },          // Main E-W street
    { x: westCx, z: westCz, w: 9.6, d: 186 },          // Main N-S street
    { x: westCx, z: westCz - 58, w: 162, d: 7.0 },     // North lane
    { x: westCx, z: westCz + 58, w: 162, d: 7.0 },     // South lane
    { x: westCx, z: westCz, w: 28, d: 28 },            // Central square
  ];
  westRoadDefs.forEach((rd) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(rd.w, rd.d), westRoadMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(rd.x, westY + 0.04, rd.z);
    m.receiveShadow = true;
    westVillageGroup.add(m);
    mapData.mainRoads.push({ x: rd.x, z: rd.z, w: rd.w, d: rd.d });
  });

  // Wooden plank bridge where the desert-to-village road crosses the west meadow brook (near z = 10)
  {
    const westBrook = streamPolylines[0];
    let bx = -535;
    let bestDz = Infinity;
    for (let i = 0; i < westBrook.pts.length; i++) {
      const dz = Math.abs(westBrook.pts[i][1] - 10);
      if (dz < bestDz) {
        bestDz = dz;
        bx = westBrook.pts[i][0];
      }
    }
    const bz = 10;
    const bridgeHalfLen = 11.5; // spans the ~12.4m brook comfortably onto both banks
    const bridgeHalfW = 4.6;
    const eastBankY = sampleTerrainY(bx + bridgeHalfLen, bz);
    const westBankY = sampleTerrainY(bx - bridgeHalfLen, bz);
    const deckY = Math.max(eastBankY, westBankY, WATER_LEVEL + 1.8) + 0.28;

    const bridgeGroup = new THREE.Group();
    bridgeGroup.name = 'WestBrookBridge';
    group.add(bridgeGroup);

    const bridgeWoodMat = makePBRMaterial(createWoodPlankPBR('#6e4c30', 612, false, 3, 1), {
      normalScale: new THREE.Vector2(0.95, 0.95),
    });
    const bridgePostMat = makePBRMaterial(createWoodPlankPBR('#523822', 625, false, 1, 2), {
      normalScale: new THREE.Vector2(0.95, 0.95),
    });

    // Main wooden deck slab
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(bridgeHalfLen * 2, 0.32, bridgeHalfW * 2),
      bridgeWoodMat
    );
    deck.position.set(bx, deckY - 0.16, bz);
    deck.castShadow = true;
    deck.receiveShadow = true;
    bridgeGroup.add(deck);

    // Side approach ramps so horses & players step smoothly onto the bridge
    const rampLen = 4.0;
    [1, -1].forEach((dir) => {
      const bankX = bx + dir * (bridgeHalfLen + rampLen * 0.5);
      const bankY = sampleTerrainY(bx + dir * (bridgeHalfLen + rampLen), bz);
      const dy = deckY - bankY;
      const slopeLen = Math.hypot(rampLen, dy);
      const ramp = new THREE.Mesh(
        new THREE.BoxGeometry(slopeLen, 0.26, bridgeHalfW * 2),
        bridgeWoodMat
      );
      ramp.position.set(bankX, (deckY + bankY) * 0.5 - 0.13, bz);
      ramp.rotation.z = dir * Math.atan2(dy, rampLen) * -1;
      ramp.castShadow = true;
      ramp.receiveShadow = true;
      bridgeGroup.add(ramp);
    });

    // Longitudinal timber stringers beneath the deck
    [-bridgeHalfW + 0.6, 0, bridgeHalfW - 0.6].forEach((oz) => {
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(bridgeHalfLen * 2 + 0.8, 0.42, 0.38),
        bridgePostMat
      );
      beam.position.set(bx, deckY - 0.52, bz + oz);
      beam.castShadow = true;
      beam.receiveShadow = true;
      bridgeGroup.add(beam);
    });

    // Support pilings extending firmly down into the brook bed
    const pileXs = [-8.5, -3.0, 3.0, 8.5];
    const pileHeight = Math.max(4.5, deckY - (WATER_LEVEL - 2.5));
    pileXs.forEach((ox) => {
      [-bridgeHalfW + 0.55, bridgeHalfW - 0.55].forEach((oz) => {
        const pile = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24, 0.28, pileHeight, 8),
          bridgePostMat
        );
        pile.position.set(bx + ox, deckY - pileHeight * 0.5, bz + oz);
        pile.castShadow = true;
        bridgeGroup.add(pile);
      });
    });

    // Side railing posts & top/mid rails
    const postXs = [-11.0, -5.5, 0, 5.5, 11.0];
    [-1, 1].forEach((side) => {
      const rz = bz + side * (bridgeHalfW - 0.28);
      postXs.forEach((ox) => {
        const post = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 1.15, 0.24),
          bridgePostMat
        );
        post.position.set(bx + ox, deckY + 0.575, rz);
        post.castShadow = true;
        bridgeGroup.add(post);
      });
      [0.52, 1.02].forEach((ry) => {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(bridgeHalfLen * 2, 0.14, 0.14),
          bridgeWoodMat
        );
        rail.position.set(bx, deckY + ry, rz);
        rail.castShadow = true;
        bridgeGroup.add(rail);
      });
      // Soft side guardrail colliders
      colliders.push({
        minX: bx - bridgeHalfLen,
        maxX: bx + bridgeHalfLen,
        minZ: rz - 0.2,
        maxZ: rz + 0.2,
        maxY: deckY + 1.4,
      });
    });

    // Register bridge deck as walkable surface so players & horses cross above the water
    walkables.push({
      minX: bx - bridgeHalfLen - 1.5,
      maxX: bx + bridgeHalfLen + 1.5,
      minZ: bz - bridgeHalfW + 0.2,
      maxZ: bz + bridgeHalfW - 0.2,
      y: deckY,
    });
  }

  // Shared cottage materials (varied charming country palettes)
  const cottageWallMats = [
    new THREE.MeshStandardMaterial({ color: 0xeae0cc, roughness: 0.88, metalness: 0.02 }), // warm cream plaster
    new THREE.MeshStandardMaterial({ color: 0xc8a982, roughness: 0.90, metalness: 0.02 }), // honey timber
    new THREE.MeshStandardMaterial({ color: 0xd5dfc9, roughness: 0.88, metalness: 0.02 }), // soft sage plaster
    new THREE.MeshStandardMaterial({ color: 0xdcc2a8, roughness: 0.90, metalness: 0.02 }), // warm sand stucco
    new THREE.MeshStandardMaterial({ color: 0xb99672, roughness: 0.92, metalness: 0.02 }), // aged oak cabin
    new THREE.MeshStandardMaterial({ color: 0xcfd6dc, roughness: 0.88, metalness: 0.02 }), // pale slate-blue
  ];
  const cottageRoofMats = [
    new THREE.MeshStandardMaterial({ color: 0x8b4632, roughness: 0.86, metalness: 0.04 }), // terracotta tile
    new THREE.MeshStandardMaterial({ color: 0x5c4738, roughness: 0.92, metalness: 0.02 }), // cedar shingle
    new THREE.MeshStandardMaterial({ color: 0x454f52, roughness: 0.84, metalness: 0.08 }), // dark slate
    new THREE.MeshStandardMaterial({ color: 0x6e4b36, roughness: 0.90, metalness: 0.03 }), // warm brown shingle
  ];
  const cottageStoneMat = new THREE.MeshStandardMaterial({ color: 0x7c7972, roughness: 0.95, metalness: 0.02 });
  const cottageTrimMat = new THREE.MeshStandardMaterial({ color: 0x5a4230, roughness: 0.88, metalness: 0.02 });
  const cottageDoorMat = new THREE.MeshStandardMaterial({ color: 0x4b3220, roughness: 0.86, metalness: 0.04 });
  const cottageWinMat = new THREE.MeshStandardMaterial({
    color: 0x3b4d5a,
    emissive: 0xd9a85b,
    emissiveIntensity: 0.35,
    roughness: 0.28,
    metalness: 0.15,
  });
  const cottageHayMat = new THREE.MeshStandardMaterial({ color: 0xc8aa58, roughness: 0.96, metalness: 0.0 });

  // Helper to build a varied pitched-roof meadow cottage/house
  function addMeadowHouse(cfg) {
    const {
      x,
      z,
      w,
      d,
      h,
      roofH,
      rotY = 0,
      wallIdx = 0,
      roofIdx = 0,
      hasPorch = false,
      hasChimney = true,
      hasHay = false,
    } = cfg;

    const g = new THREE.Group();
    const gy = sampleTerrainY(x, z);
    g.position.set(x, gy, z);
    g.rotation.y = rotY;

    const wallMat = cottageWallMats[wallIdx % cottageWallMats.length];
    const roofMat = cottageRoofMats[roofIdx % cottageRoofMats.length];

    // Stone foundation plinth (sinks 0.45m below ground so no floating corners on gentle slopes)
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 0.9, d + 0.35), cottageStoneMat);
    plinth.position.y = 0.05;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    g.add(plinth);

    // Main wall body
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    body.position.y = 0.45 + h * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Corner timber beams for cozy rustic detail
    const beamGeo = new THREE.BoxGeometry(0.24, h + 0.04, 0.24);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const beam = new THREE.Mesh(beamGeo, cottageTrimMat);
        beam.position.set(sx * (w * 0.5 - 0.08), 0.45 + h * 0.5, sz * (d * 0.5 - 0.08));
        g.add(beam);
      }
    }

    // Pitched gable roof using extruded triangle shape along X axis
    const overhangX = 0.55;
    const overhangZ = 0.65;
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-(d * 0.5 + overhangZ), 0);
    roofShape.lineTo(0, roofH);
    roofShape.lineTo(d * 0.5 + overhangZ, 0);
    roofShape.closePath();

    const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
      depth: w + overhangX * 2,
      bevelEnabled: false,
    });
    roofGeo.rotateY(Math.PI / 2);
    roofGeo.translate(-(w * 0.5 + overhangX), 0.45 + h - 0.05, 0);
    const roofMesh = new THREE.Mesh(roofGeo, roofMat);
    roofMesh.castShadow = true;
    roofMesh.receiveShadow = true;
    g.add(roofMesh);

    // Front gable triangle infill so side walls close cleanly up to the ridge
    const ridgeCap = new THREE.Mesh(new THREE.BoxGeometry(w + overhangX * 2 + 0.08, 0.22, 0.28), cottageTrimMat);
    ridgeCap.position.set(0, 0.45 + h + roofH - 0.05, 0);
    g.add(ridgeCap);

    // Door (on +Z local face)
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.18, 2.25, 0.16), cottageDoorMat);
    door.position.set(0, 0.45 + 1.125, d * 0.5 + 0.02);
    g.add(door);
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.38, 2.4, 0.1), cottageTrimMat);
    doorFrame.position.set(0, 0.45 + 1.2, d * 0.5 + 0.01);
    g.add(doorFrame);

    // Windows (front, back, and sides)
    const winW = 1.05;
    const winH = 1.15;
    const winY = 0.45 + Math.min(h * 0.55, 2.15);
    const frontOffsets = w >= 8.4 ? [-w * 0.30, w * 0.30] : [-w * 0.28, w * 0.28];
    frontOffsets.forEach((wx) => {
      const wf = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.18, winH + 0.18, 0.08), cottageTrimMat);
      wf.position.set(wx, winY, d * 0.5 + 0.02);
      g.add(wf);
      const wg = new THREE.Mesh(new THREE.BoxGeometry(winW, winH, 0.12), cottageWinMat);
      wg.position.set(wx, winY, d * 0.5 + 0.03);
      g.add(wg);

      // Rear window
      const wb = wf.clone();
      wb.position.z = -(d * 0.5 + 0.02);
      g.add(wb);
      const wbg = wg.clone();
      wbg.position.z = -(d * 0.5 + 0.03);
      g.add(wbg);
    });
    // Side windows
    for (const sx of [-1, 1]) {
      const swf = new THREE.Mesh(new THREE.BoxGeometry(0.08, winH + 0.18, winW + 0.18), cottageTrimMat);
      swf.position.set(sx * (w * 0.5 + 0.02), winY, 0);
      g.add(swf);
      const swg = new THREE.Mesh(new THREE.BoxGeometry(0.12, winH, winW), cottageWinMat);
      swg.position.set(sx * (w * 0.5 + 0.03), winY, 0);
      g.add(swg);
    }

    // Optional covered front porch
    if (hasPorch) {
      const porchD = 2.0;
      const porchW = w * 0.84;
      const deck = new THREE.Mesh(new THREE.BoxGeometry(porchW, 0.28, porchD), cottageTrimMat);
      deck.position.set(0, 0.34, d * 0.5 + porchD * 0.5);
      deck.receiveShadow = true;
      g.add(deck);
      const awning = new THREE.Mesh(new THREE.BoxGeometry(porchW + 0.4, 0.18, porchD + 0.3), roofMat);
      awning.position.set(0, 0.45 + Math.min(h - 0.55, 2.85), d * 0.5 + porchD * 0.5);
      awning.rotation.x = 0.18;
      awning.castShadow = true;
      g.add(awning);
      const postH = Math.min(h - 0.65, 2.7);
      for (const px of [-porchW * 0.45, 0, porchW * 0.45]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, postH, 0.18), cottageTrimMat);
        post.position.set(px, 0.45 + postH * 0.5, d * 0.5 + porchD - 0.18);
        post.castShadow = true;
        g.add(post);
      }
    }

    // Stone chimney
    if (hasChimney) {
      const chimH = h + roofH + 0.8;
      const chim = new THREE.Mesh(new THREE.BoxGeometry(0.85, chimH, 0.85), cottageStoneMat);
      chim.position.set(w * 0.28, 0.45 + chimH * 0.5 - 0.3, -d * 0.18);
      chim.castShadow = true;
      g.add(chim);
      const chimCap = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.22, 1.12), cottageStoneMat);
      chimCap.position.set(w * 0.28, 0.45 + chimH - 0.22, -d * 0.18);
      g.add(chimCap);
    }

    // Optional hay bale beside outer farmhouses
    if (hasHay) {
      const bale = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.25, 10), cottageHayMat);
      bale.rotation.z = Math.PI / 2;
      bale.position.set(-(w * 0.5 + 1.35), 0.72, -d * 0.15);
      bale.castShadow = true;
      bale.receiveShadow = true;
      g.add(bale);
    }

    westVillageGroup.add(g);

    // Axis-aligned collider (all cottages use 0 or Math.PI rotation so W/D align cleanly)
    const porchExtra = hasPorch ? 1.8 : 0;
    const zMinOff = rotY === 0 ? -d * 0.5 - 0.2 : -d * 0.5 - porchExtra - 0.2;
    const zMaxOff = rotY === 0 ? d * 0.5 + porchExtra + 0.2 : d * 0.5 + 0.2;
    colliders.push({
      minX: x - w * 0.5 - 0.25,
      maxX: x + w * 0.5 + 0.25,
      minZ: z + zMinOff,
      maxZ: z + zMaxOff,
      maxY: gy + h + roofH + 0.5,
    });

    // Register on minimap & world map (no name label)
    mapData.buildings.push({
      x,
      z,
      w,
      d,
      rotY,
    });
  }

  // 24 distinct cottages & farmhouses arranged along the 4 streets
  const westVillageHouses = [
    // Row 1: North side of North Lane (z = -54), facing South (rotY = 0) — 6 houses
    { x: -768, z: -64, w: 9.2, d: 7.4, h: 4.1, roofH: 2.7, rotY: 0, wallIdx: 0, roofIdx: 0, hasPorch: true, hasHay: true },
    { x: -742, z: -64, w: 8.6, d: 7.0, h: 3.9, roofH: 2.5, rotY: 0, wallIdx: 2, roofIdx: 1, hasPorch: false },
    { x: -720, z: -64, w: 9.0, d: 7.2, h: 4.2, roofH: 2.8, rotY: 0, wallIdx: 1, roofIdx: 2, hasPorch: true },
    { x: -690, z: -64, w: 9.4, d: 7.4, h: 4.3, roofH: 2.9, rotY: 0, wallIdx: 3, roofIdx: 0, hasPorch: true },
    { x: -668, z: -64, w: 8.4, d: 6.8, h: 3.8, roofH: 2.4, rotY: 0, wallIdx: 4, roofIdx: 3, hasPorch: false },
    { x: -642, z: -64, w: 9.0, d: 7.2, h: 4.0, roofH: 2.6, rotY: 0, wallIdx: 5, roofIdx: 2, hasPorch: true, hasHay: true },

    // Row 2: South side of North Lane (z = -48), facing North (rotY = Math.PI) — 4 houses
    { x: -762, z: -31, w: 8.8, d: 7.0, h: 4.0, roofH: 2.6, rotY: Math.PI, wallIdx: 1, roofIdx: 0, hasPorch: true },
    { x: -732, z: -31, w: 9.2, d: 7.4, h: 4.1, roofH: 2.7, rotY: Math.PI, wallIdx: 0, roofIdx: 2, hasPorch: false },
    { x: -678, z: -31, w: 8.8, d: 7.2, h: 4.0, roofH: 2.6, rotY: Math.PI, wallIdx: 2, roofIdx: 3, hasPorch: true },
    { x: -648, z: -31, w: 9.0, d: 7.0, h: 4.1, roofH: 2.6, rotY: Math.PI, wallIdx: 3, roofIdx: 1, hasPorch: false },

    // Row 3: North side of Main EW Road (z = 10), facing South (rotY = 0) — 4 houses
    { x: -768, z: -8, w: 9.4, d: 7.6, h: 4.4, roofH: 2.8, rotY: 0, wallIdx: 4, roofIdx: 1, hasPorch: true },
    { x: -736, z: -8, w: 11.2, d: 8.4, h: 5.2, roofH: 3.1, rotY: 0, wallIdx: 0, roofIdx: 0, hasPorch: true },
    { x: -674, z: -8, w: 10.6, d: 8.0, h: 4.9, roofH: 3.0, rotY: 0, wallIdx: 5, roofIdx: 2, hasPorch: true },
    { x: -642, z: -8, w: 9.2, d: 7.4, h: 4.2, roofH: 2.7, rotY: 0, wallIdx: 1, roofIdx: 3, hasPorch: false },

    // Row 4: South side of Main EW Road (z = 10), facing North (rotY = Math.PI) — 4 houses
    { x: -768, z: 28, w: 9.0, d: 7.4, h: 4.1, roofH: 2.6, rotY: Math.PI, wallIdx: 2, roofIdx: 3, hasPorch: false, hasHay: true },
    { x: -736, z: 28, w: 10.4, d: 8.0, h: 4.6, roofH: 2.8, rotY: Math.PI, wallIdx: 3, roofIdx: 2, hasPorch: true },
    { x: -674, z: 28, w: 10.2, d: 7.8, h: 4.8, roofH: 2.9, rotY: Math.PI, wallIdx: 0, roofIdx: 1, hasPorch: true },
    { x: -642, z: 28, w: 9.4, d: 7.4, h: 4.2, roofH: 2.7, rotY: Math.PI, wallIdx: 4, roofIdx: 0, hasPorch: false },

    // Row 5: North side of South Lane (z = 68), facing South (rotY = 0) — 2 spacious houses
    { x: -748, z: 51, w: 9.4, d: 7.4, h: 4.1, roofH: 2.7, rotY: 0, wallIdx: 1, roofIdx: 2, hasPorch: true },
    { x: -662, z: 51, w: 9.2, d: 7.2, h: 4.2, roofH: 2.6, rotY: 0, wallIdx: 2, roofIdx: 0, hasPorch: true },

    // Row 6: South side of South Lane (z = 68), facing North (rotY = Math.PI) — 4 farmhouses
    { x: -766, z: 85, w: 9.6, d: 7.6, h: 4.2, roofH: 2.8, rotY: Math.PI, wallIdx: 3, roofIdx: 1, hasPorch: true, hasHay: true },
    { x: -732, z: 85, w: 8.8, d: 7.0, h: 4.0, roofH: 2.5, rotY: Math.PI, wallIdx: 5, roofIdx: 3, hasPorch: false },
    { x: -678, z: 85, w: 9.0, d: 7.2, h: 4.1, roofH: 2.6, rotY: Math.PI, wallIdx: 0, roofIdx: 2, hasPorch: true },
    { x: -644, z: 85, w: 9.6, d: 7.6, h: 4.3, roofH: 2.8, rotY: Math.PI, wallIdx: 4, roofIdx: 0, hasPorch: true, hasHay: true },
  ];
  westVillageHouses.forEach(addMeadowHouse);

  // Central stone village well in the middle of the square
  const wellG = new THREE.Group();
  wellG.position.set(westCx, westY, westCz);
  const wellBase = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.7, 1.15, 12), cottageStoneMat);
  wellBase.position.y = 0.575;
  wellBase.castShadow = true;
  wellBase.receiveShadow = true;
  wellG.add(wellBase);
  const wellWater = new THREE.Mesh(
    new THREE.CircleGeometry(1.22, 12),
    new THREE.MeshPhysicalMaterial({ color: 0x2d6c80, roughness: 0.08, metalness: 0.1 })
  );
  wellWater.rotation.x = -Math.PI / 2;
  wellWater.position.y = 0.85;
  wellG.add(wellWater);
  for (const sx of [-1.25, 1.25]) {
    const wp = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.5, 0.18), cottageTrimMat);
    wp.position.set(sx, 1.8, 0);
    wp.castShadow = true;
    wellG.add(wp);
  }
  const wellRoofGeo = new THREE.ConeGeometry(2.1, 1.25, 4);
  wellRoofGeo.rotateY(Math.PI / 4);
  const wellRoof = new THREE.Mesh(wellRoofGeo, cottageRoofMats[0]);
  wellRoof.position.y = 3.45;
  wellRoof.castShadow = true;
  wellG.add(wellRoof);
  westVillageGroup.add(wellG);
  colliders.push({
    minX: westCx - 1.75,
    maxX: westCx + 1.75,
    minZ: westCz - 1.75,
    maxZ: westCz + 1.75,
    maxY: westY + 4.1,
  });

  // Village banner flagpole near the square corner
  addFlagPole(westCx + 10.5, westCz - 10.5, 7.6, 2.3, 1.35, '#3b7d4e', 815, 0.4);

  // Cozy wooden benches facing the square well
  [
    [westCx - 6.2, westCz, Math.PI / 2],
    [westCx + 6.2, westCz, -Math.PI / 2],
    [westCx, westCz - 6.2, 0],
    [westCx, westCz + 6.2, Math.PI],
  ].forEach(([bx, bz, bry]) => {
    const bench = new THREE.Group();
    bench.position.set(bx, westY, bz);
    bench.rotation.y = bry;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.14, 0.55), cottageTrimMat);
    seat.position.y = 0.52;
    seat.castShadow = true;
    bench.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.48, 0.1), cottageTrimMat);
    back.position.set(0, 0.88, -0.22);
    back.castShadow = true;
    bench.add(back);
    for (const lx of [-0.95, 0.95]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 0.46), cottageTrimMat);
      leg.position.set(lx, 0.26, 0);
      bench.add(leg);
    }
    westVillageGroup.add(bench);
  });

  // Water trough outside the Hotel / Saloon edge
  const trough = new THREE.Group();
  trough.position.set(8.6, 0, -1.0);
  addBox(trough, 1.0, 0.65, 2.5, shared.barrelMat, 0, 0.325, 0, true);
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(0.76, 2.2),
    new THREE.MeshPhysicalMaterial({
      color: 0x3b6978,
      roughness: 0.06,
      metalness: 0.1,
      reflectivity: 1.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
    })
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.62;
  trough.add(water);
  group.add(trough);
  colliders.push({ minX: 8.1, maxX: 9.1, minZ: -2.25, maxZ: 0.25, maxY: 0.8 });

  // --- Instanced Geometry Helper (low draw-call open-world detail) ---
  const dummy = new THREE.Object3D();
  const instColor = new THREE.Color();
  function insideTownCore(wx, wz) {
    // Buildings, main street, horse corral, and prairie wagon
    if (Math.abs(wx) < 23 && wz > -58 && wz < 34) return true;
    if (Math.abs(wx) < 12 && wz > -55 && wz < -34) return true;
    if (wx > -10 && wx < -2.5 && wz > -37 && wz < -29) return true;
    return false;
  }
  function onAnyRoad(wx, wz) {
    if (Math.abs(wx) < 10.5 && Math.abs(wz) < 59) return true;
    if (Math.abs(wz - 10) < 8.5 && Math.abs(wx) < 48) return true;
    return false;
  }
  function clusterDensity(wx, wz) {
    const n =
      Math.sin(wx * 0.045 + 0.7) * Math.cos(wz * 0.045 - 0.3) * 0.55 +
      Math.sin((wx - wz) * 0.028) * 0.3 +
      Math.cos(wx * 0.09 + wz * 0.07) * 0.15;
    return THREE.MathUtils.clamp((n + 1.0) * 0.5, 0, 1);
  }
  let iSeed = 9001;
  function iRand() {
    iSeed = (iSeed * 1664525 + 1013904223) >>> 0;
    return iSeed / 4294967296;
  }
  function sampleWorldPos(minDist, maxDist, avoidRoads = true, useClusters = false) {
    for (let attempt = 0; attempt < 24; attempt++) {
      const angle = iRand() * Math.PI * 2;
      // sqrt gives uniform area distribution across the entire disk instead of bunching at center
      const r = Math.sqrt(THREE.MathUtils.lerp(minDist * minDist, maxDist * maxDist, iRand()));
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;
      if (insideTownCore(x, z)) continue;
      if (avoidRoads && onAnyRoad(x, z)) continue;
      if (useClusters && iRand() > clusterDensity(x, z) * 0.9 + 0.15) continue;
      return [x, z];
    }
    const angle = iRand() * Math.PI * 2;
    return [Math.cos(angle) * maxDist, Math.sin(angle) * maxDist];
  }

  // 1. Sculpted Instanced Saguaro Cacti (fluted pleated trunks, curved J-arms & crown flowers)
  function createFlutedCactusTrunkGeo(height = 3.8, baseR = 0.28, topR = 0.24, ribs = 14) {
    const geo = new THREE.CylinderGeometry(topR, baseR, height, ribs * 2, 18, false);
    geo.translate(0, height * 0.5, 0);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const r = Math.hypot(vx, vz);
      if (r < 0.001) continue;
      const t = vy / height;
      const angle = Math.atan2(vz, vx);
      // Natural swelling waist + slightly rooted base + smoothly rounded dome crown
      let profile = 1.0 + Math.sin(t * Math.PI) * 0.14 - (1 - t) * (1 - t) * 0.06;
      if (t > 0.86) {
        const capT = (t - 0.86) / 0.14;
        profile *= Math.sqrt(Math.max(0.02, 1.0 - capT * capT * 0.92));
      }
      const ribAmp = (0.085 + 0.03 * Math.sin(t * Math.PI)) * (t > 0.92 ? 0.35 : 1.0);
      const flute = 1.0 + Math.cos(angle * ribs) * ribAmp;
      const scale = profile * flute;
      pos.setX(i, vx * scale);
      pos.setZ(i, vz * scale);
    }
    geo.computeVertexNormals();
    return geo;
  }

  function createFlutedCactusArmGeo(ribs = 12) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.08, 0.0, 0.0),
      new THREE.Vector3(0.42, 0.02, 0.0),
      new THREE.Vector3(0.74, 0.22, 0.0),
      new THREE.Vector3(0.84, 0.68, 0.0),
      new THREE.Vector3(0.82, 1.38, 0.0),
    ]);
    const tubularSegs = 16;
    const radialSegs = ribs * 2;
    const geo = new THREE.TubeGeometry(curve, tubularSegs, 0.155, radialSegs, false);
    const pos = geo.attributes.position;
    const vCenter = new THREE.Vector3();
    const vDir = new THREE.Vector3();
    for (let ti = 0; ti <= tubularSegs; ti++) {
      const t = ti / tubularSegs;
      curve.getPointAt(t, vCenter);
      let taper = 1.0;
      if (t < 0.15) taper = 0.88 + t * 0.8;
      if (t > 0.84) {
        const capT = (t - 0.84) / 0.16;
        taper = Math.sqrt(Math.max(0.015, 1.0 - capT * capT * 0.96));
      }
      for (let ri = 0; ri <= radialSegs; ri++) {
        const idx = ti * (radialSegs + 1) + ri;
        const angle = (ri / radialSegs) * Math.PI * 2;
        const flute = 1.0 + Math.cos(angle * ribs) * 0.095 * (t > 0.9 ? 0.3 : 1.0);
        vDir.set(pos.getX(idx) - vCenter.x, pos.getY(idx) - vCenter.y, pos.getZ(idx) - vCenter.z);
        vDir.multiplyScalar(taper * flute);
        pos.setXYZ(idx, vCenter.x + vDir.x, vCenter.y + vDir.y, vCenter.z + vDir.z);
      }
    }
    geo.computeVertexNormals();
    return geo;
  }

  const cactusMat = makePBRMaterial(createCactusPBR(851), {
    normalScale: new THREE.Vector2(1.25, 1.25),
  });
  const fixedCacti = [
    [-26, -34, 1.05], [27, -36, 0.9], [28, 30, 1.15], [-29, 28, 0.95],
    [-40, -10, 1.2], [42, 4, 1.0], [34, -18, 0.85], [-38, 12, 1.1],
    [-55, -45, 1.3], [58, -42, 1.2], [60, 44, 1.15], [-52, 52, 1.25],
    [18, -54, 1.0], [-20, 56, 1.1], [4, 62, 0.95], [-10, -64, 1.15],
  ];
  const extraCacti = [];
  for (let i = 0; i < 160; i++) {
    const [cx, cz] = sampleWorldPos(32, 232, true, true);
    extraCacti.push([cx, cz, 0.72 + iRand() * 0.82]);
  }
  const allCacti = fixedCacti.concat(extraCacti);
  const cactusTrunkGeo = createFlutedCactusTrunkGeo(3.8, 0.29, 0.24, 14);
  const cactusArmGeo = createFlutedCactusArmGeo(12);
  const cactusFlowerGeo = new THREE.DodecahedronGeometry(0.11, 0);
  const cactusFlowerMat = new THREE.MeshStandardMaterial({ color: 0xfff0c2, roughness: 0.78 });

  const maxArms = allCacti.length * 3;
  const cactusTrunks = new THREE.InstancedMesh(cactusTrunkGeo, cactusMat, allCacti.length);
  const cactusArms = new THREE.InstancedMesh(cactusArmGeo, cactusMat, maxArms);
  const cactusFlowers = new THREE.InstancedMesh(cactusFlowerGeo, cactusFlowerMat, allCacti.length);
  cactusTrunks.castShadow = true;
  cactusTrunks.receiveShadow = true;
  cactusArms.castShadow = true;
  cactusArms.receiveShadow = true;

  let armIdx = 0;
  let flowerIdx = 0;
  allCacti.forEach(([cx, cz, sc], idx) => {
    const cy = sampleTerrainY(cx, cz);
    const ry = iRand() * Math.PI * 2;
    const leanX = (iRand() - 0.5) * 0.06;
    const leanZ = (iRand() - 0.5) * 0.06;

    dummy.position.set(cx, cy - 0.08 * sc, cz);
    dummy.rotation.set(leanX, ry, leanZ);
    dummy.scale.set(sc * (0.94 + iRand() * 0.14), sc * (0.92 + iRand() * 0.22), sc * (0.94 + iRand() * 0.14));
    dummy.updateMatrix();
    cactusTrunks.setMatrixAt(idx, dummy.matrix);
    instColor.setHSL(0.265 + (iRand() - 0.5) * 0.045, 0.3 + (iRand() - 0.5) * 0.06, 0.3 + (iRand() - 0.5) * 0.07);
    cactusTrunks.setColorAt(idx, instColor);

    if (Math.abs(cx) < 215 && Math.abs(cz) < 215) {
      const cr = 0.32 * sc;
      colliders.push({
        minX: cx - cr,
        maxX: cx + cr,
        minZ: cz - cr,
        maxZ: cz + cr,
        maxY: cy + 3.9 * sc,
      });
    }

    // Organic 1 to 3 curved arms per saguaro
    const armRoll = iRand();
    const armCount = armRoll < 0.15 ? 1 : armRoll < 0.72 ? 2 : 3;
    for (let a = 0; a < armCount; a++) {
      const armYaw = ry + (a === 0 ? 0 : a === 1 ? Math.PI + (iRand() - 0.5) * 0.7 : Math.PI * 0.5 + (iRand() - 0.5) * 0.8);
      const attachH = (1.3 + a * 0.42 + (iRand() - 0.5) * 0.35) * sc;
      const armSc = sc * (0.76 + iRand() * 0.36);
      dummy.position.set(cx, cy + attachH, cz);
      dummy.rotation.set(0, armYaw, (iRand() - 0.5) * 0.12);
      dummy.scale.set(armSc, armSc * (0.85 + iRand() * 0.38), armSc);
      dummy.updateMatrix();
      cactusArms.setMatrixAt(armIdx, dummy.matrix);
      cactusArms.setColorAt(armIdx, instColor);
      armIdx++;
    }

    // Occasional tiny creamy desert flower bud on the crown
    if (iRand() > 0.55) {
      dummy.position.set(cx + (iRand() - 0.5) * 0.12, cy + 3.74 * sc, cz + (iRand() - 0.5) * 0.12);
      dummy.rotation.set(0, iRand() * Math.PI * 2, 0);
      dummy.scale.set(sc * 0.9, sc * 0.6, sc * 0.9);
      dummy.updateMatrix();
      cactusFlowers.setMatrixAt(flowerIdx, dummy.matrix);
      flowerIdx++;
    }
  });
  cactusArms.count = armIdx;
  cactusFlowers.count = flowerIdx;
  cactusTrunks.instanceMatrix.needsUpdate = true;
  cactusArms.instanceMatrix.needsUpdate = true;
  cactusFlowers.instanceMatrix.needsUpdate = true;
  if (cactusTrunks.instanceColor) cactusTrunks.instanceColor.needsUpdate = true;
  if (cactusArms.instanceColor) cactusArms.instanceColor.needsUpdate = true;
  group.add(cactusTrunks, cactusArms, cactusFlowers);

  // 2. Town-edge collidable boulders (kept with AABBs)
  const rockMat = makePBRMaterial(createDesertRockPBR('#9c7b59', 811, 1, 1), {
    normalScale: new THREE.Vector2(1.05, 1.05),
  });
  const rockCoords = [
    [-24, 34, 2.2, 1.3, 1.9], [24, -42, 2.8, 1.6, 2.2], [-34, -22, 1.8, 1.2, 1.6],
    [34, 18, 2.5, 1.5, 2.1], [-18, -48, 3.1, 1.8, 2.4], [22, 42, 2.6, 1.4, 2.0],
    [-46, 30, 3.5, 2.1, 2.9], [48, -28, 4.0, 2.3, 3.2],
  ];
  rockCoords.forEach(([rx, rz, sx, sy, sz]) => {
    addDesertRock(group, rx, rz, sx, sy, sz, rockMat);
    colliders.push({
      minX: rx - sx * 0.72,
      maxX: rx + sx * 0.72,
      minZ: rz - sz * 0.72,
      maxZ: rz + sz * 0.72,
      maxY: sy * 1.4,
    });
  });

  // 3. Instanced Open-World Desert Boulders (240 rocks across entire basin in 1 draw call)
  const rockInstGeo = new THREE.DodecahedronGeometry(1, 0);
  const rockInstCount = 240;
  const rockInstMat = makePBRMaterial(createDesertRockPBR('#e6e6e6', 821, 1, 1), {
    normalScale: new THREE.Vector2(1.0, 1.0),
  });
  const rockInstanced = new THREE.InstancedMesh(rockInstGeo, rockInstMat, rockInstCount);
  rockInstanced.castShadow = false;
  rockInstanced.receiveShadow = true;
  for (let i = 0; i < rockInstCount; i++) {
    const [rx, rz] = sampleWorldPos(36, 234, true, false);
    const sx = 1.0 + iRand() * 3.8;
    const sy = 0.6 + iRand() * 2.2;
    const sz = 0.9 + iRand() * 3.4;
    const ry = sampleTerrainY(rx, rz);
    dummy.position.set(rx, ry + sy * 0.35, rz);
    dummy.rotation.set(iRand() * 0.4, iRand() * Math.PI * 2, iRand() * 0.4);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    rockInstanced.setMatrixAt(i, dummy.matrix);
    const shade = 0.44 + (iRand() - 0.5) * 0.16;
    instColor.setHSL(0.075 + (iRand() - 0.5) * 0.025, 0.28, shade);
    rockInstanced.setColorAt(i, instColor);
    if (Math.abs(rx) < 215 && Math.abs(rz) < 215) {
      colliders.push({
        minX: rx - sx * 0.72,
        maxX: rx + sx * 0.72,
        minZ: rz - sz * 0.72,
        maxZ: rz + sz * 0.72,
        maxY: ry + sy * 1.25,
      });
    }
  }
  rockInstanced.instanceMatrix.needsUpdate = true;
  if (rockInstanced.instanceColor) rockInstanced.instanceColor.needsUpdate = true;
  group.add(rockInstanced);

  // 4. Instanced Outer Sandstone Spires / Hoodoos (56 formations in 1 draw call)
  const spireGeo = new THREE.CylinderGeometry(1.1, 2.4, 1.0, 7);
  const spireCount = 56;
  const spireMat = makePBRMaterial(createDesertRockPBR('#c78358', 829, 2, 2), {
    normalScale: new THREE.Vector2(1.1, 1.1),
  });
  const spireMesh = new THREE.InstancedMesh(spireGeo, spireMat, spireCount);
  spireMesh.receiveShadow = true;
  for (let i = 0; i < spireCount; i++) {
    const [sx, sz] = sampleWorldPos(92, 238, false, true);
    const h = 7 + iRand() * 19;
    const rad = 1.6 + iRand() * 3.8;
    const sy = sampleTerrainY(sx, sz);
    dummy.position.set(sx, sy + h * 0.42, sz);
    dummy.rotation.set((iRand() - 0.5) * 0.08, iRand() * Math.PI * 2, (iRand() - 0.5) * 0.08);
    dummy.scale.set(rad, h, rad * (0.75 + iRand() * 0.5));
    dummy.updateMatrix();
    spireMesh.setMatrixAt(i, dummy.matrix);
    instColor.setHSL(0.055 + (iRand() - 0.5) * 0.02, 0.36, 0.44 + (iRand() - 0.5) * 0.12);
    spireMesh.setColorAt(i, instColor);
    if (Math.abs(sx) < 215 && Math.abs(sz) < 215) {
      const cr = rad * 1.65;
      colliders.push({
        minX: sx - cr,
        maxX: sx + cr,
        minZ: sz - cr,
        maxZ: sz + cr,
        maxY: sy + h,
      });
    }
  }
  spireMesh.instanceMatrix.needsUpdate = true;
  if (spireMesh.instanceColor) spireMesh.instanceColor.needsUpdate = true;
  group.add(spireMesh);

  // 5. Instanced Smooth Desert Pebbles across streets & entire open desert (2200 pebbles in 1 draw call)
  const pebbleMat = makePBRMaterial(createDesertRockPBR('#e2e2e2', 831, 1, 1), {
    normalScale: new THREE.Vector2(1.0, 1.0),
  });
  const pebbleGeo = new THREE.IcosahedronGeometry(1, 1);
  {
    const pPos = pebbleGeo.attributes.position;
    for (let i = 0; i < pPos.count; i++) {
      const vx = pPos.getX(i);
      const vy = pPos.getY(i);
      const vz = pPos.getZ(i);
      const wob = 0.86 + 0.24 * Math.sin(vx * 3.1 + vy * 2.4) * Math.cos(vz * 2.7);
      pPos.setXYZ(i, vx * wob, vy * wob, vz * wob);
    }
    pebbleGeo.computeVertexNormals();
  }
  const pebbleCount = 2200;
  const pebbleMesh = new THREE.InstancedMesh(pebbleGeo, pebbleMat, pebbleCount);
  pebbleMesh.receiveShadow = true;
  for (let i = 0; i < pebbleCount; i++) {
    let px;
    let pz;
    if (i < 680) {
      const side = i % 2 === 0 ? -1 : 1;
      px = side * (4.6 + iRand() * 24);
      pz = -60 + iRand() * 120;
    } else {
      [px, pz] = sampleWorldPos(20, 232, false, false);
    }
    const pr = 0.05 + iRand() * 0.23;
    const py = sampleTerrainY(px, pz);
    dummy.position.set(px, py + pr * 0.2, pz);
    dummy.rotation.set(iRand() * 0.5, iRand() * Math.PI * 2, iRand() * 0.5);
    dummy.scale.set(pr * (1.0 + iRand() * 0.65), pr * (0.42 + iRand() * 0.26), pr * (0.78 + iRand() * 0.52));
    dummy.updateMatrix();
    pebbleMesh.setMatrixAt(i, dummy.matrix);
    instColor.setHSL(0.075 + (iRand() - 0.5) * 0.035, 0.2 + iRand() * 0.16, 0.44 + (iRand() - 0.5) * 0.22);
    pebbleMesh.setColorAt(i, instColor);
  }
  pebbleMesh.instanceMatrix.needsUpdate = true;
  if (pebbleMesh.instanceColor) pebbleMesh.instanceColor.needsUpdate = true;
  group.add(pebbleMesh);

  // 6. Instanced Multi-Cluster Desert Sagebrush / Scrub (560 bushes in 1 draw call)
  const scrubParts = [];
  const puffOffsets = [
    [0, 0.22, 0, 0.28, 0.18, 0.26],
    [-0.22, 0.19, 0.12, 0.22, 0.16, 0.2],
    [0.24, 0.21, -0.08, 0.23, 0.15, 0.21],
    [0.06, 0.28, 0.18, 0.2, 0.16, 0.19],
    [-0.1, 0.16, -0.2, 0.21, 0.14, 0.18],
  ];
  for (const [ox, oy, oz, sx, sy, sz] of puffOffsets) {
    const g = new THREE.DodecahedronGeometry(1, 0).toNonIndexed();
    g.scale(sx, sy, sz);
    g.translate(ox, oy, oz);
    scrubParts.push(g);
  }
  const scrubGeo = mergeGeometries(scrubParts, false);
  scrubParts.forEach((g) => g.dispose());
  const scrubMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96 });
  const scrubCount = 560;
  const scrubMesh = new THREE.InstancedMesh(scrubGeo, scrubMat, scrubCount);
  scrubMesh.castShadow = true;
  scrubMesh.receiveShadow = true;
  for (let i = 0; i < scrubCount; i++) {
    const [sx, sz] = sampleWorldPos(22, 234, true, true);
    const sy = sampleTerrainY(sx, sz);
    const sc = 0.65 + iRand() * 1.3;
    dummy.position.set(sx, sy - 0.02, sz);
    dummy.rotation.set((iRand() - 0.5) * 0.18, iRand() * Math.PI * 2, (iRand() - 0.5) * 0.18);
    dummy.scale.set(sc * (0.95 + iRand() * 0.3), sc * (0.78 + iRand() * 0.32), sc * (0.95 + iRand() * 0.3));
    dummy.updateMatrix();
    scrubMesh.setMatrixAt(i, dummy.matrix);
    instColor.setHSL(0.21 + (iRand() - 0.5) * 0.07, 0.21, 0.35 + (iRand() - 0.5) * 0.11);
    scrubMesh.setColorAt(i, instColor);
  }
  scrubMesh.instanceMatrix.needsUpdate = true;
  if (scrubMesh.instanceColor) scrubMesh.instanceColor.needsUpdate = true;
  group.add(scrubMesh);

  // 7. Instanced Multi-Blade Dry Golden Grass Tufts (780 natural clumps in 1 draw call)
  const grassParts = [];
  for (let b = 0; b < 7; b++) {
    const g = new THREE.ConeGeometry(0.038, 0.42 + (b % 3) * 0.11, 4).toNonIndexed();
    g.translate(0, 0.22 + (b % 3) * 0.055, 0);
    const yaw = (b / 7) * Math.PI * 2 + 0.18;
    const tilt = 0.24 + (b % 2) * 0.22;
    g.rotateZ(tilt);
    g.rotateY(yaw);
    g.translate(Math.cos(yaw) * 0.04, 0, Math.sin(yaw) * 0.04);
    grassParts.push(g);
  }
  const grassGeo = mergeGeometries(grassParts, false);
  grassParts.forEach((g) => g.dispose());
  const grassMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.94 });
  const grassCount = 780;
  const grassMesh = new THREE.InstancedMesh(grassGeo, grassMat, grassCount);
  grassMesh.receiveShadow = true;
  for (let i = 0; i < grassCount; i++) {
    let gx;
    let gz;
    if (i < 260) {
      const side = i % 2 === 0 ? -1 : 1;
      gx = side * (7.2 + iRand() * 26);
      gz = -56 + iRand() * 112;
    } else {
      [gx, gz] = sampleWorldPos(20, 232, true, true);
    }
    const gy = sampleTerrainY(gx, gz);
    const gsc = 0.65 + iRand() * 1.1;
    dummy.position.set(gx, gy - 0.02, gz);
    dummy.rotation.set((iRand() - 0.5) * 0.18, iRand() * Math.PI * 2, (iRand() - 0.5) * 0.18);
    dummy.scale.set(gsc, gsc * (0.8 + iRand() * 0.45), gsc);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(i, dummy.matrix);
    instColor.setHSL(0.115 + (iRand() - 0.5) * 0.055, 0.34, 0.46 + (iRand() - 0.5) * 0.14);
    grassMesh.setColorAt(i, instColor);
  }
  grassMesh.instanceMatrix.needsUpdate = true;
  if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
  group.add(grassMesh);

  // 7b. Instanced Valley Green Grass Tufts (dense in narrow canyon pass + sweeping green plains beyond mountains)
  const valleyGrassMax = 3400;
  const valleyGrassMesh = new THREE.InstancedMesh(grassGeo, grassMat, valleyGrassMax);
  valleyGrassMesh.receiveShadow = true;
  let vgCount = 0;
  const dryTuftCol = new THREE.Color(0x9ea84a);
  const lushTuftCol = new THREE.Color(0x3a8730);

  // Pass 1: narrow northern valley pass emerging from the desert
  for (let i = 0; i < 3200 && vgCount < 1300; i++) {
    const vz = -158 - iRand() * 290;
    const passX = getValleyPassCenterX(vz);
    const pastRing = smoothstep(-375, -455, vz);
    const spread = THREE.MathUtils.lerp(28, 85, pastRing);
    const vx = passX + (iRand() - 0.5) * 2 * spread;

    const gFactor = getValleyGrassFactor(vx, vz);
    if (gFactor < 0.08) continue;
    if (iRand() > gFactor * 0.95) continue;

    const vy = sampleTerrainY(vx, vz);
    const slopeEst = Math.hypot(
      sampleTerrainY(vx + 1.5, vz) - sampleTerrainY(vx - 1.5, vz),
      sampleTerrainY(vx, vz + 1.5) - sampleTerrainY(vx, vz - 1.5)
    ) / 3.0;
    if (slopeEst > 0.42 || vy > 20) continue;

    const gsc = (0.62 + gFactor * 0.65) * (0.78 + iRand() * 0.62);
    dummy.position.set(vx, vy - 0.02, vz);
    dummy.rotation.set((iRand() - 0.5) * 0.16, iRand() * Math.PI * 2, (iRand() - 0.5) * 0.16);
    dummy.scale.set(gsc * (0.95 + iRand() * 0.25), gsc * (0.85 + gFactor * 0.35 + iRand() * 0.3), gsc * (0.95 + iRand() * 0.25));
    dummy.updateMatrix();
    valleyGrassMesh.setMatrixAt(vgCount, dummy.matrix);

    instColor.copy(dryTuftCol).lerp(lushTuftCol, THREE.MathUtils.clamp(gFactor * 1.15 + (iRand() - 0.5) * 0.2, 0, 1));
    valleyGrassMesh.setColorAt(vgCount, instColor);
    vgCount++;
  }

  // Pass 2: wide green meadow plains continuing past the mountains (north of the border river)
  for (let i = 0; i < 6500 && vgCount < valleyGrassMax; i++) {
    const vx = (iRand() - 0.5) * 1840;
    const vz = -930 + iRand() * 1450;
    const riverInfo = getRiverDistInfo(vx, vz);
    if (!riverInfo.isNorthOfRiver || riverInfo.waterNorm < 1.32) continue;
    const gFactor = getValleyGrassFactor(vx, vz);
    if (gFactor < 0.25) continue;
    const vy = sampleTerrainY(vx, vz);
    if (vy > 24 || vy < WATER_LEVEL + 0.4) continue;
    const slopeEst = Math.hypot(
      sampleTerrainY(vx + 2.0, vz) - sampleTerrainY(vx - 2.0, vz),
      sampleTerrainY(vx, vz + 2.0) - sampleTerrainY(vx, vz - 2.0)
    ) / 4.0;
    if (slopeEst > 0.38) continue;

    const gsc = (0.82 + gFactor * 0.72) * (0.8 + iRand() * 0.7);
    dummy.position.set(vx, vy - 0.02, vz);
    dummy.rotation.set((iRand() - 0.5) * 0.14, iRand() * Math.PI * 2, (iRand() - 0.5) * 0.14);
    dummy.scale.set(gsc * (1.0 + iRand() * 0.35), gsc * (0.95 + iRand() * 0.4), gsc * (1.0 + iRand() * 0.35));
    dummy.updateMatrix();
    valleyGrassMesh.setMatrixAt(vgCount, dummy.matrix);

    instColor.copy(dryTuftCol).lerp(lushTuftCol, THREE.MathUtils.clamp(gFactor * 1.1 + (iRand() - 0.5) * 0.18, 0, 1));
    valleyGrassMesh.setColorAt(vgCount, instColor);
    vgCount++;
  }

  valleyGrassMesh.count = vgCount;
  valleyGrassMesh.instanceMatrix.needsUpdate = true;
  if (valleyGrassMesh.instanceColor) valleyGrassMesh.instanceColor.needsUpdate = true;
  group.add(valleyGrassMesh);

  // 7c. Dense Tall Meadow Grass across the entire green plain (4800 tall clumps in 1 draw call)
  const tallGrassParts = [];
  for (let b = 0; b < 9; b++) {
    const hBlade = 0.85 + (b % 3) * 0.28;
    const g = new THREE.ConeGeometry(0.055, hBlade, 4).toNonIndexed();
    g.translate(0, hBlade * 0.48, 0);
    const yaw = (b / 9) * Math.PI * 2 + (b % 2) * 0.22;
    const tilt = 0.2 + (b % 3) * 0.14;
    g.rotateZ(tilt);
    g.rotateY(yaw);
    g.translate(Math.cos(yaw) * 0.08, 0, Math.sin(yaw) * 0.08);
    tallGrassParts.push(g);
  }
  const tallGrassGeo = mergeGeometries(tallGrassParts, false);
  tallGrassParts.forEach((g) => g.dispose());
  const tallGrassMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    normalMap: meadowPBR.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: meadowPBR.roughnessMap,
    roughness: 0.92,
  });
  const tallGrassMax = 4800;
  const tallGrassMesh = new THREE.InstancedMesh(tallGrassGeo, tallGrassMat, tallGrassMax);
  tallGrassMesh.receiveShadow = true;
  let tgCount = 0;
  const tgCols = [
    new THREE.Color(0x3f8f34),
    new THREE.Color(0x5da438),
    new THREE.Color(0x2f7529),
    new THREE.Color(0x88a83e),
  ];
  for (let i = 0; i < 14000 && tgCount < tallGrassMax; i++) {
    const vx = (iRand() - 0.5) * 1880;
    const vz = -940 + iRand() * 1440;
    const riverInfo = getRiverDistInfo(vx, vz);
    if (!riverInfo.isNorthOfRiver || riverInfo.waterNorm < 1.28) continue;
    const gFactor = getValleyGrassFactor(vx, vz);
    if (gFactor < 0.35) continue;
    const stNorm = vz < 430 ? getStreamInfo(vx, vz).streamNorm : 99;
    if (stNorm < 1.25) continue;
    if (getSerpentineInfo(vx, vz).serpNorm < 1.45) continue;
    if (getVillageRoadInfo(vx, vz).roadNorm < 1.35) continue;
    const vy = sampleTerrainY(vx, vz);
    if (vy > 30 || vy < WATER_LEVEL + 0.4) continue;
    const slopeEst = Math.hypot(
      sampleTerrainY(vx + 2.0, vz) - sampleTerrainY(vx - 2.0, vz),
      sampleTerrainY(vx, vz + 2.0) - sampleTerrainY(vx, vz - 2.0)
    ) / 4.0;
    if (slopeEst > 0.48) continue;

    const sc = 0.85 + iRand() * 1.1;
    dummy.position.set(vx, vy - 0.04, vz);
    dummy.rotation.set((iRand() - 0.5) * 0.16, iRand() * Math.PI * 2, (iRand() - 0.5) * 0.16);
    dummy.scale.set(sc * (0.9 + iRand() * 0.35), sc * (0.85 + iRand() * 0.65), sc * (0.9 + iRand() * 0.35));
    dummy.updateMatrix();
    tallGrassMesh.setMatrixAt(tgCount, dummy.matrix);
    instColor.copy(tgCols[Math.floor(iRand() * tgCols.length)]);
    instColor.offsetHSL((iRand() - 0.5) * 0.03, (iRand() - 0.5) * 0.06, (iRand() - 0.5) * 0.07);
    tallGrassMesh.setColorAt(tgCount, instColor);
    tgCount++;
  }
  tallGrassMesh.count = tgCount;
  tallGrassMesh.instanceMatrix.needsUpdate = true;
  if (tallGrassMesh.instanceColor) tallGrassMesh.instanceColor.needsUpdate = true;
  group.add(tallGrassMesh);

  // 7d. Lush Forests on the green plain: Alpine Conifers (900 trees) + Meadow Broadleaf Trees (420 trees)
  function forestNoise(wx, wz) {
    const n =
      Math.sin(wx * 0.008 + wz * 0.006) * 0.5 +
      Math.cos(wx * 0.017 - wz * 0.014) * 0.3 +
      Math.sin(wx * 0.033 + wz * 0.029) * 0.2;
    return (n + 1) * 0.5;
  }

  // Conifer trunk + 3-tier layered pine crown
  const pineTrunkGeo = new THREE.CylinderGeometry(0.22, 0.42, 3.6, 6);
  pineTrunkGeo.translate(0, 1.8, 0);
  const pineCrownParts = [];
  for (let tier = 0; tier < 3; tier++) {
    const rad = 2.8 - tier * 0.62;
    const hTier = 3.8 - tier * 0.35;
    const g = new THREE.ConeGeometry(rad, hTier, 7).toNonIndexed();
    g.rotateY(tier * 0.45);
    g.translate(0, 4.1 + tier * 2.1, 0);
    pineCrownParts.push(g);
  }
  const pineCrownGeo = mergeGeometries(pineCrownParts, false);
  pineCrownParts.forEach((g) => g.dispose());

  const treeTrunkMat = makePBRMaterial(barkPBR, {
    normalScale: new THREE.Vector2(1.6, 1.6),
    aoMapIntensity: 0.82,
  });
  const pineLeafMat = makePBRMaterial(pinePBR, {
    color: 0xffffff,
    normalScale: new THREE.Vector2(1.35, 1.35),
    aoMapIntensity: 0.78,
    roughness: 0.92,
  });
  const oakLeafMat = makePBRMaterial(leafPBR, {
    color: 0xffffff,
    normalScale: new THREE.Vector2(1.35, 1.35),
    aoMapIntensity: 0.76,
    roughness: 0.88,
  });

  const pineMax = 1600;
  const pineTrunks = new THREE.InstancedMesh(pineTrunkGeo, treeTrunkMat, pineMax);
  const pineCrowns = new THREE.InstancedMesh(pineCrownGeo, pineLeafMat, pineMax);
  pineCrowns.castShadow = true;
  pineCrowns.receiveShadow = true;
  pineTrunks.receiveShadow = true;
  let pineCount = 0;

  for (let i = 0; i < 12000 && pineCount < pineMax; i++) {
    // Heavily bias static distant forests toward the dense eastern forest (+X)
    const biasEast = i < 950;
    const vx = biasEast ? 80 + iRand() * 860 : (iRand() - 0.5) * 1840;
    const vz = -930 + iRand() * 1410;
    const riverInfo = getRiverDistInfo(vx, vz);
    if (!riverInfo.isNorthOfRiver || riverInfo.waterNorm < 1.38) continue;
    const gFactor = getValleyGrassFactor(vx, vz);
    if (gFactor < 0.45) continue;
    // Leave narrow northern pass & western serpentine switchbacks clear for riding
    if (vz > -410 && Math.abs(vx - getValleyPassCenterX(vz)) < 11) continue;
    if (getSerpentineInfo(vx, vz).serpNorm < 1.85) continue;
    if (getVillageRoadInfo(vx, vz).roadNorm < 1.75) continue;
    if (isInWestVillageClearance(vx, vz, 18)) continue;
    if (vz < 430 && getStreamInfo(vx, vz).streamNorm < 1.55) continue;
    // On the east side keep forests ultra dense; elsewhere keep organic groves with clearings
    const eastF = getEastForestFactor(vx, vz);
    if (eastF < 0.35 && iRand() > forestNoise(vx, vz) * 0.9 + 0.12) continue;

    const vy = sampleTerrainY(vx, vz);
    if (vy > 32 || vy < WATER_LEVEL + 0.6) continue;
    const slopeEst = Math.hypot(
      sampleTerrainY(vx + 2.5, vz) - sampleTerrainY(vx - 2.5, vz),
      sampleTerrainY(vx, vz + 2.5) - sampleTerrainY(vx, vz - 2.5)
    ) / 5.0;
    if (slopeEst > 0.46) continue;

    const sc = 0.78 + iRand() * 0.92;
    const ry = iRand() * Math.PI * 2;
    const leanX = (iRand() - 0.5) * 0.06;
    const leanZ = (iRand() - 0.5) * 0.06;
    dummy.position.set(vx, vy - 0.2, vz);
    dummy.rotation.set(leanX, ry, leanZ);
    dummy.scale.set(sc * (0.9 + iRand() * 0.22), sc * (0.9 + iRand() * 0.35), sc * (0.9 + iRand() * 0.22));
    dummy.updateMatrix();
    pineTrunks.setMatrixAt(pineCount, dummy.matrix);
    pineCrowns.setMatrixAt(pineCount, dummy.matrix);

    instColor.setHSL(0.32 + (iRand() - 0.5) * 0.05, 0.38 + (iRand() - 0.5) * 0.1, 0.21 + (iRand() - 0.5) * 0.08);
    pineCrowns.setColorAt(pineCount, instColor);

    const cr = 0.5 * sc;
    colliders.push({
      minX: vx - cr,
      maxX: vx + cr,
      minZ: vz - cr,
      maxZ: vz + cr,
      maxY: vy + 7.5 * sc,
    });
    pineCount++;
  }
  pineTrunks.count = pineCount;
  pineCrowns.count = pineCount;
  pineTrunks.instanceMatrix.needsUpdate = true;
  pineCrowns.instanceMatrix.needsUpdate = true;
  if (pineCrowns.instanceColor) pineCrowns.instanceColor.needsUpdate = true;
  group.add(pineTrunks, pineCrowns);

  // Broadleaf Meadow Trees (trunk + lush multi-puff crown)
  const oakTrunkGeo = new THREE.CylinderGeometry(0.28, 0.48, 3.8, 6);
  oakTrunkGeo.translate(0, 1.9, 0);
  const oakCrownParts = [];
  const oakPuffs = [
    [0, 5.4, 0, 2.5, 2.0, 2.4],
    [-1.4, 4.7, 0.9, 1.75, 1.5, 1.7],
    [1.45, 4.85, -0.7, 1.85, 1.55, 1.75],
    [0.2, 6.4, -0.5, 1.65, 1.35, 1.6],
  ];
  for (const [ox, oy, oz, sx, sy, sz] of oakPuffs) {
    const g = new THREE.DodecahedronGeometry(1, 0).toNonIndexed();
    g.scale(sx, sy, sz);
    g.translate(ox, oy, oz);
    oakCrownParts.push(g);
  }
  const oakCrownGeo = mergeGeometries(oakCrownParts, false);
  oakCrownParts.forEach((g) => g.dispose());

  const oakMax = 650;
  const oakTrunks = new THREE.InstancedMesh(oakTrunkGeo, treeTrunkMat, oakMax);
  const oakCrowns = new THREE.InstancedMesh(oakCrownGeo, oakLeafMat, oakMax);
  oakCrowns.castShadow = true;
  oakCrowns.receiveShadow = true;
  oakTrunks.receiveShadow = true;
  let oakCount = 0;

  for (let i = 0; i < 7200 && oakCount < oakMax; i++) {
    const biasEast = i < 360;
    const vx = biasEast ? 60 + iRand() * 880 : (iRand() - 0.5) * 1840;
    const vz = -930 + iRand() * 1410;
    const riverInfo = getRiverDistInfo(vx, vz);
    if (!riverInfo.isNorthOfRiver || riverInfo.waterNorm < 1.35) continue;
    const gFactor = getValleyGrassFactor(vx, vz);
    if (gFactor < 0.42) continue;
    if (vz > -410 && Math.abs(vx - getValleyPassCenterX(vz)) < 12) continue;
    if (getSerpentineInfo(vx, vz).serpNorm < 1.95) continue;
    if (getVillageRoadInfo(vx, vz).roadNorm < 1.75) continue;
    if (isInWestVillageClearance(vx, vz, 14)) continue;
    if (vz < 430 && getStreamInfo(vx, vz).streamNorm < 1.5) continue;

    const vy = sampleTerrainY(vx, vz);
    if (vy > 24 || vy < WATER_LEVEL + 0.6) continue;
    const slopeEst = Math.hypot(
      sampleTerrainY(vx + 2.5, vz) - sampleTerrainY(vx - 2.5, vz),
      sampleTerrainY(vx, vz + 2.5) - sampleTerrainY(vx, vz - 2.5)
    ) / 5.0;
    if (slopeEst > 0.38) continue;

    const sc = 0.78 + iRand() * 0.72;
    dummy.position.set(vx, vy - 0.15, vz);
    dummy.rotation.set((iRand() - 0.5) * 0.05, iRand() * Math.PI * 2, (iRand() - 0.5) * 0.05);
    dummy.scale.set(sc * (0.95 + iRand() * 0.25), sc * (0.88 + iRand() * 0.25), sc * (0.95 + iRand() * 0.25));
    dummy.updateMatrix();
    oakTrunks.setMatrixAt(oakCount, dummy.matrix);
    oakCrowns.setMatrixAt(oakCount, dummy.matrix);

    const warmHue = iRand() > 0.8 ? 0.16 : 0.27;
    instColor.setHSL(warmHue + (iRand() - 0.5) * 0.05, 0.36 + (iRand() - 0.5) * 0.08, 0.30 + (iRand() - 0.5) * 0.09);
    oakCrowns.setColorAt(oakCount, instColor);

    const cr = 0.55 * sc;
    colliders.push({
      minX: vx - cr,
      maxX: vx + cr,
      minZ: vz - cr,
      maxZ: vz + cr,
      maxY: vy + 6.5 * sc,
    });
    oakCount++;
  }
  oakTrunks.count = oakCount;
  oakCrowns.count = oakCount;
  oakTrunks.instanceMatrix.needsUpdate = true;
  oakCrowns.instanceMatrix.needsUpdate = true;
  if (oakCrowns.instanceColor) oakCrowns.instanceColor.needsUpdate = true;
  group.add(oakTrunks, oakCrowns);

  // 7e. Gray Granite & Mossy Boulders across the green plain (480 rocks in 1 draw call)
  const greenRockMat = makePBRMaterial(createAlpineGranitePBR(1123, 1, 1), {
    normalScale: new THREE.Vector2(1.5, 1.5),
    aoMapIntensity: 0.88,
  });
  const greenRockMax = 480;
  const greenRockMesh = new THREE.InstancedMesh(rockInstGeo, greenRockMat, greenRockMax);
  greenRockMesh.receiveShadow = true;
  let grCount = 0;
  for (let i = 0; i < 3200 && grCount < greenRockMax; i++) {
    const vx = (iRand() - 0.5) * 1840;
    const vz = -930 + iRand() * 1410;
    const riverInfo = getRiverDistInfo(vx, vz);
    if (!riverInfo.isNorthOfRiver || riverInfo.waterNorm < 1.2) continue;
    const gFactor = getValleyGrassFactor(vx, vz);
    if (gFactor < 0.38) continue;
    const vy = sampleTerrainY(vx, vz);
    if (vy > 34 || vy < WATER_LEVEL + 0.1) continue;

    const sx = 1.1 + iRand() * 3.6;
    const sy = 0.65 + iRand() * 2.2;
    const sz = 1.0 + iRand() * 3.2;
    dummy.position.set(vx, vy + sy * 0.28, vz);
    dummy.rotation.set(iRand() * 0.4, iRand() * Math.PI * 2, iRand() * 0.4);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    greenRockMesh.setMatrixAt(grCount, dummy.matrix);
    // Cool slate gray / slightly mossy stone color
    instColor.setHSL(0.32 + (iRand() - 0.5) * 0.14, 0.08 + iRand() * 0.08, 0.42 + (iRand() - 0.5) * 0.16);
    greenRockMesh.setColorAt(grCount, instColor);
    if (sx > 1.8) {
      colliders.push({
        minX: vx - sx * 0.68,
        maxX: vx + sx * 0.68,
        minZ: vz - sz * 0.68,
        maxZ: vz + sz * 0.68,
        maxY: vy + sy * 1.15,
      });
    }
    grCount++;
  }
  greenRockMesh.count = grCount;
  greenRockMesh.instanceMatrix.needsUpdate = true;
  if (greenRockMesh.instanceColor) greenRockMesh.instanceColor.needsUpdate = true;
  group.add(greenRockMesh);

  // 7f. Procedural Player-Centered Instancing Streamer across the entire green plain
  // Streams ultra-dense grass, wildflowers/shrubs, close-up pines/oaks & mossy stones deterministically around playerPos
  function hash2D(ix, iz, salt) {
    let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(salt, 1442695041);
    n = (n ^ (n >>> 13)) | 0;
    n = Math.imul(n, 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  // Dense procedural meadow grass (follows player everywhere on the green plain)
  const pGrassMax = 2800;
  const pGrassMesh = new THREE.InstancedMesh(tallGrassGeo, tallGrassMat, pGrassMax);
  pGrassMesh.receiveShadow = true;
  pGrassMesh.frustumCulled = false;
  pGrassMesh.count = 0;
  group.add(pGrassMesh);

  // Procedural wildflowers & low meadow shrubs
  const flowerGeo = scrubGeo;
  const flowerMat = makePBRMaterial(leafPBR, {
    color: 0xffffff,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughness: 0.88,
  });
  const pFlowerMax = 650;
  const pFlowerMesh = new THREE.InstancedMesh(flowerGeo, flowerMat, pFlowerMax);
  pFlowerMesh.receiveShadow = true;
  pFlowerMesh.frustumCulled = false;
  pFlowerMesh.count = 0;
  group.add(pFlowerMesh);

  // Procedural dense alpine pines (extra thick on the eastern forest!)
  const pPineMax = 950;
  const pPineTrunks = new THREE.InstancedMesh(pineTrunkGeo, treeTrunkMat, pPineMax);
  const pPineCrowns = new THREE.InstancedMesh(pineCrownGeo, pineLeafMat, pPineMax);
  pPineCrowns.castShadow = true;
  pPineCrowns.receiveShadow = true;
  pPineTrunks.receiveShadow = true;
  pPineTrunks.frustumCulled = false;
  pPineCrowns.frustumCulled = false;
  pPineTrunks.count = 0;
  pPineCrowns.count = 0;
  group.add(pPineTrunks, pPineCrowns);

  // Procedural close-up meadow oaks (extra thick on the eastern forest!)
  const pOakMax = 420;
  const pOakTrunks = new THREE.InstancedMesh(oakTrunkGeo, treeTrunkMat, pOakMax);
  const pOakCrowns = new THREE.InstancedMesh(oakCrownGeo, oakLeafMat, pOakMax);
  pOakCrowns.castShadow = true;
  pOakCrowns.receiveShadow = true;
  pOakTrunks.receiveShadow = true;
  pOakTrunks.frustumCulled = false;
  pOakCrowns.frustumCulled = false;
  pOakTrunks.count = 0;
  pOakCrowns.count = 0;
  group.add(pOakTrunks, pOakCrowns);

  // Procedural mossy stones & stream pebbles
  const pRockMax = 360;
  const pRockMesh = new THREE.InstancedMesh(rockInstGeo, greenRockMat, pRockMax);
  pRockMesh.receiveShadow = true;
  pRockMesh.frustumCulled = false;
  pRockMesh.count = 0;
  group.add(pRockMesh);

  const flowerPalette = [
    new THREE.Color(0xf2d149), // buttercup yellow
    new THREE.Color(0xf5f2e6), // meadow daisy white
    new THREE.Color(0x9b7ed4), // wild lavender
    new THREE.Color(0x6b9fd9), // cornflower blue
    new THREE.Color(0x3a7a32), // lush fern green
    new THREE.Color(0x4c8c38), // bright meadow shrub
  ];

  let lastGrassCellX = 999999;
  let lastGrassCellZ = 999999;
  let lastFlowerCellX = 999999;
  let lastFlowerCellZ = 999999;
  let lastTreeCellX = 999999;
  let lastTreeCellZ = 999999;
  let lastRockCellX = 999999;
  let lastRockCellZ = 999999;

  function canSpawnGreen(wx, wz, minGrass, minRiverNorm, minStreamNorm, maxElev, maxSlope) {
    if (Math.abs(wx) > 980 || Math.abs(wz) > 980) return null;
    const gFactor = getValleyGrassFactor(wx, wz);
    if (gFactor < minGrass) return null;
    const riverInfo = getRiverDistInfo(wx, wz);
    if (!riverInfo.isNorthOfRiver || riverInfo.waterNorm < minRiverNorm) return null;
    if (wz < 430) {
      const st = getStreamInfo(wx, wz);
      if (st.streamNorm < minStreamNorm) return null;
    }
    if (getSerpentineInfo(wx, wz).serpNorm < 1.45) return null;
    if (getVillageRoadInfo(wx, wz).roadNorm < 1.35) return null;
    if (isOnWestVillageRoad(wx, wz, 2.5)) return null;
    const vy = sampleTerrainY(wx, wz);
    if (vy > maxElev || vy < WATER_LEVEL + 0.35) return null;
    if (maxSlope < 1.0) {
      const slopeEst = Math.hypot(
        sampleTerrainY(wx + 2.0, wz) - sampleTerrainY(wx - 2.0, wz),
        sampleTerrainY(wx, wz + 2.0) - sampleTerrainY(wx, wz - 2.0)
      ) / 4.0;
      if (slopeEst > maxSlope) return null;
    }
    return { y: vy, gFactor };
  }

  function updateProceduralGreenPlain(focusPos) {
    const fx = focusPos.x;
    const fz = focusPos.z;

    // 1. Dense tall grass (16m cells, ±96m radius)
    const gCell = 16;
    const gCx = Math.floor(fx / gCell);
    const gCz = Math.floor(fz / gCell);
    if (gCx !== lastGrassCellX || gCz !== lastGrassCellZ) {
      lastGrassCellX = gCx;
      lastGrassCellZ = gCz;
      let idx = 0;
      const radius = 6;
      const maxDist = radius * gCell;
      for (let dz = -radius; dz <= radius; dz++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const cx = gCx + dx;
          const cz = gCz + dz;
          const midX = (cx + 0.5) * gCell;
          const midZ = (cz + 0.5) * gCell;
          const dist = Math.hypot(midX - fx, midZ - fz);
          if (dist > maxDist) continue;
          const centerG = getValleyGrassFactor(midX, midZ);
          if (centerG < 0.12) continue;

          const countInCell = Math.min(18, Math.floor(6 + centerG * 12));
          for (let k = 0; k < countInCell && idx < pGrassMax; k++) {
            const salt = k * 31 + 11;
            const wx = (cx + hash2D(cx, cz, salt)) * gCell;
            const wz = (cz + hash2D(cx, cz, salt + 1)) * gCell;
            const spot = canSpawnGreen(wx, wz, 0.22, 1.24, 1.18, 30, 0.48);
            if (!spot) continue;
            const dPt = Math.hypot(wx - fx, wz - fz);
            const edgeFade = 1 - smoothstep(maxDist - 22, maxDist, dPt);
            if (edgeFade < 0.05) continue;

            const hRand = hash2D(cx, cz, salt + 2);
            const sc = (0.78 + spot.gFactor * 0.65) * (0.72 + hRand * 0.72) * edgeFade;
            dummy.position.set(wx, spot.y - 0.04, wz);
            dummy.rotation.set(
              (hash2D(cx, cz, salt + 3) - 0.5) * 0.18,
              hash2D(cx, cz, salt + 4) * Math.PI * 2,
              (hash2D(cx, cz, salt + 5) - 0.5) * 0.18
            );
            dummy.scale.set(sc * (0.9 + hRand * 0.3), sc * (0.85 + hRand * 0.65), sc * (0.9 + hRand * 0.3));
            dummy.updateMatrix();
            pGrassMesh.setMatrixAt(idx, dummy.matrix);
            const pal = tgCols[Math.floor(hash2D(cx, cz, salt + 6) * tgCols.length)];
            instColor.copy(pal).offsetHSL(
              (hash2D(cx, cz, salt + 7) - 0.5) * 0.03,
              (hash2D(cx, cz, salt + 8) - 0.5) * 0.06,
              (hash2D(cx, cz, salt + 9) - 0.5) * 0.07
            );
            pGrassMesh.setColorAt(idx, instColor);
            idx++;
          }
        }
      }
      pGrassMesh.count = idx;
      pGrassMesh.instanceMatrix.needsUpdate = true;
      if (pGrassMesh.instanceColor) pGrassMesh.instanceColor.needsUpdate = true;
    }

    // 2. Wildflowers & meadow shrubs (20m cells, ±80m radius)
    const fCell = 20;
    const fCx = Math.floor(fx / fCell);
    const fCz = Math.floor(fz / fCell);
    if (fCx !== lastFlowerCellX || fCz !== lastFlowerCellZ) {
      lastFlowerCellX = fCx;
      lastFlowerCellZ = fCz;
      let idx = 0;
      const radius = 4;
      const maxDist = radius * fCell;
      for (let dz = -radius; dz <= radius; dz++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const cx = fCx + dx;
          const cz = fCz + dz;
          const midX = (cx + 0.5) * fCell;
          const midZ = (cz + 0.5) * fCell;
          if (Math.hypot(midX - fx, midZ - fz) > maxDist) continue;
          if (getValleyGrassFactor(midX, midZ) < 0.28) continue;

          for (let k = 0; k < 6 && idx < pFlowerMax; k++) {
            const salt = k * 43 + 101;
            if (hash2D(cx, cz, salt) > 0.72) continue;
            const wx = (cx + hash2D(cx, cz, salt + 1)) * fCell;
            const wz = (cz + hash2D(cx, cz, salt + 2)) * fCell;
            const spot = canSpawnGreen(wx, wz, 0.32, 1.28, 1.25, 28, 0.44);
            if (!spot) continue;
            const edgeFade = 1 - smoothstep(maxDist - 18, maxDist, Math.hypot(wx - fx, wz - fz));
            if (edgeFade < 0.05) continue;

            const isShrub = hash2D(cx, cz, salt + 3) > 0.45;
            const sc = (isShrub ? 0.75 + hash2D(cx, cz, salt + 4) * 0.95 : 0.4 + hash2D(cx, cz, salt + 4) * 0.42) * edgeFade;
            dummy.position.set(wx, spot.y - 0.03, wz);
            dummy.rotation.set(0, hash2D(cx, cz, salt + 5) * Math.PI * 2, 0);
            dummy.scale.set(sc, sc * (isShrub ? 0.85 : 0.65), sc);
            dummy.updateMatrix();
            pFlowerMesh.setMatrixAt(idx, dummy.matrix);
            const fCol = isShrub
              ? flowerPalette[4 + Math.floor(hash2D(cx, cz, salt + 6) * 2)]
              : flowerPalette[Math.floor(hash2D(cx, cz, salt + 6) * 4)];
            instColor.copy(fCol);
            pFlowerMesh.setColorAt(idx, instColor);
            idx++;
          }
        }
      }
      pFlowerMesh.count = idx;
      pFlowerMesh.instanceMatrix.needsUpdate = true;
      if (pFlowerMesh.instanceColor) pFlowerMesh.instanceColor.needsUpdate = true;
    }

    // 3. Procedural forest pines & meadow oaks (28m cells, ±168m radius)
    const tCell = 28;
    const tCx = Math.floor(fx / tCell);
    const tCz = Math.floor(fz / tCell);
    if (tCx !== lastTreeCellX || tCz !== lastTreeCellZ) {
      lastTreeCellX = tCx;
      lastTreeCellZ = tCz;
      let pIdx = 0;
      let oIdx = 0;
      const radius = 6;
      const maxDist = radius * tCell;
      for (let dz = -radius; dz <= radius; dz++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const cx = tCx + dx;
          const cz = tCz + dz;
          const midX = (cx + 0.5) * tCell;
          const midZ = (cz + 0.5) * tCell;
          if (Math.hypot(midX - fx, midZ - fz) > maxDist) continue;
          if (getValleyGrassFactor(midX, midZ) < 0.35) continue;
          const grove = forestNoise(midX, midZ);
          const eastF = getEastForestFactor(midX, midZ);
          const isWestHills = midX < -220;
          const pineSlots = eastF > 0.3 ? 5 : isWestHills ? 1 : 2;
          const pineProb = eastF > 0.3 ? 0.96 : isWestHills ? grove * 0.42 : grove * 0.88 + 0.14;
          const oakSlots = eastF > 0.3 ? 2 : 1;
          const oakProb = eastF > 0.3 ? 0.82 : isWestHills ? grove * 0.25 : grove * 0.55 + 0.16;

          // Pines per cell (ultra dense in eastern forest, open & panoramic on western hills)
          for (let k = 0; k < pineSlots && pIdx < pPineMax; k++) {
            const salt = k * 59 + 307;
            if (hash2D(cx, cz, salt) > pineProb) continue;
            const wx = (cx + hash2D(cx, cz, salt + 1)) * tCell;
            const wz = (cz + hash2D(cx, cz, salt + 2)) * tCell;
            if (wz > -410 && Math.abs(wx - getValleyPassCenterX(wz)) < 11.5) continue;
            const spot = canSpawnGreen(wx, wz, 0.42, 1.38, 1.55, 34, 0.46);
            if (!spot || isInWestVillageClearance(wx, wz, 16)) continue;
            const edgeFade = 1 - smoothstep(maxDist - 26, maxDist, Math.hypot(wx - fx, wz - fz));
            if (edgeFade < 0.08) continue;

            const sc = (0.72 + hash2D(cx, cz, salt + 3) * 0.95) * edgeFade;
            dummy.position.set(wx, spot.y - 0.22, wz);
            dummy.rotation.set(
              (hash2D(cx, cz, salt + 4) - 0.5) * 0.06,
              hash2D(cx, cz, salt + 5) * Math.PI * 2,
              (hash2D(cx, cz, salt + 6) - 0.5) * 0.06
            );
            dummy.scale.set(sc * 0.95, sc * (0.9 + hash2D(cx, cz, salt + 7) * 0.35), sc * 0.95);
            dummy.updateMatrix();
            pPineTrunks.setMatrixAt(pIdx, dummy.matrix);
            pPineCrowns.setMatrixAt(pIdx, dummy.matrix);
            instColor.setHSL(0.32 + (hash2D(cx, cz, salt + 8) - 0.5) * 0.05, 0.38, (eastF > 0.3 ? 0.17 : 0.21) + (hash2D(cx, cz, salt + 9) - 0.5) * 0.07);
            pPineCrowns.setColorAt(pIdx, instColor);
            pIdx++;
          }

          // Oaks per cell
          for (let ok = 0; ok < oakSlots && oIdx < pOakMax; ok++) {
            const osalt = ok * 37 + 521;
            if (hash2D(cx, cz, osalt) >= oakProb) continue;
            const wx = (cx + hash2D(cx, cz, osalt + 1)) * tCell;
            const wz = (cz + hash2D(cx, cz, osalt + 2)) * tCell;
            if (wz > -410 && Math.abs(wx - getValleyPassCenterX(wz)) < 12.5) continue;
            const spot = canSpawnGreen(wx, wz, 0.4, 1.36, 1.5, 28, 0.38);
            if (!spot || isInWestVillageClearance(wx, wz, 14)) continue;
            const edgeFade = 1 - smoothstep(maxDist - 26, maxDist, Math.hypot(wx - fx, wz - fz));
            if (edgeFade < 0.08) continue;

            const sc = (0.76 + hash2D(cx, cz, osalt + 3) * 0.72) * edgeFade;
            dummy.position.set(wx, spot.y - 0.18, wz);
            dummy.rotation.set(0, hash2D(cx, cz, osalt + 4) * Math.PI * 2, 0);
            dummy.scale.set(sc, sc * (0.9 + hash2D(cx, cz, osalt + 5) * 0.25), sc);
            dummy.updateMatrix();
            pOakTrunks.setMatrixAt(oIdx, dummy.matrix);
            pOakCrowns.setMatrixAt(oIdx, dummy.matrix);
            const hue = hash2D(cx, cz, osalt + 6) > 0.8 ? 0.16 : 0.27;
            instColor.setHSL(hue + (hash2D(cx, cz, osalt + 7) - 0.5) * 0.05, 0.36, 0.30 + (hash2D(cx, cz, osalt + 8) - 0.5) * 0.08);
            pOakCrowns.setColorAt(oIdx, instColor);
            oIdx++;
          }
        }
      }
      pPineTrunks.count = pIdx;
      pPineCrowns.count = pIdx;
      pPineTrunks.instanceMatrix.needsUpdate = true;
      pPineCrowns.instanceMatrix.needsUpdate = true;
      if (pPineCrowns.instanceColor) pPineCrowns.instanceColor.needsUpdate = true;

      pOakTrunks.count = oIdx;
      pOakCrowns.count = oIdx;
      pOakTrunks.instanceMatrix.needsUpdate = true;
      pOakCrowns.instanceMatrix.needsUpdate = true;
      if (pOakCrowns.instanceColor) pOakCrowns.instanceColor.needsUpdate = true;
    }

    // 4. Procedural mossy stones & stream rocks (24m cells, ±120m radius)
    const rCell = 24;
    const rCx = Math.floor(fx / rCell);
    const rCz = Math.floor(fz / rCell);
    if (rCx !== lastRockCellX || rCz !== lastRockCellZ) {
      lastRockCellX = rCx;
      lastRockCellZ = rCz;
      let idx = 0;
      const radius = 5;
      const maxDist = radius * rCell;
      for (let dz = -radius; dz <= radius; dz++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const cx = rCx + dx;
          const cz = rCz + dz;
          const midX = (cx + 0.5) * rCell;
          const midZ = (cz + 0.5) * rCell;
          if (Math.hypot(midX - fx, midZ - fz) > maxDist) continue;
          if (getValleyGrassFactor(midX, midZ) < 0.25) continue;

          for (let k = 0; k < 3 && idx < pRockMax; k++) {
            const salt = k * 71 + 701;
            const wx = (cx + hash2D(cx, cz, salt)) * rCell;
            const wz = (cz + hash2D(cx, cz, salt + 1)) * rCell;
            if (isInWestVillageClearance(wx, wz, 6)) continue;
            const stNorm = wz < 430 ? getStreamInfo(wx, wz).streamNorm : 99;
            const prob = stNorm < 2.2 ? 0.85 : 0.32;
            if (hash2D(cx, cz, salt + 2) > prob) continue;
            const spot = canSpawnGreen(wx, wz, 0.28, 1.18, 0.75, 34, 0.9);
            if (!spot) continue;
            const sx = 0.45 + hash2D(cx, cz, salt + 3) * 1.45;
            const sy = 0.3 + hash2D(cx, cz, salt + 4) * 0.95;
            const sz = 0.45 + hash2D(cx, cz, salt + 5) * 1.35;
            dummy.position.set(wx, spot.y + sy * 0.24, wz);
            dummy.rotation.set(
              hash2D(cx, cz, salt + 6) * 0.4,
              hash2D(cx, cz, salt + 7) * Math.PI * 2,
              hash2D(cx, cz, salt + 8) * 0.4
            );
            dummy.scale.set(sx, sy, sz);
            dummy.updateMatrix();
            pRockMesh.setMatrixAt(idx, dummy.matrix);
            instColor.setHSL(0.32 + (hash2D(cx, cz, salt + 9) - 0.5) * 0.14, 0.08 + hash2D(cx, cz, salt + 10) * 0.08, 0.43 + (hash2D(cx, cz, salt + 11) - 0.5) * 0.16);
            pRockMesh.setColorAt(idx, instColor);
            idx++;
          }
        }
      }
      pRockMesh.count = idx;
      pRockMesh.instanceMatrix.needsUpdate = true;
      if (pRockMesh.instanceColor) pRockMesh.instanceColor.needsUpdate = true;
    }
  }

  // Prime the procedural green-plain streamer on load
  updateProceduralGreenPlain({ x: 0, z: 0 });

  // 8. Instanced Layered Desert Yucca / Agave Rosettes (240 plants * 12 blades in 1 draw call)
  const agaveParts = [];
  for (let b = 0; b < 12; b++) {
    const isInner = b < 4;
    const len = isInner ? 0.72 : 0.96;
    const g = new THREE.ConeGeometry(isInner ? 0.068 : 0.088, len, 4).toNonIndexed();
    g.scale(1.0, 1.0, 0.38);
    g.translate(0, len * 0.48, 0);
    g.rotateX(isInner ? 0.42 : 0.92);
    const yaw = isInner ? (b / 4) * Math.PI * 2 + 0.35 : ((b - 4) / 8) * Math.PI * 2;
    g.rotateY(yaw);
    agaveParts.push(g);
  }
  const agaveGeo = mergeGeometries(agaveParts, false);
  agaveParts.forEach((g) => g.dispose());
  const agaveCount = 240;
  const agaveMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 });
  const agaveMesh = new THREE.InstancedMesh(agaveGeo, agaveMat, agaveCount);
  agaveMesh.castShadow = true;
  agaveMesh.receiveShadow = true;
  for (let i = 0; i < agaveCount; i++) {
    const [ax, az] = sampleWorldPos(26, 230, true, true);
    const ay = sampleTerrainY(ax, az);
    const sc = 0.65 + iRand() * 0.92;
    dummy.position.set(ax, ay - 0.02, az);
    dummy.rotation.set((iRand() - 0.5) * 0.12, iRand() * Math.PI * 2, (iRand() - 0.5) * 0.12);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    agaveMesh.setMatrixAt(i, dummy.matrix);
    instColor.setHSL(0.32 + (iRand() - 0.5) * 0.06, 0.22, 0.33 + (iRand() - 0.5) * 0.09);
    agaveMesh.setColorAt(i, instColor);
  }
  agaveMesh.instanceMatrix.needsUpdate = true;
  if (agaveMesh.instanceColor) agaveMesh.instanceColor.needsUpdate = true;
  group.add(agaveMesh);

  // 9. Instanced Bleached Desert Driftwood / Dead Logs (85 logs in 1 draw call)
  const logGeo = new THREE.CylinderGeometry(0.11, 0.16, 2.6, 7);
  const logMat = makePBRMaterial(createWoodPlankPBR('#8f7b62', 845, true, 1, 1), {
    normalScale: new THREE.Vector2(0.85, 0.85),
  });
  const logCount = 85;
  const logMesh = new THREE.InstancedMesh(logGeo, logMat, logCount);
  logMesh.receiveShadow = true;
  for (let i = 0; i < logCount; i++) {
    const [lx, lz] = sampleWorldPos(32, 226, true, true);
    const ly = sampleTerrainY(lx, lz);
    const sc = 0.7 + iRand() * 0.9;
    dummy.position.set(lx, ly + 0.11 * sc, lz);
    dummy.rotation.set(Math.PI / 2 + (iRand() - 0.5) * 0.12, iRand() * Math.PI * 2, (iRand() - 0.5) * 0.25);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    logMesh.setMatrixAt(i, dummy.matrix);
    instColor.setHSL(0.09 + (iRand() - 0.5) * 0.02, 0.18, 0.56 + (iRand() - 0.5) * 0.12);
    logMesh.setColorAt(i, instColor);
  }
  logMesh.instanceMatrix.needsUpdate = true;
  if (logMesh.instanceColor) logMesh.instanceColor.needsUpdate = true;
  group.add(logMesh);

  // Rolling tumbleweeds blowing across the desert street!
  const weedMat = new THREE.MeshStandardMaterial({
    color: 0x8c6d45,
    roughness: 1.0,
    wireframe: true,
  });
  for (let i = 0; i < 4; i++) {
    const weed = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45 + Math.random() * 0.18, 1), weedMat);
    weed.position.set(-28 + Math.random() * 56, 0.45, -30 + i * 20);
    weed.castShadow = true;
    group.add(weed);
    tumbleweeds.push({
      mesh: weed,
      speed: 1.8 + Math.random() * 1.6,
      dir: Math.random() > 0.5 ? 1 : -1,
      hopPhase: Math.random() * Math.PI * 2,
    });
  }

  function update(dt, elapsed, playerPos, nightFactor = 0) {
    const n = THREE.MathUtils.clamp(nightFactor, 0, 1);
    const flicker = Math.sin(elapsed * 7.2) * 0.08 + Math.cos(elapsed * 13.5) * 0.04;

    // Warm emissive bloom response across windows & lanterns (brighter at dusk/night)
    const baseWindowEmissive = THREE.MathUtils.lerp(0.18, 2.75, n);
    shared.windowWarmMat.emissiveIntensity = baseWindowEmissive;

    // Track elapsed seconds into the night so windows gradually go dark starting ~1 min into night
    if (n >= 0.7) {
      nightElapsedSec += dt;
    } else if (n < 0.4) {
      nightElapsedSec = 0;
    }

    for (let i = 0; i < warmWindows.length; i++) {
      const w = warmWindows[i];
      const t = THREE.MathUtils.clamp((nightElapsedSec - w.turnOffAt) / w.fadeDuration, 0, 1);
      const lit = 1 - t * t * (3 - 2 * t);
      w.mat.emissiveIntensity = baseWindowEmissive * lit;
      w.mat.color.copy(winDarkColor).lerp(winWarmColor, lit);
    }

    shared.lanternGlowMat.emissiveIntensity = THREE.MathUtils.lerp(0.55, 4.2, n) + flicker * (0.25 + n * 0.9);

    // Flicker warm saloon & street lanterns subtly, scaling strongly at night
    const lightScale = THREE.MathUtils.lerp(0.12, 1.45, n);
    for (let i = 0; i < lanternLights.length; i++) {
      const l = lanternLights[i];
      const f = Math.sin(elapsed * 7.2 + l.phase) * 0.55 + Math.cos(elapsed * 13.5 + l.phase * 2) * 0.25;
      l.light.intensity = Math.max(0, l.baseIntensity * lightScale + f * (0.15 + n * 0.95));
    }

    // Gently swing Saloon batwing doors when player approaches
    for (let i = 0; i < batwingRefs.length; i++) {
      const ref = batwingRefs[i];
      const dist = Math.hypot(playerPos.x - ref.worldPos.x, playerPos.z - ref.worldPos.z);
      const targetSwing = dist < 3.4 ? 0.95 : Math.sin(elapsed * 1.2) * 0.05;
      const d = ref.doors;
      const spring = (targetSwing - d.swing) * 18;
      d.vel = (d.vel + spring * dt) * Math.exp(-dt * 4.5);
      d.swing += d.vel * dt;
      d.leftPivot.rotation.y = -d.swing;
      d.rightPivot.rotation.y = d.swing;
    }

    // Roll tumbleweeds across the sandy street
    for (let i = 0; i < tumbleweeds.length; i++) {
      const tw = tumbleweeds[i];
      tw.mesh.position.x += tw.speed * tw.dir * dt;
      tw.mesh.rotation.z -= tw.speed * tw.dir * dt * 2.1;
      tw.mesh.rotation.x += dt * 0.8;
      tw.hopPhase += dt * 4.5;
      tw.mesh.position.y = 0.45 + Math.abs(Math.sin(tw.hopPhase)) * 0.22;
      if (tw.mesh.position.x > 46) tw.mesh.position.x = -46;
      if (tw.mesh.position.x < -46) tw.mesh.position.x = 46;
    }

    // Gently sway the wooden church's bronze bell in the desert breeze
    if (church.bellPivot) {
      church.bellPivot.rotation.z = Math.sin(elapsed * 1.15) * 0.08 + Math.sin(elapsed * 0.42) * 0.04;
    }

    // Step real-time Verlet cloth simulation across the whole world
    clothSim.update(dt, elapsed, playerPos);

    // Gently scroll water ripple normal maps across river, lake & mountain streams
    waterRippleNorm.offset.x = (elapsed * 0.018) % 1;
    waterRippleNorm.offset.y = (elapsed * 0.009) % 1;
    streamRippleNorm.offset.x = (elapsed * 0.042) % 1;
    streamRippleNorm.offset.y = -(elapsed * 0.031) % 1;

    // Stream dense procedural grass, wildflowers, trees & stones around the player on the green plain
    updateProceduralGreenPlain(playerPos);
  }

  // Exact ground height helper matching terrain deformation
  function getTerrainHeight(wx, wz) {
    let h = sampleTerrainY(wx, wz);

    // Check if standing on a raised boardwalk/porch
    for (let i = 0; i < walkables.length; i++) {
      const w = walkables[i];
      if (wx >= w.minX && wx <= w.maxX && wz >= w.minZ && wz <= w.maxZ) {
        h = Math.max(h, w.y);
      }
    }
    return h;
  }

  return {
    group,
    colliders,
    locations,
    corralBounds,
    mapData,
    getTerrainHeight,
    update,
  };
}
