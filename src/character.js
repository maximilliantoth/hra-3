import * as THREE from 'three';

function addFringeRow(parent, count, width, y, z, length, mat, curveZ = 0, radius = 0.008) {
  const geo = new THREE.BoxGeometry(radius * 2, length, radius * 1.4);
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0 : i / (count - 1) - 0.5;
    const strip = new THREE.Mesh(geo, mat);
    strip.position.set(t * width, y - length / 2, z + Math.cos(t * Math.PI) * curveZ);
    strip.rotation.z = t * 0.08;
    strip.castShadow = true;
    parent.add(strip);
  }
}

export function createOldShatterhandCharacter() {
  const root = new THREE.Group();
  root.name = 'OldShatterhand';

  // Materials — classic warm buckskin, dark leather, brass, steel, burgundy bandana
  const buckskinMat = new THREE.MeshStandardMaterial({
    color: 0xc2955e,
    roughness: 0.92,
    metalness: 0.02,
  });
  const buckskinDarkMat = new THREE.MeshStandardMaterial({
    color: 0x9b7040,
    roughness: 0.94,
    metalness: 0.02,
  });
  const fringeMat = new THREE.MeshStandardMaterial({
    color: 0xa97a46,
    roughness: 0.95,
    metalness: 0.0,
  });
  const leatherDarkMat = new THREE.MeshStandardMaterial({
    color: 0x3b2314,
    roughness: 0.72,
    metalness: 0.08,
  });
  const hatMat = new THREE.MeshStandardMaterial({
    color: 0x4b311e,
    roughness: 0.9,
    metalness: 0.02,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: 0xdcc7a4,
    roughness: 0.9,
  });
  const bandanaMat = new THREE.MeshStandardMaterial({
    color: 0x8b2c20,
    roughness: 0.85,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xd6a67f,
    roughness: 0.8,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x3c2718,
    roughness: 0.9,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a44a,
    roughness: 0.35,
    metalness: 0.85,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x4a4d52,
    roughness: 0.4,
    metalness: 0.82,
  });
  const woodStockMat = new THREE.MeshStandardMaterial({
    color: 0x5c341a,
    roughness: 0.72,
    metalness: 0.05,
  });

  // Body pivot for bounce/lean animation
  const body = new THREE.Group();
  root.add(body);

  // Pelvis / Hips
  const hips = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.26), buckskinDarkMat);
  hips.position.y = 0.94;
  hips.castShadow = true;
  hips.receiveShadow = true;
  body.add(hips);

  // Wide leather gun belt
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, 0.29), leatherDarkMat);
  belt.position.y = 0.97;
  belt.castShadow = true;
  body.add(belt);

  // Brass belt buckle (front is -Z? No: character faces +Z in local space so camera sits at -Z looking +Z)
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.03), brassMat);
  buckle.position.set(0, 0.97, 0.15);
  body.add(buckle);

  // Holster + revolver on right hip (-X when facing +Z)
  const holsterGroup = new THREE.Group();
  holsterGroup.position.set(-0.26, 0.86, 0.02);
  holsterGroup.rotation.z = 0.14;
  const holster = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.12), leatherDarkMat);
  holster.castShadow = true;
  holsterGroup.add(holster);
  const revolverGrip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.1, 0.06), woodStockMat);
  revolverGrip.position.set(-0.01, 0.12, -0.02);
  revolverGrip.rotation.x = -0.35;
  holsterGroup.add(revolverGrip);
  body.add(holsterGroup);

  // Satchel / ammo pouch on left hip (+X)
  const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.17, 0.16), leatherDarkMat);
  pouch.position.set(0.25, 0.86, -0.01);
  pouch.castShadow = true;
  body.add(pouch);
  const pouchFlap = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.17), buckskinDarkMat);
  pouchFlap.position.set(0.25, 0.93, -0.01);
  body.add(pouchFlap);

  // Torso (buckskin hunting coat)
  const torso = new THREE.Group();
  torso.position.y = 1.02;
  body.add(torso);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.28), buckskinMat);
  chest.position.y = 0.28;
  chest.castShadow = true;
  chest.receiveShadow = true;
  torso.add(chest);

  // Coat skirt extending below the belt
  const coatSkirt = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.24, 0.29), buckskinMat);
  coatSkirt.position.y = -0.14;
  coatSkirt.castShadow = true;
  torso.add(coatSkirt);

  // Front V-opening showing lighter frontier shirt
  const shirtFront = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.03), shirtMat);
  shirtFront.position.set(0, 0.33, 0.135);
  torso.add(shirtFront);

  // Cross-body leather bandolier strap
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.68, 0.305), leatherDarkMat);
  strap.position.set(0, 0.26, 0);
  strap.rotation.z = 0.62;
  strap.castShadow = true;
  torso.add(strap);

  // Shoulders yoke (darker suede)
  const yoke = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.13, 0.31), buckskinDarkMat);
  yoke.position.y = 0.51;
  yoke.castShadow = true;
  torso.add(yoke);

  // Iconic Old Shatterhand buckskin FRINGES!
  addFringeRow(torso, 11, 0.44, 0.45, 0.155, 0.11, fringeMat, 0.01); // chest front
  addFringeRow(torso, 11, 0.44, 0.45, -0.155, 0.12, fringeMat, -0.01); // upper back
  addFringeRow(torso, 12, 0.45, -0.24, 0.145, 0.1, fringeMat, 0.01); // front hem
  addFringeRow(torso, 12, 0.45, -0.24, -0.145, 0.1, fringeMat, -0.01); // back hem

  // Burgundy neckerchief / bandana
  const bandana = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.08, 12), bandanaMat);
  bandana.position.y = 0.58;
  bandana.castShadow = true;
  torso.add(bandana);
  const bandanaTail = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.14, 4), bandanaMat);
  bandanaTail.position.set(0, 0.5, 0.15);
  bandanaTail.rotation.x = Math.PI;
  torso.add(bandanaTail);

  // Henry-style lever-action rifle ("Henrystovka") slung across back
  const rifle = new THREE.Group();
  rifle.position.set(0.04, 0.32, -0.185);
  rifle.rotation.z = -0.64;

  const rifleBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.92, 8), steelMat);
  rifleBarrel.position.y = 0.24;
  rifleBarrel.castShadow = true;
  rifle.add(rifleBarrel);

  const magTube = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.65, 8), brassMat);
  magTube.position.set(0, 0.16, -0.02);
  rifle.add(magTube);

  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.17, 0.06), brassMat);
  receiver.position.set(0, -0.18, -0.01);
  receiver.castShadow = true;
  rifle.add(receiver);

  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.34, 0.08), woodStockMat);
  stock.position.set(0, -0.4, -0.025);
  stock.rotation.x = 0.14;
  stock.castShadow = true;
  rifle.add(stock);

  const sling = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.58, 6), leatherDarkMat);
  sling.position.set(0.03, 0.02, 0.03);
  rifle.add(sling);

  torso.add(rifle);

  // Head & Neck
  const headGroup = new THREE.Group();
  headGroup.position.y = 0.64;
  torso.add(headGroup);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.1, 10), skinMat);
  neck.position.y = 0.02;
  headGroup.add(neck);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.24), skinMat);
  head.position.y = 0.17;
  head.castShadow = true;
  headGroup.add(head);

  // Nose
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.06, 0.05), skinMat);
  nose.position.set(0, 0.165, 0.13);
  headGroup.add(nose);

  // Eyes
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x241710, roughness: 0.4 });
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.024, 0.015), eyeMat);
  eyeL.position.set(-0.052, 0.195, 0.122);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.052;
  headGroup.add(eyeL, eyeR);

  // Classic rugged woodsman hair & beard/mustache
  const beard = new THREE.Mesh(new THREE.BoxGeometry(0.245, 0.11, 0.16), hairMat);
  beard.position.set(0, 0.09, 0.055);
  beard.castShadow = true;
  headGroup.add(beard);

  const mustache = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.035, 0.04), hairMat);
  mustache.position.set(0, 0.125, 0.125);
  headGroup.add(mustache);

  const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.15), hairMat);
  hairBack.position.set(0, 0.19, -0.07);
  hairBack.castShadow = true;
  headGroup.add(hairBack);

  // Wide-brimmed frontier / Old Shatterhand hat
  const hatGroup = new THREE.Group();
  hatGroup.position.y = 0.295;
  hatGroup.rotation.x = -0.05;
  headGroup.add(hatGroup);

  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.39, 0.028, 22), hatMat);
  brim.scale.set(0.95, 1, 1.08);
  brim.castShadow = true;
  brim.receiveShadow = true;
  hatGroup.add(brim);

  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.17, 0.17, 16), hatMat);
  crown.position.y = 0.09;
  crown.scale.set(0.92, 1, 1.08);
  crown.castShadow = true;
  hatGroup.add(crown);

  // Pinched crown ridge
  const crownTop = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.28), hatMat);
  crownTop.position.y = 0.17;
  hatGroup.add(crownTop);

  // Leather hatband + brass pin
  const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.173, 0.035, 16), leatherDarkMat);
  hatBand.position.y = 0.03;
  hatBand.scale.set(0.92, 1, 1.08);
  hatGroup.add(hatBand);

  const hatPin = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), brassMat);
  hatPin.position.set(0.155, 0.035, 0.06);
  hatGroup.add(hatPin);

  // Arms
  function createArm(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.3, 0.48, 0);

    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.32, 0.15), buckskinMat);
    upper.position.y = -0.14;
    upper.castShadow = true;
    pivot.add(upper);

    // Sleeve cuff / dark leather bracer
    const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.12, 0.14), buckskinDarkMat);
    cuff.position.y = -0.44;
    cuff.castShadow = true;
    pivot.add(cuff);

    const fore = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.22, 0.13), buckskinMat);
    fore.position.y = -0.34;
    fore.castShadow = true;
    pivot.add(fore);

    // Outer arm fringes
    for (let i = 0; i < 6; i++) {
      const fr = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.016, 0.016), fringeMat);
      fr.position.set(side * 0.095, -0.08 - i * 0.065, -0.01);
      fr.rotation.z = side * 0.65;
      pivot.add(fr);
    }

    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.1, 0.095), skinMat);
    hand.position.y = -0.53;
    hand.castShadow = true;
    pivot.add(hand);

    return pivot;
  }

  const armL = createArm(1);
  const armR = createArm(-1);
  torso.add(armL, armR);

  // Legs with buckskin trousers & riding boots with spurs
  function createLeg(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.125, 0.88, 0);

    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.44, 0.18), buckskinDarkMat);
    thigh.position.y = -0.22;
    thigh.castShadow = true;
    pivot.add(thigh);

    // Trouser side seam fringe
    for (let i = 0; i < 5; i++) {
      const tf = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.015, 0.015), fringeMat);
      tf.position.set(side * 0.095, -0.08 - i * 0.07, 0);
      tf.rotation.z = side * 0.8;
      pivot.add(tf);
    }

    // Tall leather cowboy boot
    const bootShaft = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.36, 0.17), leatherDarkMat);
    bootShaft.position.y = -0.6;
    bootShaft.castShadow = true;
    pivot.add(bootShaft);

    const bootFoot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.27), leatherDarkMat);
    bootFoot.position.set(0, -0.82, 0.055);
    bootFoot.castShadow = true;
    pivot.add(bootFoot);

    // Small brass spur at heel
    const spur = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.012, 8), brassMat);
    spur.position.set(0, -0.81, -0.095);
    spur.rotation.z = Math.PI / 2;
    pivot.add(spur);

    return pivot;
  }

  const legL = createLeg(1);
  const legR = createLeg(-1);
  body.add(legL, legR);

  // Subtle grounded contact shadow blob (helps readability in sand)
  const shadowGeo = new THREE.CircleGeometry(0.45, 20);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x2c1b0c,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.02;
  root.add(contactShadow);

  // Animation state
  let animPhase = 0;

  function updateAnimation(dt, speedRatio, isGrounded) {
    if (!isGrounded) {
      // Mid-air jump pose
      legL.rotation.x = THREE.MathUtils.lerp(legL.rotation.x, 0.38, dt * 10);
      legR.rotation.x = THREE.MathUtils.lerp(legR.rotation.x, -0.25, dt * 10);
      armL.rotation.x = THREE.MathUtils.lerp(armL.rotation.x, -0.45, dt * 10);
      armR.rotation.x = THREE.MathUtils.lerp(armR.rotation.x, 0.35, dt * 10);
      torso.rotation.x = THREE.MathUtils.lerp(torso.rotation.x, 0.12, dt * 10);
      body.position.y = THREE.MathUtils.lerp(body.position.y, 0.03, dt * 10);
      return;
    }

    if (speedRatio > 0.05) {
      const freq = 6.2 + speedRatio * 5.8;
      animPhase += dt * freq;
      const swing = Math.sin(animPhase) * (0.28 + speedRatio * 0.42);
      const bob = Math.abs(Math.cos(animPhase)) * (0.025 + speedRatio * 0.04);

      legL.rotation.x = swing;
      legR.rotation.x = -swing;
      armL.rotation.x = -swing * 0.8;
      armR.rotation.x = swing * 0.8;
      armL.rotation.z = 0.06 + speedRatio * 0.06;
      armR.rotation.z = -0.06 - speedRatio * 0.06;

      body.position.y = bob;
      torso.rotation.x = 0.06 + speedRatio * 0.1;
      torso.rotation.y = Math.sin(animPhase) * 0.08;
      headGroup.rotation.y = -Math.sin(animPhase) * 0.05;
    } else {
      // Calm breathing idle
      animPhase += dt * 1.8;
      const breathe = Math.sin(animPhase) * 0.012;
      legL.rotation.x = THREE.MathUtils.lerp(legL.rotation.x, 0, dt * 8);
      legR.rotation.x = THREE.MathUtils.lerp(legR.rotation.x, 0, dt * 8);
      armL.rotation.x = THREE.MathUtils.lerp(armL.rotation.x, 0.04, dt * 8);
      armR.rotation.x = THREE.MathUtils.lerp(armR.rotation.x, -0.03, dt * 8);
      armL.rotation.z = THREE.MathUtils.lerp(armL.rotation.z, 0.05, dt * 8);
      armR.rotation.z = THREE.MathUtils.lerp(armR.rotation.z, -0.05, dt * 8);
      torso.rotation.x = THREE.MathUtils.lerp(torso.rotation.x, 0.02, dt * 8);
      torso.rotation.y = THREE.MathUtils.lerp(torso.rotation.y, 0, dt * 8);
      headGroup.rotation.y = THREE.MathUtils.lerp(headGroup.rotation.y, Math.sin(animPhase * 0.6) * 0.08, dt * 3);
      body.position.y = THREE.MathUtils.lerp(body.position.y, breathe, dt * 6);
    }
  }

  return {
    root,
    updateAnimation,
    setShadowHeightOffset(heightAboveGround) {
      const s = THREE.MathUtils.clamp(1 - heightAboveGround * 0.25, 0.45, 1);
      contactShadow.scale.set(s, s, 1);
      contactShadow.position.y = -heightAboveGround + 0.03;
      shadowMat.opacity = 0.28 * s;
    },
  };
}
