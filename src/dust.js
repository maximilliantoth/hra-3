import * as THREE from 'three';

const MAX_PUFFS = 280;
const MAX_GRIT = 220;

// Deterministic fast hash for procedural noise texture generation
function hash2(x, y, seed) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function smoothNoise(x, y, period, seed) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);

  const x0 = ((xi % period) + period) % period;
  const y0 = ((yi % period) + period) % period;
  const x1 = (x0 + 1) % period;
  const y1 = (y0 + 1) % period;

  const a = hash2(x0, y0, seed);
  const b = hash2(x1, y0, seed);
  const c = hash2(x0, y1, seed);
  const d = hash2(x1, y1, seed);

  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(u, v, seed) {
  let value = 0;
  let amp = 0.52;
  let freq = 4;
  for (let i = 0; i < 4; i++) {
    value += amp * smoothNoise(u * freq, v * freq, freq, seed + i * 31);
    freq *= 2;
    amp *= 0.48;
  }
  return value;
}

// Builds a 2x2 atlas (512x512) of 4 distinct soft volumetric dust puffs.
// Channels:
//   R = pseudo-normal X (0..1 -> -1..1)
//   G = pseudo-normal Y (0..1 -> -1..1)
//   B = core thickness / self-occlusion (0..1)
//   A = wispy soft alpha (0..1)
function createDustAtlasTexture() {
  const tile = 128;
  const size = tile * 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const data = img.data;

  // Deterministic lobe centers per variant so puffs have organic billowing silhouettes
  const variants = [
    [
      [0.0, 0.02, 0.34, 0.95],
      [-0.2, -0.06, 0.27, 0.85],
      [0.2, -0.04, 0.26, 0.82],
      [-0.1, 0.19, 0.25, 0.78],
      [0.14, 0.17, 0.24, 0.76],
      [-0.04, -0.22, 0.22, 0.7],
    ],
    [
      [-0.03, 0.0, 0.33, 0.95],
      [0.22, 0.08, 0.26, 0.8],
      [-0.22, 0.1, 0.25, 0.78],
      [0.08, -0.2, 0.26, 0.8],
      [-0.16, -0.17, 0.23, 0.74],
      [0.02, 0.23, 0.22, 0.68],
    ],
    [
      [0.02, -0.02, 0.35, 0.92],
      [-0.24, -0.02, 0.23, 0.78],
      [0.23, -0.1, 0.24, 0.78],
      [-0.08, 0.21, 0.26, 0.8],
      [0.18, 0.16, 0.22, 0.7],
      [-0.14, -0.2, 0.22, 0.66],
    ],
    [
      [0.0, 0.0, 0.32, 0.9],
      [-0.19, 0.12, 0.27, 0.84],
      [0.2, 0.11, 0.27, 0.82],
      [0.12, -0.16, 0.25, 0.78],
      [-0.15, -0.15, 0.24, 0.75],
      [0.0, -0.24, 0.2, 0.62],
    ],
  ];

  const field = new Float32Array(tile * tile);

  for (let ty = 0; ty < 2; ty++) {
    for (let tx = 0; tx < 2; tx++) {
      const vi = ty * 2 + tx;
      const seed = 101 + vi * 73;
      const lobes = variants[vi];

      // 1. Evaluate soft lobed density field eroded by fBM noise
      for (let y = 0; y < tile; y++) {
        for (let x = 0; x < tile; x++) {
          const u = (x + 0.5) / tile;
          const v = (y + 0.5) / tile;
          const px = (u - 0.5) * 1.12;
          const py = (v - 0.5) * 1.12;
          const r = Math.hypot(px, py);

          let lobeSum = 0;
          for (let l = 0; l < lobes.length; l++) {
            const [lx, ly, lr, lw] = lobes[l];
            const d = Math.hypot(px - lx, py - ly) / lr;
            if (d < 1.0) {
              const s = 1.0 - d * d;
              lobeSum = Math.max(lobeSum, s * s * lw);
              lobeSum += s * s * lw * 0.18;
            }
          }

          const n = fbm(u * 1.3 + vi * 0.37, v * 1.3 + vi * 0.19, seed);
          const nDetail = fbm(u * 2.8 + 0.5, v * 2.8 + 0.2, seed + 511);
          const edgeMask = THREE.MathUtils.clamp(1.0 - THREE.MathUtils.smoothstep(r, 0.32, 0.54), 0, 1);

          let d = lobeSum * (0.58 + n * 0.72 + (nDetail - 0.5) * 0.3);
          d *= edgeMask;
          d = THREE.MathUtils.clamp((d - 0.04) * 1.15, 0, 1);
          field[y * tile + x] = d;
        }
      }

      // 2. Write pseudo-normal + thickness + smooth alpha to atlas
      for (let y = 0; y < tile; y++) {
        for (let x = 0; x < tile; x++) {
          const xL = Math.max(0, x - 2);
          const xR = Math.min(tile - 1, x + 2);
          const yU = Math.max(0, y - 2);
          const yD = Math.min(tile - 1, y + 2);

          const dx = field[y * tile + xL] - field[y * tile + xR];
          const dy = field[yD * tile + x] - field[yU * tile + x];
          const dz = 0.55;
          const invLen = 1.0 / Math.hypot(dx, dy, dz);

          const density = field[y * tile + x];
          const thickness = Math.pow(density, 0.75);
          const alpha = Math.pow(density, 1.08);

          const ax = tx * tile + x;
          const ay = ty * tile + y;
          const idx = (ay * size + ax) * 4;
          data[idx] = Math.round(((dx * invLen) * 0.5 + 0.5) * 255);
          data[idx + 1] = Math.round(((dy * invLen) * 0.5 + 0.5) * 255);
          data[idx + 2] = Math.round(thickness * 255);
          data[idx + 3] = Math.round(alpha * 255);
        }
      }
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

const PUFF_VERT = /* glsl */ `
  attribute vec3 aPos;
  attribute float aSize;
  attribute float aAlpha;
  attribute float aAngle;
  attribute float aVariant;
  attribute float aHeat;

  varying vec2 vUv;
  varying float vAlpha;
  varying float vHeat;
  varying float vFogDepth;
  varying vec3 vWorldPos;
  varying vec3 vCamRight;
  varying vec3 vCamUp;

  void main() {
    float c = cos(aAngle);
    float s = sin(aAngle);
    vec2 rot = vec2(position.x * c - position.y * s, position.x * s + position.y * c) * aSize;

    // Tile index inside 2x2 atlas
    float vx = mod(aVariant, 2.0);
    float vy = floor(aVariant * 0.5);
    vUv = uv * 0.48 + vec2(vx * 0.5 + 0.01, vy * 0.5 + 0.01);

    // Camera-aligned billboard basis in world space
    vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    vec3 worldPos = aPos + camRight * rot.x + camUp * rot.y;

    vec4 mvPos = viewMatrix * vec4(worldPos, 1.0);
    gl_Position = projectionMatrix * mvPos;

    vAlpha = aAlpha;
    vHeat = aHeat;
    vFogDepth = -mvPos.z;
    vWorldPos = worldPos;
    vCamRight = camRight;
    vCamUp = camUp;
  }
`;

const PUFF_FRAG = /* glsl */ `
  uniform sampler2D uAtlas;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform vec3 uShadeColor;
  uniform vec3 uFogColor;
  uniform float uFogDensity;
  uniform float uAmbientBoost;

  varying vec2 vUv;
  varying float vAlpha;
  varying float vHeat;
  varying float vFogDepth;
  varying vec3 vWorldPos;
  varying vec3 vCamRight;
  varying vec3 vCamUp;

  void main() {
    if (vAlpha <= 0.002) discard;

    vec4 tex = texture2D(uAtlas, vUv);
    float a = tex.a * vAlpha;
    if (a <= 0.006) discard;

    // Reconstruct pseudo-normal in world space for soft volumetric sun lighting
    vec2 nXY = tex.rg * 2.0 - 1.0;
    float nZ = sqrt(max(0.05, 1.0 - dot(nXY, nXY)));
    vec3 camForward = normalize(cameraPosition - vWorldPos);
    vec3 nWorld = normalize(vCamRight * nXY.x + vCamUp * nXY.y + camForward * nZ);

    // Soft wrapped diffuse (dust scatters light softly around edges)
    float wrapSun = clamp(dot(nWorld, uSunDir) * 0.52 + 0.58, 0.0, 1.0);
    // Slightly brighten wispy outer rims and darken dense inner core
    float rimScatter = mix(1.08, 0.86, tex.b * 0.65);

    // Mie forward-scattering golden glow when looking toward the sun through the dust
    vec3 viewDir = normalize(vWorldPos - cameraPosition);
    float forwardScatter = pow(max(dot(viewDir, uSunDir), 0.0), 4.0);
    float backlitEdge = forwardScatter * (1.0 - tex.b * 0.55) * 0.65;

    // Warm slightly darker terracotta sand tone near start of puff, paler dry dust as it ages
    vec3 litBase = mix(uSunColor * 0.94, uSunColor * 1.12, 1.0 - vHeat);
    vec3 shadeBase = uShadeColor * mix(0.92, 1.04, 1.0 - vHeat);

    vec3 col = mix(shadeBase, litBase, wrapSun) * rimScatter;
    col += uSunColor * backlitEdge * uAmbientBoost;

    // Match scene FogExp2
    float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
    col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

    gl_FragColor = vec4(col, clamp(a, 0.0, 0.86));
  }
`;

const GRIT_VERT = /* glsl */ `
  attribute vec3 aPos;
  attribute float aSize;
  attribute float aAlpha;

  varying vec2 vUv;
  varying float vAlpha;
  varying float vFogDepth;

  void main() {
    vUv = uv;
    vAlpha = aAlpha;
    vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    vec3 worldPos = aPos + (camRight * position.x + camUp * position.y) * aSize;
    vec4 mvPos = viewMatrix * vec4(worldPos, 1.0);
    vFogDepth = -mvPos.z;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const GRIT_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uFogColor;
  uniform float uFogDensity;

  varying vec2 vUv;
  varying float vAlpha;
  varying float vFogDepth;

  void main() {
    if (vAlpha <= 0.01) discard;
    float d = length(vUv - 0.5) * 2.0;
    if (d > 1.0) discard;
    float a = (1.0 - d * d) * vAlpha;
    float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
    vec3 col = mix(uColor, uFogColor, clamp(fogFactor, 0.0, 1.0));
    gl_FragColor = vec4(col, a);
  }
`;

export function createDustSystem(scene, getTerrainHeight) {
  const group = new THREE.Group();
  group.name = 'RealisticDustSystem';
  scene.add(group);

  // --- Soft Volumetric Dust Puffs (Instanced Billboard Quads) ---
  const baseQuad = new THREE.PlaneGeometry(1, 1);
  const puffGeo = new THREE.InstancedBufferGeometry();
  puffGeo.index = baseQuad.index;
  puffGeo.attributes.position = baseQuad.attributes.position;
  puffGeo.attributes.uv = baseQuad.attributes.uv;
  puffGeo.instanceCount = MAX_PUFFS;

  const puffPosAttr = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PUFFS * 3), 3);
  const puffSizeAttr = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PUFFS), 1);
  const puffAlphaAttr = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PUFFS), 1);
  const puffAngleAttr = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PUFFS), 1);
  const puffVariantAttr = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PUFFS), 1);
  const puffHeatAttr = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PUFFS), 1);

  puffPosAttr.setUsage(THREE.DynamicDrawUsage);
  puffSizeAttr.setUsage(THREE.DynamicDrawUsage);
  puffAlphaAttr.setUsage(THREE.DynamicDrawUsage);
  puffAngleAttr.setUsage(THREE.DynamicDrawUsage);
  puffHeatAttr.setUsage(THREE.DynamicDrawUsage);

  puffGeo.setAttribute('aPos', puffPosAttr);
  puffGeo.setAttribute('aSize', puffSizeAttr);
  puffGeo.setAttribute('aAlpha', puffAlphaAttr);
  puffGeo.setAttribute('aAngle', puffAngleAttr);
  puffGeo.setAttribute('aVariant', puffVariantAttr);
  puffGeo.setAttribute('aHeat', puffHeatAttr);

  const atlas = createDustAtlasTexture();
  const puffMat = new THREE.ShaderMaterial({
    vertexShader: PUFF_VERT,
    fragmentShader: PUFF_FRAG,
    transparent: true,
    depthWrite: false,
    uniforms: {
      uAtlas: { value: atlas },
      uSunDir: { value: new THREE.Vector3(0.55, 0.42, -0.7).normalize() },
      uSunColor: { value: new THREE.Color(0xf1cf9d) },
      uShadeColor: { value: new THREE.Color(0x9a7753) },
      uFogColor: { value: new THREE.Color(0xe2b884) },
      uFogDensity: { value: 0.0052 },
      uAmbientBoost: { value: 1.0 },
    },
  });

  const puffMesh = new THREE.Mesh(puffGeo, puffMat);
  puffMesh.frustumCulled = false;
  puffMesh.renderOrder = 3;
  group.add(puffMesh);

  // Pool state for puffs
  const puffs = Array.from({ length: MAX_PUFFS }, (_, i) => {
    puffVariantAttr.setX(i, i % 4);
    puffAlphaAttr.setX(i, 0);
    puffPosAttr.setXYZ(i, 0, -999, 0);
    return {
      active: false,
      x: 0,
      y: -999,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 1,
      startSize: 0.4,
      endSize: 1.8,
      peakOpacity: 0.35,
      angle: 0,
      spin: 0,
      drag: 1.8,
      lift: 0.25,
    };
  });
  let puffCursor = 0;

  // --- Ballistic Sand & Grit Specks ---
  const gritGeo = new THREE.InstancedBufferGeometry();
  gritGeo.index = baseQuad.index;
  gritGeo.attributes.position = baseQuad.attributes.position;
  gritGeo.attributes.uv = baseQuad.attributes.uv;
  gritGeo.instanceCount = MAX_GRIT;

  const gritPosAttr = new THREE.InstancedBufferAttribute(new Float32Array(MAX_GRIT * 3), 3);
  const gritSizeAttr = new THREE.InstancedBufferAttribute(new Float32Array(MAX_GRIT), 1);
  const gritAlphaAttr = new THREE.InstancedBufferAttribute(new Float32Array(MAX_GRIT), 1);
  gritPosAttr.setUsage(THREE.DynamicDrawUsage);
  gritSizeAttr.setUsage(THREE.DynamicDrawUsage);
  gritAlphaAttr.setUsage(THREE.DynamicDrawUsage);

  gritGeo.setAttribute('aPos', gritPosAttr);
  gritGeo.setAttribute('aSize', gritSizeAttr);
  gritGeo.setAttribute('aAlpha', gritAlphaAttr);

  const gritMat = new THREE.ShaderMaterial({
    vertexShader: GRIT_VERT,
    fragmentShader: GRIT_FRAG,
    transparent: true,
    depthWrite: false,
    uniforms: {
      uColor: { value: new THREE.Color(0x9b7044) },
      uFogColor: { value: new THREE.Color(0xe2b884) },
      uFogDensity: { value: 0.0052 },
    },
  });

  const gritMesh = new THREE.Mesh(gritGeo, gritMat);
  gritMesh.frustumCulled = false;
  gritMesh.renderOrder = 4;
  group.add(gritMesh);

  const grits = Array.from({ length: MAX_GRIT }, (_, i) => {
    gritAlphaAttr.setX(i, 0);
    gritPosAttr.setXYZ(i, 0, -999, 0);
    return {
      active: false,
      x: 0,
      y: -999,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 0.5,
      size: 0.04,
      opacity: 0.8,
    };
  });
  let gritCursor = 0;

  function emitPuff(opts) {
    const p = puffs[puffCursor];
    const idx = puffCursor;
    puffCursor = (puffCursor + 1) % MAX_PUFFS;

    p.active = true;
    p.x = opts.x;
    p.y = opts.y;
    p.z = opts.z;
    p.vx = opts.vx;
    p.vy = opts.vy;
    p.vz = opts.vz;
    p.life = 0;
    p.maxLife = opts.maxLife;
    p.startSize = opts.startSize;
    p.endSize = opts.endSize;
    p.peakOpacity = opts.peakOpacity;
    p.angle = Math.random() * Math.PI * 2;
    p.spin = (Math.random() - 0.5) * (opts.spinRange ?? 1.2);
    p.drag = opts.drag ?? 1.9;
    p.lift = opts.lift ?? 0.24;

    puffVariantAttr.setX(idx, Math.floor(Math.random() * 4));
    puffVariantAttr.needsUpdate = true;
  }

  function emitGrit(x, y, z, vx, vy, vz, size, maxLife, opacity = 0.82) {
    const g = grits[gritCursor];
    gritCursor = (gritCursor + 1) % MAX_GRIT;
    g.active = true;
    g.x = x;
    g.y = y;
    g.z = z;
    g.vx = vx;
    g.vy = vy;
    g.vz = vz;
    g.life = 0;
    g.maxLife = maxLife;
    g.size = size;
    g.opacity = opacity;
  }

  // Spawn alternating boot dust puffs behind a walking/sprinting character
  function spawnFootstep(x, y, z, forwardX, forwardZ, intensity = 0.6, side = 1) {
    const rightX = -forwardZ;
    const rightZ = forwardX;

    // Behind heel and slightly offset left/right for realistic boot step trail
    const backDist = 0.16 + intensity * 0.16;
    const sideDist = side * (0.14 + (Math.random() - 0.5) * 0.06);
    const sx = x - forwardX * backDist + rightX * sideDist;
    const sz = z - forwardZ * backDist + rightZ * sideDist;
    const groundY = getTerrainHeight ? getTerrainHeight(sx, sz) : y;

    const puffCount = intensity > 0.78 ? 2 : 1;
    for (let i = 0; i < puffCount; i++) {
      const kick = (0.75 + Math.random() * 0.85) * (0.55 + intensity * 0.9);
      const spread = (Math.random() - 0.5) * (0.45 + intensity * 0.55);
      const startSize = (0.34 + Math.random() * 0.14) * (0.78 + intensity * 0.42);
      emitPuff({
        x: sx + (Math.random() - 0.5) * 0.18,
        y: groundY + startSize * 0.24 + i * 0.06,
        z: sz + (Math.random() - 0.5) * 0.18,
        vx: -forwardX * kick + rightX * spread,
        vy: 0.36 + Math.random() * 0.42 + intensity * 0.38,
        vz: -forwardZ * kick + rightZ * spread,
        maxLife: 1.25 + Math.random() * 0.75 + intensity * 0.45,
        startSize,
        endSize: startSize * (3.1 + Math.random() * 1.1),
        peakOpacity: (0.24 + Math.random() * 0.1) * (0.62 + intensity * 0.52),
        drag: 1.85 + Math.random() * 0.6,
        lift: 0.18 + intensity * 0.14,
        spinRange: 1.4,
      });
    }

    // Small kicked-up sand/grit specks when moving briskly
    const gritCount = intensity > 0.78 ? 4 : intensity > 0.45 ? 2 : 0;
    for (let i = 0; i < gritCount; i++) {
      const kick = 1.4 + Math.random() * 1.8 * intensity;
      const sideKick = (Math.random() - 0.5) * 1.1;
      emitGrit(
        sx + (Math.random() - 0.5) * 0.12,
        groundY + 0.05,
        sz + (Math.random() - 0.5) * 0.12,
        -forwardX * kick + rightX * sideKick,
        0.95 + Math.random() * 1.25 * intensity,
        -forwardZ * kick + rightZ * sideKick,
        0.026 + Math.random() * 0.032,
        0.3 + Math.random() * 0.26,
        0.72
      );
    }
  }

  // Spawn heavier billowing dust wake behind a moving horse
  function spawnHorseStep(x, y, z, forwardX, forwardZ, intensity = 0.7) {
    const rightX = -forwardZ;
    const rightZ = forwardX;
    const puffCount = intensity > 0.72 ? 3 : 2;

    for (let i = 0; i < puffCount; i++) {
      const side = (i % 2 === 0 ? -1 : 1) * (0.22 + Math.random() * 0.28);
      const back = 0.55 + Math.random() * 0.55;
      const sx = x - forwardX * back + rightX * side;
      const sz = z - forwardZ * back + rightZ * side;
      const groundY = getTerrainHeight ? getTerrainHeight(sx, sz) : y;
      const kick = 1.2 + Math.random() * 1.4 * intensity;
      const startSize = (0.52 + Math.random() * 0.22) * (0.75 + intensity * 0.5);

      emitPuff({
        x: sx,
        y: groundY + startSize * 0.26,
        z: sz,
        vx: -forwardX * kick + rightX * (Math.random() - 0.5) * 0.9,
        vy: 0.5 + Math.random() * 0.65 + intensity * 0.55,
        vz: -forwardZ * kick + rightZ * (Math.random() - 0.5) * 0.9,
        maxLife: 1.55 + Math.random() * 0.95 + intensity * 0.55,
        startSize,
        endSize: startSize * (3.2 + Math.random() * 1.2),
        peakOpacity: (0.28 + Math.random() * 0.1) * (0.58 + intensity * 0.52),
        drag: 1.6 + Math.random() * 0.55,
        lift: 0.28 + intensity * 0.22,
        spinRange: 1.5,
      });
    }

    const gritCount = intensity > 0.7 ? 5 : 2;
    for (let i = 0; i < gritCount; i++) {
      const side = (Math.random() - 0.5) * 0.7;
      const sx = x - forwardX * 0.55 + rightX * side;
      const sz = z - forwardZ * 0.55 + rightZ * side;
      const groundY = getTerrainHeight ? getTerrainHeight(sx, sz) : y;
      emitGrit(
        sx,
        groundY + 0.06,
        sz,
        -forwardX * (1.8 + Math.random() * 2.2) + rightX * (Math.random() - 0.5) * 1.6,
        1.1 + Math.random() * 1.7,
        -forwardZ * (1.8 + Math.random() * 2.2) + rightZ * (Math.random() - 0.5) * 1.6,
        0.032 + Math.random() * 0.04,
        0.34 + Math.random() * 0.3,
        0.8
      );
    }
  }

  // Radial ring dust burst for jump takeoff, landing, horse wake-up, mount/dismount
  function spawnBurst(x, y, z, count = 8, spread = 1.8, lift = 0.7, sizeScale = 1.0) {
    const groundY = getTerrainHeight ? getTerrainHeight(x, z) : y;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
      const sp = spread * (0.65 + Math.random() * 0.7);
      const startSize = (0.38 + Math.random() * 0.18) * sizeScale;
      emitPuff({
        x: x + Math.cos(a) * 0.22 * sizeScale,
        y: groundY + startSize * 0.22,
        z: z + Math.sin(a) * 0.22 * sizeScale,
        vx: Math.cos(a) * sp,
        vy: lift * (0.45 + Math.random() * 0.7),
        vz: Math.sin(a) * sp,
        maxLife: 1.05 + Math.random() * 0.65,
        startSize,
        endSize: startSize * (3.0 + Math.random() * 0.9),
        peakOpacity: 0.28 + Math.random() * 0.1,
        drag: 2.3 + Math.random() * 0.6,
        lift: 0.14,
        spinRange: 1.8,
      });
    }
    const gritCount = Math.min(10, count);
    for (let i = 0; i < gritCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = spread * (0.9 + Math.random() * 0.9);
      emitGrit(
        x + Math.cos(a) * 0.18,
        groundY + 0.05,
        z + Math.sin(a) * 0.18,
        Math.cos(a) * sp,
        1.1 + Math.random() * 1.4 * sizeScale,
        Math.sin(a) * sp,
        0.028 + Math.random() * 0.032,
        0.32 + Math.random() * 0.25,
        0.78
      );
    }
  }

  // Reusable colors to avoid allocations per frame
  const _litSand = new THREE.Color(0xe5c391);
  const _shadeSand = new THREE.Color(0x9a754c);
  const _tmpLit = new THREE.Color();
  const _tmpShade = new THREE.Color();
  const _tmpGrit = new THREE.Color();

  function update(dt, elapsed, lighting) {
    // Sync atmospheric lighting with the scene's day/night cycle
    if (lighting) {
      const night = lighting.nightFactor ?? 0;
      const sunDir = lighting.sunDir;
      const sunCol = lighting.sunColor;
      const hemiGnd = lighting.hemiGround;
      const hemiSky = lighting.hemiSky;

      if (sunDir) {
        puffMat.uniforms.uSunDir.value.copy(sunDir);
      }

      // Warm sunlit sand dust by day, soft cool moonlit dust haze by night
      _tmpLit.copy(_litSand).lerp(sunCol || _litSand, 0.45);
      _tmpLit.multiplyScalar(THREE.MathUtils.lerp(1.02, 0.34, night));
      puffMat.uniforms.uSunColor.value.copy(_tmpLit);

      _tmpShade.copy(_shadeSand);
      if (hemiGnd) _tmpShade.lerp(hemiGnd, 0.32);
      if (hemiSky) _tmpShade.lerp(hemiSky, 0.16);
      _tmpShade.multiplyScalar(THREE.MathUtils.lerp(0.9, 0.28, night));
      puffMat.uniforms.uShadeColor.value.copy(_tmpShade);

      _tmpGrit.setHex(0x8e643b).multiplyScalar(THREE.MathUtils.lerp(1.0, 0.32, night));
      gritMat.uniforms.uColor.value.copy(_tmpGrit);

      if (lighting.fogColor) {
        puffMat.uniforms.uFogColor.value.copy(lighting.fogColor);
        gritMat.uniforms.uFogColor.value.copy(lighting.fogColor);
      }
      if (typeof lighting.fogDensity === 'number') {
        puffMat.uniforms.uFogDensity.value = lighting.fogDensity;
        gritMat.uniforms.uFogDensity.value = lighting.fogDensity;
      }
      puffMat.uniforms.uAmbientBoost.value = THREE.MathUtils.lerp(1.0, 0.25, night);
    }

    // Subtle rolling desert breeze
    const windX = 0.38 + Math.sin(elapsed * 0.23) * 0.22;
    const windZ = 0.16 + Math.cos(elapsed * 0.19) * 0.18;

    let anyPuffDirty = false;
    for (let i = 0; i < MAX_PUFFS; i++) {
      const p = puffs[i];
      if (!p.active) continue;
      anyPuffDirty = true;

      p.life += dt;
      const t = p.life / p.maxLife;
      if (t >= 1) {
        p.active = false;
        puffAlphaAttr.setX(i, 0);
        puffPosAttr.setXYZ(i, 0, -999, 0);
        continue;
      }

      // Exponential aerodynamic drag
      const damp = Math.exp(-p.drag * dt);
      p.vx = p.vx * damp + (windX - p.vx) * dt * 0.32;
      p.vz = p.vz * damp + (windZ - p.vz) * dt * 0.32;
      p.vy = p.vy * damp + p.lift * dt * (1.0 - t);

      // Gentle swirling turbulence so plumes curl organically
      p.x += (p.vx + Math.sin(elapsed * 1.4 + i * 1.7) * 0.08 * t) * dt;
      p.y += p.vy * dt;
      p.z += (p.vz + Math.cos(elapsed * 1.2 + i * 2.1) * 0.08 * t) * dt;

      // Rapid initial expansion that slows as the puff dissipates
      const growT = 1.0 - Math.pow(1.0 - t, 2.2);
      const size = THREE.MathUtils.lerp(p.startSize, p.endSize, growT);

      // Keep puff rolling smoothly above ground surface
      if (getTerrainHeight) {
        const gY = getTerrainHeight(p.x, p.z);
        const minY = gY + size * 0.2;
        if (p.y < minY) {
          p.y = minY;
          if (p.vy < 0) p.vy = 0;
        }
      }

      // Smooth fade-in (avoid popping) + long wispy exponential fade-out
      const fadeIn = THREE.MathUtils.smoothstep(t, 0.0, 0.12);
      const fadeOut = Math.pow(1.0 - THREE.MathUtils.clamp((t - 0.1) / 0.9, 0, 1), 1.65);
      const alpha = p.peakOpacity * fadeIn * fadeOut;

      p.angle += p.spin * dt * (1.0 - t * 0.55);

      puffPosAttr.setXYZ(i, p.x, p.y, p.z);
      puffSizeAttr.setX(i, size);
      puffAlphaAttr.setX(i, alpha);
      puffAngleAttr.setX(i, p.angle);
      puffHeatAttr.setX(i, Math.pow(1.0 - t, 1.5));
    }

    if (anyPuffDirty) {
      puffPosAttr.needsUpdate = true;
      puffSizeAttr.needsUpdate = true;
      puffAlphaAttr.needsUpdate = true;
      puffAngleAttr.needsUpdate = true;
      puffHeatAttr.needsUpdate = true;
    }

    // Update ballistic sand/grit specks
    let anyGritDirty = false;
    for (let i = 0; i < MAX_GRIT; i++) {
      const g = grits[i];
      if (!g.active) continue;
      anyGritDirty = true;

      g.life += dt;
      const t = g.life / g.maxLife;
      if (t >= 1) {
        g.active = false;
        gritAlphaAttr.setX(i, 0);
        gritPosAttr.setXYZ(i, 0, -999, 0);
        continue;
      }

      g.vy -= 9.2 * dt;
      g.vx *= Math.exp(-1.2 * dt);
      g.vz *= Math.exp(-1.2 * dt);
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      g.z += g.vz * dt;

      if (getTerrainHeight) {
        const gY = getTerrainHeight(g.x, g.z) + 0.02;
        if (g.y < gY) {
          g.y = gY;
          g.vy = -g.vy * 0.25;
          g.vx *= 0.6;
          g.vz *= 0.6;
        }
      }

      gritPosAttr.setXYZ(i, g.x, g.y, g.z);
      gritSizeAttr.setX(i, g.size * (1.0 - t * 0.35));
      gritAlphaAttr.setX(i, g.opacity * (1.0 - t * t));
    }

    if (anyGritDirty) {
      gritPosAttr.needsUpdate = true;
      gritSizeAttr.needsUpdate = true;
      gritAlphaAttr.needsUpdate = true;
    }
  }

  return {
    group,
    spawnFootstep,
    spawnHorseStep,
    spawnBurst,
    update,
  };
}
