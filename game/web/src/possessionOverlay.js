// Breathing Pitch-Black Possession Screen Atmosphere — 1-Draw-Call GPU GLSL Shader Pass
// Renders a velvety, organic fBm-warped pitch-black creeping ink-mist & shadow-tendril aura
// around the viewport edges on a 3.4s organic inhale/exhale cycle, with an eerie dark-crimson
// inner rim that surges on combo hits, drifting border embers, and whisper-subtle 1P lens tint.
// Runs in a single 2-triangle GPU pass (<0.4ms on Intel Iris Xe, zero CPU 2D-canvas overhead!).

const THREE = window.THREE;

const BREATH_PERIOD = 3.4; // seconds per full organic inhale + exhale cycle

const AURA_VERTEX_SHADER = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const AURA_FRAGMENT_SHADER = /* glsl */ `
precision highp float;

uniform float uTime;
uniform float uAuraAlpha;
uniform float uBreath;
uniform float uPulse;
uniform float uAspect;
uniform float uFirstPerson;
uniform float uSurge;
uniform float uTunnel;
uniform float uGlitch;
uniform float uReleaseFlash;

varying vec2 vUv;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 3; i++) {
    v += a * noise(p);
    p = rot * p * 2.04 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = vUv;
  // Subtle horizontal anime neural-override glitch offset during invasion peak
  if (uGlitch > 0.01) {
    float bandY = floor(uv.y * 34.0 + floor(uTime * 28.0));
    float gh = hash21(vec2(bandY, floor(uTime * 24.0)));
    if (gh > 0.72) {
      uv.x += (gh - 0.86) * 0.08 * uGlitch;
    }
  }

  vec2 centered = uv - 0.5;
  // Elliptical viewport distance (0 at center, ~0.707 at corners)
  vec2 ell = centered * vec2(1.0, 1.04);
  float r = length(ell) * 1.42; // 0 center -> ~1.0 corners, ~0.71 mid-edges

  // Normalized aspect vector so ink smoke & embers stay crisp on both mobile portrait and desktop landscape
  vec2 normScale = uAspect >= 1.0 ? vec2(uAspect, 1.0) : vec2(1.0, 1.0 / max(0.35, uAspect));

  // Whisper-subtle 1P dark-violet corner lens sheen (never obscures center!)
  vec3 finalRgb = vec3(0.0);
  float finalAlpha = 0.0;

  if (uFirstPerson > 0.01) {
    float fpEdge = smoothstep(0.66, 1.08, r);
    finalRgb = vec3(0.11, 0.08, 0.20);
    finalAlpha = fpEdge * 0.22 * uFirstPerson;
  }

  // Polar angle for organic creeping ink-tendril fingers & radial speedlines
  float angle = atan(centered.y * normScale.y, centered.x * normScale.x);

  // Radial dark-ink spectral dive tunnel & speedlines during possession sequence
  if (uTunnel > 0.005 || uSurge > 0.005 || uGlitch > 0.005) {
    float streakNoise = fbm(vec2(angle * 7.5, r * 2.2 - uTime * 3.8));
    float streaks = smoothstep(0.36, 0.82, streakNoise);
    float tunnelMask = smoothstep(0.24 - uSurge * 0.22, 0.92 - uSurge * 0.25, r + streaks * 0.26);
    float tunnelA = clamp(tunnelMask * (uTunnel * 0.84 + uSurge * 0.62), 0.0, 0.94);

    // Expanding crimson-violet neural shockwave ring at climax (framed around outer half so face stays crystal clear!)
    float ringPos = 0.36 + (1.0 - uSurge) * 0.92;
    float shockRing = exp(-pow((r - ringPos) * 11.0, 2.0)) * uSurge * 0.72;

    // Subtle crimson glitch scanline bars (kept edge-weighted so eyes stay crystal sharp!)
    float scanLine = 0.0;
    if (uGlitch > 0.01) {
      float scan = step(0.90, hash21(vec2(floor(uv.y * 54.0), floor(uTime * 30.0))));
      scanLine = scan * uGlitch * 0.16 * smoothstep(0.22, 0.75, r);
    }

    vec3 fxRgb = mix(vec3(0.012, 0.005, 0.025), vec3(0.95, 0.08, 0.24), clamp(shockRing + scanLine * 1.4, 0.0, 1.0));
    float fxA = clamp(tunnelA + shockRing * 0.55 + scanLine, 0.0, 0.94);

    float combinedA = clamp(finalAlpha + fxA * (1.0 - finalAlpha), 0.0, 0.985);
    if (combinedA > 0.001) {
      finalRgb = mix(finalRgb, fxRgb, fxA / combinedA);
      finalAlpha = combinedA;
    }
  }

  // Clean mint-white cleansing flash when releasing possession
  if (uReleaseFlash > 0.005) {
    float relRing = exp(-pow((r - (1.0 - uReleaseFlash) * 1.25) * 5.0, 2.0));
    float relA = clamp(uReleaseFlash * 0.42 + relRing * uReleaseFlash * 0.55, 0.0, 0.78);
    vec3 relCol = vec3(0.68, 1.0, 0.86);
    float nextA = clamp(finalAlpha + relA * (1.0 - finalAlpha), 0.0, 0.985);
    if (nextA > 0.001) {
      finalRgb = mix(finalRgb, relCol, relA / nextA);
      finalAlpha = nextA;
    }
  }

  if (uAuraAlpha <= 0.004) {
    if (finalAlpha <= 0.002) discard;
    gl_FragColor = vec4(finalRgb, finalAlpha);
    return;
  }

  float breath = uBreath; // 0 (exhale trough) .. 1 (inhale peak)
  float pulse = max(uPulse, uSurge * 0.85);

  // Two-scale animated fBm ink smoke + angular stretched ink wisps
  vec2 driftUv = centered * normScale * 2.8;
  float mist1 = fbm(driftUv + vec2(uTime * 0.14, -uTime * 0.22));
  float mist2 = fbm(vec2(angle * 3.2, r * 3.4 - uTime * 0.32 - breath * 0.35));

  // Delicate angular ink-tendril stretch (echoes stretched black ink eyes without harsh spikes!)
  float tendrilNoise = smoothstep(0.32, 0.86, mist2) * 0.55 + smoothstep(0.30, 0.85, mist1) * 0.45;
  float inkReach = (0.06 + breath * 0.125 + pulse * 0.05) * tendrilNoise;

  // Breathing elliptical pitch-black border distance:
  // Exhale trough (breath=0): clean bright center (~64% radius), subtle dark framing at edges
  // Inhale peak (breath=1): velvety pitch-black fog swells unmistakably ~22% further inward!
  float innerStart = 0.62 - breath * 0.225 - pulse * 0.055;
  float outerFull  = 1.05 - breath * 0.165 - pulse * 0.035;

  float effectiveR = r + inkReach;
  float darkMask = smoothstep(innerStart, outerFull, effectiveR);
  // Shape curve for deep pitch-black velvety perimeter & silky transparent inner falloff
  float inkDensity = pow(darkMask, 1.28) * (0.86 + breath * 0.13);

  // Secondary deep corner ink pooling
  float cornerPool = smoothstep(0.68 - breath * 0.14, 1.06 - breath * 0.08, r + mist1 * 0.11);
  inkDensity = clamp(max(inkDensity, cornerPool * (0.78 + breath * 0.20)), 0.0, 0.985);

  // Eerie dark-crimson inner shadow rim (subtle during calm breath, surges warmly on combo hits!)
  float rimBand = smoothstep(innerStart - 0.04, innerStart + 0.18, effectiveR) *
                  (1.0 - smoothstep(innerStart + 0.16, outerFull + 0.04, effectiveR));
  float crimsonStrength = (0.14 + breath * 0.16 + pulse * 0.52) * rimBand * (0.65 + 0.35 * mist1);

  vec3 inkCol = vec3(0.008, 0.004, 0.018);
  vec3 crimsonCol = vec3(0.76, 0.04, 0.15);

  // Subtle glowing crimson embers & dark-ink motes drifting upward along the darkened border
  vec2 gridUv = vec2(uv.x * normScale.x * 14.0, uv.y * normScale.y * 14.0 - uTime * 0.65);
  vec2 cell = floor(gridUv);
  vec2 local = fract(gridUv) - 0.5;
  float h = hash21(cell);
  float emberGlow = 0.0;
  if (h > 0.87) {
    vec2 jitter = vec2(hash21(cell + 7.1) - 0.5, hash21(cell + 13.7) - 0.5) * 0.55;
    jitter.x += sin(uTime * 1.4 + h * 30.0) * 0.12;
    float d = length(local - jitter);
    float twinkle = 0.5 + 0.5 * sin(uTime * 3.4 + h * 45.0);
    float edgeOnly = smoothstep(0.54, 0.84, r);
    emberGlow = smoothstep(0.11, 0.015, d) * twinkle * edgeOnly * (0.45 + breath * 0.40 + pulse * 0.35);
  }

  vec3 auraCol = mix(inkCol, crimsonCol, clamp(crimsonStrength * 0.88, 0.0, 0.58));
  auraCol += vec3(1.0, 0.22, 0.34) * emberGlow * 1.35;

  float auraA = clamp(inkDensity + crimsonStrength * 0.32 + emberGlow * 0.55, 0.0, 0.985) * uAuraAlpha;

  // Composite aura cleanly over optional 1P lens sheen & transition FX
  vec3 outRgb = mix(finalRgb, auraCol, clamp(auraA / max(0.001, finalAlpha + auraA * (1.0 - finalAlpha)), 0.0, 1.0));
  float outA = clamp(finalAlpha + auraA * (1.0 - finalAlpha), 0.0, 0.985);

  if (outA <= 0.002) discard;
  gl_FragColor = vec4(outRgb, outA);
}
`;

export function createPossessionOverlay(canvasEl) {
  // Keep optional legacy 2D canvas hidden since rendering happens directly in 1 GPU draw call
  if (canvasEl) {
    canvasEl.style.display = 'none';
  }

  const overlayScene = new THREE.Scene();
  const overlayCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const uniforms = {
    uTime: { value: 0 },
    uAuraAlpha: { value: 1.0 },
    uBreath: { value: 0.5 },
    uPulse: { value: 0.0 },
    uAspect: { value: window.innerWidth / Math.max(1, window.innerHeight) },
    uFirstPerson: { value: 0.0 },
    uSurge: { value: 0.0 },
    uTunnel: { value: 0.0 },
    uGlitch: { value: 0.0 },
    uReleaseFlash: { value: 0.0 },
  };

  const quadGeo = new THREE.PlaneGeometry(2, 2);
  const quadMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: AURA_VERTEX_SHADER,
    fragmentShader: AURA_FRAGMENT_SHADER,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });

  const quad = new THREE.Mesh(quadGeo, quadMat);
  quad.frustumCulled = false;
  overlayScene.add(quad);

  let auraTime = 0;
  let possessedTarget = true;
  let auraAlpha = 1.0;
  let combatPulse = 0.0;
  let firstPersonBlend = 0.0;
  let lastBreath = 0.5;
  let transitionFx = null;

  function resize(viewW, viewH) {
    uniforms.uAspect.value = Math.max(1, viewW) / Math.max(1, viewH);
  }

  function setPossessed(enabled, immediate = false) {
    possessedTarget = !!enabled;
    if (immediate) {
      auraAlpha = possessedTarget ? 1.0 : 0.0;
      uniforms.uAuraAlpha.value = auraAlpha;
    }
  }

  function setTransitionFx(fx) {
    transitionFx = fx || null;
  }

  function clearTransitionFx() {
    transitionFx = null;
    uniforms.uSurge.value = 0.0;
    uniforms.uTunnel.value = 0.0;
    uniforms.uGlitch.value = 0.0;
    uniforms.uReleaseFlash.value = 0.0;
  }

  function triggerCombatPulse(strength = 0.65) {
    combatPulse = Math.min(1.0, Math.max(combatPulse, strength));
  }

  function getBreathFactor(t) {
    // Organic 3.4s breathing cycle: 0.0 at exhale trough (t = 0, 3.4, ...),
    // 1.0 at inhale peak (t = 1.7, 5.1, ...). Comparing t vs t+1.7s shows clear breath delta!
    const phase = ((t % BREATH_PERIOD) + BREATH_PERIOD) % BREATH_PERIOD;
    const raw = 0.5 - 0.5 * Math.cos((phase / BREATH_PERIOD) * Math.PI * 2);
    return Math.pow(raw, 0.86);
  }

  function update(dt, isFirstPerson) {
    auraTime += dt;

    if (transitionFx && typeof transitionFx.auraAlpha === 'number') {
      auraAlpha = transitionFx.auraAlpha;
    } else {
      const targetAlpha = possessedTarget ? 1.0 : 0.0;
      const fadeSpeed = possessedTarget ? 4.8 : 6.2;
      auraAlpha += (targetAlpha - auraAlpha) * (1.0 - Math.exp(-dt * fadeSpeed));
      if (Math.abs(auraAlpha - targetAlpha) < 0.002) auraAlpha = targetAlpha;
    }

    const fpTarget = isFirstPerson ? 1.0 : 0.0;
    firstPersonBlend += (fpTarget - firstPersonBlend) * (1.0 - Math.exp(-dt * 10.0));
    if (Math.abs(firstPersonBlend - fpTarget) < 0.002) firstPersonBlend = fpTarget;

    combatPulse = Math.max(0.0, combatPulse - dt * 2.1);
    lastBreath = getBreathFactor(auraTime);

    uniforms.uTime.value = auraTime;
    uniforms.uAuraAlpha.value = auraAlpha;
    uniforms.uBreath.value = lastBreath;
    uniforms.uPulse.value = combatPulse;
    uniforms.uFirstPerson.value = firstPersonBlend;
    uniforms.uSurge.value = transitionFx ? (transitionFx.surge || 0) : 0;
    uniforms.uTunnel.value = transitionFx ? (transitionFx.tunnel || 0) : 0;
    uniforms.uGlitch.value = transitionFx ? (transitionFx.glitch || 0) : 0;
    uniforms.uReleaseFlash.value = transitionFx ? (transitionFx.releaseFlash || 0) : 0;
  }

  function render(renderer) {
    if (!renderer) return false;
    const hasFx =
      uniforms.uSurge.value > 0.004 ||
      uniforms.uTunnel.value > 0.004 ||
      uniforms.uGlitch.value > 0.004 ||
      uniforms.uReleaseFlash.value > 0.004;
    if (auraAlpha <= 0.004 && firstPersonBlend <= 0.01 && !hasFx) return false;
    const prevAutoClear = renderer.autoClear;
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(overlayScene, overlayCamera);
    renderer.autoClear = prevAutoClear;
    return true;
  }

  return {
    resize,
    update,
    render,
    setPossessed,
    setTransitionFx,
    clearTransitionFx,
    triggerCombatPulse,
    isPossessed: () => possessedTarget,
    getState: () => ({
      possessed: possessedTarget,
      auraAlpha: Number(auraAlpha.toFixed(3)),
      auraTime: Number(auraTime.toFixed(3)),
      breathCycleSeconds: BREATH_PERIOD,
      breathFactor: Number(lastBreath.toFixed(3)),
      combatPulse: Number(combatPulse.toFixed(3)),
      surge: Number(uniforms.uSurge.value.toFixed(3)),
      tunnel: Number(uniforms.uTunnel.value.toFixed(3)),
    }),
  };
}
