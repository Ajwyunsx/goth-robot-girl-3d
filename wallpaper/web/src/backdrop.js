// Makoto Shinkai / Blue Sky (青空) Full-Screen Layered Anime Backdrop
// Architecture:
//   1. Procedural 2048x1024 Painterly Gouache Cloud Layers painted ONCE at startup (~35ms)
//      using Clip Studio / Photoshop 'source-atop' cel-clipping cauliflower brush stacks
//      (Far Deep-Indigo Bank, Central Towering Cumulonimbus Spire, Foreground Horizon Banks).
//   2. Ultra-fast single-pass GLSL compositor (~15ms compile, 60-120fps on Intel Iris Xe @ 1440p)
//      applying multi-depth parallax, slow organic cloud billowing warp, drifting cloudlets,
//      soaring silhouette birds, 4 perspective-receding spinning white wind turbines,
//      breathing top-left ~32 deg volumetric sunbeams, razor-sharp #EBFFFF horizon waterline,
//      and live animated rippling mirror-lake reflections with dappled turbine sparkle streaks!

const THREE = window.THREE;

// Seeded PRNG for 100% deterministic painterly cloud brushwork
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Helper: draw an organic multi-bump cauliflower cumulus puff cluster
// Coordinates: u in [0..1] left->right, v in [0..1] waterline(0)->skyTop(1)
function paintCauliflowerCluster(ctx, W, H, puffs, fillStyle, rand, bumpDensity = 1.0) {
  ctx.fillStyle = fillStyle;
  ctx.beginPath();
  for (const p of puffs) {
    const cx = p.u * W;
    const cy = (1.0 - p.v) * H;
    const rx = p.ru * W;
    const ry = p.rv * H;

    // Core dome
    ctx.moveTo(cx + rx, cy);
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);

    // Rich scalloped cauliflower fringe domes around upper/outer contour!
    const numBumps = Math.max(4, Math.round((p.bumps || 9) * bumpDensity));
    for (let i = 0; i < numBumps; i++) {
      const ang = (i / numBumps) * Math.PI * 2 + (rand() - 0.5) * 0.45;
      const dist = 0.62 + rand() * 0.34;
      const bx = cx + Math.cos(ang) * rx * dist;
      const by = cy + Math.sin(ang) * ry * dist;
      const br = (0.28 + rand() * 0.28) * Math.min(rx, ry);
      const stretchX = 0.92 + rand() * 0.28;
      const stretchY = 0.85 + rand() * 0.24;
      ctx.moveTo(bx + br * stretchX, by);
      ctx.ellipse(bx, by, br * stretchX, br * stretchY, 0, 0, Math.PI * 2);
    }
  }
  ctx.fill();
}

// Helper: draw painterly gouache shadow lobes with a soft radial edge clipped inside a cloud
function paintShadedPuffs(ctx, W, H, puffs, colorCore, colorEdge, rand) {
  for (const p of puffs) {
    const cx = p.u * W;
    const cy = (1.0 - p.v) * H;
    const rx = p.ru * W;
    const ry = p.rv * H;
    const r = Math.max(rx, ry);

    // Painterly gouache radial gradient: crisp sunlit rim fading softly into luminous volume
    const grad = ctx.createRadialGradient(
      cx - rx * 0.22,
      cy - ry * 0.22,
      r * 0.12,
      cx + rx * 0.08,
      cy + ry * 0.08,
      r * 1.25
    );
    grad.addColorStop(0.0, colorEdge);
    grad.addColorStop(0.62, colorCore);
    grad.addColorStop(1.0, colorCore);

    ctx.save();
    ctx.shadowColor = colorCore;
    ctx.shadowBlur = 12;
    ctx.translate(cx, cy);
    ctx.scale(rx / r, ry / r);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    const numBumps = p.bumps || 8;
    for (let i = 0; i < numBumps; i++) {
      const ang = (i / numBumps) * Math.PI * 2 + (rand() - 0.5) * 0.5;
      const dist = 0.58 + rand() * 0.36;
      const br = r * (0.26 + rand() * 0.26);
      const bx = Math.cos(ang) * r * dist;
      const by = Math.sin(ang) * r * dist;
      ctx.moveTo(bx + br, by);
      ctx.arc(bx, by, br, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.restore();
  }
}

function makeCanvasTexture(canvas) {
  const tex = new THREE.CanvasTexture(canvas);
  // Backdrop ShaderMaterial outputs direct sRGB (toneMapped: false), so keep CanvasTexture
  // in NoColorSpace to preserve exact Makoto Shinkai hex luminance without 2.2 gamma crush!
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

// ---------------------------------------------------------------------------
// Paint the 3 Makoto Shinkai Gouache Cloud Layers (v=0 is WATERLINE, v=1 is sky top)
// ---------------------------------------------------------------------------
function generateGouacheCloudTextures() {
  const W = 2048;
  const H = 1024;

  // =========================================================================
  // LAYER 1: Far Deep-Indigo Distant Cloud Ridges (#1E3D96 -> #2758B3)
  // =========================================================================
  const cFar = document.createElement('canvas');
  cFar.width = W;
  cFar.height = H;
  const ctxF = cFar.getContext('2d');
  const randF = mulberry32(10421);

  const farPuffs = [
    // Left distant cumulus range behind turbines
    { u: 0.00, v: 0.14, ru: 0.060, rv: 0.088, bumps: 7 },
    { u: 0.055, v: 0.19, ru: 0.055, rv: 0.082, bumps: 8 },
    { u: 0.115, v: 0.15, ru: 0.052, rv: 0.075, bumps: 7 },
    { u: 0.195, v: 0.25, ru: 0.062, rv: 0.095, bumps: 9 },
    { u: 0.265, v: 0.22, ru: 0.062, rv: 0.092, bumps: 8 },
    { u: 0.325, v: 0.24, ru: 0.055, rv: 0.085, bumps: 8 },
    // Solid lower base fill behind left ridge (organic curved bottom, never a box!)
    { u: 0.08, v: 0.05, ru: 0.14, rv: 0.11, bumps: 5 },
    { u: 0.24, v: 0.07, ru: 0.15, rv: 0.13, bumps: 5 },

    // Right iconic deep-indigo distant cloud bank (classic frame_01 composition)
    { u: 0.725, v: 0.27, ru: 0.062, rv: 0.085, bumps: 8 },
    { u: 0.790, v: 0.32, ru: 0.068, rv: 0.098, bumps: 9 },
    { u: 0.865, v: 0.36, ru: 0.074, rv: 0.110, bumps: 10 },
    { u: 0.945, v: 0.41, ru: 0.076, rv: 0.120, bumps: 10 },
    { u: 1.015, v: 0.38, ru: 0.075, rv: 0.125, bumps: 9 },
    { u: 0.80, v: 0.12, ru: 0.18, rv: 0.18, bumps: 6 },
    { u: 0.96, v: 0.16, ru: 0.16, rv: 0.20, bumps: 6 },
  ];

  // Rich cobalt-indigo vertical gradient fill
  const farGrad = ctxF.createLinearGradient(0, H * 0.48, 0, H);
  farGrad.addColorStop(0.0, '#274EA8');
  farGrad.addColorStop(0.45, '#20419B');
  farGrad.addColorStop(1.0, '#1B368A');
  paintCauliflowerCluster(ctxF, W, H, farPuffs, farGrad, randF, 1.0);

  // Subtle top-left rim highlights clipped inside far clouds
  ctxF.globalCompositeOperation = 'source-atop';
  paintShadedPuffs(
    ctxF,
    W,
    H,
    [
      { u: 0.185, v: 0.29, ru: 0.048, rv: 0.060, bumps: 6 },
      { u: 0.780, v: 0.36, ru: 0.055, rv: 0.065, bumps: 6 },
      { u: 0.860, v: 0.40, ru: 0.060, rv: 0.072, bumps: 7 },
      { u: 0.940, v: 0.45, ru: 0.062, rv: 0.076, bumps: 7 },
    ],
    'rgba(58, 114, 212, 0.45)',
    'rgba(88, 148, 235, 0.60)',
    randF
  );
  ctxF.globalCompositeOperation = 'source-over';

  // =========================================================================
  // LAYER 2: Towering Central Hero Cumulonimbus Spire (入道雲) — Exact Blue Sky Hero!
  // Peaking around u=0.45..0.52, v=0.77 (leaving rich open cobalt sky behind character's mint hair!)
  // =========================================================================
  const cHero = document.createElement('canvas');
  cHero.width = W;
  cHero.height = H;
  const ctxH = cHero.getContext('2d');
  const randH = mulberry32(55829);

  // Step 1: Full majestic cauliflower spire silhouette in luminous sunlit pure white (#FAFFFA)
  const heroSilhouette = [
    // Iconic top-right leaning crown (cluster of crisp cauliflower domes)
    { u: 0.514, v: 0.768, ru: 0.028, rv: 0.038, bumps: 9 },
    { u: 0.486, v: 0.758, ru: 0.036, rv: 0.050, bumps: 11 },
    { u: 0.452, v: 0.715, ru: 0.044, rv: 0.068, bumps: 12 },
    { u: 0.512, v: 0.702, ru: 0.036, rv: 0.058, bumps: 10 },
    { u: 0.422, v: 0.655, ru: 0.044, rv: 0.066, bumps: 11 },
    { u: 0.472, v: 0.635, ru: 0.056, rv: 0.084, bumps: 12 },
    { u: 0.524, v: 0.610, ru: 0.040, rv: 0.065, bumps: 10 },
    // Sculpted waist
    { u: 0.440, v: 0.555, ru: 0.055, rv: 0.078, bumps: 11 },
    { u: 0.498, v: 0.535, ru: 0.052, rv: 0.080, bumps: 10 },
    // Grand bright left-center billowing white shoulder dome (signature frame_01 shape!)
    { u: 0.365, v: 0.445, ru: 0.062, rv: 0.092, bumps: 13 },
    { u: 0.328, v: 0.375, ru: 0.052, rv: 0.078, bumps: 11 },
    { u: 0.425, v: 0.405, ru: 0.076, rv: 0.112, bumps: 13 },
    { u: 0.365, v: 0.315, ru: 0.078, rv: 0.105, bumps: 11 },
    // Flanking mid-right cumulus shoulder (kept around v=0.44 so character's hair pops cleanly against cobalt sky!)
    { u: 0.525, v: 0.435, ru: 0.068, rv: 0.082, bumps: 9 },
    { u: 0.585, v: 0.435, ru: 0.050, rv: 0.072, bumps: 11 },
    { u: 0.628, v: 0.382, ru: 0.048, rv: 0.066, bumps: 10 },
    // Wide solid base reaching down smoothly into waterline
    { u: 0.460, v: 0.255, ru: 0.125, rv: 0.155, bumps: 12 },
    { u: 0.558, v: 0.245, ru: 0.112, rv: 0.150, bumps: 12 },
    { u: 0.495, v: 0.085, ru: 0.175, rv: 0.145, bumps: 10 },
  ];
  paintCauliflowerCluster(ctxH, W, H, heroSilhouette, '#FAFFFA', randH, 1.15);

  // Step 2: Clip all internal Makoto Shinkai gouache shadow volumes cleanly INSIDE the silhouette!
  ctxH.globalCompositeOperation = 'source-atop';

  // 2A. Delicate luminous pale ice-blue (#CBEBFF) transition halo behind white sunlit rims
  paintShadedPuffs(
    ctxH,
    W,
    H,
    [
      { u: 0.478, v: 0.705, ru: 0.048, rv: 0.075, bumps: 10 },
      { u: 0.462, v: 0.595, ru: 0.064, rv: 0.095, bumps: 11 },
      { u: 0.438, v: 0.445, ru: 0.082, rv: 0.110, bumps: 12 },
      { u: 0.395, v: 0.340, ru: 0.085, rv: 0.105, bumps: 10 },
      { u: 0.585, v: 0.375, ru: 0.068, rv: 0.088, bumps: 10 },
    ],
    '#BCE4FF',
    '#E0F5FF',
    randH
  );

  // 2B. Iconic towering ice-blue shadow column (#5BB9F7 -> #7CD0FF) down the right face of spire!
  paintShadedPuffs(
    ctxH,
    W,
    H,
    [
      { u: 0.522, v: 0.720, ru: 0.032, rv: 0.056, bumps: 9 },
      { u: 0.506, v: 0.648, ru: 0.042, rv: 0.068, bumps: 10 },
      { u: 0.494, v: 0.570, ru: 0.048, rv: 0.074, bumps: 11 },
      { u: 0.514, v: 0.485, ru: 0.056, rv: 0.082, bumps: 11 },
      { u: 0.486, v: 0.382, ru: 0.078, rv: 0.105, bumps: 12 },
      { u: 0.452, v: 0.255, ru: 0.115, rv: 0.135, bumps: 12 },
      { u: 0.595, v: 0.325, ru: 0.088, rv: 0.110, bumps: 11 },
      { u: 0.520, v: 0.145, ru: 0.145, rv: 0.145, bumps: 10 },
    ],
    '#5BB9F7',
    '#8AD6FF',
    randH
  );

  // 2C. Crisp sculpted cel-shaded core shadow (#499BE5 -> #3C86DA) nestled inside shadow pillar!
  paintShadedPuffs(
    ctxH,
    W,
    H,
    [
      { u: 0.514, v: 0.555, ru: 0.034, rv: 0.055, bumps: 8 },
      { u: 0.502, v: 0.445, ru: 0.048, rv: 0.074, bumps: 9 },
      { u: 0.492, v: 0.315, ru: 0.074, rv: 0.095, bumps: 10 },
      { u: 0.608, v: 0.280, ru: 0.076, rv: 0.095, bumps: 10 },
      { u: 0.475, v: 0.160, ru: 0.115, rv: 0.125, bumps: 9 },
    ],
    '#499BE5',
    '#5BB9F7',
    randH
  );

  // 2D. Re-paint crisp sunlit billowing white crown overlays on the left-center dome & right shoulder top
  //     (gives that unmistakable layered hand-painted Makoto Shinkai overlapping puff effect!)
  paintCauliflowerCluster(
    ctxH,
    W,
    H,
    [
      { u: 0.472, v: 0.742, ru: 0.034, rv: 0.048, bumps: 9 },
      { u: 0.444, v: 0.692, ru: 0.038, rv: 0.056, bumps: 9 },
      { u: 0.365, v: 0.435, ru: 0.056, rv: 0.082, bumps: 11 },
      { u: 0.418, v: 0.388, ru: 0.058, rv: 0.082, bumps: 10 },
      { u: 0.578, v: 0.432, ru: 0.042, rv: 0.052, bumps: 9 },
    ],
    '#FCFFFD',
    randH,
    1.05
  );

  // Subtle airy sunlit mist fade right at bottom waterline edge of hero cloud
  const mistGradH = ctxH.createLinearGradient(0, H * 0.88, 0, H);
  mistGradH.addColorStop(0.0, 'rgba(210, 242, 255, 0.0)');
  mistGradH.addColorStop(1.0, 'rgba(218, 246, 255, 0.45)');
  ctxH.fillStyle = mistGradH;
  ctxH.fillRect(0, H * 0.88, W, H * 0.12);
  ctxH.globalCompositeOperation = 'source-over';

  // =========================================================================
  // LAYER 3: Foreground Left & Right Horizon Cloud Banks
  //   - ZERO dark gaps at waterline!
  //   - ZERO flat horizontal cut bars!
  //   - Crisp sunlit white tops over rich medium-blue (#499BE5 / #5BB9F7) bellies
  //     directly behind ALL 4 white wind turbines so every blade pops sharply!
  // =========================================================================
  const cFore = document.createElement('canvas');
  cFore.width = W;
  cFore.height = H;
  const ctxB = cFore.getContext('2d');
  const randB = mulberry32(77319);

  // 3A. Left & Right outer sunlit cumulus silhouettes (asymmetric staggered Makoto Shinkai ridges!)
  const foreCrowns = [
    // Far-left billowing white bank (asymmetrically staggered heights — zero concentric arch!)
    { u: -0.020, v: 0.145, ru: 0.072, rv: 0.118, bumps: 11 },
    { u: 0.062, v: 0.105, ru: 0.062, rv: 0.090, bumps: 10 },
    { u: 0.155, v: 0.225, ru: 0.062, rv: 0.092, bumps: 11 },
    { u: 0.232, v: 0.205, ru: 0.060, rv: 0.088, bumps: 11 },
    { u: 0.295, v: 0.142, ru: 0.064, rv: 0.088, bumps: 11 },
    { u: 0.365, v: 0.188, ru: 0.062, rv: 0.096, bumps: 11 },
    { u: 0.422, v: 0.118, ru: 0.056, rv: 0.084, bumps: 10 },
    // Smooth organic lower fill across left waterline (solid coverage, zero slits!)
    { u: 0.05, v: 0.025, ru: 0.105, rv: 0.105, bumps: 8 },
    { u: 0.17, v: 0.085, ru: 0.110, rv: 0.125, bumps: 8 },
    { u: 0.29, v: 0.045, ru: 0.120, rv: 0.115, bumps: 8 },
    { u: 0.40, v: 0.025, ru: 0.105, rv: 0.095, bumps: 8 },

    // Right rolling cumulus ridge behind character's torso & right horizon
    { u: 0.545, v: 0.205, ru: 0.062, rv: 0.096, bumps: 11 },
    { u: 0.622, v: 0.228, ru: 0.064, rv: 0.094, bumps: 11 },
    { u: 0.708, v: 0.278, ru: 0.072, rv: 0.105, bumps: 12 },
    { u: 0.798, v: 0.305, ru: 0.076, rv: 0.115, bumps: 12 },
    { u: 0.888, v: 0.265, ru: 0.078, rv: 0.118, bumps: 12 },
    { u: 0.985, v: 0.335, ru: 0.085, rv: 0.145, bumps: 12 },
    { u: 0.58, v: 0.035, ru: 0.12, rv: 0.12, bumps: 8 },
    { u: 0.74, v: 0.055, ru: 0.14, rv: 0.14, bumps: 8 },
    { u: 0.92, v: 0.075, ru: 0.15, rv: 0.16, bumps: 8 },
  ];
  paintCauliflowerCluster(ctxB, W, H, foreCrowns, '#FAFFFD', randB, 1.12);

  // 3B. Clip rich ice-blue & cerulean shadow bellies inside the left & right foreground banks!
  //     Asymmetric overlapping cumulus lobes (breaks up any concentric rings behind turbines #1-#4!)
  ctxB.globalCompositeOperation = 'source-atop';

  // Soft pale-blue inner transition (staggered off-center so no oval rings form!)
  paintShadedPuffs(
    ctxB,
    W,
    H,
    [
      { u: 0.135, v: 0.165, ru: 0.072, rv: 0.082, bumps: 9 },
      { u: 0.275, v: 0.135, ru: 0.085, rv: 0.090, bumps: 9 },
      { u: 0.395, v: 0.105, ru: 0.078, rv: 0.085, bumps: 9 },
      { u: 0.64, v: 0.19, ru: 0.095, rv: 0.105, bumps: 9 },
      { u: 0.79, v: 0.25, ru: 0.105, rv: 0.115, bumps: 10 },
      { u: 0.94, v: 0.27, ru: 0.110, rv: 0.130, bumps: 10 },
    ],
    '#B6E2FF',
    '#DFF4FF',
    randB
  );

  // Asymmetric stepped medium-blue cloud volumes directly behind ALL 4 wind turbines (u=0.14..0.44)
  paintShadedPuffs(
    ctxB,
    W,
    H,
    [
      // Left bank: staggered diagonal overlapping cloud billows (NOT one centered arch!)
      { u: 0.088, v: 0.058, ru: 0.056, rv: 0.075, bumps: 9 },
      { u: 0.175, v: 0.162, ru: 0.064, rv: 0.090, bumps: 10 },
      { u: 0.242, v: 0.125, ru: 0.068, rv: 0.095, bumps: 10 },
      { u: 0.315, v: 0.088, ru: 0.072, rv: 0.092, bumps: 10 },
      { u: 0.368, v: 0.145, ru: 0.064, rv: 0.096, bumps: 10 },
      { u: 0.418, v: 0.072, ru: 0.062, rv: 0.088, bumps: 9 },
      { u: 0.220, v: 0.015, ru: 0.140, rv: 0.082, bumps: 8 },
      { u: 0.375, v: 0.010, ru: 0.095, rv: 0.075, bumps: 8 },

      // Right bank rich layered blue bellies
      { u: 0.685, v: 0.215, ru: 0.078, rv: 0.105, bumps: 11 },
      { u: 0.785, v: 0.255, ru: 0.088, rv: 0.120, bumps: 11 },
      { u: 0.885, v: 0.215, ru: 0.095, rv: 0.130, bumps: 11 },
      { u: 0.985, v: 0.275, ru: 0.105, rv: 0.155, bumps: 11 },
      { u: 0.780, v: 0.070, ru: 0.180, rv: 0.145, bumps: 9 },
      { u: 0.960, v: 0.095, ru: 0.160, rv: 0.160, bumps: 9 },
    ],
    '#55B2F4',
    '#7FD0FE',
    randB
  );

  // Asymmetric cool cerulean shadow pockets (offset to right-lower sides of individual puffs, never concentric!)
  paintShadedPuffs(
    ctxB,
    W,
    H,
    [
      { u: 0.205, v: 0.082, ru: 0.058, rv: 0.072, bumps: 9 },
      { u: 0.285, v: 0.038, ru: 0.062, rv: 0.065, bumps: 8 },
      { u: 0.388, v: 0.078, ru: 0.064, rv: 0.078, bumps: 9 },
      { u: 0.755, v: 0.145, ru: 0.095, rv: 0.110, bumps: 10 },
      { u: 0.895, v: 0.135, ru: 0.115, rv: 0.125, bumps: 10 },
      { u: 0.990, v: 0.175, ru: 0.105, rv: 0.140, bumps: 10 },
    ],
    '#4391E1',
    '#52A8EE',
    randB
  );

  // Bright sunlit white foreground horizon puffs on far-left & mid-right (keep turbine rotors over crisp sky-blue!)
  paintCauliflowerCluster(
    ctxB,
    W,
    H,
    [
      { u: -0.005, v: 0.095, ru: 0.065, rv: 0.092, bumps: 10 },
      { u: 0.048, v: 0.048, ru: 0.052, rv: 0.068, bumps: 9 },
      { u: 0.535, v: 0.125, ru: 0.062, rv: 0.088, bumps: 10 },
      { u: 0.602, v: 0.142, ru: 0.054, rv: 0.074, bumps: 10 },
    ],
    '#FCFFFD',
    randB,
    1.08
  );

  // Soft pale ice-blue shadow tucked gently into the lower right of those foreground white puffs
  paintShadedPuffs(
    ctxB,
    W,
    H,
    [
      { u: 0.025, v: 0.032, ru: 0.046, rv: 0.052, bumps: 7 },
      { u: 0.578, v: 0.072, ru: 0.068, rv: 0.078, bumps: 8 },
    ],
    '#7CCBFF',
    '#BBE5FF',
    randB
  );

  // Luminous bright sunlit mist blending cleanly along the waterline seam
  const mistGradB = ctxB.createLinearGradient(0, H * 0.91, 0, H);
  mistGradB.addColorStop(0.0, 'rgba(215, 245, 255, 0.0)');
  mistGradB.addColorStop(1.0, 'rgba(225, 249, 255, 0.36)');
  ctxB.fillStyle = mistGradB;
  ctxB.fillRect(0, H * 0.91, W, H * 0.09);
  ctxB.globalCompositeOperation = 'source-over';

  return {
    farTex: makeCanvasTexture(cFar),
    heroTex: makeCanvasTexture(cHero),
    foreTex: makeCanvasTexture(cFore),
  };
}

// ---------------------------------------------------------------------------
// Ultra-Fast Single-Pass GLSL Compositor (Compiles in ~15ms, 60-120 FPS on Iris Xe!)
// ---------------------------------------------------------------------------
const VERTEX_SHADER = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.9999, 1.0);
}
`;

const FRAGMENT_SHADER = /* glsl */ `
precision highp float;

varying vec2 vUv;

uniform float uTime;
uniform float uAspect;
uniform vec2 uParallax;
uniform float uWindStrength;
uniform float uTurbineSpeed;
uniform float uSunbeamIntensity;
uniform float uAudioEnergy;
uniform sampler2D uFarClouds;
uniform sampler2D uHeroClouds;
uniform sampler2D uForeClouds;

const float WATERLINE = 0.185;
const float PI = 3.14159265359;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

vec2 uvToSky(vec2 uv) {
  return vec2((uv.x - 0.5) * uAspect, uv.y);
}

vec2 c169(float u, float v) {
  return vec2((u - 0.5) * 1.77778, v);
}

// Anchored slow organic cloud billowing warp (clouds breathe alive without drifting off-screen!)
vec2 billowOffset(vec2 suv, float t, float amp) {
  float w1 = sin(suv.y * 5.2 + t * 0.28 + suv.x * 3.4);
  float w2 = cos(suv.x * 4.5 - t * 0.22 + suv.y * 3.1);
  // Pin gently near waterline so reflection seam stays cohesive
  float env = smoothstep(0.0, 0.16, suv.y);
  return vec2(w1 * amp, w2 * amp * 0.45) * env;
}

// High-altitude drifting wispy white cloudlets
float drawCloudlets(vec2 uv, float t) {
  if (uv.y < 0.48 || uv.y > 0.78) return 0.0;
  float m = 0.0;
  float speed = 0.0075 * max(0.25, uWindStrength);

  float x1 = fract(0.24 + t * speed);
  float c1 = length((uv - vec2(x1, 0.545)) * vec2(1.0, 5.4)) - 0.015;
  c1 = min(c1, length((uv - vec2(x1 + 0.013, 0.541)) * vec2(1.0, 6.4)) - 0.009);
  c1 = min(c1, length((uv - vec2(x1 - 0.013, 0.540)) * vec2(1.0, 6.8)) - 0.008);
  c1 += (vnoise(uv * 115.0) - 0.5) * 0.0028;
  m = max(m, smoothstep(0.0026, -0.001, c1));

  float x2 = fract(0.61 + t * speed * 0.80);
  float c2 = length((uv - vec2(x2, 0.722)) * vec2(1.0, 5.6)) - 0.014;
  c2 = min(c2, length((uv - vec2(x2 + 0.013, 0.718)) * vec2(1.0, 6.6)) - 0.008);
  c2 = min(c2, length((uv - vec2(x2 - 0.011, 0.718)) * vec2(1.0, 7.0)) - 0.006);
  c2 += (vnoise(uv * 120.0 + 7.2) - 0.5) * 0.0026;
  m = max(m, smoothstep(0.0024, -0.001, c2) * 0.94);

  return m;
}

// Soaring dark-navy silhouette birds (#162038)
float sdBird(vec2 p, float scale, float flap) {
  p /= scale;
  float ca = cos(-0.14), sa = sin(-0.14);
  p = mat2(ca, -sa, sa, ca) * p;
  float ax = abs(p.x);
  float wingY = sin(ax * 2.5) * (0.28 + 0.34 * flap) - ax * ax * 0.16;
  float thickness = mix(0.11, 0.022, clamp(ax / 1.15, 0.0, 1.0));
  float dWing = max(abs(p.y - wingY) - thickness, ax - 1.15);
  float dBody = length(vec2(p.x * 1.9, (p.y + 0.04) * 3.8)) - 0.36;
  return min(dWing, dBody) * scale;
}

float drawBirds(vec2 skyP, float t) {
  if (skyP.y < 0.62 || skyP.y > 0.88) return 0.0;
  float mask = 0.0;
  float cycle = 26.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float prog = fract((t + fi * 1.35 + 4.5) / cycle);
    float uPos = 1.10 - prog * 1.24;
    float vPos = 0.765 + sin(prog * PI * 2.0 + fi * 1.4) * 0.026 - fi * 0.024 + prog * 0.035;
    vec2 bp = c169(uPos, vPos);
    float glideEnv = 0.35 + 0.65 * smoothstep(-0.2, 0.5, sin(t * 0.7 + fi * 2.1));
    float flap = sin(t * (7.2 + fi * 0.7) + fi * 2.3) * glideEnv;
    float scale = 0.0108 - fi * 0.0014;
    mask = max(mask, smoothstep(0.0017, -0.0005, sdBird(skyP - bp, scale, flap)));
  }
  return mask;
}

// Analytical razor-sharp perspective-receding white wind turbines
vec2 sdSingleTurbine(vec2 p, vec2 basePos, float hubH, float bladeR, float baseW, float angle) {
  vec2 q = p - basePos;
  if (abs(q.x) > bladeR * 1.22 || q.y < -0.004 || q.y > hubH + bladeR * 1.12) {
    return vec2(0.0);
  }
  float ht = clamp(q.y / hubH, 0.0, 1.0);
  float halfW = mix(baseW, baseW * 0.30, ht);
  float dMast = max(abs(q.x) - halfW, max(-q.y, q.y - hubH));
  float mastShade = smoothstep(halfW * 0.8, -halfW * 0.4, q.x);

  vec2 hp = q - vec2(0.0, hubH);
  float dHub = length(hp) - baseW * 1.12;

  float dBlades = 1e5;
  for (int b = 0; b < 3; b++) {
    float a = angle + float(b) * (2.0 * PI / 3.0);
    float ca = cos(a), sa = sin(a);
    vec2 rp = vec2(ca * hp.x + sa * hp.y, -sa * hp.x + ca * hp.y);
    float bt = clamp(rp.y / bladeR, 0.0, 1.0);
    float bw = baseW * mix(0.95, 0.09, pow(bt, 0.72)) * (1.0 - 0.25 * smoothstep(0.0, 0.14, 0.14 - bt));
    dBlades = min(dBlades, max(abs(rp.x - bw * 0.15) - bw, max(-rp.y, rp.y - bladeR)));
  }

  float d = min(dMast, min(dHub, dBlades));
  float aa = max(0.0011, baseW * 0.36);
  return vec2(smoothstep(aa, -aa * 0.35, d), (dBlades < dMast) ? 0.96 : mix(0.80, 1.0, mastShade));
}

vec2 drawAllTurbines(vec2 skyP, float t) {
  if (skyP.y > 0.52 || skyP.x > 0.04) return vec2(0.0);
  float spd = uTurbineSpeed * (0.78 + 0.12 * uWindStrength);
  vec2 res = vec2(0.0);

  vec2 t0 = sdSingleTurbine(skyP, c169(0.225, WATERLINE), 0.195, 0.105, 0.0052, -t * 0.74 * spd + 0.35);
  vec2 t1 = sdSingleTurbine(skyP, c169(0.305, WATERLINE), 0.138, 0.075, 0.0038, -t * 0.66 * spd + 1.48);
  vec2 t2 = sdSingleTurbine(skyP, c169(0.362, WATERLINE), 0.098, 0.054, 0.0028, -t * 0.71 * spd + 2.65);
  vec2 t3 = sdSingleTurbine(skyP, c169(0.402, WATERLINE), 0.068, 0.038, 0.0021, -t * 0.62 * spd + 0.92);

  res = mix(res, t3, t3.x);
  res = mix(res, t2, t2.x);
  res = mix(res, t1, t1.x);
  res = mix(res, t0, t0.x);
  return res;
}

void main() {
  vec2 rawUv = vUv;
  float t = uTime;
  bool isWater = rawUv.y < WATERLINE;

  // Single-pass coordinate mapping: either live sky OR rippled mirrored reflection!
  float depth = max(0.0, WATERLINE - rawUv.y);
  float dNorm = clamp(depth / WATERLINE, 0.0, 1.0);
  vec2 uv = rawUv;

  if (isWater) {
    float waveSpeed = 1.35 + 0.45 * uWindStrength;
    float nA = vnoise(vec2(rawUv.x * 16.0, depth * 78.0 - t * waveSpeed * 0.7));
    float nB = vnoise(vec2(rawUv.x * 42.0 + 5.2, depth * 210.0 + t * waveSpeed * 1.15));
    // Calmer natural water wiggle + fine horizontal stipple jitter (prevents artificial snake-wiggle!)
    float rippleX = ((nA - 0.5) * 0.95 + (nB - 0.5) * 0.85) * (0.002 + 0.0135 * pow(dNorm, 0.82)) * (0.7 + 0.3 * uWindStrength);
    float rippleY = (nA - 0.5) * (0.0018 + 0.0085 * dNorm);
    uv = vec2(
      clamp(rawUv.x + rippleX, 0.001, 0.999),
      clamp(WATERLINE + depth * 1.06 + rippleY, WATERLINE + 0.001, 0.995)
    );
  }

  // Normalized sky-strip vertical coordinate (0 at waterline -> 1 at top edge)
  float hNorm = clamp((uv.y - WATERLINE) / (1.0 - WATERLINE), 0.0, 1.0);
  // Aspect-normalized horizontal cloud coordinate (keeps clouds nicely proportioned across aspect ratios)
  float aspectScale = uAspect / 1.77778;
  float cloudU = (uv.x - 0.5) * aspectScale + 0.5;
  vec2 baseCloudUv = vec2(cloudU, hNorm);

  // Depth-layered mouse parallax
  vec2 pFar  = uParallax * vec2(0.009, 0.004);
  vec2 pHero = uParallax * vec2(0.017, 0.007);
  vec2 pFore = uParallax * vec2(0.025, 0.009);
  vec2 pTurb = uParallax * vec2(0.028, 0.003);

  // 1. Makoto Shinkai Cobalt-to-Azure Summer Sky Gradient
  vec3 colZenith  = vec3(0.050, 0.285, 0.755); // #0D49C1
  vec3 colMidSky  = vec3(0.086, 0.365, 0.827); // #165DD3
  vec3 colLowSky  = vec3(0.169, 0.463, 0.859); // #2B76DB
  vec3 colHorizon = vec3(0.560, 0.865, 0.995);

  vec3 col = mix(colLowSky, colMidSky, smoothstep(0.0, 0.46, hNorm));
  col = mix(col, colZenith, smoothstep(0.36, 0.96, hNorm));
  col = mix(col, colHorizon, pow(1.0 - hNorm, 5.8) * 0.65);

  // Top-left warm atmospheric glow
  float distSun = length((uv - vec2(-0.04, 1.03)) * vec2(uAspect * 0.56, 1.0));
  col += vec3(0.10, 0.19, 0.30) * exp(-distSun * 2.2) * uSunbeamIntensity;

  // 2. Plane 1: Far Deep-Indigo Cloud Ridges (with subtle parallax & gentle breathe)
  vec2 uvFar = baseCloudUv - pFar + billowOffset(baseCloudUv, t * 0.85, 0.0035);
  if (uvFar.x > -0.02 && uvFar.x < 1.02 && uvFar.y < 0.62) {
    vec4 farS = texture2D(uFarClouds, clamp(uvFar, 0.001, 0.999));
    col = mix(col, farS.rgb, farS.a);
  }

  // 3. Drifting Wispy Cloudlets (behind hero spire, sky only)
  if (!isWater) {
    float cl = drawCloudlets(uv - pFar * 0.7, t);
    col = mix(col, vec3(0.98, 0.996, 1.0), cl * 0.95);
  }

  // 4. Plane 2: Central Towering Cumulonimbus Spire (入道雲) with slow billowing life!
  vec2 uvHero = baseCloudUv - pHero + billowOffset(baseCloudUv, t, 0.0052);
  if (uvHero.x > 0.16 && uvHero.x < 0.78 && uvHero.y < 0.92) {
    vec4 heroS = texture2D(uHeroClouds, clamp(uvHero, 0.001, 0.999));
    col = mix(col, heroS.rgb, heroS.a);
  }

  // 5. Plane 3: Left & Right Sunlit Crowns + Medium-Blue Foreground Cloud Banks
  vec2 uvFore = baseCloudUv - pFore + billowOffset(baseCloudUv, t * 1.15, 0.0062);
  if (uvFore.y < 0.56) {
    vec4 foreS = texture2D(uForeClouds, clamp(uvFore, 0.001, 0.999));
    col = mix(col, foreS.rgb, foreS.a);
  }

  // 6. Soaring Silhouette Birds (sky only)
  if (!isWater) {
    float birdMask = drawBirds(uvToSky(uv - pFar * 0.85), t);
    col = mix(col, vec3(0.086, 0.125, 0.220), birdMask);
  }

  // 7. Four Perspective-Receding Spinning White Wind Turbines
  //    Unified single authentic reflection in mirror water (horizontally dappled by water waves, zero double streaks!)
  vec2 turbUv = uv;
  if (isWater) {
    // High-frequency horizontal water-dash scatter right on the reflected turbine itself (exact frame_01 style!)
    float tJitter = (vnoise(vec2(rawUv.x * 34.0, depth * 280.0 - t * 2.4)) - 0.5) * (0.004 + 0.012 * dNorm);
    turbUv.x = clamp(rawUv.x + tJitter, 0.001, 0.999);
  }
  vec2 turb = drawAllTurbines(uvToSky(turbUv - pTurb), t);
  if (turb.x > 0.001) {
    vec3 turbCol = mix(vec3(0.84, 0.95, 1.0), vec3(0.998, 1.0, 1.0), turb.y);
    float turbAlpha = turb.x;
    if (isWater) {
      // Crisp horizontal water-ripple dash breakup along the single reflected turbine column!
      float dash1 = vnoise(vec2(rawUv.x * 95.0, depth * 310.0 - t * 2.6));
      float dash2 = 0.5 + 0.5 * sin(depth * 420.0 - t * 3.8 + rawUv.x * 14.0);
      float breakup = smoothstep(0.20, 0.62, dash1 * 0.72 + dash2 * 0.28);
      turbAlpha *= mix(0.94, breakup * 0.92, smoothstep(0.03, 0.35, dNorm));
      turbCol = mix(vec3(0.88, 0.97, 1.0), vec3(1.0), 0.75);
    }
    col = mix(col, turbCol, turbAlpha);
  }

  // 8. Branch Finish: Either Top-Left Volumetric Sunbeams (Sky) OR Mirror Lake Shimmer (Water)
  if (!isWater) {
    if (uSunbeamIntensity > 0.001) {
      vec2 toFrag = (uv - vec2(-0.05, 1.04)) * vec2(uAspect * 0.56, 1.0);
      float dist = length(toFrag);
      float ang = atan(-toFrag.y, toFrag.x);

      float beamEnv = exp(-pow((ang - 0.58) / 0.50, 2.0)) * exp(-dist * 1.48);
      float ray1 = pow(0.5 + 0.5 * sin(ang * 13.0 + 0.4 + sin(t * 0.45) * 0.35), 2.4);
      float ray2 = pow(0.5 + 0.5 * sin(ang * 23.0 - 1.2 - cos(t * 0.32) * 0.40), 3.0);
      float ray3 = pow(0.5 + 0.5 * sin(ang * 7.5 + 2.1 + t * 0.12), 1.8);
      float breathe = 0.86 + 0.14 * sin(t * 0.82) + uAudioEnergy * 0.18;

      float shafts = (0.36 * ray3 + 0.42 * ray1 + 0.22 * ray2) * beamEnv * breathe;
      float cornerFlare = exp(-dist * 5.0) * (0.85 + 0.15 * sin(t * 0.65) + uAudioEnergy * 0.15);

      vec3 rayCol = mix(vec3(0.306, 0.541, 0.973), vec3(0.76, 0.92, 1.0), clamp(cornerFlare * 1.2 + 0.35, 0.0, 1.0));
      col += rayCol * (shafts * 0.50 + cornerFlare * 0.56) * uSunbeamIntensity;
    }
  } else {
    // Mirror lake azure tint & sunlit wave sparkles (single clean unified reflection!)
    vec3 waterAzure = vec3(0.337, 0.604, 0.851); // #569AD9
    vec3 waterDeep  = vec3(0.180, 0.424, 0.776); // #2E6CC6
    col = mix(col, waterAzure, 0.14 + 0.12 * dNorm);
    col = mix(col, waterDeep, smoothstep(0.62, 1.0, dNorm) * 0.22);

    float glintNoise = vnoise(vec2(rawUv.x * 48.0, depth * 220.0 - t * 2.1));
    col += vec3(0.12, 0.18, 0.22) * smoothstep(0.74, 0.94, glintNoise) * (0.28 + 0.35 * (1.0 - dNorm));
  }

  // 9. Razor-Sharp Luminous #EBFFFF Glowing Horizon Waterline
  float distLine = abs(rawUv.y - WATERLINE);
  float crispLine = smoothstep(0.0022, 0.0005, distLine);
  float softHalo  = exp(-distLine * 145.0) * 0.40;
  col = mix(col, vec3(0.922, 1.000, 1.000), clamp(crispLine * 0.95, 0.0, 1.0));
  col += vec3(0.55, 0.86, 1.0) * softHalo;

  gl_FragColor = vec4(col, 1.0);
}
`;

export function createBlueSkyBackdrop() {
  const cloudTextures = generateGouacheCloudTextures();

  const uniforms = {
    uTime: { value: 0 },
    uAspect: { value: window.innerWidth / Math.max(1, window.innerHeight) },
    uParallax: { value: new THREE.Vector2(0, 0) },
    uWindStrength: { value: 1.0 },
    uTurbineSpeed: { value: 1.0 },
    uSunbeamIntensity: { value: 1.0 },
    uAudioEnergy: { value: 0.0 },
    uFarClouds: { value: cloudTextures.farTex },
    uHeroClouds: { value: cloudTextures.heroTex },
    uForeClouds: { value: cloudTextures.foreTex },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
  });

  const geometry = new THREE.PlaneGeometry(2, 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -100;

  return {
    mesh,
    uniforms,
    update(time, state) {
      uniforms.uTime.value = time;
      uniforms.uAspect.value = state.aspect;
      uniforms.uParallax.value.set(state.parallaxX, state.parallaxY);
      uniforms.uWindStrength.value = state.windStrength;
      uniforms.uTurbineSpeed.value = state.turbineSpeed;
      uniforms.uSunbeamIntensity.value = state.sunbeamIntensity;
      uniforms.uAudioEnergy.value = state.audioEnergy;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      cloudTextures.farTex.dispose();
      cloudTextures.heroTex.dispose();
      cloudTextures.foreTex.dispose();
    },
  };
}
