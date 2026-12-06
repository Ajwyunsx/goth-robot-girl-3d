// Seamless Camera Controller:
// - 3P Action Combat (over-shoulder behind Goth Robot Girl + free mouse orbit via PointerLock or Right-Drag)
// - 1P First-Person View (anchored at animated Head eye bone, near=0.025, zero head clipping, fists clearly framed!)
// - Face Inspect View ('C' key — crisp macro portrait framing her possessed stretched-ink eyes & round glasses)

const THREE = window.THREE;

export function createCameraController(camera, canvas, onModeChange = null) {
  let mode = '3p'; // '3p' | '1p' | 'face'
  let prevCombatMode = '3p';

  // Camera orbit angles (yaw=0 looks toward -Z)
  let yaw = 0.0;
  let pitch = 0.14; // slight downward angle in 3P

  // Smooth state
  const currentPos = new THREE.Vector3(0.38, 1.65, 3.35);
  const currentLook = new THREE.Vector3(0, 1.15, -1.0);
  const desiredPos = new THREE.Vector3();
  const desiredLook = new THREE.Vector3();
  const headEyePos = new THREE.Vector3();

  // Dynamic FOV & directional impact shake
  let baseFov = 52;
  let fovKick = 0;
  let shakeMag = 0;
  let shakeTime = 0;
  let punchTilt = 0;

  // Input tracking (PointerLock + Right-drag fallback + Left-drag in face mode)
  let pointerLocked = false;
  let rightDragging = false;
  let lastPointerX = 0;
  let lastPointerY = 0;
  let hasInteracted = false;

  const SENS = 0.0024;
  const DRAG_SENS = 0.0042;

  function clampPitch() {
    if (mode === '1p') {
      pitch = THREE.MathUtils.clamp(pitch, -0.78, 0.72);
    } else {
      pitch = THREE.MathUtils.clamp(pitch, -0.42, 0.88);
    }
  }

  function setMode(nextMode, opts = {}) {
    const m = (nextMode || '3p').toLowerCase();
    if (m !== '3p' && m !== '1p' && m !== 'face') return mode;
    if (mode !== 'face') prevCombatMode = mode;
    mode = m;

    if (mode === '1p') {
      baseFov = 74;
      camera.near = 0.02;
      pitch = THREE.MathUtils.clamp(pitch, -0.45, 0.45);
    } else if (mode === 'face') {
      baseFov = 34;
      camera.near = 0.04;
    } else {
      baseFov = 52;
      camera.near = 0.08;
      pitch = THREE.MathUtils.clamp(pitch, -0.25, 0.65);
    }
    camera.updateProjectionMatrix();

    if (opts.snap) {
      snapNextFrame = true;
    }
    if (typeof onModeChange === 'function') {
      onModeChange(mode);
    }
    return mode;
  }

  let snapNextFrame = true;

  function toggle1P3P() {
    if (mode === 'face') {
      return setMode(prevCombatMode === '1p' ? '1p' : '3p');
    }
    return setMode(mode === '3p' ? '1p' : '3p');
  }

  function toggleFaceInspect() {
    if (mode === 'face') {
      return setMode(prevCombatMode);
    }
    return setMode('face');
  }

  function addShake(amount) {
    shakeMag = Math.min(0.42, Math.max(shakeMag, amount));
  }

  function addFovKick(amount) {
    fovKick = Math.min(10, Math.max(fovKick, amount));
  }

  function addPunchTilt(amount) {
    punchTilt = THREE.MathUtils.clamp(punchTilt + amount, -0.09, 0.09);
  }

  function setYawPitch(newYaw, newPitch) {
    if (typeof newYaw === 'number') yaw = newYaw;
    if (typeof newPitch === 'number') pitch = newPitch;
    clampPitch();
  }

  // Pointer & Orbit listeners
  document.addEventListener('pointerlockchange', () => {
    pointerLocked = document.pointerLockElement === canvas;
    if (pointerLocked) hasInteracted = true;
  });

  window.addEventListener('mousemove', (e) => {
    if (pointerLocked) {
      yaw -= e.movementX * SENS;
      pitch += e.movementY * SENS;
      clampPitch();
      return;
    }
    if (rightDragging) {
      const dx = e.clientX - lastPointerX;
      const dy = e.clientY - lastPointerY;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      yaw -= dx * DRAG_SENS;
      pitch += dy * DRAG_SENS;
      clampPitch();
    }
  });

  canvas.addEventListener('mousedown', (e) => {
    hasInteracted = true;
    if (e.button === 2) {
      rightDragging = true;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
    }
  });

  window.addEventListener('mouseup', (e) => {
    if (e.button === 2) {
      rightDragging = false;
    }
  });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  function update(dt, playerState, character) {
    shakeTime += dt;
    shakeMag = Math.max(0, shakeMag - dt * 1.45);
    fovKick = Math.max(0, fovKick - dt * 26);
    punchTilt += (0 - punchTilt) * Math.min(1, dt * 14);

    // Smooth FOV update
    const targetFov = baseFov + fovKick;
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 14);
      camera.updateProjectionMatrix();
    }

    character.getHeadEyeWorldPos(headEyePos);

    if (mode === '1p') {
      // Anchor cleanly at her Head eye position + subtle forward offset (zero head clipping!)
      const pYaw = playerState.yaw;
      const fwdX = -Math.sin(pYaw);
      const fwdZ = -Math.cos(pYaw);
      const rightX = Math.cos(pYaw);
      const rightZ = -Math.sin(pYaw);

      const extra = character.config.fpExtraOffset;
      desiredPos.set(
        headEyePos.x + rightX * extra.x + fwdX * (-extra.z),
        headEyePos.y + extra.y,
        headEyePos.z + rightZ * extra.x + fwdZ * (-extra.z)
      );

      // Look direction driven directly by yaw & pitch
      const cosP = Math.cos(pitch);
      const lookDirX = -Math.sin(yaw) * cosP;
      const lookDirY = -Math.sin(pitch);
      const lookDirZ = -Math.cos(yaw) * cosP;

      desiredLook.set(
        desiredPos.x + lookDirX * 8.0,
        desiredPos.y + lookDirY * 8.0,
        desiredPos.z + lookDirZ * 8.0
      );

      // Zero lag in 1P so camera never trails behind head during quick dashes/punches!
      currentPos.copy(desiredPos);
      currentLook.copy(desiredLook);
      snapNextFrame = false;
    } else if (mode === 'face') {
      // Crisp close-up macro portrait directly in front of her face!
      // Slight 10-deg cinematic angle so both stretched-ink eyes, red glow, round glasses & bangs shine!
      const pYaw = playerState.yaw;
      const fwdX = -Math.sin(pYaw);
      const fwdZ = -Math.cos(pYaw);
      const rightX = Math.cos(pYaw);
      const rightZ = -Math.sin(pYaw);

      const dist = 0.88;
      desiredPos.set(
        headEyePos.x + fwdX * dist + rightX * 0.09,
        headEyePos.y + 0.04,
        headEyePos.z + fwdZ * dist + rightZ * 0.09
      );
      desiredLook.set(
        headEyePos.x,
        headEyePos.y + 0.02,
        headEyePos.z
      );

      const lerpAlpha = snapNextFrame ? 1.0 : 1.0 - Math.exp(-dt * 11.0);
      currentPos.lerp(desiredPos, lerpAlpha);
      currentLook.lerp(desiredLook, lerpAlpha);
      snapNextFrame = false;
    } else {
      // 3P Over-the-Right-Shoulder Action Combat Camera
      const dist = 3.45;
      const shoulderOffset = 0.56;
      const pivotY = playerState.pos.y + 1.26;

      const cosP = Math.cos(pitch);
      const sinP = Math.sin(pitch);
      const backX = Math.sin(yaw) * cosP;
      const backZ = Math.cos(yaw) * cosP;
      const rightX = Math.cos(yaw);
      const rightZ = -Math.sin(yaw);

      desiredPos.set(
        playerState.pos.x + backX * dist + rightX * shoulderOffset,
        Math.max(0.28, pivotY + sinP * dist + 0.22),
        playerState.pos.z + backZ * dist + rightZ * shoulderOffset
      );

      // Look slightly ahead of character so combat target is beautifully framed
      desiredLook.set(
        playerState.pos.x - Math.sin(yaw) * 1.4 + rightX * 0.16,
        pivotY - sinP * 0.35,
        playerState.pos.z - Math.cos(yaw) * 1.4 + rightZ * 0.16
      );

      const lerpAlpha = snapNextFrame ? 1.0 : 1.0 - Math.exp(-dt * 14.0);
      currentPos.lerp(desiredPos, lerpAlpha);
      currentLook.lerp(desiredLook, lerpAlpha);
      snapNextFrame = false;
    }

    // Apply directional combat impact shake
    camera.position.copy(currentPos);
    if (shakeMag > 0.001 && mode !== 'face') {
      const sx = Math.sin(shakeTime * 72.0) * shakeMag * (mode === '1p' ? 0.16 : 0.42);
      const sy = Math.cos(shakeTime * 89.0) * shakeMag * (mode === '1p' ? 0.16 : 0.36);
      camera.position.x += sx;
      camera.position.y += sy;
    }

    camera.lookAt(currentLook);
    if (mode === '1p' && Math.abs(punchTilt) > 0.0005) {
      camera.rotateZ(punchTilt);
    }
  }

  return {
    update,
    setMode,
    toggle1P3P,
    toggleFaceInspect,
    addShake,
    addFovKick,
    addPunchTilt,
    setYawPitch,
    getMode: () => mode,
    getYaw: () => yaw,
    getPitch: () => pitch,
    isPointerLocked: () => pointerLocked,
    hasInteracted: () => hasInteracted,
    markInteracted: () => {
      hasInteracted = true;
    },
  };
}
