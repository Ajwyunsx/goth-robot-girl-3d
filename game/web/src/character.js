// Goth Robot Girl Combat Character Controller
// Custom anime cel-toon shader preserving all 9 exact palette colors + crisp FrontSide outline_black,
// glowing emissive crimson possessed eyes, void-black stretched ink-strands, Normal <-> Possessed toggle,
// First-Person head-hide (zero clipping, real 3D animated arms & boxing fists), and 7-clip AnimationMixer.

const THREE = window.THREE;
const GLTFLoader = window.THREE_GLTFLoader;

// Exact 9-material palette from src/materials.py tuned for moody twilight cyber-goth arena
const MATERIAL_STYLES = {
  hair_mint: {
    lit: '#82E6B2',
    shadow: '#4CA87F',
    rim: '#E8FFF2',
    rimStrength: 0.34,
    specStrength: 0.0,
    rampMid: 0.06,
  },
  ahoge_gem: {
    lit: '#2D4696',
    shadow: '#172350',
    rim: '#92D4FF',
    rimStrength: 0.56,
    specStrength: 0.45,
    rampMid: 0.08,
  },
  metal_grey: {
    lit: '#D2D6DF',
    shadow: '#8E99B4',
    rim: '#FFFFFF',
    rimStrength: 0.38,
    specStrength: 0.22,
    rampMid: 0.06,
  },
  white: {
    lit: '#FFFDFC',
    shadow: '#CCD2E6',
    rim: '#FFFFFF',
    rimStrength: 0.28,
    specStrength: 0.0,
    rampMid: 0.04,
  },
  glasses_frame: {
    lit: '#3A3348',
    shadow: '#221C30',
    rim: '#C8B8FF',
    rimStrength: 0.42,
    specStrength: 0.24,
    rampMid: 0.08,
  },
  dress_dark: {
    lit: '#342E4A',
    shadow: '#1E1A32',
    rim: '#B89EFF',
    rimStrength: 0.34,
    specStrength: 0.0,
    rampMid: 0.08,
  },
  glove_dark: {
    lit: '#2A2932',
    shadow: '#16161F',
    rim: '#B4B0D8',
    rimStrength: 0.28,
    specStrength: 0.0,
    rampMid: 0.08,
  },
};

const CEL_VERTEX_SHADER = /* glsl */ `
#include <common>
#include <uv_pars_vertex>
#include <skinning_pars_vertex>

varying vec3 vWorldNormal;
varying vec3 vWorldPos;
varying vec3 vViewDir;

void main() {
  #include <uv_vertex>
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>

  #include <begin_vertex>
  #include <skinning_vertex>

  vec4 worldPosition = modelMatrix * vec4(transformed, 1.0);
  vWorldPos = worldPosition.xyz;
  vWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
  vViewDir = normalize(cameraPosition - worldPosition.xyz);

  gl_Position = projectionMatrix * viewMatrix * worldPosition;
}
`;

const CEL_FRAGMENT_SHADER = /* glsl */ `
precision highp float;

uniform vec3 uLitColor;
uniform vec3 uShadowColor;
uniform vec3 uRimColor;
uniform float uRimStrength;
uniform float uSpecStrength;
uniform float uRampMid;
uniform vec3 uKeyDir;
uniform float uPossessed;
uniform float uHitFlash;
uniform float uPlayerBaseY;
uniform float uCorruptWaveY;
uniform float uCorruptWaveAmp;
uniform float uCorruptColorShift;

varying vec3 vWorldNormal;
varying vec3 vWorldPos;
varying vec3 vViewDir;

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(vViewDir);
  vec3 L = normalize(uKeyDir);

  // Blend studio camera-assisted front fill so face & fists always read crisply in 3P, 1P, and Face Inspect
  float ndlKey = dot(N, L);
  float ndlFill = dot(N, normalize(V + vec3(-0.2, 0.35, 0.0)));
  float ndl = mix(ndlKey, max(ndlKey, ndlFill * 0.92), 0.42);

  // Crisp 2-step anime cel edge
  float cel = smoothstep(uRampMid - 0.032, uRampMid + 0.032, ndl);
  vec3 col = mix(uShadowColor, uLitColor, cel);

  // Crisp anime Fresnel rim light (gains eerie crimson-rose undertone when possessed)
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float fresnel = pow(1.0 - ndv, 3.6);
  float rimMask = smoothstep(0.46, 0.68, fresnel);
  vec3 rimTint = mix(uRimColor, mix(uRimColor, vec3(1.0, 0.28, 0.42), 0.58), uPossessed);
  col = mix(col, rimTint, clamp(rimMask * (uRimStrength + uPossessed * 0.14), 0.0, 0.62));

  // Crisp anime specular glint on glossy accents (ahoge gem, glasses frame, metal screws)
  if (uSpecStrength > 0.01) {
    vec3 H = normalize(L + V);
    float spec = smoothstep(0.93, 0.975, max(dot(N, H), 0.0)) * cel;
    col += vec3(0.95, 0.97, 1.0) * spec * uSpecStrength;
  }

  // Rising pitch-black & crimson/mint possession transition wave across chassis
  if (uCorruptWaveAmp > 0.004) {
    float hLocal = vWorldPos.y - uPlayerBaseY;
    float dBand = abs(hLocal - uCorruptWaveY);
    float band = exp(-dBand * dBand * 24.0) * uCorruptWaveAmp;
    float trailingWash = smoothstep(uCorruptWaveY + 0.16, uCorruptWaveY - 0.12, hLocal) * uCorruptWaveAmp * 0.38;
    vec3 waveCol = mix(vec3(1.0, 0.12, 0.26), vec3(0.50, 0.96, 0.72), uCorruptColorShift);
    vec3 washCol = mix(vec3(0.03, 0.01, 0.06), vec3(0.75, 0.98, 0.88), uCorruptColorShift);
    col = mix(col, washCol, trailingWash);
    col = mix(col, waveCol, clamp(band * 0.92 + rimMask * uCorruptWaveAmp * 0.35, 0.0, 0.96));
  }

  // Brief damage flash if player takes an enemy hit
  col = mix(col, vec3(1.0, 0.72, 0.78), uHitFlash * 0.55);

  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

// Exact asset metadata synced with @game-asset (#67) for goth_robot_girl_combat.glb
const DEFAULT_ASSET_CONFIG = {
  glbUrl: 'assets/goth_robot_girl_combat.glb',
  modelForwardYaw: Math.PI, // Blender -Y -> glTF +Z; rotate PI so front faces -Z (Three.js forward)
  targetHeight: 1.56,       // crisp anime hero height in arena meters
  headEyeOffsetLocal: new THREE.Vector3(0.0, 0.114, 0.085), // verified Head bone local eye anchor (#67)
  fpExtraOffset: new THREE.Vector3(0.0, -0.025, 0.085),     // slight pull-back inside hidden head so forearms, bows & both clenched fists frame crisply in 1P!
  normalEyeMeshes: ['Head_Eye_L', 'Head_Eye_R', 'Head_Mouth'],
  possessedEyeMeshes: [
    'Head_Eye_Poss_Socket_L',
    'Head_Eye_Poss_Socket_R',
    'Head_Eye_Poss_Halo_L',
    'Head_Eye_Poss_Halo_R',
    'Head_Eye_Poss_Glow_L',
    'Head_Eye_Poss_Glow_R',
    'Head_Eye_Poss_Strands_L',
    'Head_Eye_Poss_Strands_R',
    'Head_Mouth_Possessed',
    'Head_Mouth_Possessed_Teeth',
  ],
  headHideMeshes: [
    'Body_Choker_Band', 'Body_Choker_Spikes', 'Body_Neck',
    'Head_Ahoge', 'Head_AhogeGem', 'Head_Cranium',
    'Head_Drill_L_Tier1', 'Head_Drill_L_Tier2', 'Head_Drill_L_Tier3', 'Head_Drill_L_Tier3Seam',
    'Head_Drill_R_Tier1', 'Head_Drill_R_Tier2', 'Head_Drill_R_Tier3', 'Head_Drill_R_Tier3Seam',
    'Head_Eye_L', 'Head_Eye_Poss_Glow_L', 'Head_Eye_Poss_Glow_R',
    'Head_Eye_Poss_Halo_L', 'Head_Eye_Poss_Halo_R',
    'Head_Eye_Poss_Socket_L', 'Head_Eye_Poss_Socket_R',
    'Head_Eye_Poss_Strands_L', 'Head_Eye_Poss_Strands_R', 'Head_Eye_R',
    'Head_Glasses_Bridge', 'Head_Glasses_Rim_L', 'Head_Glasses_Rim_R',
    'Head_Glasses_Temple_L', 'Head_Glasses_Temple_R',
    'Head_HairCap', 'Head_Hairline_Ink',
    'Head_Mouth', 'Head_Mouth_Possessed', 'Head_Mouth_Possessed_Teeth',
    'Head_ScrewSlot_L', 'Head_ScrewSlot_R', 'Head_Screw_L', 'Head_Screw_R',
  ],
};

function matchMaterialRole(matName, meshName) {
  const mn = (matName || '').toLowerCase();
  const on = (meshName || '').toLowerCase();

  if (mn.includes('outline')) return 'outline_black';

  // Crisp pure white teeth on possessed grin (do NOT darken as poss_ink!)
  if (on.includes('teeth')) return 'poss_teeth';

  // Possessed crimson glowing pinpoint pupils
  if (
    mn.includes('possessed_red_glow') ||
    mn.includes('poss_glow') ||
    mn.includes('eye_glow') ||
    on.includes('poss_glow')
  ) {
    return 'poss_glow';
  }

  // Possessed deeper crimson iris halo
  if (mn.includes('possessed_red_halo') || mn.includes('halo') || on.includes('poss_halo')) {
    return 'poss_halo';
  }

  // Possessed void-black eye sockets, stretched ink strands, hairline ink, possessed mouth
  if (
    mn.includes('possessed_ink') ||
    mn.includes('poss_black') ||
    mn.includes('poss_ink') ||
    mn.includes('poss_socket') ||
    on.includes('poss_socket') ||
    on.includes('poss_strand') ||
    on.includes('hairline_ink') ||
    on.includes('mouth_poss')
  ) {
    return 'poss_ink';
  }

  if (mn.includes('eye')) return 'eye_black';

  for (const key of Object.keys(MATERIAL_STYLES)) {
    if (mn.includes(key)) return key;
  }
  return null;
}

function isHeadMeshByName(name) {
  const n = (name || '').toLowerCase();
  if (!n) return false;
  // Never hide arms, hands, torso, neck, skirt, dress, legs, boots, gloves, wrists, bows
  if (
    n.includes('arm') ||
    n.includes('hand') ||
    n.includes('finger') ||
    n.includes('glove') ||
    n.includes('wrist') ||
    n.includes('torso') ||
    n.includes('chest') ||
    n.includes('dress') ||
    n.includes('skirt') ||
    n.includes('leg') ||
    n.includes('boot') ||
    n.includes('sock') ||
    n.includes('choker')
  ) {
    return false;
  }
  return (
    n.startsWith('head') ||
    n.includes('cranium') ||
    n.includes('face') ||
    n.includes('eye') ||
    n.includes('mouth') ||
    n.includes('glass') ||
    n.includes('hair') ||
    n.includes('bang') ||
    n.includes('twin') ||
    n.includes('drill') ||
    n.includes('ahoge') ||
    n.includes('bolt') ||
    n.includes('screw') ||
    n.includes('ear')
  );
}

function findBone(root, candidates) {
  let found = null;
  root.traverse((obj) => {
    if (found || !obj.isBone) return;
    const n = (obj.name || '').toLowerCase();
    for (const c of candidates) {
      if (n === c.toLowerCase()) {
        found = obj;
        return;
      }
    }
  });
  if (found) return found;
  root.traverse((obj) => {
    if (found || !obj.isBone) return;
    const n = (obj.name || '').toLowerCase();
    for (const c of candidates) {
      if (n.includes(c.toLowerCase())) {
        found = obj;
        return;
      }
    }
  });
  return found;
}

export function createCharacterController(configOverrides = {}) {
  const config = {
    ...DEFAULT_ASSET_CONFIG,
    ...configOverrides,
    headEyeOffsetLocal: (configOverrides.headEyeOffsetLocal || DEFAULT_ASSET_CONFIG.headEyeOffsetLocal).clone(),
    fpExtraOffset: (configOverrides.fpExtraOffset || DEFAULT_ASSET_CONFIG.fpExtraOffset).clone(),
  };

  const container = new THREE.Group();
  container.name = 'PlayerCharacterContainer';

  // Ground contact shadow disc
  const shadowGeo = new THREE.CircleGeometry(0.46, 24);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x05040a,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
    toneMapped: false,
  });
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.position.y = 0.012;
  container.add(contactShadow);

  const sharedUniforms = {
    uKeyDir: { value: new THREE.Vector3(-0.36, 0.62, 0.69).normalize() },
    uPossessed: { value: 1.0 },
    uHitFlash: { value: 0.0 },
    uPlayerBaseY: { value: 0.0 },
    uCorruptWaveY: { value: -5.0 },
    uCorruptWaveAmp: { value: 0.0 },
    uCorruptColorShift: { value: 0.0 },
  };

  let modelRoot = null;
  let placeholderRoot = null;
  let mixer = null;
  let actions = {};
  let currentAction = null;
  let currentClipName = 'Combat_Idle';
  let loaded = false;
  let loadError = null;
  let possessed = true;
  let firstPersonHidden = false;
  let glowMaterials = [];
  let haloMaterials = [];

  let normalEyeObjs = [];
  let possessedEyeObjs = [];
  let possSocketObjs = [];
  let possStrandObjs = [];
  let possHaloObjs = [];
  let possGlowObjs = [];
  let possMouthObjs = [];
  let headHideObjs = [];

  // Staged possession animation overrides (driven by possessionAnim.js)
  let animOverride = null;
  const savedBoneQuats = new Map();

  function restoreSavedBones() {
    if (savedBoneQuats.size === 0) return;
    for (const [bone, quat] of savedBoneQuats.entries()) {
      bone.quaternion.copy(quat);
    }
    savedBoneQuats.clear();
  }

  const bones = {
    head: null,
    neck: null,
    chest: null,
    spine: null,
    handL: null,
    handR: null,
    forearmL: null,
    forearmR: null,
    upperArmL: null,
    upperArmR: null,
    twinL: null,
    twinR: null,
    ahoge1: null,
    ahoge2: null,
  };

  let hitFlashTimer = 0;
  let simTime = 0;
  let placeholderAnim = { kind: 'idle', time: 0, duration: 1.0 };

  const _tmpPos = new THREE.Vector3();
  const _tmpQuat = new THREE.Quaternion();
  const _tmpVec = new THREE.Vector3();
  const _tmpEuler = new THREE.Euler(0, 0, 0, 'YXZ');

  // -------------------------------------------------------------------------
  // Lightweight Stylized Placeholder Character (used ONLY if GLB not yet built)
  // Replaced seamlessly as soon as goth_robot_girl_combat.glb loads!
  // -------------------------------------------------------------------------
  function buildPlaceholder() {
    const p = new THREE.Group();
    p.name = 'PlaceholderFighter';

    const dressMat = new THREE.MeshBasicMaterial({ color: 0x2e2940, toneMapped: false });
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xfafafa, toneMapped: false });
    const mintMat = new THREE.MeshBasicMaterial({ color: 0x7ee2ae, toneMapped: false });
    const greyMat = new THREE.MeshBasicMaterial({ color: 0xc8c8c8, toneMapped: false });
    const gloveMat = new THREE.MeshBasicMaterial({ color: 0x242428, toneMapped: false });
    const blackMat = new THREE.MeshBasicMaterial({ color: 0x06050a, toneMapped: false });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xff1e2d, toneMapped: false });
    glowMaterials.push(glowMat);

    // Body
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.62, 10), dressMat);
    torso.position.y = 0.88;
    p.add(torso);

    const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.56, 8), whiteMat);
    legs.position.y = 0.28;
    p.add(legs);

    // Head Group (hidden in 1P!)
    const headGrp = new THREE.Group();
    headGrp.name = 'Head_PlaceholderGroup';
    headGrp.position.set(0, 1.38, 0);
    p.add(headGrp);

    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 14), whiteMat);
    cranium.name = 'Head_Cranium';
    headGrp.add(cranium);

    const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.205, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), mintMat);
    hairCap.name = 'Head_Hair';
    hairCap.position.y = 0.02;
    headGrp.add(hairCap);

    // Normal Eyes
    const normL = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), blackMat);
    normL.name = 'Head_Eye_L';
    normL.position.set(-0.068, 0.0, -0.175);
    normL.scale.set(0.8, 1.25, 0.4);
    headGrp.add(normL);

    const normR = normL.clone();
    normR.name = 'Head_Eye_R';
    normR.position.x = 0.068;
    headGrp.add(normR);

    // Possessed Eyes (void sockets + flanking strands + crimson pinpoint glow)
    const possSockL = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 10), blackMat);
    possSockL.name = 'Head_Eye_Poss_Socket_L';
    possSockL.position.set(-0.068, 0.0, -0.176);
    possSockL.scale.set(0.85, 1.55, 0.35);
    headGrp.add(possSockL);

    const possSockR = possSockL.clone();
    possSockR.name = 'Head_Eye_Poss_Socket_R';
    possSockR.position.x = 0.068;
    headGrp.add(possSockR);

    const possGlowL = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), glowMat);
    possGlowL.name = 'Head_Eye_Poss_Glow_L';
    possGlowL.position.set(-0.068, 0.0, -0.192);
    headGrp.add(possGlowL);

    const possGlowR = possGlowL.clone();
    possGlowR.name = 'Head_Eye_Poss_Glow_R';
    possGlowR.position.x = 0.068;
    headGrp.add(possGlowR);

    // Twin drills
    const drillL = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.45, 10), mintMat);
    drillL.name = 'Hair_TwinDrill_L';
    drillL.position.set(-0.24, -0.05, 0.02);
    drillL.rotation.z = -0.35;
    headGrp.add(drillL);

    const drillR = drillL.clone();
    drillR.name = 'Hair_TwinDrill_R';
    drillR.position.x = 0.24;
    drillR.rotation.z = 0.35;
    headGrp.add(drillR);

    // Articulated Boxing Arms (always visible in 1P!)
    function makeArm(side) {
      const armGrp = new THREE.Group();
      armGrp.position.set(side * 0.24, 1.15, -0.04);
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.042, 0.26, 8), greyMat);
      upper.rotation.x = Math.PI * 0.38;
      upper.position.set(0, -0.05, -0.12);
      armGrp.add(upper);

      const glove = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.048, 0.16, 8), gloveMat);
      glove.rotation.x = Math.PI * 0.48;
      glove.position.set(-side * 0.04, 0.0, -0.27);
      armGrp.add(glove);

      const fist = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.10), whiteMat);
      fist.position.set(-side * 0.05, 0.01, -0.37);
      armGrp.add(fist);

      p.add(armGrp);
      return { armGrp, fist };
    }

    const armL = makeArm(-1);
    const armR = makeArm(1);

    p.userData = { headGrp, armL, armR };
    placeholderRoot = p;
    container.add(p);

    normalEyeObjs = [normL, normR];
    possessedEyeObjs = [possSockL, possSockR, possGlowL, possGlowR];
    possSocketObjs = [possSockL, possSockR];
    possStrandObjs = [];
    possHaloObjs = [];
    possGlowObjs = [possGlowL, possGlowR];
    possMouthObjs = [];
    headHideObjs = [headGrp];
    applyVisualStates();
  }

  function buildMaterial(origMat, meshName) {
    const matName = origMat ? origMat.name || '' : '';
    const role = matchMaterialRole(matName, meshName);

    if (role === 'outline_black') {
      const m = new THREE.MeshBasicMaterial({
        color: new THREE.Color('#08070D'),
        side: origMat ? origMat.side : THREE.FrontSide,
        toneMapped: false,
      });
      m.name = matName || 'outline_black';
      return m;
    }

    if (role === 'poss_teeth') {
      const m = new THREE.MeshBasicMaterial({
        color: new THREE.Color('#FFFDFB'),
        side: THREE.DoubleSide,
        toneMapped: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      m.name = matName || 'poss_teeth';
      return m;
    }

    if (role === 'poss_glow') {
      const m = new THREE.MeshBasicMaterial({
        color: new THREE.Color('#FF1E2D'),
        side: THREE.DoubleSide,
        toneMapped: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
      });
      m.name = matName || 'poss_glow';
      glowMaterials.push(m);
      return m;
    }

    if (role === 'poss_halo') {
      const m = new THREE.MeshBasicMaterial({
        color: new THREE.Color('#8A0514'),
        side: THREE.DoubleSide,
        toneMapped: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      m.name = matName || 'poss_halo';
      haloMaterials.push(m);
      return m;
    }

    if (role === 'poss_ink') {
      const m = new THREE.MeshBasicMaterial({
        color: new THREE.Color('#050206'),
        side: THREE.DoubleSide,
        toneMapped: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      m.name = matName || 'poss_ink';
      return m;
    }

    if (role === 'eye_black') {
      const m = new THREE.MeshBasicMaterial({
        color: new THREE.Color('#09080E'),
        side: origMat ? origMat.side : THREE.DoubleSide,
        toneMapped: false,
      });
      m.name = matName || 'eye_black';
      return m;
    }

    const style = MATERIAL_STYLES[role];
    let litColor, shadowColor;
    if (style) {
      litColor = new THREE.Color(style.lit);
      shadowColor = new THREE.Color(style.shadow);
    } else {
      litColor = origMat && origMat.color ? origMat.color.clone() : new THREE.Color('#EAEAEA');
      shadowColor = litColor.clone().multiply(new THREE.Color('#7C84A8'));
    }

    const celMat = new THREE.ShaderMaterial({
      uniforms: {
        uLitColor: { value: litColor },
        uShadowColor: { value: shadowColor },
        uRimColor: { value: new THREE.Color(style ? style.rim : '#E2DCFF') },
        uRimStrength: { value: style ? style.rimStrength : 0.30 },
        uSpecStrength: { value: style ? style.specStrength : 0.0 },
        uRampMid: { value: style ? style.rampMid : 0.07 },
        uKeyDir: sharedUniforms.uKeyDir,
        uPossessed: sharedUniforms.uPossessed,
        uHitFlash: sharedUniforms.uHitFlash,
        uPlayerBaseY: sharedUniforms.uPlayerBaseY,
        uCorruptWaveY: sharedUniforms.uCorruptWaveY,
        uCorruptWaveAmp: sharedUniforms.uCorruptWaveAmp,
        uCorruptColorShift: sharedUniforms.uCorruptColorShift,
      },
      vertexShader: CEL_VERTEX_SHADER,
      fragmentShader: CEL_FRAGMENT_SHADER,
      side: origMat ? origMat.side : THREE.DoubleSide,
      toneMapped: false,
    });
    celMat.name = matName || 'anime_cel';
    return celMat;
  }

  function enhanceAndClassifyMeshes(root) {
    glowMaterials = [];
    haloMaterials = [];
    normalEyeObjs = [];
    possessedEyeObjs = [];
    possSocketObjs = [];
    possStrandObjs = [];
    possHaloObjs = [];
    possGlowObjs = [];
    possMouthObjs = [];
    headHideObjs = [];

    const matCache = new Map();
    const normSet = new Set(config.normalEyeMeshes.map((s) => s.toLowerCase()));
    const possSet = new Set(config.possessedEyeMeshes.map((s) => s.toLowerCase()));
    const hideSet = new Set(config.headHideMeshes.map((s) => s.toLowerCase()));

    root.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.frustumCulled = false;

      const name = obj.name || '';
      const lower = name.toLowerCase();

      // Enhance materials
      if (Array.isArray(obj.material)) {
        obj.material = obj.material.map((m) => {
          const key = `${m ? m.uuid : 'null'}::${matchMaterialRole(m ? m.name : '', name)}`;
          if (!matCache.has(key)) matCache.set(key, buildMaterial(m, name));
          return matCache.get(key);
        });
      } else if (obj.material) {
        const key = `${obj.material.uuid}::${matchMaterialRole(obj.material.name, name)}`;
        if (!matCache.has(key)) matCache.set(key, buildMaterial(obj.material, name));
        obj.material = matCache.get(key);
      }

      // Classify Normal vs Possessed facial feature meshes (with granular stage groups!)
      const isPoss =
        possSet.has(lower) ||
        lower.includes('poss') ||
        lower.includes('strand') ||
        lower.includes('angry');

      const isNorm =
        !isPoss &&
        (normSet.has(lower) ||
          lower === 'head_eye_l' ||
          lower === 'head_eye_r' ||
          lower === 'head_mouth' ||
          lower.startsWith('head_eye_l.') ||
          lower.startsWith('head_eye_r.') ||
          lower.startsWith('head_mouth.'));

      if (isPoss) {
        possessedEyeObjs.push(obj);
        if (lower.includes('socket')) possSocketObjs.push(obj);
        else if (lower.includes('strand')) possStrandObjs.push(obj);
        else if (lower.includes('halo')) possHaloObjs.push(obj);
        else if (lower.includes('glow')) possGlowObjs.push(obj);
        else if (lower.includes('mouth') || lower.includes('teeth')) possMouthObjs.push(obj);
        else possSocketObjs.push(obj);
      }
      if (isNorm) normalEyeObjs.push(obj);

      // Classify First-Person head hide meshes (exact @game-asset list + prefix fallback for split primitives)
      const baseName = lower.replace(/_\d+$/, '').replace(/\.\d+$/, '');
      const shouldHideIn1P =
        hideSet.has(lower) ||
        hideSet.has(baseName) ||
        lower.startsWith('head_') ||
        lower.startsWith('body_neck') ||
        lower.startsWith('body_choker') ||
        isPoss ||
        isNorm;

      if (shouldHideIn1P) {
        headHideObjs.push(obj);
      }
    });
  }

  function computeAnimatedBounds(root) {
    root.updateMatrixWorld(true);
    const box = new THREE.Box3();
    const v = new THREE.Vector3();
    let hasPoints = false;

    root.traverse((obj) => {
      if (!obj.isMesh || !obj.geometry) return;
      const pos = obj.geometry.attributes.position;
      if (!pos) return;
      if (obj.isSkinnedMesh && obj.skeleton) {
        obj.skeleton.update();
        const step = Math.max(1, Math.floor(pos.count / 1000));
        for (let i = 0; i < pos.count; i += step) {
          v.fromBufferAttribute(pos, i);
          obj.applyBoneTransform(i, v);
          v.applyMatrix4(obj.matrixWorld);
          box.expandByPoint(v);
          hasPoints = true;
        }
      } else {
        obj.geometry.computeBoundingBox();
        if (obj.geometry.boundingBox) {
          box.union(obj.geometry.boundingBox.clone().applyMatrix4(obj.matrixWorld));
          hasPoints = true;
        }
      }
    });
    return hasPoints ? box : new THREE.Box3(new THREE.Vector3(-0.3, 0, -0.3), new THREE.Vector3(0.3, 1.56, 0.3));
  }

  function applyVisualStates() {
    const showHead = !firstPersonHidden;

    // 1. Restore base head visibility first
    for (let i = 0; i < headHideObjs.length; i++) {
      headHideObjs[i].visible = showHead;
    }

    // 2. Apply Normal vs Possessed eye/mouth visibility (or granular staged visibility during possession anim!)
    if (animOverride && animOverride.active) {
      sharedUniforms.uPossessed.value = animOverride.rimBlend;
      sharedUniforms.uCorruptWaveY.value = animOverride.waveY;
      sharedUniforms.uCorruptWaveAmp.value = animOverride.waveAmp;
      sharedUniforms.uCorruptColorShift.value = animOverride.colorShift || 0.0;

      const s = animOverride.faceStages;
      const showNormalEyes = showHead && !!s.normalEyes;
      const showNormalMouth = showHead && !!s.normalMouth;
      for (let i = 0; i < normalEyeObjs.length; i++) {
        const n = (normalEyeObjs[i].name || '').toLowerCase();
        normalEyeObjs[i].visible = n.includes('mouth') ? showNormalMouth : showNormalEyes;
      }
      for (let i = 0; i < possSocketObjs.length; i++) possSocketObjs[i].visible = showHead && !!s.sockets;
      for (let i = 0; i < possStrandObjs.length; i++) possStrandObjs[i].visible = showHead && !!s.strands;
      for (let i = 0; i < possHaloObjs.length; i++) possHaloObjs[i].visible = showHead && !!s.halos;
      for (let i = 0; i < possGlowObjs.length; i++) possGlowObjs[i].visible = showHead && !!s.glow;
      for (let i = 0; i < possMouthObjs.length; i++) possMouthObjs[i].visible = showHead && !!s.possMouth;
    } else {
      sharedUniforms.uPossessed.value = possessed ? 1.0 : 0.0;
      sharedUniforms.uCorruptWaveAmp.value = 0.0;
      for (let i = 0; i < normalEyeObjs.length; i++) {
        normalEyeObjs[i].visible = showHead && !possessed;
      }
      for (let i = 0; i < possessedEyeObjs.length; i++) {
        possessedEyeObjs[i].visible = showHead && possessed;
      }
    }

    // Hide ground shadow slightly in 1P so looking straight down stays clean
    contactShadow.visible = showHead;
  }

  function setPossessionAnimOverride(override) {
    animOverride = override && override.active ? override : null;
    if (!animOverride) {
      restoreSavedBones();
    }
    applyVisualStates();
  }

  function setupGLTF(gltf) {
    if (placeholderRoot) {
      container.remove(placeholderRoot);
      placeholderRoot = null;
    }
    if (modelRoot) {
      container.remove(modelRoot);
      modelRoot = null;
    }

    modelRoot = gltf.scene;
    modelRoot.name = 'GothRobotGirlCombat';
    enhanceAndClassifyMeshes(modelRoot);

    bones.head = findBone(modelRoot, ['Head']);
    bones.neck = findBone(modelRoot, ['Neck']);
    bones.chest = findBone(modelRoot, ['Chest', 'UpperChest']);
    bones.spine = findBone(modelRoot, ['Spine', 'Spine1']);
    bones.handL = findBone(modelRoot, ['HandL', 'Hand_L', 'Hand.L', 'Wrist_L']);
    bones.handR = findBone(modelRoot, ['HandR', 'Hand_R', 'Hand.R', 'Wrist_R']);
    bones.forearmL = findBone(modelRoot, ['ForearmL', 'Forearm_L', 'LowerArm_L', 'Forearm.L']);
    bones.forearmR = findBone(modelRoot, ['ForearmR', 'Forearm_R', 'LowerArm_R', 'Forearm.R']);
    bones.upperArmL = findBone(modelRoot, ['UpperArmL', 'UpperArm_L', 'UpperArm.L']);
    bones.upperArmR = findBone(modelRoot, ['UpperArmR', 'UpperArm_R', 'UpperArm.R']);
    bones.twinL = findBone(modelRoot, ['TwinDrill_L', 'TwinDrill.L']);
    bones.twinR = findBone(modelRoot, ['TwinDrill_R', 'TwinDrill.R']);
    bones.ahoge1 = findBone(modelRoot, ['Ahoge_01', 'Ahoge.01']);
    bones.ahoge2 = findBone(modelRoot, ['Ahoge_02', 'Ahoge.02']);

    container.add(modelRoot);

    // Bind all named animation clips
    actions = {};
    if (gltf.animations && gltf.animations.length > 0) {
      mixer = new THREE.AnimationMixer(modelRoot);
      for (let i = 0; i < gltf.animations.length; i++) {
        const clip = gltf.animations[i];
        const act = mixer.clipAction(clip);
        const isLoop = clip.name.toLowerCase().includes('idle') || clip.name.toLowerCase().includes('run');
        act.setLoop(isLoop ? THREE.LoopRepeat : THREE.LoopOnce, isLoop ? Infinity : 1);
        act.clampWhenFinished = !isLoop;
        actions[clip.name] = act;
      }
      playClip('Combat_Idle', { fade: 0, forceRestart: true });
      mixer.update(0);
    }

    // Measure exact height and ground feet cleanly at Y = 0
    const savedPos = container.position.clone();
    const savedRot = container.rotation.clone();
    container.position.set(0, 0, 0);
    container.rotation.set(0, 0, 0);
    modelRoot.position.set(0, 0, 0);
    modelRoot.rotation.set(0, config.modelForwardYaw, 0);
    modelRoot.scale.setScalar(1);
    const bounds = computeAnimatedBounds(modelRoot);
    const rawHeight = Math.max(0.25, bounds.max.y - bounds.min.y);
    const scale = THREE.MathUtils.clamp(config.targetHeight / rawHeight, 0.55, 2.2);
    modelRoot.scale.setScalar(scale);
    modelRoot.position.y = -bounds.min.y * scale;

    container.position.copy(savedPos);
    container.rotation.copy(savedRot);
    container.updateMatrixWorld(true);

    loaded = true;
    loadError = null;
    applyVisualStates();

    return {
      rawHeight,
      scale,
      clips: Object.keys(actions),
      normalEyeCount: normalEyeObjs.length,
      possessedEyeCount: possessedEyeObjs.length,
      headHideCount: headHideObjs.length,
      bonesFound: Object.fromEntries(Object.entries(bones).map(([k, v]) => [k, v ? v.name : null])),
    };
  }

  function load(url = config.glbUrl) {
    const loader = new GLTFLoader();
    return new Promise((resolve) => {
      loader.load(
        url,
        (gltf) => {
          const info = setupGLTF(gltf);
          resolve({ ok: true, info });
        },
        undefined,
        (err) => {
          loadError = err && err.message ? err.message : String(err);
          resolve({ ok: false, error: loadError });
        }
      );
    });
  }

  function findAction(clipName) {
    if (actions[clipName]) return actions[clipName];
    const target = clipName.toLowerCase();
    for (const [name, act] of Object.entries(actions)) {
      if (name.toLowerCase() === target || name.toLowerCase().includes(target)) {
        return act;
      }
    }
    return null;
  }

  function playClip(clipName, opts = {}) {
    const { fade = 0.08, forceRestart = false, timeScale = 1.0 } = opts;
    const isOneShot = !clipName.toLowerCase().includes('idle') && !clipName.toLowerCase().includes('run');

    if (!loaded || !mixer) {
      placeholderAnim = {
        kind: clipName,
        time: 0,
        duration: isOneShot ? 0.72 : 1.0,
      };
      currentClipName = clipName;
      return;
    }

    const next = findAction(clipName) || findAction('Combat_Idle') || Object.values(actions)[0];
    if (!next) return;

    if (currentAction === next && !forceRestart && !isOneShot) {
      next.timeScale = timeScale;
      return;
    }

    next.enabled = true;
    next.timeScale = timeScale;
    if (forceRestart || isOneShot || currentAction !== next) {
      next.reset();
    }
    next.play();

    if (currentAction && currentAction !== next) {
      if (fade > 0.001) {
        currentAction.crossFadeTo(next, fade, false);
      } else {
        currentAction.stop();
      }
    }
    currentAction = next;
    currentClipName = next.getClip().name;
  }

  function setPossessed(enabled) {
    possessed = !!enabled;
    applyVisualStates();
  }

  function setFirstPersonMode(enabled) {
    firstPersonHidden = !!enabled;
    applyVisualStates();
  }

  function triggerHitFlash() {
    hitFlashTimer = 0.24;
  }

  function update(dt, time, opts = {}) {
    simTime = time;
    sharedUniforms.uPlayerBaseY.value = container.position.y;

    // Pulse crimson possessed eye pinpoint glow organically (with ignition overdrive during possession anim!)
    const glowBoost = animOverride && animOverride.active ? (animOverride.glowBoost || 0) : 0;
    if (glowMaterials.length > 0) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 3.8);
      const r = 1.0;
      const g = Math.min(1.0, 0.09 + pulse * 0.14 + glowBoost * 0.72);
      const b = Math.min(1.0, 0.14 + pulse * 0.12 + glowBoost * 0.65);
      for (let i = 0; i < glowMaterials.length; i++) {
        glowMaterials[i].color.setRGB(r, g, b);
      }
    }
    if (haloMaterials.length > 0) {
      const hr = Math.min(1.0, 0.54 + glowBoost * 0.44);
      const hg = Math.min(0.45, 0.02 + glowBoost * 0.22);
      const hb = Math.min(0.45, 0.08 + glowBoost * 0.20);
      for (let i = 0; i < haloMaterials.length; i++) {
        haloMaterials[i].color.setRGB(hr, hg, hb);
      }
    }

    if (hitFlashTimer > 0) {
      hitFlashTimer = Math.max(0, hitFlashTimer - dt);
      sharedUniforms.uHitFlash.value = Math.min(1, hitFlashTimer / 0.15);
    } else {
      sharedUniforms.uHitFlash.value = 0;
    }

    if (loaded && mixer) {
      // Always restore any previous procedural bone offsets BEFORE mixer.update so offsets NEVER accumulate!
      restoreSavedBones();
      mixer.update(dt);

      // Layer expressive procedural bone animation during Possession / Release sequence!
      if (animOverride && animOverride.active && animOverride.bones) {
        const b = animOverride.bones;
        const applyAdditive = (bone, rx, ry, rz) => {
          if (!bone) return;
          if (Math.abs(rx) < 1e-4 && Math.abs(ry) < 1e-4 && Math.abs(rz) < 1e-4) return;
          if (!savedBoneQuats.has(bone)) {
            savedBoneQuats.set(bone, bone.quaternion.clone());
          }
          _tmpEuler.set(rx, ry, rz, 'XYZ');
          _tmpQuat.setFromEuler(_tmpEuler);
          bone.quaternion.multiply(_tmpQuat);
        };
        applyAdditive(bones.spine, b.spineX || 0, b.spineY || 0, b.spineZ || 0);
        applyAdditive(bones.chest, b.chestX || 0, b.chestY || 0, b.chestZ || 0);
        applyAdditive(bones.neck, b.neckX || 0, b.neckY || 0, b.neckZ || 0);
        applyAdditive(bones.head, b.headX || 0, b.headY || 0, b.headZ || 0);
        applyAdditive(bones.upperArmL, b.armLX || 0, 0, b.armLZ || 0);
        applyAdditive(bones.upperArmR, b.armRX || 0, 0, b.armRZ || 0);
        applyAdditive(bones.twinL, b.drillX || 0, 0, -(b.drillFlare || 0));
        applyAdditive(bones.twinR, b.drillX || 0, 0, b.drillFlare || 0);
        applyAdditive(bones.ahoge1, b.ahogeX || 0, 0, b.ahogeZ || 0);
        applyAdditive(bones.ahoge2, (b.ahogeX || 0) * 1.4, 0, (b.ahogeZ || 0) * 1.4);
      } else if (firstPersonHidden && typeof opts.fpPitch === 'number' && bones.chest) {
        // In 1P mode, gently pitch upper spine/chest with camera vertical aim so fists follow view!
        if (!savedBoneQuats.has(bones.chest)) {
          savedBoneQuats.set(bones.chest, bones.chest.quaternion.clone());
        }
        const pitch = THREE.MathUtils.clamp(opts.fpPitch, -0.45, 0.45);
        _tmpEuler.set(-pitch * 0.35, 0, 0, 'YXZ');
        _tmpQuat.setFromEuler(_tmpEuler);
        bones.chest.quaternion.multiply(_tmpQuat);
      }
    } else if (placeholderRoot) {
      // Animate placeholder fighter cleanly for Phase 1
      placeholderAnim.time += dt;
      const { armL, armR } = placeholderRoot.userData;
      const bob = Math.sin(time * 4.5) * 0.025;
      armL.armGrp.position.set(-0.24, 1.15 + bob, -0.04);
      armR.armGrp.position.set(0.24, 1.15 - bob, -0.04);
      armL.armGrp.rotation.set(0, 0, 0);
      armR.armGrp.rotation.set(0, 0, 0);

      const k = placeholderAnim.kind;
      const p = Math.min(1, placeholderAnim.time / 0.55);
      const thrust = Math.sin(p * Math.PI);
      if (k === 'Punch_Combo_1') {
        armL.armGrp.position.z -= thrust * 0.46;
        armL.armGrp.position.x += thrust * 0.08;
      } else if (k === 'Punch_Combo_2') {
        armR.armGrp.position.z -= thrust * 0.54;
        armR.armGrp.position.x -= thrust * 0.10;
      } else if (k === 'Punch_Combo_3') {
        armL.armGrp.position.z -= thrust * 0.42;
        armL.armGrp.position.x += thrust * 0.28;
        armL.armGrp.rotation.y = -thrust * 0.9;
      } else if (k === 'Punch_Combo_4') {
        armR.armGrp.position.z -= thrust * 0.44;
        armR.armGrp.position.y += thrust * 0.38;
        armR.armGrp.rotation.x = thrust * 0.7;
      }
    }

    container.updateMatrixWorld(true);
  }

  function getHeadEyeWorldPos(out = new THREE.Vector3()) {
    container.updateMatrixWorld(true);
    if (loaded && bones.head) {
      _tmpPos.copy(config.headEyeOffsetLocal);
      bones.head.localToWorld(_tmpPos);
      out.copy(_tmpPos);
      return out;
    }
    if (placeholderRoot && placeholderRoot.userData.headGrp) {
      placeholderRoot.userData.headGrp.getWorldPosition(out);
      return out;
    }
    out.copy(container.position).add(new THREE.Vector3(0, 1.38, 0));
    return out;
  }

  function getFistWorldPos(side = 'R', out = new THREE.Vector3()) {
    container.updateMatrixWorld(true);
    const bone = side === 'L' ? (bones.handL || bones.forearmL) : (bones.handR || bones.forearmR);
    if (loaded && bone) {
      bone.getWorldPosition(out);
      return out;
    }
    if (placeholderRoot && placeholderRoot.userData) {
      const target = side === 'L' ? placeholderRoot.userData.armL.fist : placeholderRoot.userData.armR.fist;
      target.getWorldPosition(out);
      return out;
    }
    const yaw = container.rotation.y;
    out.set(
      container.position.x - Math.sin(yaw) * 0.6,
      container.position.y + 1.15,
      container.position.z - Math.cos(yaw) * 0.6
    );
    return out;
  }

  function getEyeWorldPositions(outL = new THREE.Vector3(), outR = new THREE.Vector3()) {
    container.updateMatrixWorld(true);
    if (loaded && bones.head) {
      // Exact front-of-eye coordinates in Head bone local space (clears glasses slightly for lens glint)
      outL.set(0.056, config.headEyeOffsetLocal.y, config.headEyeOffsetLocal.z + 0.048);
      outR.set(-0.056, config.headEyeOffsetLocal.y, config.headEyeOffsetLocal.z + 0.048);
      bones.head.localToWorld(outL);
      bones.head.localToWorld(outR);
      return { left: outL, right: outR };
    }
    const center = getHeadEyeWorldPos(_tmpVec);
    const yaw = container.rotation.y;
    const rx = Math.cos(yaw) * 0.068;
    const rz = -Math.sin(yaw) * 0.068;
    const fx = -Math.sin(yaw) * 0.14;
    const fz = -Math.cos(yaw) * 0.14;
    outL.set(center.x - rx + fx, center.y, center.z - rz + fz);
    outR.set(center.x + rx + fx, center.y, center.z + rz + fz);
    return { left: outL, right: outR };
  }

  function getChestWorldPos(out = new THREE.Vector3()) {
    container.updateMatrixWorld(true);
    if (loaded && bones.chest) {
      bones.chest.getWorldPosition(out);
      return out;
    }
    out.copy(container.position).add(new THREE.Vector3(0, 1.02, 0));
    return out;
  }

  function getActiveClipInfo() {
    return {
      clip: currentClipName,
      time: currentAction ? Number(currentAction.time.toFixed(3)) : Number(placeholderAnim.time.toFixed(3)),
      duration: currentAction && currentAction.getClip() ? Number(currentAction.getClip().duration.toFixed(3)) : 0.72,
    };
  }

  // Start with fallback placeholder until GLB finishes loading
  buildPlaceholder();

  return {
    container,
    config,
    load,
    playClip,
    setPossessed,
    setPossessionAnimOverride,
    setFirstPersonMode,
    triggerHitFlash,
    update,
    getHeadEyeWorldPos,
    getEyeWorldPositions,
    getChestWorldPos,
    getFistWorldPos,
    getActiveClipInfo,
    isLoaded: () => loaded,
    isPossessed: () => possessed,
    isFirstPersonHidden: () => firstPersonHidden,
    getLoadError: () => loadError,
    getClipNames: () => Object.keys(actions),
  };
}
