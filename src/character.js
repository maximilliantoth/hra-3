import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createCanvasFabricPBR, createLeatherPBR, createMetalPBR } from './textures.js?v=17';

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

// Build a flowing dark forest-green hooded cloak / ranger cape with brown leather mantle
function createCloakCape(greenClothMat, brownLeatherMat, brassMat) {
  const capeGroup = new THREE.Group();
  capeGroup.name = 'RangerCloak';

  // Upper weathered brown leather shoulder mantle wrapping over shoulders & chest clasp
  const mantleGeo = new THREE.CylinderGeometry(0.16, 0.34, 0.28, 28, 4, true, 0, Math.PI * 2);
  const mp = mantleGeo.attributes.position;
  for (let i = 0; i < mp.count; i++) {
    let x = mp.getX(i);
    let y = mp.getY(i);
    let z = mp.getZ(i);
    const angle = Math.atan2(x, z);
    // Subtle draping wave & slightly wider across shoulders (X) than chest (Z)
    x *= 1.18;
    z *= 0.84;
    const wave = Math.sin(angle * 7) * 0.014;
    const bottomDrop = y < 0 ? Math.cos(angle) * 0.025 : 0;
    mp.setXYZ(i, x + Math.sin(angle) * wave, y - bottomDrop, z + Math.cos(angle) * wave);
  }
  mantleGeo.computeVertexNormals();
  const mantle = new THREE.Mesh(mantleGeo, brownLeatherMat);
  mantle.position.set(0, -0.02, -0.01);
  mantle.castShadow = true;
  mantle.receiveShadow = true;
  capeGroup.add(mantle);

  // Antique brass front cloak clasp strap
  const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.028, 0.022), brassMat);
  clasp.position.set(0, 0.04, 0.165);
  capeGroup.add(clasp);

  // Flowing dark forest-green cloak hanging down back (-Z) with sculpted folds
  const cloakPivot = new THREE.Group();
  cloakPivot.position.set(0, 0.06, -0.04);
  capeGroup.add(cloakPivot);

  const cloakLen = 1.1;
  // Open arc centered on -Z (back): theta from ~0.48*PI to ~1.52*PI
  const cloakGeo = new THREE.CylinderGeometry(
    0.22,
    0.5,
    cloakLen,
    36,
    12,
    true,
    Math.PI * 0.42,
    Math.PI * 1.16
  );
  const cp = cloakGeo.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    let x = cp.getX(i);
    let y = cp.getY(i);
    let z = cp.getZ(i);
    const t = THREE.MathUtils.clamp((cloakLen * 0.5 - y) / cloakLen, 0, 1); // 0 top -> 1 bottom
    const angle = Math.atan2(x, z);
    // Natural vertical cloth pleats deepening toward bottom hem
    const fold = Math.sin(angle * 9.0) * 0.032 * (0.25 + t * 0.95);
    // Slight natural backward billow away from legs
    const backFlare = -0.05 - Math.pow(t, 1.35) * 0.18;
    // Slight ragged/rounded hem curvature
    const hemWave = t > 0.85 ? Math.sin(angle * 5.0) * 0.028 * ((t - 0.85) / 0.15) : 0;

    x *= 1.12;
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

  // Thin brown leather trim running along the bottom hem of the cloak
  const trimGeo = new THREE.CylinderGeometry(
    0.495,
    0.505,
    0.045,
    32,
    1,
    true,
    Math.PI * 0.42,
    Math.PI * 1.16
  );
  const tp = trimGeo.attributes.position;
  for (let i = 0; i < tp.count; i++) {
    let x = tp.getX(i);
    const y = tp.getY(i);
    let z = tp.getZ(i);
    const angle = Math.atan2(x, z);
    const fold = Math.sin(angle * 9.0) * 0.038;
    x *= 1.12;
    x += Math.sin(angle) * fold;
    z += Math.cos(angle) * fold - 0.23;
    tp.setXYZ(i, x, y, z);
  }
  trimGeo.computeVertexNormals();
  const hemTrim = new THREE.Mesh(trimGeo, brownLeatherMat);
  hemTrim.position.set(0, -cloakLen + 0.02, 0);
  cloakPivot.add(hemTrim);

  return { capeGroup, cloakPivot };
}

// Build a sculpted dark forest-green pointed ranger hood with brown leather front trim
function createRangerHood(greenClothMat, brownLeatherMat) {
  const hoodGroup = new THREE.Group();
  hoodGroup.name = 'RangerHood';

  // Slightly oversized sculpted hood dome open at the front (+Z) so face is visible inside
  const hoodGeo = new THREE.SphereGeometry(
    0.165,
    26,
    20,
    Math.PI * 0.34,
    Math.PI * 1.32,
    0,
    Math.PI * 0.88
  );
  const hp = hoodGeo.attributes.position;
  for (let i = 0; i < hp.count; i++) {
    let x = hp.getX(i);
    let y = hp.getY(i);
    let z = hp.getZ(i);

    x *= 0.96;
    y *= 1.12;
    z *= 1.08;

    // Pull the back upper crest into a classic pointed ranger/assassin hood tip
    if (z < -0.02 && y > 0.01) {
      const pull = THREE.MathUtils.clamp((-z - 0.02) / 0.14, 0, 1);
      const lift = THREE.MathUtils.clamp((y - 0.01) / 0.16, 0, 1);
      z -= pull * lift * 0.115;
      y -= pull * 0.035;
      x *= 1.0 - pull * lift * 0.38;
    }

    // Slight forward brow overhang framing the face
    if (z > 0.04 && y > 0.05) {
      z += 0.032;
    }

    hp.setXYZ(i, x, y, z);
  }
  hoodGeo.computeVertexNormals();
  // Rotate so the open face gap aligns to +Z (front)
  const hoodMesh = new THREE.Mesh(hoodGeo, greenClothMat);
  hoodMesh.rotation.y = Math.PI * 0.5;
  hoodMesh.castShadow = true;
  hoodMesh.receiveShadow = true;
  hoodGroup.add(hoodMesh);

  // Dark brown leather hood-edge trim framing the face opening
  const rimCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.115, -0.095, 0.088),
    new THREE.Vector3(-0.125, 0.02, 0.118),
    new THREE.Vector3(-0.08, 0.145, 0.132),
    new THREE.Vector3(0, 0.175, 0.148),
    new THREE.Vector3(0.08, 0.145, 0.132),
    new THREE.Vector3(0.125, 0.02, 0.118),
    new THREE.Vector3(0.115, -0.095, 0.088),
  ]);
  const rim = new THREE.Mesh(new THREE.TubeGeometry(rimCurve, 24, 0.014, 8, false), brownLeatherMat);
  rim.castShadow = true;
  hoodGroup.add(rim);

  return hoodGroup;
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

    // Attach pointed hooded cowl to Head bone (aligned so face opening points to front +Z!)
    const headRaw = findBone(model, ['headtop_end', 'head']);
    if (headRaw) {
      const headBone = headRaw.name.toLowerCase().includes('end') && headRaw.parent ? headRaw.parent : headRaw;
      const hood = createRangerHood(greenCloakMat, brownLeatherMat);
      alignAttachmentToRootSpace(hood, headBone, new THREE.Vector3(0, 0.1, -0.01));
      headBone.add(hood);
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
