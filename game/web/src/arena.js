// Moody Cel-Shaded Twilight / Cyber-Goth Courtyard Combat Arena
// High figure-ground contrast so our Goth Robot Girl's mint hair, porcelain white
// face/hands, dark goth dress, and glowing red possessed eyes all POP cleanly.

const THREE = window.THREE;

export const ARENA_RADIUS = 10.4;

const SKY_VERTEX_SHADER = /* glsl */ `
varying vec3 vWorldDir;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldDir = normalize(position);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
precision highp float;

uniform float uTime;
uniform float uPossessed;
varying vec3 vWorldDir;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

void main() {
  vec3 dir = normalize(vWorldDir);
  float h = clamp(dir.y, -0.2, 1.0);

  // Moody twilight cyber-goth gradient: deep indigo zenith -> plum violet -> eerie crimson horizon
  vec3 zenithCol = mix(vec3(0.06, 0.07, 0.16), vec3(0.05, 0.04, 0.11), uPossessed);
  vec3 midCol    = mix(vec3(0.14, 0.13, 0.28), vec3(0.16, 0.09, 0.24), uPossessed);
  vec3 horizCol  = mix(vec3(0.28, 0.21, 0.40), vec3(0.38, 0.13, 0.24), uPossessed);
  vec3 belowCol  = vec3(0.07, 0.06, 0.12);

  vec3 col = mix(horizCol, midCol, smoothstep(0.0, 0.36, h));
  col = mix(col, zenithCol, smoothstep(0.30, 0.88, h));
  if (h < 0.0) {
    col = mix(horizCol, belowCol, smoothstep(0.0, -0.18, h));
  }

  // Soft horizon atmospheric glow band
  float horizGlow = exp(-abs(dir.y - 0.03) * 9.5);
  col += mix(vec3(0.12, 0.08, 0.22), vec3(0.26, 0.05, 0.12), uPossessed) * horizGlow * 0.72;

  // Stylized twilight crescent moon in back-left sky
  vec3 moonDir = normalize(vec3(-0.38, 0.36, -0.85));
  float moonDot = dot(dir, moonDir);
  float moonHalo = pow(max(moonDot, 0.0), 28.0) * 0.32;
  col += mix(vec3(0.65, 0.72, 1.0), vec3(0.95, 0.46, 0.58), uPossessed * 0.45) * moonHalo;

  float moonDisc = smoothstep(0.9964, 0.9970, moonDot);
  vec3 cutDir = normalize(moonDir + vec3(0.038, 0.018, 0.0));
  float cutDisc = smoothstep(0.9962, 0.9969, dot(dir, cutDir));
  float crescent = clamp(moonDisc - cutDisc * 0.88, 0.0, 1.0);
  col = mix(col, vec3(0.96, 0.95, 1.0), crescent * 0.95);

  // Subtle distant gothic spire skyline along horizon
  float az = atan(dir.z, dir.x);
  float spireWave =
    step(0.55, sin(az * 7.0 + 0.4)) * 0.055 +
    step(0.72, sin(az * 19.0 - 1.2)) * 0.085 +
    step(0.84, cos(az * 33.0 + 2.1)) * 0.06;
  float spireMask = smoothstep(spireWave + 0.012, spireWave - 0.004, dir.y) * smoothstep(-0.04, 0.0, dir.y);
  col = mix(col, vec3(0.06, 0.05, 0.11), spireMask * 0.75);

  // Subtle upper sky stars
  if (h > 0.16) {
    vec2 starUv = floor(vec2(az * 58.0, dir.y * 92.0));
    float s = hash21(starUv);
    if (s > 0.992) {
      float twinkle = 0.55 + 0.45 * sin(uTime * 2.2 + s * 60.0);
      col += vec3(0.85, 0.88, 1.0) * twinkle * smoothstep(0.16, 0.42, h) * 0.65;
    }
  }

  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

function createArenaFloorTexture() {
  const size = 1024;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');

  // Base slate stone courtyard
  ctx.fillStyle = '#252236';
  ctx.fillRect(0, 0, size, size);

  // Subtle checkerboard stone tiles
  const grid = 16;
  const step = size / grid;
  for (let gx = 0; gx < grid; gx++) {
    for (let gy = 0; gy < grid; gy++) {
      const alt = (gx + gy) % 2 === 0;
      ctx.fillStyle = alt ? '#2a263e' : '#221f33';
      ctx.fillRect(gx * step + 2, gy * step + 2, step - 4, step - 4);

      // Subtle bevel edge highlight
      ctx.strokeStyle = 'rgba(130, 118, 178, 0.11)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(gx * step + 3, gy * step + 3, step - 6, step - 6);
    }
  }

  // Crisp tile mortar seams
  ctx.strokeStyle = '#12101d';
  ctx.lineWidth = 3;
  for (let i = 0; i <= grid; i++) {
    const p = i * step;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  const cx = size * 0.5;
  const cy = size * 0.5;

  // Radial arena combat rings (sparring circle + main outer ring)
  function drawRing(radius, stroke, width, glowColor) {
    ctx.save();
    if (glowColor) {
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 16;
    }
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  drawRing(size * 0.36, 'rgba(255, 48, 78, 0.72)', 5, 'rgba(255, 38, 68, 0.75)');
  drawRing(size * 0.34, 'rgba(155, 132, 224, 0.32)', 2, null);
  drawRing(size * 0.145, 'rgba(126, 226, 174, 0.42)', 3, 'rgba(126, 226, 174, 0.35)');
  drawRing(size * 0.065, 'rgba(255, 58, 86, 0.45)', 2, null);

  // Cardinal combat alignment crosshairs
  ctx.strokeStyle = 'rgba(176, 152, 232, 0.22)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * size * 0.145, cy + Math.sin(a) * size * 0.145);
    ctx.lineTo(cx + Math.cos(a) * size * 0.36, cy + Math.sin(a) * size * 0.36);
    ctx.stroke();
  }

  // Outer perimeter twilight darkening fade
  const fade = ctx.createRadialGradient(cx, cy, size * 0.34, cx, cy, size * 0.5);
  fade.addColorStop(0.0, 'rgba(10, 8, 18, 0.0)');
  fade.addColorStop(0.75, 'rgba(12, 9, 22, 0.52)');
  fade.addColorStop(1.0, 'rgba(9, 7, 16, 0.96)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeCelPropMaterial(litHex, shadowHex, rimHex = '#8d7ec8', rimStrength = 0.25) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uLit: { value: new THREE.Color(litHex) },
      uShadow: { value: new THREE.Color(shadowHex) },
      uRim: { value: new THREE.Color(rimHex) },
      uRimStrength: { value: rimStrength },
    },
    vertexShader: /* glsl */ `
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vN = normalize(mat3(modelMatrix) * normal);
        vV = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform vec3 uLit;
      uniform vec3 uShadow;
      uniform vec3 uRim;
      uniform float uRimStrength;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vec3 N = normalize(vN);
        vec3 V = normalize(vV);
        vec3 L = normalize(vec3(-0.45, 0.72, 0.52));
        float cel = smoothstep(0.08, 0.16, dot(N, L));
        vec3 col = mix(uShadow, uLit, cel);
        float rim = smoothstep(0.58, 0.76, pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0));
        col = mix(col, uRim, rim * uRimStrength);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }
    `,
    toneMapped: false,
  });
}

function addOutlineShell(mesh, thickness = 1.045) {
  const outlineMat = new THREE.MeshBasicMaterial({
    color: 0x07060d,
    side: THREE.BackSide,
    toneMapped: false,
  });
  const shell = new THREE.Mesh(mesh.geometry, outlineMat);
  shell.scale.setScalar(thickness);
  mesh.add(shell);
  return shell;
}

export function createCombatArena() {
  const group = new THREE.Group();
  group.name = 'CombatArena';

  // 1. Twilight Cyber-Goth Sky Dome
  const skyUniforms = {
    uTime: { value: 0 },
    uPossessed: { value: 1.0 },
  };
  const skyGeo = new THREE.SphereGeometry(52, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    vertexShader: SKY_VERTEX_SHADER,
    fragmentShader: SKY_FRAGMENT_SHADER,
    side: THREE.BackSide,
    depthWrite: false,
    toneMapped: false,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  skyMesh.renderOrder = -10;
  group.add(skyMesh);

  // 2. Slate Tiled Courtyard Arena Floor
  const floorTex = createArenaFloorTexture();
  const floorGeo = new THREE.CircleGeometry(18.5, 64);
  floorGeo.rotateX(-Math.PI / 2);
  const floorMat = new THREE.MeshBasicMaterial({
    map: floorTex,
    toneMapped: false,
  });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.y = 0;
  floorMesh.receiveShadow = false;
  group.add(floorMesh);

  // Subtle glowing inner combat ring strip
  const ringGeo = new THREE.RingGeometry(2.65, 2.74, 64);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xff2b47,
    transparent: true,
    opacity: 0.42,
    toneMapped: false,
    depthWrite: false,
  });
  const innerRing = new THREE.Mesh(ringGeo, ringMat);
  innerRing.position.y = 0.006;
  group.add(innerRing);

  // 3. Perimeter Gothic-Cyber Pillars + Floating Crystal Lanterns + Barriers
  const pillarMat = makeCelPropMaterial('#352f4c', '#1e1a2f', '#a68ce2', 0.30);
  const trimMat = makeCelPropMaterial('#4a4168', '#29243d', '#d6c8ff', 0.35);
  const runeMat = new THREE.MeshBasicMaterial({ color: 0xff2c49, toneMapped: false });
  const lanternMat = new THREE.MeshBasicMaterial({ color: 0xff4664, toneMapped: false });
  const barrierMat = makeCelPropMaterial('#2c2740', '#181526', '#7b6aa8', 0.22);

  const PILLAR_COUNT = 8;
  const PILLAR_R = 11.4;
  const lanterns = [];

  const shaftGeo = new THREE.CylinderGeometry(0.46, 0.58, 5.4, 8);
  const baseGeo = new THREE.CylinderGeometry(0.76, 0.88, 0.65, 8);
  const capGeo = new THREE.CylinderGeometry(0.72, 0.50, 0.5, 8);
  const runeGeo = new THREE.BoxGeometry(0.11, 3.8, 0.08);
  const lanternGeo = new THREE.OctahedronGeometry(0.28, 0);

  for (let i = 0; i < PILLAR_COUNT; i++) {
    const angle = (i / PILLAR_COUNT) * Math.PI * 2 + Math.PI / 8;
    const px = Math.cos(angle) * PILLAR_R;
    const pz = Math.sin(angle) * PILLAR_R;

    const pGroup = new THREE.Group();
    pGroup.position.set(px, 0, pz);
    pGroup.rotation.y = -angle + Math.PI / 2;

    const base = new THREE.Mesh(baseGeo, trimMat);
    base.position.y = 0.325;
    addOutlineShell(base, 1.045);
    pGroup.add(base);

    const shaft = new THREE.Mesh(shaftGeo, pillarMat);
    shaft.position.y = 3.0;
    addOutlineShell(shaft, 1.04);
    pGroup.add(shaft);

    const cap = new THREE.Mesh(capGeo, trimMat);
    cap.position.y = 5.85;
    addOutlineShell(cap, 1.05);
    pGroup.add(cap);

    // Glowing crimson vertical rune strip facing inward
    const rune = new THREE.Mesh(runeGeo, runeMat);
    rune.position.set(0, 3.0, 0.51);
    pGroup.add(rune);

    // Floating crystal lantern above pillar
    const lantern = new THREE.Mesh(lanternGeo, lanternMat);
    lantern.position.set(0, 6.75, 0);
    addOutlineShell(lantern, 1.12);
    pGroup.add(lantern);
    lanterns.push({ mesh: lantern, baseY: 6.75, phase: i * 0.85 });

    group.add(pGroup);

    // Low perimeter barrier connecting this pillar to next
    const nextAngle = ((i + 1) / PILLAR_COUNT) * Math.PI * 2 + Math.PI / 8;
    const nx = Math.cos(nextAngle) * PILLAR_R;
    const nz = Math.sin(nextAngle) * PILLAR_R;
    const midX = (px + nx) * 0.5;
    const midZ = (pz + nz) * 0.5;
    const segLen = Math.hypot(nx - px, nz - pz) - 1.1;

    const wallGroup = new THREE.Group();
    wallGroup.position.set(midX, 0, midZ);
    wallGroup.lookAt(0, 0, 0);

    const wallGeo = new THREE.BoxGeometry(segLen, 0.85, 0.28);
    const wall = new THREE.Mesh(wallGeo, barrierMat);
    wall.position.y = 0.425;
    addOutlineShell(wall, 1.03);
    wallGroup.add(wall);

    const railGeo = new THREE.BoxGeometry(segLen - 0.2, 0.06, 0.08);
    const rail = new THREE.Mesh(railGeo, runeMat);
    rail.position.set(0, 0.9, 0.08);
    wallGroup.add(rail);

    group.add(wallGroup);
  }

  // 4. Drifting 3D Twilight Ash & Crimson Embers
  const PARTICLE_COUNT = 150;
  const pPos = new Float32Array(PARTICLE_COUNT * 3);
  const pCol = new Float32Array(PARTICLE_COUNT * 3);
  const pVel = [];
  const cCrimson = new THREE.Color('#ff3552');
  const cMint = new THREE.Color('#7ee2ae');
  const cViolet = new THREE.Color('#9a84df');

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const r = 1.8 + Math.random() * 12.5;
    const a = Math.random() * Math.PI * 2;
    pPos[i * 3] = Math.cos(a) * r;
    pPos[i * 3 + 1] = 0.3 + Math.random() * 5.8;
    pPos[i * 3 + 2] = Math.sin(a) * r;

    const pick = i % 5 === 0 ? cMint : (i % 2 === 0 ? cCrimson : cViolet);
    pCol[i * 3] = pick.r;
    pCol[i * 3 + 1] = pick.g;
    pCol[i * 3 + 2] = pick.b;

    pVel.push({
      vy: 0.16 + Math.random() * 0.26,
      phase: Math.random() * Math.PI * 2,
      sway: 0.18 + Math.random() * 0.25,
    });
  }

  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  particleGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  const particleMat = new THREE.PointsMaterial({
    size: 0.09,
    vertexColors: true,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    toneMapped: false,
  });
  const embers = new THREE.Points(particleGeo, particleMat);
  group.add(embers);

  let possessedBlend = 1.0;

  function update(dt, time, possessed) {
    const targetP = typeof possessed === 'number'
      ? THREE.MathUtils.clamp(possessed, 0, 1)
      : (possessed ? 1.0 : 0.0);
    possessedBlend += (targetP - possessedBlend) * (1.0 - Math.exp(-dt * 6.5));
    skyUniforms.uTime.value = time;
    skyUniforms.uPossessed.value = possessedBlend;

    // Pulse arena rune accents softly with possession state
    const pulse = 0.5 + 0.5 * Math.sin(time * 2.4);
    ringMat.opacity = (0.28 + pulse * 0.18) * (0.55 + 0.45 * possessedBlend);
    ringMat.color.setRGB(
      THREE.MathUtils.lerp(0.49, 1.0, possessedBlend),
      THREE.MathUtils.lerp(0.89, 0.16, possessedBlend),
      THREE.MathUtils.lerp(0.68, 0.27, possessedBlend)
    );
    runeMat.color.setRGB(
      THREE.MathUtils.lerp(0.38, 1.0, possessedBlend),
      THREE.MathUtils.lerp(0.85, 0.17, possessedBlend),
      THREE.MathUtils.lerp(0.66, 0.29, possessedBlend)
    );
    lanternMat.color.setRGB(
      THREE.MathUtils.lerp(0.49, 1.0, possessedBlend),
      THREE.MathUtils.lerp(0.89, 0.27, possessedBlend),
      THREE.MathUtils.lerp(0.68, 0.39, possessedBlend)
    );

    for (let i = 0; i < lanterns.length; i++) {
      const l = lanterns[i];
      l.mesh.position.y = l.baseY + Math.sin(time * 1.8 + l.phase) * 0.16;
      l.mesh.rotation.y = time * 0.8 + l.phase;
    }

    const posAttr = particleGeo.attributes.position;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const v = pVel[i];
      let x = posAttr.getX(i) + Math.cos(time * 0.65 + v.phase) * v.sway * dt;
      let y = posAttr.getY(i) + v.vy * dt;
      let z = posAttr.getZ(i) + Math.sin(time * 0.65 + v.phase) * v.sway * dt;
      if (y > 6.4) {
        y = 0.2;
      }
      posAttr.setXYZ(i, x, y, z);
    }
    posAttr.needsUpdate = true;
  }

  return {
    group,
    update,
    clampToArena(vec, margin = 0.45) {
      const maxR = ARENA_RADIUS - margin;
      const dist = Math.hypot(vec.x, vec.z);
      if (dist > maxR && dist > 1e-4) {
        const s = maxR / dist;
        vec.x *= s;
        vec.z *= s;
      }
    },
  };
}
