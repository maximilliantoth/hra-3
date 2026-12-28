import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createCanvasFabricPBR, createLeatherPBR, createMetalPBR } from './textures.js?v=19';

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

// Compute exact bone-local transform so a rigid attachment (hat/cowl) aligns to root space (+Z front, +Y up)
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

// Find bone index inside a THREE.Skeleton matching any candidate substring (prefers exact/non-end)
function findBoneIndex(skeleton, candidates) {
  for (let c = 0; c < candidates.length; c++) {
    const key = candidates[c];
    for (let i = 0; i < skeleton.bones.length; i++) {
      const n = (skeleton.bones[i].name || '').toLowerCase();
      if (n.includes(key) && !n.includes('end')) return i;
    }
  }
  return 0;
}

// Build a REAL SkinnedMesh dark forest-green & brown duster coat fitted to Soldier.glb's skeleton
function buildSkinnedDusterCoat(model, baseSkinned, greenClothMat, brownLeatherMat) {
  const skeleton = baseSkinned.skeleton;
  model.updateMatrixWorld(true);

  const getBonePosInModel = (idx) => {
    const v = new THREE.Vector3();
    skeleton.bones[idx].getWorldPosition(v);
    return model.worldToLocal(v);
  };

  const iHips = findBoneIndex(skeleton, ['hips']);
  const iSpine = findBoneIndex(skeleton, ['spine']);
  const iSpine1 = findBoneIndex(skeleton, ['spine1']);
  const iSpine2 = findBoneIndex(skeleton, ['spine2']);
  const iNeck = findBoneIndex(skeleton, ['neck']);
  const iLUpLeg = findBoneIndex(skeleton, ['leftupleg']);
  const iRUpLeg = findBoneIndex(skeleton, ['rightupleg']);
  const iLLeg = findBoneIndex(skeleton, ['leftleg']);
  const iRLeg = findBoneIndex(skeleton, ['rightleg']);
  const iLShldr = findBoneIndex(skeleton, ['leftarm', 'leftshoulder']);
  const iRShldr = findBoneIndex(skeleton, ['rightarm', 'rightshoulder']);

  const pHips = getBonePosInModel(iHips);
  const pSpine = getBonePosInModel(iSpine);
  const pSpine2 = getBonePosInModel(iSpine2);
  const pNeck = getBonePosInModel(iNeck);
  const pLShldr = getBonePosInModel(iLShldr);
  const pRShldr = getBonePosInModel(iRShldr);
  const pLLeg = getBonePosInModel(iLLeg);

  // Measure actual body dimensions directly from the Mixamo skeleton
  const yTop = pNeck.y - 0.015;
  const yChest = pSpine2.y + 0.03;
  const yWaist = (pHips.y + pSpine.y) * 0.52;
  const yHips = pHips.y;
  const yHem = Math.max(0.18, pLLeg.y - 0.14); // just below knees / mid-calf, boots still grounded & visible

  const shoulderHalfW = Math.max(0.21, Math.abs(pLShldr.x - pRShldr.x) * 0.5 + 0.055);
  const chestHalfW = shoulderHalfW * 0.88;
  const waistHalfW = shoulderHalfW * 0.72;
  const hipHalfW = shoulderHalfW * 0.82;
  const hemHalfW = shoulderHalfW * 1.18;

  // Build lofted coat geometry in model space (+Z front, -Z back, +Y up)
  function createCoatLayerGeo(heightTop, heightBot, radScale, segR, segY, openFront = false) {
    const geo = new THREE.BufferGeometry();
    const positions = [];
    const uvs = [];
    const indices = [];
    const skinIndices = [];
    const skinWeights = [];

    const phiSpan = openFront ? Math.PI * 1.72 : Math.PI * 2;
    const phiOffset = openFront ? Math.PI * 0.14 : 0; // slit centered at front (+Z)

    for (let iy = 0; iy <= segY; iy++) {
      const v = iy / segY; // 0 top -> 1 bottom
      const y = THREE.MathUtils.lerp(heightTop, heightBot, v);

      // Smoothly interpolate fitted anatomical profile from neck -> chest -> waist -> hips -> hem
      let rx;
      let rz;
      let zShift = 0;
      if (y >= yChest) {
        const t = THREE.MathUtils.clamp((y - yChest) / Math.max(0.01, yTop - yChest), 0, 1);
        rx = THREE.MathUtils.lerp(chestHalfW, 0.145, t);
        rz = THREE.MathUtils.lerp(0.155, 0.12, t);
      } else if (y >= yWaist) {
        const t = THREE.MathUtils.clamp((y - yWaist) / Math.max(0.01, yChest - yWaist), 0, 1);
        rx = THREE.MathUtils.lerp(waistHalfW, chestHalfW, t);
        rz = THREE.MathUtils.lerp(0.135, 0.155, t);
      } else if (y >= yHips) {
        const t = THREE.MathUtils.clamp((y - yHips) / Math.max(0.01, yWaist - yHips), 0, 1);
        rx = THREE.MathUtils.lerp(hipHalfW, waistHalfW, t);
        rz = THREE.MathUtils.lerp(0.158, 0.135, t);
      } else {
        const t = THREE.MathUtils.clamp((yHips - y) / Math.max(0.01, yHips - yHem), 0, 1);
        rx = THREE.MathUtils.lerp(hipHalfW, hemHalfW, Math.pow(t, 0.85));
        rz = THREE.MathUtils.lerp(0.158, 0.23, Math.pow(t, 0.9));
        zShift = -Math.pow(t, 1.35) * 0.035; // gentle drape backward
      }

      rx *= radScale;
      rz *= radScale;

      for (let ix = 0; ix <= segR; ix++) {
        const u = ix / segR;
        const theta = phiOffset + u * phiSpan; // 0 = +Z (front)
        const sinT = Math.sin(theta);
        const cosT = Math.cos(theta);

        // Subtle natural cloth pleats increasing toward hem
        const lowerT = THREE.MathUtils.clamp((yHips - y) / Math.max(0.01, yHips - yHem), 0, 1);
        const fold = Math.sin(theta * 9.0) * 0.012 * (0.15 + lowerT * 0.85);
        const px = sinT * (rx + fold);
        const pz = cosT * (rz + fold) + zShift;

        positions.push(px, y, pz);
        uvs.push(u * 2.0, v * 2.0);

        // Compute realistic skeletal skin weights so coat moves WITH the body & legs!
        const w = [0, 0, 0, 0];
        const idx = [iHips, iSpine, iSpine2, iLUpLeg];

        if (y >= yChest - 0.02) {
          // Upper chest/shoulders follow Spine2 & Spine1 smoothly
          const t = THREE.MathUtils.clamp((y - (yChest - 0.02)) / 0.14, 0, 1);
          idx[0] = iSpine2; w[0] = 0.72 + t * 0.28;
          idx[1] = iSpine1; w[1] = (1 - t) * 0.28;
          idx[2] = iNeck;   w[2] = 0;
          idx[3] = iHips;   w[3] = 0;
        } else if (y >= yWaist) {
          // Torso blends Spine1 <-> Spine <-> Hips
          const t = THREE.MathUtils.clamp((y - yWaist) / Math.max(0.01, yChest - 0.02 - yWaist), 0, 1);
          idx[0] = iSpine2; w[0] = t * 0.55;
          idx[1] = iSpine1; w[1] = 0.45;
          idx[2] = iHips;   w[2] = (1 - t) * 0.55;
          idx[3] = iSpine;  w[3] = 0;
        } else if (y >= yHips - 0.08) {
          // Waist/hips blend tightly to hips with subtle leg pull
          const leftBias = THREE.MathUtils.clamp(px / 0.12, -1, 1);
          const legShare = 0.22;
          idx[0] = iHips;   w[0] = 1.0 - legShare;
          idx[1] = leftBias >= 0 ? iLUpLeg : iRUpLeg; w[1] = legShare * Math.abs(leftBias);
          idx[2] = iLUpLeg; w[2] = legShare * (1 - Math.abs(leftBias)) * 0.5;
          idx[3] = iRUpLeg; w[3] = legShare * (1 - Math.abs(leftBias)) * 0.5;
        } else {
          // Lower duster skirt deforms directly with left/right thighs & calves!
          const sideT = THREE.MathUtils.clamp((px / Math.max(0.1, rx)) * 1.4, -1, 1);
          const wLeft = sideT * 0.5 + 0.5;
          const wRight = 1.0 - wLeft;
          const kneeBlend = THREE.MathUtils.clamp((yHips - 0.08 - y) / Math.max(0.01, yHips - 0.08 - yHem), 0, 1) * 0.45;
          const hipKeep = (1 - lowerT) * 0.3;
          const legTotal = 1.0 - hipKeep;

          idx[0] = iLUpLeg; w[0] = legTotal * wLeft * (1 - kneeBlend);
          idx[1] = iRUpLeg; w[1] = legTotal * wRight * (1 - kneeBlend);
          idx[2] = iLLeg;   w[2] = legTotal * wLeft * kneeBlend;
          idx[3] = iRLeg;   w[3] = legTotal * wRight * kneeBlend;
          // Blend remaining hipKeep evenly into upper legs so sum == 1
          w[0] += hipKeep * wLeft;
          w[1] += hipKeep * wRight;
        }

        // Normalize weights strictly to 1.0
        const wSum = w[0] + w[1] + w[2] + w[3] || 1;
        skinIndices.push(idx[0], idx[1], idx[2], idx[3]);
        skinWeights.push(w[0] / wSum, w[1] / wSum, w[2] / wSum, w[3] / wSum);
      }
    }

    const row = segR + 1;
    for (let iy = 0; iy < segY; iy++) {
      for (let ix = 0; ix < segR; ix++) {
        const a = iy * row + ix;
        const b = a + 1;
        const c = a + row;
        const d = c + 1;
        indices.push(a, c, b);
        indices.push(b, c, d);
      }
    }

    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  // Transform geometry from model space into baseSkinned's exact bind space
  const modelToSkinned = new THREE.Matrix4()
    .copy(baseSkinned.matrixWorld)
    .invert()
    .multiply(model.matrixWorld);

  const attachSkinned = (geo, mat, name) => {
    geo.applyMatrix4(modelToSkinned);
    const mesh = new THREE.SkinnedMesh(geo, mat);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.position.copy(baseSkinned.position);
    mesh.quaternion.copy(baseSkinned.quaternion);
    mesh.scale.copy(baseSkinned.scale);
    baseSkinned.parent.add(mesh);
    mesh.bind(skeleton, baseSkinned.bindMatrix);
    return mesh;
  };

  // 1. Fitted full-body dark forest-green duster coat (slight front slit for realistic stride)
  const coatGeo = createCoatLayerGeo(yTop, yHem, 1.03, 36, 18, false);
  attachSkinned(coatGeo, greenClothMat, 'SkinnedDusterCoat');

  // 2. Fitted weathered brown leather shoulder mantle / yoke hugging upper torso
  const mantleGeo = createCoatLayerGeo(yTop + 0.015, yChest - 0.14, 1.09, 32, 6, false);
  attachSkinned(mantleGeo, brownLeatherMat, 'SkinnedLeatherMantle');

  // 3. Fitted brown leather waist belt seamlessly hugging the coat waist
  const beltGeo = createCoatLayerGeo(yWaist + 0.045, yWaist - 0.035, 1.08, 32, 2, false);
  attachSkinned(beltGeo, brownLeatherMat, 'SkinnedWaistBelt');
}

// Sleek, close-fitting dark green cowl + brown face mask (NOT a giant balloon!)
function createCompactHoodAndMask(greenClothMat, brownLeatherMat) {
  const group = new THREE.Group();
  group.name = 'CompactHoodMask';

  // Snug dark green cowl wrapping closely around back, sides & neck of the head
  const cowlGeo = new THREE.SphereGeometry(0.125, 22, 16);
  cowlGeo.scale(0.95, 1.12, 1.05);
  const cp = cowlGeo.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    let x = cp.getX(i);
    let y = cp.getY(i);
    let z = cp.getZ(i);
    // Subtle soft hood drape at back of neck (compact so it sits cleanly under the hat brim)
    if (z < -0.02 && y < 0.04) {
      z -= THREE.MathUtils.clamp((-z - 0.02) / 0.1, 0, 1) * 0.055;
    }
    cp.setXYZ(i, x, y, z);
  }
  cowlGeo.computeVertexNormals();
  const cowl = new THREE.Mesh(cowlGeo, greenClothMat);
  cowl.castShadow = true;
  cowl.receiveShadow = true;
  group.add(cowl);

  // Fitted brown cloth/leather face bandana mask covering lower face & chin
  const maskGeo = new THREE.CylinderGeometry(0.118, 0.124, 0.11, 20, 1, false);
  maskGeo.scale(0.96, 1.0, 1.04);
  const mask = new THREE.Mesh(maskGeo, brownLeatherMat);
  mask.position.set(0, -0.055, 0.015);
  mask.castShadow = true;
  group.add(mask);

  // Subtle folded neck scarf connecting mask neatly down into the coat collar
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.026, 8, 20), brownLeatherMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.set(0, -0.105, 0.0);
  group.add(scarf);

  return group;
}

// Sculpted fitted wide-brimmed BROWN frontier hat resting naturally on top of the compact cowl
function createBrownHat(hatMat, bandMat, brassMat) {
  const hatGroup = new THREE.Group();
  hatGroup.name = 'BrownCowboyHat';

  const brimGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.095, 0.004),
      new THREE.Vector2(0.145, 0.005),
      new THREE.Vector2(0.215, 0.0),
      new THREE.Vector2(0.258, 0.006),
      new THREE.Vector2(0.266, 0.012),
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
    const sideCurl = Math.pow(Math.abs(Math.sin(angle)), 1.75) * 0.056 * Math.pow(edge, 1.45);
    const frontDip = Math.pow(Math.abs(Math.cos(angle)), 2.2) * 0.02 * Math.pow(edge, 1.6);
    bp.setXYZ(i, x * 0.96, y + sideCurl - frontDip, z * 1.12);
  }
  brimGeo.computeVertexNormals();
  const brim = new THREE.Mesh(brimGeo, hatMat);
  brim.castShadow = true;
  brim.receiveShadow = true;
  hatGroup.add(brim);

  // Classic pinched cattleman crown scaled realistically to head
  const crownGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.112, 0.004),
      new THREE.Vector2(0.11, 0.04),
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

  const concho = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.005, 14), brassMat);
  concho.position.set(0.104, 0.024, 0.028);
  concho.rotation.z = Math.PI / 2;
  concho.rotation.y = -0.25;
  hatGroup.add(concho);

  return hatGroup;
}

export function createOldShatterhandCharacter() {
  const root = new THREE.Group();
  root.name = 'RiggedCharacter';

  // PBR materials — rich dark forest green & weathered brown
  const greenCloakMat = makePBRMaterial(createCanvasFabricPBR('#1f3d28', 711, 2, 2), {
    normalScale: new THREE.Vector2(0.85, 0.85),
    side: THREE.DoubleSide,
  });
  const brownLeatherMat = makePBRMaterial(createLeatherPBR('#4a2f1a', 612), {
    normalScale: new THREE.Vector2(0.9, 0.9),
    side: THREE.DoubleSide,
    metalness: 0.06,
  });
  const brownHatMat = makePBRMaterial(createLeatherPBR('#5e381e', 613), {
    normalScale: new THREE.Vector2(0.75, 0.75),
    metalness: 0.03,
  });
  const darkBandMat = makePBRMaterial(createLeatherPBR('#29170b', 614), {
    normalScale: new THREE.Vector2(0.7, 0.7),
    metalness: 0.05,
  });
  const brassMat = makePBRMaterial(createMetalPBR('#b88b3f', 915, 0.25, 0.45), {
    metalness: 0.9,
    normalScale: new THREE.Vector2(0.35, 0.35),
  });

  // Subtle grounded contact shadow blob
  const shadowGeo = new THREE.CircleGeometry(0.45, 24);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x2c1b0c,
    transparent: true,
    opacity: 0.32,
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
        if (n.includes(candidates[i])) {
          found = node;
          break;
        }
      }
    });
    return found;
  }

  function applyLoadedModel(gltf) {
    model = gltf.scene;
    model.name = 'SoldierSkinnedMesh';
    model.rotation.y = Math.PI;
    model.scale.setScalar(1.02);

    let baseSkinned = null;

    // Retint character materials into earthy dark green & brown tones so it blends seamlessly with the duster coat
    model.traverse((node) => {
      if (node.isSkinnedMesh && !baseSkinned && node.skeleton) {
        baseSkinned = node;
      }
      if (node.isMesh || node.isSkinnedMesh) {
        node.castShadow = true;
        node.receiveShadow = true;
        node.frustumCulled = false;
        if (node.material) {
          const mats = Array.isArray(node.material) ? node.material : [node.material];
          mats.forEach((m) => {
            m.envMapIntensity = 0.72;
            const mName = (m.name || '').toLowerCase();
            if (m.color) {
              if (mName.includes('visor')) {
                m.color.setHex(0x2d1f14);
              } else {
                // Deep dark forest green / brown tones so arms, gloves & boots match the coat seamlessly
                m.color.setHex(0x3b4932);
              }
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

    // Bind the fitted full-body duster coat, shoulder mantle & belt directly to the real Mixamo skeleton!
    if (baseSkinned) {
      buildSkinnedDusterCoat(model, baseSkinned, greenCloakMat, brownLeatherMat);
    }

    // Attach compact close-fitting cowl/mask + natural brown cowboy hat to the real Head bone
    const headRaw = findBone(model, ['headtop_end', 'head']);
    if (headRaw) {
      const headBone = headRaw.name.toLowerCase().includes('end') && headRaw.parent ? headRaw.parent : headRaw;
      const cowlMask = createCompactHoodAndMask(greenCloakMat, brownLeatherMat);
      alignAttachmentToRootSpace(cowlMask, headBone, new THREE.Vector3(0, 0.085, 0.0));
      headBone.add(cowlMask);

      const brownHat = createBrownHat(brownHatMat, darkBandMat, brassMat);
      alignAttachmentToRootSpace(brownHat, headBone, new THREE.Vector3(0, 0.165, 0.0));
      brownHat.rotation.x -= 0.05;
      headBone.add(brownHat);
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
      shadowMat.opacity = 0.32 * s;
    },
  };
}
