// Cinematic Real-Time 3D Possession & Release Process Animation Director
// Orchestrates:
//   - 3D spectral shadow spirit orb & 8 dynamic ink-shadow ribbon tendrils
//   - Rising neural-sync ritual rings & swirling crimson/mint corruption particle vortex
//   - Twin anime crimson eye-ignition lens flare glints locked to Head bone eyes
//   - Staged facial transformation (Normal -> Glitch -> Void Sockets -> Ink Strands -> Halos -> Red Pupils & Grin)
//   - Procedural bone body-takeover choreography (hunch, shudder, sinister head snap-up, twin-drill flare)
//   - Portrait & Landscape adaptive camera choreography (3P Front Reveal, Face Close-Up, and 1P Spectral Dive)

const THREE = window.THREE;

const SOUL_ORB_VERTEX = /* glsl */ `
varying vec3 vNormal;
varying vec3 vViewDir;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vNormal = normalize(mat3(modelMatrix) * normal);
  vViewDir = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const SOUL_ORB_FRAGMENT = /* glsl */ `
precision highp float;
uniform float uTime;
uniform float uOpacity;
uniform vec3 uEdgeColor;
uniform vec3 uCoreColor;
varying vec3 vNormal;
varying vec3 vViewDir;

void main() {
  float ndv = clamp(dot(normalize(vNormal), normalize(vViewDir)), 0.0, 1.0);
  float rim = pow(1.0 - ndv, 2.2);
  float pulse = 0.78 + 0.22 * sin(uTime * 14.0);
  vec3 col = mix(uCoreColor, uEdgeColor * (1.25 * pulse), smoothstep(0.18, 0.85, rim));
  float alpha = clamp((0.88 + rim * 0.2) * uOpacity, 0.0, 1.0);
  gl_FragColor = vec4(col, alpha);
}
`;

function createEyeGlintTexture() {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  const cx = s * 0.5;
  const cy = s * 0.5;

  // Soft crimson glow halo
  const bg = ctx.createRadialGradient(cx, cy, 2, cx, cy, s * 0.45);
  bg.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  bg.addColorStop(0.18, 'rgba(255, 70, 96, 0.92)');
  bg.addColorStop(0.55, 'rgba(215, 14, 42, 0.35)');
  bg.addColorStop(1.0, 'rgba(180, 0, 28, 0.0)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, s, s);

  // Sharp anime horizontal lens slash
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  ctx.moveTo(-s * 0.49, 0);
  ctx.quadraticCurveTo(0, -s * 0.045, s * 0.49, 0);
  ctx.quadraticCurveTo(0, s * 0.045, -s * 0.49, 0);
  ctx.closePath();
  const hGrad = ctx.createLinearGradient(-s * 0.49, 0, s * 0.49, 0);
  hGrad.addColorStop(0.0, 'rgba(255, 36, 68, 0.0)');
  hGrad.addColorStop(0.32, 'rgba(255, 96, 120, 0.95)');
  hGrad.addColorStop(0.50, 'rgba(255, 255, 255, 1.0)');
  hGrad.addColorStop(0.68, 'rgba(255, 96, 120, 0.95)');
  hGrad.addColorStop(1.0, 'rgba(255, 36, 68, 0.0)');
  ctx.fillStyle = hGrad;
  ctx.fill();

  // Sharp vertical diamond spike
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.36);
  ctx.quadraticCurveTo(s * 0.032, 0, 0, s * 0.36);
  ctx.quadraticCurveTo(-s * 0.032, 0, 0, -s * 0.36);
  ctx.closePath();
  const vGrad = ctx.createLinearGradient(0, -s * 0.36, 0, s * 0.36);
  vGrad.addColorStop(0.0, 'rgba(255, 36, 68, 0.0)');
  vGrad.addColorStop(0.35, 'rgba(255, 110, 130, 0.92)');
  vGrad.addColorStop(0.50, 'rgba(255, 255, 255, 1.0)');
  vGrad.addColorStop(0.65, 'rgba(255, 110, 130, 0.92)');
  vGrad.addColorStop(1.0, 'rgba(255, 36, 68, 0.0)');
  ctx.fillStyle = vGrad;
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(e0, e1, x) {
  const t = clamp01((x - e0) / Math.max(1e-6, e1 - e0));
  return t * t * (3 - 2 * t);
}

function easeOutCubic(t) {
  const u = 1 - clamp01(t);
  return 1 - u * u * u;
}

function easeInOutCubic(t) {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function createPossessionAnimDirector(scene) {
  const root = new THREE.Group();
  root.name = 'PossessionProcessVFX';
  root.visible = false;
  scene.add(root);

  // -------------------------------------------------------------------------
  // 1. 3D Spectral Shadow Spirit Core (Orb + Inner Core + Halo Ring)
  // -------------------------------------------------------------------------
  const soulGroup = new THREE.Group();
  root.add(soulGroup);

  const soulUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0 },
    uEdgeColor: { value: new THREE.Color('#ff1e3b') },
    uCoreColor: { value: new THREE.Color('#07020c') },
  };
  const soulOrbMat = new THREE.ShaderMaterial({
    uniforms: soulUniforms,
    vertexShader: SOUL_ORB_VERTEX,
    fragmentShader: SOUL_ORB_FRAGMENT,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  const soulOrbMesh = new THREE.Mesh(new THREE.SphereGeometry(0.19, 18, 14), soulOrbMat);
  soulGroup.add(soulOrbMesh);

  const soulCoreMat = new THREE.MeshBasicMaterial({
    color: 0xff2846,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    toneMapped: false,
  });
  const soulCoreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), soulCoreMat);
  soulGroup.add(soulCoreMesh);

  const soulRingMat = new THREE.MeshBasicMaterial({
    color: 0xff3b58,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    toneMapped: false,
  });
  const soulRingMesh = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.014, 8, 32), soulRingMat);
  soulGroup.add(soulRingMesh);

  // -------------------------------------------------------------------------
  // 2. 8 Dynamic Tapered 3D Ink-Shadow Ribbon Tendrils (zero GC updates)
  // -------------------------------------------------------------------------
  const TENDRIL_COUNT = 8;
  const TENDRIL_SEGS = 18;
  const tendrils = [];

  for (let i = 0; i < TENDRIL_COUNT; i++) {
    const vertCount = TENDRIL_SEGS * 2;
    const positions = new Float32Array(vertCount * 3);
    const indices = [];
    for (let s = 0; s < TENDRIL_SEGS - 1; s++) {
      const a = s * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setIndex(indices);

    const isCrimson = i % 3 === 0;
    const mat = new THREE.MeshBasicMaterial({
      color: isCrimson ? 0xff1e3c : 0x09030f,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: isCrimson ? 0.88 : 0.94,
      depthWrite: false,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    root.add(mesh);

    tendrils.push({
      mesh,
      geo,
      mat,
      isCrimson,
      angleOffset: (i / TENDRIL_COUNT) * Math.PI * 2,
      twistSpeed: (i % 2 === 0 ? 1 : -1) * (2.6 + (i % 3) * 0.7),
      radiusBias: 0.24 + (i % 4) * 0.08,
      width: isCrimson ? 0.022 : 0.044,
    });
  }

  // -------------------------------------------------------------------------
  // 3. Rising Neural-Sync Ritual Rings
  // -------------------------------------------------------------------------
  const ritualRings = [];
  const ringSpecs = [
    { inner: 0.64, outer: 0.70, baseSpeed: 1.8, color: 0xff2644 },
    { inner: 0.96, outer: 1.00, baseSpeed: -1.3, color: 0x0a0412 },
    { inner: 1.24, outer: 1.28, baseSpeed: 0.95, color: 0xff4060 },
  ];
  for (let i = 0; i < ringSpecs.length; i++) {
    const sp = ringSpecs[i];
    const geo = new THREE.RingGeometry(sp.inner, sp.outer, 48);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: sp.color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    root.add(mesh);
    ritualRings.push({ mesh, mat, spec: sp });
  }

  // Climax Shockwave Sphere/Ring
  const climaxRingGeo = new THREE.RingGeometry(0.28, 0.42, 40);
  const climaxRingMat = new THREE.MeshBasicMaterial({
    color: 0xff2846,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    toneMapped: false,
  });
  const climaxRing = new THREE.Mesh(climaxRingGeo, climaxRingMat);
  climaxRing.frustumCulled = false;
  root.add(climaxRing);

  // -------------------------------------------------------------------------
  // 4. Twin Crimson Anime Eye-Ignition Glint Flares
  // -------------------------------------------------------------------------
  const glintTex = createEyeGlintTexture();
  function makeGlintSprite() {
    const mat = new THREE.SpriteMaterial({
      map: glintTex,
      color: 0xffc8d2,
      transparent: true,
      opacity: 0,
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    const sp = new THREE.Sprite(mat);
    sp.renderOrder = 25;
    sp.frustumCulled = false;
    root.add(sp);
    return sp;
  }
  const eyeGlintL = makeGlintSprite();
  const eyeGlintR = makeGlintSprite();

  // -------------------------------------------------------------------------
  // 5. Swirling Corruption Vortex Particles
  // -------------------------------------------------------------------------
  const PARTICLE_COUNT = 96;
  const pPos = new Float32Array(PARTICLE_COUNT * 3);
  const pCol = new Float32Array(PARTICLE_COUNT * 3);
  const pSeeds = [];
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    pSeeds.push({
      angle: Math.random() * Math.PI * 2,
      radius: 0.35 + Math.random() * 1.15,
      heightFrac: Math.random(),
      speed: 2.2 + Math.random() * 3.4,
      burstSpeed: 2.4 + Math.random() * 4.5,
      burstElev: (Math.random() - 0.28) * 2.2,
      isBright: i % 3 === 0,
      isDark: i % 3 === 1,
    });
  }
  const vortexGeo = new THREE.BufferGeometry();
  vortexGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  vortexGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  const vortexMat = new THREE.PointsMaterial({
    size: 0.085,
    vertexColors: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    toneMapped: false,
  });
  const vortexPoints = new THREE.Points(vortexGeo, vortexMat);
  vortexPoints.frustumCulled = false;
  root.add(vortexPoints);

  // -------------------------------------------------------------------------
  // Animation State & Reusable Scratch Vectors
  // -------------------------------------------------------------------------
  let state = 'idle'; // 'idle' | 'possessing' | 'releasing'
  let elapsed = 0;
  let duration = 3.2;
  let startCameraMode = '3p';
  let startCamPos = new THREE.Vector3();
  let startCamLook = new THREE.Vector3();
  let startFov = 52;
  let targetPossessed = true;
  let onCompleteCb = null;
  let vibrationStage = 0;

  const _fwd = new THREE.Vector3();
  const _right = new THREE.Vector3();
  const _up = new THREE.Vector3(0, 1, 0);
  const _chestPos = new THREE.Vector3();
  const _headPos = new THREE.Vector3();
  const _eyeL = new THREE.Vector3();
  const _eyeR = new THREE.Vector3();
  const _camPos = new THREE.Vector3();
  const _camLook = new THREE.Vector3();
  const _heroPos = new THREE.Vector3();
  const _heroLook = new THREE.Vector3();
  const _closePos = new THREE.Vector3();
  const _closeLook = new THREE.Vector3();
  const _endPos = new THREE.Vector3();
  const _endLook = new THREE.Vector3();
  const _orbPos = new THREE.Vector3();
  const _ptA = new THREE.Vector3();
  const _ptB = new THREE.Vector3();
  const _tan = new THREE.Vector3();
  const _side = new THREE.Vector3();

  function safeVibrate(pattern) {
    try {
      if (navigator && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch {
      // Ignore on unsupported browsers
    }
  }

  function start(enablePossess, opts = {}) {
    targetPossessed = !!enablePossess;
    state = targetPossessed ? 'possessing' : 'releasing';
    startCameraMode = opts.cameraMode || '3p';
    elapsed = 0;
    vibrationStage = 0;
    onCompleteCb = typeof opts.onComplete === 'function' ? opts.onComplete : null;

    if (targetPossessed) {
      duration = startCameraMode === '1p' ? 2.65 : 3.20;
    } else {
      duration = 1.45;
    }

    if (opts.cameraPos) startCamPos.copy(opts.cameraPos);
    if (opts.cameraLook) startCamLook.copy(opts.cameraLook);
    startFov = typeof opts.fov === 'number' ? opts.fov : 52;

    root.visible = true;
    safeVibrate(targetPossessed ? 18 : 12);
    return { state, duration, cameraMode: startCameraMode };
  }

  function skip() {
    if (state === 'idle') return false;
    const finalState = targetPossessed;
    const cb = onCompleteCb;
    state = 'idle';
    elapsed = 0;
    onCompleteCb = null;
    root.visible = false;
    if (cb) cb(finalState, { skipped: true });
    return true;
  }

  function computeEndCombatCamera(playerPos, camYaw, camPitch, mode, aspect) {
    const portrait = clamp01((1.0 - aspect) / 0.55);
    if (mode === 'face') {
      const dist = 0.88 + portrait * 0.42;
      const rightOff = 0.09 - portrait * 0.06;
      _endPos.set(
        _headPos.x + _fwd.x * dist + _right.x * rightOff,
        _headPos.y + 0.04,
        _headPos.z + _fwd.z * dist + _right.z * rightOff
      );
      _endLook.set(_headPos.x, _headPos.y + 0.01, _headPos.z);
      return 34 + portrait * 8;
    }
    if (mode === '1p') {
      _endPos.copy(_headPos);
      _endLook.set(
        _headPos.x - Math.sin(camYaw) * 8,
        _headPos.y - Math.sin(camPitch) * 8,
        _headPos.z - Math.cos(camYaw) * 8
      );
      return 74 + portrait * 10;
    }
    // 3P Action camera matching camera.js portrait adaptation
    const dist = 3.45 + portrait * 0.95;
    const shoulderOffset = 0.56 - portrait * 0.38;
    const pivotY = playerPos.y + 1.26;
    const cosP = Math.cos(camPitch);
    const sinP = Math.sin(camPitch);
    const backX = Math.sin(camYaw) * cosP;
    const backZ = Math.cos(camYaw) * cosP;
    const rX = Math.cos(camYaw);
    const rZ = -Math.sin(camYaw);

    _endPos.set(
      playerPos.x + backX * dist + rX * shoulderOffset,
      Math.max(0.28, pivotY + sinP * dist + 0.22),
      playerPos.z + backZ * dist + rZ * shoulderOffset
    );
    _endLook.set(
      playerPos.x - Math.sin(camYaw) * 1.4 + rX * (0.16 * (1 - portrait * 0.6)),
      pivotY - sinP * 0.35,
      playerPos.z - Math.cos(camYaw) * 1.4 + rZ * (0.16 * (1 - portrait * 0.6))
    );
    return 52 + portrait * 8;
  }

  function updateTendrilRibbon(tendril, idx, t, mode, playerPos) {
    const posAttr = tendril.geo.attributes.position;
    const isRelease = mode === 'releasing';

    let opacity = 0;
    if (!isRelease) {
      const fadeIn = smoothstep(0.02, 0.24, t);
      const fadeOut = 1.0 - smoothstep(1.95, 2.55, t);
      opacity = fadeIn * fadeOut * (tendril.isCrimson ? 0.88 : 0.94);
    } else {
      const fadeIn = smoothstep(0.02, 0.18, t);
      const fadeOut = 1.0 - smoothstep(0.75, 1.22, t);
      opacity = fadeIn * fadeOut * 0.82;
    }
    tendril.mat.opacity = opacity;
    tendril.mesh.visible = opacity > 0.01;
    if (!tendril.mesh.visible) return;

    tendril.mat.color.setHex(
      isRelease
        ? (tendril.isCrimson ? 0x7ee2ae : 0x261a38)
        : (tendril.isCrimson ? 0xff2242 : 0x07020c)
    );

    const wrapPhase = isRelease ? 0 : smoothstep(0.75, 1.35, t);
    const burstPhase = isRelease ? smoothstep(0.15, 1.15, t) : smoothstep(1.66, 2.35, t);

    for (let s = 0; s < TENDRIL_SEGS; s++) {
      const u = s / (TENDRIL_SEGS - 1); // 0 = tip/leading, 1 = tail

      if (!isRelease && wrapPhase < 0.99) {
        // Phase 1: Sweeping tendrils trailing the diving soul orb!
        const lag = u * 0.34;
        const ts = Math.max(0, t - lag);
        const approach = easeInOutCubic(clamp01(ts / 0.86));
        const orbitA = tendril.angleOffset + ts * tendril.twistSpeed + u * 2.2;
        const spread = (1.0 - approach * 0.72) * (0.35 + tendril.radiusBias * (0.4 + u * 1.1));
        const orbDist = 2.6 * (1.0 - approach);

        _ptA.set(
          _chestPos.x + _fwd.x * (orbDist * 0.72) + _right.x * (Math.cos(orbitA) * spread + (1 - approach) * 0.45),
          _chestPos.y + 0.15 + (1 - approach) * 0.65 + Math.sin(orbitA) * spread * 0.65,
          _chestPos.z + _fwd.z * (orbDist * 0.72) + _right.z * (Math.cos(orbitA) * spread + (1 - approach) * 0.45)
        );
      } else {
        _ptA.copy(_chestPos);
      }

      // Phase 2 & 3: Tight rising shadow helix coiling up her torso -> neck -> eyes, then exploding!
      const helixA = tendril.angleOffset + t * (tendril.twistSpeed * 1.45) + u * 4.2;
      const baseR = isRelease
        ? 0.25 + burstPhase * (1.45 + u * 0.9)
        : (0.42 - u * 0.16) * (1.0 - burstPhase * 0.35) + burstPhase * (1.55 + u * 0.75);
      const yMin = playerPos.y + 0.18;
      const yTop = _headPos.y + 0.16;
      const coilY = isRelease
        ? THREE.MathUtils.lerp(_chestPos.y, _headPos.y + 1.35, u * 0.6 + burstPhase * 0.75)
        : THREE.MathUtils.lerp(yMin, yTop, clamp01(u * 0.85 + smoothstep(0.85, 1.75, t) * 0.35)) + burstPhase * (u - 0.3) * 0.65;

      _ptB.set(
        playerPos.x + Math.cos(helixA) * baseR,
        coilY + Math.sin(helixA * 2.0 + idx) * 0.06,
        playerPos.z + Math.sin(helixA) * baseR
      );

      if (!isRelease && wrapPhase < 0.99) {
        _ptA.lerp(_ptB, wrapPhase);
      } else {
        _ptA.copy(_ptB);
      }

      // Compute perpendicular ribbon width (tapered sharply at both ends)
      const taper = Math.sin(u * Math.PI);
      const halfW = tendril.width * (0.18 + taper * 0.92) * (1.0 + burstPhase * 0.4);
      _tan.set(-Math.sin(helixA), 0.35, Math.cos(helixA)).normalize();
      _side.crossVectors(_tan, _up).normalize();
      if (_side.lengthSq() < 0.01) _side.set(1, 0, 0);

      posAttr.setXYZ(
        s * 2,
        _ptA.x + _side.x * halfW,
        _ptA.y + halfW * 0.45,
        _ptA.z + _side.z * halfW
      );
      posAttr.setXYZ(
        s * 2 + 1,
        _ptA.x - _side.x * halfW,
        _ptA.y - halfW * 0.45,
        _ptA.z - _side.z * halfW
      );
    }

    posAttr.needsUpdate = true;
  }

  function updateVortexParticles(t, mode, playerPos) {
    const isRelease = mode === 'releasing';
    const posAttr = vortexGeo.attributes.position;
    const colAttr = vortexGeo.attributes.color;

    let alpha = 0;
    if (!isRelease) {
      alpha = smoothstep(0.08, 0.35, t) * (1.0 - smoothstep(2.15, 2.75, t)) * 0.95;
    } else {
      alpha = smoothstep(0.04, 0.20, t) * (1.0 - smoothstep(0.85, 1.38, t)) * 0.90;
    }
    vortexMat.opacity = alpha;
    vortexPoints.visible = alpha > 0.01;
    if (!vortexPoints.visible) return;

    const burstT = isRelease ? smoothstep(0.18, 1.35, t) : smoothstep(1.66, 2.60, t);

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const p = pSeeds[i];
      const ang = p.angle + t * p.speed;
      const spiralR = p.radius * (1.0 - smoothstep(0.2, 1.65, t) * 0.55) + burstT * p.burstSpeed;
      const yBase = ((p.heightFrac + t * 0.52) % 1.0) * 1.75;
      const y = playerPos.y + 0.1 + yBase + burstT * p.burstElev;

      posAttr.setXYZ(
        i,
        playerPos.x + Math.cos(ang) * spiralR,
        Math.max(playerPos.y + 0.05, y),
        playerPos.z + Math.sin(ang) * spiralR
      );

      if (isRelease) {
        if (p.isBright) colAttr.setXYZ(i, 0.85, 1.0, 0.95);
        else if (p.isDark) colAttr.setXYZ(i, 0.49, 0.89, 0.68);
        else colAttr.setXYZ(i, 0.56, 0.52, 0.95);
      } else {
        if (p.isBright) colAttr.setXYZ(i, 1.0, 0.16, 0.30);
        else if (p.isDark) colAttr.setXYZ(i, 0.06, 0.02, 0.12);
        else colAttr.setXYZ(i, 1.0, 0.72, 0.80);
      }
    }

    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
  }

  function update(dt, ctx) {
    if (state === 'idle') {
      root.visible = false;
      return { active: false };
    }

    elapsed += dt;
    const t = elapsed;
    const progress = clamp01(t / duration);

    const { player, character, cameraCtrl, aspect } = ctx;
    const playerPos = player.pos;
    const pYaw = player.yaw;
    _fwd.set(-Math.sin(pYaw), 0, -Math.cos(pYaw));
    _right.set(Math.cos(pYaw), 0, -Math.sin(pYaw));

    character.getChestWorldPos(_chestPos);
    character.getHeadEyeWorldPos(_headPos);
    character.getEyeWorldPositions(_eyeL, _eyeR);

    const portrait = clamp01((1.0 - (aspect || 1)) / 0.55);
    const is1PDive = state === 'possessing' && startCameraMode === '1p';

    // Default outputs
    let phaseLabelCn = '';
    let phaseLabelEn = '';
    let syncPercent = 0;
    let cameraOverride = null;
    let hideHead = false;
    let auraAlpha = targetPossessed ? 0 : 1;
    let surge = 0;
    let tunnel = 0;
    let glitch = 0;
    let releaseFlash = 0;
    let arenaPossessBlend = targetPossessed ? 0 : 1;

    const faceStages = {
      normalEyes: !targetPossessed,
      normalMouth: !targetPossessed,
      sockets: targetPossessed,
      strands: targetPossessed,
      halos: targetPossessed,
      glow: targetPossessed,
      possMouth: targetPossessed,
    };

    const bones = {
      spineX: 0, spineY: 0, spineZ: 0,
      chestX: 0, chestY: 0, chestZ: 0,
      neckX: 0, neckY: 0, neckZ: 0,
      headX: 0, headY: 0, headZ: 0,
      armLX: 0, armLZ: 0, armRX: 0, armRZ: 0,
      drillX: 0, drillFlare: 0,
      ahogeX: 0, ahogeZ: 0,
    };

    let rimBlend = targetPossessed ? 0 : 1;
    let waveY = -5.0;
    let waveAmp = 0.0;
    let colorShift = 0.0;
    let glowBoost = 0.0;

    // =========================================================================
    // SEQUENCE A: POSSESSING (Normal -> Possessed)
    // =========================================================================
    if (state === 'possessing') {
      soulUniforms.uTime.value = t;
      soulUniforms.uEdgeColor.value.set('#ff1e3b');
      soulUniforms.uCoreColor.value.set('#07020c');
      soulCoreMat.color.setHex(0xff2846);
      soulRingMat.color.setHex(0xff3b58);

      if (is1PDive) {
        // ---------------------------------------------------------------------
        // 1P FIRST-PERSON SPECTRAL SOUL-DIVE CHOREOGRAPHY (2.65s)
        // ---------------------------------------------------------------------
        const diveT = clamp01(t / 1.02);
        const diveEase = diveT * diveT * diveT; // dramatic acceleration right into her head!

        if (t < 0.96) {
          phaseLabelCn = '灵魂直入';
          phaseLabelEn = 'SPECTRAL DIVE';
          syncPercent = Math.round(diveT * 42);
          hideHead = false;
          tunnel = smoothstep(0.15, 0.95, t) * 0.85;
          auraAlpha = smoothstep(0.20, 0.96, t) * 0.45;
        } else if (t < 1.62) {
          if (vibrationStage < 1) {
            vibrationStage = 1;
            safeVibrate([25, 35, 55]);
          }
          phaseLabelCn = '意识接管中';
          phaseLabelEn = 'NEURAL OVERWRITE';
          syncPercent = Math.round(42 + smoothstep(0.96, 1.58, t) * 56);
          hideHead = true;
          glitch = Math.sin(clamp01((t - 0.96) / 0.66) * Math.PI) * 0.95;
          tunnel = (1.0 - smoothstep(1.30, 1.65, t)) * 0.95;
          surge = smoothstep(1.38, 1.56, t) * 0.92;
          auraAlpha = 0.45 + smoothstep(0.96, 1.58, t) * 0.55;
        } else {
          if (vibrationStage < 2) {
            vibrationStage = 2;
            safeVibrate(40);
          }
          phaseLabelCn = '附身完成 · 第一人称';
          phaseLabelEn = 'POSSESSED // 1P LINKED';
          syncPercent = 100;
          hideHead = true;
          surge = Math.max(0, 1.0 - (t - 1.56) / 0.55) * 0.92;
          auraAlpha = 1.0;
        }

        // Camera starts floating 2.35m behind her back, then dives straight into her skull!
        const backDist = 2.35 * (1.0 - diveEase);
        const elev = 0.34 * (1.0 - diveEase);
        const endFov = computeEndCombatCamera(playerPos, cameraCtrl.getYaw(), cameraCtrl.getPitch(), '1p', aspect);

        if (t < 1.02) {
          _camPos.set(
            _headPos.x - _fwd.x * backDist,
            _headPos.y + elev,
            _headPos.z - _fwd.z * backDist
          );
          _camLook.set(
            _headPos.x + _fwd.x * 1.2,
            _headPos.y - 0.04,
            _headPos.z + _fwd.z * 1.2
          );
          cameraOverride = {
            active: true,
            pos: _camPos,
            lookAt: _camLook,
            fov: THREE.MathUtils.lerp(56 + portrait * 8, 96, diveEase),
            roll: Math.sin(diveT * Math.PI) * 0.08,
            shake: smoothstep(0.65, 1.0, t) * 0.16,
            hideHead: false,
          };
        } else {
          const settleT = easeOutCubic((t - 1.02) / 1.55);
          const extra = character.config.fpExtraOffset;
          _camPos.set(
            _headPos.x + _right.x * extra.x + _fwd.x * (-extra.z),
            _headPos.y + extra.y,
            _headPos.z + _right.z * extra.x + _fwd.z * (-extra.z)
          );
          const camYaw = cameraCtrl.getYaw();
          const camPitch = cameraCtrl.getPitch();
          const cosP = Math.cos(camPitch);
          _camLook.set(
            _camPos.x - Math.sin(camYaw) * cosP * 8.0,
            _camPos.y - Math.sin(camPitch) * 8.0,
            _camPos.z - Math.cos(camYaw) * cosP * 8.0
          );
          cameraOverride = {
            active: true,
            pos: _camPos,
            lookAt: _camLook,
            fov: THREE.MathUtils.lerp(94, endFov, settleT),
            roll: Math.sin((1 - settleT) * Math.PI * 2) * 0.055 * (1 - settleT),
            shake: Math.max(0, 1.0 - (t - 1.02) / 0.72) * 0.22,
            hideHead: true,
          };
        }

        // Hide external orb once inside head
        soulGroup.visible = false;
        eyeGlintL.visible = false;
        eyeGlintR.visible = false;
        arenaPossessBlend = smoothstep(0.92, 1.68, t);
        rimBlend = arenaPossessBlend;
        faceStages.normalEyes = t < 1.0;
        faceStages.normalMouth = t < 1.0;
        faceStages.sockets = t >= 1.0;
        faceStages.strands = t >= 1.0;
        faceStages.halos = t >= 1.0;
        faceStages.glow = t >= 1.0;
        faceStages.possMouth = t >= 1.0;
      } else {
        // ---------------------------------------------------------------------
        // 3P / FACE CINEMATIC FRONT-REVEAL POSSESSION CHOREOGRAPHY (3.20s)
        // ---------------------------------------------------------------------
        const impactT = 0.85;
        const igniteT = 1.66;
        const returnT = 2.42;

        // 1. Soul Orb Spiral Approach into her chest/head (0.00s -> 0.88s)
        if (t < 0.94) {
          const u = easeInOutCubic(t / 0.86);
          const spiralA = (1.0 - u) * Math.PI * 1.45 - 0.5;
          const dist = 2.55 * (1.0 - u);
          const sideOff = Math.sin(spiralA) * 0.85 * (1.0 - u);
          const heightArc = Math.sin(u * Math.PI) * 0.45 + (1.0 - u) * 0.55;

          _orbPos.set(
            _chestPos.x + _fwd.x * (dist * 0.78) + _right.x * sideOff,
            _chestPos.y + 0.14 + heightArc,
            _chestPos.z + _fwd.z * (dist * 0.78) + _right.z * sideOff
          );
          soulGroup.visible = true;
          soulGroup.position.copy(_orbPos);
          const orbScale = smoothstep(0.0, 0.16, t) * (1.0 - smoothstep(0.76, 0.92, t) * 0.85);
          soulGroup.scale.setScalar(Math.max(0.01, orbScale * 1.15));
          soulRingMesh.rotation.x = t * 5.2;
          soulRingMesh.rotation.y = t * 3.8;
          soulCoreMesh.rotation.y = -t * 7.5;
          soulUniforms.uOpacity.value = smoothstep(0.0, 0.14, t) * (1.0 - smoothstep(0.78, 0.92, t));
          soulCoreMat.opacity = soulUniforms.uOpacity.value;
          soulRingMat.opacity = soulUniforms.uOpacity.value * 0.85;
        } else {
          soulGroup.visible = false;
        }

        // 2. Rising Neural-Sync Ritual Rings
        for (let i = 0; i < ritualRings.length; i++) {
          const r = ritualRings[i];
          const ringFade = smoothstep(0.06, 0.28, t) * (1.0 - smoothstep(1.90, 2.55, t));
          r.mat.opacity = ringFade * (i === 1 ? 0.75 : 0.68);
          r.mat.color.setHex(r.spec.color);
          r.mesh.visible = r.mat.opacity > 0.01;
          const rise = smoothstep(0.25 + i * 0.18, 1.65, t);
          const blast = smoothstep(igniteT, 2.45, t);
          r.mesh.position.set(playerPos.x, playerPos.y + 0.04 + rise * (0.55 + i * 0.42), playerPos.z);
          r.mesh.rotation.y = t * r.spec.baseSpeed;
          r.mesh.scale.setScalar(0.65 + rise * 0.45 + blast * (1.8 + i * 0.45));
        }

        // 3. Climax Shockwave Ring at Red Pupil Ignition (t = 1.66s)
        if (t >= igniteT && t <= 2.35) {
          const cU = (t - igniteT) / 0.69;
          climaxRing.visible = true;
          climaxRing.position.copy(_headPos).addScaledVector(_fwd, 0.12);
          climaxRing.quaternion.copy(ctx.camera.quaternion);
          climaxRing.scale.setScalar(0.35 + easeOutCubic(cU) * 4.8);
          climaxRingMat.color.setHex(0xff2644);
          climaxRingMat.opacity = (1.0 - cU) * (1.0 - cU) * 0.92;
        } else {
          climaxRing.visible = false;
        }

        // 4. Staged Facial Corruption (Sockets -> Strands -> Halos -> Glowing Red Pupils & Sharp Grin!)
        if (t < impactT) {
          phaseLabelCn = '灵体侵入中';
          phaseLabelEn = 'SOUL INTRUSION';
          syncPercent = Math.round(smoothstep(0.0, impactT, t) * 28);
          faceStages.normalEyes = true;
          faceStages.normalMouth = true;
          faceStages.sockets = false;
          faceStages.strands = false;
          faceStages.halos = false;
          faceStages.glow = false;
          faceStages.possMouth = false;
          auraAlpha = smoothstep(0.25, impactT, t) * 0.18;
          tunnel = smoothstep(0.18, impactT, t) * 0.28;
        } else if (t < 1.14) {
          // Stage 2A: Electric glitch flicker between normal eyes and void sockets!
          if (vibrationStage < 1) {
            vibrationStage = 1;
            safeVibrate([22, 30, 28]);
          }
          phaseLabelCn = '意识侵蚀';
          phaseLabelEn = 'NEURAL OVERWRITE';
          syncPercent = Math.round(28 + smoothstep(impactT, 1.14, t) * 24);
          const flick = Math.sin(t * 68.0) > -0.15;
          faceStages.normalEyes = !flick;
          faceStages.normalMouth = !flick;
          faceStages.sockets = flick;
          faceStages.strands = false;
          faceStages.halos = false;
          faceStages.glow = false;
          faceStages.possMouth = false;
          glitch = 0.72 * Math.sin(clamp01((t - impactT) / 0.29) * Math.PI);
          auraAlpha = 0.18 + smoothstep(impactT, 1.14, t) * 0.22;
          tunnel = 0.34;
        } else if (t < 1.40) {
          // Stage 2B: Void sockets lock in, stretched black ink strands creep across her face!
          phaseLabelCn = '黑雾浸染';
          phaseLabelEn = 'INK CORRUPTION';
          syncPercent = Math.round(52 + smoothstep(1.14, 1.40, t) * 24);
          faceStages.normalEyes = false;
          faceStages.normalMouth = false;
          faceStages.sockets = true;
          faceStages.strands = true;
          faceStages.halos = false;
          faceStages.glow = false;
          faceStages.possMouth = false;
          glitch = 0.28;
          auraAlpha = 0.40 + smoothstep(1.14, 1.40, t) * 0.18;
          tunnel = 0.42;
        } else if (t < igniteT) {
          // Stage 2C: Dark crimson halos bleed open inside the void sockets!
          phaseLabelCn = '同步率临界';
          phaseLabelEn = 'SYNC CRITICAL';
          syncPercent = Math.round(76 + smoothstep(1.40, igniteT, t) * 21);
          faceStages.normalEyes = false;
          faceStages.normalMouth = false;
          faceStages.sockets = true;
          faceStages.strands = true;
          faceStages.halos = true;
          faceStages.glow = false;
          faceStages.possMouth = false;
          glitch = 0.18;
          auraAlpha = 0.58 + smoothstep(1.40, igniteT, t) * 0.14;
          tunnel = 0.48;
        } else {
          // Stage 3 & 4: CLIMAX! Red pinpoint pupils + sharp-toothed grin IGNITE!
          if (vibrationStage < 2) {
            vibrationStage = 2;
            safeVibrate(48);
          }
          phaseLabelCn = t < returnT ? '红瞳觉醒 · 附身完成' : '机体接管就绪';
          phaseLabelEn = t < returnT ? 'POSSESSED // CONTROLLED' : 'COMBAT READY';
          syncPercent = 100;
          faceStages.normalEyes = false;
          faceStages.normalMouth = false;
          faceStages.sockets = true;
          faceStages.strands = true;
          faceStages.halos = true;
          faceStages.glow = true;
          faceStages.possMouth = true;

          const postIgnite = t - igniteT;
          surge = Math.max(0, 1.0 - postIgnite / 0.46) * 0.65;
          tunnel = Math.max(0, 1.0 - postIgnite / 0.38) * 0.36;
          glitch = Math.max(0, 1.0 - postIgnite / 0.16) * 0.32;
          auraAlpha = THREE.MathUtils.lerp(0.72, 1.0, easeOutCubic(postIgnite / 0.35));
          glowBoost = Math.max(0, 1.0 - postIgnite / 0.65);
        }

        // 5. Twin Crimson Eye Glint Flares at Ignition Climax (razor-sharp, never obscuring pupils!)
        if (t >= igniteT && t <= 2.42) {
          const gT = (t - igniteT) / 0.76;
          const flareEnv = gT < 0.14 ? gT / 0.14 : Math.pow(Math.max(0, 1.0 - (gT - 0.14) / 0.86), 1.8);
          const scaleX = 0.08 + flareEnv * 0.18;
          const scaleY = 0.045 + flareEnv * 0.075;

          eyeGlintL.visible = true;
          eyeGlintR.visible = true;
          eyeGlintL.position.copy(_eyeL);
          eyeGlintR.position.copy(_eyeR);
          eyeGlintL.scale.set(scaleX, scaleY, 1);
          eyeGlintR.scale.set(scaleX, scaleY, 1);
          eyeGlintL.material.opacity = flareEnv * 0.78;
          eyeGlintR.material.opacity = flareEnv * 0.78;
        } else {
          eyeGlintL.visible = false;
          eyeGlintR.visible = false;
        }

        // 6. Rising Cel-Shader Corruption Energy Wave across her body
        if (t >= 0.68 && t <= 2.20) {
          const wU = clamp01((t - 0.68) / 1.08);
          waveY = THREE.MathUtils.lerp(0.02, 1.72, wU);
          waveAmp = smoothstep(0.68, 0.84, t) * (1.0 - smoothstep(1.68, 2.18, t));
        }
        rimBlend = smoothstep(0.85, 1.78, t);
        arenaPossessBlend = smoothstep(0.90, 1.85, t);

        // 7. Expressive Procedural Bone Body-Takeover Choreography (exact non-accumulating pose!)
        const hunchEnv = smoothstep(impactT - 0.05, impactT + 0.24, t) * (1.0 - smoothstep(1.50, 1.72, t));
        const snapUpEnv = smoothstep(1.56, 1.74, t) * (1.0 - smoothstep(2.42, 3.05, t));
        const tremorEnv = smoothstep(impactT, 1.02, t) * (1.0 - smoothstep(1.58, 1.82, t));
        const tremor = Math.sin(t * 58.0) * tremorEnv;

        // Subtle forward hunch on invasion impact (-X pitches forward/down), snapping cleanly upright on awakening!
        bones.spineX = -hunchEnv * 0.06 + snapUpEnv * 0.02;
        bones.chestX = -hunchEnv * 0.09 + snapUpEnv * 0.03;
        bones.chestY = tremor * 0.03;

        // Head dips slightly forward (-X) in resistance, shivers, then snaps cleanly to camera with eerie cocked tilt!
        bones.neckX = -hunchEnv * 0.06;
        bones.headX = -hunchEnv * 0.18 + snapUpEnv * 0.03;
        bones.headY = tremor * 0.06 - snapUpEnv * 0.04;
        bones.headZ = tremor * 0.04 + snapUpEnv * 0.10;

        // Arms & Twin-Drills pulse subtly with energy surge
        const shockPulse = Math.exp(-Math.pow((t - igniteT) * 5.2, 2.0));
        bones.armLX = -hunchEnv * 0.08 + shockPulse * 0.10;
        bones.armRX = -hunchEnv * 0.08 + shockPulse * 0.10;
        bones.armLZ = -shockPulse * 0.10;
        bones.armRZ = shockPulse * 0.10;
        bones.drillFlare = hunchEnv * 0.08 + shockPulse * 0.22 + snapUpEnv * 0.06;
        bones.drillX = -shockPulse * 0.12;
        bones.ahogeX = shockPulse * 0.22 + tremor * 0.12;
        bones.ahogeZ = tremor * 0.14;

        // 8. Portrait & Landscape Adaptive Cinematic Camera Choreography
        const heroDist = 1.68 + portrait * 0.52;
        _heroPos.set(
          playerPos.x + _fwd.x * heroDist + _right.x * (0.34 - portrait * 0.16),
          playerPos.y + 1.18,
          playerPos.z + _fwd.z * heroDist + _right.z * (0.34 - portrait * 0.16)
        );
        _heroLook.set(playerPos.x, playerPos.y + 1.06, playerPos.z);

        const closeDist = 0.86 + portrait * 0.38;
        const closePullOut = smoothstep(igniteT, 2.38, t) * (0.20 + portrait * 0.08);
        const finalCloseDist = closeDist + closePullOut;
        _closePos.set(
          _headPos.x + _fwd.x * finalCloseDist + _right.x * (0.07 - portrait * 0.04),
          _headPos.y + 0.02,
          _headPos.z + _fwd.z * finalCloseDist + _right.z * (0.07 - portrait * 0.04)
        );
        _closeLook.set(_headPos.x, _headPos.y + 0.01, _headPos.z);

        const endFov = computeEndCombatCamera(
          playerPos,
          cameraCtrl.getYaw(),
          cameraCtrl.getPitch(),
          startCameraMode,
          aspect
        );

        let fov = 50 + portrait * 8;
        let roll = 0;
        let shake = 0;

        if (t < impactT) {
          // Glide swiftly to dramatic front hero view
          const u = easeOutCubic(t / impactT);
          _camPos.copy(startCamPos).lerp(_heroPos, u);
          _camLook.copy(startCamLook).lerp(_heroLook, u);
          fov = THREE.MathUtils.lerp(startFov, 48 + portrait * 8, u);
          roll = -Math.sin(u * Math.PI) * 0.03;
        } else if (t < returnT) {
          // Dramatic zoom-in to close-up face portrait for staged eye transformation & ignition!
          const zoomU = easeInOutCubic((t - impactT) / 0.56);
          _camPos.copy(_heroPos).lerp(_closePos, zoomU);
          _camLook.copy(_heroLook).lerp(_closeLook, zoomU);
          const closeFov = 36 + portrait * 8;
          fov = THREE.MathUtils.lerp(48 + portrait * 8, closeFov, zoomU);
          if (t >= igniteT) {
            const kick = Math.exp(-Math.pow((t - igniteT) * 6.0, 2.0));
            fov += kick * 6.5;
            shake = kick * 0.24;
            roll = 0.045 * smoothstep(igniteT, igniteT + 0.15, t) * (1.0 - smoothstep(2.15, returnT, t));
          } else {
            shake = Math.exp(-Math.pow((t - impactT) * 7.0, 2.0)) * 0.16;
          }
        } else {
          // Silky glide back to player's live combat camera!
          const retU = easeInOutCubic((t - returnT) / (duration - returnT));
          _camPos.copy(_closePos).lerp(_endPos, retU);
          _camLook.copy(_closeLook).lerp(_endLook, retU);
          fov = THREE.MathUtils.lerp(36 + portrait * 8, endFov, retU);
        }

        cameraOverride = {
          active: true,
          pos: _camPos,
          lookAt: _camLook,
          fov,
          roll,
          shake,
          hideHead: false,
        };
      }
    } else if (state === 'releasing') {
      // =======================================================================
      // SEQUENCE B: RELEASING (Possessed -> Normal, 1.45s Exorcism/Detach)
      // =======================================================================
      const expelT = 0.48;
      phaseLabelCn = t < 0.78 ? '灵体脱离中' : '附身已解除';
      phaseLabelEn = t < 0.78 ? 'RELEASING HOST' : 'NORMAL // FREE';
      syncPercent = Math.round((1.0 - easeInOutCubic(t / 1.15)) * 100);

      // Shadow orb bursts OUT of chest and floats upward dissolving into mint-violet!
      if (t >= 0.08 && t <= 1.25) {
        const u = easeOutCubic((t - 0.08) / 1.17);
        soulGroup.visible = startCameraMode !== '1p';
        soulUniforms.uTime.value = t;
        soulUniforms.uEdgeColor.value.set('#7ee2ae');
        soulUniforms.uCoreColor.value.set('#140d24');
        soulCoreMat.color.setHex(0x7ee2ae);
        soulRingMat.color.setHex(0xa8f5d0);

        soulGroup.position.set(
          _chestPos.x + Math.sin(u * Math.PI * 2.5) * 0.42 * u,
          _chestPos.y + 0.15 + u * 1.95,
          _chestPos.z + _fwd.z * (0.35 * u)
        );
        const op = smoothstep(0.08, 0.24, t) * (1.0 - smoothstep(0.70, 1.22, t));
        soulUniforms.uOpacity.value = op;
        soulCoreMat.opacity = op;
        soulRingMat.opacity = op * 0.85;
        soulGroup.scale.setScalar(0.55 + u * 0.65);
        soulRingMesh.rotation.x = -t * 5.0;
        soulRingMesh.rotation.z = t * 4.2;
      } else {
        soulGroup.visible = false;
      }

      // Cleansing mint ritual rings
      for (let i = 0; i < ritualRings.length; i++) {
        const r = ritualRings[i];
        const op = smoothstep(0.04, 0.22, t) * (1.0 - smoothstep(0.75, 1.28, t)) * 0.65;
        r.mat.opacity = op;
        r.mat.color.setHex(0x7ee2ae);
        r.mesh.visible = op > 0.01;
        r.mesh.position.set(playerPos.x, playerPos.y + 0.25 + (t / duration) * 1.45, playerPos.z);
        r.mesh.rotation.y = -t * r.spec.baseSpeed * 1.4;
        r.mesh.scale.setScalar(0.75 + easeOutCubic(progress) * (1.8 + i * 0.35));
      }
      climaxRing.visible = false;
      eyeGlintL.visible = false;
      eyeGlintR.visible = false;

      // Staged reverse face restoration
      if (t < 0.30) {
        faceStages.normalEyes = false;
        faceStages.normalMouth = false;
        faceStages.sockets = true;
        faceStages.strands = true;
        faceStages.halos = true;
        faceStages.glow = Math.sin(t * 52.0) > 0;
        faceStages.possMouth = true;
      } else if (t < 0.56) {
        faceStages.normalEyes = false;
        faceStages.normalMouth = false;
        faceStages.sockets = true;
        faceStages.strands = t < 0.45;
        faceStages.halos = false;
        faceStages.glow = false;
        faceStages.possMouth = false;
      } else {
        faceStages.normalEyes = true;
        faceStages.normalMouth = true;
        faceStages.sockets = false;
        faceStages.strands = false;
        faceStages.halos = false;
        faceStages.glow = false;
        faceStages.possMouth = false;
      }

      // Cleansing wave sweeping up her chassis in mint green
      waveY = THREE.MathUtils.lerp(0.05, 1.75, clamp01(t / 0.95));
      waveAmp = smoothstep(0.05, 0.25, t) * (1.0 - smoothstep(0.72, 1.15, t)) * 0.82;
      colorShift = 1.0;
      rimBlend = 1.0 - smoothstep(0.20, 0.85, t);
      arenaPossessBlend = rimBlend;

      auraAlpha = 1.0 - easeOutCubic(t / 0.85);
      releaseFlash = Math.exp(-Math.pow((t - expelT) * 4.5, 2.0)) * 0.78;

      // Subtle exhale shake & head relief tilt
      const relEnv = Math.sin(clamp01(t / 1.15) * Math.PI);
      bones.chestX = -relEnv * 0.08;
      bones.headX = -relEnv * 0.12;
      bones.headY = Math.sin(t * 18.0) * relEnv * 0.09;
      bones.drillFlare = relEnv * 0.16;

      // Keep camera responsive during release (no harsh hijack—just a gentle shake/breath!)
      cameraOverride = null;
      hideHead = startCameraMode === '1p';
    }

    // Update 8 dynamic tendrils & vortex particles
    for (let i = 0; i < TENDRIL_COUNT; i++) {
      updateTendrilRibbon(tendrils[i], i, t, state, playerPos);
    }
    updateVortexParticles(t, state, playerPos);

    // Check completion
    if (elapsed >= duration) {
      const finalState = targetPossessed;
      const cb = onCompleteCb;
      state = 'idle';
      elapsed = 0;
      onCompleteCb = null;
      root.visible = false;
      if (cb) cb(finalState, { skipped: false });
      return { active: false, justCompleted: true, targetPossessed: finalState };
    }

    return {
      active: true,
      state,
      elapsed: Number(t.toFixed(3)),
      duration,
      progress: Number(progress.toFixed(3)),
      syncPercent,
      phaseLabelCn,
      phaseLabelEn,
      targetPossessed,
      arenaPossessBlend,
      hideHead,
      cameraOverride,
      characterOverride: {
        active: true,
        rimBlend,
        waveY,
        waveAmp,
        colorShift,
        glowBoost,
        faceStages,
        bones,
      },
      overlayFx: {
        auraAlpha,
        surge,
        tunnel,
        glitch,
        releaseFlash,
      },
    };
  }

  function syncAttachments(character, camera) {
    if (state === 'idle') return;
    if (eyeGlintL.visible || eyeGlintR.visible) {
      character.getEyeWorldPositions(_eyeL, _eyeR);
      eyeGlintL.position.copy(_eyeL);
      eyeGlintR.position.copy(_eyeR);
    }
    if (climaxRing.visible && camera) {
      character.getHeadEyeWorldPos(_headPos);
      climaxRing.position.copy(_headPos).addScaledVector(_fwd, 0.12);
      climaxRing.quaternion.copy(camera.quaternion);
    }
  }

  return {
    start,
    skip,
    update,
    syncAttachments,
    isActive: () => state !== 'idle',
    getState: () => ({
      active: state !== 'idle',
      state,
      elapsed: Number(elapsed.toFixed(3)),
      duration,
      progress: state === 'idle' ? 0 : Number(clamp01(elapsed / duration).toFixed(3)),
      targetPossessed,
    }),
  };
}
