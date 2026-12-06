// POSSESSION // Goth Robot Girl 3D Combat Game — Main Entry Point
// Single-pass Forward WebGL tuned for Intel Iris Xe, 3P/1P/Face camera toggle,
// Breathing pitch-black possession screen overlay, 4-hit boxing combo, procedural Web Audio SFX,
// and deterministic QA hook (window.__GAME_DEBUG__).

import { createPossessionOverlay } from './possessionOverlay.js';
import { createSoundEngine } from './audio.js';
import { createCombatArena } from './arena.js';
import { createVfxManager } from './vfx.js';
import { createEnemyManager } from './enemies.js';
import { createCharacterController } from './character.js';
import { createCameraController } from './camera.js';
import { createCombatController } from './combat.js';

const THREE = window.THREE;

// ---------------------------------------------------------------------------
// DOM References
// ---------------------------------------------------------------------------
const gameCanvas = document.getElementById('game-canvas');
const possessionCanvas = document.getElementById('possession-canvas');
const worldOverlay = document.getElementById('world-overlay');
const crosshairEl = document.getElementById('crosshair');
const btnPossession = document.getElementById('btn-possession');
const possessionLabel = document.getElementById('possession-label');
const btnCamera = document.getElementById('btn-camera');
const cameraLabel = document.getElementById('camera-label');
const playerHpFill = document.getElementById('player-hp-fill');
const playerHpText = document.getElementById('player-hp-text');
const koCountEl = document.getElementById('ko-count');
const comboBoxEl = document.getElementById('combo-box');
const comboCountEl = document.getElementById('combo-count');
const comboMoveEl = document.getElementById('combo-move');
const comboDmgEl = document.getElementById('combo-dmg');
const comboTimerFill = document.getElementById('combo-timer-fill');
const toastBanner = document.getElementById('toast-banner');
const lockHint = document.getElementById('lock-hint');
const loadingBadge = document.getElementById('loading-badge');
const loadingText = document.getElementById('loading-text');
const muteLabel = document.getElementById('mute-label');
const controlBar = document.getElementById('hud-controls');

// ---------------------------------------------------------------------------
// Renderer & Scene (Tuned for crisp 60fps on Intel Iris Xe)
// ---------------------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({
  canvas: gameCanvas,
  antialias: true,
  alpha: false,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: false,
});
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.shadowMap.enabled = false;
renderer.setClearColor(0x0b0918, 1);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x161126, 0.022);

const camera = new THREE.PerspectiveCamera(
  52,
  window.innerWidth / Math.max(1, window.innerHeight),
  0.08,
  90
);

// ---------------------------------------------------------------------------
// Instantiate Subsystems
// ---------------------------------------------------------------------------
const sound = createSoundEngine();
const overlay = createPossessionOverlay(possessionCanvas);
const arena = createCombatArena();
scene.add(arena.group);

const vfx = createVfxManager(scene, worldOverlay);
const character = createCharacterController();
scene.add(character.container);

let cameraCtrl = null;
function applyCameraModeUI(mode) {
  const is1P = mode === '1p';
  const isFace = mode === 'face';

  character.setFirstPersonMode(is1P);
  btnCamera.classList.toggle('is-1p', is1P);
  btnCamera.classList.toggle('is-face', isFace);
  cameraLabel.textContent = is1P ? '1P VIEW' : isFace ? 'FACE INSPECT' : '3P ACTION';

  crosshairEl.classList.remove('mode-1p', 'mode-3p', 'mode-face');
  crosshairEl.classList.add(`mode-${mode}`);

  const camPill = controlBar.querySelector('[data-action="camera"]');
  if (camPill) camPill.classList.toggle('active', is1P);
  const facePill = controlBar.querySelector('[data-action="face"]');
  if (facePill) facePill.classList.toggle('active', isFace);
}

cameraCtrl = createCameraController(camera, gameCanvas, applyCameraModeUI);

let combat = null;
const enemies = createEnemyManager(scene, arena, vfx, sound, (dmg, knockDir) => {
  if (combat) combat.onPlayerDamaged(dmg, knockDir);
});

let toastTimer = 0;
let comboPopTimer = 0;
let crosshairPopTimer = 0;
const capturedErrors = [];

window.addEventListener('error', (e) => {
  capturedErrors.push(e.message || String(e));
});
window.addEventListener('unhandledrejection', (e) => {
  capturedErrors.push(String(e.reason || e));
});

function showToast(msg, duration = 1.6) {
  toastBanner.textContent = msg;
  toastBanner.classList.add('visible');
  toastTimer = duration;
}

function flashControlPill(action) {
  const btn = controlBar.querySelector(`[data-action="${action}"]`);
  if (!btn) return;
  btn.classList.add('flash');
  setTimeout(() => btn.classList.remove('flash'), 140);
}

combat = createCombatController({
  character,
  arena,
  enemies,
  cameraCtrl,
  overlay,
  vfx,
  sound,
  onHudEvent(kind, data) {
    if (kind === 'hit') {
      comboPopTimer = 0.18;
      crosshairPopTimer = 0.14;
      comboBoxEl.classList.add('pop');
      crosshairEl.classList.add('hit-pop');
      if (data.ko) {
        showToast(`MECH DESTROYED // TOTAL K.O. ${String(data.totalKOs).padStart(2, '0')}`, 1.5);
      }
    }
  },
});

// ---------------------------------------------------------------------------
// Possession & Camera State Sync
// ---------------------------------------------------------------------------
function setPossessed(enabled, immediate = false) {
  const on = !!enabled;
  overlay.setPossessed(on, immediate);
  character.setPossessed(on);
  document.body.classList.toggle('is-possessed', on);

  btnPossession.classList.toggle('possessed', on);
  btnPossession.classList.toggle('normal', !on);
  possessionLabel.textContent = on ? 'POSSESSED // CONTROLLED' : 'NORMAL // FREE';

  const pill = controlBar.querySelector('[data-action="possess"]');
  if (pill) pill.classList.toggle('active', on);
}

function setCameraMode(mode, snap = false) {
  return cameraCtrl.setMode(mode, { snap });
}

// Start Possessed ON by default in 3P combat view!
setPossessed(true, true);
setCameraMode('3p', true);

// ---------------------------------------------------------------------------
// Load Combat GLB Character
// ---------------------------------------------------------------------------
let glbLoadInfo = null;
character.load('assets/goth_robot_girl_combat.glb').then((res) => {
  if (res.ok) {
    glbLoadInfo = res.info;
    loadingBadge.classList.add('hidden');
  } else {
    // Graceful Phase 1 fallback (placeholder fighter remains playable while GLB is built)
    loadingText.textContent = 'COMBAT RIG READY (PROXY)';
    setTimeout(() => loadingBadge.classList.add('hidden'), 900);
  }
});

// ---------------------------------------------------------------------------
// Resize Handling
// ---------------------------------------------------------------------------
let viewW = window.innerWidth;
let viewH = window.innerHeight;

function onResize() {
  viewW = Math.max(1, window.innerWidth);
  viewH = Math.max(1, window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, viewW >= 1800 ? 1.0 : 1.25);
  renderer.setPixelRatio(dpr);
  renderer.setSize(viewW, viewH, false);
  camera.aspect = viewW / viewH;
  camera.updateProjectionMatrix();
  overlay.resize(viewW, viewH);
}

window.addEventListener('resize', onResize);
onResize();

// ---------------------------------------------------------------------------
// Input Handling (Keyboard + Mouse + Clickable HUD Pills)
// ---------------------------------------------------------------------------
window.addEventListener('keydown', (e) => {
  if (e.repeat && ['KeyV', 'KeyE', 'KeyC', 'KeyR', 'KeyM', 'Space', 'ShiftLeft', 'ShiftRight'].includes(e.code)) {
    return;
  }
  sound.unlock();
  cameraCtrl.markInteracted();

  switch (e.code) {
    case 'KeyW':
    case 'ArrowUp':
      combat.setMoveKey('w', true);
      break;
    case 'KeyS':
    case 'ArrowDown':
      combat.setMoveKey('s', true);
      break;
    case 'KeyA':
    case 'ArrowLeft':
      combat.setMoveKey('a', true);
      break;
    case 'KeyD':
    case 'ArrowRight':
      combat.setMoveKey('d', true);
      break;
    case 'KeyJ':
    case 'KeyK':
      combat.requestPunch();
      flashControlPill('punch');
      break;
    case 'KeyV': {
      const m = cameraCtrl.toggle1P3P();
      applyCameraModeUI(m);
      showToast(m === '1p' ? 'FIRST-PERSON VIEW [1P]' : 'THIRD-PERSON ACTION [3P]', 1.1);
      flashControlPill('camera');
      break;
    }
    case 'KeyE': {
      const next = !overlay.isPossessed();
      setPossessed(next, false);
      sound.playPossessToggle(next);
      showToast(next ? 'POSSESSION ACTIVE // CONTROLLED' : 'POSSESSION RELEASED // NORMAL EYES', 1.3);
      flashControlPill('possess');
      break;
    }
    case 'KeyC': {
      const m = cameraCtrl.toggleFaceInspect();
      applyCameraModeUI(m);
      showToast(m === 'face' ? 'FACE INSPECT — PRESS E TO COMPARE EYES' : 'COMBAT CAMERA RESTORED', 1.3);
      flashControlPill('face');
      break;
    }
    case 'ShiftLeft':
    case 'ShiftRight':
      combat.triggerDash();
      flashControlPill('dash');
      break;
    case 'Space':
      e.preventDefault();
      combat.triggerHop();
      break;
    case 'KeyR':
      enemies.respawnAll();
      showToast(`WAVE ${enemies.getWaveNumber()} DEPLOYED`, 1.2);
      flashControlPill('respawn');
      break;
    case 'KeyM': {
      const nextMuted = !sound.isMuted();
      sound.setMuted(nextMuted);
      muteLabel.textContent = nextMuted ? 'Muted' : 'Audio';
      showToast(nextMuted ? 'AUDIO MUTED' : 'AUDIO ENABLED', 1.0);
      flashControlPill('mute');
      break;
    }
  }
});

window.addEventListener('keyup', (e) => {
  switch (e.code) {
    case 'KeyW':
    case 'ArrowUp':
      combat.setMoveKey('w', false);
      break;
    case 'KeyS':
    case 'ArrowDown':
      combat.setMoveKey('s', false);
      break;
    case 'KeyA':
    case 'ArrowLeft':
      combat.setMoveKey('a', false);
      break;
    case 'KeyD':
    case 'ArrowRight':
      combat.setMoveKey('d', false);
      break;
  }
});

window.addEventListener('blur', () => {
  combat.clearMoveKeys();
});

gameCanvas.addEventListener('mousedown', (e) => {
  sound.unlock();
  cameraCtrl.markInteracted();
  if (e.button === 0) {
    // Left click punches immediately AND optionally locks pointer for smooth FPS/3P mouse look
    combat.requestPunch();
    flashControlPill('punch');
    if (!cameraCtrl.isPointerLocked() && gameCanvas.requestPointerLock && cameraCtrl.getMode() !== 'face') {
      try {
        const res = gameCanvas.requestPointerLock();
        if (res && typeof res.catch === 'function') res.catch(() => {});
      } catch {
        // Ignore in headless/sandbox environments
      }
    }
  }
});

btnPossession.addEventListener('click', () => {
  sound.unlock();
  const next = !overlay.isPossessed();
  setPossessed(next, false);
  sound.playPossessToggle(next);
  showToast(next ? 'POSSESSION ACTIVE // CONTROLLED' : 'POSSESSION RELEASED // NORMAL EYES', 1.3);
});

btnCamera.addEventListener('click', () => {
  sound.unlock();
  const m = cameraCtrl.toggle1P3P();
  applyCameraModeUI(m);
  showToast(m === '1p' ? 'FIRST-PERSON VIEW [1P]' : 'THIRD-PERSON ACTION [3P]', 1.1);
});

controlBar.addEventListener('click', (e) => {
  const btn = e.target.closest('.ctrl-pill');
  if (!btn) return;
  sound.unlock();
  cameraCtrl.markInteracted();
  const act = btn.dataset.action;
  if (act === 'punch') {
    combat.requestPunch();
  } else if (act === 'camera') {
    const m = cameraCtrl.toggle1P3P();
    applyCameraModeUI(m);
  } else if (act === 'possess') {
    const next = !overlay.isPossessed();
    setPossessed(next, false);
    sound.playPossessToggle(next);
  } else if (act === 'face') {
    const m = cameraCtrl.toggleFaceInspect();
    applyCameraModeUI(m);
  } else if (act === 'dash') {
    combat.triggerDash();
  } else if (act === 'respawn') {
    enemies.respawnAll();
    showToast(`WAVE ${enemies.getWaveNumber()} DEPLOYED`, 1.2);
  } else if (act === 'mute') {
    const nextMuted = !sound.isMuted();
    sound.setMuted(nextMuted);
    muteLabel.textContent = nextMuted ? 'Muted' : 'Audio';
  }
  flashControlPill(act);
});

// ---------------------------------------------------------------------------
// Simulation Tick & HUD Refresh
// ---------------------------------------------------------------------------
let simTime = 0;
let loopPaused = false;
let lastRafTs = performance.now();
let smoothFrameMs = 16.67;
let rafWarmupFrames = 0;
let lastRenderMs = 0;
let lastDrawCalls = 0;
let lastTriangles = 0;

function updateHud(dt) {
  if (toastTimer > 0) {
    toastTimer = Math.max(0, toastTimer - dt);
    if (toastTimer <= 0) toastBanner.classList.remove('visible');
  }
  if (comboPopTimer > 0) {
    comboPopTimer = Math.max(0, comboPopTimer - dt);
    if (comboPopTimer <= 0) comboBoxEl.classList.remove('pop');
  }
  if (crosshairPopTimer > 0) {
    crosshairPopTimer = Math.max(0, crosshairPopTimer - dt);
    if (crosshairPopTimer <= 0) crosshairEl.classList.remove('hit-pop');
  }

  // Dim lock hint cleanly once user interacts or enters face mode
  lockHint.classList.toggle('dimmed', cameraCtrl.hasInteracted() || cameraCtrl.getMode() === 'face');

  const hpPct = Math.round((combat.player.hp / combat.player.maxHp) * 100);
  playerHpFill.style.width = `${hpPct}%`;
  playerHpText.textContent = `${hpPct}%`;

  koCountEl.textContent = String(enemies.getTotalKOs()).padStart(2, '0');

  const cState = combat.getComboState();
  comboBoxEl.classList.toggle('idle', cState.comboCount === 0);
  comboCountEl.textContent = String(cState.comboCount);
  comboMoveEl.textContent = cState.moveLabel;
  comboDmgEl.textContent = `${cState.comboStreakDamage} DMG`;
  comboTimerFill.style.width = `${Math.max(0, Math.min(100, cState.comboTimerRatio * 100)).toFixed(1)}%`;
}

function stepSingle(dt) {
  simTime += dt;
  const possessed = overlay.isPossessed();
  const is1P = cameraCtrl.getMode() === '1p';
  const isFace = cameraCtrl.getMode() === 'face';

  const combatRes = combat.update(dt, simTime);
  if (!combatRes.hitStopped) {
    character.update(dt, simTime, { fpPitch: is1P ? cameraCtrl.getPitch() : 0 });
    enemies.update(dt, simTime, combat.player.pos, combat.player.invulnTimer > 0);
  }
  arena.update(dt, simTime, possessed);
  cameraCtrl.update(dt, combat.player, character);
  vfx.update(dt, camera, viewW, viewH, enemies.enemies, isFace);
  overlay.update(dt, is1P);
  sound.updateAmbient(possessed, overlay.getState().breathFactor);
  updateHud(dt);
}

function renderFrame() {
  const t0 = performance.now();
  renderer.render(scene, camera);
  let calls = renderer.info.render.calls;
  let tris = renderer.info.render.triangles;
  if (overlay.render(renderer)) {
    calls += renderer.info.render.calls;
    tris += renderer.info.render.triangles;
  }
  lastDrawCalls = calls;
  lastTriangles = tris;
  lastRenderMs = performance.now() - t0;
}

function stepSim(totalDt) {
  const dt = Math.max(0, Number(totalDt) || 0);
  if (dt === 0) {
    cameraCtrl.update(0.0001, combat.player, character);
    vfx.update(0, camera, viewW, viewH, enemies.enemies, cameraCtrl.getMode() === 'face');
    overlay.update(0, cameraCtrl.getMode() === '1p');
    updateHud(0);
    renderFrame();
    return;
  }
  const maxStep = 1 / 60;
  let remaining = dt;
  while (remaining > 1e-6) {
    const s = Math.min(maxStep, remaining);
    stepSingle(s);
    remaining -= s;
  }
  renderFrame();
}

function rafLoop(ts) {
  requestAnimationFrame(rafLoop);
  const rawDt = Math.max(0.001, (ts - lastRafTs) / 1000);
  lastRafTs = ts;

  if (loopPaused) return;
  rafWarmupFrames += 1;
  // Skip first few shader-compile/GLB-upload frames so steady-state FPS telemetry is accurate
  if (rafWarmupFrames > 8) {
    const sampleMs = Math.min(rawDt * 1000, 100);
    smoothFrameMs = smoothFrameMs * 0.88 + sampleMs * 0.12;
  }
  const clampedDt = Math.min(rawDt, 0.05);
  stepSingle(clampedDt);
  renderFrame();
}

// Initial render frame
stepSim(0);
requestAnimationFrame(rafLoop);

// ---------------------------------------------------------------------------
// Deterministic QA Hook (window.__GAME_DEBUG__)
// ---------------------------------------------------------------------------
window.__GAME_DEBUG__ = {
  setCameraMode(mode) {
    cameraCtrl.markInteracted();
    const m = setCameraMode(mode, true);
    stepSim(0);
    return m;
  },
  setPossessed(enabled) {
    cameraCtrl.markInteracted();
    setPossessed(!!enabled, true);
    stepSim(0);
    return overlay.isPossessed();
  },
  triggerPunch(step) {
    cameraCtrl.markInteracted();
    const s = combat.requestPunch(step, { fromDebug: true });
    stepSim(0);
    return s;
  },
  stepSim(dt) {
    stepSim(dt);
    return this.getState();
  },
  pauseLoop(flag) {
    loopPaused = !!flag;
    return loopPaused;
  },
  respawnEnemies(resetPlayer = false) {
    enemies.respawnAll();
    if (resetPlayer) combat.resetPlayer();
    stepSim(0);
    return enemies.getEnemySummary();
  },
  setPlayerPose(x, z, yaw) {
    combat.setPlayerPose(x, z, yaw);
    if (typeof yaw === 'number') cameraCtrl.setYawPitch(yaw, cameraCtrl.getPitch());
    stepSim(0);
  },
  setCameraAngles(yaw, pitch) {
    cameraCtrl.setYawPitch(yaw, pitch);
    stepSim(0);
  },
  getState() {
    const cState = combat.getComboState();
    const clipInfo = character.getActiveClipInfo();
    const info = renderer.info;
    return {
      cameraMode: cameraCtrl.getMode(),
      possessed: overlay.isPossessed(),
      comboStep: cState.activeStep || cState.lastStep,
      comboCount: cState.comboCount,
      comboStreakDamage: cState.comboStreakDamage,
      totalKOs: enemies.getTotalKOs(),
      playerPos: [
        Number(combat.player.pos.x.toFixed(3)),
        Number(combat.player.pos.y.toFixed(3)),
        Number(combat.player.pos.z.toFixed(3)),
      ],
      playerYaw: Number(combat.player.yaw.toFixed(3)),
      playerHp: Math.round(combat.player.hp),
      enemyHPs: enemies.enemies.map((e) => Math.ceil(e.hp)),
      enemies: enemies.getEnemySummary(),
      aura: overlay.getState(),
      fps: Number((1000 / Math.max(1, smoothFrameMs)).toFixed(1)),
      frameTimeMs: Number(smoothFrameMs.toFixed(2)),
      cpuRenderMs: Number(lastRenderMs.toFixed(2)),
      drawCalls: lastDrawCalls,
      triangles: lastTriangles,
      characterLoaded: character.isLoaded(),
      characterClips: character.getClipNames(),
      activeClip: clipInfo.clip,
      activeClipTime: clipInfo.time,
      headHiddenIn1P: character.isFirstPersonHidden(),
      glbInfo: glbLoadInfo,
      errors: capturedErrors.slice(),
    };
  },
};
