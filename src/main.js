import * as THREE from 'three';
import { createOldShatterhandCharacter } from './character.js?v=22';
import { createWesternTown } from './town.js?v=22';
import { setTextureAnisotropy } from './textures.js?v=22';

// --- DOM Elements ---
const canvas = document.getElementById('game-canvas');

// --- Renderer ---
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
setTextureAnisotropy(renderer.capabilities.getMaxAnisotropy());

// --- Scene & Golden-Hour Desert Atmosphere ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xe6be8a);
scene.fog = new THREE.FogExp2(0xe2b884, 0.0052);

// Sky dome with warm Western gradient
const skyGeo = new THREE.SphereGeometry(320, 32, 20);
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: {
    topColor: { value: new THREE.Color(0x4a7ea8) },
    midColor: { value: new THREE.Color(0xdca977) },
    horizonColor: { value: new THREE.Color(0xf4cfa0) },
    sunDir: { value: new THREE.Vector3(0.55, 0.34, -0.76).normalize() },
  },
  vertexShader: `
    varying vec3 vWorldPos;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    uniform vec3 topColor;
    uniform vec3 midColor;
    uniform vec3 horizonColor;
    uniform vec3 sunDir;
    varying vec3 vWorldPos;
    void main() {
      vec3 d = normalize(vWorldPos);
      float h = clamp(d.y, 0.0, 1.0);
      vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.25, h));
      col = mix(col, topColor, smoothstep(0.22, 0.85, h));
      float sunAmt = max(dot(d, sunDir), 0.0);
      col += vec3(1.0, 0.85, 0.55) * pow(sunAmt, 36.0) * 0.75;
      col += vec3(1.0, 0.96, 0.82) * pow(sunAmt, 420.0) * 1.4;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
scene.add(new THREE.Mesh(skyGeo, skyMat));

// Build a golden-hour desert IBL environment map for realistic PBR reflections
{
  const envScene = new THREE.Scene();
  const envSkyMat = skyMat.clone();
  envSkyMat.uniforms = {
    topColor: { value: new THREE.Color(0x4a7ea8) },
    midColor: { value: new THREE.Color(0xdca977) },
    horizonColor: { value: new THREE.Color(0xf4cfa0) },
    sunDir: { value: new THREE.Vector3(0.55, 0.34, -0.76).normalize() },
  };
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), envSkyMat));
  const envGround = new THREE.Mesh(
    new THREE.SphereGeometry(48, 24, 12, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5),
    new THREE.MeshBasicMaterial({ color: 0xb98c58, side: THREE.BackSide })
  );
  envScene.add(envGround);
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envRT = pmrem.fromScene(envScene, 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.72;
  pmrem.dispose();
  envSkyMat.dispose();
  envGround.geometry.dispose();
  envGround.material.dispose();
}

// Lighting: warm late-afternoon desert sun + generous sky/sand bounce
const hemiLight = new THREE.HemisphereLight(0xd9e8f5, 0xd4a46a, 1.15);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xffdfb0, 2.05);
sunLight.position.set(55, 38, -68);
sunLight.castShadow = true;
sunLight.shadow.mapSize.width = 2048;
sunLight.shadow.mapSize.height = 2048;
sunLight.shadow.camera.near = 10;
sunLight.shadow.camera.far = 190;
sunLight.shadow.camera.left = -58;
sunLight.shadow.camera.right = 58;
sunLight.shadow.camera.top = 58;
sunLight.shadow.camera.bottom = -58;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);

// --- Camera ---
const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.2, 420);

// --- Build World & Character ---
const town = createWesternTown();
scene.add(town.group);

const playerChar = createOldShatterhandCharacter();
const playerPos = new THREE.Vector3(0, 0, 12);
let playerVelY = 0;
let playerFacing = Math.PI; // Facing North (-Z) down the main Western street
let isGrounded = true;
playerChar.root.position.copy(playerPos);
playerChar.root.rotation.y = playerFacing;
scene.add(playerChar.root);

// --- Subtle Boot Dust Puff Particles ---
const dustParticles = [];
const dustGeo = new THREE.SphereGeometry(0.14, 6, 6);
const dustMatBase = new THREE.MeshBasicMaterial({
  color: 0xd9ba8a,
  transparent: true,
  opacity: 0.45,
  depthWrite: false,
});
let dustTimer = 0;

function spawnDust(x, y, z) {
  const mat = dustMatBase.clone();
  const mesh = new THREE.Mesh(dustGeo, mat);
  mesh.position.set(
    x + (Math.random() - 0.5) * 0.4,
    y + 0.1,
    z + (Math.random() - 0.5) * 0.4
  );
  scene.add(mesh);
  dustParticles.push({
    mesh,
    mat,
    life: 0,
    maxLife: 0.55 + Math.random() * 0.35,
    vy: 0.45 + Math.random() * 0.45,
    vx: (Math.random() - 0.5) * 0.6,
    vz: (Math.random() - 0.5) * 0.6,
  });
}

// --- Input State ---
const keys = {};
let isPlaying = true;
let isDragging = false;
let lastMouseX = 0;
let lastMouseY = 0;
let camYaw = 0; // 0 looks toward -Z from behind player
let camPitch = 0.2;
const camDistances = [3.3, 5.2, 2.4];
let camDistIndex = 0;
let camDist = camDistances[camDistIndex];

window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'KeyV' && isPlaying) {
    camDistIndex = (camDistIndex + 1) % camDistances.length;
  }
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
    e.preventDefault();
  }
});

window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});

function handleLookDelta(dx, dy) {
  // One comfortable swipe (~40% of screen width) rotates ~180 degrees (PI rad)
  const yawSens = Math.PI / Math.max(260, window.innerWidth * 0.4);
  const pitchSens = Math.PI / Math.max(260, window.innerHeight * 0.7);
  camYaw -= dx * yawSens;
  // Allow looking smoothly upward (-0.55 rad) at rooftops & sky, and downward (1.15 rad)
  camPitch = THREE.MathUtils.clamp(camPitch + dy * pitchSens, -0.55, 1.15);
}

canvas.addEventListener('mousedown', (e) => {
  if (!isPlaying) return;
  isDragging = true;
  lastMouseX = e.clientX;
  lastMouseY = e.clientY;
});

canvas.addEventListener('click', () => {
  if (isPlaying && !document.pointerLockElement && canvas.requestPointerLock) {
    try {
      const maybePromise = canvas.requestPointerLock();
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch(() => {
          // Drag-look continues working seamlessly if pointer lock is blocked
        });
      }
    } catch {
      // Drag-look continues working seamlessly if pointer lock is blocked
    }
  }
});

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('mouseup', () => {
  isDragging = false;
});

let hasLastMouse = false;

window.addEventListener('mousemove', (e) => {
  if (!isPlaying) return;
  if (document.pointerLockElement === canvas) {
    handleLookDelta(e.movementX, e.movementY);
    return;
  }
  if (!hasLastMouse) {
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
    hasLastMouse = true;
    return;
  }
  const dx = e.clientX - lastMouseX;
  const dy = e.clientY - lastMouseY;
  lastMouseX = e.clientX;
  lastMouseY = e.clientY;
  // Ignore huge jump when cursor re-enters window from outside
  if (Math.abs(dx) < 160 && Math.abs(dy) < 160) {
    handleLookDelta(dx, dy);
  }
});

window.addEventListener('mouseleave', () => {
  hasLastMouse = false;
});

// Touch-drag look support for trackpads/touchscreens
canvas.addEventListener(
  'touchstart',
  (e) => {
    if (!isPlaying || e.touches.length !== 1) return;
    isDragging = true;
    lastMouseX = e.touches[0].clientX;
    lastMouseY = e.touches[0].clientY;
  },
  { passive: true }
);
canvas.addEventListener(
  'touchmove',
  (e) => {
    if (!isPlaying || !isDragging || e.touches.length !== 1) return;
    handleLookDelta(e.touches[0].clientX - lastMouseX, e.touches[0].clientY - lastMouseY);
    lastMouseX = e.touches[0].clientX;
    lastMouseY = e.touches[0].clientY;
  },
  { passive: true }
);
canvas.addEventListener('touchend', () => {
  isDragging = false;
});

canvas.addEventListener(
  'wheel',
  (e) => {
    if (!isPlaying) return;
    camDist = THREE.MathUtils.clamp(camDist + e.deltaY * 0.004, 3.6, 11.5);
  },
  { passive: true }
);

// Starts immediately into gameplay without title overlay

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// --- Collision Resolution (Circle vs AABB) ---
function resolveCollisions(pos, radius = 0.45) {
  for (let i = 0; i < town.colliders.length; i++) {
    const c = town.colliders[i];
    if (pos.y > c.maxY) continue;
    const closestX = THREE.MathUtils.clamp(pos.x, c.minX, c.maxX);
    const closestZ = THREE.MathUtils.clamp(pos.z, c.minZ, c.maxZ);
    const dx = pos.x - closestX;
    const dz = pos.z - closestZ;
    const distSq = dx * dx + dz * dz;
    if (distSq < radius * radius) {
      const dist = Math.sqrt(distSq);
      if (dist > 0.0001) {
        const push = radius - dist;
        pos.x += (dx / dist) * push;
        pos.z += (dz / dist) * push;
      } else {
        // Fallback push outward along shallowest axis
        const penLeft = Math.abs(pos.x - c.minX);
        const penRight = Math.abs(c.maxX - pos.x);
        const penFront = Math.abs(pos.z - c.minZ);
        const penBack = Math.abs(c.maxZ - pos.z);
        const m = Math.min(penLeft, penRight, penFront, penBack);
        if (m === penLeft) pos.x = c.minX - radius;
        else if (m === penRight) pos.x = c.maxX + radius;
        else if (m === penFront) pos.z = c.minZ - radius;
        else pos.z = c.maxZ + radius;
      }
    }
  }
  // Keep player inside the open-world basin bounds
  const worldLimit = 210;
  pos.x = THREE.MathUtils.clamp(pos.x, -worldLimit, worldLimit);
  pos.z = THREE.MathUtils.clamp(pos.z, -worldLimit, worldLimit);
}

// --- HUD disabled for clean view ---
function updateHUD() {}

// --- Shortest Angle Helper ---
function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

// --- Main Loop ---
const clock = new THREE.Clock();
let elapsed = 0;
const smoothCamPos = new THREE.Vector3(0, 2.6, 15.2);
const smoothLookAt = new THREE.Vector3(0, 1.8, 12);

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;

  // Allow smooth keyboard camera turning (Q/E left/right, R/F up/down)
  if (isPlaying) {
    if (keys['KeyQ']) camYaw += 3.4 * dt;
    if (keys['KeyE']) camYaw -= 3.4 * dt;
    if (keys['KeyR']) camPitch = THREE.MathUtils.clamp(camPitch - 2.2 * dt, -0.55, 1.15);
    if (keys['KeyF']) camPitch = THREE.MathUtils.clamp(camPitch + 2.2 * dt, -0.55, 1.15);
  }

  // Smooth zoom distance target
  const targetDist = camDistances[camDistIndex];
  camDist = THREE.MathUtils.lerp(camDist, targetDist, dt * 4);

  // Movement input
  let moveX = 0;
  let moveZ = 0;
  if (isPlaying) {
    if (keys['KeyW'] || keys['ArrowUp']) moveZ -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) moveZ += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) moveX -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) moveX += 1;
  }

  const hasInput = moveX !== 0 || moveZ !== 0;
  const sprinting = !!(keys['ShiftLeft'] || keys['ShiftRight']);
  const maxSpeed = sprinting ? 9.4 : 4.8;
  let speedRatio = 0;
  let speedMode = 'Stojí';

  if (hasInput) {
    const len = Math.hypot(moveX, moveZ);
    moveX /= len;
    moveZ /= len;

    // Rotate input by camera yaw
    const sinY = Math.sin(camYaw);
    const cosY = Math.cos(camYaw);
    const worldDirX = moveX * cosY + moveZ * sinY;
    const worldDirZ = -moveX * sinY + moveZ * cosY;

    playerPos.x += worldDirX * maxSpeed * dt;
    playerPos.z += worldDirZ * maxSpeed * dt;

    // Smoothly turn Old Shatterhand toward movement direction
    const targetFacing = Math.atan2(worldDirX, worldDirZ);
    playerFacing = lerpAngle(playerFacing, targetFacing, Math.min(1, dt * 11));

    speedRatio = sprinting ? 1.0 : 0.55;
    speedMode = sprinting ? 'Beh' : 'Chôdza';

    // Spawn dust puffs when moving on ground
    if (isGrounded) {
      dustTimer += dt;
      const interval = sprinting ? 0.1 : 0.24;
      if (dustTimer >= interval) {
        dustTimer = 0;
        spawnDust(playerPos.x, playerPos.y, playerPos.z);
      }
    }
  }

  // Collisions with buildings & desert boulders
  resolveCollisions(playerPos, 0.48);

  // Ground height & jumping physics
  const groundY = town.getTerrainHeight(playerPos.x, playerPos.z);
  if (isPlaying && keys['Space'] && isGrounded) {
    playerVelY = 7.4;
    isGrounded = false;
    spawnDust(playerPos.x, playerPos.y, playerPos.z);
  }

  if (!isGrounded) {
    playerVelY -= 19.5 * dt;
    playerPos.y += playerVelY * dt;
    if (playerPos.y <= groundY) {
      playerPos.y = groundY;
      playerVelY = 0;
      isGrounded = true;
      spawnDust(playerPos.x, playerPos.y, playerPos.z);
    }
  } else {
    playerPos.y = THREE.MathUtils.lerp(playerPos.y, groundY, Math.min(1, dt * 14));
  }

  // Update character transform & procedural animation
  playerChar.root.position.copy(playerPos);
  playerChar.root.rotation.y = playerFacing;
  playerChar.setShadowHeightOffset(Math.max(0, playerPos.y - groundY));
  playerChar.updateAnimation(dt, speedRatio, isGrounded, playerVelY);

  // Update living world (lantern flicker, swinging saloon doors, rolling tumbleweeds)
  town.update(dt, elapsed, playerPos);

  // Update boot dust particles
  for (let i = dustParticles.length - 1; i >= 0; i--) {
    const p = dustParticles[i];
    p.life += dt;
    const t = p.life / p.maxLife;
    if (t >= 1) {
      scene.remove(p.mesh);
      p.mat.dispose();
      dustParticles.splice(i, 1);
      continue;
    }
    p.mesh.position.x += p.vx * dt;
    p.mesh.position.y += p.vy * dt;
    p.mesh.position.z += p.vz * dt;
    const sc = 1 + t * 2.2;
    p.mesh.scale.setScalar(sc);
    p.mat.opacity = 0.38 * (1 - t);
  }

  // Third-person camera positioning
  let desiredCamPos;
  let desiredLookAt;
  if (!isPlaying) {
    // Cinematic slow pan showing Old Shatterhand standing in front of the Western town
    const angle = Math.sin(elapsed * 0.22) * 0.32;
    desiredCamPos = new THREE.Vector3(
      playerPos.x + Math.sin(angle) * 6.4,
      playerPos.y + 3.0,
      playerPos.z + Math.cos(angle) * 6.4
    );
    desiredLookAt = new THREE.Vector3(playerPos.x, playerPos.y + 1.85, playerPos.z - 6.0);
  } else {
    const horizontalDist = Math.cos(camPitch) * camDist;
    const verticalOffset = Math.sin(camPitch) * camDist;
    desiredCamPos = new THREE.Vector3(
      playerPos.x + Math.sin(camYaw) * horizontalDist,
      playerPos.y + 1.7 + verticalOffset,
      playerPos.z + Math.cos(camYaw) * horizontalDist
    );
    // Keep camera above desert sand while letting player look up at rooftops/sky
    const camGround = town.getTerrainHeight(desiredCamPos.x, desiredCamPos.z);
    if (desiredCamPos.y < camGround + 0.45) {
      desiredCamPos.y = camGround + 0.45;
    }
    const lookUpBoost = Math.max(0, -camPitch) * 6.5;
    const lookForward = Math.max(0, -camPitch) * 3.5;
    desiredLookAt = new THREE.Vector3(
      playerPos.x - Math.sin(camYaw) * lookForward,
      playerPos.y + 1.55 + lookUpBoost,
      playerPos.z - Math.cos(camYaw) * lookForward
    );
  }

  smoothCamPos.lerp(desiredCamPos, Math.min(1, dt * 18));
  smoothLookAt.lerp(desiredLookAt, Math.min(1, dt * 20));
  camera.position.copy(smoothCamPos);
  camera.lookAt(smoothLookAt);

  if (isPlaying) {
    updateHUD(isGrounded ? speedMode : 'Skok');
  }

  renderer.render(scene, camera);
}

animate();
