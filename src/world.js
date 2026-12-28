import * as THREE from 'three';

/**
 * Builds the wider open-world Western basin around the village:
 * - Curved terrain-hugging dusty dirt trails connecting all landmarks
 * - Silver Creek Oasis (reflective pond, wooden pier, reeds, desert cottonwoods)
 * - Old Gold Mine (timber portal, rock mound, iron rails, minecart, ore props)
 * - Red Rock Ranch (wooden cabin, porch, spinning windmill, water tower, fence, hay)
 * - Canyon Watchtower (elevated lookout, ladder, swinging lantern, crates)
 * - Boot Hill Pioneer Cemetery (wooden fence, tilted crosses & headstones)
 * - Flickering campfires at outpost camps & watchtower
 * - Soaring desert hawks circling above the mesas and canyons
 * - Wooden crossroads signposts pointing to every major landmark
 */
export function buildOpenWorld(ctx) {
  const {
    group,
    colliders,
    locations,
    lanternLights,
    shared,
    mats,
    sampleTerrainY,
    addBox,
    addBarrel,
    addCrate,
    addLantern,
    addHitchingRail,
    mesaConfigs,
    campSpots,
  } = ctx;

  const worldGroup = new THREE.Group();
  worldGroup.name = 'OpenWorldExpansion';
  group.add(worldGroup);

  const animated = {
    windmillBlades: null,
    campfires: [],
    hawks: [],
    oasisWater: null,
  };

  // --- Helper: Terrain-hugging curved dirt trail ribbon ---
  const trailMat = mats.roadMat.clone();
  trailMat.polygonOffset = true;
  trailMat.polygonOffsetFactor = -2;
  trailMat.polygonOffsetUnits = -2;
  trailMat.side = THREE.DoubleSide;

  const trailPaths = [];

  function addTrail(points2D, width = 4.6, segments = 42) {
    trailPaths.push({ points: points2D, width });
    const curvePts = points2D.map(([px, pz]) => new THREE.Vector3(px, 0, pz));
    const curve = new THREE.CatmullRomCurve3(curvePts);

    const positions = [];
    const uvs = [];
    const indices = [];
    const halfW = width * 0.5;
    let accumLen = 0;
    let prevCenter = null;

    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const pt = curve.getPointAt(t);
      const tan = curve.getTangentAt(t);
      const sideX = -tan.z;
      const sideZ = tan.x;
      const lenSide = Math.hypot(sideX, sideZ) || 1;
      const nx = sideX / lenSide;
      const nz = sideZ / lenSide;

      if (prevCenter) {
        accumLen += Math.hypot(pt.x - prevCenter.x, pt.z - prevCenter.z);
      }
      prevCenter = pt;

      const lx = pt.x + nx * halfW;
      const lz = pt.z + nz * halfW;
      const rx = pt.x - nx * halfW;
      const rz = pt.z - nz * halfW;

      const ly = sampleTerrainY(lx, lz) + 0.06;
      const ry = sampleTerrainY(rx, rz) + 0.06;

      positions.push(lx, ly, lz, rx, ry, rz);
      uvs.push(0, accumLen / 10, 1, accumLen / 10);

      if (i < segments) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, c, b, b, c, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mesh = new THREE.Mesh(geo, trailMat);
    mesh.receiveShadow = true;
    worldGroup.add(mesh);
  }

  // Main trail network radiating from town roads out to every landmark & camp
  // 1. North trail: Corral -> North Camp
  addTrail([[0, -52], [-4, -68], [3, -80], [0, -90]], 4.6, 26);
  // 2. South trail: Main Street -> South Camp
  addTrail([[0, 52], [3, 66], [1, 78], [6, 86]], 4.6, 24);
  // 3. West trail: Crossroad -> West Camp
  addTrail([[-40, 10], [-56, 11], [-67, 15], [-78, 16]], 4.4, 24);
  // 4. East trail: Crossroad -> East Camp
  addTrail([[40, 10], [54, 10], [66, 13], [76, 12]], 4.4, 24);
  // 5. NW trail: Town -> Silver Creek Oasis
  addTrail([[-18, -32], [-34, -42], [-50, -54], [-64, -64]], 4.2, 32);
  // 6. NE trail: Town/Church -> Cemetery -> Old Gold Mine
  addTrail([[16, -48], [26, -56], [42, -64], [64, -70], [82, -74]], 4.2, 36);
  // 7. SW trail: West Crossroad -> Red Rock Ranch
  addTrail([[-42, 10], [-54, 28], [-66, 48], [-78, 66]], 4.2, 34);
  // 8. SE trail: East Crossroad -> Canyon Watchtower
  addTrail([[42, 10], [56, 28], [70, 48], [82, 66]], 4.2, 34);

  // --- Shared Open-World Materials ---
  const darkWoodMat = mats.postWoodMat;
  const plankWoodMat = shared.porchDeckMat;
  const cabinWallMat = mats.cabinWallMat;
  const roofMat = mats.roofMat;
  const rockMat = mats.rockMat;
  const ironMat = shared.ironMat;
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x5c7244, roughness: 0.92 });
  const foliageLightMat = new THREE.MeshStandardMaterial({ color: 0x71894e, roughness: 0.9 });
  const reedMat = new THREE.MeshStandardMaterial({ color: 0x8f8a48, roughness: 0.96 });
  const hayMat = mats.hayMat;
  const flameOuterMat = new THREE.MeshBasicMaterial({ color: 0xff7b29, transparent: true, opacity: 0.9 });
  const flameInnerMat = new THREE.MeshBasicMaterial({ color: 0xffe07d, transparent: true, opacity: 0.95 });
  const stoneCrossMat = new THREE.MeshStandardMaterial({ color: 0x8f8478, roughness: 0.94 });
  const deadGrassMat = new THREE.MeshStandardMaterial({ color: 0xa18858, roughness: 0.95 });

  // Helper: Campfire with flickering light & animated flame cones
  function addCampfire(wx, wz) {
    const wy = sampleTerrainY(wx, wz);
    const cg = new THREE.Group();
    cg.position.set(wx, wy, wz);

    // Ring of river stones
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), rockMat);
      st.position.set(Math.cos(a) * 0.52, 0.1, Math.sin(a) * 0.52);
      st.scale.set(1.1, 0.65, 1.0);
      st.castShadow = true;
      st.receiveShadow = true;
      cg.add(st);
    }

    // Crossed firewood logs
    for (let i = 0; i < 3; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.85, 6), darkWoodMat);
      log.position.y = 0.14;
      log.rotation.set(Math.PI * 0.42, (i * Math.PI) / 3, 0.1);
      log.castShadow = true;
      cg.add(log);
    }

    // Embers bed
    const ember = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.38, 0.06, 8),
      new THREE.MeshBasicMaterial({ color: 0xc2380c })
    );
    ember.position.y = 0.06;
    cg.add(ember);

    // Layered flame cones
    const f1 = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.72, 7), flameOuterMat);
    f1.position.y = 0.42;
    cg.add(f1);
    const f2 = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.48, 6), flameInnerMat);
    f2.position.y = 0.34;
    cg.add(f2);

    // Warm flickering point light
    const fireLight = new THREE.PointLight(0xff8c33, 5.5, 16, 1.7);
    fireLight.position.set(0, 0.75, 0);
    cg.add(fireLight);

    worldGroup.add(cg);
    animated.campfires.push({
      f1,
      f2,
      light: fireLight,
      phase: Math.random() * Math.PI * 2,
    });
  }

  // Helper: Desert Cottonwood / Oasis Tree
  function addDesertTree(wx, wz, scale = 1.0, seed = 1) {
    const wy = sampleTerrainY(wx, wz);
    const tg = new THREE.Group();
    tg.position.set(wx, wy, wz);
    tg.scale.setScalar(scale);

    const trunkH = 3.2 + (seed % 3) * 0.55;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.34, trunkH, 7), darkWoodMat);
    trunk.position.y = trunkH * 0.5;
    trunk.rotation.z = ((seed % 5) - 2) * 0.04;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    tg.add(trunk);

    // Branch clusters
    const puffs = [
      [0, trunkH + 0.6, 0, 1.55, 1.15, 1.55, foliageMat],
      [-1.0, trunkH + 0.1, 0.5, 1.1, 0.85, 1.05, foliageLightMat],
      [1.05, trunkH + 0.2, -0.45, 1.15, 0.88, 1.1, foliageMat],
      [0.2, trunkH + 1.25, 0.35, 1.0, 0.8, 0.95, foliageLightMat],
    ];
    puffs.forEach(([px, py, pz, sx, sy, sz, mat]) => {
      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), mat);
      crown.position.set(px, py, pz);
      crown.scale.set(sx, sy, sz);
      crown.rotation.set(seed * 0.3, seed * 0.9, 0.1);
      crown.castShadow = true;
      crown.receiveShadow = true;
      tg.add(crown);
    });

    worldGroup.add(tg);
    colliders.push({
      minX: wx - 0.38 * scale,
      maxX: wx + 0.38 * scale,
      minZ: wz - 0.38 * scale,
      maxZ: wz + 0.38 * scale,
      maxY: wy + 3.5 * scale,
    });
  }

  // Helper: Simple split-rail fence segment
  function addFence(parent, x1, z1, x2, z2, baseY = 0, addCollider = true) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const midX = (x1 + x2) * 0.5;
    const midZ = (z1 + z2) * 0.5;
    const angle = Math.atan2(dx, dz);

    [0.42, 0.88].forEach((ry) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, len), plankWoodMat);
      rail.position.set(midX, baseY + ry, midZ);
      rail.rotation.y = angle;
      rail.castShadow = true;
      rail.receiveShadow = true;
      parent.add(rail);
    });

    const count = Math.max(2, Math.round(len / 3.0) + 1);
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.32, 0.18), darkWoodMat);
      post.position.set(THREE.MathUtils.lerp(x1, x2, t), baseY + 0.66, THREE.MathUtils.lerp(z1, z2, t));
      post.castShadow = true;
      post.receiveShadow = true;
      parent.add(post);
    }

    if (addCollider) {
      const pad = 0.18;
      colliders.push({
        minX: Math.min(x1, x2) - pad,
        maxX: Math.max(x1, x2) + pad,
        minZ: Math.min(z1, z2) - pad,
        maxZ: Math.max(z1, z2) + pad,
        maxY: baseY + 1.4,
      });
    }
  }

  // Helper: Wooden Directional Signpost
  function addSignpost(wx, wz, rotY = 0) {
    const wy = sampleTerrainY(wx, wz);
    const sg = new THREE.Group();
    sg.position.set(wx, wy, wz);
    sg.rotation.y = rotY;
    addBox(sg, 0.16, 2.45, 0.16, darkWoodMat, 0, 1.225, 0, true);
    const board1 = addBox(sg, 1.35, 0.28, 0.06, plankWoodMat, 0.55, 2.05, 0.06, true);
    board1.rotation.z = 0.04;
    const board2 = addBox(sg, 1.2, 0.26, 0.06, plankWoodMat, -0.48, 1.65, -0.06, true);
    board2.rotation.z = -0.05;
    worldGroup.add(sg);
    colliders.push({
      minX: wx - 0.18,
      maxX: wx + 0.18,
      minZ: wz - 0.18,
      maxZ: wz + 0.18,
      maxY: wy + 2.5,
    });
  }

  // =========================================================================
  // 1. SILVER CREEK OASIS (Strieborný Potok) — NW (-72, -68)
  // =========================================================================
  {
    const ox = -72;
    const oz = -68;
    const oy = sampleTerrainY(ox, oz);
    const oasis = new THREE.Group();
    oasis.name = 'SilverCreekOasis';
    oasis.position.set(ox, oy, oz);

    // Reflective desert oasis pond
    const waterGeo = new THREE.CircleGeometry(10.5, 28);
    waterGeo.rotateX(-Math.PI / 2);
    // Gentle organic oval shape
    const wPos = waterGeo.attributes.position;
    for (let i = 0; i < wPos.count; i++) {
      const x = wPos.getX(i);
      const z = wPos.getZ(i);
      const ang = Math.atan2(z, x);
      const mod = 1 + Math.sin(ang * 3) * 0.14 + Math.cos(ang * 2 + 0.7) * 0.18;
      wPos.setX(i, x * mod);
      wPos.setZ(i, z * mod * 0.82);
    }
    waterGeo.computeVertexNormals();

    const waterMat = new THREE.MeshPhysicalMaterial({
      color: 0x2f6c7a,
      roughness: 0.06,
      metalness: 0.12,
      reflectivity: 1.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      transparent: true,
      opacity: 0.92,
    });
    const pond = new THREE.Mesh(waterGeo, waterMat);
    pond.position.y = 0.08;
    pond.receiveShadow = true;
    oasis.add(pond);
    animated.oasisWater = pond;

    // Damp sand shoreline bank
    const bankGeo = new THREE.RingGeometry(8.8, 12.6, 28);
    bankGeo.rotateX(-Math.PI / 2);
    const bankMat = new THREE.MeshStandardMaterial({ color: 0x7b6546, roughness: 0.96 });
    const bank = new THREE.Mesh(bankGeo, bankMat);
    bank.scale.set(1.06, 1, 0.86);
    bank.position.y = 0.04;
    bank.receiveShadow = true;
    oasis.add(bank);

    // Small wooden fishing/water pier extending into pond from SE
    const pier = new THREE.Group();
    pier.position.set(8.6, 0.25, 4.6);
    pier.rotation.y = Math.PI * 0.34;
    addBox(pier, 2.2, 0.14, 5.4, plankWoodMat, 0, 0.12, 0, true);
    [[-0.9, -2.2], [0.9, -2.2], [-0.9, 0], [0.9, 0], [-0.9, 2.2], [0.9, 2.2]].forEach(([px, pz]) => {
      addBox(pier, 0.18, 0.85, 0.18, darkWoodMat, px, -0.1, pz, true);
    });
    addLantern(pier, 0.9, 1.35, -2.2, shared.lanternGlowMat, ironMat, lanternLights, true);
    addBox(pier, 0.12, 1.15, 0.12, darkWoodMat, 0.9, 0.65, -2.2, true);
    oasis.add(pier);

    // Shoreline reeds & cattails
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2 + Math.sin(i * 4.1) * 0.15;
      const dist = 9.4 + (i % 3) * 0.8;
      const rx = Math.cos(a) * dist * 1.05;
      const rz = Math.sin(a) * dist * 0.84;
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 1.0 + (i % 4) * 0.25, 5), reedMat);
      stalk.position.set(rx, 0.45, rz);
      stalk.rotation.set((Math.sin(i) - 0.5) * 0.2, 0, (Math.cos(i) - 0.5) * 0.2);
      oasis.add(stalk);
    }

    // Shoreline flat boulders
    [[-10, -4, 1.8, 0.8, 1.5], [3, -9.5, 2.2, 1.0, 1.6], [-8, 7.2, 1.6, 0.75, 1.4], [11.5, -2, 1.9, 0.9, 1.5]].forEach(
      ([bx, bz, sx, sy, sz]) => {
        const b = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), rockMat);
        b.position.set(bx, sy * 0.35, bz);
        b.scale.set(sx, sy, sz);
        b.castShadow = true;
        b.receiveShadow = true;
        oasis.add(b);
      }
    );

    worldGroup.add(oasis);

    // Lush cottonwood trees framing the oasis
    addDesertTree(ox - 12.5, oz - 6.0, 1.25, 1);
    addDesertTree(ox - 11.0, oz + 7.5, 1.05, 2);
    addDesertTree(ox + 1.5, oz - 12.0, 1.18, 3);
    addDesertTree(ox + 13.0, oz - 5.5, 1.0, 4);
    addDesertTree(ox + 3.5, oz + 11.2, 0.92, 5);

    addCampfire(ox + 12.2, oz + 6.5);
    addHitchingRail(worldGroup, ox + 15.2, oz + 2.5, 3.2, shared.railMat, 0.6);

    locations.push({
      id: 'oasis',
      name: 'Strieborný Potok',
      subtitle: 'Púštna oáza a mólo',
      type: 'oasis',
      x: ox,
      z: oz,
      radius: 18,
    });
  }

  // =========================================================================
  // 2. OLD GOLD MINE (Zlatá Baňa) — NE (92, -78)
  // =========================================================================
  {
    const mx = 92;
    const mz = -78;
    const my = sampleTerrainY(mx, mz);
    const mine = new THREE.Group();
    mine.name = 'OldGoldMine';
    mine.position.set(mx, my, mz);
    mine.rotation.y = -0.55;

    // Carved rocky hillside behind the portal
    const moundOffsets = [
      [0, 3.2, -5.8, 7.6, 5.2, 5.2],
      [-5.2, 2.2, -4.5, 4.8, 3.8, 4.2],
      [5.4, 2.4, -4.2, 5.0, 4.0, 4.2],
      [0, 5.6, -7.2, 5.5, 3.6, 4.2],
    ];
    moundOffsets.forEach(([bx, by, bz, sx, sy, sz], idx) => {
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), rockMat);
      m.position.set(bx, by, bz);
      m.scale.set(sx, sy, sz);
      m.rotation.set(idx * 0.2, idx * 0.7, 0.1);
      m.castShadow = true;
      m.receiveShadow = true;
      mine.add(m);
    });

    // Dark recessed mine shaft tunnel interior
    const darkOpening = new THREE.Mesh(
      new THREE.PlaneGeometry(3.3, 3.4),
      new THREE.MeshBasicMaterial({ color: 0x0b0806 })
    );
    darkOpening.position.set(0, 1.7, -1.6);
    mine.add(darkOpening);

    // Timber portal frame & heavy shoring beams
    addBox(mine, 0.42, 3.9, 0.42, darkWoodMat, -1.85, 1.95, -0.2, true);
    addBox(mine, 0.42, 3.9, 0.42, darkWoodMat, 1.85, 1.95, -0.2, true);
    addBox(mine, 4.4, 0.42, 0.52, darkWoodMat, 0, 3.85, -0.2, true);
    addBox(mine, 0.36, 3.8, 0.36, darkWoodMat, -1.75, 1.9, -1.2, true);
    addBox(mine, 0.36, 3.8, 0.36, darkWoodMat, 1.75, 1.9, -1.2, true);
    addBox(mine, 4.0, 0.36, 0.42, darkWoodMat, 0, 3.7, -1.2, true);

    // Timber awning planks overhead
    addBox(mine, 4.6, 0.14, 2.2, plankWoodMat, 0, 4.05, -0.6, true);

    // Hanging mine entrance lantern
    addLantern(mine, 0, 3.35, -0.05, shared.lanternGlowMat, ironMat, lanternLights, true);

    // Short iron minecart track leading out from shaft
    for (let s = 0; s < 10; s++) {
      const sz = -1.2 + s * 0.95;
      addBox(mine, 1.45, 0.08, 0.16, darkWoodMat, 0, 0.05, sz, false);
    }
    addBox(mine, 0.09, 0.1, 9.2, ironMat, -0.58, 0.12, 3.0, false);
    addBox(mine, 0.09, 0.1, 9.2, ironMat, 0.58, 0.12, 3.0, false);

    // Wooden ore minecart sitting on the rails
    const cart = new THREE.Group();
    cart.position.set(0, 0.58, 4.4);
    addBox(cart, 1.35, 0.72, 1.85, plankWoodMat, 0, 0.18, 0, true);
    // Iron ore nuggets heaped inside
    const oreMat = new THREE.MeshStandardMaterial({ color: 0x3f3730, roughness: 0.75, metalness: 0.35 });
    for (let i = 0; i < 6; i++) {
      const ore = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), oreMat);
      ore.position.set((Math.sin(i * 2.1)) * 0.38, 0.58, (Math.cos(i * 1.7)) * 0.52);
      cart.add(ore);
    }
    // 4 iron cart wheels
    [[-0.58, -0.26, -0.58], [0.58, -0.26, -0.58], [-0.58, -0.26, 0.58], [0.58, -0.26, 0.58]].forEach(
      ([wx, wy, wz]) => {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.12, 10), ironMat);
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, wy, wz);
        cart.add(w);
      }
    );
    mine.add(cart);

    // Props: crates, barrels, wooden shed lean-to
    addBarrel(mine, -3.4, 0, 1.2, shared.barrelMat, ironMat);
    addBarrel(mine, -4.05, 0, 1.65, shared.barrelMat, ironMat);
    addCrate(mine, 3.6, 0, 1.5, 0.9, shared.crateMat, 0.28);
    addCrate(mine, 3.9, 0, 2.5, 0.75, shared.crateMat, -0.15);

    worldGroup.add(mine);
    colliders.push({
      minX: mx - 6.8,
      maxX: mx + 6.8,
      minZ: mz - 6.8,
      maxZ: mz + 2.5,
      maxY: my + 8.5,
    });
    addCampfire(mx - 6.5, mz + 6.8);

    locations.push({
      id: 'mine',
      name: 'Zlatá Baňa',
      subtitle: 'Opustená šachta a vozík',
      type: 'mine',
      x: mx,
      z: mz,
      radius: 16,
    });
  }

  // =========================================================================
  // 3. RED ROCK RANCH (Ranč Červená Skala) — SW (-88, 72)
  // =========================================================================
  {
    const rx = -88;
    const rz = 72;
    const ry = sampleTerrainY(rx, rz);
    const ranch = new THREE.Group();
    ranch.name = 'RedRockRanch';
    ranch.position.set(rx, ry, rz);

    // Small wooden ranch house / cabin
    addBox(ranch, 7.6, 3.4, 5.4, cabinWallMat, 0, 1.85, 0, true);
    addBox(ranch, 7.9, 0.35, 5.7, rockMat, 0, 0.175, 0, true);
    // Pitched cabin roof
    const rLeft = addBox(ranch, 8.2, 0.22, 3.4, roofMat, 0, 4.15, -1.35, true);
    rLeft.rotation.x = -0.36;
    const rRight = addBox(ranch, 8.2, 0.22, 3.4, roofMat, 0, 4.15, 1.35, true);
    rRight.rotation.x = 0.36;
    // Front porch deck & posts
    addBox(ranch, 7.8, 0.28, 2.2, plankWoodMat, 0, 0.14, 3.8, true);
    addBox(ranch, 7.9, 0.14, 2.35, roofMat, 0, 2.75, 3.8, true);
    [-3.6, -1.2, 1.2, 3.6].forEach((px) => {
      addBox(ranch, 0.18, 2.6, 0.18, darkWoodMat, px, 1.45, 4.7, true);
    });
    // Stone chimney
    addBox(ranch, 0.85, 5.2, 0.85, shared.chimneyMat, -3.1, 2.6, -1.6, true);
    // Cabin door & glowing lantern
    addBox(ranch, 1.2, 2.2, 0.14, darkWoodMat, 0, 1.35, 2.72, false);
    addLantern(ranch, 1.2, 2.05, 3.15, shared.lanternGlowMat, ironMat, lanternLights, true);
    // Warm cabin windows
    const winMat = shared.windowWarmMat;
    addBox(ranch, 1.0, 1.15, 0.08, winMat, -2.1, 1.85, 2.72, false);
    addBox(ranch, 1.0, 1.15, 0.08, winMat, 2.1, 1.85, 2.72, false);

    // Tall wooden water tank tower beside cabin
    const wtX = 7.4;
    const wtZ = -2.2;
    [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]].forEach(([lx, lz]) => {
      addBox(ranch, 0.22, 4.8, 0.22, darkWoodMat, wtX + lx, 2.4, wtZ + lz, true);
    });
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 2.6, 14), shared.barrelMat);
    tank.position.set(wtX, 6.0, wtZ);
    tank.castShadow = true;
    ranch.add(tank);
    const tankRoof = new THREE.Mesh(new THREE.ConeGeometry(2.05, 1.15, 14), roofMat);
    tankRoof.position.set(wtX, 7.85, wtZ);
    tankRoof.castShadow = true;
    ranch.add(tankRoof);

    // Iconic spinning wooden ranch windmill
    const wmX = -8.0;
    const wmZ = -4.2;
    [[-0.85, -0.85], [0.85, -0.85], [-0.85, 0.85], [0.85, 0.85]].forEach(([lx, lz]) => {
      const leg = addBox(ranch, 0.16, 8.8, 0.16, darkWoodMat, wmX + lx * 0.65, 4.4, wmZ + lz * 0.65, true);
      leg.rotation.z = lx > 0 ? 0.075 : -0.075;
      leg.rotation.x = lz > 0 ? -0.075 : 0.075;
    });
    const bladesGroup = new THREE.Group();
    bladesGroup.position.set(wmX, 8.8, wmZ + 0.55);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.35, 10), ironMat);
    hub.rotation.x = Math.PI / 2;
    bladesGroup.add(hub);
    for (let i = 0; i < 8; i++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.38, 2.5, 0.05), plankWoodMat);
      const ang = (i / 8) * Math.PI * 2;
      blade.position.set(Math.cos(ang) * 1.35, Math.sin(ang) * 1.35, 0.1);
      blade.rotation.z = ang + Math.PI / 2;
      blade.castShadow = true;
      bladesGroup.add(blade);
    }
    ranch.add(bladesGroup);
    animated.windmillBlades = bladesGroup;

    // Hay bales & split-rail perimeter accents
    addBox(ranch, 1.5, 0.7, 0.9, hayMat, -5.2, 0.35, 2.2, true);
    addBox(ranch, 1.5, 0.7, 0.9, hayMat, -5.6, 0.35, 3.3, true);
    addBox(ranch, 1.5, 0.7, 0.9, hayMat, -5.3, 1.05, 2.7, true);
    addBarrel(ranch, 3.1, 0.28, 3.5, shared.barrelMat, ironMat);
    addCrate(ranch, -3.1, 0.28, 3.5, 0.72, shared.crateMat, 0.12);

    worldGroup.add(ranch);

    // Split-rail fencing behind & along west edge of ranch
    addFence(worldGroup, rx - 11, rz - 9, rx + 11, rz - 9, ry, true);
    addFence(worldGroup, rx - 11, rz - 9, rx - 11, rz + 7, ry, true);

    colliders.push({
      minX: rx - 4.1,
      maxX: rx + 4.1,
      minZ: rz - 2.9,
      maxZ: rz + 3.0,
      maxY: ry + 5.2,
    });
    colliders.push({
      minX: rx + wtX - 1.6,
      maxX: rx + wtX + 1.6,
      minZ: rz + wtZ - 1.6,
      maxZ: rz + wtZ + 1.6,
      maxY: ry + 8.5,
    });
    addDesertTree(rx + 12.2, rz + 4.5, 1.15, 7);

    locations.push({
      id: 'ranch',
      name: 'Ranč Červená Skala',
      subtitle: 'Usadlosť a veterný mlyn',
      type: 'ranch',
      x: rx,
      z: rz,
      radius: 17,
    });
  }

  // =========================================================================
  // 4. CANYON WATCHTOWER (Strážna Veža) — SE (88, 74)
  // =========================================================================
  {
    const tx = 88;
    const tz = 74;
    const ty = sampleTerrainY(tx, tz);
    const tower = new THREE.Group();
    tower.name = 'CanyonWatchtower';
    tower.position.set(tx, ty, tz);

    // 4 heavy corner timber legs
    [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]].forEach(([lx, lz]) => {
      addBox(tower, 0.28, 7.6, 0.28, darkWoodMat, lx, 3.8, lz, true);
    });
    // Cross-bracing
    addBox(tower, 3.3, 0.14, 0.14, darkWoodMat, 0, 2.2, 1.6, false);
    addBox(tower, 3.3, 0.14, 0.14, darkWoodMat, 0, 2.2, -1.6, false);
    addBox(tower, 0.14, 0.14, 3.3, darkWoodMat, 1.6, 2.2, 0, false);
    addBox(tower, 0.14, 0.14, 3.3, darkWoodMat, -1.6, 2.2, 0, false);

    // Observation deck & railings at y=4.8
    addBox(tower, 3.8, 0.24, 3.8, plankWoodMat, 0, 4.8, 0, true);
    addBox(tower, 3.8, 0.12, 0.12, darkWoodMat, 0, 5.75, 1.82, false);
    addBox(tower, 3.8, 0.12, 0.12, darkWoodMat, 0, 5.75, -1.82, false);
    addBox(tower, 0.12, 0.12, 3.8, darkWoodMat, 1.82, 5.75, 0, false);
    addBox(tower, 0.12, 0.12, 3.8, darkWoodMat, -1.82, 5.75, 0, false);

    // Pyramidal wooden canopy roof
    const tRoof = new THREE.Mesh(new THREE.ConeGeometry(3.2, 1.75, 4), roofMat);
    tRoof.position.y = 8.4;
    tRoof.rotation.y = Math.PI / 4;
    tRoof.castShadow = true;
    tower.add(tRoof);

    // Beacon lantern hanging high
    addLantern(tower, 0, 7.1, 0, shared.lanternGlowMat, ironMat, lanternLights, true);

    // Wooden ladder climbing up the south side
    addBox(tower, 0.1, 5.0, 0.1, darkWoodMat, -0.38, 2.45, 1.98, false);
    addBox(tower, 0.1, 5.0, 0.1, darkWoodMat, 0.38, 2.45, 1.98, false);
    for (let r = 0; r < 11; r++) {
      addBox(tower, 0.78, 0.06, 0.06, plankWoodMat, 0, 0.4 + r * 0.42, 1.98, false);
    }

    addCrate(tower, -2.9, 0, 0.6, 0.85, shared.crateMat, 0.2);
    addBarrel(tower, 2.8, 0, -0.5, shared.barrelMat, ironMat);

    worldGroup.add(tower);
    addCampfire(tx - 4.8, tz + 4.4);

    colliders.push({
      minX: tx - 1.9,
      maxX: tx + 1.9,
      minZ: tz - 1.9,
      maxZ: tz + 1.9,
      maxY: ty + 7.8,
    });

    locations.push({
      id: 'tower',
      name: 'Strážna Veža',
      subtitle: 'Kaňonová hliadka',
      type: 'tower',
      x: tx,
      z: tz,
      radius: 15,
    });
  }

  // =========================================================================
  // 5. PIONEER CEMETERY / BOOT HILL (Cintorín) — near Church (34, -56)
  // =========================================================================
  {
    const cx = 34;
    const cz = -56;
    const cy = sampleTerrainY(cx, cz);
    const cem = new THREE.Group();
    cem.name = 'BootHillCemetery';
    cem.position.set(cx, cy, cz);

    // Low weathered perimeter fence
    addFence(worldGroup, cx - 8.5, cz - 7.5, cx + 8.5, cz - 7.5, cy, true);
    addFence(worldGroup, cx - 8.5, cz - 7.5, cx - 8.5, cz + 7.5, cy, true);
    addFence(worldGroup, cx + 8.5, cz - 7.5, cx + 8.5, cz + 7.5, cy, true);
    addFence(worldGroup, cx - 8.5, cz + 7.5, cx - 1.8, cz + 7.5, cy, true);
    addFence(worldGroup, cx + 1.8, cz + 7.5, cx + 8.5, cz + 7.5, cy, true);

    // Rows of wooden crosses & stone headstones
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        const gx = -5.4 + c * 3.5 + Math.sin(r * 3 + c) * 0.35;
        const gz = -4.2 + r * 3.8 + Math.cos(c * 2 + r) * 0.3;
        const tilt = Math.sin(r * 5 + c * 7) * 0.14;
        if ((r + c) % 2 === 0) {
          // Wooden cross
          const cross = new THREE.Group();
          cross.position.set(gx, 0, gz);
          cross.rotation.z = tilt;
          cross.rotation.y = (r - c) * 0.08;
          addBox(cross, 0.16, 1.45, 0.1, darkWoodMat, 0, 0.72, 0, true);
          addBox(cross, 0.85, 0.14, 0.1, darkWoodMat, 0, 1.05, 0, true);
          cem.add(cross);
        } else {
          // Rounded stone headstone
          const stone = addBox(cem, 0.68, 0.96, 0.22, stoneCrossMat, gx, 0.48, gz, true);
          stone.rotation.z = tilt * 0.6;
        }
        // Subtle dirt mound
        const mound = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.14, 1.85), deadGrassMat);
        mound.position.set(gx, 0.05, gz + 1.05);
        mound.receiveShadow = true;
        cem.add(mound);
      }
    }

    // Small flickering lantern at cemetery gate
    addBox(cem, 0.18, 2.5, 0.18, darkWoodMat, -2.0, 1.25, 7.6, true);
    addLantern(cem, -1.65, 2.35, 7.6, shared.lanternGlowMat, ironMat, lanternLights, true);

    worldGroup.add(cem);

    locations.push({
      id: 'cemetery',
      name: 'Cintorín Boot Hill',
      subtitle: 'Hroby priekopníkov',
      type: 'cemetery',
      x: cx,
      z: cz,
      radius: 12,
    });
  }

  // --- Add campfires & map locations for the 4 Outpost Camps ---
  if (campSpots && campSpots.length) {
    const campNames = [
      'Severný Tábor',
      'Východná Hliadka',
      'Západný Tábor',
      'Južný Tábor',
    ];
    campSpots.forEach((camp, idx) => {
      addCampfire(camp.x + 2.6, camp.z - 2.4);
      locations.push({
        id: `camp-${idx}`,
        name: campNames[idx] || `Tábor ${idx + 1}`,
        subtitle: 'Púštne táborisko',
        type: 'camp',
        x: camp.x,
        z: camp.z,
        radius: 12,
      });
    });
  }

  // --- Wooden Crossroads Signposts guiding players visually ---
  addSignpost(-10.5, -36, 0.45);
  addSignpost(10.5, -36, -0.45);
  addSignpost(-28, 13.5, 0.15);
  addSignpost(28, 13.5, -0.15);
  addSignpost(10.5, 36, 0.3);

  // --- Soaring Desert Hawks circling above mesas & valley ---
  const hawkBodyMat = new THREE.MeshStandardMaterial({ color: 0x2a1f18, roughness: 0.85 });
  const hawkConfigs = [
    { cx: 0, cz: -20, radius: 52, y: 42, speed: 0.24 },
    { cx: -75, cz: -65, radius: 34, y: 38, speed: -0.31 },
    { cx: 92, cz: -78, radius: 38, y: 46, speed: 0.28 },
    { cx: -85, cz: 70, radius: 42, y: 44, speed: -0.22 },
    { cx: 88, cz: 72, radius: 36, y: 40, speed: 0.34 },
  ];
  hawkConfigs.forEach((cfg, idx) => {
    const hg = new THREE.Group();
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.15, 5), hawkBodyMat);
    body.rotation.x = Math.PI / 2;
    hg.add(body);

    const wingL = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.06, 0.42), hawkBodyMat);
    wingL.position.set(-0.78, 0.02, 0.05);
    const wingR = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.06, 0.42), hawkBodyMat);
    wingR.position.set(0.78, 0.02, 0.05);
    hg.add(wingL, wingR);

    const startA = idx * 1.4;
    hg.position.set(
      cfg.cx + Math.cos(startA) * cfg.radius,
      cfg.y,
      cfg.cz + Math.sin(startA) * cfg.radius
    );
    worldGroup.add(hg);
    animated.hawks.push({ group: hg, wingL, wingR, ...cfg, angle: startA });
  });

  // --- Map Metadata exported for the Minimap & Full World Map ---
  const mapData = {
    worldLimit: 215,
    terrainSize: 520,
    trails: trailPaths,
    mesas: (mesaConfigs || []).map((m) => ({
      x: m.x,
      z: m.z,
      rBot: m.rBot,
      rTop: m.rTop,
      h: m.h,
    })),
    buildings: [], // filled by town.js
  };

  function update(dt, elapsed, nightFactor = 0) {
    // 1. Spin ranch windmill blades smoothly in desert breeze
    if (animated.windmillBlades) {
      animated.windmillBlades.rotation.z -= dt * (1.2 + Math.sin(elapsed * 0.4) * 0.35);
    }

    // 2. Flicker campfires & scale light richly at night
    const fireScale = THREE.MathUtils.lerp(0.35, 1.55, THREE.MathUtils.clamp(nightFactor, 0, 1));
    for (let i = 0; i < animated.campfires.length; i++) {
      const cf = animated.campfires[i];
      const f = Math.sin(elapsed * 9.5 + cf.phase) * 0.16 + Math.cos(elapsed * 15.2 + cf.phase * 2) * 0.08;
      cf.f1.scale.set(1 + f * 0.4, 1 + f * 0.9, 1 + f * 0.4);
      cf.f2.scale.set(1 - f * 0.3, 1 + f * 1.1, 1 - f * 0.3);
      cf.f1.rotation.y = elapsed * 1.2 + cf.phase;
      cf.light.intensity = Math.max(0.5, (5.5 + f * 3.5) * fireScale);
    }

    // 3. Circle soaring hawks above the desert valley
    for (let i = 0; i < animated.hawks.length; i++) {
      const h = animated.hawks[i];
      h.angle += h.speed * dt;
      const nx = h.cx + Math.cos(h.angle) * h.radius;
      const nz = h.cz + Math.sin(h.angle) * h.radius;
      const ny = h.y + Math.sin(elapsed * 0.7 + i) * 1.8;
      h.group.position.set(nx, ny, nz);
      const tx = -Math.sin(h.angle) * Math.sign(h.speed);
      const tz = Math.cos(h.angle) * Math.sign(h.speed);
      h.group.rotation.y = Math.atan2(tx, tz);
      h.group.rotation.z = Math.sign(h.speed) * -0.22;
      const flap = Math.sin(elapsed * 1.6 + i * 2.1) * 0.12 + 0.08;
      h.wingL.rotation.z = flap;
      h.wingR.rotation.z = -flap;
    }
  }

  return {
    mapData,
    update,
  };
}
