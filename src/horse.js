import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createLeatherPBR, createMetalPBR, createCanvasFabricPBR } from './textures.js?v=28';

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

// Generate a complete PBR horse coat texture set (albedo + normal + roughness)
function createHorseCoatPBR(baseHex, accentHex, seed = 1) {
  const size = 256;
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

  const grad = cCtx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#' + base.clone().multiplyScalar(1.08).getHexString());
  grad.addColorStop(0.55, '#' + base.getHexString());
  grad.addColorStop(1, '#' + accent.getHexString());
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, size, size);

  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);
  // Healthy horse coat has soft satin sheen (~0.45–0.65 roughness)
  rCtx.fillStyle = '#8c8c8c';
  rCtx.fillRect(0, 0, size, size);

  // Organic muscle dappling
  for (let i = 0; i < 48; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 10 + rand() * 26;
    const bright = rand() > 0.45;
    const cg = cCtx.createRadialGradient(x, y, 0, x, y, r);
    cg.addColorStop(0, bright ? 'rgba(255,245,225,0.08)' : 'rgba(12,6,3,0.1)');
    cg.addColorStop(1, 'rgba(0,0,0,0)');
    cCtx.fillStyle = cg;
    cCtx.fillRect(x - r, y - r, r * 2, r * 2);

    const rg = rCtx.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, bright ? 'rgba(108,108,108,0.45)' : 'rgba(175,175,175,0.4)');
    rg.addColorStop(1, 'rgba(140,140,140,0)');
    rCtx.fillStyle = rg;
    rCtx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Fine directional coat hair strands (albedo + bump + roughness)
  for (let i = 0; i < 4200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 4 + rand() * 10;
    const dx = (rand() - 0.5) * 2.2;
    const bright = rand() > 0.48;
    cCtx.strokeStyle = bright ? 'rgba(255,240,215,0.085)' : 'rgba(10,5,2,0.11)';
    cCtx.lineWidth = 0.8 + rand() * 0.7;
    cCtx.beginPath();
    cCtx.moveTo(x, y);
    cCtx.lineTo(x + dx, y + len);
    cCtx.stroke();

    hCtx.strokeStyle = bright ? 'rgba(200,200,200,0.38)' : 'rgba(62,62,62,0.38)';
    hCtx.lineWidth = 0.9;
    hCtx.beginPath();
    hCtx.moveTo(x, y);
    hCtx.lineTo(x + dx, y + len);
    hCtx.stroke();

    rCtx.strokeStyle = bright ? 'rgba(102,102,102,0.35)' : 'rgba(182,182,182,0.35)';
    rCtx.lineWidth = 0.9;
    rCtx.beginPath();
    rCtx.moveTo(x, y);
    rCtx.lineTo(x + dx, y + len);
    rCtx.stroke();
  }

  // Convert height canvas -> tangent-space normal map (Sobel)
  const src = hCtx.getImageData(0, 0, size, size).data;
  const nCanvas = document.createElement('canvas');
  nCanvas.width = nCanvas.height = size;
  const nCtx = nCanvas.getContext('2d');
  const nImg = nCtx.createImageData(size, size);
  const dst = nImg.data;
  const sample = (x, y) => {
    const sx = ((x % size) + size) % size;
    const sy = ((y % size) + size) % size;
    return src[(sy * size + sx) * 4] / 255;
  };
  const strength = 2.4;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dX = (sample(x + 1, y) - sample(x - 1, y)) * strength;
      const dY = (sample(x, y + 1) - sample(x, y - 1)) * strength;
      let nx = -dX;
      let ny = -dY;
      let nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1;
      const idx = (y * size + x) * 4;
      dst[idx] = Math.round(((nx / len) * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round(((ny / len) * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round(((nz / len) * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);

  const finalize = (canvas, isColor) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  return {
    map: finalize(colorCanvas, true),
    normalMap: finalize(nCanvas, false),
    roughnessMap: finalize(roughCanvas, false),
  };
}

// Generate smooth side/top projected UVs when a GLB lacks UV coordinates
function ensureGeometryUVs(geometry) {
  if (geometry.attributes.uv) return;
  const pos = geometry.attributes.position;
  if (!pos) return;
  geometry.computeBoundingBox();
  const bb = geometry.boundingBox;
  const size = new THREE.Vector3();
  bb.getSize(size);
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const y = (pos.getY(i) - bb.min.y) / (size.y || 1);
    const z = (pos.getZ(i) - bb.min.z) / (size.z || 1);
    uvs[i * 2] = z;
    uvs[i * 2 + 1] = y;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
}

export const HORSE_PRESETS = [
  {
    id: 'bay',
    name: 'Hnedák',
    coatHex: '#9e5730',
    accentHex: '#6e391c',
    sheenHex: '#e6a473',
    saddleHex: '#4b2a16',
    blanketHex: '#8d2f23',
    topSpeed: 15.0,
    jumpPower: 8.8,
    scale: 1.0,
    seed: 101,
  },
  {
    id: 'palomino',
    name: 'Plavák',
    coatHex: '#e0b872',
    accentHex: '#b88c4b',
    sheenHex: '#fff0d6',
    saddleHex: '#693d1f',
    blanketHex: '#2f6b6c',
    topSpeed: 15.6,
    jumpPower: 9.0,
    scale: 0.99,
    seed: 202,
  },
  {
    id: 'black',
    name: 'Tmavák',
    coatHex: '#54463d',
    accentHex: '#3b302a',
    sheenHex: '#9e8b7d',
    saddleHex: '#592919',
    blanketHex: '#c7953e',
    topSpeed: 16.4,
    jumpPower: 9.3,
    scale: 1.04,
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

// Fitted Western saddle perched cleanly on the Horse.glb back
function buildWesternSaddle(saddleMat, blanketMat, metalMat) {
  const g = new THREE.Group();
  g.name = 'WesternSaddle';

  // Saddle blanket draped over back
  const blanket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.32, 0.68, 16, 1, true, -Math.PI * 0.44, Math.PI * 0.88),
    blanketMat
  );
  blanket.rotation.x = Math.PI / 2;
  blanket.rotation.z = Math.PI / 2;
  blanket.position.set(0, -0.18, 0.0);
  blanket.scale.set(1.06, 1.0, 1.0);
  blanket.castShadow = true;
  g.add(blanket);

  // Side leather skirts + stirrup straps & metal irons hanging DOWN on both sides
  [-1, 1].forEach((side) => {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.28, 0.46), saddleMat);
    skirt.position.set(side * 0.31, -0.1, 0.0);
    skirt.rotation.z = side * 0.26;
    skirt.castShadow = true;
    g.add(skirt);

    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.44, 0.055), saddleMat);
    strap.position.set(side * 0.34, -0.34, 0.06);
    strap.rotation.z = side * 0.08;
    g.add(strap);

    const stirrup = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.014, 6, 10), metalMat);
    stirrup.position.set(side * 0.36, -0.57, 0.06);
    stirrup.rotation.y = Math.PI / 2;
    stirrup.scale.set(0.8, 1.1, 1);
    g.add(stirrup);
  });

  // Cinch belt wrapping down around the belly
  const cinch = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.022, 6, 18), saddleMat);
  cinch.scale.set(0.95, 1.12, 1.0);
  cinch.position.set(0, -0.3, 0.1);
  g.add(cinch);

  // Seat cushion, pommel + horn, cantle
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.44), saddleMat);
  seat.position.set(0, 0.1, -0.01);
  seat.castShadow = true;
  g.add(seat);

  const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.18, 0.14, 12), saddleMat);
  pommel.position.set(0, 0.17, 0.18);
  pommel.rotation.x = 0.24;
  g.add(pommel);

  const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.038, 0.11, 8), saddleMat);
  horn.position.set(0, 0.27, 0.21);
  g.add(horn);
  const hornCap = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), saddleMat);
  hornCap.scale.set(1.0, 0.55, 1.0);
  hornCap.position.set(0, 0.325, 0.215);
  g.add(hornCap);

  const cantle = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.065), saddleMat);
  cantle.position.set(0, 0.19, -0.23);
  cantle.rotation.x = -0.36;
  g.add(cantle);

  return g;
}

export function createHorse(preset, x, z, rotY = 0) {
  const root = new THREE.Group();
  root.name = `Horse_${preset.id}`;
  root.position.set(x, 0, z);
  root.rotation.y = rotY;
  root.scale.setScalar(preset.scale || 1.0);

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
  shadow.scale.set(0.84, 1.76, 1);
  shadow.position.y = 0.018;
  root.add(shadow);

  // Pivot for breathing, galloping pitch & jump motion
  const modelPivot = new THREE.Group();
  root.add(modelPivot);

  // Realistic PBR Coat Material
  const coatPBR = createHorseCoatPBR(preset.coatHex, preset.accentHex, preset.seed);
  const coatMat = new THREE.MeshPhysicalMaterial({
    map: coatPBR.map,
    normalMap: coatPBR.normalMap,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughnessMap: coatPBR.roughnessMap,
    roughness: 0.66,
    metalness: 0.03,
    envMapIntensity: 1.15,
    sheen: 0.6,
    sheenRoughness: 0.5,
    sheenColor: new THREE.Color(preset.sheenHex),
    clearcoat: 0.14,
    clearcoatRoughness: 0.45,
    vertexColors: false,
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

  // Fitted saddle perched at natural back height for the larger horse
  const saddleGroup = buildWesternSaddle(saddleMat, blanketMat, metalMat);
  saddleGroup.scale.setScalar(1.16);
  saddleGroup.position.set(0, 1.72, -0.02);
  modelPivot.add(saddleGroup);

  // Anchor where rider's hips sit directly on the saddle seat
  const seatAnchor = new THREE.Object3D();
  seatAnchor.position.set(0, 1.88, -0.03);
  modelPivot.add(seatAnchor);

  // Animation state
  let mixer = null;
  let runAction = null;
  let loaded = false;
  let idleTime = Math.random() * 20;
  let hasLeftCorral = false;
  let facing = rotY;
  let wanderTarget = null;
  let wanderPause = 1.5 + Math.random() * 3.0;
  let currentSpeed = 0;

  loadHorseGLB()
    .then((gltf) => {
      const cloned = gltf.scene.clone(true);

      // Apply full PBR coat material + ensure clean UVs
      cloned.traverse((node) => {
        if (node.isMesh) {
          ensureGeometryUVs(node.geometry);
          node.material = coatMat;
          node.castShadow = true;
          node.receiveShadow = true;
          node.frustumCulled = false;
        }
      });

      // Normalize Horse.glb to realistic world size (~2.05m total head height, hooves at y=0)
      cloned.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(cloned);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      const targetHeight = 2.55;
      const normScale = size.y > 0.001 ? targetHeight / size.y : 0.011;
      cloned.scale.setScalar(normScale);
      cloned.position.set(
        -center.x * normScale,
        -box.min.y * normScale,
        -center.z * normScale
      );

      modelPivot.add(cloned);

      if (gltf.animations && gltf.animations.length > 0) {
        mixer = new THREE.AnimationMixer(cloned);
        runAction = mixer.clipAction(gltf.animations[0]);
        runAction.play();
        runAction.timeScale = 0;
        mixer.update(0.01);
      }

      loaded = true;
    })
    .catch((err) => {
      console.warn('Horse.glb failed to load:', err);
    });

  function updateAnimation(dt, speedRatio, isGrounded, velY, elapsed) {
    idleTime += dt;
    const lerp = THREE.MathUtils.lerp;
    const clamp = THREE.MathUtils.clamp;
    const blend = Math.min(1, dt * 10);

    if (loaded && mixer && runAction) {
      if (!isGrounded) {
        runAction.timeScale = 0.9;
      } else if (speedRatio < 0.05) {
        runAction.timeScale = 0.0;
      } else if (speedRatio < 0.52) {
        runAction.timeScale = lerp(runAction.timeScale, 1.15 + speedRatio * 0.9, blend);
      } else {
        runAction.timeScale = lerp(runAction.timeScale, 1.65 + speedRatio * 0.95, blend);
      }
      mixer.update(dt);
    }

    if (!isGrounded) {
      const ascend = clamp(velY / 8.0, -1, 1);
      modelPivot.rotation.x = lerp(modelPivot.rotation.x, -ascend * 0.24, blend);
      modelPivot.position.y = lerp(modelPivot.position.y, 0.04, blend);
      modelPivot.scale.y = lerp(modelPivot.scale.y, 1.0, blend);
    } else if (speedRatio < 0.05) {
      // Calm breathing idle
      const breath = Math.sin(idleTime * 1.9);
      modelPivot.rotation.x = lerp(modelPivot.rotation.x, 0, blend);
      modelPivot.position.y = lerp(modelPivot.position.y, 0, blend);
      modelPivot.scale.y = lerp(modelPivot.scale.y, 1.0 + breath * 0.008, blend);
    } else {
      const freq = speedRatio < 0.52 ? 5.5 : 10.2;
      modelPivot.scale.y = lerp(modelPivot.scale.y, 1.0, blend);
      modelPivot.rotation.x = lerp(modelPivot.rotation.x, Math.sin(elapsed * freq) * speedRatio * 0.045, blend);
      modelPivot.position.y = lerp(modelPivot.position.y, Math.abs(Math.sin(elapsed * freq * 0.5)) * speedRatio * 0.05, blend);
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

        const walkSpeed = 2.4;
        root.position.x += (dx / dist) * walkSpeed * dt;
        root.position.z += (dz / dist) * walkSpeed * dt;
        currentSpeed = THREE.MathUtils.lerp(currentSpeed, 0.42, Math.min(1, dt * 6));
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
      shadow.scale.set(0.84 * s, 1.76 * s, 1);
      shadow.position.y = -heightAboveGround + 0.018;
      shadowMat.opacity = 0.32 * s;
    },
    getSeatWorldPosition(out = new THREE.Vector3()) {
      root.updateMatrixWorld(true);
      return seatAnchor.getWorldPosition(out);
    },
    getMountSidePosition(side = -1, out = new THREE.Vector3()) {
      const localOffset = new THREE.Vector3(side * 1.15, 0, -0.05);
      localOffset.applyAxisAngle(new THREE.Vector3(0, 1, 0), facing);
      out.set(root.position.x + localOffset.x, root.position.y, root.position.z + localOffset.z);
      return out;
    },
  };

  return api;
}
