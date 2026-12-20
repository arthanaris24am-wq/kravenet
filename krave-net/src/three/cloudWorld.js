import * as THREE from 'three';

// Half-resolution volumetric cumulus cloud world with C1 Worley-billow puffs,
// separated near/middle/far cloud banks over deep twilight valleys, crisp pinpoint sun + Mie glow,
// clear path corridor around man & obsidian walkway, and smooth purple -> mauve/peach -> rose-pink progression.
export function createHalfResCloudWorld(renderer, pr = 1, tierOpts = {}) {
 let cloudScale = tierOpts.cloudScale ?? 0.50;
 const cloudRT = new THREE.WebGLRenderTarget(1, 1, {
  type: THREE.HalfFloatType,
  minFilter: THREE.LinearFilter,
  magFilter: THREE.LinearFilter,
  depthBuffer: false
 });

 const cloudScene = new THREE.Scene();
 const cloudCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

 const CLOUD_FOV = 58;
 const uniforms = {
  uTime: { value: 0 },
  uMood: { value: 0 },
  uTwilight: { value: 0 },
  uFallOffset: { value: 0 },
  uAspect: { value: 16 / 9 },
  uTanHalfFov: { value: Math.tan(THREE.MathUtils.degToRad(CLOUD_FOV) * 0.5) },
  uCamPos: { value: new THREE.Vector3() },
  uCamBasis: { value: new THREE.Matrix3() },
  uSunDir: { value: new THREE.Vector3(0.32, 0.075, -0.94).normalize() },
  uPathX: { value: 1.05 },
  uCloudTravel: { value: 0 },
  uRes: { value: new THREE.Vector2(932, 526) },
  uMaxSteps: { value: tierOpts.cloudSteps ?? 28 },
  uUseShadows: { value: tierOpts.cloudShadows ? 1.0 : 0.0 }
 };

 const cloudMat = new THREE.ShaderMaterial({
  depthTest: false,
  depthWrite: false,
  uniforms,
  vertexShader: /* glsl */ `
   varying vec2 vUv;
   void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
   }
  `,
  fragmentShader: /* glsl */ `
   precision highp float;
   varying vec2 vUv;

   uniform float uTime;
   uniform float uMood;
   uniform float uTwilight;
   uniform float uFallOffset;
   uniform float uAspect;
   uniform float uTanHalfFov;
   uniform vec3 uCamPos;
   uniform mat3 uCamBasis;
   uniform vec3 uSunDir;
   uniform float uPathX;
   uniform float uCloudTravel;
   uniform vec2 uRes;
   uniform int uMaxSteps;
   uniform float uUseShadows;

   float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
   }

   vec3 hash33(vec3 p) {
    p = vec3(
     dot(p, vec3(127.1, 311.7, 74.7)),
     dot(p, vec3(269.5, 183.3, 246.1)),
     dot(p, vec3(113.5, 271.9, 124.6))
    );
    return fract(sin(p) * 43758.5453123);
   }

   // C1-continuous 2x2x2 3D metaball puff field (zero grid seams, bulbous cumulus lobes)
   float puff3(vec3 p) {
    vec3 base = floor(p - 0.5);
    vec3 rel = p - base;
    float s = 0.0;
    for (int z = 0; z <= 1; z++) {
     for (int y = 0; y <= 1; y++) {
      for (int x = 0; x <= 1; x++) {
       vec3 o = vec3(float(x), float(y), float(z));
       vec3 seed = o + 0.25 + 0.50 * hash33(base + o);
       vec3 d = rel - seed;
       float d2 = dot(d, d);
       s += smoothstep(0.52, 0.02, d2) * 0.58;
      }
     }
    }
    return clamp(s, 0.0, 1.25);
   }

   float fbmCumulus(vec3 p) {
    float n = puff3(p) * 0.56;
    n += puff3(p * 2.15 + vec3(5.2, 1.9, 7.4)) * 0.29;
    n += puff3(p * 4.45 + vec3(11.1, 4.7, 2.3)) * 0.15;
    return n;
   }

   float valueNoise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
     mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x),
     mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), f.x),
     f.y
    );
   }

   float fbm2(vec2 p) {
    float s = 0.0;
    float a = 0.5;
    mat2 m = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
     s += valueNoise2(p) * a;
     p = m * p * 2.05 + vec2(3.7, 8.3);
     a *= 0.5;
    }
    return s;
   }

   float cloudDensity(vec3 p, float distFromCam, out float heightFrac) {
    // Keep clear corridor directly around the 4m obsidian walkway & man silhouette
    float dx = abs(p.x - uPathX);
    float corridor = mix(smoothstep(2.7, 6.6, dx), 1.0, smoothstep(26.0, 64.0, distFromCam));

    // Undulating 3D cumulus domes: distinct taller mounds on left/right flanks & natural height variation
    float flankLift = smoothstep(5.0, 18.0, dx) * smoothstep(58.0, 12.0, distFromCam) * 3.4;
    float bankMacro = fbm2(p.xz * 0.015 + vec2(uTime * 0.014, uCloudTravel * 0.012));
    float topY = -1.1 + flankLift + (bankMacro - 0.45) * 11.5 * smoothstep(8.0, 46.0, distFromCam);
    float botY = -22.0;

    heightFrac = clamp((p.y - botY) / max(1.0, topY - botY), 0.0, 1.0);
    if (p.y > topY || p.y < botY) return 0.0;

    float hShape = smoothstep(0.0, 0.22, heightFrac) * smoothstep(1.0, 0.56, heightFrac);

    // Distinct floating cumulus archipelagos in near/mid field so deep twilight #0a1420 abyss reads clearly,
    // coalescing gradually into an endless sunset horizon cloud deck
    float weatherA = fbm2(p.xz * 0.024 + vec2(uTime * 0.018, uCloudTravel * 0.015 + 2.7));
    float weatherB = fbm2(p.xz * 0.011 - vec2(uTime * 0.008, uCloudTravel * 0.009 + 5.2));
    float weather = weatherA * 0.65 + weatherB * 0.35;
    float farHorizonFill = smoothstep(54.0, 165.0, distFromCam) * 0.34;
    float cluster = smoothstep(0.515 - farHorizonFill, 0.705 - farHorizonFill * 0.45, weather);
    if (cluster < 0.01) return 0.0;

    vec3 sampleP = p * vec3(0.080, 0.112, 0.080) + vec3(uTime * 0.055, uFallOffset * 0.06, uCloudTravel * 0.04);
    float detail = fbmCumulus(sampleP);

    float erosion = mix(0.29, 0.13, heightFrac);
    float d = cluster * hShape * detail - erosion;
    return clamp(d * 1.65 * corridor, 0.0, 1.0);
   }

   void main() {
    vec2 ndc = vUv * 2.0 - 1.0;
    vec3 localRay = normalize(vec3(ndc.x * uAspect * uTanHalfFov, ndc.y * uTanHalfFov, -1.0));
    vec3 rd = normalize(uCamBasis * localRay);
    vec3 ro = uCamPos;

    // Keyframed mood across purple (0.0) -> mauve/peach middle (0.5) -> rose-pink (1.0)
    // Using exact world palette: #0a1420 (navy), #aea1a1 (mauve), #c0a596 (peach), #fee3c7 (warm light)
    float t1 = smoothstep(0.0, 0.50, uMood);
    float t2 = smoothstep(0.50, 1.0, uMood);

    vec3 colNavy   = vec3(0.039, 0.078, 0.125); // #0a1420
    vec3 colMauve  = vec3(0.682, 0.631, 0.631); // #aea1a1
    vec3 colPeach  = vec3(0.753, 0.647, 0.588); // #c0a596
    vec3 colWarm   = vec3(0.996, 0.890, 0.780); // #fee3c7

    vec3 zenithCol = mix(mix(vec3(0.042, 0.032, 0.140), colNavy, t1), vec3(0.085, 0.030, 0.100), t2);
    vec3 midSkyCol = mix(mix(vec3(0.26, 0.19, 0.47), vec3(0.42, 0.33, 0.40), t1), vec3(0.50, 0.21, 0.38), t2);
    vec3 horizCol  = mix(mix(vec3(0.56, 0.42, 0.68), vec3(0.84, 0.63, 0.54), t1), vec3(0.86, 0.46, 0.56), t2);
    vec3 rimSunCol = mix(mix(vec3(0.96, 0.85, 0.98), colWarm, t1), vec3(1.00, 0.82, 0.82), t2);

    // Stage 2 slow-fall deep violet twilight shift (faint stars + rising pad glow below)
    zenithCol = mix(zenithCol, vec3(0.022, 0.016, 0.068), uTwilight);
    midSkyCol = mix(midSkyCol, vec3(0.118, 0.068, 0.235), uTwilight);
    horizCol  = mix(horizCol,  vec3(0.245, 0.135, 0.375), uTwilight);
    rimSunCol = mix(rimSunCol, vec3(0.76, 0.62, 0.98), uTwilight * 0.65);

    // Map sky gradient cleanly across visible upper FOV (0.0 -> 0.27) so deep #0a1420 navy anchors the upper dome
    float up = clamp(rd.y, -0.45, 1.0);
    vec3 sky = mix(horizCol, midSkyCol, smoothstep(-0.01, 0.10, up));
    sky = mix(sky, zenithCol, smoothstep(0.07, 0.27, up));

    // Faint twinkling stars fading in during violet twilight
    if (uTwilight > 0.02 && rd.y > -0.18) {
     vec2 stUv = rd.xz / (abs(rd.y) + 0.36) * 28.0;
     vec2 stCell = floor(stUv);
     vec2 stF = fract(stUv) - 0.5;
     float stRnd = hash12(stCell);
     if (stRnd > 0.945) {
      float sd = length(stF);
      float tw = 0.62 + 0.38 * sin(uTime * 1.9 + stRnd * 80.0);
      float starMask = smoothstep(0.16, 0.02, sd) * smoothstep(-0.18, 0.22, rd.y);
      sky += vec3(0.90, 0.92, 1.0) * starMask * tw * uTwilight * 1.45;
     }
    }

    // Soft warm-violet glow rising from far below (the registration pad!)
    float belowGlow = pow(clamp(-rd.y, 0.0, 1.0), 1.95) * uTwilight;
    sky += vec3(0.46, 0.28, 0.78) * belowGlow * 0.85;

    // Soft atmospheric scatter + crisp pinpoint low sunset disk (fades gently in twilight)
    float sunDot = max(0.0, dot(rd, uSunDir));
    float sunDisk = smoothstep(0.999970, 0.999995, sunDot);
    float mieWide = pow(sunDot, 3.0) * 0.15 + pow(sunDot, 14.0) * 0.22 + pow(sunDot, 90.0) * 0.20;
    sky += (rimSunCol * mieWide + vec3(1.0, 0.95, 0.88) * sunDisk * 2.4) * (1.0 - uTwilight * 0.75);

    // Two layers of oblique upper wispy cirrus streaks catching the low sun
    if (rd.y > -0.02) {
     vec2 sp = rd.xz / max(0.08, rd.y + 0.06);
     vec2 wUv1 = vec2(sp.x * 0.42 + sp.y * 0.16, sp.y * 0.72 - sp.x * 0.28);
     vec2 wUv2 = vec2(sp.x * 0.26 - sp.y * 0.22, sp.y * 0.55 + sp.x * 0.18);
     float w1 = fbm2(wUv1 * 1.15 + vec2(uTime * 0.012, uCloudTravel * 0.008));
     float w2 = fbm2(wUv2 * 1.85 + vec2(-uTime * 0.009, uCloudTravel * 0.011 + 4.1));
     float cirrus = clamp((smoothstep(0.47, 0.76, w1) * 0.68 + smoothstep(0.50, 0.80, w2) * 0.45), 0.0, 1.0);
     float cMask = cirrus * smoothstep(-0.02, 0.05, rd.y) * smoothstep(0.65, 0.09, rd.y);
     vec3 cirrusLit = mix(midSkyCol * 1.35, rimSunCol, 0.42 + 0.58 * pow(sunDot, 4.0));
     sky = mix(sky, cirrusLit, cMask * 0.56);
    }

    // Raymarch volumetric fluffy cumulus clouds across near / middle / far sea
    if (rd.y < 0.20) {
     float yTop = 5.2;
     float yBot = -21.0;
     float tMin = ro.y > yTop ? (yTop - ro.y) / min(-0.001, rd.y) : 2.8;
     tMin = max(2.8, tMin);
     float tMax = rd.y < -0.006 ? (yBot - ro.y) / rd.y : 200.0;
     tMax = clamp(tMax, tMin + 2.0, 200.0);

     // Gentle sub-step dither + bounded per-step opacity eliminates checkerboard stipple completely
     float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
     const int STEPS = 32;
     int activeSteps = uMaxSteps;
     float trans = 1.0;
     vec3 accum = vec3(0.0);
     float hg = 0.28 + 0.72 * pow(sunDot, 6.0);

     vec3 deepShadow = mix(vec3(0.048, 0.042, 0.130), colNavy * 0.88, t1);
     deepShadow = mix(deepShadow, vec3(0.115, 0.055, 0.125), t2);
     vec3 litMid = mix(mix(vec3(0.56, 0.45, 0.72), mix(colMauve * 0.80, vec3(0.84, 0.64, 0.56), 0.55), t1), vec3(0.84, 0.48, 0.62), t2);
     vec3 litTop = mix(mix(vec3(0.94, 0.82, 0.98), colWarm, t1), vec3(1.00, 0.83, 0.84), t2);

     for (int i = 0; i < STEPS; i++) {
      if (i >= activeSteps || trans < 0.03) break;
      float f0 = float(i) / float(max(1, activeSteps));
      float f1 = float(i + 1) / float(max(1, activeSteps));
      float t0 = mix(tMin, tMax, f0 * f0 * 0.68 + f0 * 0.32);
      float t1s = mix(tMin, tMax, f1 * f1 * 0.68 + f1 * 0.32);
      float dtStep = t1s - t0;
      float t = mix(t0, t1s, 0.28 + ign * 0.44);

      vec3 p = ro + rd * t;
      float hFrac;
      float dens = cloudDensity(p, t, hFrac);
      if (dens > 0.008) {
       float sunTrans = 0.72;
       if (uUseShadows > 0.5) {
        float dmy;
        float sh1 = cloudDensity(p + uSunDir * 2.8, t, dmy);
        float sh2 = cloudDensity(p + uSunDir * 8.0, t, dmy);
        sunTrans = exp(-(sh1 * 1.45 + sh2 * 2.15) * 1.65);
       }

       float rimH = smoothstep(0.10, 0.85, hFrac);
       float lightAmt = clamp(sunTrans * (0.35 + 0.72 * rimH) + 0.16 * hg * sunTrans, 0.0, 1.25);

       float powder = 1.0 - exp(-dens * 2.8);
       vec3 puffCol = mix(deepShadow, mix(litMid, litTop, smoothstep(0.38, 0.92, lightAmt)), lightAmt);
       puffCol += rimSunCol * powder * hg * 0.26 * sunTrans;

       float farHaze = smoothstep(70.0, 195.0, t);
       puffCol = mix(puffCol, horizCol * 0.90, farHaze * 0.72);

       // Clamp per-step alpha <= 0.44 so multi-step integration produces velvety smooth gradients with zero dots
       float stepA = min(0.44, 1.0 - exp(-dens * dtStep * 0.24));
       accum += trans * puffCol * stepA;
       trans *= (1.0 - stepA);
      }
     }

     // Deep dark #0a1420 twilight abyss visible through cloud gaps near viewer, warming softly into horizon glow
     float horizonMist = smoothstep(-0.18, -0.005, rd.y);
     vec3 abyssCol = mix(colNavy * 0.34, horizCol * 0.72, horizonMist * 0.76);
     vec3 behindClouds = mix(abyssCol, sky, smoothstep(-0.025, 0.012, rd.y));
     sky = accum + behindClouds * trans;
    }

    // Lush layered twilight clouds visible when looking downward/sideways during Stage 2 slow sky fall
    if (uTwilight > 0.01) {
     vec2 fallDirUv = rd.xz / (abs(rd.y) + 0.92);
     float scrollUp = uFallOffset * 0.040 + uTime * 0.016;
     vec2 uvFar  = fallDirUv * 1.45 + vec2(uTime * 0.012, scrollUp * 0.45);
     vec2 uvMid  = fallDirUv * 2.35 + vec2(-uTime * 0.018 + 3.2, scrollUp * 0.85);
     vec2 uvNear = fallDirUv * 3.55 + vec2(uTime * 0.024 - 5.1, scrollUp * 1.45);
     float cFar  = fbm2(uvFar);
     float cMid  = fbm2(uvMid);
     float cNear = fbm2(uvNear);
     vec3 twBase   = vec3(0.055, 0.036, 0.140);
     vec3 twViolet = vec3(0.245, 0.145, 0.440);
     vec3 twMauve  = vec3(0.515, 0.315, 0.565);
     vec3 twPeach  = vec3(0.760, 0.485, 0.610);
     float glowBelow = pow(clamp(-rd.y, 0.0, 1.0), 1.35);
     vec3 twSky = mix(twBase, vec3(0.14, 0.085, 0.285), smoothstep(-0.95, 0.15, rd.y));
     twSky = mix(twSky, twViolet, smoothstep(0.36, 0.74, cFar) * 0.68);
     twSky = mix(twSky, twMauve, smoothstep(0.45, 0.82, cMid) * (0.48 + 0.28 * glowBelow));
     twSky += twPeach * smoothstep(0.56, 0.88, cNear) * (0.24 + 0.36 * glowBelow);
     twSky += vec3(0.46, 0.28, 0.76) * pow(clamp(-rd.y, 0.0, 1.0), 2.2) * 0.42;
     // Preserve stars near upper twilight sky; fade out steep raymarched streaks cleanly into twilight layers
     float twMask = uTwilight * smoothstep(0.42, -0.35, rd.y);
     float steepHide = smoothstep(-0.10, -0.45, rd.y) * smoothstep(0.0, 0.25, uTwilight);
     sky = mix(sky, twSky, clamp(max(twMask * 0.94, steepHide), 0.0, 0.98));
    }

    gl_FragColor = vec4(sky, 1.0);
   }
  `
 });

 const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), cloudMat);
 cloudScene.add(quad);

 // World-space SkySphere projected from cloudRT so BOTH main view and Reflector mirror path see crisp HDR clouds
 const bgMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthTest: true,
  depthWrite: false,
  transparent: true,
  uniforms: {
   tCloud: { value: cloudRT.texture },
   uOpacity: { value: 0 },
   uTexel: { value: new THREE.Vector2(1 / 932, 1 / 526) },
   uAspect: uniforms.uAspect,
   uTanHalfFov: uniforms.uTanHalfFov,
   uCamBasis: uniforms.uCamBasis
  },
  vertexShader: /* glsl */ `
   varying vec3 vWorldPos;
   void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
   }
  `,
  fragmentShader: /* glsl */ `
   precision highp float;
   varying vec3 vWorldPos;
   uniform sampler2D tCloud;
   uniform float uOpacity;
   uniform vec2 uTexel;
   uniform float uAspect;
   uniform float uTanHalfFov;
   uniform mat3 uCamBasis;
   void main() {
    if (uOpacity < 0.004) discard;
    vec3 rd = normalize(vWorldPos - cameraPosition);
    vec3 lc = vec3(
     dot(rd, uCamBasis[0]),
     dot(rd, uCamBasis[1]),
     dot(rd, uCamBasis[2])
    );
    float negZ = max(0.18, -lc.z);
    vec2 cUv = vec2(
     lc.x / (negZ * uAspect * uTanHalfFov),
     lc.y / (negZ * uTanHalfFov)
    ) * 0.5 + 0.5;
    cUv = clamp(cUv, uTexel * 1.5, 1.0 - uTexel * 1.5);
    // Soft 5-tap sub-texel tent filter completely erases residual half-res sample grain while keeping billows shapely
    vec2 rg1 = vec2(uTexel.x * 0.72, uTexel.y * 0.32);
    vec2 rg2 = vec2(-uTexel.x * 0.32, uTexel.y * 0.72);
    vec3 c = texture2D(tCloud, cUv).rgb * 0.28 + 0.18 * (
     texture2D(tCloud, cUv + rg1).rgb +
     texture2D(tCloud, cUv - rg1).rgb +
     texture2D(tCloud, cUv + rg2).rgb +
     texture2D(tCloud, cUv - rg2).rgb
    );
    gl_FragColor = vec4(c, uOpacity);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }
  `
 });
 const bgMesh = new THREE.Mesh(new THREE.SphereGeometry(275, 32, 20), bgMat);
 bgMesh.frustumCulled = false;
 bgMesh.renderOrder = -100;

 const camFwd = new THREE.Vector3();
 const camRight = new THREE.Vector3();
 const worldUp = new THREE.Vector3(0, 1, 0);
 const camBack = new THREE.Vector3();
 const dirNorm = new THREE.Vector3();
 const basis4 = new THREE.Matrix4();

 return {
  bgMesh,
  cloudTexture: cloudRT.texture,
  setSize(w, h) {
   const halfScale = cloudScale * Math.min(pr, 1.25);
   const rw = Math.max(128, Math.round(w * halfScale));
   const rh = Math.max(72, Math.round(h * halfScale));
   cloudRT.setSize(rw, rh);
   uniforms.uAspect.value = w / Math.max(1, h);
   uniforms.uRes.value.set(rw, rh);
   bgMat.uniforms.uTexel.value.set(1 / rw, 1 / rh);
  },
  setTier(opts = {}) {
   if (typeof opts.cloudScale === 'number') cloudScale = opts.cloudScale;
   if (typeof opts.cloudSteps === 'number') uniforms.uMaxSteps.value = opts.cloudSteps;
   if (typeof opts.cloudShadows === 'boolean') uniforms.uUseShadows.value = opts.cloudShadows ? 1.0 : 0.0;
  },
  update(cam, jCloud, timeSec, opacity, pathX, camTravel, twilight = 0, fallOff = 0) {
   bgMesh.visible = opacity > 0.004;
   bgMat.uniforms.uOpacity.value = opacity;
   if (!bgMesh.visible) return;

   const mood = THREE.MathUtils.clamp(jCloud, 0, 1);
   uniforms.uMood.value = mood;
   uniforms.uTwilight.value = THREE.MathUtils.clamp(twilight, 0, 1);
   uniforms.uFallOffset.value = fallOff;
   uniforms.uTime.value = timeSec;
   uniforms.uPathX.value = pathX;
   uniforms.uCloudTravel.value = camTravel;
   uniforms.uCamPos.value.copy(cam.position);
   bgMesh.position.copy(cam.position);

   cam.getWorldDirection(camFwd);
   camFwd.y = 0;
   if (camFwd.lengthSq() < 1e-6) camFwd.set(0, 0, -1);
   camFwd.normalize();
   camRight.crossVectors(camFwd, worldUp).normalize();
   camBack.copy(camFwd).negate();
   basis4.makeBasis(camRight, worldUp, camBack);
   uniforms.uCamBasis.value.setFromMatrix4(basis4);

   const elevRad = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(4.4, 2.5, mood));
   const azRight = THREE.MathUtils.lerp(0.36, 0.24, mood);
   dirNorm.set(azRight, Math.sin(elevRad), -0.92).normalize();
   uniforms.uSunDir.value.copy(dirNorm);

   const prevRT = renderer.getRenderTarget();
   const prevTM = renderer.toneMapping;
   renderer.toneMapping = THREE.NoToneMapping;
   renderer.setRenderTarget(cloudRT);
   renderer.clear();
   renderer.render(cloudScene, cloudCam);
   renderer.toneMapping = prevTM;
   renderer.setRenderTarget(prevRT);
  },
  dispose() {
   cloudRT.dispose();
   quad.geometry.dispose();
   cloudMat.dispose();
   bgMesh.geometry.dispose();
   bgMat.dispose();
  }
 };
}
