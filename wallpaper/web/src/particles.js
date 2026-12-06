// Atmospheric Summer Particles:
// 1. Floating Cyan-White Bokeh Sparkles / Fireflies (#E8FFFF core / #7CE8FF halo)
// 2. Drifting Backlit White Summer Petals / Dandelion Motes
// Ultra-lightweight: 2 GPU point draw calls, audio-reactive glow pulse!

const THREE = window.THREE;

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

export function createSummerParticles() {
  const group = new THREE.Group();
  group.name = 'SummerParticles';

  const rand = mulberry32(884210);

  // --- 1. Luminous Cyan-White Fireflies / Bokeh Light Motes ---
  const maxFireflies = 64;
  const fPos = new Float32Array(maxFireflies * 3);
  const fMeta = new Float32Array(maxFireflies * 4); // size, phase, speed, colorMix

  for (let i = 0; i < maxFireflies; i++) {
    // Cluster naturally over the lakeside grass, lower horizon & gently around character
    const isGrassZone = i < 42;
    const x = isGrassZone ? (-0.25 + rand() * 2.65) : (-2.1 + rand() * 4.4);
    const y = isGrassZone ? (-0.22 + rand() * 0.92) : (0.10 + rand() * 1.65);
    const z = isGrassZone ? (-0.20 + rand() * 1.95) : (-0.80 + rand() * 2.10);

    fPos[i * 3 + 0] = x;
    fPos[i * 3 + 1] = y;
    fPos[i * 3 + 2] = z;

    fMeta[i * 4 + 0] = 28.0 + rand() * 44.0; // pixel size @ 1x dpr (luminous Blue Sky bokeh orbs!)
    fMeta[i * 4 + 1] = rand() * Math.PI * 2; // twinkle phase
    fMeta[i * 4 + 2] = 0.45 + rand() * 0.85; // drift speed
    fMeta[i * 4 + 3] = rand(); // 0 = cool cyan-white, 1 = warm sunlit cream-white
  }

  const fGeo = new THREE.BufferGeometry();
  fGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
  fGeo.setAttribute('aMeta', new THREE.BufferAttribute(fMeta, 4));

  const fUniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: 1 },
    uWindStrength: { value: 1.0 },
    uAudioEnergy: { value: 0.0 },
    uDensity: { value: 1.0 },
  };

  const fMat = new THREE.ShaderMaterial({
    uniforms: fUniforms,
    vertexShader: /* glsl */ `
      attribute vec4 aMeta;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uWindStrength;
      uniform float uAudioEnergy;

      varying float vTwinkle;
      varying float vColorMix;

      void main() {
        float size = aMeta.x;
        float phase = aMeta.y;
        float spd = aMeta.z;
        vColorMix = aMeta.w;

        float t = uTime * spd;
        // Lazy upward float & gentle summer breeze drift wrapping smoothly
        vec3 p = position;
        p.x += sin(t * 0.72 + phase) * 0.16 + fract(t * 0.035 * max(0.2, uWindStrength) + phase * 0.159) * 0.65 - 0.32;
        p.y += fract(t * 0.065 + phase * 0.318) * 0.58 - 0.14 + sin(t * 1.15 + phase * 1.3) * 0.05;
        p.z += cos(t * 0.61 + phase * 0.8) * 0.12;

        float lifeFade = sin(fract(t * 0.065 + phase * 0.318) * 3.14159);
        float pulse = 0.52 + 0.48 * sin(uTime * (1.4 + spd * 0.9) + phase * 2.1);
        vTwinkle = lifeFade * (pulse + uAudioEnergy * 0.55);

        vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPos;
        gl_PointSize = size * uPixelRatio * (3.6 / max(1.2, -mvPos.z)) * (0.85 + 0.25 * pulse + uAudioEnergy * 0.28);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying float vTwinkle;
      varying float vColorMix;
      uniform float uDensity;

      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c) * 2.0;
        if (d > 1.0) discard;

        // Crisp bright core + dreamy soft cyan-white anime bokeh halo (just like Blue Sky!)
        float core = exp(-d * d * 12.5);
        float halo = pow(max(0.0, 1.0 - d), 2.6) * 0.65;

        vec3 cyanHalo = vec3(0.486, 0.910, 1.000); // #7CE8FF
        vec3 warmHalo = vec3(0.950, 1.000, 0.780); // warm summer sunlight mote
        vec3 coreCol  = vec3(0.940, 1.000, 1.000); // #E8FFFF

        vec3 col = mix(cyanHalo, warmHalo, vColorMix * 0.45) * halo + coreCol * core;
        float alpha = clamp((core * 1.15 + halo * 0.92) * vTwinkle * min(1.3, uDensity), 0.0, 1.0);
        gl_FragColor = vec4(col, alpha * 0.95);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });

  const fireflies = new THREE.Points(fGeo, fMat);
  fireflies.frustumCulled = false;
  fireflies.renderOrder = 25;
  group.add(fireflies);

  // --- 2. Drifting Backlit White Summer Petals / Meadow Wisps ---
  const maxPetals = 26;
  const pPos = new Float32Array(maxPetals * 3);
  const pMeta = new Float32Array(maxPetals * 4);

  for (let i = 0; i < maxPetals; i++) {
    pPos[i * 3 + 0] = -2.4 + rand() * 4.8;
    pPos[i * 3 + 1] = -0.15 + rand() * 1.95;
    pPos[i * 3 + 2] = -0.35 + rand() * 2.05;

    pMeta[i * 4 + 0] = 8.0 + rand() * 9.0; // pixel size
    pMeta[i * 4 + 1] = rand() * Math.PI * 2; // spin phase
    pMeta[i * 4 + 2] = 0.55 + rand() * 0.65; // speed
    pMeta[i * 4 + 3] = rand();
  }

  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute('aMeta', new THREE.BufferAttribute(pMeta, 4));

  const pUniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: 1 },
    uWindStrength: { value: 1.0 },
    uDensity: { value: 1.0 },
  };

  const pMat = new THREE.ShaderMaterial({
    uniforms: pUniforms,
    vertexShader: /* glsl */ `
      attribute vec4 aMeta;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uWindStrength;

      varying float vAngle;
      varying float vAlpha;

      void main() {
        float size = aMeta.x;
        float phase = aMeta.y;
        float spd = aMeta.z;

        float wind = max(0.15, uWindStrength);
        float cycle = fract(uTime * 0.042 * spd * (0.5 + 0.5 * wind) + aMeta.w);
        vec3 p = position;
        p.x = mix(-2.6, 2.7, cycle);
        p.y += sin(uTime * 1.3 * spd + phase) * 0.14 - cycle * 0.35 + 0.20;
        p.z += cos(uTime * 0.9 * spd + phase) * 0.10;

        vAngle = uTime * (1.8 + spd) + phase;
        vAlpha = sin(cycle * 3.14159);

        vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPos;
        gl_PointSize = size * uPixelRatio * (3.6 / max(1.2, -mvPos.z));
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying float vAngle;
      varying float vAlpha;
      uniform float uDensity;

      void main() {
        vec2 c = (gl_PointCoord - 0.5) * 2.0;
        float ca = cos(vAngle), sa = sin(vAngle);
        vec2 r = mat2(ca, -sa, sa, ca) * c;

        // Soft elliptical sunlit anime flower petal silhouette
        float d = length(vec2(r.x * 1.15, r.y * 2.15));
        float mask = smoothstep(0.95, 0.45, d);
        if (mask < 0.05) discard;

        vec3 col = mix(vec3(0.95, 0.99, 1.0), vec3(1.0, 0.99, 0.88), smoothstep(-0.5, 0.6, r.x));
        gl_FragColor = vec4(col, mask * vAlpha * min(1.0, uDensity) * 0.82);
      }
    `,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });

  const petals = new THREE.Points(pGeo, pMat);
  petals.frustumCulled = false;
  petals.renderOrder = 26;
  group.add(petals);

  return {
    group,
    update(time, state) {
      const dens = state.sparkleDensity;
      const fCount = Math.round(Math.min(maxFireflies, Math.max(0, 32 * dens)));
      const pCount = Math.round(Math.min(maxPetals, Math.max(0, 14 * dens)));
      fGeo.setDrawRange(0, fCount);
      pGeo.setDrawRange(0, pCount);

      fUniforms.uTime.value = time;
      fUniforms.uPixelRatio.value = state.pixelRatio;
      fUniforms.uWindStrength.value = state.windStrength;
      fUniforms.uAudioEnergy.value = state.audioEnergy;
      fUniforms.uDensity.value = dens;

      pUniforms.uTime.value = time;
      pUniforms.uPixelRatio.value = state.pixelRatio;
      pUniforms.uWindStrength.value = state.windStrength;
      pUniforms.uDensity.value = dens;
    },
    dispose() {
      fGeo.dispose();
      fMat.dispose();
      pGeo.dispose();
      pMat.dispose();
    },
  };
}
