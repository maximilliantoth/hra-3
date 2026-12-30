/**
 * Interactive Western Minimap & Full-Screen World Map
 * - Pre-renders topographic parchment terrain from real world elevation & mesas
 * - Circular corner minimap (click or press M to expand)
 * - Full-screen cartographic map with landmark icons, hover info & click waypoint
 */
export function createWorldMap({ mapData, locations, getTerrainHeight }) {
  const WORLD_RADIUS = mapData.worldLimit || 215;
  const WORLD_SPAN = WORLD_RADIUS * 2;
  const BASE_SIZE = 560; // offscreen parchment terrain texture

  let isOpen = false;
  let waypoint = null; // { x, z, label }
  let hoveredLandmark = null;

  // --- DOM Construction ---
  const miniWrap = document.createElement('div');
  miniWrap.id = 'minimap-wrap';
  miniWrap.className = 'minimap-wrap';
  miniWrap.title = 'Otvoriť mapu sveta (M)';
  miniWrap.innerHTML = `
    <canvas id="minimap-canvas" width="336" height="336"></canvas>
    <div class="minimap-cardinal n">S</div>
    <div class="minimap-cardinal s">J</div>
    <div class="minimap-cardinal e">V</div>
    <div class="minimap-cardinal w">Z</div>
    <div class="minimap-hint"><kbd>M</kbd></div>
  `;
  document.body.appendChild(miniWrap);

  const miniCanvas = miniWrap.querySelector('#minimap-canvas');
  const miniCtx = miniCanvas.getContext('2d');

  const fullOverlay = document.createElement('div');
  fullOverlay.id = 'world-map-overlay';
  fullOverlay.className = 'world-map-overlay hidden';
  fullOverlay.innerHTML = `
    <div class="world-map-frame">
      <div class="world-map-header">
        <div>
          <div class="world-map-title">Mapa Západného Údolia</div>
          <div id="world-map-status" class="world-map-status">Klikni na mapu pre nastavenie bodu trasy</div>
        </div>
        <button id="world-map-close" class="world-map-close" title="Zavrieť (M / Esc)">✕</button>
      </div>
      <div class="world-map-canvas-wrap">
        <canvas id="world-map-canvas" width="900" height="900"></canvas>
        <div id="world-map-tooltip" class="world-map-tooltip hidden"></div>
      </div>
      <div class="world-map-legend">
        <span><i class="leg-dot player"></i> Hráč</span>
        <span><i class="leg-dot horse"></i> Kôň</span>
        <span><i class="leg-dot waypoint"></i> Bod trasy</span>
        <span class="leg-sep"><kbd>M</kbd> / <kbd>Esc</kbd> Zavrieť</span>
      </div>
    </div>
  `;
  document.body.appendChild(fullOverlay);

  const fullCanvas = fullOverlay.querySelector('#world-map-canvas');
  const fullCtx = fullCanvas.getContext('2d');
  const statusEl = fullOverlay.querySelector('#world-map-status');
  const tooltipEl = fullOverlay.querySelector('#world-map-tooltip');
  const closeBtn = fullOverlay.querySelector('#world-map-close');

  // --- Coordinate helpers ---
  function worldToBase(wx, wz) {
    return {
      u: ((wx + WORLD_RADIUS) / WORLD_SPAN) * BASE_SIZE,
      v: ((wz + WORLD_RADIUS) / WORLD_SPAN) * BASE_SIZE,
    };
  }

  function fullCanvasToWorld(clientX, clientY) {
    const rect = fullCanvas.getBoundingClientRect();
    const nx = (clientX - rect.left) / rect.width;
    const ny = (clientY - rect.top) / rect.height;
    return {
      x: nx * WORLD_SPAN - WORLD_RADIUS,
      z: ny * WORLD_SPAN - WORLD_RADIUS,
      px: (clientX - rect.left),
      py: (clientY - rect.top),
    };
  }

  // --- Pre-render Topographic Parchment Base Canvas ---
  const baseCanvas = document.createElement('canvas');
  baseCanvas.width = BASE_SIZE;
  baseCanvas.height = BASE_SIZE;
  const bCtx = baseCanvas.getContext('2d');

  (function buildParchmentBase() {
    // 1. Elevation-shaded parchment sand & massive mountain range field
    const img = bCtx.createImageData(BASE_SIZE, BASE_SIZE);
    const data = img.data;
    for (let py = 0; py < BASE_SIZE; py++) {
      const wz = (py / BASE_SIZE) * WORLD_SPAN - WORLD_RADIUS;
      for (let px = 0; px < BASE_SIZE; px++) {
        const wx = (px / BASE_SIZE) * WORLD_SPAN - WORLD_RADIUS;
        const h = getTerrainHeight(wx, wz);

        // Topographic contour lines (fine in desert, crisp bands up the mountains)
        const step = h > 16 ? 10 : 2.2;
        const contour = Math.abs(((h + 40) % step) - step * 0.5);
        const lineDark = contour < (h > 16 ? 0.55 : 0.08) ? 0.87 : 1.0;

        let r;
        let g;
        let b;
        const riverInfo = mapData.getRiverDistInfo ? mapData.getRiverDistInfo(wx, wz) : null;
        const waterLvl = mapData.waterLevel !== undefined ? mapData.waterLevel : -1.2;
        if (riverInfo && riverInfo.waterNorm < 1.08 && h <= waterLvl + 0.9) {
          // Big border river & large southern lake
          const depth = Math.max(0, Math.min(1, (waterLvl - h) / 5.5));
          r = 46 - depth * 14;
          g = 122 - depth * 28;
          b = 148 - depth * 22;
        } else if (h < 24) {
          // Desert sand basin, narrow northern valley floor & green plains beyond the mountains
          const shade = Math.max(-0.6, Math.min(1, h / 24));
          r = 218 + shade * 12;
          g = 188 + shade * 9;
          b = 142 + shade * 5;
          const grass = mapData.getValleyGrassFactor ? mapData.getValleyGrassFactor(wx, wz) : 0;
          if (grass > 0.01) {
            const gf = Math.min(1, grass * (1 - Math.max(0, (h - 16) / 10)));
            const eastDark = wx > 60 ? Math.min(1, (wx - 60) / 260) * 0.32 : 0;
            const tr = 104 * (1 - eastDark) + 42 * eastDark;
            const tg = 148 * (1 - eastDark) + 86 * eastDark;
            const tb = 78 * (1 - eastDark) + 44 * eastDark;
            r = r * (1 - gf) + tr * gf;
            g = g * (1 - gf) + tg * gf;
            b = b * (1 - gf) + tb * gf;
          }
          // Subtle shoreline tint right beside the river & lake
          if (riverInfo && riverInfo.waterNorm < 1.38) {
            const sh = 1 - Math.max(0, (riverInfo.waterNorm - 1.08) / 0.30);
            r = r * (1 - sh * 0.45) + 150 * (sh * 0.45);
            g = g * (1 - sh * 0.45) + 132 * (sh * 0.45);
            b = b * (1 - sh * 0.45) + 102 * (sh * 0.45);
          }
        } else {
          // Rising foothills -> red-rock desert cliffs OR gray alpine granite & snow on the green side
          const mt = Math.min(1, (h - 14) / 96);
          r = 186 - mt * 66;
          g = 132 - mt * 52;
          b = 92 - mt * 34;
          if (mapData.getRingRadius && riverInfo) {
            const rad = Math.hypot(wx, wz);
            const ringR = mapData.getRingRadius(Math.atan2(wz, wx));
            const northGreen = wz < riverInfo.rCenterZ - 15;
            if (northGreen && rad > ringR - 14) {
              const sideT = Math.min(1, (rad - (ringR - 14)) / 32);
              let ar = 122 - mt * 18;
              let ag = 128 - mt * 16;
              let ab = 136 - mt * 14;
              if (h > 56) {
                const sn = Math.min(1, (h - 56) / 24);
                ar = ar * (1 - sn) + 236 * sn;
                ag = ag * (1 - sn) + 244 * sn;
                ab = ab * (1 - sn) + 250 * sn;
              }
              r = r * (1 - sideT) + ar * sideT;
              g = g * (1 - sideT) + ag * sideT;
              b = b * (1 - sideT) + ab * sideT;
            }
          }
        }

        const idx = (py * BASE_SIZE + px) * 4;
        data[idx] = Math.min(255, Math.max(0, r * lineDark));
        data[idx + 1] = Math.min(255, Math.max(0, g * lineDark));
        data[idx + 2] = Math.min(255, Math.max(0, b * lineDark));
        data[idx + 3] = 255;
      }
    }
    bCtx.putImageData(img, 0, 0);

    // 2. Red-rock Mesas
    (mapData.mesas || []).forEach((m) => {
      const p = worldToBase(m.x, m.z);
      const rBot = (m.rBot / WORLD_SPAN) * BASE_SIZE;
      const rTop = (m.rTop / WORLD_SPAN) * BASE_SIZE;

      bCtx.save();
      bCtx.beginPath();
      bCtx.arc(p.u, p.v, rBot, 0, Math.PI * 2);
      bCtx.fillStyle = 'rgba(138, 79, 49, 0.55)';
      bCtx.fill();
      bCtx.lineWidth = 1.5;
      bCtx.strokeStyle = 'rgba(92, 48, 28, 0.6)';
      bCtx.stroke();

      bCtx.beginPath();
      bCtx.arc(p.u, p.v, rTop, 0, Math.PI * 2);
      bCtx.fillStyle = 'rgba(164, 96, 61, 0.72)';
      bCtx.fill();
      bCtx.strokeStyle = 'rgba(72, 36, 20, 0.65)';
      bCtx.stroke();
      bCtx.restore();
    });

    // 2b. Small winding streams flowing across the green plain into the border river
    if (mapData.streams && mapData.streams.length > 0) {
      bCtx.save();
      bCtx.lineCap = 'round';
      bCtx.lineJoin = 'round';
      bCtx.strokeStyle = 'rgba(56, 134, 158, 0.82)';
      bCtx.lineWidth = 2.4;
      mapData.streams.forEach((pts) => {
        if (pts.length < 2) return;
        bCtx.beginPath();
        pts.forEach(([sx, sz], i) => {
          const pt = worldToBase(sx, sz);
          if (i === 0) bCtx.moveTo(pt.u, pt.v);
          else bCtx.lineTo(pt.u, pt.v);
        });
        bCtx.stroke();
      });
      bCtx.restore();
    }

    // 2c. Winding serpentine switchback trail climbing the gentle western hills
    if (mapData.serpentineTrail && mapData.serpentineTrail.length > 1) {
      bCtx.save();
      bCtx.lineCap = 'round';
      bCtx.lineJoin = 'round';
      bCtx.beginPath();
      mapData.serpentineTrail.forEach(([sx, sz], i) => {
        const pt = worldToBase(sx, sz);
        if (i === 0) bCtx.moveTo(pt.u, pt.v);
        else bCtx.lineTo(pt.u, pt.v);
      });
      bCtx.strokeStyle = 'rgba(116, 86, 52, 0.72)';
      bCtx.lineWidth = 4.6;
      bCtx.stroke();
      bCtx.strokeStyle = 'rgba(222, 194, 148, 0.92)';
      bCtx.lineWidth = 2.6;
      bCtx.stroke();
      bCtx.restore();
    }

    // 3. Curved dirt trails radiating to landmarks
    bCtx.save();
    bCtx.lineCap = 'round';
    bCtx.lineJoin = 'round';
    (mapData.trails || []).forEach((trail) => {
      if (!trail.points || trail.points.length < 2) return;
      const wPx = Math.max(2.5, (trail.width / WORLD_SPAN) * BASE_SIZE * 1.15);

      bCtx.beginPath();
      trail.points.forEach(([tx, tz], i) => {
        const pt = worldToBase(tx, tz);
        if (i === 0) bCtx.moveTo(pt.u, pt.v);
        else bCtx.lineTo(pt.u, pt.v);
      });
      bCtx.strokeStyle = 'rgba(116, 82, 50, 0.65)';
      bCtx.lineWidth = wPx + 1.5;
      bCtx.stroke();

      bCtx.strokeStyle = 'rgba(232, 206, 166, 0.85)';
      bCtx.lineWidth = wPx;
      bCtx.stroke();
    });
    bCtx.restore();

    // 4. Main Town Roads
    (mapData.mainRoads || []).forEach((rd) => {
      const p = worldToBase(rd.x - rd.w / 2, rd.z - rd.d / 2);
      const rw = (rd.w / WORLD_SPAN) * BASE_SIZE;
      const rdPx = (rd.d / WORLD_SPAN) * BASE_SIZE;
      bCtx.fillStyle = 'rgba(236, 212, 174, 0.9)';
      bCtx.strokeStyle = 'rgba(118, 84, 52, 0.55)';
      bCtx.lineWidth = 1;
      bCtx.fillRect(p.u, p.v, rw, rdPx);
      bCtx.strokeRect(p.u, p.v, rw, rdPx);
    });

    // 5. Silver Creek Oasis Water
    if (mapData.oasis) {
      const o = mapData.oasis;
      const p = worldToBase(o.x, o.z);
      const rx = (o.rx / WORLD_SPAN) * BASE_SIZE;
      const rz = (o.rz / WORLD_SPAN) * BASE_SIZE;
      bCtx.save();
      bCtx.beginPath();
      bCtx.ellipse(p.u, p.v, rx, rz, 0, 0, Math.PI * 2);
      bCtx.fillStyle = '#3b8291';
      bCtx.fill();
      bCtx.lineWidth = 2;
      bCtx.strokeStyle = '#6f5a3f';
      bCtx.stroke();
      bCtx.restore();
    }

    // 6. Horse Corral
    if (mapData.corral) {
      const c = mapData.corral;
      const p = worldToBase(c.minX, c.minZ);
      const cw = ((c.maxX - c.minX) / WORLD_SPAN) * BASE_SIZE;
      const cd = ((c.maxZ - c.minZ) / WORLD_SPAN) * BASE_SIZE;
      bCtx.fillStyle = 'rgba(166, 128, 84, 0.45)';
      bCtx.strokeStyle = '#5c3c22';
      bCtx.lineWidth = 1.6;
      bCtx.fillRect(p.u, p.v, cw, cd);
      bCtx.strokeRect(p.u, p.v, cw, cd);
    }

    // 7. Town Building Footprints
    (mapData.buildings || []).forEach((bld) => {
      const p = worldToBase(bld.x, bld.z);
      const bw = Math.max(4, (bld.w / WORLD_SPAN) * BASE_SIZE);
      const bd = Math.max(4, (bld.d / WORLD_SPAN) * BASE_SIZE);
      bCtx.save();
      bCtx.translate(p.u, p.v);
      bCtx.rotate(-bld.rotY);
      bCtx.fillStyle = bld.isSaloon ? '#8e3824' : bld.isChurch ? '#f0eadb' : '#5e3b22';
      bCtx.strokeStyle = '#2d1a0d';
      bCtx.lineWidth = 1;
      bCtx.fillRect(-bw / 2, -bd / 2, bw, bd);
      bCtx.strokeRect(-bw / 2, -bd / 2, bw, bd);
      bCtx.restore();
    });

    // 8. Soft vintage map vignette around basin edge
    const grad = bCtx.createRadialGradient(
      BASE_SIZE / 2,
      BASE_SIZE / 2,
      BASE_SIZE * 0.34,
      BASE_SIZE / 2,
      BASE_SIZE / 2,
      BASE_SIZE * 0.56
    );
    grad.addColorStop(0, 'rgba(60, 34, 14, 0)');
    grad.addColorStop(1, 'rgba(46, 26, 12, 0.48)');
    bCtx.fillStyle = grad;
    bCtx.fillRect(0, 0, BASE_SIZE, BASE_SIZE);
  })();

  // --- Shared Landmark Icon Colors ---
  const LANDMARK_META = {
    oasis: { color: '#2b8a9c', glyph: '≈' },
    mine: { color: '#5c4b3b', glyph: '⛏' },
    ranch: { color: '#a84a2a', glyph: '⌂' },
    tower: { color: '#7c5328', glyph: '▲' },
    cemetery: { color: '#4c4c52', glyph: '✝' },
    camp: { color: '#d46a24', glyph: '●' },
  };

  function getMajorLandmarks() {
    return (locations || []).filter((l) => l.type && LANDMARK_META[l.type]);
  }

  function drawWaypointMarker(ctx, x, y, pulse = 0, size = 10) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    const s = size * (1 + Math.sin(pulse) * 0.1);
    ctx.fillStyle = '#f2be4c';
    ctx.strokeStyle = '#2d190a';
    ctx.lineWidth = 2;
    ctx.fillRect(-s / 2, -s / 2, s, s);
    ctx.strokeRect(-s / 2, -s / 2, s, s);
    ctx.restore();
  }

  function drawPlayerArrow(ctx, x, y, facing, size = 11) {
    // Player facing=PI looks North (-Z, up on canvas). facing=0 looks South (+Z, down).
    const canvasAngle = Math.PI - facing;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(canvasAngle);
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.lineTo(size * 0.68, size * 0.72);
    ctx.lineTo(0, size * 0.3);
    ctx.lineTo(-size * 0.68, size * 0.72);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#1f1209';
    ctx.lineWidth = 2;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // --- Interaction Handlers ---
  function openMap() {
    if (isOpen) return;
    isOpen = true;
    fullOverlay.classList.remove('hidden');
    if (document.pointerLockElement && document.exitPointerLock) {
      try {
        document.exitPointerLock();
      } catch {
        // ignore
      }
    }
  }

  function closeMap() {
    if (!isOpen) return;
    isOpen = false;
    fullOverlay.classList.add('hidden');
    tooltipEl.classList.add('hidden');
  }

  function toggleMap() {
    if (isOpen) closeMap();
    else openMap();
  }

  miniWrap.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleMap();
  });

  closeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    closeMap();
  });

  fullOverlay.addEventListener('click', (e) => {
    if (e.target === fullOverlay) closeMap();
  });

  fullCanvas.addEventListener('mousemove', (e) => {
    const pos = fullCanvasToWorld(e.clientX, e.clientY);
    const landmarks = getMajorLandmarks();
    let found = null;
    let bestD = 18;
    for (let i = 0; i < landmarks.length; i++) {
      const lm = landmarks[i];
      const d = Math.hypot(pos.x - lm.x, pos.z - lm.z);
      if (d < bestD) {
        bestD = d;
        found = lm;
      }
    }
    hoveredLandmark = found;
    if (found) {
      tooltipEl.innerHTML = `<strong>${found.name}</strong><br/><span>${found.subtitle || ''}</span>`;
      tooltipEl.style.left = `${Math.min(pos.px + 14, fullCanvas.clientWidth - 190)}px`;
      tooltipEl.style.top = `${Math.max(10, pos.py - 12)}px`;
      tooltipEl.classList.remove('hidden');
      fullCanvas.style.cursor = 'pointer';
    } else {
      tooltipEl.classList.add('hidden');
      fullCanvas.style.cursor = 'crosshair';
    }
  });

  fullCanvas.addEventListener('mouseleave', () => {
    hoveredLandmark = null;
    tooltipEl.classList.add('hidden');
  });

  fullCanvas.addEventListener('click', (e) => {
    const pos = fullCanvasToWorld(e.clientX, e.clientY);
    const clampedX = Math.max(-WORLD_RADIUS + 4, Math.min(WORLD_RADIUS - 4, pos.x));
    const clampedZ = Math.max(-WORLD_RADIUS + 4, Math.min(WORLD_RADIUS - 4, pos.z));

    // Toggle off if clicking close to existing waypoint
    if (waypoint && Math.hypot(clampedX - waypoint.x, clampedZ - waypoint.z) < 12) {
      waypoint = null;
      statusEl.textContent = 'Bod trasy zrušený · Klikni na mapu pre nový';
      return;
    }

    if (hoveredLandmark) {
      waypoint = { x: hoveredLandmark.x, z: hoveredLandmark.z, label: hoveredLandmark.name };
      statusEl.textContent = `Cieľ: ${hoveredLandmark.name}`;
    } else {
      waypoint = { x: clampedX, z: clampedZ, label: 'Bod trasy' };
      statusEl.textContent = 'Nastavený vlastný bod trasy';
    }
  });

  // --- Per-Frame Update & Rendering ---
  function update(elapsed, playerPos, playerFacing, horses = [], activeHorse = null) {
    // 1. Update Corner Circular Minimap (cropped around player)
    const mW = miniCanvas.width;
    const mH = miniCanvas.height;
    const mCx = mW / 2;
    const mCy = mH / 2;
    const viewWorldRadius = 155; // meters visible from center to rim
    const scale = mCx / viewWorldRadius;

    miniCtx.clearRect(0, 0, mW, mH);
    miniCtx.save();
    miniCtx.beginPath();
    miniCtx.arc(mCx, mCy, mCx - 2, 0, Math.PI * 2);
    miniCtx.clip();

    // Draw zoomed slice of parchment base centered on player
    const pBase = worldToBase(playerPos.x, playerPos.z);
    const srcRadius = (viewWorldRadius / WORLD_SPAN) * BASE_SIZE;
    miniCtx.fillStyle = '#3b2414';
    miniCtx.fillRect(0, 0, mW, mH);
    miniCtx.drawImage(
      baseCanvas,
      pBase.u - srcRadius,
      pBase.v - srcRadius,
      srcRadius * 2,
      srcRadius * 2,
      0,
      0,
      mW,
      mH
    );

    // Draw landmarks inside minimap
    const landmarks = getMajorLandmarks();
    landmarks.forEach((lm) => {
      const dx = (lm.x - playerPos.x) * scale;
      const dz = (lm.z - playerPos.z) * scale;
      if (Math.hypot(dx, dz) > mCx + 14) return;
      const meta = LANDMARK_META[lm.type];
      miniCtx.beginPath();
      miniCtx.arc(mCx + dx, mCy + dz, 7.5, 0, Math.PI * 2);
      miniCtx.fillStyle = meta.color;
      miniCtx.fill();
      miniCtx.lineWidth = 2;
      miniCtx.strokeStyle = '#f3dfc1';
      miniCtx.stroke();
    });

    // Draw horses on minimap
    horses.forEach((h) => {
      const dx = (h.root.position.x - playerPos.x) * scale;
      const dz = (h.root.position.z - playerPos.z) * scale;
      if (Math.hypot(dx, dz) > mCx - 4) return;
      miniCtx.beginPath();
      miniCtx.arc(mCx + dx, mCy + dz, h === activeHorse ? 6.5 : 5, 0, Math.PI * 2);
      miniCtx.fillStyle = h === activeHorse ? '#f2be4c' : '#6e3f1d';
      miniCtx.fill();
      miniCtx.lineWidth = 1.5;
      miniCtx.strokeStyle = '#f7e6c4';
      miniCtx.stroke();
    });

    // Draw waypoint (or clamp arrow to rim)
    if (waypoint) {
      const dx = (waypoint.x - playerPos.x) * scale;
      const dz = (waypoint.z - playerPos.z) * scale;
      const dist = Math.hypot(dx, dz);
      const maxR = mCx - 16;
      if (dist <= maxR) {
        drawWaypointMarker(miniCtx, mCx + dx, mCy + dz, elapsed * 4, 12);
      } else {
        const rx = (dx / dist) * maxR;
        const rz = (dz / dist) * maxR;
        drawWaypointMarker(miniCtx, mCx + rx, mCy + rz, elapsed * 4, 11);
      }
    }

    // Player chevron in center
    drawPlayerArrow(miniCtx, mCx, mCy, playerFacing, 13);

    miniCtx.restore();

    // Crisp brass inner border
    miniCtx.beginPath();
    miniCtx.arc(mCx, mCy, mCx - 3, 0, Math.PI * 2);
    miniCtx.lineWidth = 4;
    miniCtx.strokeStyle = 'rgba(224, 166, 75, 0.85)';
    miniCtx.stroke();

    // 2. Render Full-Screen Map only when open
    if (!isOpen) return;

    const fW = fullCanvas.width;
    const fH = fullCanvas.height;
    const worldToFull = (wx, wz) => ({
      x: ((wx + WORLD_RADIUS) / WORLD_SPAN) * fW,
      y: ((wz + WORLD_RADIUS) / WORLD_SPAN) * fH,
    });

    fullCtx.clearRect(0, 0, fW, fH);
    fullCtx.drawImage(baseCanvas, 0, 0, fW, fH);

    // Subtle cartographic grid
    fullCtx.save();
    fullCtx.strokeStyle = 'rgba(92, 60, 32, 0.14)';
    fullCtx.lineWidth = 1;
    for (let g = -150; g <= 150; g += 50) {
      const p1 = worldToFull(g, -WORLD_RADIUS);
      const p2 = worldToFull(g, WORLD_RADIUS);
      fullCtx.beginPath();
      fullCtx.moveTo(p1.x, p1.y);
      fullCtx.lineTo(p2.x, p2.y);
      fullCtx.stroke();
      const q1 = worldToFull(-WORLD_RADIUS, g);
      const q2 = worldToFull(WORLD_RADIUS, g);
      fullCtx.beginPath();
      fullCtx.moveTo(q1.x, q1.y);
      fullCtx.lineTo(q2.x, q2.y);
      fullCtx.stroke();
    }
    fullCtx.restore();

    // Town label
    const townCenter = worldToFull(0, -10);
    fullCtx.save();
    fullCtx.font = 'bold 20px Georgia, serif';
    fullCtx.textAlign = 'center';
    fullCtx.fillStyle = '#2d1a0d';
    fullCtx.strokeStyle = 'rgba(243, 223, 193, 0.85)';
    fullCtx.lineWidth = 4;
    fullCtx.strokeText('Strieborný Kaňon', townCenter.x, townCenter.y - 82);
    fullCtx.fillText('Strieborný Kaňon', townCenter.x, townCenter.y - 82);
    fullCtx.restore();

    // Landmarks with icons & Slovak labels
    landmarks.forEach((lm) => {
      const pt = worldToFull(lm.x, lm.z);
      const meta = LANDMARK_META[lm.type];
      const isHover = hoveredLandmark && hoveredLandmark.id === lm.id;
      const rad = isHover ? 16 : 13;

      fullCtx.save();
      fullCtx.beginPath();
      fullCtx.arc(pt.x, pt.y, rad, 0, Math.PI * 2);
      fullCtx.fillStyle = meta.color;
      fullCtx.fill();
      fullCtx.lineWidth = isHover ? 3.5 : 2.5;
      fullCtx.strokeStyle = isHover ? '#ffe299' : '#f3dfc1';
      fullCtx.stroke();

      fullCtx.font = 'bold 14px system-ui, sans-serif';
      fullCtx.textAlign = 'center';
      fullCtx.textBaseline = 'middle';
      fullCtx.fillStyle = '#fff8ea';
      fullCtx.fillText(meta.glyph, pt.x, pt.y + 0.5);

      fullCtx.font = '600 14px system-ui, sans-serif';
      fullCtx.textBaseline = 'top';
      fullCtx.strokeStyle = 'rgba(243, 223, 193, 0.92)';
      fullCtx.lineWidth = 3.5;
      fullCtx.strokeText(lm.name, pt.x, pt.y + rad + 4);
      fullCtx.fillStyle = '#28160b';
      fullCtx.fillText(lm.name, pt.x, pt.y + rad + 4);
      fullCtx.restore();
    });

    // Horses
    horses.forEach((h) => {
      const pt = worldToFull(h.root.position.x, h.root.position.z);
      fullCtx.beginPath();
      fullCtx.arc(pt.x, pt.y, h === activeHorse ? 8 : 6.5, 0, Math.PI * 2);
      fullCtx.fillStyle = h === activeHorse ? '#f2be4c' : '#6e3f1d';
      fullCtx.fill();
      fullCtx.lineWidth = 2;
      fullCtx.strokeStyle = '#fff4da';
      fullCtx.stroke();
    });

    // Active waypoint + dashed route line from player
    if (waypoint) {
      const pPt = worldToFull(playerPos.x, playerPos.z);
      const wPt = worldToFull(waypoint.x, waypoint.z);
      fullCtx.save();
      fullCtx.setLineDash([8, 6]);
      fullCtx.strokeStyle = 'rgba(242, 190, 76, 0.88)';
      fullCtx.lineWidth = 3;
      fullCtx.beginPath();
      fullCtx.moveTo(pPt.x, pPt.y);
      fullCtx.lineTo(wPt.x, wPt.y);
      fullCtx.stroke();
      fullCtx.restore();

      drawWaypointMarker(fullCtx, wPt.x, wPt.y, elapsed * 4, 16);

      const distMeters = Math.round(Math.hypot(waypoint.x - playerPos.x, waypoint.z - playerPos.z));
      statusEl.textContent = `${waypoint.label} · ${distMeters} m`;
    }

    // Player marker
    const pFull = worldToFull(playerPos.x, playerPos.z);
    drawPlayerArrow(fullCtx, pFull.x, pFull.y, playerFacing, 16);
  }

  function getWaypoint() {
    return waypoint ? { x: waypoint.x, z: waypoint.z, label: waypoint.label } : null;
  }

  function setWaypoint(wp) {
    if (
      wp &&
      Number.isFinite(wp.x) &&
      Number.isFinite(wp.z) &&
      typeof wp.label === 'string'
    ) {
      waypoint = {
        x: Math.max(-WORLD_RADIUS, Math.min(WORLD_RADIUS, wp.x)),
        z: Math.max(-WORLD_RADIUS, Math.min(WORLD_RADIUS, wp.z)),
        label: wp.label,
      };
    } else {
      waypoint = null;
    }
  }

  return {
    update,
    toggle: toggleMap,
    open: openMap,
    close: closeMap,
    isOpen: () => isOpen,
    getWaypoint,
    setWaypoint,
  };
}
