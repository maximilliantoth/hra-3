import * as THREE from 'three';

/**
 * Lightweight real-time Verlet mass-spring cloth simulation for Three.js.
 * Supports flags, banners, laundry sheets, porch drapes, wagon flaps, and shade canopies.
 */
export function createClothSimulation() {
  const cloths = [];
  const tempPos = new THREE.Vector3();
  const invWorld = new THREE.Matrix4();
  const localPlayer = new THREE.Vector3();

  function addCloth({
    parent,
    width = 1.6,
    height = 1.0,
    segX = 8,
    segY = 6,
    material,
    position = new THREE.Vector3(),
    rotation = new THREE.Euler(),
    pinMode = 'top', // 'top' | 'left' | 'corners' | 'sides'
    gravity = -6.8,
    windFactor = 1.0,
    damping = 0.96,
    stiffness = 0.92,
    phase = Math.random() * Math.PI * 2,
  }) {
    const geo = new THREE.PlaneGeometry(width, height, segX, segY);
    // Shift so origin aligns neatly with pinned edge when useful
    if (pinMode === 'top' || pinMode === 'corners' || pinMode === 'sides') {
      geo.translate(0, -height * 0.5, 0);
    } else if (pinMode === 'left') {
      geo.translate(width * 0.5, 0, 0);
    }

    const mesh = new THREE.Mesh(geo, material);
    mesh.position.copy(position);
    mesh.rotation.copy(rotation);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    parent.add(mesh);

    const cols = segX + 1;
    const rows = segY + 1;
    const count = cols * rows;
    const posAttr = geo.attributes.position;

    const rest = new Float32Array(count * 3);
    const curr = new Float32Array(count * 3);
    const prev = new Float32Array(count * 3);
    const pinned = new Uint8Array(count);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        const i3 = i * 3;
        const x = posAttr.getX(i);
        const y = posAttr.getY(i);
        const z = posAttr.getZ(i);
        rest[i3] = curr[i3] = prev[i3] = x;
        rest[i3 + 1] = curr[i3 + 1] = prev[i3 + 1] = y;
        rest[i3 + 2] = curr[i3 + 2] = prev[i3 + 2] = z;

        if (pinMode === 'top' && r === 0) pinned[i] = 1;
        else if (pinMode === 'left' && c === 0) pinned[i] = 1;
        else if (pinMode === 'corners' && r === 0 && (c === 0 || c === cols - 1)) pinned[i] = 1;
        else if (pinMode === 'sides' && (c === 0 || c === cols - 1) && (r === 0 || r === rows - 1)) pinned[i] = 1;
      }
    }

    // Build structural + shear distance constraints
    const constraints = [];
    const addLink = (a, b) => {
      const a3 = a * 3;
      const b3 = b * 3;
      const dx = rest[b3] - rest[a3];
      const dy = rest[b3 + 1] - rest[a3 + 1];
      const dz = rest[b3 + 2] - rest[a3 + 2];
      constraints.push(a, b, Math.hypot(dx, dy, dz));
    };

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        if (c < cols - 1) addLink(i, i + 1);
        if (r < rows - 1) addLink(i, i + cols);
        if (c < cols - 1 && r < rows - 1) {
          addLink(i, i + cols + 1);
          addLink(i + 1, i + cols);
        }
      }
    }

    const gVec = new THREE.Vector3(0, gravity, 0).applyQuaternion(mesh.quaternion.clone().invert());

    cloths.push({
      mesh,
      geo,
      posAttr,
      curr,
      prev,
      pinned,
      constraints,
      count,
      cols,
      rows,
      gx: gVec.x,
      gy: gVec.y,
      gz: gVec.z,
      windFactor,
      damping,
      stiffness,
      phase,
      normalTimer: 0,
    });

    return mesh;
  }

  function update(dt, elapsed, playerPos) {
    const step = Math.min(dt, 0.032);
    const stepSq = step * step;

    // Gusting desert breeze (primarily blowing West->East with gentle swirling)
    const gust = 0.72 + Math.sin(elapsed * 0.9) * 0.38 + Math.sin(elapsed * 2.3 + 1.1) * 0.22;
    const windBaseX = 6.2 * gust;
    const windBaseZ = Math.sin(elapsed * 0.65) * 3.8 * gust;

    for (let idx = 0; idx < cloths.length; idx++) {
      const cl = cloths[idx];
      const { curr, prev, pinned, constraints, count, gx, gy, gz, windFactor, damping, stiffness, phase } = cl;

      // Cheap distance culling: skip simulation if very far from player
      cl.mesh.getWorldPosition(tempPos);
      const distSq = playerPos
        ? tempPos.distanceToSquared(playerPos)
        : 0;
      if (distSq > 165 * 165) continue;

      let hasPlayerPush = false;
      if (playerPos && distSq < 9.0) {
        cl.mesh.updateMatrixWorld(true);
        invWorld.copy(cl.mesh.matrixWorld).invert();
        localPlayer.copy(playerPos).applyMatrix4(invWorld);
        hasPlayerPush = true;
      }

      const windX = windBaseX * windFactor;
      const windZ = windBaseZ * windFactor;

      // 1. Verlet integration
      for (let i = 0; i < count; i++) {
        if (pinned[i]) continue;
        const i3 = i * 3;

        const x = curr[i3];
        const y = curr[i3 + 1];
        const z = curr[i3 + 2];

        const vx = (x - prev[i3]) * damping;
        const vy = (y - prev[i3 + 1]) * damping;
        const vz = (z - prev[i3 + 2]) * damping;

        prev[i3] = x;
        prev[i3 + 1] = y;
        prev[i3 + 2] = z;

        // Per-vertex organic ripple turbulence
        const ripple = Math.sin(elapsed * 5.2 + x * 2.7 + y * 1.9 + phase);
        const flutter = Math.cos(elapsed * 3.8 + x * 1.8 - y * 2.4 + phase * 1.7);

        let ax = gx + windX + flutter * 1.8 * windFactor;
        let ay = gy + ripple * 0.9 * windFactor;
        let az = gz + windZ + ripple * 3.6 * windFactor;

        if (hasPlayerPush) {
          const dx = x - localPlayer.x;
          const dy = y - localPlayer.y;
          const dz = z - localPlayer.z;
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 < 2.25 && d2 > 0.0001) {
            const push = (1.5 - Math.sqrt(d2)) * 18.0;
            const invD = 1 / Math.sqrt(d2);
            ax += dx * invD * push;
            az += dz * invD * push;
          }
        }

        curr[i3] = x + vx + ax * stepSq;
        curr[i3 + 1] = y + vy + ay * stepSq;
        curr[i3 + 2] = z + vz + az * stepSq;
      }

      // 2. Relax spring/distance constraints (3 fast iterations)
      const cLen = constraints.length;
      for (let iter = 0; iter < 3; iter++) {
        for (let k = 0; k < cLen; k += 3) {
          const a = constraints[k];
          const b = constraints[k + 1];
          const restLen = constraints[k + 2];
          const a3 = a * 3;
          const b3 = b * 3;

          const dx = curr[b3] - curr[a3];
          const dy = curr[b3 + 1] - curr[a3 + 1];
          const dz = curr[b3 + 2] - curr[a3 + 2];
          const d = Math.hypot(dx, dy, dz);
          if (d < 0.00001) continue;

          const diff = ((d - restLen) / d) * stiffness;
          const pa = pinned[a];
          const pb = pinned[b];
          if (pa && pb) continue;

          if (pa) {
            curr[b3] -= dx * diff;
            curr[b3 + 1] -= dy * diff;
            curr[b3 + 2] -= dz * diff;
          } else if (pb) {
            curr[a3] += dx * diff;
            curr[a3 + 1] += dy * diff;
            curr[a3 + 2] += dz * diff;
          } else {
            const half = diff * 0.5;
            curr[a3] += dx * half;
            curr[a3 + 1] += dy * half;
            curr[a3 + 2] += dz * half;
            curr[b3] -= dx * half;
            curr[b3 + 1] -= dy * half;
            curr[b3 + 2] -= dz * half;
          }
        }
      }

      // 3. Upload updated vertex positions & recompute smooth normals
      const posArr = cl.posAttr.array;
      posArr.set(curr);
      cl.posAttr.needsUpdate = true;

      cl.normalTimer += step;
      if (cl.normalTimer >= 0.032) {
        cl.normalTimer = 0;
        cl.geo.computeVertexNormals();
      }
    }
  }

  return {
    addCloth,
    update,
    count: () => cloths.length,
  };
}
