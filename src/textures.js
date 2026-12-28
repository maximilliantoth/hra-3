import * as THREE from 'three';

let globalMaxAnisotropy = 4;

export function setTextureAnisotropy(value) {
  globalMaxAnisotropy = Math.max(1, Math.min(16, value || 4));
}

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

// Convert a grayscale height canvas into a tileable tangent-space normal map
function heightCanvasToNormalCanvas(heightCanvas, strength = 2.5, wrap = true) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d');
  const srcData = srcCtx.getImageData(0, 0, w, h).data;

  const outCanvas = makeCanvas(w, h);
  const outCtx = outCanvas.getContext('2d');
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x, y) => {
    const sx = wrap ? ((x % w) + w) % w : Math.max(0, Math.min(w - 1, x));
    const sy = wrap ? ((y % h) + h) % h : Math.max(0, Math.min(h - 1, y));
    return srcData[(sy * w + sx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      // 3x3 Sobel kernel
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;

      let nx = -dX;
      let ny = -dY;
      let nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1.0;
      nx /= len;
      ny /= len;
      nz /= len;

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }

  outCtx.putImageData(outImg, 0, 0);
  return outCanvas;
}

function finalizeTexture(canvas, { isColor = false, repeatX = 1, repeatY = 1, wrapS = THREE.RepeatWrapping, wrapT = THREE.RepeatWrapping } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = wrapS;
  tex.wrapT = wrapT;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = globalMaxAnisotropy;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makePBRSet({ colorCanvas, heightCanvas, roughCanvas, aoCanvas, normalStrength = 2.6, repeatX = 1, repeatY = 1, wrapS = THREE.RepeatWrapping, wrapT = THREE.RepeatWrapping, wrapNormal = true }) {
  const opts = { repeatX, repeatY, wrapS, wrapT };
  const result = {
    map: finalizeTexture(colorCanvas, { ...opts, isColor: true }),
    normalMap: finalizeTexture(heightCanvasToNormalCanvas(heightCanvas, normalStrength, wrapNormal), { ...opts, isColor: false }),
    roughnessMap: finalizeTexture(roughCanvas, { ...opts, isColor: false }),
  };
  if (aoCanvas) {
    result.aoMap = finalizeTexture(aoCanvas, { ...opts, isColor: false });
  }
  return result;
}

// --- 1. Sand & Gravel Terrain PBR (1024x1024 high-detail desert floor) ---
export function createSandGravelTextures() {
  const size = 1024;
  const colorCanvas = makeCanvas(size, size);
  const heightCanvas = makeCanvas(size, size);
  const roughCanvas = makeCanvas(size, size);
  const cCtx = colorCanvas.getContext('2d');
  const hCtx = heightCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');
  const rand = mulberry32(101);

  // Warm sun-baked desert sand base
  cCtx.fillStyle = '#cfa775';
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);
  // Sand is matte (~0.90-0.97)
  rCtx.fillStyle = '#e8e8e8';
  rCtx.fillRect(0, 0, size, size);

  // Broad organic soil / sand color patches (tile-friendly radial splats)
  for (let i = 0; i < 65; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const rad = 55 + rand() * 140;
    const patchType = rand();
    let rgb = '226, 194, 146';
    let hTone = 148;
    let rTone = 238;
    if (patchType < 0.34) {
      rgb = '156, 118, 76'; // darker dusty gravel pocket
      hTone = 106;
      rTone = 216;
    } else if (patchType < 0.62) {
      rgb = '196, 142, 92'; // warm terracotta ochre
      hTone = 128;
      rTone = 232;
    }
    const alpha = 0.11 + rand() * 0.14;
    for (let ox = -1; ox <= 1; ox++) {
      for (let oy = -1; oy <= 1; oy++) {
        const px = cx + ox * size;
        const py = cy + oy * size;
        if (px + rad < 0 || px - rad > size || py + rad < 0 || py - rad > size) continue;
        const g = cCtx.createRadialGradient(px, py, rad * 0.1, px, py, rad);
        g.addColorStop(0, `rgba(${rgb}, ${alpha})`);
        g.addColorStop(1, `rgba(${rgb}, 0)`);
        cCtx.fillStyle = g;
        cCtx.beginPath();
        cCtx.arc(px, py, rad, 0, Math.PI * 2);
        cCtx.fill();

        const hg = hCtx.createRadialGradient(px, py, rad * 0.1, px, py, rad);
        hg.addColorStop(0, `rgba(${hTone}, ${hTone}, ${hTone}, 0.24)`);
        hg.addColorStop(1, 'rgba(128,128,128,0)');
        hCtx.fillStyle = hg;
        hCtx.beginPath();
        hCtx.arc(px, py, rad, 0, Math.PI * 2);
        hCtx.fill();

        const rg = rCtx.createRadialGradient(px, py, rad * 0.1, px, py, rad);
        rg.addColorStop(0, `rgba(${rTone}, ${rTone}, ${rTone}, 0.22)`);
        rg.addColorStop(1, 'rgba(232,232,232,0)');
        rCtx.fillStyle = rg;
        rCtx.beginPath();
        rCtx.arc(px, py, rad, 0, Math.PI * 2);
        rCtx.fill();
      }
    }
  }

  // Wavy wind-blown desert sand ripples (seamless horizontally)
  for (let i = 0; i < 64; i++) {
    const baseY = rand() * size;
    const freq = 1 + Math.floor(rand() * 3);
    const phase = rand() * Math.PI * 2;
    const amp = 4 + rand() * 9;
    const width = 4 + rand() * 9;
    const isRidge = rand() > 0.48;

    cCtx.strokeStyle = isRidge ? 'rgba(242, 214, 168, 0.20)' : 'rgba(148, 108, 66, 0.19)';
    cCtx.lineWidth = width;
    cCtx.lineCap = 'round';
    cCtx.beginPath();
    for (let x = 0; x <= size; x += 24) {
      const y = baseY + Math.sin((x / size) * Math.PI * 2 * freq + phase) * amp;
      if (x === 0) cCtx.moveTo(x, y);
      else cCtx.lineTo(x, y);
    }
    cCtx.stroke();

    hCtx.strokeStyle = isRidge ? 'rgba(218, 218, 218, 0.34)' : 'rgba(58, 58, 58, 0.30)';
    hCtx.lineWidth = width * 0.9;
    hCtx.beginPath();
    for (let x = 0; x <= size; x += 24) {
      const y = baseY + Math.sin((x / size) * Math.PI * 2 * freq + phase) * amp;
      if (x === 0) hCtx.moveTo(x, y);
      else hCtx.lineTo(x, y);
    }
    hCtx.stroke();
  }

  // Occasional subtle cracked dry desert clay lines
  cCtx.lineWidth = 1.1;
  hCtx.lineWidth = 1.4;
  for (let i = 0; i < 38; i++) {
    let x = rand() * size;
    let y = rand() * size;
    let ang = rand() * Math.PI * 2;
    const segs = 3 + Math.floor(rand() * 4);
    cCtx.strokeStyle = `rgba(108, 78, 48, ${0.18 + rand() * 0.16})`;
    hCtx.strokeStyle = 'rgba(34, 34, 34, 0.45)';
    cCtx.beginPath();
    hCtx.beginPath();
    cCtx.moveTo(x, y);
    hCtx.moveTo(x, y);
    for (let s = 0; s < segs; s++) {
      ang += (rand() - 0.5) * 1.1;
      const len = 10 + rand() * 18;
      x += Math.cos(ang) * len;
      y += Math.sin(ang) * len;
      cCtx.lineTo(x, y);
      hCtx.lineTo(x, y);
    }
    cCtx.stroke();
    hCtx.stroke();
  }

  // Fine sand grain noise + subtle quartz specular glints in roughness map
  for (let i = 0; i < 24000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.7 + rand() * 1.5;
    const v = rand();
    if (v > 0.62) {
      cCtx.fillStyle = `rgba(244, 222, 184, ${0.16 + rand() * 0.24})`;
      hCtx.fillStyle = 'rgba(218, 218, 218, 0.34)';
      rCtx.fillStyle = v > 0.955 ? 'rgba(95, 95, 95, 0.68)' : 'rgba(235, 235, 235, 0.28)';
    } else if (v > 0.28) {
      cCtx.fillStyle = `rgba(154, 114, 70, ${0.16 + rand() * 0.24})`;
      hCtx.fillStyle = 'rgba(84, 84, 84, 0.34)';
      rCtx.fillStyle = 'rgba(246, 246, 246, 0.32)';
    } else {
      cCtx.fillStyle = `rgba(116, 88, 58, ${0.18 + rand() * 0.22})`;
      hCtx.fillStyle = 'rgba(56, 56, 56, 0.40)';
      rCtx.fillStyle = 'rgba(255, 255, 255, 0.36)';
    }
    cCtx.fillRect(x, y, r, r);
    hCtx.fillRect(x, y, r, r);
    rCtx.fillRect(x, y, r, r);
  }

  // Multi-sized gravel pebbles with dark contact AO shadow & smoother stone specular
  for (let i = 0; i < 2400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const big = rand() > 0.88;
    const rx = big ? 3.2 + rand() * 5.2 : 1.1 + rand() * 3.0;
    const ry = rx * (0.58 + rand() * 0.32);
    const angle = rand() * Math.PI;
    const tone = big ? 88 + Math.floor(rand() * 88) : 95 + Math.floor(rand() * 78);
    const warm = Math.floor(rand() * 30);
    const redShift = rand() > 0.72 ? 18 : 0;

    // Contact AO shadow slightly offset beneath each pebble
    cCtx.save();
    cCtx.translate(x + 0.8, y + 1.0);
    cCtx.rotate(angle);
    cCtx.fillStyle = 'rgba(62, 42, 24, 0.34)';
    cCtx.beginPath();
    cCtx.ellipse(0, 0, rx * 1.14, ry * 1.14, 0, 0, Math.PI * 2);
    cCtx.fill();
    cCtx.restore();

    // Pebble albedo with sunlit top-left bevel
    cCtx.save();
    cCtx.translate(x, y);
    cCtx.rotate(angle);
    const pg = cCtx.createLinearGradient(-rx * 0.6, -ry * 0.6, rx * 0.7, ry * 0.7);
    pg.addColorStop(0, `rgba(${Math.min(255, tone + warm + redShift + 26)}, ${Math.min(255, tone + Math.floor(warm * 0.5) + 18)}, ${Math.min(255, tone - 6 + 10)}, 0.92)`);
    pg.addColorStop(1, `rgba(${Math.max(40, tone + warm + redShift - 24)}, ${Math.max(35, tone + Math.floor(warm * 0.4) - 22)}, ${Math.max(30, tone - 28)}, 0.92)`);
    cCtx.fillStyle = pg;
    cCtx.beginPath();
    cCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    cCtx.fill();
    cCtx.restore();

    // Raised pebble dome in height map
    hCtx.save();
    hCtx.translate(x, y);
    hCtx.rotate(angle);
    const hg = hCtx.createRadialGradient(-rx * 0.2, -ry * 0.2, rx * 0.1, 0, 0, rx * 1.05);
    hg.addColorStop(0, big ? 'rgba(255,255,255,0.95)' : 'rgba(235,235,235,0.88)');
    hg.addColorStop(1, 'rgba(130,130,130,0.0)');
    hCtx.fillStyle = hg;
    hCtx.beginPath();
    hCtx.ellipse(0, 0, rx * 1.05, ry * 1.05, 0, 0, Math.PI * 2);
    hCtx.fill();
    hCtx.restore();

    // Desert pebbles are slightly smoother than dry sand
    rCtx.save();
    rCtx.translate(x, y);
    rCtx.rotate(angle);
    const rVal = 135 + Math.floor(rand() * 55);
    rCtx.fillStyle = `rgba(${rVal}, ${rVal}, ${rVal}, 0.85)`;
    rCtx.beginPath();
    rCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    rCtx.fill();
    rCtx.restore();
  }

  // Tiny scattered dry twigs / desert plant chaff specks
  cCtx.lineCap = 'round';
  for (let i = 0; i < 240; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const ang = rand() * Math.PI * 2;
    const len = 3 + rand() * 8;
    const olive = rand() > 0.55;
    cCtx.strokeStyle = olive ? 'rgba(122, 114, 68, 0.45)' : 'rgba(168, 136, 86, 0.48)';
    cCtx.lineWidth = 0.9 + rand() * 0.9;
    cCtx.beginPath();
    cCtx.moveTo(x, y);
    cCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    cCtx.stroke();
  }

  return makePBRSet({
    colorCanvas,
    heightCanvas,
    roughCanvas,
    normalStrength: 3.6,
    repeatX: 52,
    repeatY: 52,
  });
}

// --- 2. Compacted Dirt & Gravel Road PBR ---
export function createRoadGravelPBR() {
  const w = 512;
  const h = 512;
  const colorCanvas = makeCanvas(w, h);
  const heightCanvas = makeCanvas(w, h);
  const roughCanvas = makeCanvas(w, h);
  const cCtx = colorCanvas.getContext('2d');
  const hCtx = heightCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');
  const rand = mulberry32(202);

  cCtx.fillStyle = '#b48b5d';
  cCtx.fillRect(0, 0, w, h);
  hCtx.fillStyle = '#888888';
  hCtx.fillRect(0, 0, w, h);
  rCtx.fillStyle = '#e5e5e5';
  rCtx.fillRect(0, 0, w, h);

  // Subtle wagon wheel ruts running along V (depressed in height, slightly smoother/compacted)
  const rutPositions = [0.28, 0.36, 0.64, 0.72];
  rutPositions.forEach((p) => {
    const cx = p * w;
    const grad = cCtx.createLinearGradient(cx - 24, 0, cx + 24, 0);
    grad.addColorStop(0, 'rgba(120, 86, 52, 0)');
    grad.addColorStop(0.5, 'rgba(102, 72, 42, 0.45)');
    grad.addColorStop(1, 'rgba(120, 86, 52, 0)');
    cCtx.fillStyle = grad;
    cCtx.fillRect(cx - 24, 0, 48, h);

    const hGrad = hCtx.createLinearGradient(cx - 24, 0, cx + 24, 0);
    hGrad.addColorStop(0, 'rgba(136,136,136,0)');
    hGrad.addColorStop(0.5, 'rgba(35,35,35,0.85)');
    hGrad.addColorStop(1, 'rgba(136,136,136,0)');
    hCtx.fillStyle = hGrad;
    hCtx.fillRect(cx - 24, 0, 48, h);

    const rGrad = rCtx.createLinearGradient(cx - 24, 0, cx + 24, 0);
    rGrad.addColorStop(0, 'rgba(229,229,229,0)');
    rGrad.addColorStop(0.5, 'rgba(182,182,182,0.75)');
    rGrad.addColorStop(1, 'rgba(229,229,229,0)');
    rCtx.fillStyle = rGrad;
    rCtx.fillRect(cx - 24, 0, 48, h);
  });

  // Soft edges blending into sand
  const leftEdge = cCtx.createLinearGradient(0, 0, 68, 0);
  leftEdge.addColorStop(0, 'rgba(207, 168, 118, 0.95)');
  leftEdge.addColorStop(1, 'rgba(207, 168, 118, 0)');
  cCtx.fillStyle = leftEdge;
  cCtx.fillRect(0, 0, 68, h);

  const rightEdge = cCtx.createLinearGradient(w - 68, 0, w, 0);
  rightEdge.addColorStop(0, 'rgba(207, 168, 118, 0)');
  rightEdge.addColorStop(1, 'rgba(207, 168, 118, 0.95)');
  cCtx.fillStyle = rightEdge;
  cCtx.fillRect(w - 68, 0, 68, h);

  // Gravel stones
  for (let i = 0; i < 1800; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 0.8 + rand() * 3.1;
    const angle = rand() * Math.PI;
    const shade = 82 + Math.floor(rand() * 90);

    cCtx.fillStyle = `rgba(${shade + 22}, ${shade + 8}, ${shade - 12}, ${0.35 + rand() * 0.4})`;
    cCtx.beginPath();
    cCtx.ellipse(x, y, r, r * 0.72, angle, 0, Math.PI * 2);
    cCtx.fill();

    const hVal = 175 + Math.floor(rand() * 75);
    hCtx.fillStyle = `rgba(${hVal}, ${hVal}, ${hVal}, 0.8)`;
    hCtx.beginPath();
    hCtx.ellipse(x, y, r, r * 0.72, angle, 0, Math.PI * 2);
    hCtx.fill();

    const rVal = 160 + Math.floor(rand() * 55);
    rCtx.fillStyle = `rgba(${rVal}, ${rVal}, ${rVal}, 0.7)`;
    rCtx.beginPath();
    rCtx.ellipse(x, y, r, r * 0.72, angle, 0, Math.PI * 2);
    rCtx.fill();
  }

  return makePBRSet({
    colorCanvas,
    heightCanvas,
    roughCanvas,
    normalStrength: 3.2,
    repeatX: 1,
    repeatY: 10,
    wrapS: THREE.ClampToEdgeWrapping,
    wrapT: THREE.RepeatWrapping,
    wrapNormal: false,
  });
}

export function createRoadGravelTexture() {
  return createRoadGravelPBR().map;
}

// --- 3. Weathered Wood Planks PBR (map + normal + roughness + AO) ---
export function createWoodPlankPBR(baseHex, seed = 1, vertical = false, repeatX = 1, repeatY = 1) {
  const size = 256;
  const colorCanvas = makeCanvas(size, size);
  const heightCanvas = makeCanvas(size, size);
  const roughCanvas = makeCanvas(size, size);
  const aoCanvas = makeCanvas(size, size);
  const cCtx = colorCanvas.getContext('2d');
  const hCtx = heightCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');
  const aCtx = aoCanvas.getContext('2d');
  const rand = mulberry32(seed * 997 + 13);

  const base = new THREE.Color(baseHex);
  const r0 = Math.round(base.r * 255);
  const g0 = Math.round(base.g * 255);
  const b0 = Math.round(base.b * 255);

  cCtx.fillStyle = `rgb(${r0},${g0},${b0})`;
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#909090';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d4d4d4';
  rCtx.fillRect(0, 0, size, size);
  aCtx.fillStyle = '#ffffff';
  aCtx.fillRect(0, 0, size, size);

  const plankCount = 8;
  const step = size / plankCount;

  for (let i = 0; i < plankCount; i++) {
    const shift = Math.floor((rand() - 0.5) * 28);
    const pr = Math.max(0, Math.min(255, r0 + shift));
    const pg = Math.max(0, Math.min(255, g0 + shift));
    const pb = Math.max(0, Math.min(255, b0 + shift));
    const hShift = 135 + Math.floor((rand() - 0.5) * 40);
    const rShift = 198 + Math.floor((rand() - 0.5) * 32);

    cCtx.fillStyle = `rgb(${pr},${pg},${pb})`;
    hCtx.fillStyle = `rgb(${hShift},${hShift},${hShift})`;
    rCtx.fillStyle = `rgb(${rShift},${rShift},${rShift})`;
    if (vertical) {
      cCtx.fillRect(i * step, 0, step, size);
      hCtx.fillRect(i * step, 0, step, size);
      rCtx.fillRect(i * step, 0, step, size);
    } else {
      cCtx.fillRect(0, i * step, size, step);
      hCtx.fillRect(0, i * step, size, step);
      rCtx.fillRect(0, i * step, size, step);
    }

    // Fine wood grain streaks across color, height, and roughness
    for (let g = 0; g < 22; g++) {
      const alpha = 0.05 + rand() * 0.1;
      const isLight = rand() > 0.5;
      cCtx.strokeStyle = isLight ? `rgba(255,240,210,${alpha})` : `rgba(25,14,6,${alpha + 0.05})`;
      hCtx.strokeStyle = isLight ? 'rgba(210,210,210,0.28)' : 'rgba(68,68,68,0.34)';
      rCtx.strokeStyle = isLight ? 'rgba(170,170,170,0.32)' : 'rgba(242,242,242,0.32)';
      const lw = 0.8 + rand() * 1.6;
      cCtx.lineWidth = lw;
      hCtx.lineWidth = lw;
      rCtx.lineWidth = lw;

      const drawGrain = (ctx) => {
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
      };
      drawGrain(cCtx);
      drawGrain(hCtx);
      drawGrain(rCtx);
    }

    // Occasional wood knot
    if (rand() > 0.45) {
      const kx = vertical ? i * step + (0.25 + rand() * 0.5) * step : rand() * size;
      const ky = vertical ? rand() * size : i * step + (0.25 + rand() * 0.5) * step;
      const kr = 2.5 + rand() * 3.5;
      cCtx.fillStyle = 'rgba(28,15,6,0.38)';
      cCtx.beginPath();
      cCtx.ellipse(kx, ky, vertical ? kr * 0.65 : kr * 1.4, vertical ? kr * 1.4 : kr * 0.65, 0, 0, Math.PI * 2);
      cCtx.fill();

      hCtx.fillStyle = 'rgba(42,42,42,0.65)';
      hCtx.beginPath();
      hCtx.ellipse(kx, ky, vertical ? kr * 0.65 : kr * 1.4, vertical ? kr * 1.4 : kr * 0.65, 0, 0, Math.PI * 2);
      hCtx.fill();
    }

    // Subtle nail dots near plank edges
    cCtx.fillStyle = 'rgba(28, 22, 18, 0.55)';
    hCtx.fillStyle = 'rgba(30, 30, 30, 0.7)';
    [0.12, 0.88].forEach((t) => {
      const nx = vertical ? i * step + step * 0.25 : t * size;
      const ny = vertical ? t * size : i * step + step * 0.25;
      const nx2 = vertical ? i * step + step * 0.75 : t * size;
      const ny2 = vertical ? t * size : i * step + step * 0.75;
      cCtx.fillRect(nx - 1, ny - 1, 2, 2);
      cCtx.fillRect(nx2 - 1, ny2 - 1, 2, 2);
      hCtx.fillRect(nx - 1, ny - 1, 2, 2);
      hCtx.fillRect(nx2 - 1, ny2 - 1, 2, 2);
    });

    // Deep plank seam (color + height + roughness + AO)
    const drawSeam = (ctx, strokeStyle, width) => {
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = width;
      ctx.beginPath();
      if (vertical) {
        ctx.moveTo(i * step, 0);
        ctx.lineTo(i * step, size);
      } else {
        ctx.moveTo(0, i * step);
        ctx.lineTo(size, i * step);
      }
      ctx.stroke();
    };
    drawSeam(cCtx, 'rgba(20, 12, 6, 0.62)', 2.4);
    drawSeam(hCtx, 'rgba(10, 10, 10, 0.95)', 3.2);
    drawSeam(rCtx, 'rgba(255, 255, 255, 0.9)', 3.0);
    drawSeam(aCtx, 'rgba(65, 65, 65, 0.85)', 4.5);
  }

  // Slight dusty bottom weathering (matte roughness)
  const dust = cCtx.createLinearGradient(0, size * 0.65, 0, size);
  dust.addColorStop(0, 'rgba(196, 158, 108, 0)');
  dust.addColorStop(1, 'rgba(196, 158, 108, 0.16)');
  cCtx.fillStyle = dust;
  cCtx.fillRect(0, size * 0.65, size, size * 0.35);

  const dustR = rCtx.createLinearGradient(0, size * 0.65, 0, size);
  dustR.addColorStop(0, 'rgba(248, 248, 248, 0)');
  dustR.addColorStop(1, 'rgba(248, 248, 248, 0.5)');
  rCtx.fillStyle = dustR;
  rCtx.fillRect(0, size * 0.65, size, size * 0.35);

  return makePBRSet({
    colorCanvas,
    heightCanvas,
    roughCanvas,
    aoCanvas,
    normalStrength: 3.0,
    repeatX,
    repeatY,
  });
}

export function createWoodPlankTexture(baseHex, seed = 1, vertical = false, repeatX = 1, repeatY = 1) {
  return createWoodPlankPBR(baseHex, seed, vertical, repeatX, repeatY).map;
}

// --- 4. Stone / Masonry PBR ---
export function createStonePBR(baseHex = '#b8946e', seed = 42, repeatX = 2, repeatY = 2) {
  const size = 256;
  const colorCanvas = makeCanvas(size, size);
  const heightCanvas = makeCanvas(size, size);
  const roughCanvas = makeCanvas(size, size);
  const aoCanvas = makeCanvas(size, size);
  const cCtx = colorCanvas.getContext('2d');
  const hCtx = heightCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');
  const aCtx = aoCanvas.getContext('2d');
  const rand = mulberry32(seed);
  const base = new THREE.Color(baseHex);
  const r0 = Math.round(base.r * 255);
  const g0 = Math.round(base.g * 255);
  const b0 = Math.round(base.b * 255);

  // Recessed mortar background
  cCtx.fillStyle = `rgb(${Math.max(0, r0 - 38)},${Math.max(0, g0 - 38)},${Math.max(0, b0 - 32)})`;
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#202020';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#f5f5f5';
  rCtx.fillRect(0, 0, size, size);
  aCtx.fillStyle = '#606060';
  aCtx.fillRect(0, 0, size, size);

  const rows = 8;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 4;
    const colW = size / cols;
    const offset = (r % 2) * (colW / 2);
    for (let c = -1; c <= cols; c++) {
      const shift = Math.floor((rand() - 0.5) * 32);
      const bx = c * colW + offset + 2.5;
      const by = r * rowH + 2.5;
      const bw = colW - 5;
      const bh = rowH - 5;

      cCtx.fillStyle = `rgb(${Math.min(255, Math.max(0, r0 + shift))},${Math.min(255, Math.max(0, g0 + shift))},${Math.min(255, Math.max(0, b0 + shift))})`;
      cCtx.fillRect(bx, by, bw, bh);

      const hVal = 175 + Math.floor((rand() - 0.5) * 50);
      hCtx.fillStyle = `rgb(${hVal},${hVal},${hVal})`;
      hCtx.fillRect(bx, by, bw, bh);

      const rVal = 205 + Math.floor((rand() - 0.5) * 35);
      rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      rCtx.fillRect(bx, by, bw, bh);

      aCtx.fillStyle = '#f4f4f4';
      aCtx.fillRect(bx + 1, by + 1, bw - 2, bh - 2);
    }
  }

  // Granular stone pitting
  for (let i = 0; i < 2400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const s = 0.8 + rand() * 1.8;
    const bright = rand() > 0.5;
    cCtx.fillStyle = bright ? 'rgba(255,245,230,0.08)' : 'rgba(20,14,10,0.12)';
    cCtx.fillRect(x, y, s, s);
    hCtx.fillStyle = bright ? 'rgba(230,230,230,0.28)' : 'rgba(55,55,55,0.34)';
    hCtx.fillRect(x, y, s, s);
  }

  return makePBRSet({
    colorCanvas,
    heightCanvas,
    roughCanvas,
    aoCanvas,
    normalStrength: 4.0,
    repeatX,
    repeatY,
  });
}

export function createStoneTexture(baseHex = '#b8946e', seed = 42) {
  return createStonePBR(baseHex, seed).map;
}

// --- 5. Roof Shingles PBR ---
export function createRoofPBR(baseHex = '#5b3f2b', seed = 77, repeatX = 2, repeatY = 2) {
  const size = 256;
  const colorCanvas = makeCanvas(size, size);
  const heightCanvas = makeCanvas(size, size);
  const roughCanvas = makeCanvas(size, size);
  const aoCanvas = makeCanvas(size, size);
  const cCtx = colorCanvas.getContext('2d');
  const hCtx = heightCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');
  const aCtx = aoCanvas.getContext('2d');
  const rand = mulberry32(seed);
  const base = new THREE.Color(baseHex);
  const r0 = Math.round(base.r * 255);
  const g0 = Math.round(base.g * 255);
  const b0 = Math.round(base.b * 255);

  cCtx.fillStyle = `rgb(${Math.max(0, r0 - 20)},${Math.max(0, g0 - 20)},${Math.max(0, b0 - 18)})`;
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#242424';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#e0e0e0';
  rCtx.fillRect(0, 0, size, size);
  aCtx.fillStyle = '#888888';
  aCtx.fillRect(0, 0, size, size);

  const rows = 10;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 8;
    const colW = size / cols;
    const off = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const s = Math.floor((rand() - 0.5) * 28);
      const sx = c * colW + off + 1;
      const sy = r * rowH + 1;
      const sw = colW - 2;
      const sh = rowH - 2;

      cCtx.fillStyle = `rgb(${Math.max(0, Math.min(255, r0 + s))},${Math.max(0, Math.min(255, g0 + s))},${Math.max(0, Math.min(255, b0 + s))})`;
      cCtx.fillRect(sx, sy, sw, sh);

      // Sloped height gradient per shingle for overlapping depth
      const hg = hCtx.createLinearGradient(0, sy, 0, sy + sh);
      hg.addColorStop(0, '#787878');
      hg.addColorStop(1, '#efefef');
      hCtx.fillStyle = hg;
      hCtx.fillRect(sx, sy, sw, sh);

      const rv = 190 + Math.floor((rand() - 0.5) * 40);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(sx, sy, sw, sh);

      const ag = aCtx.createLinearGradient(0, sy, 0, sy + sh);
      ag.addColorStop(0, '#8e8e8e');
      ag.addColorStop(0.35, '#ffffff');
      ag.addColorStop(1, '#f4f4f4');
      aCtx.fillStyle = ag;
      aCtx.fillRect(sx, sy, sw, sh);
    }
  }

  return makePBRSet({
    colorCanvas,
    heightCanvas,
    roughCanvas,
    aoCanvas,
    normalStrength: 3.8,
    repeatX,
    repeatY,
  });
}

export function createRoofTexture(baseHex = '#5b3f2b', seed = 77) {
  return createRoofPBR(baseHex, seed).map;
}

// --- 6. Striped Awning Fabric PBR ---
export function createStripedAwningPBR(colorA = '#8c3728', colorB = '#e8d7b6') {
  const size = 256;
  const colorCanvas = makeCanvas(size, size);
  const heightCanvas = makeCanvas(size, size);
  const roughCanvas = makeCanvas(size, size);
  const cCtx = colorCanvas.getContext('2d');
  const hCtx = heightCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');

  const stripes = 8;
  const sw = size / stripes;
  for (let i = 0; i < stripes; i++) {
    cCtx.fillStyle = i % 2 === 0 ? colorA : colorB;
    cCtx.fillRect(i * sw, 0, sw, size);
  }
  cCtx.fillStyle = 'rgba(214, 178, 130, 0.14)';
  cCtx.fillRect(0, 0, size, size);

  // Woven canvas cross-hatch height & matte roughness
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#dcdcdc';
  rCtx.fillRect(0, 0, size, size);
  for (let i = 0; i < size; i += 4) {
    hCtx.fillStyle = i % 8 === 0 ? 'rgba(210,210,210,0.45)' : 'rgba(65,65,65,0.4)';
    hCtx.fillRect(0, i, size, 2);
    hCtx.fillStyle = i % 8 === 0 ? 'rgba(65,65,65,0.35)' : 'rgba(210,210,210,0.35)';
    hCtx.fillRect(i, 0, 2, size);
    rCtx.fillStyle = 'rgba(248,248,248,0.22)';
    rCtx.fillRect(0, i, size, 2);
  }

  return makePBRSet({
    colorCanvas,
    heightCanvas,
    roughCanvas,
    normalStrength: 1.8,
  });
}

export function createStripedAwningTexture(colorA = '#8c3728', colorB = '#e8d7b6') {
  return createStripedAwningPBR(colorA, colorB).map;
}

// --- 7. Buckskin / Suede PBR (Character Coat, Trousers, Fringes) ---
export function createBuckskinPBR(baseHex = '#c2955e', seed = 501) {
  const size = 256;
  const colorCanvas = makeCanvas(size, size);
  const heightCanvas = makeCanvas(size, size);
  const roughCanvas = makeCanvas(size, size);
  const cCtx = colorCanvas.getContext('2d');
  const hCtx = heightCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');
  const rand = mulberry32(seed);

  const base = new THREE.Color(baseHex);
  const r0 = Math.round(base.r * 255);
  const g0 = Math.round(base.g * 255);
  const b0 = Math.round(base.b * 255);

  cCtx.fillStyle = `rgb(${r0},${g0},${b0})`;
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#dedede';
  rCtx.fillRect(0, 0, size, size);

  // Soft suede blotches
  for (let i = 0; i < 60; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 14 + rand() * 34;
    const gr = cCtx.createRadialGradient(x, y, 0, x, y, rad);
    const bright = rand() > 0.5;
    gr.addColorStop(0, bright ? 'rgba(255,235,205,0.08)' : 'rgba(60,36,16,0.08)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    cCtx.fillStyle = gr;
    cCtx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }

  // Fine suede nap & micro-pores
  for (let i = 0; i < 5500; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const s = 0.8 + rand() * 1.3;
    const v = rand();
    cCtx.fillStyle = v > 0.5 ? 'rgba(255,240,210,0.07)' : 'rgba(40,24,10,0.09)';
    cCtx.fillRect(x, y, s, s);
    hCtx.fillStyle = v > 0.5 ? 'rgba(205,205,205,0.35)' : 'rgba(60,60,60,0.35)';
    hCtx.fillRect(x, y, s, s);
    rCtx.fillStyle = v > 0.5 ? 'rgba(248,248,248,0.4)' : 'rgba(198,198,198,0.35)';
    rCtx.fillRect(x, y, s, s);
  }

  return makePBRSet({
    colorCanvas,
    heightCanvas,
    roughCanvas,
    normalStrength: 1.5,
  });
}

// --- 8. Smooth / Worn Leather PBR (Boots, Belt, Holster, Hatband) ---
export function createLeatherPBR(baseHex = '#3b2314', seed = 601) {
  const size = 256;
  const colorCanvas = makeCanvas(size, size);
  const heightCanvas = makeCanvas(size, size);
  const roughCanvas = makeCanvas(size, size);
  const cCtx = colorCanvas.getContext('2d');
  const hCtx = heightCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');
  const rand = mulberry32(seed);

  const base = new THREE.Color(baseHex);
  const r0 = Math.round(base.r * 255);
  const g0 = Math.round(base.g * 255);
  const b0 = Math.round(base.b * 255);

  cCtx.fillStyle = `rgb(${r0},${g0},${b0})`;
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);
  // Worn leather has a subtle sheen (~0.55-0.75)
  rCtx.fillStyle = '#a2a2a2';
  rCtx.fillRect(0, 0, size, size);

  // Pebbled leather grain
  for (let i = 0; i < 3200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1.0 + rand() * 1.8;
    cCtx.fillStyle = rand() > 0.5 ? 'rgba(255,215,175,0.06)' : 'rgba(10,5,2,0.12)';
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();

    hCtx.fillStyle = rand() > 0.45 ? 'rgba(195,195,195,0.38)' : 'rgba(55,55,55,0.42)';
    hCtx.beginPath();
    hCtx.arc(x, y, r, 0, Math.PI * 2);
    hCtx.fill();
  }

  // Subtle crease / scuff lines (smoother where rubbed)
  for (let i = 0; i < 45; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 10 + rand() * 28;
    const ang = rand() * Math.PI * 2;
    rCtx.strokeStyle = 'rgba(120,120,120,0.4)';
    rCtx.lineWidth = 1.2;
    rCtx.beginPath();
    rCtx.moveTo(x, y);
    rCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    rCtx.stroke();
  }

  return makePBRSet({
    colorCanvas,
    heightCanvas,
    roughCanvas,
    normalStrength: 1.9,
  });
}

// --- 9. Woven Canvas / Cloth PBR (Shirt, Bandana, Wagon Cover) ---
export function createCanvasFabricPBR(baseHex = '#e6d4b3', seed = 701, repeatX = 2, repeatY = 2) {
  const size = 256;
  const colorCanvas = makeCanvas(size, size);
  const heightCanvas = makeCanvas(size, size);
  const roughCanvas = makeCanvas(size, size);
  const cCtx = colorCanvas.getContext('2d');
  const hCtx = heightCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');
  const rand = mulberry32(seed);

  cCtx.fillStyle = baseHex;
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#dedede';
  rCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 4) {
    cCtx.fillStyle = y % 8 === 0 ? 'rgba(255,250,240,0.06)' : 'rgba(30,20,10,0.06)';
    cCtx.fillRect(0, y, size, 2);
    hCtx.fillStyle = y % 8 === 0 ? 'rgba(200,200,200,0.45)' : 'rgba(65,65,65,0.42)';
    hCtx.fillRect(0, y, size, 2);
  }
  for (let x = 0; x < size; x += 4) {
    cCtx.fillStyle = x % 8 === 0 ? 'rgba(30,20,10,0.05)' : 'rgba(255,250,240,0.05)';
    cCtx.fillRect(x, 0, 2, size);
    hCtx.fillStyle = x % 8 === 0 ? 'rgba(65,65,65,0.38)' : 'rgba(200,200,200,0.38)';
    hCtx.fillRect(x, 0, 2, size);
  }
  // Subtle dust/fade variation
  for (let i = 0; i < 40; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 18 + rand() * 36;
    const g = cCtx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, 'rgba(180,145,100,0.06)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    cCtx.fillStyle = g;
    cCtx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }

  return makePBRSet({
    colorCanvas,
    heightCanvas,
    roughCanvas,
    normalStrength: 1.6,
    repeatX,
    repeatY,
  });
}

// --- 10. Stratified Desert Rock / Mesa PBR (512x512 with AO, strata, fissures & grit) ---
export function createDesertRockPBR(baseHex = '#b16d47', seed = 801, repeatX = 2, repeatY = 2) {
  const size = 512;
  const colorCanvas = makeCanvas(size, size);
  const heightCanvas = makeCanvas(size, size);
  const roughCanvas = makeCanvas(size, size);
  const aoCanvas = makeCanvas(size, size);
  const cCtx = colorCanvas.getContext('2d');
  const hCtx = heightCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');
  const aCtx = aoCanvas.getContext('2d');
  const rand = mulberry32(seed);

  const base = new THREE.Color(baseHex);
  const r0 = base.r * 255;
  const g0 = base.g * 255;
  const b0 = base.b * 255;

  const clamp255 = (v) => Math.max(0, Math.min(255, Math.round(v)));

  // Build deterministic wavy sedimentary strata profile (tileable in Y & X)
  const bandCount = 34;
  const strata = [];
  for (let i = 0; i < bandCount; i++) {
    strata.push({
      shiftR: (rand() - 0.48) * 58,
      shiftG: (rand() - 0.5) * 38,
      shiftB: (rand() - 0.52) * 28,
      height: 0.25 + rand() * 0.72,
      rough: 0.78 + rand() * 0.2,
      phase1: rand() * Math.PI * 2,
      phase2: rand() * Math.PI * 2,
      freq: 1 + Math.floor(rand() * 3),
    });
  }

  // Pixel-level seamless strata + vertical erosion + mineral grain
  const cImg = cCtx.createImageData(size, size);
  const hImg = hCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const aImg = aCtx.createImageData(size, size);
  const cd = cImg.data;
  const hd = hImg.data;
  const rd = rImg.data;
  const ad = aImg.data;

  // Vertical fracture column offsets (tileable horizontally)
  const crackCount = 14;
  const cracks = [];
  for (let i = 0; i < crackCount; i++) {
    cracks.push({
      u: rand(),
      width: 0.004 + rand() * 0.011,
      depth: 0.45 + rand() * 0.55,
      wobbleAmp: 0.006 + rand() * 0.012,
      wobbleFreq: 2 + Math.floor(rand() * 4),
      phase: rand() * Math.PI * 2,
    });
  }

  for (let py = 0; py < size; py++) {
    const v = py / size;
    const vTau = v * Math.PI * 2;
    for (let px = 0; px < size; px++) {
      const u = px / size;
      const uTau = u * Math.PI * 2;

      // Smooth seamless wave warp for sedimentary beds
      const warp =
        Math.sin(uTau * 2 + seed * 0.13) * 0.014 +
        Math.sin(uTau * 5 - 1.1 + seed * 0.07) * 0.006 +
        Math.cos(uTau * 9 + vTau) * 0.0025;

      const warpedV = ((v + warp) % 1 + 1) % 1;
      const bandPos = warpedV * bandCount;
      const bi0 = Math.floor(bandPos) % bandCount;
      const bi1 = (bi0 + 1) % bandCount;
      const bf = bandPos - Math.floor(bandPos);
      // Crisp ledge transition between rock layers
      const ledge = bf * bf * (3 - 2 * bf);

      const s0 = strata[bi0];
      const s1 = strata[bi1];

      let h = s0.height * (1 - ledge) + s1.height * ledge;
      let sr = s0.shiftR * (1 - ledge) + s1.shiftR * ledge;
      let sg = s0.shiftG * (1 - ledge) + s1.shiftG * ledge;
      let sb = s0.shiftB * (1 - ledge) + s1.shiftB * ledge;
      let rough = s0.rough * (1 - ledge) + s1.rough * ledge;
      let ao = 0.72 + 0.28 * h;

      // Horizontal crevice seam between hard & soft rock beds
      const seam = Math.exp(-Math.pow((bf - 0.5) / 0.12, 2)) * Math.abs(s0.height - s1.height);
      const seamCrevice = Math.min(1, seam * 1.45);
      h *= 1 - seamCrevice * 0.35;
      ao *= 1 - seamCrevice * 0.42;

      // Broad tonal variation across rock face (sun-baked patches vs iron-oxide desert varnish)
      const patch =
        0.5 +
        0.28 * Math.sin(uTau * 2 + Math.cos(vTau * 2) * 1.2 + seed) +
        0.22 * Math.cos(uTau * 3 - vTau * 3 + seed * 0.5);
      const varnish = Math.max(0, patch - 0.58) * 0.8;

      // Vertical erosion gullies / cliff fractures
      let crackFactor = 0;
      for (let c = 0; c < crackCount; c++) {
        const cr = cracks[c];
        const cu = cr.u + Math.sin(vTau * cr.wobbleFreq + cr.phase) * cr.wobbleAmp;
        let du = Math.abs(u - cu);
        if (du > 0.5) du = 1 - du;
        if (du < cr.width * 2.5) {
          const cf = Math.exp(-Math.pow(du / cr.width, 2)) * cr.depth;
          crackFactor = Math.max(crackFactor, cf);
        }
      }
      if (crackFactor > 0.01) {
        h *= 1 - crackFactor * 0.65;
        ao *= 1 - crackFactor * 0.62;
        rough = Math.min(1, rough + crackFactor * 0.14);
      }

      // Fine sandstone grit noise
      const nHash = Math.sin(px * 12.9898 + py * 78.233 + seed * 19.1) * 43758.5453;
      const grit = (nHash - Math.floor(nHash)) - 0.5;
      h = Math.max(0, Math.min(1, h + grit * 0.14));
      rough = Math.max(0.55, Math.min(1, rough + grit * 0.1));

      const darken = (1 - crackFactor * 0.42) * (1 - varnish * 0.24) * (1 - seamCrevice * 0.22);
      const rCol = (r0 + sr + grit * 26) * darken;
      const gCol = (g0 + sg + grit * 20) * darken * (1 - varnish * 0.08);
      const bCol = (b0 + sb + grit * 16) * darken;

      const idx = (py * size + px) * 4;
      cd[idx] = clamp255(rCol);
      cd[idx + 1] = clamp255(gCol);
      cd[idx + 2] = clamp255(bCol);
      cd[idx + 3] = 255;

      const hv = clamp255(h * 255);
      hd[idx] = hv;
      hd[idx + 1] = hv;
      hd[idx + 2] = hv;
      hd[idx + 3] = 255;

      const rv = clamp255(rough * 255);
      rd[idx] = rv;
      rd[idx + 1] = rv;
      rd[idx + 2] = rv;
      rd[idx + 3] = 255;

      const av = clamp255(Math.max(0, Math.min(1, ao)) * 255);
      ad[idx] = av;
      ad[idx + 1] = av;
      ad[idx + 2] = av;
      ad[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  aCtx.putImageData(aImg, 0, 0);

  // Add subtle darker water-runoff streaks down cliff walls
  for (let i = 0; i < 42; i++) {
    const sx = rand() * size;
    const sw = 2 + rand() * 8;
    const grad = cCtx.createLinearGradient(sx, 0, sx, size * (0.4 + rand() * 0.55));
    grad.addColorStop(0, `rgba(42, 22, 14, ${0.08 + rand() * 0.14})`);
    grad.addColorStop(1, 'rgba(42, 22, 14, 0)');
    cCtx.fillStyle = grad;
    cCtx.fillRect(sx - sw / 2, 0, sw, size);
  }

  return makePBRSet({
    colorCanvas,
    heightCanvas,
    roughCanvas,
    aoCanvas,
    normalStrength: 4.8,
    repeatX,
    repeatY,
  });
}

// --- 11. Saguaro Cactus Pleated Skin PBR (512x512 with ribs, waxy sheen & spines) ---
export function createCactusPBR(seed = 851) {
  const size = 512;
  const colorCanvas = makeCanvas(size, size);
  const heightCanvas = makeCanvas(size, size);
  const roughCanvas = makeCanvas(size, size);
  const cCtx = colorCanvas.getContext('2d');
  const hCtx = heightCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');
  const rand = mulberry32(seed);

  // Neutral bright base so InstancedMesh instanceColor tints olive-green naturally
  cCtx.fillStyle = '#e5e5e5';
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#b4b4b4';
  rCtx.fillRect(0, 0, size, size);

  const ribs = 14;
  const rw = size / ribs;
  for (let i = 0; i < ribs; i++) {
    const x0 = i * rw;
    const cg = cCtx.createLinearGradient(x0, 0, x0 + rw, 0);
    cg.addColorStop(0.0, '#9e9e9e');
    cg.addColorStop(0.22, '#dcdcdc');
    cg.addColorStop(0.5, '#f8f8f8');
    cg.addColorStop(0.78, '#dcdcdc');
    cg.addColorStop(1.0, '#9e9e9e');
    cCtx.fillStyle = cg;
    cCtx.fillRect(x0, 0, rw, size);

    const hg = hCtx.createLinearGradient(x0, 0, x0 + rw, 0);
    hg.addColorStop(0.0, '#1e1e1e');
    hg.addColorStop(0.28, '#a0a0a0');
    hg.addColorStop(0.5, '#f5f5f5');
    hg.addColorStop(0.72, '#a0a0a0');
    hg.addColorStop(1.0, '#1e1e1e');
    hCtx.fillStyle = hg;
    hCtx.fillRect(x0, 0, rw, size);

    // Waxy crests are slightly smoother than dusty valleys
    const rg = rCtx.createLinearGradient(x0, 0, x0 + rw, 0);
    rg.addColorStop(0.0, '#e6e6e6');
    rg.addColorStop(0.5, '#969696');
    rg.addColorStop(1.0, '#e6e6e6');
    rCtx.fillStyle = rg;
    rCtx.fillRect(x0, 0, rw, size);
  }

  // Organic dusty skin mottling
  for (let i = 0; i < 1600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 1 + rand() * 3.5;
    cCtx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(80,74,58,0.12)';
    cCtx.beginPath();
    cCtx.arc(x, y, rad, 0, Math.PI * 2);
    cCtx.fill();
  }

  // Subtle sun-bleached corking / woody bark near base of cactus
  const baseGrad = cCtx.createLinearGradient(0, size * 0.82, 0, size);
  baseGrad.addColorStop(0, 'rgba(155, 132, 92, 0.0)');
  baseGrad.addColorStop(1, 'rgba(155, 132, 92, 0.42)');
  cCtx.fillStyle = baseGrad;
  cCtx.fillRect(0, size * 0.82, size, size * 0.18);

  // Detailed areole cushions & radiating pale-gold spine needles along every rib crest
  for (let i = 0; i < ribs; i++) {
    const cx = i * rw + rw * 0.5;
    for (let y = 16; y < size; y += 26) {
      const sy = y + (rand() - 0.5) * 4;
      // Radiating tiny spines
      cCtx.strokeStyle = 'rgba(255, 246, 214, 0.85)';
      cCtx.lineWidth = 0.8;
      for (let s = 0; s < 5; s++) {
        const ang = (s / 5) * Math.PI * 2 + rand() * 0.5;
        const len = 3.5 + rand() * 4.5;
        cCtx.beginPath();
        cCtx.moveTo(cx, sy);
        cCtx.lineTo(cx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
        cCtx.stroke();
      }
      // Fuzzy cream areole tuft
      cCtx.fillStyle = 'rgba(248, 238, 204, 0.92)';
      cCtx.beginPath();
      cCtx.arc(cx, sy, 2.0, 0, Math.PI * 2);
      cCtx.fill();
      hCtx.fillStyle = '#ffffff';
      hCtx.beginPath();
      hCtx.arc(cx, sy, 2.2, 0, Math.PI * 2);
      hCtx.fill();
    }
  }

  return makePBRSet({
    colorCanvas,
    heightCanvas,
    roughCanvas,
    normalStrength: 3.6,
  });
}

// --- 12. Brushed Metal PBR (Brass, Iron, Steel) ---
export function createMetalPBR(baseHex = '#d9a74a', seed = 901, minRough = 0.25, maxRough = 0.55) {
  const size = 256;
  const colorCanvas = makeCanvas(size, size);
  const heightCanvas = makeCanvas(size, size);
  const roughCanvas = makeCanvas(size, size);
  const cCtx = colorCanvas.getContext('2d');
  const hCtx = heightCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');
  const rand = mulberry32(seed);

  cCtx.fillStyle = baseHex;
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);

  const midR = Math.round(((minRough + maxRough) * 0.5) * 255);
  rCtx.fillStyle = `rgb(${midR},${midR},${midR})`;
  rCtx.fillRect(0, 0, size, size);

  // Fine horizontal brushed streaks & micro-scratches
  for (let i = 0; i < 420; i++) {
    const y = rand() * size;
    const isBright = rand() > 0.5;
    cCtx.strokeStyle = isBright ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.07)';
    cCtx.lineWidth = 0.7 + rand() * 1.1;
    cCtx.beginPath();
    cCtx.moveTo(0, y);
    cCtx.lineTo(size, y + (rand() - 0.5) * 2);
    cCtx.stroke();

    hCtx.strokeStyle = isBright ? 'rgba(180,180,180,0.3)' : 'rgba(85,85,85,0.3)';
    hCtx.lineWidth = 1;
    hCtx.beginPath();
    hCtx.moveTo(0, y);
    hCtx.lineTo(size, y);
    hCtx.stroke();

    const rv = Math.round((minRough + rand() * (maxRough - minRough)) * 255);
    rCtx.strokeStyle = `rgba(${rv},${rv},${rv},0.65)`;
    rCtx.lineWidth = 1 + rand() * 1.5;
    rCtx.beginPath();
    rCtx.moveTo(0, y);
    rCtx.lineTo(size, y);
    rCtx.stroke();
  }

  return makePBRSet({
    colorCanvas,
    heightCanvas,
    roughCanvas,
    normalStrength: 0.9,
  });
}

// --- 13. Realistic Skin PBR (subtle pores, warm sun-tanned tone) ---
export function createSkinPBR(baseHex = '#cfa07b', seed = 950) {
  const size = 256;
  const colorCanvas = makeCanvas(size, size);
  const heightCanvas = makeCanvas(size, size);
  const roughCanvas = makeCanvas(size, size);
  const cCtx = colorCanvas.getContext('2d');
  const hCtx = heightCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');
  const rand = mulberry32(seed);

  const base = new THREE.Color(baseHex);
  const r0 = Math.round(base.r * 255);
  const g0 = Math.round(base.g * 255);
  const b0 = Math.round(base.b * 255);

  cCtx.fillStyle = `rgb(${r0},${g0},${b0})`;
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);
  // Natural skin oil/sheen sits around roughness 0.58-0.76
  rCtx.fillStyle = '#aeaeae';
  rCtx.fillRect(0, 0, size, size);

  // Subtle warm subsurface-like blotches (blood flow variation)
  for (let i = 0; i < 48; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 16 + rand() * 32;
    const g = cCtx.createRadialGradient(x, y, 0, x, y, rad);
    const warm = rand() > 0.45;
    g.addColorStop(0, warm ? 'rgba(195, 110, 82, 0.06)' : 'rgba(232, 198, 165, 0.06)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    cCtx.fillStyle = g;
    cCtx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }

  // Fine skin pores & micro-texture
  for (let i = 0; i < 4500; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const s = 0.7 + rand() * 1.1;
    const bright = rand() > 0.55;
    cCtx.fillStyle = bright ? 'rgba(255,232,210,0.04)' : 'rgba(95,55,35,0.05)';
    cCtx.fillRect(x, y, s, s);
    hCtx.fillStyle = bright ? 'rgba(175,175,175,0.28)' : 'rgba(95,95,95,0.3)';
    hCtx.fillRect(x, y, s, s);
    rCtx.fillStyle = bright ? 'rgba(155,155,155,0.28)' : 'rgba(205,205,205,0.28)';
    rCtx.fillRect(x, y, s, s);
  }

  return makePBRSet({
    colorCanvas,
    heightCanvas,
    roughCanvas,
    normalStrength: 0.75,
  });
}

// --- 14. Directional Hair & Beard Strand PBR ---
export function createHairPBR(baseHex = '#3a2517', seed = 960) {
  const size = 256;
  const colorCanvas = makeCanvas(size, size);
  const heightCanvas = makeCanvas(size, size);
  const roughCanvas = makeCanvas(size, size);
  const cCtx = colorCanvas.getContext('2d');
  const hCtx = heightCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');
  const rand = mulberry32(seed);

  const base = new THREE.Color(baseHex);
  const r0 = Math.round(base.r * 255);
  const g0 = Math.round(base.g * 255);
  const b0 = Math.round(base.b * 255);

  cCtx.fillStyle = `rgb(${r0},${g0},${b0})`;
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#9c9c9c';
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 650; i++) {
    const x = rand() * size;
    const shift = Math.floor((rand() - 0.45) * 42);
    cCtx.strokeStyle = `rgba(${Math.max(0, Math.min(255, r0 + shift))},${Math.max(0, Math.min(255, g0 + Math.floor(shift * 0.85)))},${Math.max(0, Math.min(255, b0 + Math.floor(shift * 0.7)))},0.65)`;
    cCtx.lineWidth = 0.9 + rand() * 1.6;
    cCtx.beginPath();
    cCtx.moveTo(x, 0);
    cCtx.bezierCurveTo(x + (rand() - 0.5) * 14, size * 0.35, x + (rand() - 0.5) * 14, size * 0.7, x + (rand() - 0.5) * 8, size);
    cCtx.stroke();

    const hv = 65 + Math.floor(rand() * 155);
    hCtx.strokeStyle = `rgba(${hv},${hv},${hv},0.55)`;
    hCtx.lineWidth = 1.0 + rand() * 1.2;
    hCtx.beginPath();
    hCtx.moveTo(x, 0);
    hCtx.lineTo(x + (rand() - 0.5) * 8, size);
    hCtx.stroke();

    const rv = 115 + Math.floor(rand() * 95);
    rCtx.strokeStyle = `rgba(${rv},${rv},${rv},0.5)`;
    rCtx.lineWidth = 1.0;
    rCtx.beginPath();
    rCtx.moveTo(x, 0);
    rCtx.lineTo(x + (rand() - 0.5) * 6, size);
    rCtx.stroke();
  }

  return makePBRSet({
    colorCanvas,
    heightCanvas,
    roughCanvas,
    normalStrength: 1.8,
  });
}

// --- 15. Realistic Eye Texture ---
export function createEyeTexture(irisHex = '#4f6f7f') {
  const size = 128;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  // Off-white sclera with subtle outer shadow
  const sclera = ctx.createRadialGradient(cx, cy, size * 0.16, cx, cy, size * 0.52);
  sclera.addColorStop(0, '#f4efe8');
  sclera.addColorStop(0.72, '#e8dfd5');
  sclera.addColorStop(1, '#c8afa0');
  ctx.fillStyle = sclera;
  ctx.fillRect(0, 0, size, size);

  // Limbal ring + iris
  ctx.fillStyle = '#1f2b30';
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.24, 0, Math.PI * 2);
  ctx.fill();

  const iris = ctx.createRadialGradient(cx, cy, size * 0.06, cx, cy, size * 0.22);
  iris.addColorStop(0, '#96a88a');
  iris.addColorStop(0.45, irisHex);
  iris.addColorStop(1, '#263842');
  ctx.fillStyle = iris;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.215, 0, Math.PI * 2);
  ctx.fill();

  // Radial iris fibers
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * size * 0.09, cy + Math.sin(a) * size * 0.09);
    ctx.lineTo(cx + Math.cos(a) * size * 0.21, cy + Math.sin(a) * size * 0.21);
    ctx.stroke();
  }

  // Pupil
  ctx.fillStyle = '#090909';
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.095, 0, Math.PI * 2);
  ctx.fill();

  // Catchlight glint
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(cx - size * 0.06, cy - size * 0.06, size * 0.032, 0, Math.PI * 2);
  ctx.fill();

  return finalizeTexture(canvas, { isColor: true, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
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

// =========================================================================
// Detailed Green-Region, Forest, Alpine Granite & Water Ripple PBR Textures
// =========================================================================

// --- 1. Lush Meadow Grass PBR (512x512: turf soil, criss-crossing blades, clover & dew roughness) ---
export function createMeadowGrassPBR(seed = 1101, repeatX = 1, repeatY = 1) {
  const size = 512;
  const colorCanvas = makeCanvas(size, size);
  const heightCanvas = makeCanvas(size, size);
  const roughCanvas = makeCanvas(size, size);
  const aoCanvas = makeCanvas(size, size);
  const cCtx = colorCanvas.getContext('2d');
  const hCtx = heightCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');
  const aCtx = aoCanvas.getContext('2d');
  const rand = mulberry32(seed);

  // Neutral-bright turf base (vertex colors also modulate meadow vs dry transition)
  cCtx.fillStyle = '#6f8e56';
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#5c5c5c';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d4d4d4';
  rCtx.fillRect(0, 0, size, size);
  aCtx.fillStyle = '#b4b4b4';
  aCtx.fillRect(0, 0, size, size);

  // Soft mossy/soil patches for organic ground breakup
  for (let i = 0; i < 220; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 14 + rand() * 44;
    const isDark = rand() > 0.45;
    const c = isDark ? 'rgba(66, 86, 46, 0.24)' : 'rgba(132, 162, 86, 0.22)';
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        cCtx.fillStyle = c;
        cCtx.beginPath();
        cCtx.arc(x + ox, y + oy, rad, 0, Math.PI * 2);
        cCtx.fill();
        hCtx.fillStyle = isDark ? 'rgba(40,40,40,0.18)' : 'rgba(128,128,128,0.18)';
        hCtx.beginPath();
        hCtx.arc(x + ox, y + oy, rad * 0.85, 0, Math.PI * 2);
        hCtx.fill();
        aCtx.fillStyle = isDark ? 'rgba(85,85,85,0.22)' : 'rgba(220,220,220,0.15)';
        aCtx.beginPath();
        aCtx.arc(x + ox, y + oy, rad * 0.7, 0, Math.PI * 2);
        aCtx.fill();
      }
    }
  }

  // Dense overlapping grass blades with shadow root & sunlit tip
  const bladeColors = ['#7c9e59', '#92b462', '#648544', '#a5be6a', '#56753b', '#87a85d'];
  for (let i = 0; i < 4800; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 7 + rand() * 17;
    const ang = rand() * Math.PI * 2;
    const dx = Math.cos(ang) * len;
    const dy = Math.sin(ang) * len;
    const col = bladeColors[Math.floor(rand() * bladeColors.length)];
    const w = 0.9 + rand() * 1.4;
    const hVal = Math.round(115 + rand() * 135);
    const rVal = Math.round(175 + rand() * 68);

    const drawBlade = (ox, oy) => {
      cCtx.strokeStyle = col;
      cCtx.lineWidth = w;
      cCtx.beginPath();
      cCtx.moveTo(x + ox, y + oy);
      cCtx.lineTo(x + ox + dx, y + oy + dy);
      cCtx.stroke();

      hCtx.strokeStyle = `rgb(${hVal},${hVal},${hVal})`;
      hCtx.lineWidth = w;
      hCtx.beginPath();
      hCtx.moveTo(x + ox, y + oy);
      hCtx.lineTo(x + ox + dx, y + oy + dy);
      hCtx.stroke();

      rCtx.strokeStyle = `rgb(${rVal},${rVal},${rVal})`;
      rCtx.lineWidth = w;
      rCtx.beginPath();
      rCtx.moveTo(x + ox, y + oy);
      rCtx.lineTo(x + ox + dx, y + oy + dy);
      rCtx.stroke();
    };
    drawBlade(0, 0);
    if (x < 20) drawBlade(size, 0);
    if (x > size - 20) drawBlade(-size, 0);
    if (y < 20) drawBlade(0, size);
    if (y > size - 20) drawBlade(0, -size);
  }

  // Tiny scattered clover dots & dry thatch specks
  for (let i = 0; i < 650; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 1.0 + rand() * 2.2;
    cCtx.fillStyle = rand() > 0.25 ? 'rgba(90, 126, 56, 0.72)' : 'rgba(182, 174, 112, 0.55)';
    cCtx.beginPath();
    cCtx.arc(x, y, rad, 0, Math.PI * 2);
    cCtx.fill();
  }

  return makePBRSet({ colorCanvas, heightCanvas, roughCanvas, aoCanvas, normalStrength: 2.8, repeatX, repeatY });
}

// --- 2. Dense Forest Floor PBR (512x512: humus, fallen pine needles, twigs & damp moss) ---
export function createForestFloorPBR(seed = 1111, repeatX = 1, repeatY = 1) {
  const size = 512;
  const colorCanvas = makeCanvas(size, size);
  const heightCanvas = makeCanvas(size, size);
  const roughCanvas = makeCanvas(size, size);
  const aoCanvas = makeCanvas(size, size);
  const cCtx = colorCanvas.getContext('2d');
  const hCtx = heightCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');
  const aCtx = aoCanvas.getContext('2d');
  const rand = mulberry32(seed);

  cCtx.fillStyle = '#474331';
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#525252';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#c8c8c8';
  rCtx.fillRect(0, 0, size, size);
  aCtx.fillStyle = '#9a9a9a';
  aCtx.fillRect(0, 0, size, size);

  // Damp humus & velvet moss patches
  for (let i = 0; i < 200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 16 + rand() * 48;
    const moss = rand() > 0.42;
    const col = moss ? 'rgba(62, 92, 46, 0.34)' : 'rgba(54, 40, 28, 0.32)';
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        cCtx.fillStyle = col;
        cCtx.beginPath();
        cCtx.arc(x + ox, y + oy, rad, 0, Math.PI * 2);
        cCtx.fill();
        rCtx.fillStyle = moss ? 'rgba(218,218,218,0.28)' : 'rgba(155,155,155,0.26)';
        rCtx.beginPath();
        rCtx.arc(x + ox, y + oy, rad * 0.85, 0, Math.PI * 2);
        rCtx.fill();
        aCtx.fillStyle = moss ? 'rgba(180,180,180,0.2)' : 'rgba(72,72,72,0.28)';
        aCtx.beginPath();
        aCtx.arc(x + ox, y + oy, rad * 0.75, 0, Math.PI * 2);
        aCtx.fill();
      }
    }
  }

  // Thousands of fallen pine needles & rusty bark chips
  const needleCols = ['#7e5838', '#966b43', '#61462e', '#a97b4c', '#535e36', '#6b7540'];
  for (let i = 0; i < 5200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 5 + rand() * 14;
    const ang = rand() * Math.PI * 2;
    const dx = Math.cos(ang) * len;
    const dy = Math.sin(ang) * len;
    const hVal = Math.round(90 + rand() * 140);
    cCtx.strokeStyle = needleCols[Math.floor(rand() * needleCols.length)];
    cCtx.lineWidth = 0.8 + rand() * 1.1;
    cCtx.beginPath();
    cCtx.moveTo(x, y);
    cCtx.lineTo(x + dx, y + dy);
    cCtx.stroke();
    hCtx.strokeStyle = `rgb(${hVal},${hVal},${hVal})`;
    hCtx.lineWidth = 1.1;
    hCtx.beginPath();
    hCtx.moveTo(x, y);
    hCtx.lineTo(x + dx, y + dy);
    hCtx.stroke();
  }

  // Small dark twigs
  for (let i = 0; i < 120; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 14 + rand() * 34;
    const ang = rand() * Math.PI * 2;
    cCtx.strokeStyle = 'rgba(46, 33, 22, 0.85)';
    cCtx.lineWidth = 1.8 + rand() * 2.0;
    cCtx.beginPath();
    cCtx.moveTo(x, y);
    cCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    cCtx.stroke();
    hCtx.strokeStyle = 'rgb(210,210,210)';
    hCtx.lineWidth = 2.4;
    hCtx.beginPath();
    hCtx.moveTo(x, y);
    hCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    hCtx.stroke();
  }

  return makePBRSet({ colorCanvas, heightCanvas, roughCanvas, aoCanvas, normalStrength: 3.1, repeatX, repeatY });
}

// --- 3. Alpine Granite PBR (512x512: fractured slate rock, cracks, mica flecks & alpine lichen) ---
export function createAlpineGranitePBR(seed = 1121, repeatX = 1, repeatY = 1) {
  const size = 512;
  const colorCanvas = makeCanvas(size, size);
  const heightCanvas = makeCanvas(size, size);
  const roughCanvas = makeCanvas(size, size);
  const aoCanvas = makeCanvas(size, size);
  const cCtx = colorCanvas.getContext('2d');
  const hCtx = heightCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');
  const aCtx = aoCanvas.getContext('2d');
  const rand = mulberry32(seed);

  cCtx.fillStyle = '#7e868c';
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d8d8d8';
  rCtx.fillRect(0, 0, size, size);
  aCtx.fillStyle = '#d0d0d0';
  aCtx.fillRect(0, 0, size, size);

  // Faceted granite plates & sedimentary ledges
  for (let i = 0; i < 240; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 22 + rand() * 88;
    const h = 14 + rand() * 54;
    const shade = Math.round(92 + rand() * 84);
    const blueBoost = Math.round(4 + rand() * 10);
    const hVal = Math.round(65 + rand() * 165);
    cCtx.save();
    cCtx.translate(x, y);
    cCtx.rotate((rand() - 0.5) * 0.65);
    cCtx.fillStyle = `rgba(${shade},${shade + 4},${shade + blueBoost},0.38)`;
    cCtx.fillRect(-w / 2, -h / 2, w, h);
    cCtx.restore();

    hCtx.save();
    hCtx.translate(x, y);
    hCtx.rotate((rand() - 0.5) * 0.65);
    hCtx.fillStyle = `rgba(${hVal},${hVal},${hVal},0.36)`;
    hCtx.fillRect(-w / 2, -h / 2, w, h);
    hCtx.restore();
  }

  // Deep sharp rock fractures & vertical cleavage lines
  for (let i = 0; i < 95; i++) {
    let x = rand() * size;
    let y = rand() * size;
    const segs = 4 + Math.floor(rand() * 7);
    const ang = rand() * Math.PI * 2;
    cCtx.strokeStyle = 'rgba(42, 48, 54, 0.72)';
    cCtx.lineWidth = 1.2 + rand() * 2.4;
    hCtx.strokeStyle = 'rgba(18, 18, 18, 0.85)';
    hCtx.lineWidth = 1.8 + rand() * 2.8;
    aCtx.strokeStyle = 'rgba(45, 45, 45, 0.82)';
    aCtx.lineWidth = 2.6 + rand() * 3.0;
    cCtx.beginPath(); hCtx.beginPath(); aCtx.beginPath();
    cCtx.moveTo(x, y); hCtx.moveTo(x, y); aCtx.moveTo(x, y);
    for (let s = 0; s < segs; s++) {
      x += Math.cos(ang + (rand() - 0.5) * 0.9) * (10 + rand() * 24);
      y += Math.sin(ang + (rand() - 0.5) * 0.9) * (10 + rand() * 24);
      cCtx.lineTo(x, y); hCtx.lineTo(x, y); aCtx.lineTo(x, y);
    }
    cCtx.stroke(); hCtx.stroke(); aCtx.stroke();
  }

  // Pale green-yellow alpine lichen patches & crystalline mica flecks
  for (let i = 0; i < 110; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 4 + rand() * 14;
    cCtx.fillStyle = rand() > 0.35 ? 'rgba(122, 138, 102, 0.24)' : 'rgba(156, 168, 178, 0.22)';
    cCtx.beginPath();
    cCtx.arc(x, y, rad, 0, Math.PI * 2);
    cCtx.fill();
  }
  for (let i = 0; i < 2400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const isBright = rand() > 0.65;
    cCtx.fillStyle = isBright ? 'rgba(220, 228, 236, 0.45)' : 'rgba(45, 50, 56, 0.45)';
    cCtx.fillRect(x, y, 1.8, 1.8);
    if (isBright) {
      rCtx.fillStyle = 'rgba(110, 110, 110, 0.6)';
      rCtx.fillRect(x, y, 2, 2);
    }
  }

  return makePBRSet({ colorCanvas, heightCanvas, roughCanvas, aoCanvas, normalStrength: 3.6, repeatX, repeatY });
}

// --- 4. Furrowed Tree Bark PBR (512x512: vertical bark plates, fissures & moss accents) ---
export function createTreeBarkPBR(seed = 1131, repeatX = 1, repeatY = 2) {
  const size = 512;
  const colorCanvas = makeCanvas(size, size);
  const heightCanvas = makeCanvas(size, size);
  const roughCanvas = makeCanvas(size, size);
  const aoCanvas = makeCanvas(size, size);
  const cCtx = colorCanvas.getContext('2d');
  const hCtx = heightCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');
  const aCtx = aoCanvas.getContext('2d');
  const rand = mulberry32(seed);

  cCtx.fillStyle = '#4e392a';
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#5a5a5a';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#dfdfdf';
  rCtx.fillRect(0, 0, size, size);
  aCtx.fillStyle = '#909090';
  aCtx.fillRect(0, 0, size, size);

  // Vertical bark ridges & dark fissures
  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 4 + rand() * 14;
    const h = 38 + rand() * 120;
    const ridge = rand() > 0.36;
    if (ridge) {
      const l = 74 + Math.round(rand() * 34);
      cCtx.fillStyle = `rgba(${l + 14},${l - 4},${l - 18},0.55)`;
      hCtx.fillStyle = `rgba(${150 + Math.round(rand() * 90)},${150 + Math.round(rand() * 90)},${150 + Math.round(rand() * 90)},0.65)`;
      aCtx.fillStyle = 'rgba(225,225,225,0.45)';
    } else {
      cCtx.fillStyle = 'rgba(30, 20, 13, 0.72)';
      hCtx.fillStyle = 'rgba(20, 20, 20, 0.85)';
      aCtx.fillStyle = 'rgba(35, 35, 35, 0.82)';
    }
    for (const oy of [-size, 0, size]) {
      cCtx.fillRect(x, y + oy, w, h);
      hCtx.fillRect(x, y + oy, w, h);
      aCtx.fillRect(x, y + oy, w, h);
    }
  }

  // Subtle green moss clinging inside lower bark crevices
  for (let i = 0; i < 75; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 6 + rand() * 18;
    cCtx.fillStyle = 'rgba(72, 102, 52, 0.28)';
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();
  }

  return makePBRSet({ colorCanvas, heightCanvas, roughCanvas, aoCanvas, normalStrength: 3.4, repeatX, repeatY });
}

// --- 5. Conifer Pine Needle Foliage PBR (512x512: radiating spruce needle sprays) ---
export function createPineFoliagePBR(seed = 1141, repeatX = 2, repeatY = 2) {
  const size = 512;
  const colorCanvas = makeCanvas(size, size);
  const heightCanvas = makeCanvas(size, size);
  const roughCanvas = makeCanvas(size, size);
  const aoCanvas = makeCanvas(size, size);
  const cCtx = colorCanvas.getContext('2d');
  const hCtx = heightCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');
  const aCtx = aoCanvas.getContext('2d');
  const rand = mulberry32(seed);

  cCtx.fillStyle = '#385c34';
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#404040';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d0d0d0';
  rCtx.fillRect(0, 0, size, size);
  aCtx.fillStyle = '#888888';
  aCtx.fillRect(0, 0, size, size);

  const cols = ['#568049', '#6c9658', '#426a3b', '#80aa68', '#33572f'];
  for (let cluster = 0; cluster < 420; cluster++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const sprays = 8 + Math.floor(rand() * 6);
    const col = cols[Math.floor(rand() * cols.length)];
    const hVal = Math.round(115 + rand() * 130);
    const rVal = Math.round(165 + rand() * 65);
    const aVal = Math.round(135 + rand() * 110);
    for (let s = 0; s < sprays; s++) {
      const ang = (s / sprays) * Math.PI * 2 + (rand() - 0.5) * 0.4;
      const len = 10 + rand() * 20;
      cCtx.strokeStyle = col;
      cCtx.lineWidth = 2.0 + rand() * 1.4;
      cCtx.beginPath();
      cCtx.moveTo(cx, cy);
      cCtx.lineTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len);
      cCtx.stroke();

      hCtx.strokeStyle = `rgb(${hVal},${hVal},${hVal})`;
      hCtx.lineWidth = 2.2;
      hCtx.beginPath();
      hCtx.moveTo(cx, cy);
      hCtx.lineTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len);
      hCtx.stroke();

      rCtx.strokeStyle = `rgb(${rVal},${rVal},${rVal})`;
      rCtx.lineWidth = 2.0;
      rCtx.beginPath();
      rCtx.moveTo(cx, cy);
      rCtx.lineTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len);
      rCtx.stroke();

      aCtx.strokeStyle = `rgb(${aVal},${aVal},${aVal})`;
      aCtx.lineWidth = 2.4;
      aCtx.beginPath();
      aCtx.moveTo(cx, cy);
      aCtx.lineTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len);
      aCtx.stroke();
    }
  }

  return makePBRSet({ colorCanvas, heightCanvas, roughCanvas, aoCanvas, normalStrength: 3.0, repeatX, repeatY });
}

// --- 6. Broadleaf Canopy PBR (512x512: overlapping leaves, veins & sunlit depth) ---
export function createLeafCanopyPBR(seed = 1151, repeatX = 2, repeatY = 2) {
  const size = 512;
  const colorCanvas = makeCanvas(size, size);
  const heightCanvas = makeCanvas(size, size);
  const roughCanvas = makeCanvas(size, size);
  const aoCanvas = makeCanvas(size, size);
  const cCtx = colorCanvas.getContext('2d');
  const hCtx = heightCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');
  const aCtx = aoCanvas.getContext('2d');
  const rand = mulberry32(seed);

  cCtx.fillStyle = '#52783e';
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#484848';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#c8c8c8';
  rCtx.fillRect(0, 0, size, size);
  aCtx.fillStyle = '#909090';
  aCtx.fillRect(0, 0, size, size);

  const leafCols = ['#8bb565', '#76a054', '#9ec470', '#638b46', '#adc979', '#567c3d'];
  for (let i = 0; i < 1400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rx = 6 + rand() * 11;
    const ry = rx * (0.48 + rand() * 0.25);
    const ang = rand() * Math.PI * 2;
    const hVal = Math.round(95 + rand() * 155);
    const rVal = Math.round(145 + rand() * 80);
    const aVal = Math.round(125 + rand() * 125);

    cCtx.save();
    cCtx.translate(x, y);
    cCtx.rotate(ang);
    cCtx.fillStyle = leafCols[Math.floor(rand() * leafCols.length)];
    cCtx.beginPath();
    cCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    cCtx.fill();
    cCtx.strokeStyle = 'rgba(42, 62, 28, 0.35)';
    cCtx.lineWidth = 0.8;
    cCtx.beginPath();
    cCtx.moveTo(-rx * 0.75, 0);
    cCtx.lineTo(rx * 0.75, 0);
    cCtx.stroke();
    cCtx.restore();

    hCtx.save();
    hCtx.translate(x, y);
    hCtx.rotate(ang);
    hCtx.fillStyle = `rgb(${hVal},${hVal},${hVal})`;
    hCtx.beginPath();
    hCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    hCtx.fill();
    hCtx.restore();

    rCtx.save();
    rCtx.translate(x, y);
    rCtx.rotate(ang);
    rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
    rCtx.beginPath();
    rCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    rCtx.fill();
    rCtx.restore();

    aCtx.save();
    aCtx.translate(x, y);
    aCtx.rotate(ang);
    aCtx.fillStyle = `rgb(${aVal},${aVal},${aVal})`;
    aCtx.beginPath();
    aCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    aCtx.fill();
    aCtx.restore();
  }

  return makePBRSet({ colorCanvas, heightCanvas, roughCanvas, aoCanvas, normalStrength: 2.8, repeatX, repeatY });
}

// --- 7. Animated Water Ripple Normal Map (512x512 seamless) ---
export function createWaterRippleNormal(seed = 1161, repeatX = 24, repeatY = 24) {
  const size = 512;
  const hCanvas = makeCanvas(size, size);
  const hCtx = hCanvas.getContext('2d');
  const img = hCtx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    const v = (y / size) * Math.PI * 2;
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const w1 = Math.sin(u * 4 + v * 2 + seed) * 0.35;
      const w2 = Math.cos(u * 3 - v * 5 + 1.2) * 0.25;
      const w3 = Math.sin(u * 9 + v * 7 - 0.7) * 0.18;
      const w4 = Math.cos(u * 13 - v * 11 + 2.1) * 0.12;
      const w5 = Math.sin(u * 17 + v * 15) * 0.1;
      const h = Math.round(THREE.MathUtils.clamp(0.5 + (w1 + w2 + w3 + w4 + w5) * 0.36, 0, 1) * 255);
      const idx = (y * size + x) * 4;
      d[idx] = h; d[idx + 1] = h; d[idx + 2] = h; d[idx + 3] = 255;
    }
  }
  hCtx.putImageData(img, 0, 0);
  const normalCanvas = heightCanvasToNormalCanvas(hCanvas, 2.2, true);
  return finalizeTexture(normalCanvas, { isColor: false, repeatX, repeatY });
}
