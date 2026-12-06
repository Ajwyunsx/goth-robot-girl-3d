// Stylized Makoto Shinkai Lakeside Grassy Knoll + Clumped Wind-Swaying Anime Grass
// + Meadow Daisies + Iconic Blue Sky Backlit (#E9FFA4-#F5FFB1) Foreground Framing Grass
// Engineered for Intel Iris Xe: 5 ultra-lightweight GPU-instanced draw calls total.

const THREE = window.THREE;

// Golden right-third character anchor on the serene lakeside meadow terrace
export const CHAR_ANCHOR = {
  x: 0.80,
  z: 0.16,
};

// Curved natural lakeside shoreline x-coordinate as a function of depth z
// Keeps x < 44% mirror lake & all 4 wind turbine reflections completely unobstructed!
export function getShorelineX(z) {
  return -0.22 - 0.12 * Math.sin(z * 0.72 + 0.30) - 0.14 * z;
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Gentle, low, gracefully sculpted anime lakeside embankment heightfield
// Rises softly from waterline (y ~ -0.18) up to a comfortable terrace (y ~ +0.02..0.04)
// under the character, and rolls gently to y ~ +0.13 on the far right (NEVER a steep wedge!)
export function getHillHeight(x, z) {
  const shoreX = getShorelineX(z);
  const dx = x - shoreX;

  // Gentle lush bank rising smoothly from mirror lake up to meadow terrace
  const bankRise = smoothstep(-0.22, 0.85, dx) * 0.185;

  // Soft far-right hillock roll (starts past her left boot at x > 1.45)
  const rightRoll = smoothstep(1.42, 3.25, x) * 0.115;

  // Subtle rounded cushion dome front-to-back
  const depthDome = -0.042 * (z - 0.14) * (z - 0.14) + 0.008 * Math.sin(x * 1.15 + z * 0.85);

  // Delicate natural meadow undulation
  const ripple = 0.008 * Math.sin(x * 1.9 - z * 1.3) * smoothstep(0.0, 0.65, dx);

  // Smooth dip below waterline left of shore
  const lakeDip = -0.18 * (1.0 - smoothstep(-0.30, 0.10, dx));

  const rawH = -0.155 + bankRise + rightRoll + depthDome + ripple + lakeDip;

  // Gently level a plush meadow cushion terrace directly under her seated footprint
  // so hips, resting right palm (-X), tucked right boot, and raised left boot (+X)
  // ALL make simultaneous zero-floating ground contact!
  const seatDist = Math.hypot((x - CHAR_ANCHOR.x) * 0.85, (z - (CHAR_ANCHOR.z + 0.12)) * 1.15);
  const terraceBlend = 1.0 - smoothstep(0.32, 0.78, seatDist);
  const terraceY = 0.028;

  return rawH * (1.0 - terraceBlend * 0.88) + terraceY * (terraceBlend * 0.88);
}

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

// ---------------------------------------------------------------------------
// 1. Cel-Shaded Painted Anime Knoll Surface Mesh (3-Band Makoto Shinkai Gouache)
// ---------------------------------------------------------------------------
function createKnollTerrain(sharedUniforms) {
  const width = 5.4;
  const depth = 4.6;
  const segX = 76;
  const segZ = 56;
  const centerX = 1.48;
  const centerZ = 0.42;

  const geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const wx = pos.getX(i) + centerX;
    const wz = pos.getZ(i) + centerZ;
    const wy = getHillHeight(wx, wz);
    pos.setXYZ(i, wx, wy, wz);
  }
  geo.computeVertexNormals();

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedUniforms.uTime,
      uCharPos: sharedUniforms.uCharPos,
      uShadowRadius: sharedUniforms.uShadowRadius,
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec3 vWorldPos;
      varying vec3 vNormal;

      uniform float uTime;
      uniform vec2 uCharPos;
      uniform float uShadowRadius;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.5);
        return fract(p.x * p.y);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec3 p = vWorldPos;
        float shoreX = -0.22 - 0.12 * sin(p.z * 0.72 + 0.30) - 0.14 * p.z;
        float dx = p.x - shoreX;

        // Crisp organic anime lakeside shoreline edge (clean painted contour!)
        float shoreNoise = (vnoise(p.xz * 5.2) - 0.5) * 0.075 + (vnoise(p.xz * 12.0) - 0.5) * 0.028;
        float alpha = smoothstep(-0.016, 0.016, dx + shoreNoise);
        alpha *= smoothstep(-1.75, -1.05, p.z);
        if (alpha < 0.02) discard;

        // Top-left ~32 deg summer sunlight
        vec3 sunDir = normalize(vec3(-0.68, 0.65, 0.34));
        float ndl = dot(normalize(vNormal), sunDir);

        // Painterly anime brushstroke grass contours & sunlit meadow patches
        float paintBroad = vnoise(p.xz * 2.2 + vec2(1.7, 0.4));
        float paintTuft  = vnoise(vec2(p.x * 9.5 + p.z * 2.0, p.z * 6.5));
        float lightVal = ndl * 0.70 + 0.34 + (paintBroad - 0.5) * 0.28 + (paintTuft - 0.5) * 0.12 + smoothstep(-0.12, 0.14, p.y) * 0.18;

        // Rich Makoto Shinkai gouache summer meadow greens
        vec3 colDeepTeal  = vec3(0.145, 0.445, 0.435); // #25716F cool emerald-teal shadow
        vec3 colMidGreen  = vec3(0.305, 0.695, 0.365); // #4EB15D lush summer green
        vec3 colSunCrest  = vec3(0.575, 0.870, 0.395); // #93DE65 bright sunlit turf
        vec3 colWarmPatch = vec3(0.765, 0.945, 0.485); // #C3F17C warm sunlit highlight

        vec3 col = colDeepTeal;
        col = mix(col, colMidGreen,  smoothstep(0.45, 0.56, lightVal));
        col = mix(col, colSunCrest,  smoothstep(0.67, 0.78, lightVal));
        col = mix(col, colWarmPatch, smoothstep(0.86, 0.98, lightVal) * 0.72);

        // Cool azure-emerald water bounce along the shoreline edge
        float nearWater = 1.0 - smoothstep(0.0, 0.36, dx);
        col = mix(col, vec3(0.155, 0.485, 0.560), nearWater * 0.58);

        // Delicate luminous #C8F8FF water-kiss highlight right along the lake seam
        float foam = smoothstep(0.055, 0.0, abs(dx + shoreNoise - 0.015)) * (0.55 + 0.45 * sin(p.z * 7.0 + uTime * 1.5));
        col = mix(col, vec3(0.78, 0.97, 0.99), foam * 0.45);

        // Subtle sweeping sunlight breeze wave across the meadow
        float windWave = 0.5 + 0.5 * sin(p.x * 1.4 - uTime * 1.15 + p.z * 0.85);
        col += vec3(0.04, 0.06, 0.015) * windWave * smoothstep(0.08, 0.65, dx);

        // Soft stylized cool emerald-indigo contact shadow directly beneath ALL 4 seated contacts!
        // Hip center, Hand.R viewer-left (-0.42, 0.14), Boot.R center-front (-0.02, 0.30), Boot.L viewer-right (+0.42, 0.34)
        vec2 cRel = p.xz - uCharPos;
        float dHip   = length((cRel - vec2(0.02, 0.02)) * vec2(1.05, 1.35));
        float dHandR = length((cRel - vec2(-0.42, 0.14)) * vec2(2.25, 2.25));
        float dBootR = length((cRel - vec2(-0.02, 0.30)) * vec2(1.55, 1.85));
        float dBootL = length((cRel - vec2(0.42, 0.34)) * vec2(1.50, 1.65));

        float r = max(0.15, uShadowRadius);
        float shad = 0.0;
        shad = max(shad, smoothstep(0.50 * r, 0.08 * r, dHip) * 0.80);
        shad = max(shad, smoothstep(0.26 * r, 0.04 * r, dHandR) * 0.64);
        shad = max(shad, smoothstep(0.35 * r, 0.06 * r, dBootR) * 0.72);
        shad = max(shad, smoothstep(0.36 * r, 0.06 * r, dBootL) * 0.78);

        vec3 shadowTint = vec3(0.085, 0.265, 0.395); // rich grounded blue-emerald anime cast shadow
        col = mix(col, shadowTint, clamp(shad, 0.0, 0.82));

        // Soft sky-blue atmospheric distance haze at far back edge
        float backHaze = smoothstep(-0.42, -1.55, p.z);
        col = mix(col, vec3(0.44, 0.78, 0.96), backHaze * 0.44);

        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: true,
    toneMapped: false,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 1;
  return mesh;
}

// ---------------------------------------------------------------------------
// Graceful Curved Tapered Anime Grass Blade Geometry
// ---------------------------------------------------------------------------
function createBladeGeometry(segments = 5, baseHalfWidth = 0.014, archFactor = 0.26) {
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const widthProfile =
      i === segments ? 0.0 : Math.pow(1.0 - t, 0.80) * (0.88 + 0.28 * Math.sin(t * Math.PI * 0.85));
    const hw = baseHalfWidth * widthProfile;
    const y = t;
    const archZ = t * t * archFactor;

    if (i === segments) {
      positions.push(0, y, archZ);
      uvs.push(0.5, t);
    } else {
      positions.push(-hw, y, archZ);
      uvs.push(0.0, t);
      positions.push(hw, y, archZ);
      uvs.push(1.0, t);
    }
  }

  for (let i = 0; i < segments; i++) {
    const row0 = i * 2;
    if (i < segments - 1) {
      const row1 = (i + 1) * 2;
      indices.push(row0, row0 + 1, row1);
      indices.push(row0 + 1, row1 + 1, row1);
    } else {
      const tipIdx = segments * 2;
      indices.push(row0, row0 + 1, tipIdx);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

// ---------------------------------------------------------------------------
// 2. Clumped Plush Wind-Swaying Anime Meadow Grass (3,200 blades, 1 draw call)
//    Naturally clumped & softly tiered so character sits ON TOP of the grass!
// ---------------------------------------------------------------------------
function createMeadowGrass(sharedUniforms, count = 3200) {
  const baseGeo = createBladeGeometry(5, 0.0135, 0.28);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = baseGeo.index;
  geo.attributes.position = baseGeo.attributes.position;
  geo.attributes.uv = baseGeo.attributes.uv;

  const offsets = new Float32Array(count * 3);
  const scaleRot = new Float32Array(count * 4);
  const colorVar = new Float32Array(count * 3);

  const rand = mulberry32(20260722);

  // Create organic tuft clump centers so the meadow has painted anime patches & rhythm
  const clumpCount = 340;
  const clumps = [];
  let cTries = 0;
  while (clumps.length < clumpCount && cTries < 2500) {
    cTries++;
    const x = -0.20 + Math.pow(rand(), 0.88) * 3.25;
    const z = -1.15 + rand() * 3.05;
    const dxShore = x - getShorelineX(z);
    if (dxShore < 0.02 || z < -1.25 || z > 1.95) continue;
    clumps.push({
      x,
      z,
      hue: rand(),
      size: 0.72 + rand() * 0.56,
    });
  }

  let placed = 0;
  let attempts = 0;

  // First place 26 delicate curved sunlit blades specifically hugging just in front of both boot soles
  // so her lace-up platform boots look 100% nestled inside real 3D grass!
  for (let b = 0; b < 26; b++) {
    const isLeftBoot = b < 14;
    const bx = CHAR_ANCHOR.x + (isLeftBoot ? (0.28 + rand() * 0.28) : (-0.16 + rand() * 0.30));
    const bz = CHAR_ANCHOR.z + (isLeftBoot ? (0.40 + rand() * 0.16) : (0.38 + rand() * 0.14));
    const by = getHillHeight(bx, bz);
    offsets[placed * 3 + 0] = bx;
    offsets[placed * 3 + 1] = by - 0.006;
    offsets[placed * 3 + 2] = bz;
    scaleRot[placed * 4 + 0] = 0.80 + rand() * 0.45;
    scaleRot[placed * 4 + 1] = 0.072 + rand() * 0.044;
    scaleRot[placed * 4 + 2] = rand() * Math.PI * 2;
    scaleRot[placed * 4 + 3] = 0.25 + rand() * 0.35;
    colorVar[placed * 3 + 0] = 0.45 + rand() * 0.55;
    colorVar[placed * 3 + 1] = 0.90 + rand() * 0.20;
    colorVar[placed * 3 + 2] = rand() * Math.PI * 2;
    placed++;
  }

  while (placed < count && attempts < count * 8) {
    attempts++;
    let x, z, tuftHue;

    if (rand() < 0.66 && clumps.length > 0) {
      // Spawn inside an organic meadow tuft clump
      const cl = clumps[Math.floor(rand() * clumps.length)];
      const ang = rand() * Math.PI * 2;
      const rad = Math.sqrt(rand()) * 0.16;
      x = cl.x + Math.cos(ang) * rad;
      z = cl.z + Math.sin(ang) * rad;
      tuftHue = cl.hue * 0.75 + rand() * 0.25;
    } else if (rand() < 0.28) {
      // Dedicated crisp lakeside bank tufts framing the left shoreline transition
      z = -0.65 + rand() * 2.55;
      x = getShorelineX(z) + 0.02 + rand() * 0.28;
      tuftHue = 0.15 + rand() * 0.45;
    } else {
      // Gentle scattered fill across meadow & shoreline
      x = -0.22 + rand() * 3.25;
      z = -1.10 + rand() * 2.95;
      tuftHue = rand();
    }

    const shoreX = getShorelineX(z);
    const dxShore = x - shoreX;
    if (dxShore < 0.0 || z < -1.25 || z > 1.98) continue;

    const y = getHillHeight(x, z);
    const cdx = x - CHAR_ANCHOR.x;
    const cdz = z - CHAR_ANCHOR.z;
    const distChar = Math.hypot(cdx, cdz);

    // Sculpt plush soft meadow heights around her exact seated silhouette:
    // Short plush cushion beneath hips/boots/hand so zero weeds poke through her dress/socks,
    // while delicate 7-12cm sunlit blades curl lovingly right in front of her boots & palm!
    const distFootprint = Math.hypot(cdx * 0.90, (cdz - 0.14) * 1.10);
    const distHandR = Math.hypot(cdx + 0.40, cdz - 0.10);
    let hScale = 0.085 + rand() * 0.085;
    if (distFootprint < 0.40 || distHandR < 0.22) {
      hScale = 0.028 + rand() * 0.032;
    } else if (distFootprint < 0.68) {
      // Delicate sunlit tufts kissing around boots & right palm for genuine 3D grass depth
      hScale = 0.062 + rand() * 0.058;
    } else if (x > 1.65) {
      hScale = 0.105 + rand() * 0.095;
    }

    // Taper smoothly down right at the water edge
    hScale *= smoothstep(0.0, 0.24, dxShore) * 0.55 + 0.45;

    const wScale = 0.75 + rand() * 0.55;
    const rotY = rand() * Math.PI * 2;
    const lean = 0.24 + rand() * 0.42;

    offsets[placed * 3 + 0] = x;
    offsets[placed * 3 + 1] = y - 0.006;
    offsets[placed * 3 + 2] = z;

    scaleRot[placed * 4 + 0] = wScale;
    scaleRot[placed * 4 + 1] = hScale;
    scaleRot[placed * 4 + 2] = rotY;
    scaleRot[placed * 4 + 3] = lean;

    colorVar[placed * 3 + 0] = tuftHue;
    colorVar[placed * 3 + 1] = 0.85 + rand() * 0.26;
    colorVar[placed * 3 + 2] = rand() * Math.PI * 2;
    placed++;
  }

  geo.instanceCount = placed;
  geo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offsets, 3));
  geo.setAttribute('aScaleRot', new THREE.InstancedBufferAttribute(scaleRot, 4));
  geo.setAttribute('aColorVar', new THREE.InstancedBufferAttribute(colorVar, 3));

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedUniforms.uTime,
      uWindStrength: sharedUniforms.uWindStrength,
      uAudioEnergy: sharedUniforms.uAudioEnergy,
      uCharPos: sharedUniforms.uCharPos,
      uShadowRadius: sharedUniforms.uShadowRadius,
    },
    vertexShader: /* glsl */ `
      attribute vec3 aOffset;
      attribute vec4 aScaleRot;
      attribute vec3 aColorVar;

      uniform float uTime;
      uniform float uWindStrength;
      uniform float uAudioEnergy;

      varying vec2 vUv;
      varying vec3 vColorVar;
      varying vec3 vWorldPos;
      varying float vGust;

      void main() {
        vUv = uv;
        vColorVar = aColorVar;

        float wScale = aScaleRot.x;
        float hScale = aScaleRot.y;
        float rotY   = aScaleRot.z;
        float lean   = aScaleRot.w;

        vec3 local = vec3(position.x * wScale, position.y * hScale, position.z * hScale);

        float c = cos(rotY), s = sin(rotY);
        vec3 rot = vec3(c * local.x - s * local.z, local.y, s * local.x + c * local.z);

        // Flowing summer breeze gust waves rippling left-to-right across the meadow
        float wind = max(0.06, uWindStrength) * (1.0 + uAudioEnergy * 0.35);
        float t = uTime;
        float waveMain = sin(aOffset.x * 1.55 - t * 2.10 + aOffset.z * 0.78);
        float waveGust = sin(aOffset.x * 0.62 - t * 0.88 + aOffset.z * 0.40) * 0.5 + 0.5;
        float flutter  = sin(t * 4.0 + aColorVar.z) * 0.14;
        float bend = pow(uv.y, 1.72);

        float swayX = (0.34 * lean + (0.48 * waveMain + 0.52 * waveGust + flutter) * 0.40 * wind) * hScale * bend;
        float swayZ = (0.15 * cos(aOffset.x * 1.2 - t * 1.65 + aColorVar.z)) * hScale * bend * wind;
        float droopY = -0.22 * (swayX * swayX + swayZ * swayZ) / max(0.03, hScale);

        vec3 worldPos = aOffset + rot + vec3(swayX, droopY, swayZ);
        vWorldPos = worldPos;
        vGust = clamp(waveGust * 0.7 + waveMain * 0.3, 0.0, 1.0);

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      varying vec3 vColorVar;
      varying vec3 vWorldPos;
      varying float vGust;

      uniform vec2 uCharPos;
      uniform float uShadowRadius;

      void main() {
        float h = vUv.y;

        // Lush Makoto Shinkai gouache summer grass: rich emerald-teal roots -> vibrant green -> sunlit lime tips
        vec3 rootCol = mix(vec3(0.145, 0.455, 0.395), vec3(0.205, 0.545, 0.355), vColorVar.x);
        vec3 midCol  = mix(vec3(0.320, 0.735, 0.385), vec3(0.495, 0.835, 0.415), vColorVar.x);
        vec3 tipCol  = mix(vec3(0.765, 0.955, 0.485), vec3(0.925, 1.000, 0.645), vColorVar.x);

        vec3 col = mix(rootCol, midCol, smoothstep(0.08, 0.55, h));
        col = mix(col, tipCol, smoothstep(0.52, 0.96, h));

        // Sunlit wind-gust shimmer
        col += vec3(0.075, 0.095, 0.025) * vGust * smoothstep(0.45, 1.0, h);
        col *= vColorVar.y;

        // Grounded cool blue-emerald cast shadow beneath ALL 4 seated contacts (Hip, Hand.R, Boot.R, Boot.L)
        vec2 cRel = vWorldPos.xz - uCharPos;
        float r = max(0.15, uShadowRadius);
        float dHip   = length((cRel - vec2(0.02, 0.02)) * vec2(1.05, 1.32));
        float dHandR = length((cRel - vec2(-0.42, 0.14)) * vec2(2.15, 2.15));
        float dBootR = length((cRel - vec2(-0.02, 0.30)) * vec2(1.55, 1.80));
        float dBootL = length((cRel - vec2(0.42, 0.34)) * vec2(1.48, 1.62));
        float sMask = max(
          max(
            smoothstep(0.50 * r, 0.10 * r, dHip),
            smoothstep(0.26 * r, 0.04 * r, dHandR) * 0.82
          ),
          max(
            smoothstep(0.36 * r, 0.06 * r, dBootR) * 0.90,
            smoothstep(0.38 * r, 0.06 * r, dBootL) * 0.96
          )
        );
        float charShad = sMask * (1.0 - h * 0.42);
        col = mix(col, vec3(0.085, 0.265, 0.395), charShad * 0.76);

        // Cool atmospheric horizon blend at back of hill
        float backFade = smoothstep(-0.48, -1.35, vWorldPos.z);
        col = mix(col, vec3(0.44, 0.78, 0.95), backFade * 0.36);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.DoubleSide,
    toneMapped: false,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  baseGeo.dispose();
  return mesh;
}

// ---------------------------------------------------------------------------
// 3. Cute Stylized Meadow Daisies & Sky-Blue Wildflowers (80 blossoms, 1 draw call)
// ---------------------------------------------------------------------------
function createMeadowFlowers(sharedUniforms, count = 80) {
  const baseGeo = new THREE.PlaneGeometry(1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = baseGeo.index;
  geo.attributes.position = baseGeo.attributes.position;
  geo.attributes.uv = baseGeo.attributes.uv;

  const offsets = new Float32Array(count * 3);
  const meta = new Float32Array(count * 4);

  const rand = mulberry32(991744);
  let placed = 0;
  let attempts = 0;

  while (placed < count && attempts < count * 12) {
    attempts++;
    let x, z;
    if (rand() < 0.48) {
      const ang = rand() * Math.PI * 2;
      const rad = 0.40 + rand() * 0.92;
      x = CHAR_ANCHOR.x + Math.cos(ang) * rad;
      z = CHAR_ANCHOR.z + Math.sin(ang) * rad * 0.72;
    } else {
      x = -0.05 + rand() * 2.75;
      z = -0.70 + rand() * 2.15;
    }

    const shoreX = getShorelineX(z);
    if (x - shoreX < 0.14 || z < -0.90 || z > 1.72) continue;

    // Clean full seated-silhouette exclusion zone (zero daisies poking through Boot.L, thigh, or Hand.R!)
    const fdx = x - CHAR_ANCHOR.x;
    const fdz = z - CHAR_ANCHOR.z;
    if (fdx > -0.58 && fdx < 0.64 && fdz > -0.26 && fdz < 0.60) continue;

    const y = getHillHeight(x, z);
    const stemH = 0.055 + rand() * 0.075;

    offsets[placed * 3 + 0] = x;
    offsets[placed * 3 + 1] = y + stemH;
    offsets[placed * 3 + 2] = z;

    meta[placed * 4 + 0] = 0.032 + rand() * 0.024;
    meta[placed * 4 + 1] = stemH;
    meta[placed * 4 + 2] = rand() * Math.PI * 2;
    const tRoll = rand();
    meta[placed * 4 + 3] = tRoll < 0.68 ? 0.0 : tRoll < 0.86 ? 1.0 : 2.0;
    placed++;
  }

  geo.instanceCount = placed;
  geo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offsets, 3));
  geo.setAttribute('aMeta', new THREE.InstancedBufferAttribute(meta, 4));

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedUniforms.uTime,
      uWindStrength: sharedUniforms.uWindStrength,
      uAudioEnergy: sharedUniforms.uAudioEnergy,
    },
    vertexShader: /* glsl */ `
      attribute vec3 aOffset;
      attribute vec4 aMeta;

      uniform float uTime;
      uniform float uWindStrength;
      uniform float uAudioEnergy;

      varying vec2 vUv;
      varying float vType;
      varying float vPhase;

      void main() {
        vUv = uv;
        vType = aMeta.w;
        vPhase = aMeta.z;

        float size = aMeta.x;
        float stemH = aMeta.y;
        float wind = max(0.06, uWindStrength) * (1.0 + uAudioEnergy * 0.35);

        float waveMain = sin(aOffset.x * 1.55 - uTime * 2.10 + aOffset.z * 0.78);
        float waveGust = sin(aOffset.x * 0.62 - uTime * 0.88 + aOffset.z * 0.40) * 0.5 + 0.5;
        float swayX = (0.06 + (0.48 * waveMain + 0.52 * waveGust) * 0.36 * wind) * stemH;
        float swayZ = 0.12 * cos(aOffset.x * 1.2 - uTime * 1.65 + aMeta.z) * stemH * wind;

        vec3 center = aOffset + vec3(swayX, 0.0, swayZ);

        vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camUp    = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec3 worldPos = center + (camRight * position.x + camUp * position.y) * size;

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      varying float vType;
      varying float vPhase;

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        float ang = atan(p.y, p.x) + vPhase;

        float petalEdge = 0.62 + 0.28 * cos(ang * 5.0);
        float petalMask = smoothstep(petalEdge + 0.08, petalEdge - 0.06, r);
        if (petalMask < 0.05) discard;

        float centerMask = smoothstep(0.30, 0.22, r);

        vec3 petalCol = vec3(0.99, 1.0, 0.99);
        vec3 centerCol = vec3(1.00, 0.88, 0.36);
        if (vType > 0.5 && vType < 1.5) {
          petalCol = vec3(1.00, 0.98, 0.74);
          centerCol = vec3(0.98, 0.78, 0.24);
        } else if (vType >= 1.5) {
          petalCol = vec3(0.68, 0.90, 1.00);
          centerCol = vec3(1.00, 0.94, 0.55);
        }

        petalCol = mix(petalCol, petalCol * vec3(0.84, 0.92, 0.98), smoothstep(0.1, -0.7, p.y) * 0.42);
        vec3 col = mix(petalCol, centerCol, centerMask);

        gl_FragColor = vec4(col, petalMask);
      }
    `,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  baseGeo.dispose();
  return mesh;
}

// ---------------------------------------------------------------------------
// 4. Signature Blue Sky (青空) Sweeping Backlit Foreground Framing Grass
//    Clearly visible luminous #E9FFA4 -> #F5FFB1 curved anime silhouettes along
//    the bottom-right & lower edge (leaving a clean framing window for the hero!)
// ---------------------------------------------------------------------------
function createForegroundBacklitGrass(sharedUniforms) {
  // Smooth 8-segment arched backlit blades framing bottom-right (x ≈ 58%..100%)
  // without angular spikes extending onto the far-left lakeside hill edge!
  const bladeCount = 52;
  const baseGeo = createBladeGeometry(8, 0.025, 0.34);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = baseGeo.index;
  geo.attributes.position = baseGeo.attributes.position;
  geo.attributes.uv = baseGeo.attributes.uv;

  const offsets = new Float32Array(bladeCount * 3);
  const scaleRot = new Float32Array(bladeCount * 4);
  const colorVar = new Float32Array(bladeCount * 3);

  const rand = mulberry32(420799);
  for (let i = 0; i < bladeCount; i++) {
    const t = i / (bladeCount - 1);
    const z = 1.98 + rand() * 0.42;
    // Frame cleanly across bottom-right (screen x ≈ 57%..100% -> world x in [+0.18, +1.42] at z≈2.15)
    const x = 0.18 + Math.pow(t, 0.84) * 1.24 + (rand() - 0.5) * 0.06;
    const bottomEdgeY = 0.22 + (z - 2.0) * 0.06;
    const y = bottomEdgeY - 0.065 - rand() * 0.035;

    // Gentle low curve under her boots (x = 0.18..0.68), iconic sweeping tall backlit grass on far-right (x > 0.72)
    const rightFrame = smoothstep(0.62, 1.12, x);
    const charWindow = smoothstep(0.18, 0.38, x) * (1.0 - smoothstep(0.56, 0.80, x));

    let h = 0.15 + rand() * 0.11;
    h *= 1.0 - charWindow * 0.32;
    h += rightFrame * (0.20 + rand() * 0.25);

    const w = 0.74 + rand() * 0.56 + rightFrame * 0.26;
    const rotY = -0.35 + rand() * 0.75;
    const lean = 0.38 + rand() * 0.44;

    offsets[i * 3 + 0] = x;
    offsets[i * 3 + 1] = y;
    offsets[i * 3 + 2] = z;

    scaleRot[i * 4 + 0] = w;
    scaleRot[i * 4 + 1] = h;
    scaleRot[i * 4 + 2] = rotY;
    scaleRot[i * 4 + 3] = lean;

    colorVar[i * 3 + 0] = rand();
    colorVar[i * 3 + 1] = 0.96 + rand() * 0.08;
    colorVar[i * 3 + 2] = rand() * Math.PI * 2;
  }

  geo.instanceCount = bladeCount;
  geo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offsets, 3));
  geo.setAttribute('aScaleRot', new THREE.InstancedBufferAttribute(scaleRot, 4));
  geo.setAttribute('aColorVar', new THREE.InstancedBufferAttribute(colorVar, 3));

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedUniforms.uTime,
      uWindStrength: sharedUniforms.uWindStrength,
      uAudioEnergy: sharedUniforms.uAudioEnergy,
    },
    vertexShader: /* glsl */ `
      attribute vec3 aOffset;
      attribute vec4 aScaleRot;
      attribute vec3 aColorVar;

      uniform float uTime;
      uniform float uWindStrength;
      uniform float uAudioEnergy;

      varying vec2 vUv;
      varying vec3 vColorVar;

      void main() {
        vUv = uv;
        vColorVar = aColorVar;

        float wScale = aScaleRot.x;
        float hScale = aScaleRot.y;
        float rotY   = aScaleRot.z;
        float lean   = aScaleRot.w;

        vec3 local = vec3(position.x * wScale, position.y * hScale, position.z * hScale);
        float c = cos(rotY), s = sin(rotY);
        vec3 rot = vec3(c * local.x - s * local.z, local.y, s * local.x + c * local.z);

        float wind = max(0.08, uWindStrength) * (1.0 + uAudioEnergy * 0.28);
        float t = uTime;
        float bend = pow(uv.y, 1.65);

        float sway = (sin(t * 1.12 + aColorVar.z + aOffset.x * 1.1) * 0.22 +
                      sin(t * 0.52 - aOffset.x * 0.7) * 0.14) * wind;
        float dispX = (0.36 * lean + sway) * hScale * bend;
        float dispZ = 0.06 * cos(t * 0.92 + aColorVar.z) * hScale * bend * wind;
        float droopY = -0.18 * (dispX * dispX) / max(0.06, hScale);

        vec3 worldPos = aOffset + rot + vec3(dispX, droopY, dispZ);
        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      varying vec3 vColorVar;

      void main() {
        float h = vUv.y;
        // Exact Blue Sky (青空) backlit yellow-lime anime grass (#C8F680 -> #E9FFA4 -> #F5FFB1)
        vec3 baseCol = mix(vec3(0.68, 0.93, 0.48), vec3(0.80, 0.97, 0.54), vColorVar.x);
        vec3 midCol  = vec3(0.914, 1.000, 0.643); // #E9FFA4
        vec3 tipCol  = vec3(0.961, 1.000, 0.694); // #F5FFB1

        vec3 col = mix(baseCol, midCol, smoothstep(0.05, 0.48, h));
        col = mix(col, tipCol, smoothstep(0.45, 0.94, h));

        gl_FragColor = vec4(col * vColorVar.y, 1.0);
      }
    `,
    side: THREE.DoubleSide,
    toneMapped: false,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 20;
  baseGeo.dispose();

  // 3 Iconic readable fuzzy backlit foxtail/seed-head plumes rising cleanly in lower-right (x ≈ 76%..95%) like frame_01!
  const plumeSpecs = [
    { x: 0.78, y: 0.16, z: 2.08, h: 0.56, w: 0.052, lean: 0.22, phase: 0.6 },
    { x: 1.00, y: 0.16, z: 2.12, h: 0.68, w: 0.058, lean: -0.24, phase: 1.9 },
    { x: 1.19, y: 0.17, z: 2.04, h: 0.60, w: 0.052, lean: -0.15, phase: 3.2 },
  ];

  const plumeGeoBase = new THREE.PlaneGeometry(1, 1, 1, 12);
  plumeGeoBase.translate(0, 0.5, 0);
  const plumeGeo = new THREE.InstancedBufferGeometry();
  plumeGeo.index = plumeGeoBase.index;
  plumeGeo.attributes.position = plumeGeoBase.attributes.position;
  plumeGeo.attributes.uv = plumeGeoBase.attributes.uv;

  const pOffsets = new Float32Array(plumeSpecs.length * 3);
  const pParams = new Float32Array(plumeSpecs.length * 4);
  plumeSpecs.forEach((s, i) => {
    pOffsets[i * 3 + 0] = s.x;
    pOffsets[i * 3 + 1] = s.y;
    pOffsets[i * 3 + 2] = s.z;
    pParams[i * 4 + 0] = s.w;
    pParams[i * 4 + 1] = s.h;
    pParams[i * 4 + 2] = s.lean;
    pParams[i * 4 + 3] = s.phase;
  });
  plumeGeo.instanceCount = plumeSpecs.length;
  plumeGeo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(pOffsets, 3));
  plumeGeo.setAttribute('aParams', new THREE.InstancedBufferAttribute(pParams, 4));

  const plumeMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedUniforms.uTime,
      uWindStrength: sharedUniforms.uWindStrength,
      uAudioEnergy: sharedUniforms.uAudioEnergy,
    },
    vertexShader: /* glsl */ `
      attribute vec3 aOffset;
      attribute vec4 aParams;
      uniform float uTime;
      uniform float uWindStrength;
      uniform float uAudioEnergy;
      varying vec2 vUv;

      void main() {
        vUv = uv;
        float w = aParams.x;
        float h = aParams.y;
        float lean = aParams.z;
        float phase = aParams.w;

        float wind = max(0.08, uWindStrength) * (1.0 + uAudioEnergy * 0.25);
        float bend = pow(uv.y, 1.6);
        float sway = (sin(uTime * 1.05 + phase) * 0.14 + sin(uTime * 0.48 + phase * 1.7) * 0.08) * wind;

        vec3 local = vec3(position.x * w, position.y * h, 0.0);
        local.x += (lean * 0.22 + sway) * h * bend;

        vec3 worldPos = aOffset + local;
        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;

      void main() {
        float x = (vUv.x - 0.5) * 2.0;
        float y = vUv.y;

        // Slender gracefully curving stem (y < 0.58) + iconic fuzzy backlit foxtail seed head (y in 0.52..0.99)
        float stemHalf = mix(0.13, 0.065, y);
        float stemMask = smoothstep(stemHalf + 0.04, stemHalf - 0.02, abs(x)) * step(y, 0.60);

        float ht = clamp((y - 0.52) / 0.47, 0.0, 1.0);
        float headWidth = sin(pow(ht, 0.68) * 3.14159) * 0.92;
        // Distinct feathery anime foxtail bristles catching golden-lime backlight!
        float bristle = 0.78 + 0.26 * sin(y * 125.0 - abs(x) * 16.0);
        float headMask = smoothstep(headWidth * bristle + 0.07, headWidth * bristle - 0.06, abs(x)) * step(0.52, y);

        float alpha = clamp(max(stemMask, headMask), 0.0, 1.0);
        if (alpha < 0.14) discard;

        vec3 col = mix(vec3(0.87, 0.985, 0.59), vec3(0.975, 1.000, 0.720), smoothstep(0.30, 0.88, y));
        // Subtle glowing backlit rim along foxtail silhouette
        col += vec3(0.03, 0.04, 0.01) * smoothstep(0.45, 0.95, abs(x) / max(0.1, headWidth)) * step(0.52, y);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: true,
    toneMapped: false,
  });

  const plumeMesh = new THREE.Mesh(plumeGeo, plumeMat);
  plumeMesh.frustumCulled = false;
  plumeMesh.renderOrder = 21;
  plumeGeoBase.dispose();

  return { bladeMesh: mesh, plumeMesh };
}

export function createMeadowScene() {
  const group = new THREE.Group();
  group.name = 'LakesideMeadow';

  const sharedUniforms = {
    uTime: { value: 0 },
    uWindStrength: { value: 1.0 },
    uAudioEnergy: { value: 0.0 },
    uCharPos: { value: new THREE.Vector2(CHAR_ANCHOR.x, CHAR_ANCHOR.z) },
    uShadowRadius: { value: 1.0 },
  };

  const knoll = createKnollTerrain(sharedUniforms);
  const meadowGrass = createMeadowGrass(sharedUniforms, 3200);
  const flowers = createMeadowFlowers(sharedUniforms, 80);
  const foreGrass = createForegroundBacklitGrass(sharedUniforms);

  group.add(knoll);
  group.add(meadowGrass);
  group.add(flowers);
  group.add(foreGrass.bladeMesh);
  group.add(foreGrass.plumeMesh);

  return {
    group,
    sharedUniforms,
    setCharacterAnchor(x, z, scale = 1.0) {
      sharedUniforms.uCharPos.value.set(x, z);
      sharedUniforms.uShadowRadius.value = scale;
    },
    update(time, state) {
      sharedUniforms.uTime.value = time;
      sharedUniforms.uWindStrength.value = state.windStrength;
      sharedUniforms.uAudioEnergy.value = state.audioEnergy;
    },
    dispose() {
      group.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) obj.material.dispose();
      });
    },
  };
}
