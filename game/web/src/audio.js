// Procedural Web Audio API SFX & Subtle Possessed Breathing Ambient Hum
// Zero external audio files required; gracefully handles autoplay restrictions.

export function createSoundEngine() {
  let ctx = null;
  let masterGain = null;
  let ambientGain = null;
  let ambientFilter = null;
  let noiseBuffer = null;
  let muted = false;
  let initialized = false;

  function ensureContext() {
    if (initialized) {
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return !!ctx;
    }
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0.0 : 0.72;
      masterGain.connect(ctx.destination);

      // Shared 2-second white noise buffer
      const sampleRate = ctx.sampleRate;
      noiseBuffer = ctx.createBuffer(1, sampleRate * 2, sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      // Subtle eerie possessed breathing drone (filtered low dark breath + sub hum)
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = noiseBuffer;
      noiseSrc.loop = true;

      ambientFilter = ctx.createBiquadFilter();
      ambientFilter.type = 'bandpass';
      ambientFilter.frequency.value = 180;
      ambientFilter.Q.value = 1.6;

      const subOsc = ctx.createOscillator();
      subOsc.type = 'sine';
      subOsc.frequency.value = 46;

      const subGain = ctx.createGain();
      subGain.gain.value = 0.16;

      ambientGain = ctx.createGain();
      ambientGain.gain.value = 0.0;

      noiseSrc.connect(ambientFilter);
      ambientFilter.connect(ambientGain);
      subOsc.connect(subGain);
      subGain.connect(ambientGain);
      ambientGain.connect(masterGain);

      noiseSrc.start();
      subOsc.start();
      initialized = true;
      return true;
    } catch {
      initialized = true;
      ctx = null;
      return false;
    }
  }

  function unlock() {
    ensureContext();
  }

  function setMuted(flag) {
    muted = !!flag;
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(muted ? 0.0 : 0.72, ctx.currentTime, 0.04);
    }
  }

  function updateAmbient(possessed, breathFactor) {
    if (!ctx || !ambientGain || !ambientFilter || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (possessed && !muted) {
      const targetVol = 0.045 + breathFactor * 0.055;
      const targetFreq = 135 + breathFactor * 165;
      ambientGain.gain.setTargetAtTime(targetVol, now, 0.09);
      ambientFilter.frequency.setTargetAtTime(targetFreq, now, 0.09);
    } else {
      ambientGain.gain.setTargetAtTime(0.0, now, 0.12);
    }
  }

  function playWhoosh(step = 1) {
    if (muted || !ensureContext() || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const startFreq = [920, 740, 620, 420][Math.min(3, Math.max(0, step - 1))];
    const endFreq = [320, 240, 190, 1180][Math.min(3, Math.max(0, step - 1))];
    filter.frequency.setValueAtTime(startFreq, now);
    filter.frequency.exponentialRampToValueAtTime(endFreq, now + (step === 4 ? 0.24 : 0.15));
    filter.Q.value = 1.4;

    const gain = ctx.createGain();
    const peak = step === 4 ? 0.34 : 0.22;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (step === 4 ? 0.26 : 0.16));

    src.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);

    src.start(now);
    src.stop(now + 0.3);
  }

  function playImpact(step = 1, isKO = false) {
    if (muted || !ensureContext() || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const heavy = step >= 4 || isKO;

    // 1. Meaty punch body sub-thump
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    const baseHz = [155, 132, 118, 92][Math.min(3, Math.max(0, step - 1))];
    osc.frequency.setValueAtTime(baseHz, now);
    osc.frequency.exponentialRampToValueAtTime(heavy ? 28 : 42, now + (heavy ? 0.28 : 0.13));

    const bodyGain = ctx.createGain();
    bodyGain.gain.setValueAtTime(heavy ? 0.62 : 0.42, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.32 : 0.15));

    osc.connect(bodyGain);
    bodyGain.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.35);

    // 2. Crisp anime punch crack transient
    const crack = ctx.createBufferSource();
    crack.buffer = noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = heavy ? 680 : 1150;

    const crackGain = ctx.createGain();
    crackGain.gain.setValueAtTime(heavy ? 0.44 : 0.28, now);
    crackGain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.14 : 0.075));

    crack.connect(hp);
    hp.connect(crackGain);
    crackGain.connect(masterGain);
    crack.start(now);
    crack.stop(now + 0.18);

    // 3. Uppercut / KO resonant power chime-boom
    if (heavy) {
      const ring = ctx.createOscillator();
      ring.type = 'sawtooth';
      ring.frequency.setValueAtTime(isKO ? 260 : 196, now);
      ring.frequency.exponentialRampToValueAtTime(isKO ? 64 : 52, now + 0.36);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1400, now);
      lp.frequency.exponentialRampToValueAtTime(180, now + 0.36);

      const rGain = ctx.createGain();
      rGain.gain.setValueAtTime(0.24, now);
      rGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

      ring.connect(lp);
      lp.connect(rGain);
      rGain.connect(masterGain);
      ring.start(now);
      ring.stop(now + 0.4);
    }
  }

  function playDash() {
    if (muted || !ensureContext() || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;

    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(1600, now);
    f.frequency.exponentialRampToValueAtTime(220, now + 0.16);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);

    src.connect(f);
    f.connect(g);
    g.connect(masterGain);
    src.start(now);
    src.stop(now + 0.2);
  }

  function playPossessToggle(enabled) {
    if (muted || !ensureContext() || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = enabled ? 'sawtooth' : 'sine';
    osc.frequency.setValueAtTime(enabled ? 78 : 340, now);
    osc.frequency.exponentialRampToValueAtTime(enabled ? 132 : 520, now + 0.28);

    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = enabled ? 420 : 1200;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.2, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

    osc.connect(filt);
    filt.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.34);
  }

  function playEnemyTelegraph() {
    if (muted || !ensureContext() || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(860, now + 0.12);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    osc.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  function playPlayerHit() {
    if (muted || !ensureContext() || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.16);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.26, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  function playPossessionSequence(is1P = false) {
    if (muted || !ensureContext() || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    // 1. Spectral soul-dive wind whoosh (0.0s -> 1.05s)
    const wind = ctx.createBufferSource();
    wind.buffer = noiseBuffer;
    wind.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.Q.value = 3.2;
    windFilter.frequency.setValueAtTime(220, now);
    windFilter.frequency.exponentialRampToValueAtTime(is1P ? 1450 : 980, now + 0.78);
    windFilter.frequency.exponentialRampToValueAtTime(160, now + 1.25);
    const windGain = ctx.createGain();
    windGain.gain.setValueAtTime(0.001, now);
    windGain.gain.linearRampToValueAtTime(0.28, now + 0.45);
    windGain.gain.exponentialRampToValueAtTime(0.001, now + 1.30);
    wind.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(masterGain);
    wind.start(now);
    wind.stop(now + 1.35);

    // 2. Host intrusion impact + electric neural crackle (t = 0.82s)
    const tHit = now + (is1P ? 0.72 : 0.84);
    const subImpact = ctx.createOscillator();
    subImpact.type = 'triangle';
    subImpact.frequency.setValueAtTime(128, tHit);
    subImpact.frequency.exponentialRampToValueAtTime(34, tHit + 0.42);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.001, tHit);
    subGain.gain.linearRampToValueAtTime(0.54, tHit + 0.025);
    subGain.gain.exponentialRampToValueAtTime(0.001, tHit + 0.48);
    subImpact.connect(subGain);
    subGain.connect(masterGain);
    subImpact.start(tHit);
    subImpact.stop(tHit + 0.52);

    // Rising dissonant dark-neural drone (0.85s -> 1.72s)
    const tRise = now + (is1P ? 0.75 : 0.90);
    const tPeak = now + (is1P ? 1.48 : 1.72);
    const freqs = [92, 138.5, 185];
    for (let i = 0; i < freqs.length; i++) {
      const osc = ctx.createOscillator();
      osc.type = i === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freqs[i], tRise);
      osc.frequency.exponentialRampToValueAtTime(freqs[i] * (1.42 + i * 0.14), tPeak);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(320, tRise);
      lp.frequency.exponentialRampToValueAtTime(2200, tPeak);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, tRise);
      g.gain.linearRampToValueAtTime(0.11 / (i + 1), tPeak - 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, tPeak + 0.65);

      osc.connect(lp);
      lp.connect(g);
      g.connect(masterGain);
      osc.start(tRise);
      osc.stop(tPeak + 0.70);
    }

    // 3. Crimson Eye Ignition Sting + Shockwave Bass Drop! (t = 1.72s / 1.48s in 1P)
    const glintOsc = ctx.createOscillator();
    glintOsc.type = 'sine';
    glintOsc.frequency.setValueAtTime(1180, tPeak);
    glintOsc.frequency.exponentialRampToValueAtTime(640, tPeak + 0.55);
    const glintGain = ctx.createGain();
    glintGain.gain.setValueAtTime(0.001, tPeak);
    glintGain.gain.linearRampToValueAtTime(0.24, tPeak + 0.015);
    glintGain.gain.exponentialRampToValueAtTime(0.001, tPeak + 0.62);
    glintOsc.connect(glintGain);
    glintGain.connect(masterGain);
    glintOsc.start(tPeak);
    glintOsc.stop(tPeak + 0.66);

    const dropOsc = ctx.createOscillator();
    dropOsc.type = 'sawtooth';
    dropOsc.frequency.setValueAtTime(145, tPeak);
    dropOsc.frequency.exponentialRampToValueAtTime(32, tPeak + 0.68);
    const dropLp = ctx.createBiquadFilter();
    dropLp.type = 'lowpass';
    dropLp.frequency.setValueAtTime(1250, tPeak);
    dropLp.frequency.exponentialRampToValueAtTime(120, tPeak + 0.68);
    const dropGain = ctx.createGain();
    dropGain.gain.setValueAtTime(0.001, tPeak);
    dropGain.gain.linearRampToValueAtTime(0.46, tPeak + 0.02);
    dropGain.gain.exponentialRampToValueAtTime(0.001, tPeak + 0.74);
    dropOsc.connect(dropLp);
    dropLp.connect(dropGain);
    dropGain.connect(masterGain);
    dropOsc.start(tPeak);
    dropOsc.stop(tPeak + 0.78);
  }

  function playReleaseSequence() {
    if (muted || !ensureContext() || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    // Ethereal upward exorcism shimmer + mint harmonic chime
    const notes = [392.0, 523.25, 659.25, 783.99];
    for (let i = 0; i < notes.length; i++) {
      const t0 = now + 0.14 + i * 0.09;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(notes[i], t0);
      osc.frequency.exponentialRampToValueAtTime(notes[i] * 1.03, t0 + 0.45);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.11, t0 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.55);
      osc.connect(g);
      g.connect(masterGain);
      osc.start(t0);
      osc.stop(t0 + 0.58);
    }

    // Airy outward whoosh
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(340, now);
    hp.frequency.exponentialRampToValueAtTime(1800, now + 0.65);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.20, now + 0.12);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.78);
    src.connect(hp);
    hp.connect(g);
    g.connect(masterGain);
    src.start(now);
    src.stop(now + 0.82);
  }

  return {
    unlock,
    setMuted,
    isMuted: () => muted,
    updateAmbient,
    playWhoosh,
    playImpact,
    playDash,
    playPossessToggle,
    playPossessionSequence,
    playReleaseSequence,
    playEnemyTelegraph,
    playPlayerHit,
  };
}
