// Ergonomic Multi-Touch Mobile Controls Controller
// - Left-thumb floating virtual analog joystick (independent touch identifier tracking)
// - Right-thumb action arc: Primary 4-Hit Punch Combo, Possess/Release Trigger, Dash (with CD ring), Hop
// - Top quick utility buttons: Face Inspect, Respawn Wave, Audio Mute, Fullscreen
// - Automatic Touch / Mobile layout detection (portrait + landscape responsive)

export function createMobileControls(opts) {
  const {
    onMoveAnalog,
    onPunch,
    onDash,
    onHop,
    onTogglePossess,
    onToggleCamera,
    onToggleFace,
    onRespawn,
    onToggleMute,
    onFirstInteract,
  } = opts;

  const joyZone = document.getElementById('mobile-joystick-zone');
  const joyBase = document.getElementById('joy-base');
  const joyKnob = document.getElementById('joy-knob');

  const btnPunch = document.getElementById('mbtn-punch');
  const btnPunchSub = document.getElementById('mbtn-punch-sub');
  const btnPossess = document.getElementById('mbtn-possess');
  const btnPossessLabel = document.getElementById('mbtn-possess-label');
  const btnDash = document.getElementById('mbtn-dash');
  const dashCdFill = document.getElementById('mbtn-dash-cd');
  const btnHop = document.getElementById('mbtn-hop');

  const btnQFace = document.getElementById('mq-face');
  const btnQRespawn = document.getElementById('mq-respawn');
  const btnQMute = document.getElementById('mq-mute');
  const btnQFull = document.getElementById('mq-fullscreen');

  let touchUiEnabled = false;
  let forceTouchMode = null; // null = auto, true/false = explicit override

  function detectMobileOrTouch() {
    if (forceTouchMode !== null) return forceTouchMode;
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    const hasTouch = 'ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0;
    const narrow = window.innerWidth <= 920 || window.innerHeight <= 520;
    return coarse || (hasTouch && window.innerWidth <= 1180) || narrow;
  }

  function refreshLayoutMode() {
    touchUiEnabled = detectMobileOrTouch();
    const isPortrait = window.innerHeight > window.innerWidth;
    document.body.classList.toggle('is-touch-ui', touchUiEnabled);
    document.body.classList.toggle('is-portrait', isPortrait);
    document.body.classList.toggle('is-landscape-mobile', touchUiEnabled && !isPortrait);
  }

  refreshLayoutMode();
  window.addEventListener('resize', refreshLayoutMode);
  window.addEventListener('orientationchange', () => {
    setTimeout(refreshLayoutMode, 80);
  });

  // -------------------------------------------------------------------------
  // Left-Thumb Floating Virtual Analog Joystick (Multi-Touch Safe!)
  // -------------------------------------------------------------------------
  let joyTouchId = null;
  let joyCenterX = 0;
  let joyCenterY = 0;
  const MAX_RADIUS = 44;

  function findTouch(list, id) {
    for (let i = 0; i < list.length; i++) {
      if (list[i].identifier === id) return list[i];
    }
    return null;
  }

  function resetJoystickVisual() {
    joyTouchId = null;
    if (joyBase) {
      joyBase.classList.remove('active');
      joyBase.style.left = '';
      joyBase.style.top = '';
    }
    if (joyKnob) {
      joyKnob.style.transform = 'translate(-50%, -50%)';
    }
    if (onMoveAnalog) onMoveAnalog(0, 0);
  }

  function updateJoystickFromPoint(clientX, clientY) {
    const dx = clientX - joyCenterX;
    const dy = clientY - joyCenterY;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, MAX_RADIUS);
    const nx = dist > 0.001 ? (dx / dist) * (clamped / MAX_RADIUS) : 0;
    const ny = dist > 0.001 ? (dy / dist) * (clamped / MAX_RADIUS) : 0;

    if (joyKnob) {
      const kx = nx * MAX_RADIUS;
      const ky = ny * MAX_RADIUS;
      joyKnob.style.transform = `translate(calc(-50% + ${kx.toFixed(1)}px), calc(-50% + ${ky.toFixed(1)}px))`;
    }
    // Screen Y down = backward (-y), Screen Y up = forward (+y)
    if (onMoveAnalog) onMoveAnalog(nx, -ny);
  }

  if (joyZone && joyBase) {
    const startJoy = (clientX, clientY, id) => {
      if (onFirstInteract) onFirstInteract();
      joyTouchId = id;

      const rect = joyZone.getBoundingClientRect();
      // Clamp floating joystick center cleanly inside zone padding
      const pad = 56;
      const localX = Math.max(pad, Math.min(rect.width - pad, clientX - rect.left));
      const localY = Math.max(pad, Math.min(rect.height - pad, clientY - rect.top));
      joyCenterX = rect.left + localX;
      joyCenterY = rect.top + localY;

      joyBase.style.left = `${localX.toFixed(1)}px`;
      joyBase.style.top = `${localY.toFixed(1)}px`;
      joyBase.classList.add('active');
      updateJoystickFromPoint(clientX, clientY);
    };

    joyZone.addEventListener(
      'touchstart',
      (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (joyTouchId !== null) return;
        const t = e.changedTouches[0];
        if (!t) return;
        startJoy(t.clientX, t.clientY, t.identifier);
      },
      { passive: false }
    );

    joyZone.addEventListener(
      'touchmove',
      (e) => {
        if (joyTouchId === null) return;
        const t = findTouch(e.touches, joyTouchId);
        if (!t) return;
        e.preventDefault();
        e.stopPropagation();
        updateJoystickFromPoint(t.clientX, t.clientY);
      },
      { passive: false }
    );

    const endJoy = (e) => {
      if (joyTouchId === null) return;
      if (findTouch(e.changedTouches, joyTouchId)) {
        resetJoystickVisual();
      }
    };
    joyZone.addEventListener('touchend', endJoy, { passive: true });
    joyZone.addEventListener('touchcancel', endJoy, { passive: true });

    // Also allow mouse drag on joystick when testing touch UI in desktop browser devtools
    let mouseJoyDown = false;
    joyZone.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      mouseJoyDown = true;
      startJoy(e.clientX, e.clientY, 'mouse');
    });
    window.addEventListener('mousemove', (e) => {
      if (!mouseJoyDown) return;
      updateJoystickFromPoint(e.clientX, e.clientY);
    });
    window.addEventListener('mouseup', () => {
      if (!mouseJoyDown) return;
      mouseJoyDown = false;
      resetJoystickVisual();
    });
  }

  window.addEventListener('blur', resetJoystickVisual);

  // -------------------------------------------------------------------------
  // Instant-Response Action Button Binder (zero 300ms delay, prevents ghost clicks)
  // -------------------------------------------------------------------------
  function bindInstantButton(el, handler) {
    if (!el || !handler) return;
    let lastTouchTs = 0;

    el.addEventListener(
      'touchstart',
      (e) => {
        e.preventDefault();
        e.stopPropagation();
        lastTouchTs = performance.now();
        el.classList.add('pressed');
        if (onFirstInteract) onFirstInteract();
        handler();
      },
      { passive: false }
    );

    const clearPress = () => el.classList.remove('pressed');
    el.addEventListener('touchend', clearPress, { passive: true });
    el.addEventListener('touchcancel', clearPress, { passive: true });

    el.addEventListener('click', (e) => {
      e.stopPropagation();
      // Ignore synthetic click right after touchstart
      if (performance.now() - lastTouchTs < 450) return;
      if (onFirstInteract) onFirstInteract();
      handler();
    });
  }

  bindInstantButton(btnPunch, onPunch);
  bindInstantButton(btnDash, onDash);
  bindInstantButton(btnHop, onHop);
  bindInstantButton(btnPossess, onTogglePossess);

  bindInstantButton(btnQFace, onToggleFace);
  bindInstantButton(btnQRespawn, onRespawn);
  bindInstantButton(btnQMute, onToggleMute);

  if (btnQFull) {
    const canFull = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
    if (!canFull) {
      btnQFull.style.display = 'none';
    } else {
      bindInstantButton(btnQFull, () => {
        const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
        if (!fsEl) {
          const req = document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen;
          if (req) {
            try {
              const p = req.call(document.documentElement);
              if (p && typeof p.catch === 'function') p.catch(() => {});
            } catch {
              // Ignore
            }
          }
        } else {
          const exit = document.exitFullscreen || document.webkitExitFullscreen;
          if (exit) {
            try {
              const p = exit.call(document);
              if (p && typeof p.catch === 'function') p.catch(() => {});
            } catch {
              // Ignore
            }
          }
        }
      });
    }
  }

  // -------------------------------------------------------------------------
  // Live HUD State Sync for Mobile Buttons
  // -------------------------------------------------------------------------
  const STEP_TAGS = ['COMBO', 'JAB 1', 'CROSS 2', 'HOOK 3', 'UPPER 4'];

  function syncState({ possessed, cameraMode, muted, comboStep, dashCdRatio, animActive }) {
    if (btnPossess) {
      btnPossess.classList.toggle('is-possessed', !!possessed);
      btnPossess.classList.toggle('is-normal', !possessed);
      btnPossess.classList.toggle('is-busy', !!animActive);
    }
    if (btnPossessLabel) {
      btnPossessLabel.textContent = possessed ? '脱离' : '附身';
    }
    if (btnPunchSub) {
      const idx = Math.max(0, Math.min(4, comboStep || 0));
      btnPunchSub.textContent = STEP_TAGS[idx];
    }
    if (dashCdFill) {
      const pct = Math.max(0, Math.min(100, (dashCdRatio || 0) * 100));
      dashCdFill.style.height = `${pct.toFixed(1)}%`;
    }
    if (btnDash) {
      btnDash.classList.toggle('on-cd', (dashCdRatio || 0) > 0.02);
    }
    if (btnQFace) {
      btnQFace.classList.toggle('active', cameraMode === 'face');
    }
    if (btnQMute) {
      btnQMute.classList.toggle('muted', !!muted);
      btnQMute.textContent = muted ? '静音' : '音效';
    }
  }

  return {
    syncState,
    refreshLayoutMode,
    resetJoystick: resetJoystickVisual,
    isTouchUiEnabled: () => touchUiEnabled,
    setForceTouchMode(flag) {
      forceTouchMode = flag === null ? null : !!flag;
      refreshLayoutMode();
      return touchUiEnabled;
    },
  };
}
