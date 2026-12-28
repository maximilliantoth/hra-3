import * as THREE from 'three';

const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vDir = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uTopColor;
  uniform vec3 uMidColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uGroundColor;
  uniform vec3 uSunDir;
  uniform vec3 uMoonDir;
  uniform vec3 uSunColor;
  uniform vec3 uCloudLitColor;
  uniform vec3 uCloudShadeColor;
  uniform float uNightFactor;
  uniform float uTwilightFactor;
  uniform float uTime;

  varying vec3 vDir;

  // --- Fast deterministic hashes & 2D/3D value noise ---
  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float hash13(vec3 p3) {
    p3 = fract(p3 * 0.1031);
    p3 += dot(p3, p3.zyx + 31.32);
    return fract((p3.x + p3.y) * p3.z);
  }

  vec3 hash33(vec3 p3) {
    p3 = fract(p3 * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yxz + 33.33);
    return fract((p3.xxy + p3.yxx) * p3.zyx);
  }

  vec3 starLayer(vec3 d, float scale, float threshold, float size, float intensity, float twSpeed, float seed) {
    vec3 p = d * scale;
    vec3 cell = floor(p);
    float s = hash13(cell + seed);
    if (s <= threshold) return vec3(0.0);

    vec3 jitter = 0.24 + 0.52 * hash33(cell + seed + 19.3);
    vec3 starDir = normalize(cell + jitter);
    float dist = length(d - starDir) * scale;

    float b = (s - threshold) / (1.0 - threshold);
    float core = smoothstep(size, 0.0, dist);
    float halo = exp(-dist * dist * (2.2 / max(size * size, 0.0001))) * 0.42;
    float tw = 0.72 + 0.28 * sin(uTime * (twSpeed + b * 3.5) + s * 140.0);
    vec3 tint = mix(vec3(0.76, 0.86, 1.0), vec3(1.0, 0.89, 0.72), hash13(cell + seed + 7.1));
    return tint * (core * core + halo) * (0.45 + b * 1.15) * tw * intensity;
  }

  float noise2D(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash12(i);
    float b = hash12(i + vec2(1.0, 0.0));
    float c = hash12(i + vec2(0.0, 1.0));
    float d = hash12(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  // Rotated FBM for organic clouds & nebula (avoids axis-aligned artifacts)
  const mat2 ROT = mat2(0.80, 0.60, -0.60, 0.80);

  float fbm4(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise2D(p);
      p = ROT * p * 2.04 + vec2(17.1, 31.7);
      a *= 0.5;
    }
    return v;
  }

  float fbm3(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 3; i++) {
      v += a * noise2D(p);
      p = ROT * p * 2.08 + vec2(9.2, 13.4);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 d = normalize(vDir);
    float y = d.y;
    float h = clamp(y, 0.0, 1.0);

    // 1. Base Rayleigh-inspired atmospheric gradient
    vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.24, h));
    col = mix(col, uTopColor, smoothstep(0.18, 0.88, h));

    // Subtle below-horizon bounce (important for HDRI IBL reflections!)
    if (y < 0.0) {
      float gFade = smoothstep(0.0, -0.25, y);
      col = mix(uHorizonColor * 0.88, uGroundColor, gFade);
    }

    // 2. Twilight azimuthal glow (fiery sunset around sun, Belt of Venus opposite)
    float sunDot = max(dot(d, uSunDir), 0.0);
    float antiSunDot = max(dot(d, -uSunDir), 0.0);
    float horizonBand = exp(-abs(y) * 5.2);
    vec3 sunsetGlow = vec3(1.0, 0.42, 0.14) * pow(sunDot, 3.0) * horizonBand * uTwilightFactor * 1.15;
    vec3 beltOfVenus = vec3(0.55, 0.30, 0.52) * pow(antiSunDot, 2.0) * smoothstep(0.0, 0.12, h) * exp(-h * 4.5) * uTwilightFactor * 0.65;
    col += sunsetGlow + beltOfVenus;

    // 3. HDR Mie solar scattering, corona & crisp solar disk
    float sunAbove = smoothstep(-0.08, 0.06, uSunDir.y);
    float mieBroad = pow(sunDot, 6.0) * 0.32;
    float mieTight = pow(sunDot, 48.0) * 0.95;
    float sunDisk = smoothstep(0.9990, 0.99955, sunDot) * 4.8;
    float sunHalo = pow(sunDot, 360.0) * 1.8;
    col += uSunColor * (mieBroad + mieTight) * sunAbove;
    col += vec3(1.0, 0.96, 0.86) * (sunHalo + sunDisk) * sunAbove;

    // 4. Night sky: Milky Way band, multi-scale colored stars & cratered Moon
    if (uNightFactor > 0.01) {
      // Tilted galactic plane for Milky Way (seam-free planar projection)
      vec3 galAxis = normalize(vec3(0.58, 0.42, -0.70));
      vec3 galU = normalize(cross(vec3(0.0, 1.0, 0.0), galAxis));
      vec3 galV = cross(galAxis, galU);
      float galLat = abs(dot(d, galAxis));
      float galBand = exp(-galLat * galLat * 14.0) * smoothstep(-0.05, 0.25, y);

      vec2 mwUV = vec2(dot(d, galU), dot(d, galV)) * 2.8;
      float mwStructure = fbm4(mwUV * 2.2 + vec2(3.1, -1.7));
      float dustLane = smoothstep(0.38, 0.66, fbm3(mwUV * 4.4 + vec2(7.3, 2.2)));
      float mwIntensity = galBand * (0.35 + 0.95 * mwStructure) * (1.0 - 0.52 * dustLane);

      // Warm galactic core subtle tint + cool outer spiral arms
      float coreDot = max(dot(d, normalize(vec3(-0.35, 0.38, -0.85))), 0.0);
      vec3 mwCol = mix(vec3(0.24, 0.33, 0.56), vec3(0.56, 0.45, 0.62), pow(coreDot, 3.0));
      col += mwCol * mwIntensity * uNightFactor * 0.46;

      // Crisp smooth round multi-layer twinkling stars with color temperature variety
      if (y > 0.01) {
        float horizonFade = smoothstep(0.01, 0.26, y);

        // Layer A: dense faint pinpoint stars
        vec3 stars = starLayer(d, 175.0, 0.972, 0.14, 1.05, 1.8, 0.0);
        // Layer B: medium bright stars
        stars += starLayer(d, 105.0, 0.986, 0.13, 1.35, 2.2, 41.7);
        // Layer C: sparse bright beacon stars (subtle HDR bloom catch!)
        stars += starLayer(d, 62.0, 0.992, 0.11, 1.65, 2.6, 89.3);

        col += stars * horizonFade * uNightFactor;
      }

      // Detailed procedural Moon with maria shading & cool halo
      float moonAbove = smoothstep(-0.04, 0.10, uMoonDir.y) * uNightFactor;
      float moonDot = max(dot(d, uMoonDir), 0.0);
      vec3 moonHalo = vec3(0.42, 0.56, 0.88) * (pow(moonDot, 18.0) * 0.24 + pow(moonDot, 90.0) * 0.32);
      col += moonHalo * moonAbove;

      float moonMask = smoothstep(0.9983, 0.9989, moonDot);
      if (moonMask > 0.001 && moonAbove > 0.001) {
        vec3 mRight = normalize(cross(vec3(0.0, 1.0, 0.0), uMoonDir));
        vec3 mUp = normalize(cross(uMoonDir, mRight));
        vec2 mUV = vec2(dot(d - uMoonDir, mRight), dot(d - uMoonDir, mUp)) * 19.0;
        float r2 = clamp(dot(mUV, mUV), 0.0, 1.0);
        float sphereLight = sqrt(max(0.0, 1.0 - r2));
        float maria = fbm3(mUV * 2.5 + vec2(4.2, 1.9));
        float albedo = mix(0.68, 1.08, smoothstep(0.32, 0.68, maria));
        vec3 moonSurface = vec3(0.94, 0.96, 1.12) * albedo * (0.55 + 0.55 * sphereLight);
        col = mix(col, moonSurface * 1.65, moonMask * moonAbove);
      }
    }

    // 5. Layered procedural clouds (wispy high cirrus + sunlit sculpted cumulus)
    if (y > 0.015) {
      float cloudFade = smoothstep(0.015, 0.18, y);

      // Project ray onto curved atmospheric shell for realistic perspective
      vec2 pBase = d.xz / (y + 0.16);

      // --- Layer 1: High-altitude wispy cirrus streaks ---
      vec2 cirrusUV = pBase * vec2(0.55, 1.15) + vec2(uTime * 0.006, uTime * 0.002);
      float cStreak = fbm3(cirrusUV * 1.45 + vec2(fbm3(cirrusUV * 0.7), 0.0) * 0.65);
      float cirrus = smoothstep(0.54, 0.82, cStreak) * 0.42 * cloudFade;
      vec3 cirrusCol = mix(uCloudShadeColor, uCloudLitColor, 0.65 + 0.35 * pow(sunDot, 2.0));
      col = mix(col, cirrusCol, cirrus * (1.0 - uNightFactor * 0.65));

      // --- Layer 2: Mid-level sculpted desert cumulus with pseudo-3D sun lighting ---
      vec2 cumUV = pBase * 0.78 + vec2(uTime * 0.011, -uTime * 0.004);
      float density = fbm4(cumUV);
      float coverage = mix(0.46, 0.55, uNightFactor);
      float cumulus = smoothstep(coverage, coverage + 0.28, density);

      if (cumulus > 0.005) {
        // Directional sample toward sun for bright sunlit tops & cool shadowed undersides
        vec2 sunStep = normalize(uSunDir.xz + vec2(0.0001)) * 0.18;
        float shadowSample = fbm3(cumUV + sunStep);
        float lightAmt = clamp((density - shadowSample) * 3.1 + 0.58, 0.0, 1.0);

        // Silver lining forward scattering around sun or moon
        float activeDot = mix(sunDot, max(dot(d, uMoonDir), 0.0), uNightFactor);
        float silverLining = pow(activeDot, 6.0) * (1.0 - cumulus * 0.45) * 0.85;

        vec3 cCol = mix(uCloudShadeColor, uCloudLitColor, lightAmt);
        cCol += mix(uSunColor, vec3(0.45, 0.6, 0.95), uNightFactor) * silverLining * (0.4 + 0.6 * uTwilightFactor + 0.35 * (1.0 - uNightFactor));

        // Soft night visibility (dim silhouetted clouds lit softly by moon)
        float alpha = cumulus * cloudFade * mix(0.86, 0.48, uNightFactor);
        col = mix(col, cCol, alpha);
      }
    }

    // 6. Subtle atmospheric horizon mist band for seamless terrain blend
    float mist = exp(-abs(y) * 14.0) * 0.22;
    col = mix(col, uHorizonColor, mist);

    // Subtle dithering to prevent color banding in smooth sky gradients
    float dither = (hash12(gl_FragCoord.xy) - 0.5) * (1.0 / 255.0);
    col = max(col + dither, 0.0);

    gl_FragColor = vec4(col, 1.0);
  }
`;

export function createHDRISky(renderer, scene) {
  const uniforms = {
    uTopColor: { value: new THREE.Color(0x4a7ea8) },
    uMidColor: { value: new THREE.Color(0xdca977) },
    uHorizonColor: { value: new THREE.Color(0xf4cfa0) },
    uGroundColor: { value: new THREE.Color(0xa67c4e) },
    uSunDir: { value: new THREE.Vector3(0.55, 0.34, -0.76).normalize() },
    uMoonDir: { value: new THREE.Vector3(-0.55, -0.34, 0.76).normalize() },
    uSunColor: { value: new THREE.Color(0xffe0ad) },
    uCloudLitColor: { value: new THREE.Color(0xfff1dc) },
    uCloudShadeColor: { value: new THREE.Color(0x7d8ea6) },
    uNightFactor: { value: 0.0 },
    uTwilightFactor: { value: 0.2 },
    uTime: { value: 0.0 },
  };

  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms,
    vertexShader: SKY_VERTEX_SHADER,
    fragmentShader: SKY_FRAGMENT_SHADER,
  });

  const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(2000, 64, 48), skyMat);
  skyMesh.frustumCulled = false;
  scene.add(skyMesh);

  // Offscreen scene for baking live HDRI IBL reflections via PMREMGenerator
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  const envSkyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms, // Shares live uniforms directly with the main sky dome!
    vertexShader: SKY_VERTEX_SHADER,
    fragmentShader: SKY_FRAGMENT_SHADER,
  });
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(40, 24, 16), envSkyMat));

  let currentEnvRT = null;
  let lastBakeTime = -999;

  function bakeEnvironment(force = false, elapsedSec = 0) {
    if (!force && elapsedSec - lastBakeTime < 2.2) return;
    lastBakeTime = elapsedSec;
    const nextRT = pmrem.fromScene(envScene, 0.025);
    scene.environment = nextRT.texture;
    if (currentEnvRT) {
      currentEnvRT.dispose();
    }
    currentEnvRT = nextRT;
  }

  // Initial bake so PBR reflections look crisp from frame 1
  bakeEnvironment(true, 0);

  return {
    uniforms,
    skyMesh,
    bakeEnvironment,
  };
}
