// POSSESSION // Goth Robot Girl 3D Combat Game — Main Entry Point
// Mobile + Desktop adaptive Forward WebGL, 3P/1P/Face camera toggle,
// Cinematic Multi-Stage 3D Possession & Release Process Animation,
// Breathing pitch-black possession screen overlay, 4-hit boxing combo,
// Multi-touch virtual joystick & action pad, procedural Web Audio SFX,
// and deterministic QA hook (window.__GAME_DEBUG__).

import { createPossessionOverlay } from './possessionOverlay.js';
import { createSoundEngine } from './audio.js';
import { createCombatArena } from './arena.js';
import { createVfxManager } from './vfx.js';
import { createEnemyManager } from './enemies.js';
import { createCharacterController } from './character.js';
import { createCameraController } from './camera.js';
import { createCombatController } from './combat.js';
import { createPossessionAnimDirector } from './possessionAnim.js';
import { createMobileControls } from './mobileControls.js';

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
const touchHint = document.getElementById('touch-hint');
const loadingBadge = document.getElementById('loading-badge');
const loadingText = document.getElementById('loading-text');
const muteLabel = document.getElementById('mute-label');
const controlBar = document.getElementById('hud-controls');

// Intro prompt & Cinematic letterbox HUD
const introPromptEl = document.getElementById('possess-intro-prompt');
const btnStartPossess = document.getElementById('btn-start-possess');
const btnDismissIntro = document.getElementById('btn-dismiss-intro');
const cinematicOverlayEl = document.getElementById('cinematic-overlay');
const cinemaTopTagEl = document.getElementById('cinema-top-tag');
const cinemaLabelCnEl = document.getElementById('cinema-label-cn');
const cinemaLabelEnEl = document.getElementById('cinema-label-en');
const cinemaSyncPctEl = document.getElementById('cinema-sync-pct');
const cinemaProgressFillEl = document.getElementById('cinema-progress-fill');
const btnSkipCinematic = document.getElementById('btn-skip-cinematic');

// ---------------------------------------------------------------------------
// Renderer & Scene (Tuned for smooth 60fps on Mobile GPUs & Intel Iris Xe)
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

const possessionAnim = createPossessionAnimDirector(scene);

let cameraCtrl = null;
function applyCameraModeUI(mode) {
  const is1P = mode === '1p';
  const isFace = mode === 'face';

  if (!possessionAnim.isActive()) {
    character.setFirstPersonMode(is1P);
  }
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
  if (combat && !possessionAnim.isActive()) combat.onPlayerDamaged(dmg, knockDir);
});

let toastTimer = 0;
let comboPopTimer = 0;
let crosshairPopTimer = 0;
let introDismissed = false;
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

function dismissIntroPrompt() {
  introDismissed = true;
  if (introPromptEl) introPromptEl.classList.add('hidden');
}

function showIntroPromptIfReady() {
  if (introDismissed || overlay.isPossessed() || possessionAnim.isActive()) return;
  if (introPromptEl) introPromptEl.classList.remove('hidden');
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
// Possession State & Cinematic Process Transition Orchestration
// ---------------------------------------------------------------------------
function setPossessed(enabled, immediate = false) {
  const on = !!enabled;
  overlay.setPossessed(on, immediate);
  character.setPossessed(on);
  document.body.classList.toggle('is-possessed', on);

  btnPossession.classList.toggle('possessed', on);
  btnPossession.classList.toggle('normal', !on);
  possessionLabel.textContent = on ? 'POSSESSED // 附身中' : 'NORMAL // 未附身';

  const pill = controlBar.querySelector('[data-action="possess"]');
  if (pill) pill.classList.toggle('active', on);
}

function setCutsceneChrome(active, isReleasing = false) {
  document.body.classList.toggle('is-cutscene', active);
  if (cinematicOverlayEl) {
    cinematicOverlayEl.classList.toggle('hidden', !active);
    cinematicOverlayEl.classList.toggle('is-releasing', !!isReleasing);
  }
  if (cinemaTopTagEl) {
    cinemaTopTagEl.textContent = isReleasing
      ? 'NEURAL RELEASE // DETACHING SPIRIT'
      : 'NEURAL LINK // POSSESSION OVERRIDE';
  }
}

function triggerPossessionTransition(enablePossess, opts = {}) {
  const target = !!enablePossess;
  dismissIntroPrompt();
  sound.unlock();
  cameraCtrl.markInteracted();

  if (opts.immediate) {
    possessionAnim.skip();
    character.setPossessionAnimOverride(null);
    overlay.clearTransitionFx();
    setCutsceneChrome(false);
    setPossessed(target, true);
    character.setFirstPersonMode(cameraCtrl.getMode() === '1p');
    return { active: false, possessed: target };
  }

  if (possessionAnim.isActive()) {
    return possessionAnim.getState();
  }

  // Exit pointer lock cleanly during cutscene so skip button works on desktop too
  if (document.pointerLockElement === gameCanvas && document.exitPointerLock) {
    try {
      document.exitPointerLock();
    } catch {
      // Ignore
    }
  }

  combat.clearMoveKeys();
  if (mobileControls) mobileControls.resetJoystick();
  character.playClip('Combat_Idle', { fade: 0.12 });

  const camMode = cameraCtrl.getMode();
  const is1P = camMode === '1p';

  const info = possessionAnim.start(target, {
    cameraMode: camMode,
    cameraPos: cameraCtrl.getCurrentPos(),
    cameraLook: cameraCtrl.getCurrentLook(),
    fov: cameraCtrl.getFov(),
    onComplete(finalState) {
      character.setPossessionAnimOverride(null);
      overlay.clearTransitionFx();
      setCutsceneChrome(false);
      setPossessed(finalState, true);
      character.setFirstPersonMode(cameraCtrl.getMode() === '1p');
      showToast(
        finalState
          ? '附身同步完成 // POSSESSED ACTIVE'
          : '灵体已脱离 // NORMAL MODE',
        1.4
      );
    },
  });

  setCutsceneChrome(true, !target);

  if (!opts.silent) {
    if (target) sound.playPossessionSequence(is1P);
    else sound.playReleaseSequence();
  }

  return info;
}

function togglePossessionAnimated() {
  if (possessionAnim.isActive()) return;
  const next = !overlay.isPossessed();
  triggerPossessionTransition(next);
}

function setCameraMode(mode, snap = false) {
  return cameraCtrl.setMode(mode, { snap });
}

// Start in NORMAL form so the user immediately sees the "开始附身 / INITIATE POSSESSION" prompt
// and experiences the full 3D possession process animation (with unlocked mobile audio)!
setPossessed(false, true);
setCameraMode('3p', true);

// ---------------------------------------------------------------------------
// Dedicated Mobile Multi-Touch Controls
// ---------------------------------------------------------------------------
const mobileControls = createMobileControls({
  onMoveAnalog(x, y) {
    if (possessionAnim.isActive()) return;
    combat.setMoveAnalog(x, y);
  },
  onPunch() {
    if (possessionAnim.isActive()) return;
    dismissIntroPrompt();
    combat.requestPunch();
  },
  onDash() {
    if (possessionAnim.isActive()) return;
    dismissIntroPrompt();
    combat.triggerDash();
  },
  onHop() {
    if (possessionAnim.isActive()) return;
    dismissIntroPrompt();
    combat.triggerHop();
  },
  onTogglePossess() {
    togglePossessionAnimated();
  },
  onToggleCamera() {
    if (possessionAnim.isActive()) return;
    const m = cameraCtrl.toggle1P3P();
    applyCameraModeUI(m);
    showToast(m === '1p' ? '第一人称视角 [1P]' : '第三人称战斗 [3P]', 1.1);
  },
  onToggleFace() {
    if (possessionAnim.isActive()) return;
    dismissIntroPrompt();
    const m = cameraCtrl.toggleFaceInspect();
    applyCameraModeUI(m);
    showToast(m === 'face' ? '面部特写 — 拖动旋转观察双瞳' : '已恢复战斗视角', 1.3);
  },
  onRespawn() {
    if (possessionAnim.isActive()) return;
    enemies.respawnAll();
    showToast(`第 ${enemies.getWaveNumber()} 波敌人部署`, 1.2);
  },
  onToggleMute() {
    const nextMuted = !sound.isMuted();
    sound.setMuted(nextMuted);
    muteLabel.textContent = nextMuted ? 'Muted' : 'Audio';
    showToast(nextMuted ? '已静音 // MUTED' : '音效已开启 // AUDIO ON', 1.0);
  },
  onFirstInteract() {
    sound.unlock();
    cameraCtrl.markInteracted();
  },
});

// ---------------------------------------------------------------------------
// Intro Prompt & Cutscene Skip Button Wiring (Instant Touch + Click!)
// ---------------------------------------------------------------------------
function bindFastTap(el, fn) {
  if (!el) return;
  let lastTouch = 0;
  el.addEventListener(
    'touchstart',
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      lastTouch = performance.now();
      fn();
    },
    { passive: false }
  );
  el.addEventListener('click', (e) => {
    e.stopPropagation();
    if (performance.now() - lastTouch < 450) return;
    fn();
  });
}

bindFastTap(btnStartPossess, () => {
  triggerPossessionTransition(true);
});

bindFastTap(btnDismissIntro, () => {
  sound.unlock();
  cameraCtrl.markInteracted();
  dismissIntroPrompt();
  showToast('自由观察模式 — 随时点击「附身」观看附身动画', 1.8);
});

bindFastTap(btnSkipCinematic, () => {
  possessionAnim.skip();
});

// ---------------------------------------------------------------------------
// Load Combat GLB Character
// ---------------------------------------------------------------------------
let glbLoadInfo = null;
character.load('assets/goth_robot_girl_combat.glb').then((res) => {
  if (res.ok) {
    glbLoadInfo = res.info;
    loadingBadge.classList.add('hidden');
  } else {
    // Graceful fallback while GLB loads
    loadingText.textContent = 'COMBAT RIG READY (PROXY)';
    setTimeout(() => loadingBadge.classList.add('hidden'), 900);
  }
  showIntroPromptIfReady();
});

// ---------------------------------------------------------------------------
// Resize Handling (Smart DPR cap for Mobile GPUs & Desktop Displays)
// ---------------------------------------------------------------------------
let viewW = window.innerWidth;
let viewH = window.innerHeight;

function onResize() {
  viewW = Math.max(1, window.innerWidth);
  viewH = Math.max(1, window.innerHeight);
  const rawDpr = window.devicePixelRatio || 1;
  const maxDpr = mobileControls.isTouchUiEnabled() ? 1.5 : (viewW >= 1800 ? 1.0 : 1.25);
  const dpr = Math.min(rawDpr, maxDpr);
  renderer.setPixelRatio(dpr);
  renderer.setSize(viewW, viewH, false);
  camera.aspect = viewW / viewH;
  camera.updateProjectionMatrix();
  overlay.resize(viewW, viewH);
}

window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', () => setTimeout(onResize, 100));
onResize();

// ---------------------------------------------------------------------------
// Input Handling (Keyboard + Mouse + Clickable HUD Pills)
// ---------------------------------------------------------------------------
window.addEventListener('keydown', (e) => {
  if (e.repeat && ['KeyV', 'KeyE', 'KeyC', 'KeyR', 'KeyM', 'Space', 'ShiftLeft', 'ShiftRight', 'Escape'].includes(e.code)) {
    return;
  }
  sound.unlock();
  cameraCtrl.markInteracted();

  if (e.code === 'Escape' && possessionAnim.isActive()) {
    possessionAnim.skip();
    return;
  }

  if (possessionAnim.isActive()) {
    return;
  }

  switch (e.code) {
    case 'KeyW':
    case 'ArrowUp':
      dismissIntroPrompt();
      combat.setMoveKey('w', true);
      break;
    case 'KeyS':
    case 'ArrowDown':
      dismissIntroPrompt();
      combat.setMoveKey('s', true);
      break;
    case 'KeyA':
    case 'ArrowLeft':
      dismissIntroPrompt();
      combat.setMoveKey('a', true);
      break;
    case 'KeyD':
    case 'ArrowRight':
      dismissIntroPrompt();
      combat.setMoveKey('d', true);
      break;
    case 'KeyJ':
    case 'KeyK':
      dismissIntroPrompt();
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
      togglePossessionAnimated();
      flashControlPill('possess');
      break;
    }
    case 'KeyC': {
      dismissIntroPrompt();
      const m = cameraCtrl.toggleFaceInspect();
      applyCameraModeUI(m);
      showToast(m === 'face' ? 'FACE INSPECT — PRESS E FOR POSSESSION ANIM' : 'COMBAT CAMERA RESTORED', 1.3);
      flashControlPill('face');
      break;
    }
    case 'ShiftLeft':
    case 'ShiftRight':
      dismissIntroPrompt();
      combat.triggerDash();
      flashControlPill('dash');
      break;
    case 'Space':
      e.preventDefault();
      dismissIntroPrompt();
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
  if (mobileControls.isTouchUiEnabled()) return;
  if (possessionAnim.isActive()) return;
  sound.unlock();
  cameraCtrl.markInteracted();
  if (e.button === 0) {
    dismissIntroPrompt();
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

bindFastTap(btnPossession, () => {
  togglePossessionAnimated();
});

bindFastTap(btnCamera, () => {
  if (possessionAnim.isActive()) return;
  sound.unlock();
  const m = cameraCtrl.toggle1P3P();
  applyCameraModeUI(m);
  showToast(m === '1p' ? '第一人称视角 [1P]' : '第三人称战斗 [3P]', 1.1);
});

controlBar.addEventListener('click', (e) => {
  const btn = e.target.closest('.ctrl-pill');
  if (!btn) return;
  if (possessionAnim.isActive()) return;
  sound.unlock();
  cameraCtrl.markInteracted();
  const act = btn.dataset.action;
  if (act === 'punch') {
    dismissIntroPrompt();
    combat.requestPunch();
  } else if (act === 'camera') {
    const m = cameraCtrl.toggle1P3P();
    applyCameraModeUI(m);
  } else if (act === 'possess') {
    togglePossessionAnimated();
  } else if (act === 'face') {
    dismissIntroPrompt();
    const m = cameraCtrl.toggleFaceInspect();
    applyCameraModeUI(m);
  } else if (act === 'dash') {
    dismissIntroPrompt();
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

function updateHud(dt, animState) {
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

  // Update cinematic letterbox caption & neural sync bar while animation runs
  if (animState && animState.active) {
    if (cinemaLabelCnEl) cinemaLabelCnEl.textContent = animState.phaseLabelCn || '';
    if (cinemaLabelEnEl) cinemaLabelEnEl.textContent = animState.phaseLabelEn || '';
    const pct = Math.max(0, Math.min(100, animState.syncPercent || 0));
    if (cinemaSyncPctEl) cinemaSyncPctEl.textContent = `${String(pct).padStart(2, '0')}%`;
    if (cinemaProgressFillEl) cinemaProgressFillEl.style.width = `${pct}%`;
  }

  // Dim lock/touch hints cleanly once user interacts, enters face mode, or while intro CTA is shown
  const introVisible = introPromptEl && !introPromptEl.classList.contains('hidden');
  const hideHint = cameraCtrl.hasInteracted() || cameraCtrl.getMode() === 'face' || (animState && animState.active) || introVisible;
  lockHint.classList.toggle('dimmed', hideHint);
  if (touchHint) touchHint.classList.toggle('dimmed', hideHint);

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

  mobileControls.syncState({
    possessed: overlay.isPossessed(),
    cameraMode: cameraCtrl.getMode(),
    muted: sound.isMuted(),
    comboStep: cState.activeStep || cState.lastStep,
    dashCdRatio: combat.getDashCooldownRatio(),
    animActive: !!(animState && animState.active),
  });
}

function stepSingle(dt) {
  simTime += dt;
  const aspect = viewW / Math.max(1, viewH);
  const wasAnimActive = possessionAnim.isActive();

  const combatRes = combat.update(dt, simTime, { cutsceneLocked: wasAnimActive });

  // Advance possession/release process animation
  const animState = possessionAnim.update(dt, {
    player: combat.player,
    character,
    cameraCtrl,
    camera,
    aspect,
  });

  const isAnimActive = !!animState.active;
  const is1P = isAnimActive ? !!animState.hideHead : cameraCtrl.getMode() === '1p';
  const isFace = cameraCtrl.getMode() === 'face';

  if (isAnimActive) {
    character.setFirstPersonMode(animState.hideHead);
    character.setPossessionAnimOverride(animState.characterOverride);
    overlay.setTransitionFx(animState.overlayFx);
  } else if (wasAnimActive) {
    character.setPossessionAnimOverride(null);
    overlay.clearTransitionFx();
    character.setFirstPersonMode(cameraCtrl.getMode() === '1p');
  }

  if (!combatRes.hitStopped) {
    character.update(dt, simTime, {
      fpPitch: !isAnimActive && is1P ? cameraCtrl.getPitch() : 0,
    });
    // Slow-mo enemies peacefully in the background during possession cutscene!
    const enemyDt = isAnimActive ? dt * 0.14 : dt;
    enemies.update(
      enemyDt,
      simTime,
      combat.player.pos,
      isAnimActive || combat.player.invulnTimer > 0
    );
  }

  // During front-reveal possession cutscene, clear enemies near camera sightline so her face is 100% unobstructed!
  const clearFrontEnemies = isAnimActive && animState.state === 'possessing' && !animState.hideHead;
  for (let i = 0; i < enemies.enemies.length; i++) {
    const e = enemies.enemies[i];
    if (!e.alive) continue;
    if (clearFrontEnemies) {
      const d = Math.hypot(e.pos.x - combat.player.pos.x, e.pos.z - combat.player.pos.z);
      e.root.visible = d > 3.6;
    } else {
      e.root.visible = true;
    }
  }

  const arenaPossessSignal = isAnimActive ? animState.arenaPossessBlend : overlay.isPossessed();
  arena.update(dt, simTime, arenaPossessSignal);

  cameraCtrl.update(
    dt,
    combat.player,
    character,
    isAnimActive ? animState.cameraOverride : null
  );

  // Lock twin crimson eye glints & climax ring to post-bone-animated eye coordinates!
  if (isAnimActive) {
    possessionAnim.syncAttachments(character, camera);
  }

  vfx.update(dt, camera, viewW, viewH, enemies.enemies, isFace || isAnimActive);
  overlay.update(dt, is1P);
  sound.updateAmbient(
    isAnimActive ? animState.targetPossessed && animState.progress > 0.45 : overlay.isPossessed(),
    overlay.getState().breathFactor
  );
  updateHud(dt, animState);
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
    cameraCtrl.update(0.0001, combat.player, character, null);
    vfx.update(0, camera, viewW, viewH, enemies.enemies, cameraCtrl.getMode() === 'face' || possessionAnim.isActive());
    overlay.update(0, cameraCtrl.getMode() === '1p');
    updateHud(0, possessionAnim.getState());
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
    dismissIntroPrompt();
    triggerPossessionTransition(!!enabled, { immediate: true, silent: true });
    stepSim(0);
    return overlay.isPossessed();
  },
  playPossessionAnim(enable = true, opts = {}) {
    cameraCtrl.markInteracted();
    dismissIntroPrompt();
    const res = triggerPossessionTransition(!!enable, { silent: !!opts.silent });
    stepSim(0.016);
    return res;
  },
  skipPossessionAnim() {
    const ok = possessionAnim.skip();
    stepSim(0);
    return ok;
  },
  dismissIntro() {
    dismissIntroPrompt();
  },
  setForceTouchMode(flag) {
    const enabled = mobileControls.setForceTouchMode(flag);
    onResize();
    stepSim(0);
    return enabled;
  },
  setMoveAnalog(x, y) {
    combat.setMoveAnalog(x, y);
  },
  triggerPunch(step) {
    cameraCtrl.markInteracted();
    dismissIntroPrompt();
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
    return {
      cameraMode: cameraCtrl.getMode(),
      possessed: overlay.isPossessed(),
      possessionAnim: possessionAnim.getState(),
      touchUi: mobileControls.isTouchUiEnabled(),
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
