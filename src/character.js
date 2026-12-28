import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  createBuckskinPBR,
  createCanvasFabricPBR,
  createLeatherPBR,
  createMetalPBR,
  createWoodPlankPBR,
} from './textures.js?v=21';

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

// Compute exact bone-local transform so a rigid attachment aligns to root space (+Z front, +Y up)
function alignAttachmentToRootSpace(attachment, bone, offsetInMeters) {
  bone.updateWorldMatrix(true, false);
  const boneWorldPos = new THREE.Vector3();
  const boneWorldQuat = new THREE.Quaternion();
  const boneWorldScale = new THREE.Vector3();
  bone.matrixWorld.decompose(boneWorldPos, boneWorldQuat, boneWorldScale);

  const invQuat = boneWorldQuat.clone().invert();
  const invScale = boneWorldScale.x > 0.0001 ? 1 / boneWorldScale.x : 100;

  attachment.quaternion.copy(invQuat);
  attachment.scale.setScalar(invScale);

  const localOffset = offsetInMeters.clone().applyQuaternion(invQuat).multiplyScalar(invScale);
  attachment.position.copy(localOffset);
}

// Create thin conformal SkinnedMesh clothing shells directly from Soldier.glb's own mesh & bone weights.
// Because vertices & skinWeights are identical to the body (offset outward along vertex normals),
// it is mathematically impossible for legs/arms/torso to clip through the clothing during ANY animation.
function buildConformalCowboyClothing(model, baseSkinned, materials) {
  const srcGeo = baseSkinned.geometry;
  const posAttr = srcGeo.attributes.position;
  const normAttr = srcGeo.attributes.normal;
  const uvAttr = srcGeo.attributes.uv;
  const siAttr = srcGeo.attributes.skinIndex;
  const swAttr = srcGeo.attributes.skinWeight;
  const indexAttr = srcGeo.index;

  if (!posAttr || !normAttr || !siAttr || !swAttr || !indexAttr) return;

  model.updateMatrixWorld(true);

  const worldScale = new THREE.Vector3();
  baseSkinned.matrixWorld.decompose(new THREE.Vector3(), new THREE.Quaternion(), worldScale);
  const meterToLocal = worldScale.x > 0.0001 ? 1 / worldScale.x : 100;

  // Map from baseSkinned local space to model space (meters, Y-up) to classify garments cleanly
  const skinnedToModel = new THREE.Matrix4()
    .copy(model.matrixWorld)
    .invert()
    .multiply(baseSkinned.matrixWorld);

  // Measure anatomical heights from the real skeleton bones
  const findBonePosY = (key, fallback) => {
    for (let i = 0; i < baseSkinned.skeleton.bones.length; i++) {
      const b = baseSkinned.skeleton.bones[i];
      const n = (b.name || '').toLowerCase();
      if (n.includes(key) && !n.includes('end')) {
        const v = new THREE.Vector3();
        b.getWorldPosition(v);
        return model.worldToLocal(v).y;
      }
    }
    return fallback;
  };

  const yNeck = findBonePosY('neck', 1.52);
  const yChest = findBonePosY('spine2', 1.32);
  const yHips = findBonePosY('hips', 0.98);
  const yKnee = findBonePosY('leftleg', 0.48);

  // Bucket triangle indices by cowboy garment zone
  const buckets = {
    yoke: [],    // upper brown leather shoulder yoke
    jacket: [],  // light brown buckskin western vest/jacket
    chaps: [],   // medium/dark brown worn leather cowboy trousers/chaps
    denim: [],   // rugged slate-brown denim pants underneath upper thighs
    boots: [],   // dark saddle-brown cowboy boots
  };

  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const centroid = new THREE.Vector3();

  for (let i = 0; i < indexAttr.count; i += 3) {
    const a = indexAttr.getX(i);
    const b = indexAttr.getX(i + 1);
    const c = indexAttr.getX(i + 2);

    vA.fromBufferAttribute(posAttr, a).applyMatrix4(skinnedToModel);
    vB.fromBufferAttribute(posAttr, b).applyMatrix4(skinnedToModel);
    vC.fromBufferAttribute(posAttr, c).applyMatrix4(skinnedToModel);
    centroid.addVectors(vA, vB).add(vC).multiplyScalar(1 / 3);

    const y = centroid.y;
    const ax = Math.abs(centroid.x);

    // Leave head/face/helmet uncovered (hat sits cleanly on top)
    if (y > yNeck + 0.015) continue;

    // Leave hands untouched so gloves/robot hands remain crisp
    if (ax > 0.36 && y < yChest + 0.02 && y > yKnee + 0.1) continue;

    if (y >= yChest + 0.045 && ax < 0.28) {
      buckets.yoke.push(a, b, c);
    } else if (y >= yHips + 0.02) {
      buckets.jacket.push(a, b, c);
    } else if (y >= yKnee - 0.14) {
      // Western outer leather chaps on outer legs, warm brown denim inner thigh
      if (ax > 0.085) {
        buckets.chaps.push(a, b, c);
      } else {
        buckets.denim.push(a, b, c);
      }
    } else {
      buckets.boots.push(a, b, c);
    }
  }

  function spawnShell(indices, material, thicknessMeters, name) {
    if (indices.length === 0) return;

    // Build compact vertex subset so each garment is lightweight
    const remap = new Map();
    const newPos = [];
    const newNorm = [];
    const newUv = [];
    const newSI = [];
    const newSW = [];
    const newIdx = [];

    const offsetLocal = thicknessMeters * meterToLocal;

    for (let i = 0; i < indices.length; i++) {
      const oldI = indices[i];
      let nextI = remap.get(oldI);
      if (nextI === undefined) {
        nextI = newPos.length / 3;
        remap.set(oldI, nextI);

        const nx = normAttr.getX(oldI);
        const ny = normAttr.getY(oldI);
        const nz = normAttr.getZ(oldI);
        const nLen = Math.hypot(nx, ny, nz) || 1;

        newPos.push(
          posAttr.getX(oldI) + (nx / nLen) * offsetLocal,
          posAttr.getY(oldI) + (ny / nLen) * offsetLocal,
          posAttr.getZ(oldI) + (nz / nLen) * offsetLocal
        );
        newNorm.push(nx / nLen, ny / nLen, nz / nLen);

        if (uvAttr) {
          newUv.push(uvAttr.getX(oldI) * 2.0, uvAttr.getY(oldI) * 2.0);
        } else {
          newUv.push(0, 0);
        }

        newSI.push(siAttr.getX(oldI), siAttr.getY(oldI), siAttr.getZ(oldI), siAttr.getW(oldI));
        newSW.push(swAttr.getX(oldI), swAttr.getY(oldI), swAttr.getZ(oldI), swAttr.getW(oldI));
      }
      newIdx.push(nextI);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(newPos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(newNorm, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(newUv, 2));
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(newSI, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(newSW, 4));
    geo.setIndex(newIdx);

    const shell = new THREE.SkinnedMesh(geo, material);
    shell.name = name;
    shell.castShadow = true;
    shell.receiveShadow = true;
    shell.frustumCulled = false;
    shell.position.copy(baseSkinned.position);
    shell.quaternion.copy(baseSkinned.quaternion);
    shell.scale.copy(baseSkinned.scale);

    baseSkinned.parent.add(shell);
    shell.bind(baseSkinned.skeleton, baseSkinned.bindMatrix);
  }

  // Thin, tailored, zero-clipping thicknesses (7–11 mm above the robot body)
  spawnShell(buckets.yoke, materials.yokeLeather, 0.011, 'CowboyYokeShell');
  spawnShell(buckets.jacket, materials.buckskinJacket, 0.009, 'CowboyJacketShell');
  spawnShell(buckets.denim, materials.denimPants, 0.007, 'CowboyDenimShell');
  spawnShell(buckets.chaps, materials.chapsLeather, 0.01, 'CowboyChapsShell');
  spawnShell(buckets.boots, materials.bootsLeather, 0.008, 'CowboyBootsShell');
}

// Sculpted wide-brimmed Western cowboy hat in warm light/medium brown
function createCowboyHat(hatMat, bandMat, brassMat) {
  const hatGroup = new THREE.Group();
  hatGroup.name = 'CowboyHat';

  const brimGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.095, 0.004),
      new THREE.Vector2(0.145, 0.005),
      new THREE.Vector2(0.215, 0.0),
      new THREE.Vector2(0.26, 0.006),
      new THREE.Vector2(0.268, 0.012),
      new THREE.Vector2(0.252, 0.016),
      new THREE.Vector2(0.105, 0.014),
    ],
    36
  );
  const bp = brimGeo.attributes.position;
  for (let i = 0; i < bp.count; i++) {
    const x = bp.getX(i);
    const y = bp.getY(i);
    const z = bp.getZ(i);
    const r = Math.hypot(x, z);
    const edge = THREE.MathUtils.clamp((r - 0.1) / 0.16, 0, 1);
    const angle = Math.atan2(x, z);
    const sideCurl = Math.pow(Math.abs(Math.sin(angle)), 1.75) * 0.058 * Math.pow(edge, 1.45);
    const frontDip = Math.pow(Math.abs(Math.cos(angle)), 2.2) * 0.02 * Math.pow(edge, 1.6);
    bp.setXYZ(i, x * 0.96, y + sideCurl - frontDip, z * 1.12);
  }
  brimGeo.computeVertexNormals();
  const brim = new THREE.Mesh(brimGeo, hatMat);
  brim.castShadow = true;
  brim.receiveShadow = true;
  hatGroup.add(brim);

  const crownGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.112, 0.004),
      new THREE.Vector2(0.11, 0.042),
      new THREE.Vector2(0.102, 0.095),
      new THREE.Vector2(0.092, 0.132),
      new THREE.Vector2(0.072, 0.152),
      new THREE.Vector2(0.02, 0.156),
      new THREE.Vector2(0.0, 0.148),
    ],
    32
  );
  const cp = crownGeo.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    let x = cp.getX(i) * 0.94;
    let y = cp.getY(i);
    let z = cp.getZ(i) * 1.12;
    if (y > 0.112) {
      const crease = Math.exp(-(x * x) / 0.0018) * ((y - 0.112) / 0.044) * 0.032;
      y -= crease;
    }
    if (z > 0.02 && y > 0.055 && y < 0.14) {
      const pinch = Math.exp(-Math.pow((z - 0.07) / 0.045, 2)) * Math.exp(-Math.pow((y - 0.095) / 0.04, 2));
      x *= 1.0 - pinch * 0.25;
    }
    cp.setXYZ(i, x, y, z);
  }
  crownGeo.computeVertexNormals();
  const crown = new THREE.Mesh(crownGeo, hatMat);
  crown.castShadow = true;
  crown.receiveShadow = true;
  hatGroup.add(crown);

  const bandGeo = new THREE.CylinderGeometry(0.113, 0.115, 0.028, 32, 1, true);
  bandGeo.scale(0.94, 1.0, 1.12);
  const band = new THREE.Mesh(bandGeo, bandMat);
  band.position.y = 0.022;
  hatGroup.add(band);

  const concho = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.005, 14), brassMat);
  concho.position.set(0.104, 0.024, 0.028);
  concho.rotation.z = Math.PI / 2;
  concho.rotation.y = -0.25;
  hatGroup.add(concho);

  return hatGroup;
}

// Detailed Henry-style lever-action rifle slung across back
function createHenryRifle(woodMat, brassMat, steelMat, leatherMat) {
  const rifle = new THREE.Group();
  rifle.name = 'HenryRifle';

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

  const buttPlate = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.012, 0.084), brassMat);
  buttPlate.position.set(0, -0.49, 0.012);
  rifle.add(buttPlate);

  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.16, 0.054), brassMat);
  receiver.position.set(0, -0.1, 0);
  receiver.castShadow = true;
  rifle.add(receiver);

  const lever = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0045, 6, 12), brassMat);
  lever.scale.set(0.55, 1.5, 1.0);
  lever.rotation.y = Math.PI / 2;
  lever.position.set(0, -0.19, -0.038);
  rifle.add(lever);

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.72, 8), steelMat);
  barrel.position.set(0, 0.34, 0.008);
  barrel.castShadow = true;
  rifle.add(barrel);

  const magTube = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.66, 8), brassMat);
  magTube.position.set(0, 0.31, -0.012);
  rifle.add(magTube);

  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.022, 10), brassMat);
  band.position.set(0, 0.52, -0.002);
  rifle.add(band);

  const slingCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.018, -0.42, 0.028),
    new THREE.Vector3(0.032, -0.08, 0.052),
    new THREE.Vector3(0.018, 0.38, 0.028),
  ]);
  const sling = new THREE.Mesh(new THREE.TubeGeometry(slingCurve, 16, 0.008, 6, false), leatherMat);
  rifle.add(sling);

  return rifle;
}

// Compact bandana scarf sitting cleanly on Neck bone
function createNeckBandana(scarfMat) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.098, 0.02, 8, 20), scarfMat);
  ring.rotation.x = Math.PI / 2;
  ring.castShadow = true;
  g.add(ring);

  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.105, 5), scarfMat);
  tail.scale.set(1.0, 1.0, 0.38);
  tail.rotation.x = Math.PI - 0.18;
  tail.position.set(0, -0.052, 0.092);
  g.add(tail);
  return g;
}

// Western leather gun belt + holster + revolver mounted cleanly to Hips bone
function createGunBeltRig(beltMat, brassMat, woodMat, steelMat) {
  const g = new THREE.Group();
  g.name = 'WesternGunBelt';

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.186, 0.058, 26), beltMat);
  belt.scale.set(1.08, 1.0, 0.78);
  belt.castShadow = true;
  g.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.058, 0.022), brassMat);
  buckle.position.set(0, 0, 0.146);
  g.add(buckle);

  const cartGeo = new THREE.CylinderGeometry(0.0055, 0.0055, 0.03, 6);
  for (let i = 0; i < 12; i++) {
    const a = 0.5 + (i / 11) * (Math.PI * 1.6);
    if (Math.abs(Math.sin(a)) < 0.25 && Math.cos(a) > 0) continue;
    const cart = new THREE.Mesh(cartGeo, brassMat);
    cart.position.set(Math.sin(a) * 0.196, 0.005, Math.cos(a) * 0.145);
    g.add(cart);
  }

  const holsterGroup = new THREE.Group();
  holsterGroup.position.set(-0.215, -0.075, 0.01);
  holsterGroup.rotation.z = 0.16;
  const holster = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.17, 0.095), beltMat);
  holster.castShadow = true;
  holsterGroup.add(holster);

  const revCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.036, 10), steelMat);
  revCyl.rotation.x = Math.PI / 2;
  revCyl.position.set(0, 0.085, -0.006);
  holsterGroup.add(revCyl);

  const revGrip = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.078, 0.038), woodMat);
  revGrip.position.set(0, 0.125, -0.028);
  revGrip.rotation.x = -0.4;
  holsterGroup.add(revGrip);

  g.add(holsterGroup);
  return g;
}

export function createOldShatterhandCharacter() {
  const root = new THREE.Group();
  root.name = 'CowboyRobot';

  // Light-brown cowboy PBR materials
  const clothingMaterials = {
    yokeLeather: makePBRMaterial(createLeatherPBR('#8f6239', 630), {
      normalScale: new THREE.Vector2(0.8, 0.8),
      metalness: 0.04,
      side: THREE.FrontSide,
    }),
    buckskinJacket: makePBRMaterial(createBuckskinPBR('#c79a66', 531), {
      normalScale: new THREE.Vector2(0.85, 0.85),
      metalness: 0.02,
      side: THREE.FrontSide,
    }),
    denimPants: makePBRMaterial(createCanvasFabricPBR('#7d634a', 732, 2, 2), {
      normalScale: new THREE.Vector2(0.75, 0.75),
      side: THREE.FrontSide,
    }),
    chapsLeather: makePBRMaterial(createLeatherPBR('#9e6f43', 633), {
      normalScale: new THREE.Vector2(0.85, 0.85),
      metalness: 0.04,
      side: THREE.FrontSide,
    }),
    bootsLeather: makePBRMaterial(createLeatherPBR('#5c391e', 634), {
      normalScale: new THREE.Vector2(0.9, 0.9),
      metalness: 0.06,
      side: THREE.FrontSide,
    }),
  };

  const lightBrownHatMat = makePBRMaterial(createLeatherPBR('#a97d52', 620), {
    normalScale: new THREE.Vector2(0.7, 0.7),
    metalness: 0.04,
  });
  const mediumBrownLeatherMat = makePBRMaterial(createLeatherPBR('#6c4627', 621), {
    normalScale: new THREE.Vector2(0.85, 0.85),
    metalness: 0.06,
  });
  const scarfMat = makePBRMaterial(createLeatherPBR('#8f5d38', 622), {
    normalScale: new THREE.Vector2(0.65, 0.65),
  });
  const brassMat = makePBRMaterial(createMetalPBR('#d4a44a', 915, 0.2, 0.38), {
    metalness: 0.92,
    normalScale: new THREE.Vector2(0.35, 0.35),
  });
  const steelMat = makePBRMaterial(createMetalPBR('#5a544e', 916, 0.28, 0.48), {
    metalness: 0.86,
    normalScale: new THREE.Vector2(0.4, 0.4),
  });
  const woodStockMat = makePBRMaterial(createWoodPlankPBR('#7a4826', 925, true, 1, 1), {
    normalScale: new THREE.Vector2(0.65, 0.65),
    metalness: 0.04,
  });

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

  const modelUrls = [
    'https://threejs.org/examples/models/gltf/Soldier.glb',
    'https://cdn.jsdelivr.net/gh/mrdoob/three.js@0.170.0/examples/models/gltf/Soldier.glb',
  ];

  const gltfLoader = new GLTFLoader();
  gltfLoader.setCrossOrigin('anonymous');

  let model = null;
  let mixer = null;
  let actions = null;
  let loaded = false;
  let wasGrounded = true;
  let lastAirVelY = 0;
  let landingTimer = 0;
  let landingStrength = 0;
  let baseModelY = 0;

  function findBone(rootObj, candidates) {
    let found = null;
    rootObj.traverse((node) => {
      if (found) return;
      const n = (node.name || '').toLowerCase();
      for (let i = 0; i < candidates.length; i++) {
        if (n.includes(candidates[i]) && !n.includes('end')) {
          found = node;
          break;
        }
      }
    });
    return found;
  }

  function applyLoadedModel(gltf) {
    model = gltf.scene;
    model.name = 'CowboyRobotSkinnedMesh';
    model.rotation.y = Math.PI;
    model.scale.setScalar(1.02);

    let mainBodySkinned = null;
    let maxVerts = 0;

    // Retint the ENTIRE robot into warm LIGHT BROWN (buckskin / desert tan)
    model.traverse((node) => {
      if (node.isSkinnedMesh && node.skeleton && node.geometry?.attributes?.position) {
        const vc = node.geometry.attributes.position.count;
        if (vc > maxVerts) {
          maxVerts = vc;
          mainBodySkinned = node;
        }
      }
      if (node.isMesh || node.isSkinnedMesh) {
        node.castShadow = true;
        node.receiveShadow = true;
        node.frustumCulled = false;
        if (node.material) {
          const mats = Array.isArray(node.material) ? node.material : [node.material];
          mats.forEach((m) => {
            m.envMapIntensity = 0.85;
            const mName = (m.name || '').toLowerCase();
            if (m.color) {
              if (mName.includes('visor')) {
                m.color.setHex(0x6e4726);
              } else {
                m.color.setHex(0xc89b6e);
              }
            }
            if (m.map && !mName.includes('visor')) {
              m.color.setRGB(1.45, 1.12, 0.78);
            }
            m.needsUpdate = true;
          });
        }
      }
    });

    // Align feet cleanly to y = 0
    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model);
    if (isFinite(box.min.y)) {
      baseModelY = -box.min.y;
      model.position.y = baseModelY;
    }
    model.updateMatrixWorld(true);

    // Build thin conformal zero-clipping cowboy clothing directly from the robot's own SkinnedMesh!
    if (mainBodySkinned) {
      buildConformalCowboyClothing(model, mainBodySkinned, clothingMaterials);
    }

    // Attach crisp cowboy hat, neck bandana, Henry rifle & gun belt to skeleton bones
    const headBone = findBone(model, ['head']);
    if (headBone) {
      const hat = createCowboyHat(lightBrownHatMat, mediumBrownLeatherMat, brassMat);
      alignAttachmentToRootSpace(hat, headBone, new THREE.Vector3(0, 0.145, 0.01));
      hat.rotation.x -= 0.05;
      headBone.add(hat);
    }

    const neckBone = findBone(model, ['neck']);
    if (neckBone) {
      const bandana = createNeckBandana(scarfMat);
      alignAttachmentToRootSpace(bandana, neckBone, new THREE.Vector3(0, 0.01, 0.0));
      neckBone.add(bandana);
    }

    const spineBone = findBone(model, ['spine2', 'spine1', 'spine']);
    if (spineBone) {
      const rifle = createHenryRifle(woodStockMat, brassMat, steelMat, mediumBrownLeatherMat);
      alignAttachmentToRootSpace(rifle, spineBone, new THREE.Vector3(0.03, 0.06, -0.175));
      rifle.rotation.z = -0.62;
      spineBone.add(rifle);
    }

    const hipsBone = findBone(model, ['hips']);
    if (hipsBone) {
      const beltRig = createGunBeltRig(mediumBrownLeatherMat, brassMat, woodStockMat, steelMat);
      alignAttachmentToRootSpace(beltRig, hipsBone, new THREE.Vector3(0, 0.02, 0.0));
      hipsBone.add(beltRig);
    }

    mixer = new THREE.AnimationMixer(model);
    actions = {};
    gltf.animations.forEach((clip) => {
      const lower = clip.name.toLowerCase();
      if (lower.includes('idle')) actions.Idle = mixer.clipAction(clip);
      else if (lower.includes('walk')) actions.Walk = mixer.clipAction(clip);
      else if (lower.includes('run')) actions.Run = mixer.clipAction(clip);
    });

    if (actions.Idle) {
      actions.Idle.play();
      actions.Idle.setEffectiveWeight(1);
    }
    if (actions.Walk) {
      actions.Walk.play();
      actions.Walk.setEffectiveWeight(0);
    }
    if (actions.Run) {
      actions.Run.play();
      actions.Run.setEffectiveWeight(0);
    }

    root.add(model);
    loaded = true;
  }

  function tryLoadModel(index = 0) {
    if (index >= modelUrls.length) return;
    gltfLoader.load(
      modelUrls[index],
      (gltf) => applyLoadedModel(gltf),
      undefined,
      () => tryLoadModel(index + 1)
    );
  }
  tryLoadModel(0);

  const lerp = THREE.MathUtils.lerp;
  const clamp = THREE.MathUtils.clamp;

  function updateAnimation(dt, speedRatio, isGrounded, velY = 0) {
    if (!loaded || !mixer || !actions || !model) return;

    if (!wasGrounded && isGrounded) {
      landingTimer = 0.28;
      landingStrength = clamp(Math.abs(lastAirVelY) / 9.0, 0.3, 1.0);
    }
    wasGrounded = isGrounded;

    let target = 'Idle';
    if (!isGrounded) {
      lastAirVelY = velY;
      target = 'Run';
      const tilt = clamp(-velY * 0.025, -0.14, 0.14);
      model.rotation.x = lerp(model.rotation.x, tilt, Math.min(1, dt * 10));
      model.position.y = lerp(model.position.y, baseModelY, Math.min(1, dt * 10));
    } else if (speedRatio > 0.72) {
      target = 'Run';
      model.rotation.x = lerp(model.rotation.x, 0, Math.min(1, dt * 10));
    } else if (speedRatio > 0.05) {
      target = 'Walk';
      model.rotation.x = lerp(model.rotation.x, 0, Math.min(1, dt * 10));
    } else {
      model.rotation.x = lerp(model.rotation.x, 0, Math.min(1, dt * 10));
    }

    if (isGrounded && landingTimer > 0) {
      landingTimer = Math.max(0, landingTimer - dt);
      const t = landingTimer / 0.28;
      const dip = Math.sin(t * Math.PI) * 0.08 * landingStrength;
      model.position.y = baseModelY - dip;
    } else if (isGrounded) {
      model.position.y = lerp(model.position.y, baseModelY, Math.min(1, dt * 12));
    }

    const blendRate = Math.min(1, dt * 9);
    ['Idle', 'Walk', 'Run'].forEach((name) => {
      const act = actions[name];
      if (!act) return;
      const goal = name === target ? 1.0 : 0.0;
      act.setEffectiveWeight(lerp(act.getEffectiveWeight(), goal, blendRate));
      if (name === 'Walk') {
        act.setEffectiveTimeScale(1.1);
      } else if (name === 'Run') {
        act.setEffectiveTimeScale(isGrounded ? 1.05 : 0.55);
      }
    });

    mixer.update(dt);
  }

  return {
    root,
    updateAnimation,
    setShadowHeightOffset(heightAboveGround) {
      const s = clamp(1 - heightAboveGround * 0.25, 0.45, 1);
      contactShadow.scale.set(s, s, 1);
      contactShadow.position.y = -heightAboveGround + 0.015;
      shadowMat.opacity = 0.3 * s;
    },
  };
}
