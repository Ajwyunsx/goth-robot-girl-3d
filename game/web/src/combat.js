// 4-Hit Boxing Combo Engine, Smooth Movement, Dash, Hop, Hit-Stop & Target Assist

const THREE = window.THREE;

export const COMBO_MOVES = {
  1: {
    step: 1,
    clip: 'Punch_Combo_1',
    label: 'LEFT JAB',
    shortTag: 'JAB',
    damage: 12,
    range: 2.35,
    halfArc: 1.05,
    knockback: 2.2,
    lift: 0.25,
    hitstop: 0.035,
    shake: 0.08,
    tilt: 0.028,
    duration: 0.6667,
    hitStart: 0.208,
    hitEnd: 0.333,
    comboOpen: 0.27,
    lungeSpeed: 2.6,
    hand: 'L',
  },
  2: {
    step: 2,
    clip: 'Punch_Combo_2',
    label: 'RIGHT CROSS',
    shortTag: 'CROSS',
    damage: 16,
    range: 2.55,
    halfArc: 1.05,
    knockback: 3.4,
    lift: 0.45,
    hitstop: 0.045,
    shake: 0.13,
    tilt: -0.036,
    duration: 0.7500,
    hitStart: 0.250,
    hitEnd: 0.375,
    comboOpen: 0.31,
    lungeSpeed: 3.2,
    hand: 'R',
  },
  3: {
    step: 3,
    clip: 'Punch_Combo_3',
    label: 'LEFT HOOK',
    shortTag: 'HOOK',
    damage: 20,
    range: 2.68,
    halfArc: 1.65,
    knockback: 4.7,
    lift: 0.85,
    hitstop: 0.055,
    shake: 0.19,
    tilt: 0.052,
    duration: 0.8333,
    hitStart: 0.333,
    hitEnd: 0.458,
    comboOpen: 0.38,
    lungeSpeed: 3.4,
    hand: 'L',
  },
  4: {
    step: 4,
    clip: 'Punch_Combo_4',
    label: 'RISING UPPERCUT!',
    shortTag: 'UPPERCUT!',
    damage: 35,
    range: 2.80,
    halfArc: 1.25,
    knockback: 5.8,
    lift: 5.6,
    hitstop: 0.090,
    shake: 0.30,
    tilt: -0.068,
    duration: 1.0833,
    hitStart: 0.417,
    hitEnd: 0.583,
    comboOpen: 0.72,
    lungeSpeed: 3.9,
    hand: 'R',
  },
};

export function createCombatController(deps) {
  const { character, arena, enemies, cameraCtrl, overlay, vfx, sound, onHudEvent } = deps;

  const player = {
    pos: new THREE.Vector3(0, 0, 0),
    velY: 0,
    yaw: 0, // 0 faces -Z toward Enemy 0
    hp: 100,
    maxHp: 100,
    regenDelay: 0,
    dashTimer: 0,
    dashCooldown: 0,
    dashDir: new THREE.Vector3(0, 0, -1),
    hitReactTimer: 0,
    invulnTimer: 0,
    moving: false,
  };

  // Combo & attack state
  let activeMove = null;
  let attackTimer = 0;
  let lastComboStep = 0;
  let comboResetTimer = 0;
  let queuedPunch = false;
  let hitEnemiesThisSwing = new Set();
  let hitStopTimer = 0;

  // Live combo streak HUD counters
  let comboCount = 0;
  let comboStreakDamage = 0;
  let comboStreakTimer = 0;
  const COMBO_STREAK_DURATION = 3.2;
  let lastMoveLabel = 'READY';

  const keys = {
    w: false,
    a: false,
    s: false,
    d: false,
  };

  // Analog virtual joystick input (x: -1 left..+1 right, y: -1 back..+1 forward)
  const analogMove = { x: 0, y: 0 };
  const DASH_COOLDOWN_SEC = 0.48;

  function setMoveKey(key, down) {
    if (key in keys) keys[key] = !!down;
  }

  function setMoveAnalog(x, y) {
    const nx = Number(x) || 0;
    const ny = Number(y) || 0;
    const mag = Math.hypot(nx, ny);
    if (mag > 1.0) {
      analogMove.x = nx / mag;
      analogMove.y = ny / mag;
    } else {
      analogMove.x = nx;
      analogMove.y = ny;
    }
  }

  function clearMoveKeys() {
    keys.w = keys.a = keys.s = keys.d = false;
    analogMove.x = 0;
    analogMove.y = 0;
  }

  function findBestTarget(aimYaw, maxRange = 3.8, maxAngle = 1.45) {
    const fwdX = -Math.sin(aimYaw);
    const fwdZ = -Math.cos(aimYaw);
    let best = null;
    let bestScore = Infinity;

    const list = enemies.enemies;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (!e.alive) continue;
      const dx = e.pos.x - player.pos.x;
      const dz = e.pos.z - player.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > maxRange || dist < 0.01) continue;
      const dot = (dx * fwdX + dz * fwdZ) / dist;
      const ang = Math.acos(THREE.MathUtils.clamp(dot, -1, 1));
      if (ang > maxAngle) continue;
      const score = dist + ang * 1.4;
      if (score < bestScore) {
        bestScore = score;
        best = { enemy: e, dx, dz, dist, yaw: Math.atan2(-dx, -dz) };
      }
    }
    return best;
  }

  function startPunchStep(step, opts = {}) {
    const move = COMBO_MOVES[step] || COMBO_MOVES[1];
    activeMove = move;
    attackTimer = 0;
    lastComboStep = move.step;
    comboResetTimer = 1.25;
    queuedPunch = false;
    hitEnemiesThisSwing = new Set();
    hitStopTimer = 0;
    player.hitReactTimer = 0;

    // Align facing with camera yaw (or soft-assisted target in front cone!)
    const camYaw = cameraCtrl.getYaw();
    const target = findBestTarget(camYaw, opts.fromDebug ? 4.8 : 3.6, opts.fromDebug ? Math.PI : 1.35);
    if (target) {
      player.yaw = target.yaw;
      if (cameraCtrl.getMode() === '1p' && opts.fromDebug) {
        cameraCtrl.setYawPitch(target.yaw, 0.04);
      }
      // If called from deterministic QA and enemy is slightly outside range, close step cleanly
      if (opts.fromDebug && target.dist > move.range - 0.55) {
        const desiredDist = Math.max(1.42, move.range - 0.85);
        const stepDist = target.dist - desiredDist;
        player.pos.x += (target.dx / target.dist) * stepDist;
        player.pos.z += (target.dz / target.dist) * stepDist;
        arena.clampToArena(player.pos, 0.5);
      }
    } else {
      player.yaw = camYaw;
    }

    character.playClip(move.clip, { fade: 0.05, forceRestart: true, timeScale: 1.0 });
    sound.playWhoosh(move.step);
    cameraCtrl.addPunchTilt(move.tilt);
    if (move.step === 4) {
      cameraCtrl.addFovKick(5.0);
    }
    lastMoveLabel = move.label;
  }

  function requestPunch(explicitStep = null, opts = {}) {
    sound.unlock();

    // Exit Face Inspect smoothly when throwing a punch (unless explicitly inspecting)
    if (cameraCtrl.getMode() === 'face' && !opts.keepFaceMode) {
      cameraCtrl.setMode('3p');
    }

    if (explicitStep !== null && explicitStep !== undefined) {
      const clamped = Math.max(1, Math.min(4, Math.round(explicitStep)));
      startPunchStep(clamped, opts);
      return clamped;
    }

    if (activeMove) {
      // Generous input buffer during punch swing
      if (attackTimer >= activeMove.comboOpen && hitEnemiesThisSwing.size > 0) {
        const nextStep = activeMove.step >= 4 ? 1 : activeMove.step + 1;
        startPunchStep(nextStep, opts);
        return nextStep;
      }
      if (attackTimer >= activeMove.duration * 0.22) {
        queuedPunch = true;
      }
      return activeMove.step;
    }

    const nextStep = comboResetTimer > 0 ? (lastComboStep >= 4 ? 1 : lastComboStep + 1) : 1;
    startPunchStep(nextStep, opts);
    return nextStep;
  }

  function triggerDash() {
    sound.unlock();
    if (player.dashCooldown > 0) return false;
    if (cameraCtrl.getMode() === 'face') {
      cameraCtrl.setMode('3p');
    }

    const camYaw = cameraCtrl.getYaw();
    const fwdX = -Math.sin(camYaw);
    const fwdZ = -Math.cos(camYaw);
    const rightX = Math.cos(camYaw);
    const rightZ = -Math.sin(camYaw);

    let mx = 0;
    let mz = 0;
    const rawFwd = (keys.w ? 1 : 0) - (keys.s ? 1 : 0) + analogMove.y;
    const rawRight = (keys.d ? 1 : 0) - (keys.a ? 1 : 0) + analogMove.x;
    mx = fwdX * rawFwd + rightX * rawRight;
    mz = fwdZ * rawFwd + rightZ * rawRight;

    const len = Math.hypot(mx, mz);
    if (len > 0.08) {
      player.dashDir.set(mx / len, 0, mz / len);
    } else {
      player.dashDir.set(fwdX, 0, fwdZ);
    }

    player.yaw = Math.atan2(-player.dashDir.x, -player.dashDir.z);
    player.dashTimer = 0.20;
    player.dashCooldown = DASH_COOLDOWN_SEC;
    player.invulnTimer = 0.30;
    activeMove = null;
    queuedPunch = false;

    sound.playDash();
    cameraCtrl.addFovKick(5.5);
    vfx.spawnDashStreak(player.pos, player.yaw, overlay.isPossessed());
    return true;
  }

  function triggerHop() {
    sound.unlock();
    if (player.pos.y <= 0.02 && player.velY <= 0.01) {
      player.velY = 5.4;
      if (cameraCtrl.getMode() === 'face') {
        cameraCtrl.setMode('3p');
      }
      return true;
    }
    return false;
  }

  function onPlayerDamaged(amount, knockDir) {
    if (player.invulnTimer > 0) return;
    player.hp = Math.max(18, player.hp - amount); // Keep fun combat playground (never frustrating death screen!)
    player.regenDelay = 2.0;
    player.invulnTimer = 0.65;
    player.hitReactTimer = 0.5833;
    activeMove = null;
    queuedPunch = false;

    if (knockDir) {
      player.pos.x += knockDir.x * 0.45;
      player.pos.z += knockDir.z * 0.45;
      arena.clampToArena(player.pos, 0.5);
    }

    character.triggerHitFlash();
    character.playClip('Hit_React', { fade: 0.06, forceRestart: true });
    cameraCtrl.addShake(0.22);
    sound.playPlayerHit();
    if (onHudEvent) onHudEvent('playerHit', { hp: player.hp });
  }

  function checkActivePunchHits() {
    if (!activeMove) return;
    if (attackTimer < activeMove.hitStart || attackTimer > activeMove.hitEnd) return;

    const possessed = overlay.isPossessed();
    const fwdX = -Math.sin(player.yaw);
    const fwdZ = -Math.cos(player.yaw);
    const list = enemies.enemies;

    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (!e.alive || hitEnemiesThisSwing.has(e.id)) continue;

      const dx = e.pos.x - player.pos.x;
      const dz = e.pos.z - player.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > activeMove.range + e.radius * 0.5) continue;

      let ang = 0;
      if (dist > 0.05) {
        const dot = (dx * fwdX + dz * fwdZ) / dist;
        ang = Math.acos(THREE.MathUtils.clamp(dot, -1, 1));
      }
      if (dist > 1.15 && ang > activeMove.halfArc) continue;

      hitEnemiesThisSwing.add(e.id);
      const dmg = Math.round(activeMove.damage * (possessed ? 1.15 : 1.0));
      const knockDir = dist > 0.05
        ? new THREE.Vector3(dx / dist, 0, dz / dist)
        : new THREE.Vector3(fwdX, 0, fwdZ);

      const res = enemies.applyHit(e, {
        damage: dmg,
        knockDir,
        knockback: activeMove.knockback * (possessed ? 1.12 : 1.0),
        lift: activeMove.lift,
        step: activeMove.step,
        possessed,
        moveLabel: activeMove.shortTag,
        stagger: activeMove.step >= 4 ? 0.65 : 0.40,
      });

      if (res.hit) {
        comboCount += 1;
        comboStreakDamage += res.damage;
        comboStreakTimer = COMBO_STREAK_DURATION;
        lastMoveLabel = res.ko ? `${activeMove.label} • K.O.!` : activeMove.label;

        // Crisp action-game juice: hitstop, camera shake, crimson aura rim surge, punch SFX!
        hitStopTimer = Math.max(hitStopTimer, activeMove.hitstop);
        cameraCtrl.addShake(activeMove.shake * (res.ko ? 1.35 : 1.0));
        if (possessed) {
          overlay.triggerCombatPulse(activeMove.step >= 4 || res.ko ? 1.0 : 0.52);
        }
        sound.playImpact(activeMove.step, res.ko);
        try {
          if (navigator && typeof navigator.vibrate === 'function') {
            navigator.vibrate(activeMove.step >= 4 || res.ko ? 32 : 12);
          }
        } catch {
          // Ignore if vibration is unavailable
        }

        if (onHudEvent) {
          onHudEvent('hit', {
            step: activeMove.step,
            damage: res.damage,
            comboCount,
            comboStreakDamage,
            moveLabel: lastMoveLabel,
            ko: res.ko,
            totalKOs: enemies.getTotalKOs(),
          });
        }
      }
    }
  }

  function update(dt, time, opts = {}) {
    // Pause player actions safely during Possession / Release cutscene animation
    if (opts.cutsceneLocked) {
      player.invulnTimer = Math.max(player.invulnTimer, 0.5);
      activeMove = null;
      queuedPunch = false;
      hitStopTimer = 0;
      if (player.moving) {
        player.moving = false;
        character.playClip('Combat_Idle', { fade: 0.14 });
      }
      if (player.pos.y > 0) {
        player.pos.y = Math.max(0, player.pos.y - dt * 6.0);
        player.velY = 0;
      }
      character.container.position.copy(player.pos);
      character.container.rotation.y = player.yaw;
      return { hitStopped: false, cutsceneLocked: true };
    }

    // Hit-stop micro-freeze (freezes character & enemy physics briefly for visceral anime impact!)
    if (hitStopTimer > 0) {
      hitStopTimer = Math.max(0, hitStopTimer - dt);
      // Still let overlay & camera shake breathe smoothly during hitstop
      return { hitStopped: true };
    }

    // Cooldowns & auto-recovery
    if (player.dashCooldown > 0) player.dashCooldown = Math.max(0, player.dashCooldown - dt);
    if (player.invulnTimer > 0) player.invulnTimer = Math.max(0, player.invulnTimer - dt);
    if (comboResetTimer > 0) comboResetTimer = Math.max(0, comboResetTimer - dt);

    if (comboStreakTimer > 0) {
      comboStreakTimer = Math.max(0, comboStreakTimer - dt);
      if (comboStreakTimer <= 0) {
        comboCount = 0;
        comboStreakDamage = 0;
        lastMoveLabel = 'READY';
      }
    }

    if (player.regenDelay > 0) {
      player.regenDelay = Math.max(0, player.regenDelay - dt);
    } else if (player.hp < player.maxHp) {
      player.hp = Math.min(player.maxHp, player.hp + dt * 22);
    }

    // Vertical hop gravity
    if (player.pos.y > 0 || player.velY > 0) {
      player.velY -= 15.5 * dt;
      player.pos.y += player.velY * dt;
      if (player.pos.y <= 0) {
        player.pos.y = 0;
        player.velY = 0;
      }
    }

    // Movement input relative to camera yaw (keyboard WASD + mobile analog joystick)
    const camYaw = cameraCtrl.getYaw();
    const fwdX = -Math.sin(camYaw);
    const fwdZ = -Math.cos(camYaw);
    const rightX = Math.cos(camYaw);
    const rightZ = -Math.sin(camYaw);

    const rawFwd = (keys.w ? 1 : 0) - (keys.s ? 1 : 0) + analogMove.y;
    const rawRight = (keys.d ? 1 : 0) - (keys.a ? 1 : 0) + analogMove.x;
    let ix = fwdX * rawFwd + rightX * rawRight;
    let iz = fwdZ * rawFwd + rightZ * rawRight;
    const rawLen = Math.hypot(ix, iz);
    const moveThrottle = Math.min(1.0, rawLen);
    const inputLen = rawLen > 0.08 ? 1.0 : 0.0;
    if (inputLen > 0.01) {
      ix /= rawLen;
      iz /= rawLen;
      if (cameraCtrl.getMode() === 'face') {
        cameraCtrl.setMode('3p');
      }
    }

    if (player.dashTimer > 0) {
      player.dashTimer = Math.max(0, player.dashTimer - dt);
      player.pos.x += player.dashDir.x * 10.6 * dt;
      player.pos.z += player.dashDir.z * 10.6 * dt;
      player.moving = true;
    } else if (player.hitReactTimer > 0) {
      player.hitReactTimer = Math.max(0, player.hitReactTimer - dt);
      player.moving = false;
      if (player.hitReactTimer <= 0) {
        character.playClip('Combat_Idle', { fade: 0.12 });
      }
    } else if (activeMove) {
      attackTimer += dt;

      // Forward lunge step during early active frames
      if (attackTimer < activeMove.hitEnd) {
        const lungeDecay = 1.0 - attackTimer / activeMove.hitEnd;
        const stepFwd = activeMove.lungeSpeed * lungeDecay * dt;
        // Stop lunging right into enemy's center so we keep clean 1P/3P boxing spacing
        const nearest = findBestTarget(player.yaw, 1.55, 1.0);
        if (!nearest || nearest.dist > 1.34) {
          player.pos.x += -Math.sin(player.yaw) * stepFwd;
          player.pos.z += -Math.cos(player.yaw) * stepFwd;
        }
      }

      checkActivePunchHits();

      // Advance buffered combo punch cleanly!
      if (queuedPunch && attackTimer >= activeMove.comboOpen) {
        const nextStep = activeMove.step >= 4 ? 1 : activeMove.step + 1;
        startPunchStep(nextStep);
      } else if (attackTimer >= activeMove.duration) {
        activeMove = null;
        queuedPunch = false;
        character.playClip(inputLen > 0.01 ? 'Combat_Run' : 'Combat_Idle', { fade: 0.10 });
      }
      player.moving = false;
    } else {
      // Free movement in combat stance (scales smoothly with analog joystick tilt!)
      const moveSpeed = (overlay.isPossessed() ? 4.85 : 4.35) * Math.max(0.32, moveThrottle);
      if (inputLen > 0.01) {
        player.pos.x += ix * moveSpeed * dt;
        player.pos.z += iz * moveSpeed * dt;

        if (cameraCtrl.getMode() === '1p') {
          player.yaw = camYaw;
        } else {
          const targetYaw = Math.atan2(-ix, -iz);
          let diff = targetYaw - player.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          player.yaw += diff * Math.min(1, dt * 13.0);
        }

        if (!player.moving) {
          character.playClip('Combat_Run', { fade: 0.10 });
        }
        player.moving = true;
      } else {
        if (cameraCtrl.getMode() === '1p') {
          player.yaw = camYaw;
        }
        if (player.moving) {
          character.playClip('Combat_Idle', { fade: 0.12 });
        }
        player.moving = false;
      }
    }

    // Soft player-enemy collision separation (keeps clean boxing spacing in 1P!)
    for (let i = 0; i < enemies.enemies.length; i++) {
      const e = enemies.enemies[i];
      if (!e.alive) continue;
      const dx = player.pos.x - e.pos.x;
      const dz = player.pos.z - e.pos.z;
      const d = Math.hypot(dx, dz);
      const minD = 1.18;
      if (d > 0.001 && d < minD) {
        const push = minD - d;
        player.pos.x += (dx / d) * push * 0.65;
        player.pos.z += (dz / d) * push * 0.65;
      }
    }

    arena.clampToArena(player.pos, 0.55);

    // Apply transform to character container
    character.container.position.copy(player.pos);
    character.container.rotation.y = player.yaw;

    return { hitStopped: false };
  }

  function resetPlayer() {
    player.pos.set(0, 0, 0);
    player.velY = 0;
    player.yaw = 0;
    player.hp = player.maxHp;
    activeMove = null;
    queuedPunch = false;
    hitStopTimer = 0;
    lastComboStep = 0;
    comboResetTimer = 0;
    comboCount = 0;
    comboStreakDamage = 0;
    comboStreakTimer = 0;
    lastMoveLabel = 'READY';
    character.container.position.copy(player.pos);
    character.container.rotation.y = player.yaw;
    character.playClip('Combat_Idle', { fade: 0, forceRestart: true });
  }

  function setPlayerPose(x, z, yaw) {
    if (typeof x === 'number') player.pos.x = x;
    if (typeof z === 'number') player.pos.z = z;
    if (typeof yaw === 'number') player.yaw = yaw;
    character.container.position.copy(player.pos);
    character.container.rotation.y = player.yaw;
  }

  return {
    player,
    setMoveKey,
    setMoveAnalog,
    clearMoveKeys,
    requestPunch,
    triggerDash,
    triggerHop,
    onPlayerDamaged,
    update,
    resetPlayer,
    setPlayerPose,
    getDashCooldownRatio: () => THREE.MathUtils.clamp(player.dashCooldown / DASH_COOLDOWN_SEC, 0, 1),
    getComboState: () => ({
      activeStep: activeMove ? activeMove.step : 0,
      lastStep: lastComboStep,
      comboCount,
      comboStreakDamage,
      comboTimerRatio: comboStreakTimer / COMBO_STREAK_DURATION,
      moveLabel: lastMoveLabel,
    }),
  };
}
