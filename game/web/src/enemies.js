// Stylized Cel-Shaded Shadow-Bot / Training Mech Drone Enemies
// Crisp anime cel shading, inverted-hull black outlines, white hit-flash,
// knockback + uppercut launch physics, light attack telegraphing, and wave respawn.

const THREE = window.THREE;

function createEnemyCelMaterial(litHex, shadowHex, rimHex) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uLit: { value: new THREE.Color(litHex) },
      uShadow: { value: new THREE.Color(shadowHex) },
      uRim: { value: new THREE.Color(rimHex) },
      uFlash: { value: 0.0 },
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
      uniform float uFlash;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vec3 N = normalize(vN);
        vec3 V = normalize(vV);
        vec3 L = normalize(vec3(-0.45, 0.72, 0.52));
        float cel = smoothstep(0.06, 0.14, dot(N, L));
        vec3 col = mix(uShadow, uLit, cel);
        float rim = smoothstep(0.52, 0.74, pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0));
        col = mix(col, uRim, rim * 0.42);
        col = mix(col, vec3(1.0, 0.98, 0.98), uFlash);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }
    `,
    toneMapped: false,
  });
}

function addOutline(mesh, scale = 1.065) {
  const mat = new THREE.MeshBasicMaterial({
    color: 0x06050a,
    side: THREE.BackSide,
    toneMapped: false,
  });
  const shell = new THREE.Mesh(mesh.geometry, mat);
  shell.scale.setScalar(scale);
  mesh.add(shell);
}

const SPAWN_PRESETS = [
  { name: 'MECH-01', x: 0.0, z: -2.05 },   // Immediately punchable right ahead!
  { name: 'MECH-02', x: -3.2, z: -3.45 },
  { name: 'MECH-03', x: 3.3, z: -3.35 },
  { name: 'MECH-04', x: 0.3, z: -5.85 },
];

export function createEnemyManager(scene, arena, vfx, sound, onPlayerDamaged) {
  const enemies = [];
  let waveNumber = 1;
  let totalKOs = 0;
  let waveRespawnTimer = -1;

  // Shared geometries for low draw-call footprint on Intel Iris Xe
  const torsoGeo = new THREE.BoxGeometry(0.62, 0.66, 0.44);
  const chestCoreGeo = new THREE.OctahedronGeometry(0.14, 0);
  const headGeo = new THREE.BoxGeometry(0.42, 0.30, 0.38);
  const visorGeo = new THREE.BoxGeometry(0.36, 0.11, 0.06);
  const hornGeo = new THREE.ConeGeometry(0.06, 0.22, 4);
  const shoulderGeo = new THREE.BoxGeometry(0.24, 0.24, 0.30);
  const armGeo = new THREE.BoxGeometry(0.16, 0.46, 0.18);
  const fistGeo = new THREE.BoxGeometry(0.20, 0.20, 0.22);
  const skirtGeo = new THREE.CylinderGeometry(0.26, 0.38, 0.38, 6);
  const thrusterRingGeo = new THREE.TorusGeometry(0.27, 0.035, 8, 20);
  const shadowGeo = new THREE.CircleGeometry(0.55, 24);
  shadowGeo.rotateX(-Math.PI / 2);

  function buildMechEnemy(preset, index) {
    const root = new THREE.Group();
    root.position.set(preset.x, 0, preset.z);

    const armorMat = createEnemyCelMaterial('#3e415e', '#22243a', '#a8b8ff');
    const darkMat = createEnemyCelMaterial('#282738', '#151420', '#7c6ea8');
    const visorMat = new THREE.MeshBasicMaterial({ color: 0x4ae8ff, toneMapped: false });
    const coreMat = new THREE.MeshBasicMaterial({ color: 0xff3b58, toneMapped: false });
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x05040a,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      toneMapped: false,
    });

    const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
    shadowDisc.position.y = 0.015;
    root.add(shadowDisc);

    const bodyPivot = new THREE.Group();
    bodyPivot.position.y = 0.86;
    root.add(bodyPivot);

    // Torso
    const torso = new THREE.Mesh(torsoGeo, armorMat);
    addOutline(torso, 1.06);
    bodyPivot.add(torso);

    // Glowing Chest Core
    const core = new THREE.Mesh(chestCoreGeo, coreMat);
    core.position.set(0, 0.04, 0.24);
    core.scale.set(1.0, 1.0, 0.55);
    bodyPivot.add(core);

    // Head
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.52, 0.02);
    bodyPivot.add(headPivot);

    const head = new THREE.Mesh(headGeo, armorMat);
    addOutline(head, 1.07);
    headPivot.add(head);

    const visor = new THREE.Mesh(visorGeo, visorMat);
    visor.position.set(0, 0.01, 0.19);
    headPivot.add(visor);

    // Twin antenna horns
    const hornL = new THREE.Mesh(hornGeo, darkMat);
    hornL.position.set(-0.18, 0.21, -0.04);
    hornL.rotation.z = 0.25;
    addOutline(hornL, 1.1);
    headPivot.add(hornL);

    const hornR = new THREE.Mesh(hornGeo, darkMat);
    hornR.position.set(0.18, 0.21, -0.04);
    hornR.rotation.z = -0.25;
    addOutline(hornR, 1.1);
    headPivot.add(hornR);

    // Arms (Left & Right)
    function buildArm(side) {
      const armRoot = new THREE.Group();
      armRoot.position.set(side * 0.46, 0.18, 0);

      const shoulder = new THREE.Mesh(shoulderGeo, darkMat);
      addOutline(shoulder, 1.08);
      armRoot.add(shoulder);

      const arm = new THREE.Mesh(armGeo, armorMat);
      arm.position.set(0, -0.28, 0.06);
      addOutline(arm, 1.08);
      armRoot.add(arm);

      const fist = new THREE.Mesh(fistGeo, darkMat);
      fist.position.set(0, -0.52, 0.10);
      addOutline(fist, 1.08);
      armRoot.add(fist);

      bodyPivot.add(armRoot);
      return armRoot;
    }

    const armL = buildArm(-1);
    const armR = buildArm(1);

    // Lower Hover Skirt + Glowing Thruster Ring
    const skirt = new THREE.Mesh(skirtGeo, darkMat);
    skirt.position.set(0, -0.46, 0);
    addOutline(skirt, 1.06);
    bodyPivot.add(skirt);

    const thruster = new THREE.Mesh(thrusterRingGeo, visorMat);
    thruster.rotation.x = Math.PI / 2;
    thruster.position.set(0, -0.68, 0);
    bodyPivot.add(thruster);

    scene.add(root);

    const enemy = {
      id: `enemy-${index}`,
      name: preset.name,
      root,
      bodyPivot,
      headPivot,
      armL,
      armR,
      shadowDisc,
      materials: [armorMat, darkMat],
      visorMat,
      coreMat,
      maxHp: 95,
      hp: 95,
      alive: true,
      radius: 0.56,
      pos: root.position,
      vel: new THREE.Vector3(),
      launchY: 0,
      velY: 0,
      yaw: 0,
      hoverPhase: index * 1.6,
      hitFlash: 0,
      staggerTimer: 0,
      recoilTiltX: 0,
      recoilTiltZ: 0,
      squash: 0,
      aiState: 'idle', // 'idle' | 'approach' | 'telegraph' | 'lunge' | 'recover'
      aiTimer: 1.5 + index * 1.1,
      attackHitDone: false,
      strafeDir: index % 2 === 0 ? 1 : -1,
    };

    enemies.push(enemy);
    return enemy;
  }

  function spawnWave() {
    // Clean old meshes
    for (let i = 0; i < enemies.length; i++) {
      scene.remove(enemies[i].root);
    }
    enemies.length = 0;
    waveRespawnTimer = -1;

    for (let i = 0; i < SPAWN_PRESETS.length; i++) {
      buildMechEnemy(SPAWN_PRESETS[i], i);
    }
  }

  function respawnAll() {
    waveNumber += 1;
    spawnWave();
  }

  function applyHit(enemy, opts) {
    if (!enemy || !enemy.alive) return { hit: false, ko: false };

    const damage = Math.round(opts.damage || 12);
    enemy.hp = Math.max(0, enemy.hp - damage);
    enemy.hitFlash = 0.13;
    enemy.staggerTimer = Math.max(enemy.staggerTimer, opts.stagger || 0.36);
    enemy.squash = 1.0;

    // Interrupt telegraphing on hit!
    if (enemy.aiState === 'telegraph' || enemy.aiState === 'lunge') {
      enemy.aiState = 'recover';
      enemy.aiTimer = 1.25;
    }

    // Knockback impulse away from attacker
    const dir = opts.knockDir ? opts.knockDir.clone().normalize() : new THREE.Vector3(0, 0, -1);
    const kb = opts.knockback || 3.0;
    enemy.vel.x = dir.x * kb;
    enemy.vel.z = dir.z * kb;

    if (opts.lift && opts.lift > 0.05) {
      enemy.velY = Math.max(enemy.velY, opts.lift);
    }

    // Directional recoil tilt
    enemy.recoilTiltX = -0.58 - (opts.step >= 4 ? 0.35 : 0);
    enemy.recoilTiltZ = (opts.step === 3 ? 0.45 : (Math.random() - 0.5) * 0.32);

    const hitPos = new THREE.Vector3(
      enemy.pos.x - dir.x * 0.32,
      1.15 + enemy.launchY,
      enemy.pos.z - dir.z * 0.32
    );

    const isKO = enemy.hp <= 0;
    vfx.spawnHitBurst(hitPos, opts.step || 1, opts.possessed);
    vfx.spawnDamageNumber(hitPos, damage, opts.moveLabel || '', opts.step >= 4, isKO);

    if (isKO) {
      enemy.alive = false;
      totalKOs += 1;
      vfx.spawnDefeatBurst(new THREE.Vector3(enemy.pos.x, 1.05 + enemy.launchY, enemy.pos.z));
      enemy.root.visible = false;

      // Check if all enemies are KO'd -> schedule wave respawn
      const anyAlive = enemies.some((e) => e.alive);
      if (!anyAlive) {
        waveRespawnTimer = 1.85;
      }
    }

    return { hit: true, ko: isKO, damage, hitPos };
  }

  function update(dt, time, playerPos, playerInvuln) {
    if (waveRespawnTimer > 0) {
      waveRespawnTimer -= dt;
      if (waveRespawnTimer <= 0) {
        respawnAll();
      }
    }

    const someoneAttacking = enemies.some(
      (e) => e.alive && (e.aiState === 'telegraph' || e.aiState === 'lunge')
    );

    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e.alive) continue;

      // Hit flash decay
      if (e.hitFlash > 0) {
        e.hitFlash = Math.max(0, e.hitFlash - dt);
      }
      const flashVal = e.hitFlash > 0 ? Math.min(1, e.hitFlash / 0.08) : 0;
      for (let m = 0; m < e.materials.length; m++) {
        e.materials[m].uniforms.uFlash.value = flashVal;
      }

      // Vertical launch physics (Uppercut launcher!)
      if (e.launchY > 0 || e.velY > 0) {
        e.velY -= 16.5 * dt;
        e.launchY += e.velY * dt;
        if (e.launchY <= 0) {
          e.launchY = 0;
          if (e.velY < -3.2) {
            e.velY = -e.velY * 0.25; // crisp mini ground bounce
          } else {
            e.velY = 0;
          }
        }
      }

      // Horizontal knockback integration + damping
      e.pos.x += e.vel.x * dt;
      e.pos.z += e.vel.z * dt;
      const damp = Math.exp(-dt * (e.launchY > 0.05 ? 2.4 : 8.5));
      e.vel.x *= damp;
      e.vel.z *= damp;

      // Vector toward player
      const toPx = playerPos.x - e.pos.x;
      const toPz = playerPos.z - e.pos.z;
      const dist = Math.hypot(toPx, toPz);
      const targetYaw = Math.atan2(toPx, toPz);

      // Smooth yaw tracking toward player
      let diff = targetYaw - e.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      e.yaw += diff * Math.min(1, dt * 6.5);
      e.root.rotation.y = e.yaw;

      // Stagger or AI logic
      if (e.staggerTimer > 0) {
        e.staggerTimer = Math.max(0, e.staggerTimer - dt);
        e.visorMat.color.setHex(flashVal > 0.2 ? 0xffffff : 0xffaa44);
      } else {
        e.aiTimer -= dt;

        if (e.aiState === 'telegraph') {
          const blink = Math.sin(time * 28.0) > 0;
          e.visorMat.color.setHex(blink ? 0xff223d : 0xff8899);
          e.coreMat.color.setHex(0xff1e38);
          // Pull arms back for readable windup
          e.armL.rotation.x = THREE.MathUtils.lerp(e.armL.rotation.x, -0.95, dt * 10);
          e.armR.rotation.x = THREE.MathUtils.lerp(e.armR.rotation.x, -0.95, dt * 10);

          if (e.aiTimer <= 0) {
            e.aiState = 'lunge';
            e.aiTimer = 0.26;
            e.attackHitDone = false;
            if (dist > 0.01) {
              e.vel.x = (toPx / dist) * 5.2;
              e.vel.z = (toPz / dist) * 5.2;
            }
          }
        } else if (e.aiState === 'lunge') {
          e.visorMat.color.setHex(0xff1e38);
          e.armL.rotation.x = THREE.MathUtils.lerp(e.armL.rotation.x, 1.15, dt * 18);
          e.armR.rotation.x = THREE.MathUtils.lerp(e.armR.rotation.x, 1.15, dt * 18);

          if (!e.attackHitDone && dist < 1.38 && !playerInvuln) {
            e.attackHitDone = true;
            if (onPlayerDamaged) {
              onPlayerDamaged(10, new THREE.Vector3(toPx, 0, toPz).normalize());
            }
          }
          if (e.aiTimer <= 0) {
            e.aiState = 'recover';
            e.aiTimer = 1.65;
          }
        } else {
          // Idle / gentle orbit / approach
          e.visorMat.color.setHex(0x4ae8ff);
          e.coreMat.color.setHex(0xff3b58);
          e.armL.rotation.x = THREE.MathUtils.lerp(e.armL.rotation.x, -0.25 + Math.sin(time * 2.5 + e.hoverPhase) * 0.08, dt * 6);
          e.armR.rotation.x = THREE.MathUtils.lerp(e.armR.rotation.x, -0.25 - Math.sin(time * 2.5 + e.hoverPhase) * 0.08, dt * 6);

          const idealDist = i === 0 ? 2.0 : 2.9;
          if (dist > idealDist + 0.5) {
            const spd = 1.25;
            e.pos.x += (toPx / Math.max(0.01, dist)) * spd * dt;
            e.pos.z += (toPz / Math.max(0.01, dist)) * spd * dt;
          } else if (dist < 1.35) {
            // Gentle personal-space nudge so enemies don't stack inside player
            const push = (1.35 - dist) * 2.5 * dt;
            e.pos.x -= (toPx / Math.max(0.01, dist)) * push;
            e.pos.z -= (toPz / Math.max(0.01, dist)) * push;
          } else {
            // Subtle combat strafe
            const sx = -toPz / Math.max(0.01, dist);
            const sz = toPx / Math.max(0.01, dist);
            e.pos.x += sx * e.strafeDir * 0.42 * dt;
            e.pos.z += sz * e.strafeDir * 0.42 * dt;
          }

          if (e.aiTimer <= 0) {
            if (!someoneAttacking && dist < 2.95) {
              e.aiState = 'telegraph';
              e.aiTimer = 0.72;
              sound.playEnemyTelegraph();
            } else {
              e.aiTimer = 1.6 + Math.random() * 1.4;
              if (Math.random() < 0.35) e.strafeDir *= -1;
            }
          }
        }
      }

      // Soft enemy-enemy separation
      for (let j = i + 1; j < enemies.length; j++) {
        const o = enemies[j];
        if (!o.alive) continue;
        const dx = e.pos.x - o.pos.x;
        const dz = e.pos.z - o.pos.z;
        const d = Math.hypot(dx, dz);
        const minD = 1.35;
        if (d > 0.001 && d < minD) {
          const push = (minD - d) * 0.5;
          const nx = dx / d;
          const nz = dz / d;
          e.pos.x += nx * push;
          e.pos.z += nz * push;
          o.pos.x -= nx * push;
          o.pos.z -= nz * push;
        }
      }

      arena.clampToArena(e.pos, 0.75);

      // Hover bob + recoil tilt + squash/stretch
      const bob = Math.sin(time * 2.6 + e.hoverPhase) * 0.075;
      e.bodyPivot.position.y = 0.86 + bob + e.launchY;

      e.recoilTiltX += (0 - e.recoilTiltX) * Math.min(1, dt * 10);
      e.recoilTiltZ += (0 - e.recoilTiltZ) * Math.min(1, dt * 10);
      e.bodyPivot.rotation.x = e.recoilTiltX;
      e.bodyPivot.rotation.z = e.recoilTiltZ;

      e.squash = Math.max(0, e.squash - dt * 6.5);
      const sx = 1.0 + e.squash * 0.14;
      const sy = 1.0 - e.squash * 0.12;
      e.bodyPivot.scale.set(sx, sy, sx);

      // Ground contact shadow shrinks as enemy launches into air
      const shScale = Math.max(0.35, 1.0 - e.launchY * 0.25);
      e.shadowDisc.scale.setScalar(shScale);
    }
  }

  // Spawn initial wave immediately
  spawnWave();

  return {
    enemies,
    applyHit,
    update,
    respawnAll,
    getTotalKOs: () => totalKOs,
    getWaveNumber: () => waveNumber,
    getAliveEnemies: () => enemies.filter((e) => e.alive),
    getEnemySummary: () =>
      enemies.map((e) => ({
        id: e.id,
        name: e.name,
        hp: e.hp,
        maxHp: e.maxHp,
        alive: e.alive,
        pos: [Number(e.pos.x.toFixed(2)), Number(e.launchY.toFixed(2)), Number(e.pos.z.toFixed(2))],
        aiState: e.aiState,
      })),
  };
}
