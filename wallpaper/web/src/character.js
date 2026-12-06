// Goth Robot Girl Seated Character Loader, Custom Anime Cel-Toon Shader,
// Grounded Placement, Seamless AnimationMixer, Cursor Head-Tracking & Breeze Layer

const THREE = window.THREE;
const GLTFLoader = window.THREE_GLTFLoader;

// Exact character palette from src/materials.py, tuned for crisp 2D-faithful anime cel shading
const MATERIAL_STYLES = {
  hair_mint: {
    lit: '#7EE2AE',
    shadow: '#52B488',       // clean cool sky-kissed mint shadow
    rim: '#F4FFE8',
    rimStrength: 0.28,       // thin crisp anime sunlight rim (no balloon glow!)
    grassBounce: 0.08,
    specStrength: 0.0,       // matte anime hair, zero plastic dot!
    rampMid: 0.16,
  },
  ahoge_gem: {
    lit: '#2A3F88',
    shadow: '#162048',
    rim: '#92D4FF',
    rimStrength: 0.55,
    grassBounce: 0.04,
    specStrength: 0.42,      // crisp gem sparkle only
    rampMid: 0.16,
  },
  metal_grey: {
    lit: '#CFD4DC',
    shadow: '#92A6C2',       // cool sky-tinted metallic cel shadow
    rim: '#FFFFFF',
    rimStrength: 0.34,
    grassBounce: 0.18,
    specStrength: 0.18,
    rampMid: 0.14,
  },
  white: {
    lit: '#FFFDF8',          // sunlit summer pure white
    shadow: '#C6DCF8',       // crisp Makoto Shinkai sky-blue shadow (never muddy grey!)
    rim: '#FFFFFF',
    rimStrength: 0.26,
    grassBounce: 0.18,
    specStrength: 0.0,       // matte porcelain anime white
    rampMid: 0.12,
  },
  glasses_frame: {
    lit: '#363042',
    shadow: '#211C2E',
    rim: '#B8E0FF',
    rimStrength: 0.36,
    grassBounce: 0.04,
    specStrength: 0.22,
    rampMid: 0.16,
  },
  dress_dark: {
    lit: '#2E2940',          // exact rich saturated goth purple-navy from 2D art!
    shadow: '#1C1830',
    rim: '#9FD0FF',          // subtle thin sky rim keeps dark silhouette crisp without grey wash
    rimStrength: 0.24,
    grassBounce: 0.16,
    specStrength: 0.0,       // velvety matte goth fabric & leather boots
    rampMid: 0.16,
  },
  glove_dark: {
    lit: '#24242A',
    shadow: '#14141C',
    rim: '#96CCFF',
    rimStrength: 0.20,
    grassBounce: 0.14,
    specStrength: 0.0,
    rampMid: 0.16,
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
uniform float uGrassBounce;
uniform float uSpecStrength;
uniform float uRampMid;
uniform float uSunBoost;
uniform float uGroundY;

varying vec3 vWorldNormal;
varying vec3 vWorldPos;
varying vec3 vViewDir;

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(vViewDir);
  // Top-left ~32 deg summer sun matching Blue Sky god rays!
  vec3 L = normalize(vec3(-0.66, 0.62, 0.42));

  float ndl = dot(N, L);

  // Crisp 2-step anime cel edge (±0.028) for clean graphic illustration look
  float cel = smoothstep(uRampMid - 0.028, uRampMid + 0.028, ndl);

  // Warm sunlit daylight tint on lit side, clean cool sky-blue bounce on shadow side
  vec3 litCol = uLitColor * mix(vec3(1.0), vec3(1.02, 1.01, 0.985), 0.55 * uSunBoost);
  vec3 shadCol = mix(uShadowColor, uShadowColor * vec3(0.90, 0.97, 1.08), 0.28);

  vec3 col = mix(shadCol, litCol, cel);

  // Razor-thin anime top-left sunlight Fresnel edge rim (no milky wash!)
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float fresnel = pow(1.0 - ndv, 4.2);
  float sunAlign = smoothstep(0.02, 0.52, dot(N, normalize(vec3(-0.78, 0.56, 0.24))));
  float rimMask = smoothstep(0.45, 0.64, fresnel) * sunAlign;
  col = mix(col, uRimColor, clamp(rimMask * uRimStrength * uSunBoost, 0.0, 0.55));

  // Crisp anime specular glint ONLY on glossy accents (ahoge gem, glasses frame, metal screws)
  if (uSpecStrength > 0.01) {
    vec3 H = normalize(L + V);
    float spec = smoothstep(0.94, 0.975, max(dot(N, H), 0.0)) * cel;
    col += vec3(0.92, 0.97, 1.0) * spec * uSpecStrength;
  }

  // Subtle upward sunlit lime-green meadow bounce on lower boots/legs/hem/hand
  float heightAboveGrass = max(0.0, vWorldPos.y - uGroundY);
  float grassProx = exp(-heightAboveGrass * 3.1) * smoothstep(0.30, -0.65, N.y);
  col += vec3(0.24, 0.58, 0.14) * grassProx * uGrassBounce * 0.36;

  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

function matchStyleKey(matName) {
  if (!matName) return null;
  const lower = matName.toLowerCase();
  if (lower.includes('outline')) return 'outline_black';
  if (lower.includes('eye')) return 'eye_black';
  for (const key of Object.keys(MATERIAL_STYLES)) {
    if (lower.includes(key)) return key;
  }
  return null;
}

function buildAnimeMaterial(origMat, sharedUniforms) {
  const name = origMat ? origMat.name || '' : '';
  const key = matchStyleKey(name);

  if (key === 'outline_black') {
    const outMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#09080E'),
      side: origMat ? origMat.side : THREE.FrontSide,
      toneMapped: false,
    });
    outMat.name = name || 'outline_black';
    return outMat;
  }

  if (key === 'eye_black') {
    const eyeMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#0A0A0E'),
      side: origMat ? origMat.side : THREE.DoubleSide,
      toneMapped: false,
    });
    eyeMat.name = name || 'eye_black';
    return eyeMat;
  }

  const style = MATERIAL_STYLES[key];
  let litColor, shadowColor;
  if (style) {
    litColor = new THREE.Color(style.lit);
    shadowColor = new THREE.Color(style.shadow);
  } else {
    litColor = origMat && origMat.color ? origMat.color.clone() : new THREE.Color('#EAEAEA');
    shadowColor = litColor.clone().multiply(new THREE.Color('#84A8D8'));
  }

  const celMat = new THREE.ShaderMaterial({
    uniforms: {
      uLitColor: { value: litColor },
      uShadowColor: { value: shadowColor },
      uRimColor: { value: new THREE.Color(style ? style.rim : '#FFFCE0') },
      uRimStrength: { value: style ? style.rimStrength : 0.25 },
      uGrassBounce: { value: style ? style.grassBounce : 0.12 },
      uSpecStrength: { value: style ? style.specStrength : 0.0 },
      uRampMid: { value: style ? style.rampMid : 0.15 },
      uSunBoost: sharedUniforms.uSunBoost,
      uGroundY: sharedUniforms.uGroundY,
    },
    vertexShader: CEL_VERTEX_SHADER,
    fragmentShader: CEL_FRAGMENT_SHADER,
    side: origMat ? origMat.side : THREE.DoubleSide,
    toneMapped: false,
  });
  celMat.name = name || 'anime_cel';
  return celMat;
}

function findBoneByName(root, patterns) {
  let found = null;
  root.traverse((obj) => {
    if (found || !obj.isBone) return;
    const n = obj.name || '';
    for (const pat of patterns) {
      if (n === pat || n.toLowerCase() === pat.toLowerCase()) {
        found = obj;
        return;
      }
    }
  });
  if (found) return found;
  root.traverse((obj) => {
    if (found || !obj.isBone) return;
    const nl = (obj.name || '').toLowerCase();
    for (const pat of patterns) {
      if (nl.includes(pat.toLowerCase())) {
        found = obj;
        return;
      }
    }
  });
  return found;
}

export function createCharacterController(anchor, getGroundHeight) {
  const container = new THREE.Group();
  container.name = 'GothRobotGirlContainer';

  const groundY = getGroundHeight(anchor.x, anchor.z);
  container.position.set(anchor.x, groundY, anchor.z);

  const sharedUniforms = {
    uSunBoost: { value: 1.0 },
    uGroundY: { value: groundY },
  };

  let modelRoot = null;
  let mixer = null;
  let activeAction = null;
  let loaded = false;
  let loadError = null;
  let baseScale = 1.0;
  let userScale = 1.0;
  let baseYaw = -0.34;
  let seatSinkY = -0.006;

  const bones = {
    head: null,
    neck: null,
    twinL: null,
    twinR: null,
    ahoge1: null,
    ahoge2: null,
  };

  const lookState = {
    yaw: 0,
    pitch: 0,
  };

  const _qTmp = new THREE.Quaternion();
  const _eTmp = new THREE.Euler(0, 0, 0, 'YXZ');

  function applyScaleAndGrounding() {
    if (!modelRoot) return;
    const s = baseScale * userScale;
    modelRoot.scale.setScalar(s);
    modelRoot.position.y = seatSinkY;
    modelRoot.rotation.y = baseYaw;
  }

  function enhanceMaterials(root) {
    const cache = new Map();
    root.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.frustumCulled = false;
      obj.renderOrder = 10;

      if (Array.isArray(obj.material)) {
        obj.material = obj.material.map((m) => {
          const id = m ? m.uuid : 'null';
          if (!cache.has(id)) cache.set(id, buildAnimeMaterial(m, sharedUniforms));
          return cache.get(id);
        });
      } else if (obj.material) {
        const id = obj.material.uuid;
        if (!cache.has(id)) cache.set(id, buildAnimeMaterial(obj.material, sharedUniforms));
        obj.material = cache.get(id);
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
        const step = Math.max(1, Math.floor(pos.count / 1200));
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
          const b = obj.geometry.boundingBox.clone().applyMatrix4(obj.matrixWorld);
          box.union(b);
          hasPoints = true;
        }
      }
    });

    return hasPoints ? box : new THREE.Box3(new THREE.Vector3(-0.3, 0, -0.3), new THREE.Vector3(0.3, 1.2, 0.3));
  }

  function setupLoadedGLTF(gltf) {
    modelRoot = gltf.scene;
    modelRoot.name = 'GothRobotGirlSeated';
    enhanceMaterials(modelRoot);

    bones.head = findBoneByName(modelRoot, ['Head']);
    bones.neck = findBoneByName(modelRoot, ['Neck']);
    bones.twinL = findBoneByName(modelRoot, ['TwinDrill_L', 'TwinDrill.L']);
    bones.twinR = findBoneByName(modelRoot, ['TwinDrill_R', 'TwinDrill.R']);
    bones.ahoge1 = findBoneByName(modelRoot, ['Ahoge_01', 'Ahoge.01']);
    bones.ahoge2 = findBoneByName(modelRoot, ['Ahoge_02', 'Ahoge.02']);

    container.add(modelRoot);

    if (gltf.animations && gltf.animations.length > 0) {
      mixer = new THREE.AnimationMixer(modelRoot);
      const preferred =
        gltf.animations.find((a) => a.name.toLowerCase().includes('seated')) ||
        gltf.animations.find((a) => a.name.toLowerCase().includes('idle')) ||
        gltf.animations[0];
      activeAction = mixer.clipAction(preferred);
      activeAction.setLoop(THREE.LoopRepeat, Infinity);
      activeAction.play();
      mixer.setTime(0);
    }

    const savedPos = container.position.clone();
    container.position.set(0, 0, 0);
    container.updateMatrixWorld(true);
    modelRoot.position.set(0, 0, 0);
    modelRoot.rotation.set(0, 0, 0);
    modelRoot.scale.setScalar(1);
    const bounds = computeAnimatedBounds(modelRoot);
    container.position.copy(savedPos);
    container.updateMatrixWorld(true);

    const rawHeight = Math.max(0.2, bounds.max.y - bounds.min.y);
    baseScale = THREE.MathUtils.clamp(1.20 / rawHeight, 0.72, 1.30);

    applyScaleAndGrounding();
    loaded = true;
    loadError = null;

    return {
      rawHeight,
      baseScale,
      boundsMin: bounds.min.toArray(),
      boundsMax: bounds.max.toArray(),
      clipName: activeAction ? activeAction.getClip().name : null,
      bonesFound: Object.fromEntries(Object.entries(bones).map(([k, v]) => [k, v ? v.name : null])),
    };
  }

  function load(url = 'assets/goth_robot_girl_seated.glb') {
    const loader = new GLTFLoader();
    return new Promise((resolve) => {
      loader.load(
        url,
        (gltf) => {
          const info = setupLoadedGLTF(gltf);
          resolve({ ok: true, info });
        },
        undefined,
        (err) => {
          if (typeof window.__SEATED_GLB_B64__ === 'string' && window.__SEATED_GLB_B64__.length > 100) {
            try {
              const binStr = atob(window.__SEATED_GLB_B64__);
              const bytes = new Uint8Array(binStr.length);
              for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
              loader.parse(
                bytes.buffer,
                '',
                (gltf) => {
                  const info = setupLoadedGLTF(gltf);
                  resolve({ ok: true, info, source: 'inline-fallback' });
                },
                (parseErr) => {
                  loadError = String(parseErr);
                  resolve({ ok: false, error: loadError });
                }
              );
              return;
            } catch (e) {
              loadError = String(e);
            }
          } else {
            loadError = err && err.message ? err.message : String(err);
          }
          resolve({ ok: false, error: loadError });
        }
      );
    });
  }

  function update(dt, time, state) {
    sharedUniforms.uSunBoost.value = 0.78 + 0.22 * state.sunbeamIntensity + state.audioEnergy * 0.08;

    if (Math.abs(userScale - state.characterScale) > 1e-4) {
      userScale = state.characterScale;
      applyScaleAndGrounding();
    }

    if (!loaded || !modelRoot) return;

    if (mixer) {
      mixer.update(dt);
    }

    const targetYaw = state.headTracking ? THREE.MathUtils.clamp((state.mouseX - 0.32) * 0.22, -0.175, 0.175) : 0;
    const targetPitch = state.headTracking ? THREE.MathUtils.clamp(-state.mouseY * 0.12, -0.105, 0.105) : 0;
    const smooth = 1.0 - Math.exp(-dt * 4.5);
    lookState.yaw += (targetYaw - lookState.yaw) * smooth;
    lookState.pitch += (targetPitch - lookState.pitch) * smooth;

    if (bones.neck) {
      _eTmp.set(lookState.pitch * 0.35, lookState.yaw * 0.35, 0, 'YXZ');
      _qTmp.setFromEuler(_eTmp);
      bones.neck.quaternion.multiply(_qTmp);
    }
    if (bones.head) {
      _eTmp.set(lookState.pitch * 0.65, lookState.yaw * 0.65, -lookState.yaw * 0.12, 'YXZ');
      _qTmp.setFromEuler(_eTmp);
      bones.head.quaternion.multiply(_qTmp);
    }

    const wind = state.windStrength * (1.0 + state.audioEnergy * 0.28);
    if (wind > 0.01) {
      const gust = Math.sin(time * 1.35) * 0.5 + Math.sin(time * 2.45 + 0.8) * 0.3 + Math.sin(time * 0.55) * 0.2;
      if (bones.twinL) {
        _eTmp.set(0.012 * gust * wind, 0, -0.028 * (0.4 + gust) * wind, 'XYZ');
        _qTmp.setFromEuler(_eTmp);
        bones.twinL.quaternion.multiply(_qTmp);
      }
      if (bones.twinR) {
        _eTmp.set(-0.010 * gust * wind, 0, -0.024 * (0.4 + gust * 0.9) * wind, 'XYZ');
        _qTmp.setFromEuler(_eTmp);
        bones.twinR.quaternion.multiply(_qTmp);
      }
      if (bones.ahoge1) {
        const aWave = Math.sin(time * 2.1 + 0.4) * 0.65 + Math.sin(time * 3.8) * 0.35;
        _eTmp.set(0.018 * aWave * wind, 0, -0.036 * aWave * wind, 'XYZ');
        _qTmp.setFromEuler(_eTmp);
        bones.ahoge1.quaternion.multiply(_qTmp);
      }
      if (bones.ahoge2) {
        const aWave2 = Math.sin(time * 2.1 - 0.35) * 0.65 + Math.sin(time * 3.8 - 0.5) * 0.35;
        _eTmp.set(0.022 * aWave2 * wind, 0, -0.044 * aWave2 * wind, 'XYZ');
        _qTmp.setFromEuler(_eTmp);
        bones.ahoge2.quaternion.multiply(_qTmp);
      }
    }
  }

  return {
    container,
    load,
    update,
    isLoaded: () => loaded,
    getLoadError: () => loadError,
    setPlacement(opts = {}) {
      if (typeof opts.x === 'number') anchor.x = opts.x;
      if (typeof opts.z === 'number') anchor.z = opts.z;
      if (typeof opts.baseYaw === 'number') baseYaw = opts.baseYaw;
      if (typeof opts.seatSinkY === 'number') seatSinkY = opts.seatSinkY;
      if (typeof opts.baseScale === 'number') baseScale = opts.baseScale;
      const gy = getGroundHeight(anchor.x, anchor.z);
      container.position.set(anchor.x, gy, anchor.z);
      sharedUniforms.uGroundY.value = gy;
      applyScaleAndGrounding();
    },
    setAnimationTime(sec) {
      if (mixer) mixer.setTime(sec);
    },
  };
}
