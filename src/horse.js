import * as THREE from 'three';
import { createLeatherPBR, createMetalPBR, createCanvasFabricPBR } from './textures.js?v=34';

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

function smoothstep(edge0, edge1, x) {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

// High-detail 512x512 PBR horse coat texture set (albedo + bump + roughness)
function createHorseCoatPBR(baseHex, accentHex, highlightHex, seed = 1) {
  const size = 512;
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
  const hi = new THREE.Color(highlightHex);

  const grad = cCtx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0.0, '#' + hi.clone().lerp(base, 0.35).getHexString());
  grad.addColorStop(0.32, '#' + base.getHexString());
  grad.addColorStop(0.7, '#' + base.clone().lerp(accent, 0.45).getHexString());
  grad.addColorStop(1.0, '#' + accent.getHexString());
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, size, size);

  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#9c9c9c';
  rCtx.fillRect(0, 0, size, size);

  // Subtle organic coat dapples
  for (let i = 0; i < 160; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 8 + rand() * 24;
    const bright = rand() > 0.45;
    const cg = cCtx.createRadialGradient(x, y, 0, x, y, r);
    cg.addColorStop(0, bright ? 'rgba(255,240,215,0.2)' : 'rgba(18,9,4,0.22)');
    cg.addColorStop(1, 'rgba(0,0,0,0)');
    cCtx.fillStyle = cg;
    cCtx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Fine directional hair strands
  for (let i = 0; i < 18000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 6 + rand() * 16;
    const dx = (rand() - 0.5) * 4;
    const bright = rand() > 0.46;
    cCtx.strokeStyle = bright ? 'rgba(255,242,220,0.2)' : 'rgba(18,9,4,0.24)';
    cCtx.lineWidth = 0.85 + rand() * 1.05;
    cCtx.beginPath();
    cCtx.moveTo(x, y);
    cCtx.lineTo(x + dx, y + len);
    cCtx.stroke();

    hCtx.strokeStyle = bright ? 'rgba(240,240,240,0.62)' : 'rgba(32,32,32,0.62)';
    hCtx.lineWidth = 0.9 + rand() * 0.8;
    hCtx.beginPath();
    hCtx.moveTo(x, y);
    hCtx.lineTo(x + dx, y + len);
    hCtx.stroke();

    rCtx.strokeStyle = bright ? 'rgba(90,90,90,0.48)' : 'rgba(205,205,205,0.48)';
    rCtx.lineWidth = 1.0;
    rCtx.beginPath();
    rCtx.moveTo(x, y);
    rCtx.lineTo(x + dx, y + len);
    rCtx.stroke();
  }

  const finalize = (canvas, isColor) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    tex.anisotropy = 8;
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  return {
    map: finalize(colorCanvas, true),
    bumpMap: finalize(heightCanvas, false),
    roughnessMap: finalize(roughCanvas, false),
  };
}

export const HORSE_PRESETS = [
  {
    id: 'white',
    name: 'Biely',
    coatHex: '#e8e2d8',
    accentHex: '#b9b1a5',
    highlightHex: '#fcf9f4',
    maneHex: '#cfc6b8',
    saddleHex: '#59321b',
    blanketHex: '#8d2f23',
    roughness: 0.6,
    metalness: 0.02,
    envMapIntensity: 1.3,
    topSpeed: 15.2,
    jumpPower: 8.9,
    scale: 1.0,
    seed: 101,
  },
  {
    id: 'black',
    name: 'Čierny',
    coatHex: '#35302d',
    accentHex: '#1f1b19',
    highlightHex: '#7d736b',
    maneHex: '#191614',
    saddleHex: '#592919',
    blanketHex: '#c7953e',
    roughness: 0.46,
    metalness: 0.08,
    envMapIntensity: 1.55,
    topSpeed: 16.2,
    jumpPower: 9.2,
    scale: 1.03,
    seed: 202,
  },
  {
    id: 'brown',
    name: 'Hnedý',
    coatHex: '#8f4c28',
    accentHex: '#572b14',
    highlightHex: '#da9464',
    maneHex: '#2b1b12',
    saddleHex: '#4b2a16',
    blanketHex: '#2f6b6c',
    roughness: 0.56,
    metalness: 0.03,
    envMapIntensity: 1.35,
    topSpeed: 15.6,
    jumpPower: 9.0,
    scale: 1.01,
    seed: 303,
  },
];

// High-poly seamless lofted horse torso + arched neck + unmistakable equine head
// Sculpted with distinct croup, dipped saddle-back, high withers, deep chest,
// muscular arched crest neck, sharp throatlatch, wide rounded jowl/cheek, long nasal bridge & squared muzzle.
// Skinned to bones: [0: bodyBone, 1: neckBone, 2: headBone]
function buildHighPolyHorseBody(radialSegs = 40, lengthSegs = 92) {
  // Anatomical stations from rump/tail-dock (t=0) to muzzle tip (t=1)
  const stations = [
    { z: -0.98, y: 0.12, rx: 0.03, ryT: 0.03, ryB: 0.03, dark: 0.0 },    // tail dock cap
    { z: -0.89, y: 0.14, rx: 0.21, ryT: 0.19, ryB: 0.22, dark: 0.0 },    // rear buttocks
    { z: -0.68, y: 0.10, rx: 0.35, ryT: 0.33, ryB: 0.35, dark: 0.0 },    // broad muscular croup/rump
    { z: -0.44, y: 0.06, rx: 0.32, ryT: 0.26, ryB: 0.28, dark: 0.0 },    // flank / tucked-up loin
    { z: -0.18, y: 0.01, rx: 0.32, ryT: 0.21, ryB: 0.34, dark: 0.0 },    // back dip under cantle
    { z:  0.08, y: -0.02, rx: 0.34, ryT: 0.21, ryB: 0.38, dark: 0.0 },   // deepest barrel/belly
    { z:  0.34, y: 0.04, rx: 0.32, ryT: 0.28, ryB: 0.38, dark: 0.0 },    // deep heart girth
    { z:  0.56, y: 0.11, rx: 0.31, ryT: 0.34, ryB: 0.36, dark: 0.0 },    // high withers & broad chest
    { z:  0.72, y: 0.16, rx: 0.26, ryT: 0.30, ryB: 0.30, dark: 0.0 },    // chest-to-neck transition
    { z:  0.84, y: 0.36, rx: 0.20, ryT: 0.26, ryB: 0.22, dark: 0.0 },    // lower arched neck
    { z:  0.94, y: 0.64, rx: 0.155, ryT: 0.22, ryB: 0.17, dark: 0.0 },   // mid muscular crest neck
    { z:  1.02, y: 0.88, rx: 0.125, ryT: 0.17, ryB: 0.13, dark: 0.0 },   // upper neck tapering to poll
    { z:  1.08, y: 0.99, rx: 0.145, ryT: 0.14, ryB: 0.17, dark: 0.0 },   // sharp throatlatch / wide jowl cheek
    { z:  1.20, y: 0.96, rx: 0.138, ryT: 0.125, ryB: 0.165, dark: 0.0 }, // broad forehead / deep jaw
    { z:  1.34, y: 0.82, rx: 0.102, ryT: 0.095, ryB: 0.112, dark: 0.12 },// tapered upper face
    { z:  1.49, y: 0.66, rx: 0.076, ryT: 0.076, ryB: 0.082, dark: 0.38 },// long straight nasal bridge
    { z:  1.61, y: 0.54, rx: 0.068, ryT: 0.066, ryB: 0.072, dark: 0.78 },// rounded squared equine muzzle
    { z:  1.66, y: 0.49, rx: 0.022, ryT: 0.022, ryB: 0.022, dark: 0.90 },// muzzle tip cap
  ];

  const count = stations.length - 1;
  const posCurve = new THREE.CatmullRomCurve3(stations.map((s) => new THREE.Vector3(0, s.y, s.z)));
  const rxCurve = new THREE.CatmullRomCurve3(stations.map((s, i) => new THREE.Vector3(i / count, s.rx, 0)));
  const ryTCurve = new THREE.CatmullRomCurve3(stations.map((s, i) => new THREE.Vector3(i / count, s.ryT, 0)));
  const ryBCurve = new THREE.CatmullRomCurve3(stations.map((s, i) => new THREE.Vector3(i / count, s.ryB, 0)));
  const darkCurve = new THREE.CatmullRomCurve3(stations.map((s, i) => new THREE.Vector3(i / count, s.dark, 0)));

  const positions = [];
  const uvs = [];
  const colors = [];
  const skinIndices = [];
  const skinWeights = [];
  const indices = [];

  const worldRight = new THREE.Vector3(1, 0, 0);
  const worldUp = new THREE.Vector3(0, 1, 0);
  const ringUp = new THREE.Vector3();

  for (let i = 0; i <= lengthSegs; i++) {
    const t = i / lengthSegs;
    const center = posCurve.getPoint(t);
    const tangent = posCurve.getTangent(t).normalize();

    // Parallel perpendicular frame without twisting around the arched neck -> nose turn
    ringUp.crossVectors(tangent, worldRight).normalize();
    if (i > 0 && t < 0.68 && ringUp.dot(worldUp) < -0.1) {
      ringUp.negate();
    }

    const rx = Math.max(0.01, rxCurve.getPoint(t).y);
    const ryT = Math.max(0.01, ryTCurve.getPoint(t).y);
    const ryB = Math.max(0.01, ryBCurve.getPoint(t).y);
    const muzzleShade = THREE.MathUtils.clamp(darkCurve.getPoint(t).y, 0, 1);

    // Smooth spine-to-neck-to-head skin weights
    let wBody = 1;
    let wNeck = 0;
    let wHead = 0;
    if (t > 0.42 && t <= 0.56) {
      const k = smoothstep(0.42, 0.56, t);
      wBody = 1 - k;
      wNeck = k;
    } else if (t > 0.56 && t <= 0.66) {
      wBody = 0;
      wNeck = 1;
    } else if (t > 0.66 && t <= 0.74) {
      const k = smoothstep(0.66, 0.74, t);
      wBody = 0;
      wNeck = 1 - k;
      wHead = k;
    } else if (t > 0.74) {
      wBody = 0;
      wNeck = 0;
      wHead = 1;
    }

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const a = u * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      let ry = sa >= 0 ? ryT : ryB;
      let localRx = rx;

      // Subtle equine anatomy sculpting:
      // 1) Slightly flatter/broader spine ridge & sharper muscular neck crest
      if (t > 0.48 && t < 0.70 && sa > 0.5) {
        localRx *= 1.0 - (sa - 0.5) * 0.28;
      }
      // 2) Slightly flattened horse nose bridge & subtle nostril flare at muzzle
      if (t > 0.78 && t < 0.94 && sa > 0.4) {
        ry *= 0.9;
      }
      if (t > 0.89 && t < 0.97 && Math.abs(ca) > 0.45 && sa < 0.2) {
        localRx *= 1.12;
      }
      // 3) Slightly fuller rounded equine cheek/jowl
      if (t > 0.69 && t < 0.81 && sa < 0.0) {
        localRx *= 1.08;
      }

      const vx = center.x + worldRight.x * ca * localRx;
      const vy = center.y + ringUp.y * sa * ry;
      const vz = center.z + ringUp.z * sa * ry;
      positions.push(vx, vy, vz);
      uvs.push(u * 2.0, t * 3.0);

      // Soft belly ambient occlusion + darkened velvety muzzle
      const bellyAO = THREE.MathUtils.lerp(0.82, 1.05, (sa + 1) * 0.5);
      const mz = 1.0 - muzzleShade * 0.48;
      colors.push(bellyAO * mz, bellyAO * mz * (1 - muzzleShade * 0.04), bellyAO * mz * (1 - muzzleShade * 0.06));

      skinIndices.push(0, 1, 2, 0);
      skinWeights.push(wBody, wNeck, wHead, 0);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < lengthSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = a + stride;
      const c = b + 1;
      const d = a + 1;
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// High-poly anatomical seamless horse leg (single continuous mesh from shoulder/thigh to hoof)
// Includes muscular upper leg, authentic backward-angled hind hock, slender cannon, fetlock, pastern & hoof.
function buildHighPolyHorseLeg({ xOffset, yTopWorld, zOffset, upperLen, lowerLen, hoofH, isBack }) {
  const radialSegs = 24;
  const heightSegs = 36;
  const totalBottom = -(upperLen + lowerLen + hoofH);

  const profile = isBack
    ? [
        { y: 0.24, rx: 0.145, rz: 0.21, dz: 0.02, dark: 0.0 },                     // deep hip muscle inside croup
        { y: 0.05, rx: 0.148, rz: 0.22, dz: 0.04, dark: 0.0 },                     // muscular quarter/thigh
        { y: -upperLen * 0.36, rx: 0.118, rz: 0.165, dz: 0.06, dark: 0.0 },        // forward stifle contour
        { y: -upperLen * 0.68, rx: 0.088, rz: 0.112, dz: -0.02, dark: 0.04 },      // tapered gaskin angling back
        { y: -upperLen, rx: 0.068, rz: 0.095, dz: -0.085, dark: 0.12 },            // signature backward hock point!
        { y: -upperLen - lowerLen * 0.25, rx: 0.052, rz: 0.062, dz: -0.055, dark: 0.20 },
        { y: -upperLen - lowerLen * 0.62, rx: 0.048, rz: 0.054, dz: -0.035, dark: 0.30 }, // slender vertical cannon
        { y: -upperLen - lowerLen + 0.075, rx: 0.058, rz: 0.064, dz: -0.04, dark: 0.42 }, // fetlock swell
        { y: -upperLen - lowerLen + 0.015, rx: 0.048, rz: 0.054, dz: -0.005, dark: 0.68 },// angled pastern
        { y: -upperLen - lowerLen - hoofH * 0.35, rx: 0.064, rz: 0.070, dz: 0.015, dark: 0.90 },
        { y: totalBottom, rx: 0.075, rz: 0.082, dz: 0.025, dark: 0.94 },           // flared dark hoof sole
      ]
    : [
        { y: 0.24, rx: 0.125, rz: 0.16, dz: -0.01, dark: 0.0 },                    // shoulder muscle inside chest
        { y: 0.06, rx: 0.122, rz: 0.155, dz: -0.02, dark: 0.0 },                   // elbow/shoulder cap
        { y: -upperLen * 0.42, rx: 0.092, rz: 0.105, dz: 0.0, dark: 0.02 },        // muscular forearm
        { y: -upperLen, rx: 0.066, rz: 0.074, dz: 0.012, dark: 0.14 },             // carpal knee
        { y: -upperLen - lowerLen * 0.45, rx: 0.048, rz: 0.054, dz: 0.0, dark: 0.28 }, // slender cannon
        { y: -upperLen - lowerLen + 0.075, rx: 0.058, rz: 0.063, dz: -0.012, dark: 0.40 }, // fetlock
        { y: -upperLen - lowerLen + 0.015, rx: 0.048, rz: 0.053, dz: 0.016, dark: 0.68 },  // angled pastern
        { y: -upperLen - lowerLen - hoofH * 0.35, rx: 0.064, rz: 0.070, dz: 0.028, dark: 0.90 },
        { y: totalBottom, rx: 0.075, rz: 0.082, dz: 0.036, dark: 0.94 },           // flared dark hoof sole
      ];

  const n = profile.length - 1;
  const rXCurve = new THREE.CatmullRomCurve3(profile.map((p, i) => new THREE.Vector3(i / n, p.rx, 0)));
  const rZCurve = new THREE.CatmullRomCurve3(profile.map((p, i) => new THREE.Vector3(i / n, p.rz, 0)));
  const dZCurve = new THREE.CatmullRomCurve3(profile.map((p, i) => new THREE.Vector3(i / n, p.dz, 0)));
  const yCurve = new THREE.CatmullRomCurve3(profile.map((p, i) => new THREE.Vector3(i / n, p.y, 0)));
  const darkCurve = new THREE.CatmullRomCurve3(profile.map((p, i) => new THREE.Vector3(i / n, p.dark, 0)));

  const positions = [];
  const uvs = [];
  const colors = [];
  const skinIndices = [];
  const skinWeights = [];
  const indices = [];

  for (let i = 0; i <= heightSegs; i++) {
    const t = i / heightSegs;
    const localY = yCurve.getPoint(t).y;
    const rx = Math.max(0.01, rXCurve.getPoint(t).y);
    const rz = Math.max(0.01, rZCurve.getPoint(t).y);
    const dz = dZCurve.getPoint(t).y;
    const dark = THREE.MathUtils.clamp(darkCurve.getPoint(t).y, 0, 1);

    const k = smoothstep(-upperLen + 0.11, -upperLen - 0.11, localY);
    const wUpper = 1 - k;
    const wLower = k;

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const a = u * Math.PI * 2;
      positions.push(
        xOffset + Math.cos(a) * rx,
        yTopWorld + localY,
        zOffset + dz + Math.sin(a) * rz
      );
      uvs.push(u, t * 2.0);
      const shade = 1.0 - dark * 0.72;
      colors.push(shade, shade * (1 - dark * 0.03), shade * (1 - dark * 0.05));
      skinIndices.push(0, 1, 0, 0);
      skinWeights.push(wUpper, wLower, 0, 0);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < heightSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = a + stride;
      const c = b + 1;
      const d = a + 1;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Sculpted curved Western leather saddle
function buildWesternSaddle(saddleMat, blanketMat, metalMat) {
  const g = new THREE.Group();
  g.name = 'WesternSaddle';

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a44a,
    roughness: 0.28,
    metalness: 0.9,
  });

  const blanket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.355, 0.355, 0.72, 24, 1, true, -Math.PI * 0.45, Math.PI * 0.9),
    blanketMat
  );
  blanket.rotation.x = Math.PI / 2;
  blanket.rotation.z = Math.PI / 2;
  blanket.position.set(0, -0.19, 0.0);
  blanket.scale.set(1.04, 1.0, 1.0);
  blanket.castShadow = true;
  g.add(blanket);

  const skirtShape = new THREE.Shape();
  skirtShape.moveTo(-0.24, 0.06);
  skirtShape.quadraticCurveTo(0, 0.12, 0.24, 0.06);
  skirtShape.quadraticCurveTo(0.28, -0.12, 0.2, -0.22);
  skirtShape.quadraticCurveTo(0, -0.26, -0.2, -0.22);
  skirtShape.quadraticCurveTo(-0.28, -0.12, -0.24, 0.06);
  const skirtGeo = new THREE.ExtrudeGeometry(skirtShape, {
    depth: 0.03,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 3,
  });
  skirtGeo.center();

  const fenderShape = new THREE.Shape();
  fenderShape.moveTo(-0.045, 0.22);
  fenderShape.lineTo(0.045, 0.22);
  fenderShape.quadraticCurveTo(0.08, 0.0, 0.062, -0.16);
  fenderShape.quadraticCurveTo(0, -0.22, -0.062, -0.16);
  fenderShape.quadraticCurveTo(-0.08, 0.0, -0.045, 0.22);
  const fenderGeo = new THREE.ExtrudeGeometry(fenderShape, {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  fenderGeo.center();

  [-1, 1].forEach((side) => {
    const skirt = new THREE.Mesh(skirtGeo, saddleMat);
    skirt.position.set(side * 0.33, -0.07, -0.01);
    skirt.rotation.y = side * (Math.PI / 2);
    skirt.rotation.z = side * -0.3;
    skirt.castShadow = true;
    g.add(skirt);

    [-0.14, 0.14].forEach((cz) => {
      const concho = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.012, 12), brassMat);
      concho.rotation.z = Math.PI / 2;
      concho.position.set(side * 0.365, -0.11, cz);
      g.add(concho);
    });

    const fender = new THREE.Mesh(fenderGeo, saddleMat);
    fender.position.set(side * 0.365, -0.29, 0.05);
    fender.rotation.y = side * (Math.PI / 2);
    fender.rotation.z = side * -0.08;
    fender.castShadow = true;
    g.add(fender);

    const stirrup = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.013, 8, 16), metalMat);
    stirrup.position.set(side * 0.375, -0.52, 0.05);
    stirrup.rotation.y = Math.PI / 2;
    stirrup.scale.set(0.82, 1.15, 1);
    stirrup.castShadow = true;
    g.add(stirrup);
  });

  const cinch = new THREE.Mesh(new THREE.TorusGeometry(0.355, 0.022, 8, 22), saddleMat);
  cinch.scale.set(0.95, 1.05, 1.0);
  cinch.position.set(0, -0.28, 0.09);
  g.add(cinch);

  const seatShape = new THREE.Shape();
  seatShape.moveTo(-0.14, 0.21);
  seatShape.quadraticCurveTo(0, 0.25, 0.14, 0.21);
  seatShape.quadraticCurveTo(0.21, 0.0, 0.16, -0.2);
  seatShape.quadraticCurveTo(0, -0.26, -0.16, -0.2);
  seatShape.quadraticCurveTo(-0.21, 0.0, -0.14, 0.21);
  const seatGeo = new THREE.ExtrudeGeometry(seatShape, {
    depth: 0.052,
    bevelEnabled: true,
    bevelThickness: 0.026,
    bevelSize: 0.024,
    bevelSegments: 4,
  });
  const seat = new THREE.Mesh(seatGeo, saddleMat);
  seat.rotation.x = Math.PI / 2;
  seat.position.set(0, 0.14, -0.02);
  seat.castShadow = true;
  seat.receiveShadow = true;
  g.add(seat);

  const pommel = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.048, 12, 20, Math.PI), saddleMat);
  pommel.position.set(0, 0.14, 0.19);
  pommel.rotation.x = 0.22;
  pommel.castShadow = true;
  g.add(pommel);

  const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.04, 0.11, 14), saddleMat);
  horn.position.set(0, 0.3, 0.22);
  horn.castShadow = true;
  g.add(horn);
  const hornCollar = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 8, 14), brassMat);
  hornCollar.rotation.x = Math.PI / 2;
  hornCollar.position.set(0, 0.26, 0.22);
  g.add(hornCollar);
  const hornCap = new THREE.Mesh(new THREE.SphereGeometry(0.042, 14, 12), saddleMat);
  hornCap.scale.set(1.05, 0.52, 1.05);
  hornCap.position.set(0, 0.355, 0.224);
  g.add(hornCap);

  const lassoMat = new THREE.MeshStandardMaterial({ color: 0xb99a69, roughness: 0.94 });
  const lasso = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.013, 8, 18), lassoMat);
  lasso.position.set(0.19, 0.16, 0.19);
  lasso.rotation.y = Math.PI * 0.35;
  lasso.rotation.x = 0.25;
  lasso.castShadow = true;
  g.add(lasso);

  const cantle = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.042, 12, 20, Math.PI), saddleMat);
  cantle.position.set(0, 0.15, -0.23);
  cantle.rotation.x = -0.45;
  cantle.castShadow = true;
  g.add(cantle);

  return g;
}

export function createHorse(preset, x, z, rotY = 0) {
  const root = new THREE.Group();
  root.name = `Horse_${preset.id}`;
  root.position.set(x, 0, z);
  root.rotation.y = rotY;
  root.scale.setScalar((preset.scale || 1.0) * 1.18);

  // Ground contact shadow
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.95, 28),
    new THREE.MeshBasicMaterial({
      color: 0x241609,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(0.86, 1.58, 1);
  shadow.position.y = 0.018;
  root.add(shadow);

  // PBR Materials
  const coatPBR = createHorseCoatPBR(preset.coatHex, preset.accentHex, preset.highlightHex, preset.seed);
  const coatMat = new THREE.MeshStandardMaterial({
    map: coatPBR.map,
    bumpMap: coatPBR.bumpMap,
    bumpScale: 0.036,
    roughnessMap: coatPBR.roughnessMap,
    roughness: preset.roughness ?? 0.58,
    metalness: preset.metalness ?? 0.03,
    envMapIntensity: preset.envMapIntensity ?? 1.3,
    vertexColors: true,
  });

  const manePBR = createHorseCoatPBR(preset.maneHex || '#241812', preset.accentHex, preset.highlightHex, preset.seed + 55);
  const maneMat = new THREE.MeshStandardMaterial({
    map: manePBR.map,
    bumpMap: manePBR.bumpMap,
    bumpScale: 0.085,
    roughness: 0.78,
    metalness: 0.04,
  });

  const earMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(preset.coatHex),
    roughness: 0.6,
    metalness: 0.02,
  });

  const saddlePBR = createLeatherPBR(preset.saddleHex, preset.seed + 17);
  const saddleMat = new THREE.MeshStandardMaterial({
    map: saddlePBR.map,
    normalMap: saddlePBR.normalMap,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughnessMap: saddlePBR.roughnessMap,
    roughness: 0.9,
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

  // --- High-Poly Seamless Skinned Body Hierarchy ---
  const STAND_BODY_Y = 1.24;
  const SLEEP_BODY_Y = 0.40;

  const bodyBone = new THREE.Bone();
  bodyBone.position.set(0, STAND_BODY_Y, 0);
  root.add(bodyBone);

  const neckBone = new THREE.Bone();
  neckBone.position.set(0, 0.16, 0.66);
  bodyBone.add(neckBone);

  const headBone = new THREE.Bone();
  headBone.position.set(0, 0.82, 0.40);
  neckBone.add(headBone);

  const bodyGeo = buildHighPolyHorseBody(40, 92);
  bodyGeo.translate(0, STAND_BODY_Y, 0);
  const bodyMesh = new THREE.SkinnedMesh(bodyGeo, coatMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  bodyMesh.frustumCulled = false;
  root.add(bodyMesh);
  root.updateMatrixWorld(true);
  bodyMesh.bind(new THREE.Skeleton([bodyBone, neckBone, headBone]));

  // Western Saddle perched in the natural dip of the horse's back
  const saddleGroup = buildWesternSaddle(saddleMat, blanketMat, metalMat);
  saddleGroup.scale.setScalar(0.98);
  saddleGroup.position.set(0, 0.25, -0.02);
  bodyBone.add(saddleGroup);

  const seatAnchor = new THREE.Object3D();
  seatAnchor.position.set(0, 0.42, -0.03);
  bodyBone.add(seatAnchor);

  // Dense flowing layered mane along the arched neck crest
  const maneGroup = new THREE.Group();
  for (let i = 0; i < 12; i++) {
    const t = i / 11;
    const ny = 0.08 + t * 0.78;
    const nz = -0.02 + t * 0.36;
    const side = i % 2 === 0 ? 1 : -1;
    const lockLen = 0.30 + (1 - Math.abs(t - 0.42)) * 0.16;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, ny, nz),
      new THREE.Vector3(side * 0.09, ny - lockLen * 0.34, nz - 0.06),
      new THREE.Vector3(side * 0.125, ny - lockLen * 0.85, nz - 0.12),
    ]);
    const strand = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.036 - t * 0.008, 8, false), maneMat);
    strand.castShadow = true;
    maneGroup.add(strand);
  }
  neckBone.add(maneGroup);

  // Sculpted pointed horse ears (no eyes needed per user request!)
  const ears = [];
  [-1, 1].forEach((side) => {
    const earGeo = new THREE.ConeGeometry(0.038, 0.18, 12);
    earGeo.scale(0.8, 1.0, 0.65);
    const ear = new THREE.Mesh(earGeo, earMat);
    ear.position.set(side * 0.082, 0.175, 0.02);
    ear.rotation.z = side * -0.18;
    ear.rotation.x = 0.24;
    ear.castShadow = true;
    headBone.add(ear);
    ears.push(ear);
  });

  // Forelock hair sweeping gently over the poll
  const foreCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.15, 0.08),
    new THREE.Vector3(0.02, 0.04, 0.18),
    new THREE.Vector3(0.01, -0.09, 0.24),
  ]);
  headBone.add(new THREE.Mesh(new THREE.TubeGeometry(foreCurve, 8, 0.028, 8, false), maneMat));

  // Simple leather bridle straps
  const noseband = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.01, 8, 20), saddleMat);
  noseband.position.set(0, -0.32, 0.42);
  noseband.rotation.x = 0.78;
  headBone.add(noseband);
  const headstall = new THREE.Mesh(new THREE.TorusGeometry(0.142, 0.01, 8, 20), saddleMat);
  headstall.position.set(0, 0.01, 0.06);
  headstall.rotation.y = Math.PI / 2;
  headstall.rotation.x = 0.45;
  headBone.add(headstall);

  // Full flowing horse tail (7 layered smooth strands)
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.12, -0.88);
  bodyBone.add(tailPivot);

  const tailLocks = [
    { x: 0, z: -0.20, len: 1.02, r: 0.056 },
    { x: -0.042, z: -0.17, len: 0.96, r: 0.046 },
    { x: 0.042, z: -0.17, len: 0.96, r: 0.046 },
    { x: -0.072, z: -0.13, len: 0.84, r: 0.038 },
    { x: 0.072, z: -0.13, len: 0.84, r: 0.038 },
    { x: -0.02, z: -0.22, len: 0.88, r: 0.036 },
    { x: 0.02, z: -0.22, len: 0.88, r: 0.036 },
  ];
  tailLocks.forEach((tl, idx) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(tl.x * 0.8, -tl.len * 0.34, tl.z * 0.72),
      new THREE.Vector3(tl.x * 1.1, -tl.len * 0.78, tl.z * 1.02 - (idx % 2) * 0.03),
      new THREE.Vector3(tl.x * 1.18, -tl.len, tl.z * 1.14),
    ]);
    const lock = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, tl.r, 8, false), maneMat);
    lock.castShadow = true;
    tailPivot.add(lock);
  });

  // --- 4 High-Poly Seamless Anatomical Legs ---
  function createSkinnedLeg({ x, yLocal, z, upperLen, lowerLen, hoofH, isBack }) {
    const upperBone = new THREE.Bone();
    upperBone.position.set(x, yLocal, z);
    bodyBone.add(upperBone);

    const lowerBone = new THREE.Bone();
    lowerBone.position.set(0, -upperLen, 0);
    upperBone.add(lowerBone);

    const legGeo = buildHighPolyHorseLeg({
      xOffset: x,
      yTopWorld: STAND_BODY_Y + yLocal,
      zOffset: z,
      upperLen,
      lowerLen,
      hoofH,
      isBack,
    });
    const legMesh = new THREE.SkinnedMesh(legGeo, coatMat);
    legMesh.castShadow = true;
    legMesh.receiveShadow = true;
    legMesh.frustumCulled = false;
    root.add(legMesh);

    root.updateMatrixWorld(true);
    legMesh.bind(new THREE.Skeleton([upperBone, lowerBone]));

    return { upperPivot: upperBone, lowerPivot: lowerBone };
  }

  // Front legs: 0.54 + 0.48 + 0.08 = 1.10 -> exact ground contact at y = 0
  const fl = createSkinnedLeg({ x: 0.21, yLocal: -0.14, z: 0.54, upperLen: 0.54, lowerLen: 0.48, hoofH: 0.08, isBack: false });
  const fr = createSkinnedLeg({ x: -0.21, yLocal: -0.14, z: 0.54, upperLen: 0.54, lowerLen: 0.48, hoofH: 0.08, isBack: false });
  // Back legs: 0.58 + 0.52 + 0.08 = 1.18 -> exact ground contact at y = 0
  const bl = createSkinnedLeg({ x: 0.22, yLocal: -0.06, z: -0.58, upperLen: 0.58, lowerLen: 0.52, hoofH: 0.08, isBack: true });
  const br = createSkinnedLeg({ x: -0.22, yLocal: -0.06, z: -0.58, upperLen: 0.58, lowerLen: 0.52, hoofH: 0.08, isBack: true });

  // --- Animation & Sleep State ---
  let idleTime = Math.random() * 20;
  let gaitPhase = Math.random() * Math.PI * 2;
  let hasLeftCorral = false;
  let facing = rotY;
  let idleMode = 'stand';
  let idleModeTimer = 2.0 + Math.random() * 4.0;
  const idlePhaseOffset = Math.random() * Math.PI * 2;

  let sleepState = 'sleeping'; // 'sleeping' | 'waking' | 'awake'
  let sleepBlend = 1.0;
  let wakeTimer = 0;
  const WAKE_DURATION = 0.92;
  let kickJoltTimer = 0;
  let seatBounceTimer = 0;
  const SEAT_BOUNCE_DURATION = 0.34;
  const restSide = Math.random() < 0.5 ? 1 : -1;

  function applyLegPose(leg, upperX, lowerX, blendRate) {
    leg.upperPivot.rotation.x = THREE.MathUtils.lerp(leg.upperPivot.rotation.x, upperX, blendRate);
    leg.lowerPivot.rotation.x = THREE.MathUtils.lerp(leg.lowerPivot.rotation.x, lowerX, blendRate);
  }

  function updateAnimation(dt, speedRatio, isGrounded, velY, elapsed) {
    idleTime += dt;
    const lerp = THREE.MathUtils.lerp;
    const clamp = THREE.MathUtils.clamp;
    const blend = Math.min(1, dt * 11);

    if (sleepState === 'waking') {
      wakeTimer += dt;
      const t = clamp(wakeTimer / WAKE_DURATION, 0, 1);
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      sleepBlend = 1.0 - ease;
      if (t >= 1) {
        sleepState = 'awake';
        sleepBlend = 0.0;
        idleMode = 'stand';
        idleModeTimer = 2.5;
      }
    } else if (sleepState === 'sleeping') {
      sleepBlend = lerp(sleepBlend, 1.0, Math.min(1, dt * 5));
    } else {
      sleepBlend = lerp(sleepBlend, 0.0, Math.min(1, dt * 8));
    }

    if (kickJoltTimer > 0) kickJoltTimer = Math.max(0, kickJoltTimer - dt);
    if (seatBounceTimer > 0) seatBounceTimer = Math.max(0, seatBounceTimer - dt);

    const joltAmt = kickJoltTimer > 0 ? Math.sin((kickJoltTimer / 0.28) * Math.PI) : 0;
    const bounceAmt =
      seatBounceTimer > 0
        ? Math.sin((1 - seatBounceTimer / SEAT_BOUNCE_DURATION) * Math.PI) *
          Math.exp(-(1 - seatBounceTimer / SEAT_BOUNCE_DURATION) * 2.2)
        : 0;

    // Ear twitch
    const earTwitch = Math.sin(idleTime * 2.3 + idlePhaseOffset) > 0.94 ? 0.16 : 0;
    ears[0].rotation.x = lerp(ears[0].rotation.x, 0.24 + earTwitch - speedRatio * 0.16, blend);
    ears[1].rotation.x = lerp(ears[1].rotation.x, 0.24 - speedRatio * 0.16, blend);

    // Mane & tail sway
    const breeze = Math.sin(idleTime * (2.1 + speedRatio * 4.5) + idlePhaseOffset);
    const activeFactor = 1.0 - sleepBlend * 0.85;
    maneGroup.rotation.z = breeze * (0.04 + speedRatio * 0.08) * activeFactor;
    tailPivot.rotation.z = Math.sin(idleTime * 1.6 + idlePhaseOffset) * (0.14 + speedRatio * 0.12) * activeFactor;
    tailPivot.rotation.x = lerp(tailPivot.rotation.x, speedRatio * 0.72 * activeFactor - sleepBlend * 0.15, blend);

    if (sleepBlend > 0.01) {
      // --- Lying Down / Sleeping Pose ---
      const s = sleepBlend;
      const breath = Math.sin(idleTime * 1.2 + idlePhaseOffset);

      bodyBone.position.y = lerp(STAND_BODY_Y, SLEEP_BODY_Y, s) + joltAmt * 0.08;
      bodyBone.rotation.z = lerp(0, restSide * 0.14, s) + joltAmt * -restSide * 0.09;
      const wakePitch = sleepState === 'waking' ? Math.sin((1 - s) * Math.PI) * -0.2 : 0;
      bodyBone.rotation.x = lerp(0, 0.03, s) + wakePitch;
      bodyBone.scale.set(1.0 + breath * 0.016 * s, 1.0 + breath * 0.018 * s, 1.0);

      applyLegPose(fl, -0.82 * s, 2.18 * s, blend);
      applyLegPose(fr, -0.78 * s, 2.12 * s, blend);
      applyLegPose(bl, -1.18 * s, 1.92 * s, blend);
      applyLegPose(br, -1.12 * s, 1.88 * s, blend);

      neckBone.rotation.x = lerp(neckBone.rotation.x, 0.66 * s - joltAmt * 0.34, Math.min(1, dt * 6));
      neckBone.rotation.z = lerp(neckBone.rotation.z, restSide * 0.15 * s, Math.min(1, dt * 5));
      headBone.rotation.x = lerp(headBone.rotation.x, 0.18 * s, Math.min(1, dt * 6));

      shadow.scale.set(0.86 + s * 0.28, 1.58 + s * 0.16, 1);
      shadow.material.opacity = 0.34 + s * 0.14;
      return;
    }

    const awakeBreath = Math.sin(idleTime * 1.9 + idlePhaseOffset);
    bodyBone.scale.set(1.0 + awakeBreath * 0.008, 1.0 + awakeBreath * 0.008, 1.0);
    shadow.scale.set(0.86, 1.58, 1);
    shadow.material.opacity = 0.34;

    if (!isGrounded) {
      const ascend = clamp(velY / 8.0, -1, 1);
      bodyBone.position.y = lerp(bodyBone.position.y, STAND_BODY_Y + 0.04, blend);
      bodyBone.rotation.x = lerp(bodyBone.rotation.x, -ascend * 0.22, blend);
      bodyBone.rotation.z = lerp(bodyBone.rotation.z, 0, blend);
      neckBone.rotation.x = lerp(neckBone.rotation.x, 0.2, blend);
      neckBone.rotation.z = lerp(neckBone.rotation.z, 0, blend);
      headBone.rotation.x = lerp(headBone.rotation.x, -0.06, blend);

      applyLegPose(fl, -0.68, 1.25, blend);
      applyLegPose(fr, -0.62, 1.18, blend);
      applyLegPose(bl, ascend > 0 ? 0.58 : -0.32, ascend > 0 ? 0.38 : 0.72, blend);
      applyLegPose(br, ascend > 0 ? 0.52 : -0.28, ascend > 0 ? 0.34 : 0.68, blend);
      return;
    }

    if (speedRatio < 0.05) {
      bodyBone.position.y = lerp(bodyBone.position.y, STAND_BODY_Y - bounceAmt * 0.09, Math.min(1, dt * 14));
      bodyBone.rotation.x = lerp(bodyBone.rotation.x, 0, blend);
      bodyBone.rotation.z = lerp(bodyBone.rotation.z, Math.sin(idleTime * 0.7 + idlePhaseOffset) * 0.012, blend);

      if (idleMode === 'graze') {
        const chew = Math.sin(idleTime * 5.0 + idlePhaseOffset) * 0.04;
        neckBone.rotation.x = lerp(neckBone.rotation.x, 0.64 + chew, Math.min(1, dt * 3));
        headBone.rotation.x = lerp(headBone.rotation.x, 0.22, Math.min(1, dt * 3));
      } else {
        neckBone.rotation.x = lerp(neckBone.rotation.x, 0.04, Math.min(1, dt * 4));
        headBone.rotation.x = lerp(headBone.rotation.x, 0.02, Math.min(1, dt * 4));
      }
      neckBone.rotation.z = lerp(neckBone.rotation.z, 0, blend);

      applyLegPose(fl, 0, 0, blend);
      if (idleMode === 'paw') {
        const p = Math.sin(idleTime * 5.8 + idlePhaseOffset);
        applyLegPose(fr, Math.min(0, p * 0.38), Math.max(0, -p * 0.55), blend);
      } else {
        applyLegPose(fr, 0, 0, blend);
      }
      applyLegPose(bl, 0, 0, blend);
      applyLegPose(br, 0, 0, blend);
      return;
    }

    // --- Real Horse Gaits ---
    function sampleLegGait(phase, swingAmp, kneeLiftAmp, isFront) {
      const s = Math.sin(phase);
      const c = Math.cos(phase);
      const upperX = -s * swingAmp;
      const lift = Math.max(0, c);
      const lowerX = isFront
        ? lift * kneeLiftAmp + Math.max(0, -s) * 0.08
        : lift * (kneeLiftAmp * 0.85) + Math.max(0, s) * 0.06;
      return { upperX, lowerX };
    }

    if (speedRatio < 0.48) {
      // 4-beat Walk
      const t = (speedRatio - 0.05) / 0.43;
      gaitPhase += dt * lerp(3.4, 5.2, t);
      const swing = lerp(0.24, 0.36, t);
      const lift = lerp(0.38, 0.56, t);

      const pBL = sampleLegGait(gaitPhase, swing, lift, false);
      const pFL = sampleLegGait(gaitPhase + Math.PI * 0.5, swing, lift, true);
      const pBR = sampleLegGait(gaitPhase + Math.PI, swing, lift, false);
      const pFR = sampleLegGait(gaitPhase + Math.PI * 1.5, swing, lift, true);

      applyLegPose(bl, pBL.upperX, pBL.lowerX, blend);
      applyLegPose(fl, pFL.upperX, pFL.lowerX, blend);
      applyLegPose(br, pBR.upperX, pBR.lowerX, blend);
      applyLegPose(fr, pFR.upperX, pFR.lowerX, blend);

      bodyBone.position.y = lerp(bodyBone.position.y, STAND_BODY_Y + Math.abs(Math.sin(gaitPhase * 2)) * 0.025, blend);
      bodyBone.rotation.x = lerp(bodyBone.rotation.x, Math.sin(gaitPhase * 2) * 0.014, blend);
      bodyBone.rotation.z = lerp(bodyBone.rotation.z, Math.sin(gaitPhase) * 0.024, blend);
      neckBone.rotation.x = lerp(neckBone.rotation.x, 0.12 + Math.sin(gaitPhase * 2) * 0.04, blend);
      neckBone.rotation.z = lerp(neckBone.rotation.z, 0, blend);
      headBone.rotation.x = lerp(headBone.rotation.x, 0.02 - Math.sin(gaitPhase * 2) * 0.025, blend);
    } else if (speedRatio < 0.78) {
      // 2-beat Trot
      const t = (speedRatio - 0.48) / 0.3;
      gaitPhase += dt * lerp(6.8, 9.2, t);
      const swing = lerp(0.42, 0.56, t);
      const lift = lerp(0.68, 0.92, t);

      const pairA_F = sampleLegGait(gaitPhase, swing, lift, true);
      const pairA_B = sampleLegGait(gaitPhase, swing, lift, false);
      const pairB_F = sampleLegGait(gaitPhase + Math.PI, swing, lift, true);
      const pairB_B = sampleLegGait(gaitPhase + Math.PI, swing, lift, false);

      applyLegPose(fl, pairA_F.upperX, pairA_F.lowerX, blend);
      applyLegPose(br, pairA_B.upperX, pairA_B.lowerX, blend);
      applyLegPose(fr, pairB_F.upperX, pairB_F.lowerX, blend);
      applyLegPose(bl, pairB_B.upperX, pairB_B.lowerX, blend);

      bodyBone.position.y = lerp(bodyBone.position.y, STAND_BODY_Y + Math.abs(Math.sin(gaitPhase)) * 0.055, blend);
      bodyBone.rotation.x = lerp(bodyBone.rotation.x, Math.sin(gaitPhase * 2) * 0.024, blend);
      bodyBone.rotation.z = lerp(bodyBone.rotation.z, Math.sin(gaitPhase) * 0.016, blend);
      neckBone.rotation.x = lerp(neckBone.rotation.x, 0.08 + Math.sin(gaitPhase * 2) * 0.03, blend);
      neckBone.rotation.z = lerp(neckBone.rotation.z, 0, blend);
      headBone.rotation.x = lerp(headBone.rotation.x, -0.04, blend);
    } else {
      // Full Gallop / Sprint
      const t = clamp((speedRatio - 0.78) / 0.22, 0, 1);
      gaitPhase += dt * lerp(10.5, 13.8, t);
      const swing = lerp(0.66, 0.88, t);
      const lift = lerp(0.95, 1.28, t);

      const pBL = sampleLegGait(gaitPhase, swing, lift, false);
      const pBR = sampleLegGait(gaitPhase + 0.35, swing, lift, false);
      const pFL = sampleLegGait(gaitPhase + Math.PI * 0.9, swing, lift, true);
      const pFR = sampleLegGait(gaitPhase + Math.PI * 1.15, swing, lift, true);

      applyLegPose(bl, pBL.upperX, pBL.lowerX, blend);
      applyLegPose(br, pBR.upperX, pBR.lowerX, blend);
      applyLegPose(fl, pFL.upperX, pFL.lowerX, blend);
      applyLegPose(fr, pFR.upperX, pFR.lowerX, blend);

      bodyBone.position.y = lerp(bodyBone.position.y, STAND_BODY_Y + Math.abs(Math.sin(gaitPhase)) * 0.1, blend);
      bodyBone.rotation.x = lerp(bodyBone.rotation.x, Math.sin(gaitPhase) * 0.09, blend);
      bodyBone.rotation.z = lerp(bodyBone.rotation.z, 0, blend);
      neckBone.rotation.x = lerp(neckBone.rotation.x, 0.32 + Math.sin(gaitPhase) * 0.05, blend);
      neckBone.rotation.z = lerp(neckBone.rotation.z, 0, blend);
      headBone.rotation.x = lerp(headBone.rotation.x, -0.18, blend);
    }
  }

  function updateIdleAI(dt, elapsed, corralBounds, otherHorses, getTerrainHeight) {
    if (sleepState === 'awake') {
      idleModeTimer -= dt;
      if (idleModeTimer <= 0) {
        const r = Math.random();
        if (r < 0.42) {
          idleMode = 'graze';
          idleModeTimer = 4.5 + Math.random() * 5.0;
        } else if (r < 0.68) {
          idleMode = 'paw';
          idleModeTimer = 1.8 + Math.random() * 2.2;
        } else {
          idleMode = 'stand';
          idleModeTimer = 3.0 + Math.random() * 4.0;
        }
      }
    }

    const gy = getTerrainHeight(root.position.x, root.position.z);
    root.position.y = gy;
    updateAnimation(dt, 0, true, 0, elapsed);
  }

  function wakeUp() {
    if (sleepState !== 'sleeping') return;
    sleepState = 'waking';
    wakeTimer = 0;
    kickJoltTimer = 0.28;
  }

  function triggerSeatBounce() {
    seatBounceTimer = SEAT_BOUNCE_DURATION;
  }

  return {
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
    get isSleeping() {
      return sleepState === 'sleeping';
    },
    get isWaking() {
      return sleepState === 'waking';
    },
    get sleepBlend() {
      return sleepBlend;
    },
    wakeUp,
    triggerSeatBounce,
    updateAnimation,
    updateIdleAI,
    setShadowHeightOffset(heightAboveGround) {
      const s = THREE.MathUtils.clamp(1 - heightAboveGround * 0.2, 0.45, 1);
      shadow.scale.set(0.86 * s, 1.58 * s, 1);
      shadow.position.y = -heightAboveGround + 0.018;
      shadow.material.opacity = 0.34 * s;
    },
    getSeatWorldPosition(out = new THREE.Vector3()) {
      root.updateMatrixWorld(true);
      return seatAnchor.getWorldPosition(out);
    },
    getMountSidePosition(side = -1, out = new THREE.Vector3()) {
      const localOffset = new THREE.Vector3(side * 1.3, 0, -0.04);
      localOffset.applyAxisAngle(new THREE.Vector3(0, 1, 0), facing);
      out.set(root.position.x + localOffset.x, root.position.y, root.position.z + localOffset.z);
      return out;
    },
  };
}
