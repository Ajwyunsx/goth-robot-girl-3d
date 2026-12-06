// Goth Robot Girl — Blue Sky (青空) Interactive Live 3D Wallpaper
// Entry point, Intel Iris Xe performance tuning, Wallpaper Engine listeners,
// mouse parallax, audio reactivity, and clean deterministic render loop.

import { createBlueSkyBackdrop } from './backdrop.js';
import { CHAR_ANCHOR, getHillHeight, createMeadowScene } from './meadow.js';
import { createSummerParticles } from './particles.js';
import { createCharacterController } from './character.js';

const THREE = window.THREE;

// ---------------------------------------------------------------------------
// Live Runtime State (synced with Wallpaper Engine project.json properties)
// ---------------------------------------------------------------------------
const state = {
  windStrength: 1.0,
  mouseParallax: 0.7,
  headTracking: true,
  audioReactive: true,
  sparkleDensity: 1.0,
  turbineSpeed: 1.0,
  sunbeamIntensity: 1.0,
  characterScale: 1.0,
  qualityPreset: 'balanced', // 'high' | 'balanced' | 'saver'
  showClock: false,

  // Smoothed interactive values
  targetMouseX: 0,
  targetMouseY: 0,
  mouseX: 0,
  mouseY: 0,
  parallaxX: 0,
  parallaxY: 0,
  audioEnergy: 0,
  rawAudioEnergy: 0,
  aspect: window.innerWidth / Math.max(1, window.innerHeight),
  pixelRatio: 1,
};

// ---------------------------------------------------------------------------
// Renderer Setup (Single-pass Forward WebGL, tuned for Intel Iris Xe @ 1440p)
// ---------------------------------------------------------------------------
const canvas = document.getElementById('wallpaper-canvas');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: false,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: false,
});
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.shadowMap.enabled = false;
renderer.setClearColor(0x104fc3, 1);

function computeTargetPixelRatio() {
  const nativeDpr = window.devicePixelRatio || 1;
  const w = window.innerWidth;
  if (state.qualityPreset === 'high') {
    return Math.min(nativeDpr, 1.5);
  }
  if (state.qualityPreset === 'saver') {
    return Math.min(nativeDpr, w >= 2200 ? 0.85 : 1.0);
  }
  // Balanced: crisp native 1.0x at 2560x1440, up to 1.25x on 1080p for Intel Iris Xe efficiency
  return Math.min(nativeDpr, w >= 2200 ? 1.0 : 1.25);
}

function getTargetFps() {
  if (state.qualityPreset === 'saver') return 30;
  return 60;
}

// ---------------------------------------------------------------------------
// Scene & Camera (34 deg Anime Telephoto Framing — zero distortion)
// ---------------------------------------------------------------------------
const scene = new THREE.Scene();

const BASE_CAM_POS = new THREE.Vector3(0.0, 1.12, 4.45);
const BASE_CAM_TARGET = new THREE.Vector3(0.0, 0.86, 0.0);

const camera = new THREE.PerspectiveCamera(
  34,
  window.innerWidth / Math.max(1, window.innerHeight),
  0.1,
  60
);
camera.position.copy(BASE_CAM_POS);
camera.lookAt(BASE_CAM_TARGET);

// ---------------------------------------------------------------------------
// Assemble Layers
// ---------------------------------------------------------------------------
const backdrop = createBlueSkyBackdrop();
scene.add(backdrop.mesh);

const meadow = createMeadowScene();
scene.add(meadow.group);

const particles = createSummerParticles();
scene.add(particles.group);

const character = createCharacterController(CHAR_ANCHOR, getHillHeight);
scene.add(character.container);

let charLoadResult = null;
character.load('assets/goth_robot_girl_seated.glb').then((res) => {
  charLoadResult = res;
  if (res.ok) {
    meadow.setCharacterAnchor(CHAR_ANCHOR.x, CHAR_ANCHOR.z, state.characterScale);
  } else {
    console.info('[Wallpaper] Character GLB not yet present or failed to load:', res.error);
  }
});

// ---------------------------------------------------------------------------
// Resize Handling (Seamless 2560x1440, 1080p, 4K, Ultrawide support)
// ---------------------------------------------------------------------------
function onResize() {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  const dpr = computeTargetPixelRatio();
  state.aspect = w / h;
  state.pixelRatio = dpr;

  camera.aspect = state.aspect;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, false);
}

window.addEventListener('resize', onResize, { passive: true });
onResize();

// ---------------------------------------------------------------------------
// Smooth Mouse Tracking & Parallax
// ---------------------------------------------------------------------------
window.addEventListener(
  'mousemove',
  (e) => {
    const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    const ny = -((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1);
    state.targetMouseX = THREE.MathUtils.clamp(nx, -1, 1);
    state.targetMouseY = THREE.MathUtils.clamp(ny, -1, 1);
  },
  { passive: true }
);

window.addEventListener(
  'mouseleave',
  () => {
    state.targetMouseX = 0;
    state.targetMouseY = 0;
  },
  { passive: true }
);

// ---------------------------------------------------------------------------
// Optional Minimal Clock (OFF by default to stay 100% faithful to Blue Sky)
// ---------------------------------------------------------------------------
const clockOverlay = document.getElementById('clock-overlay');
const clockTimeEl = document.getElementById('clock-time');
const clockDateEl = document.getElementById('clock-date');
let lastClockMinute = -1;

function updateClockDisplay() {
  if (!clockOverlay) return;
  if (!state.showClock) {
    clockOverlay.classList.add('hidden');
    return;
  }
  clockOverlay.classList.remove('hidden');
  const now = new Date();
  if (now.getMinutes() !== lastClockMinute) {
    lastClockMinute = now.getMinutes();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    clockTimeEl.textContent = `${hh}:${mm}`;
    const days = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
    const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    clockDateEl.textContent = `${days[now.getDay()]} · ${months[now.getMonth()]} ${now.getDate()}`;
  }
}

// ---------------------------------------------------------------------------
// Wallpaper Engine Integration (Properties + Audio Listener)
// ---------------------------------------------------------------------------
window.wallpaperPropertyListener = {
  applyUserProperties(props) {
    if (!props) return;
    if (props.wind_strength) state.windStrength = props.wind_strength.value / 100;
    if (props.mouse_parallax) state.mouseParallax = props.mouse_parallax.value / 100;
    if (props.head_tracking) state.headTracking = Boolean(props.head_tracking.value);
    if (props.audio_reactive) state.audioReactive = Boolean(props.audio_reactive.value);
    if (props.sparkle_density) state.sparkleDensity = props.sparkle_density.value / 100;
    if (props.turbine_speed) state.turbineSpeed = props.turbine_speed.value / 100;
    if (props.sunbeam_intensity) state.sunbeamIntensity = props.sunbeam_intensity.value / 100;
    if (props.character_scale) {
      state.characterScale = props.character_scale.value / 100;
      meadow.setCharacterAnchor(CHAR_ANCHOR.x, CHAR_ANCHOR.z, state.characterScale);
    }
    if (props.quality_preset) {
      state.qualityPreset = String(props.quality_preset.value || 'balanced');
      onResize();
    }
    if (props.show_clock) {
      state.showClock = Boolean(props.show_clock.value);
      updateClockDisplay();
    }
  },
  setPaused(isPaused) {
    paused = Boolean(isPaused);
  },
};

if (typeof window.wallpaperRegisterAudioListener === 'function') {
  window.wallpaperRegisterAudioListener((audioArray) => {
    if (!state.audioReactive || !audioArray || audioArray.length === 0) {
      state.rawAudioEnergy = 0;
      return;
    }
    // Gentle low-mid frequency energy average (first 24 bins of L + R 128-bin array)
    let sum = 0;
    const count = Math.min(24, audioArray.length);
    for (let i = 0; i < count; i++) {
      sum += Math.min(1.0, audioArray[i] || 0);
    }
    const rightStart = audioArray.length >= 128 ? 64 : 0;
    if (rightStart > 0) {
      for (let i = 0; i < count; i++) {
        sum += Math.min(1.0, audioArray[rightStart + i] || 0);
      }
      state.rawAudioEnergy = Math.min(1.0, (sum / (count * 2)) * 1.8);
    } else {
      state.rawAudioEnergy = Math.min(1.0, (sum / count) * 1.8);
    }
  });
}

// ---------------------------------------------------------------------------
// Main Render Loop (Smooth FPS Cap + Zero Idle Waste when Hidden/Paused)
// ---------------------------------------------------------------------------
let paused = false;
let simTime = 0;
let lastPerfNow = performance.now();
let lastRenderNow = 0;
let frameCount = 0;
let fpsAccum = 0;
let measuredFps = 60;
const camTargetNow = new THREE.Vector3();

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    lastPerfNow = performance.now();
  }
});

function stepAndRender(dt) {
  simTime += dt;

  // Smooth damped mouse & audio energy
  const mouseDamp = 1.0 - Math.exp(-dt * 4.2);
  state.mouseX += (state.targetMouseX - state.mouseX) * mouseDamp;
  state.mouseY += (state.targetMouseY - state.mouseY) * mouseDamp;

  state.parallaxX = state.mouseX * state.mouseParallax;
  state.parallaxY = state.mouseY * state.mouseParallax;

  const targetAudio = state.audioReactive ? state.rawAudioEnergy : 0;
  const audioDamp = 1.0 - Math.exp(-dt * (targetAudio > state.audioEnergy ? 10.0 : 3.2));
  state.audioEnergy += (targetAudio - state.audioEnergy) * audioDamp;

  // Subtle breathing camera sway + smooth mouse depth parallax
  const breatheX = Math.sin(simTime * 0.35) * 0.018;
  const breatheY = Math.cos(simTime * 0.27) * 0.012;
  camera.position.set(
    BASE_CAM_POS.x + state.parallaxX * 0.14 + breatheX,
    BASE_CAM_POS.y + state.parallaxY * 0.065 + breatheY,
    BASE_CAM_POS.z
  );
  camTargetNow.set(
    BASE_CAM_TARGET.x + state.parallaxX * 0.04,
    BASE_CAM_TARGET.y + state.parallaxY * 0.025,
    BASE_CAM_TARGET.z
  );
  camera.lookAt(camTargetNow);

  backdrop.update(simTime, state);
  meadow.update(simTime, state);
  particles.update(simTime, state);
  character.update(dt, simTime, state);

  if (state.showClock) {
    updateClockDisplay();
  }

  renderer.render(scene, camera);
}

function animate(now) {
  requestAnimationFrame(animate);
  if (paused || document.hidden) {
    lastPerfNow = now;
    return;
  }

  const targetInterval = 1000 / getTargetFps();
  if (now - lastRenderNow < targetInterval - 1.5) {
    return;
  }

  const dt = Math.min(0.05, Math.max(0.001, (now - lastPerfNow) / 1000));
  lastPerfNow = now;
  lastRenderNow = now;

  stepAndRender(dt);

  frameCount++;
  fpsAccum += dt;
  if (fpsAccum >= 1.0) {
    measuredFps = Math.round(frameCount / fpsAccum);
    frameCount = 0;
    fpsAccum = 0;
  }
}

requestAnimationFrame(animate);

// ---------------------------------------------------------------------------
// Clean Diagnostic / Verification Hook (Zero Visible UI)
// ---------------------------------------------------------------------------
window.__WALLPAPER_DEBUG__ = {
  getStats() {
    return {
      simTime,
      measuredFps,
      drawCalls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      resolution: [renderer.domElement.width, renderer.domElement.height],
      pixelRatio: state.pixelRatio,
      characterLoaded: character.isLoaded(),
      characterLoadResult: charLoadResult,
    };
  },
  setTime(seconds) {
    simTime = seconds;
    character.setAnimationTime(seconds);
    stepAndRender(0.001);
  },
  setMouse(nx, ny) {
    state.targetMouseX = nx;
    state.targetMouseY = ny;
    state.mouseX = nx;
    state.mouseY = ny;
    stepAndRender(0.001);
  },
  setPlacement(opts) {
    character.setPlacement(opts);
    meadow.setCharacterAnchor(CHAR_ANCHOR.x, CHAR_ANCHOR.z, state.characterScale);
    stepAndRender(0.001);
  },
  state,
};
