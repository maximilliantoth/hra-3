import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createCanvasFabricPBR, createLeatherPBR, createMetalPBR } from './textures.js?v=18';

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

// Compute exact bone-local transform so an attachment aligns to model space (+Z = front, -Z = back, +Y = up)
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

  // Convert desired offset from root-aligned meters into bone-local units
  const localOffset = offsetInMeters.clone().applyQuaternion(invQuat).multiplyScalar(invScale);
  attachment.position.copy(localOffset);
}

// Build a FULL-BODY dark forest-green & brown hooded cloak wrapping 360° around the character
function createCloakCape(greenClothMat, brownLeatherMat, brassMat) {
  const capeGroup = new THREE.Group();
  capeGroup.name = 'FullBodyRangerCloak';

  // Deep weathered brown leather shoulder mantle covering shoulders, chest, back & upper arms
  const mantleGeo = new THREE.CylinderGeometry(0.165, 0.39, 0.38, 32, 6, true, 0, Math.PI * 2);
  const mp = mantleGeo.attributes.position;
  for (let i = 0; i < mp.count; i++) {
    let x = mp.getX(i);
    let y = mp.getY(i);
    let z = mp.getZ(i);
    const angle = Math.atan2(x, z);
    // Wider over shoulders/upper arms so nothing robotic peeks out
    x *= 1.24;
    z *= 0.92;
    const wave = Math.sin(angle * 8) * 0.016;
    const bottomDrop = y < 0 ? Math.abs(Math.sin(angle)) * 0.045 + Math.cos(angle) * 0.025 : 0;
    mp.setXYZ(i, x + Math.sin(angle) * wave, y - bottomDrop, z + Math.cos(angle) * wave);
  }
  mantleGeo.computeVertexNormals();
  const mantle = new THREE.Mesh(mantleGeo, brownLeatherMat);
  mantle.position.set(0, -0.05, 0);
  mantle.castShadow = true;
  mantle.receiveShadow = true;
  capeGroup.add(mantle);

  // Heavy brown leather chest strap & antique brass brooch clasp
  const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.036, 0.028), brassMat);
  clasp.position.set(0, 0.05, 0.21);
  capeGroup.add(clasp);

  // Wide brown leather belt cinching the full-body cloak at the waist
  const waistBelt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.285, 0.305, 0.075, 28, 1, false),
    brownLeatherMat
  );
  waistBelt.scale.set(1.06, 1.0, 0.88);
  waistBelt.position.set(0, -0.34, 0.0);
  waistBelt.castShadow = true;
  capeGroup.add(waistBelt);

  const beltBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.068, 0.024), brassMat);
  beltBuckle.position.set(0, -0.34, 0.268);
  capeGroup.add(beltBuckle);

  // Full 360° dark forest-green cloak/robe covering torso, arms & legs down near ankles
  const cloakPivot = new THREE.Group();
  cloakPivot.position.set(0, 0.04, 0);
  capeGroup.add(cloakPivot);

  const cloakLen = 1.24;
  const cloakGeo = new THREE.CylinderGeometry(
    0.26,
    0.47,
    cloakLen,
    40,
    14,
    true,
    0,
    Math.PI * 2
  );
  const cp = cloakGeo.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    let x = cp.getX(i);
    let y = cp.getY(i);
    let z = cp.getZ(i);
    const t = THREE.MathUtils.clamp((cloakLen * 0.5 - y) / cloakLen, 0, 1);
    const angle = Math.atan2(x, z);
    // Subtle waist cinch around t ~ 0.3
    const cinch = 1.0 - Math.exp(-Math.pow((t - 0.3) / 0.14, 2)) * 0.12;
    // Deep vertical cloth folds all around
    const fold = Math.sin(angle * 10.0) * 0.028 * (0.2 + t * 0.9);
    // Gentle rearward drape toward bottom hem
    const backFlare = -Math.pow(t, 1.4) * 0.09;
    const hemWave = t > 0.85 ? Math.sin(angle * 6.0) * 0.022 * ((t - 0.85) / 0.15) : 0;

    x *= 1.14 * cinch;
    z *= 0.92 * cinch;
    x += Math.sin(angle) * fold;
    z += Math.cos(angle) * fold + backFlare;
    y += hemWave;
    cp.setXYZ(i, x, y, z);
  }
  cloakGeo.computeVertexNormals();
  const cloak = new THREE.Mesh(cloakGeo, greenClothMat);
  cloak.position.set(0, -cloakLen * 0.5, 0);
  cloak.castShadow = true;
  cloak.receiveShadow = true;
  cloakPivot.add(cloak);

  // Full 360° brown leather hem trim along the bottom of the cloak
  const trimGeo = new THREE.CylinderGeometry(0.465, 0.478, 0.055, 40, 1, true, 0, Math.PI * 2);
  const tp = trimGeo.attributes.position;
  for (let i = 0; i < tp.count; i++) {
    let x = tp.getX(i);
    const y = tp.getY(i);
    let z = tp.getZ(i);
    const angle = Math.atan2(x, z);
    const fold = Math.sin(angle * 10.0) * 0.03;
    x = x * 1.14 + Math.sin(angle) * fold;
    z = z * 0.92 + Math.cos(angle) * fold - 0.09;
    tp.setXYZ(i, x, y, z);
  }
  trimGeo.computeVertexNormals();
  const hemTrim = new THREE.Mesh(trimGeo, brownLeatherMat);
  hemTrim.position.set(0, -cloakLen + 0.025, 0);
  cloakPivot.add(hemTrim);

  return { capeGroup, cloakPivot };
}

// Build a sculpted dark forest-green hood + brown lower mask covering the entire robotic head
function createRangerHood(greenClothMat, brownLeatherMat) {
  const hoodGroup = new THREE.Group();
  hoodGroup.name = 'RangerHood';

  // Full enclosing hood dome (completely hides helmet from back, sides & top)
  const hoodGeo = new THREE.SphereGeometry(0.185, 28, 22);
  const hp = hoodGeo.attributes.position;
  for (let i = 0; i < hp.count; i++) {
    let x = hp.getX(i);
    let y = hp.getY(i);
    let z = hp.getZ(i);

    x *= 0.98;
    y *= 1.14;
    z *= 1.1;

    // Pull upper back into classic pointed hood drape
    if (z < -0.02 && y > 0.0) {
      const pull = THREE.MathUtils.clamp((-z - 0.02) / 0.16, 0, 1);
      const lift = THREE.MathUtils.clamp(y / 0.18, 0, 1);
      z -= pull * lift * 0.125;
      y -= pull * 0.035;
      x *= 1.0 - pull * lift * 0.35;
    }

    hp.setXYZ(i, x, y, z);
  }
  hoodGeo.computeVertexNormals();
  const hoodMesh = new THREE.Mesh(hoodGeo, greenClothMat);
  hoodMesh.castShadow = true;
  hoodMesh.receiveShadow = true;
  hoodGroup.add(hoodMesh);

  // Dark brown leather face mask / bandana wrap covering the lower front of the hood
  const maskGeo = new THREE.CylinderGeometry(0.145, 0.17, 0.155, 24, 2, false);
  maskGeo.scale(1.04, 1.0, 1.08);
  const mask = new THREE.Mesh(maskGeo, brownLeatherMat);
  mask.position.set(0, -0.085, 0.035);
  mask.castShadow = true;
  hoodGroup.add(mask);

  // Thick brown leather rim framing the shadowed front edge of the hood
  const rimCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.135, -0.08, 0.125),
    new THREE.Vector3(-0.145, 0.03, 0.148),
    new THREE.Vector3(-0.09, 0.155, 0.158),
    new THREE.Vector3(0, 0.182, 0.168),
    new THREE.Vector3(0.09, 0.155, 0.158),
    new THREE.Vector3(0.145, 0.03, 0.148),
    new THREE.Vector3(0.135, -0.08, 0.125),
  ]);
  const rim = new THREE.Mesh(new THREE.TubeGeometry(rimCurve, 24, 0.015, 8, false), brownLeatherMat);
  rim.castShadow = true;
  hoodGroup.add(rim);

  return hoodGroup;
}

// Sculpted wide-brimmed BROWN cowboy / frontier hat sitting right on top of the hood
function createBrownHat(hatMat, bandMat, brassMat) {
  const hatGroup = new THREE.Group();
  hatGroup.name = 'BrownCowboyHat';

  const brimGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.11, 0.004),
      new THREE.Vector2(0.16, 0.006),
      new THREE.Vector2(0.24, 0.0),
      new THREE.Vector2(0.295, 0.008),
      new THREE.Vector2(0.305, 0.014),
      new THREE.Vector2(0.29, 0.019),
      new THREE.Vector2(0.12, 0.016),
    ],
    36
  );
  const bp = brimGeo.attributes.position;
  for (let i = 0; i < bp.count; i++) {
    const x = bp.getX(i);
    const y = bp.getY(i);
    const z = bp.getZ(i);
    const r = Math.hypot(x, z);
    const edge = THREE.MathUtils.clamp((r - 0.12) / 0.18, 0, 1);
    const angle = Math.atan2(x, z);
    const sideCurl = Math.pow(Math.abs(Math.sin(angle)), 1.7) * 0.068 * Math.pow(edge, 1.45);
    const frontDip = Math.pow(Math.abs(Math.cos(angle)), 2.2) * 0.024 * Math.pow(edge, 1.6);
    bp.setXYZ(i, x * 0.96, y + sideCurl - frontDip, z * 1.12);
  }
  brimGeo.computeVertexNormals();
  const brim = new THREE.Mesh(brimGeo, hatMat);
  brim.castShadow = true;
  brim.receiveShadow = true;
  hatGroup.add(brim);

  // Pinched cattleman crown
  const crownGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.132, 0.004),
      new THREE.Vector2(0.13, 0.045),
      new THREE.Vector2(0.122, 0.105),
      new THREE.Vector2(0.11, 0.148),
      new THREE.Vector2(0.088, 0.172),
      new THREE.Vector2(0.025, 0.176),
      new THREE.Vector2(0.0, 0.168),
    ],
    32
  );
  const cp = crownGeo.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    let x = cp.getX(i) * 0.94;
    let y = cp.getY(i);
    let z = cp.getZ(i) * 1.12;
    if (y > 0.125) {
      const crease = Math.exp(-(x * x) / 0.0022) * ((y - 0.125) / 0.05) * 0.036;
      y -= crease;
    }
    if (z > 0.02 && y > 0.06 && y < 0.155) {
      const pinch = Math.exp(-Math.pow((z - 0.08) / 0.05, 2)) * Math.exp(-Math.pow((y - 0.11) / 0.045, 2));
      x *= 1.0 - pinch * 0.25;
    }
    cp.setXYZ(i, x, y, z);
  }
  crownGeo.computeVertexNormals();
  const crown = new THREE.Mesh(crownGeo, hatMat);
  crown.castShadow = true;
  crown.receiveShadow = true;
  hatGroup.add(crown);

  // Darker brown leather hatband + brass side concho
  const bandGeo = new THREE.CylinderGeometry(0.133, 0.135, 0.032, 32, 1, true);
  bandGeo.scale(0.94, 1.0, 1.12);
  const band = new THREE.Mesh(bandGeo, bandMat);
  band.position.y = 0.026;
  hatGroup.add(band);

  const concho = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.006, 14), brassMat);
  concho.position.set(0.121, 0.028, 0.032);
  concho.rotation.z = Math.PI / 2;
  concho.rotation.y = -0.25;
  hatGroup.add(concho);

  return hatGroup;
}

export function createOldShatterhandCharacter() {
  const root = new THREE.Group();
  root.name = 'RiggedCharacter';

  // PBR materials for the dark green & brown hooded cloak
  const greenCloakMat = makePBRMaterial(createCanvasFabricPBR('#21402a', 711, 2, 2), {
    normalScale: new THREE.Vector2(0.85, 0.85),
    side: THREE.DoubleSide,
  });
  const brownLeatherMat = makePBRMaterial(createLeatherPBR('#4a2f1a', 612), {
    normalScale: new THREE.Vector2(0.9, 0.9),
    side: THREE.DoubleSide,
    metalness: 0.06,
  });
  const brownHatMat = makePBRMaterial(createLeatherPBR('#613b20', 613), {
    normalScale: new THREE.Vector2(0.75, 0.75),
    metalness: 0.03,
  });
  const darkBandMat = makePBRMaterial(createLeatherPBR('#2b190d', 614), {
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
  let cloakPivot = null;
  let loaded = false;
  let wasGrounded = true;
  let lastAirVelY = 0;
  let landingTimer = 0;
  let landingStrength = 0;
  let baseModelY = 0;
  let cloakTime = 0;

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
    // Soldier.glb faces -Z in local space; rotate 180 deg to face +Z matching playerFacing
    model.rotation.y = Math.PI;
    model.scale.setScalar(1.02);

    // Retint character materials into earthy dark green & brown tones
    model.traverse((node) => {
      if (node.isMesh || node.isSkinnedMesh) {
        node.castShadow = true;
        node.receiveShadow = true;
        node.frustumCulled = false;
        if (node.material) {
          const mats = Array.isArray(node.material) ? node.material : [node.material];
          mats.forEach((m) => {
            m.envMapIntensity = 0.8;
            const mName = (m.name || '').toLowerCase();
            if (m.color) {
              if (mName.includes('body') || mName.includes('uniform') || mName.includes('vanguard')) {
                // Shift base body suit into dark forest olive-green / earthy brown
                m.color.setHex(0x4b5d44);
              } else {
                // Warm earthy brown tint on boots, pouches, gear
                m.color.setHex(0x7c5c42);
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

    // Attach flowing dark green & brown cloak/cape to Spine2 bone (aligned to world axes!)
    const spineBone = findBone(model, ['spine2', 'spine1', 'spine']);
    if (spineBone) {
      const builtCape = createCloakCape(greenCloakMat, brownLeatherMat, brassMat);
      alignAttachmentToRootSpace(builtCape.capeGroup, spineBone, new THREE.Vector3(0, 0.14, 0));
      spineBone.add(builtCape.capeGroup);
      cloakPivot = builtCape.cloakPivot;
    }

    // Attach enclosing hood + lower face mask + brown cowboy hat to Head bone
    const headRaw = findBone(model, ['headtop_end', 'head']);
    if (headRaw) {
      const headBone = headRaw.name.toLowerCase().includes('end') && headRaw.parent ? headRaw.parent : headRaw;
      const hood = createRangerHood(greenCloakMat, brownLeatherMat);
      alignAttachmentToRootSpace(hood, headBone, new THREE.Vector3(0, 0.1, -0.01));
      headBone.add(hood);

      const brownHat = createBrownHat(brownHatMat, darkBandMat, brassMat);
      alignAttachmentToRootSpace(brownHat, headBone, new THREE.Vector3(0, 0.24, 0.0));
      brownHat.rotation.x -= 0.06;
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
    cloakTime += dt;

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

    // Subtle landing crouch dip
    if (isGrounded && landingTimer > 0) {
      landingTimer = Math.max(0, landingTimer - dt);
      const t = landingTimer / 0.28;
      const dip = Math.sin(t * Math.PI) * 0.08 * landingStrength;
      model.position.y = baseModelY - dip;
    } else if (isGrounded) {
      model.position.y = lerp(model.position.y, baseModelY, Math.min(1, dt * 12));
    }

    // Dynamic flowing cloak billow & breeze sway
    if (cloakPivot) {
      const airLift = !isGrounded ? clamp(-velY * 0.055, -0.16, 0.42) : 0;
      const runBillow = speedRatio * 0.28;
      const breeze = Math.sin(cloakTime * (2.2 + speedRatio * 4.5)) * (0.025 + speedRatio * 0.05);
      cloakPivot.rotation.x = lerp(cloakPivot.rotation.x, runBillow + airLift + Math.abs(breeze) * 0.6, Math.min(1, dt * 7));
      cloakPivot.rotation.z = lerp(cloakPivot.rotation.z, breeze * 0.75, Math.min(1, dt * 6));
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
