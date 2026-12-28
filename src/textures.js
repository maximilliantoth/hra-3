import * as THREE from 'three';

// Deterministic pseudo-random helper so textures look consistent across loads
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

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function createSandGravelTextures() {
  const size = 512;
  const colorCanvas = makeCanvas(size, size);
  const bumpCanvas = makeCanvas(size, size);
  const cCtx = colorCanvas.getContext('2d');
  const bCtx = bumpCanvas.getContext('2d');
  const rand = mulberry32(101);

  // Warm sun-baked sand base
  cCtx.fillStyle = '#cfa876';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Soft wind-blown sand ripples
  for (let i = 0; i < 42; i++) {
    const y = rand() * size;
    const h = 8 + rand() * 20;
    const g = cCtx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, 'rgba(232, 200, 152, 0.0)');
    g.addColorStop(0.5, rand() > 0.5 ? 'rgba(238, 209, 163, 0.24)' : 'rgba(162, 121, 74, 0.22)');
    g.addColorStop(1, 'rgba(232, 200, 152, 0.0)');
    cCtx.fillStyle = g;
    cCtx.fillRect(0, y, size, h);

    const bg = bCtx.createLinearGradient(0, y, 0, y + h);
    bg.addColorStop(0, 'rgba(128,128,128,0)');
    bg.addColorStop(0.5, 'rgba(175,175,175,0.35)');
    bg.addColorStop(1, 'rgba(128,128,128,0)');
    bCtx.fillStyle = bg;
    bCtx.fillRect(0, y, size, h);
  }

  // Fine sand grain noise
  for (let i = 0; i < 9000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.6 + rand() * 1.4;
    const v = rand();
    if (v > 0.6) {
      cCtx.fillStyle = `rgba(242, 219, 179, ${0.15 + rand() * 0.25})`;
      bCtx.fillStyle = 'rgba(210, 210, 210, 0.35)';
    } else if (v > 0.25) {
      cCtx.fillStyle = `rgba(155, 114, 68, ${0.15 + rand() * 0.25})`;
      bCtx.fillStyle = 'rgba(85, 85, 85, 0.35)';
    } else {
      cCtx.fillStyle = `rgba(120, 92, 62, ${0.18 + rand() * 0.22})`;
      bCtx.fillStyle = 'rgba(65, 65, 65, 0.4)';
    }
    cCtx.fillRect(x, y, r, r);
    bCtx.fillRect(x, y, r, r);
  }

  // Scattered gravel pebbles
  for (let i = 0; i < 1100; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rx = 1.2 + rand() * 3.8;
    const ry = 0.9 + rand() * 2.8;
    const angle = rand() * Math.PI;
    const tone = 95 + Math.floor(rand() * 80);
    const warm = Math.floor(rand() * 24);
    cCtx.save();
    cCtx.translate(x, y);
    cCtx.rotate(angle);
    cCtx.fillStyle = `rgba(${tone + warm}, ${tone + Math.floor(warm * 0.4)}, ${tone - 14}, ${0.45 + rand() * 0.4})`;
    cCtx.beginPath();
    cCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    cCtx.fill();
    cCtx.restore();

    bCtx.save();
    bCtx.translate(x, y);
    bCtx.rotate(angle);
    bCtx.fillStyle = `rgba(${180 + Math.floor(rand() * 65)}, ${180 + Math.floor(rand() * 65)}, ${180 + Math.floor(rand() * 65)}, 0.75)`;
    bCtx.beginPath();
    bCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    bCtx.fill();
    bCtx.restore();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  [map, bumpMap].forEach((tex) => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(36, 36);
  });
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, bumpMap };
}

export function createRoadGravelTexture() {
  const w = 512;
  const h = 512;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');
  const rand = mulberry32(202);

  // Darker compacted dusty dirt & gravel for the main street
  ctx.fillStyle = '#b48b5d';
  ctx.fillRect(0, 0, w, h);

  // Subtle wagon wheel ruts running along V
  const rutPositions = [0.28, 0.36, 0.64, 0.72];
  rutPositions.forEach((p) => {
    const cx = p * w;
    const grad = ctx.createLinearGradient(cx - 22, 0, cx + 22, 0);
    grad.addColorStop(0, 'rgba(120, 86, 52, 0)');
    grad.addColorStop(0.5, 'rgba(110, 78, 45, 0.42)');
    grad.addColorStop(1, 'rgba(120, 86, 52, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(cx - 22, 0, 44, h);
  });

  // Soft edges blending into sand
  const leftEdge = ctx.createLinearGradient(0, 0, 68, 0);
  leftEdge.addColorStop(0, 'rgba(207, 168, 118, 0.95)');
  leftEdge.addColorStop(1, 'rgba(207, 168, 118, 0)');
  ctx.fillStyle = leftEdge;
  ctx.fillRect(0, 0, 68, h);

  const rightEdge = ctx.createLinearGradient(w - 68, 0, w, 0);
  rightEdge.addColorStop(0, 'rgba(207, 168, 118, 0)');
  rightEdge.addColorStop(1, 'rgba(207, 168, 118, 0.95)');
  ctx.fillStyle = rightEdge;
  ctx.fillRect(w - 68, 0, 68, h);

  // Gravel stones
  for (let i = 0; i < 1600; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 0.8 + rand() * 3.1;
    const shade = 82 + Math.floor(rand() * 90);
    ctx.fillStyle = `rgba(${shade + 22}, ${shade + 8}, ${shade - 12}, ${0.35 + rand() * 0.4})`;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.72, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 10);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWoodPlankTexture(baseHex, seed = 1, vertical = false, repeatX = 1, repeatY = 1) {
  const size = 256;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const rand = mulberry32(seed * 997 + 13);

  const base = new THREE.Color(baseHex);
  const r0 = Math.round(base.r * 255);
  const g0 = Math.round(base.g * 255);
  const b0 = Math.round(base.b * 255);

  ctx.fillStyle = `rgb(${r0},${g0},${b0})`;
  ctx.fillRect(0, 0, size, size);

  const plankCount = 8;
  const step = size / plankCount;

  for (let i = 0; i < plankCount; i++) {
    const shift = Math.floor((rand() - 0.5) * 28);
    const pr = Math.max(0, Math.min(255, r0 + shift));
    const pg = Math.max(0, Math.min(255, g0 + shift));
    const pb = Math.max(0, Math.min(255, b0 + shift));
    ctx.fillStyle = `rgb(${pr},${pg},${pb})`;
    if (vertical) {
      ctx.fillRect(i * step, 0, step, size);
    } else {
      ctx.fillRect(0, i * step, size, step);
    }

    // Fine wood grain streaks
    for (let g = 0; g < 18; g++) {
      const alpha = 0.05 + rand() * 0.1;
      ctx.strokeStyle = rand() > 0.5 ? `rgba(255,240,210,${alpha})` : `rgba(25,14,6,${alpha + 0.05})`;
      ctx.lineWidth = 0.8 + rand() * 1.4;
      ctx.beginPath();
      if (vertical) {
        const x = i * step + rand() * step;
        ctx.moveTo(x, 0);
        ctx.lineTo(x + (rand() - 0.5) * 4, size);
      } else {
        const y = i * step + rand() * step;
        ctx.moveTo(0, y);
        ctx.lineTo(size, y + (rand() - 0.5) * 4);
      }
      ctx.stroke();
    }

    // Plank seam
    ctx.strokeStyle = 'rgba(20, 12, 6, 0.58)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (vertical) {
      ctx.moveTo(i * step, 0);
      ctx.lineTo(i * step, size);
    } else {
      ctx.moveTo(0, i * step);
      ctx.lineTo(size, i * step);
    }
    ctx.stroke();
  }

  // Slight dusty bottom weathering
  const dust = ctx.createLinearGradient(0, size * 0.65, 0, size);
  dust.addColorStop(0, 'rgba(196, 158, 108, 0)');
  dust.addColorStop(1, 'rgba(196, 158, 108, 0.16)');
  ctx.fillStyle = dust;
  ctx.fillRect(0, size * 0.65, size, size * 0.35);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createStoneTexture(baseHex = '#b8946e', seed = 42) {
  const size = 256;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const rand = mulberry32(seed);
  const base = new THREE.Color(baseHex);
  const r0 = Math.round(base.r * 255);
  const g0 = Math.round(base.g * 255);
  const b0 = Math.round(base.b * 255);

  ctx.fillStyle = `rgb(${Math.max(0, r0 - 30)},${Math.max(0, g0 - 30)},${Math.max(0, b0 - 25)})`;
  ctx.fillRect(0, 0, size, size);

  const rows = 8;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 4;
    const colW = size / cols;
    const offset = (r % 2) * (colW / 2);
    for (let c = -1; c <= cols; c++) {
      const shift = Math.floor((rand() - 0.5) * 32);
      ctx.fillStyle = `rgb(${Math.min(255, Math.max(0, r0 + shift))},${Math.min(255, Math.max(0, g0 + shift))},${Math.min(255, Math.max(0, b0 + shift))})`;
      ctx.fillRect(c * colW + offset + 2, r * rowH + 2, colW - 4, rowH - 4);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRoofTexture(baseHex = '#5b3f2b', seed = 77) {
  const size = 256;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const rand = mulberry32(seed);
  const base = new THREE.Color(baseHex);
  const r0 = Math.round(base.r * 255);
  const g0 = Math.round(base.g * 255);
  const b0 = Math.round(base.b * 255);

  ctx.fillStyle = `rgb(${r0},${g0},${b0})`;
  ctx.fillRect(0, 0, size, size);

  const rows = 10;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 8;
    const colW = size / cols;
    const off = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const s = Math.floor((rand() - 0.5) * 26);
      ctx.fillStyle = `rgb(${Math.max(0, Math.min(255, r0 + s))},${Math.max(0, Math.min(255, g0 + s))},${Math.max(0, Math.min(255, b0 + s))})`;
      ctx.fillRect(c * colW + off + 1, r * rowH + 1, colW - 2, rowH - 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSignTexture(title, subtitle = '', options = {}) {
  const w = 512;
  const h = 160;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');

  const bg = options.bg || '#3a2314';
  const border = options.border || '#d8a24a';
  const textColor = options.textColor || '#f7e5c2';
  const subColor = options.subColor || '#e2b361';

  // Painted wooden signboard
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle plank lines
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 2;
  for (let y = 32; y < h; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Ornate border
  ctx.strokeStyle = border;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, w - 16, h - 16);
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, w - 36, h - 36);

  // Title text
  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = options.titleFont || 'bold 48px Georgia, serif';
  ctx.fillText(title, w / 2, subtitle ? h * 0.42 : h * 0.52);

  if (subtitle) {
    ctx.fillStyle = subColor;
    ctx.font = 'bold 22px Georgia, serif';
    ctx.fillText(subtitle, w / 2, h * 0.74);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createStripedAwningTexture(colorA = '#8c3728', colorB = '#e8d7b6') {
  const size = 256;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const stripes = 8;
  const sw = size / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? colorA : colorB;
    ctx.fillRect(i * sw, 0, sw, size);
  }
  // Slight sun-fade
  ctx.fillStyle = 'rgba(214, 178, 130, 0.14)';
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
