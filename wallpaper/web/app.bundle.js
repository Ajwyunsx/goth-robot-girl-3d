(()=>{var _=window.THREE;function oe(e){let t=e>>>0;return function(){t|=0,t=t+1831565813|0;let a=Math.imul(t^t>>>15,1|t);return a=a+Math.imul(a^a>>>7,61|a)^a,((a^a>>>14)>>>0)/4294967296}}function Z(e,t,a,i,n,r,s=1){e.fillStyle=n,e.beginPath();for(let o of i){let c=o.u*t,p=(1-o.v)*a,b=o.ru*t,l=o.rv*a;e.moveTo(c+b,p),e.ellipse(c,p,b,l,0,0,Math.PI*2);let m=Math.max(4,Math.round((o.bumps||9)*s));for(let w=0;w<m;w++){let f=w/m*Math.PI*2+(r()-.5)*.45,g=.62+r()*.34,u=c+Math.cos(f)*b*g,v=p+Math.sin(f)*l*g,x=(.28+r()*.28)*Math.min(b,l),P=.92+r()*.28,T=.85+r()*.24;e.moveTo(u+x*P,v),e.ellipse(u,v,x*P,x*T,0,0,Math.PI*2)}}e.fill()}function I(e,t,a,i,n,r,s){for(let o of i){let c=o.u*t,p=(1-o.v)*a,b=o.ru*t,l=o.rv*a,m=Math.max(b,l),w=e.createRadialGradient(c-b*.22,p-l*.22,m*.12,c+b*.08,p+l*.08,m*1.25);w.addColorStop(0,r),w.addColorStop(.62,n),w.addColorStop(1,n),e.save(),e.shadowColor=n,e.shadowBlur=12,e.translate(c,p),e.scale(b/m,l/m),e.fillStyle=w,e.beginPath(),e.arc(0,0,m,0,Math.PI*2);let f=o.bumps||8;for(let g=0;g<f;g++){let u=g/f*Math.PI*2+(s()-.5)*.5,v=.58+s()*.36,x=m*(.26+s()*.26),P=Math.cos(u)*m*v,T=Math.sin(u)*m*v;e.moveTo(P+x,T),e.arc(P,T,x,0,Math.PI*2)}e.fill(),e.restore()}}function re(e){let t=new _.CanvasTexture(e);return t.colorSpace=_.NoColorSpace,t.wrapS=_.ClampToEdgeWrapping,t.wrapT=_.ClampToEdgeWrapping,t.minFilter=_.LinearFilter,t.magFilter=_.LinearFilter,t.generateMipmaps=!1,t.needsUpdate=!0,t}function Fe(){let a=document.createElement("canvas");a.width=2048,a.height=1024;let i=a.getContext("2d"),n=oe(10421),r=[{u:0,v:.14,ru:.06,rv:.088,bumps:7},{u:.055,v:.19,ru:.055,rv:.082,bumps:8},{u:.115,v:.15,ru:.052,rv:.075,bumps:7},{u:.195,v:.25,ru:.062,rv:.095,bumps:9},{u:.265,v:.22,ru:.062,rv:.092,bumps:8},{u:.325,v:.24,ru:.055,rv:.085,bumps:8},{u:.08,v:.05,ru:.14,rv:.11,bumps:5},{u:.24,v:.07,ru:.15,rv:.13,bumps:5},{u:.725,v:.27,ru:.062,rv:.085,bumps:8},{u:.79,v:.32,ru:.068,rv:.098,bumps:9},{u:.865,v:.36,ru:.074,rv:.11,bumps:10},{u:.945,v:.41,ru:.076,rv:.12,bumps:10},{u:1.015,v:.38,ru:.075,rv:.125,bumps:9},{u:.8,v:.12,ru:.18,rv:.18,bumps:6},{u:.96,v:.16,ru:.16,rv:.2,bumps:6}],s=i.createLinearGradient(0,1024*.48,0,1024);s.addColorStop(0,"#274EA8"),s.addColorStop(.45,"#20419B"),s.addColorStop(1,"#1B368A"),Z(i,2048,1024,r,s,n,1),i.globalCompositeOperation="source-atop",I(i,2048,1024,[{u:.185,v:.29,ru:.048,rv:.06,bumps:6},{u:.78,v:.36,ru:.055,rv:.065,bumps:6},{u:.86,v:.4,ru:.06,rv:.072,bumps:7},{u:.94,v:.45,ru:.062,rv:.076,bumps:7}],"rgba(58, 114, 212, 0.45)","rgba(88, 148, 235, 0.60)",n),i.globalCompositeOperation="source-over";let o=document.createElement("canvas");o.width=2048,o.height=1024;let c=o.getContext("2d"),p=oe(55829);Z(c,2048,1024,[{u:.514,v:.768,ru:.028,rv:.038,bumps:9},{u:.486,v:.758,ru:.036,rv:.05,bumps:11},{u:.452,v:.715,ru:.044,rv:.068,bumps:12},{u:.512,v:.702,ru:.036,rv:.058,bumps:10},{u:.422,v:.655,ru:.044,rv:.066,bumps:11},{u:.472,v:.635,ru:.056,rv:.084,bumps:12},{u:.524,v:.61,ru:.04,rv:.065,bumps:10},{u:.44,v:.555,ru:.055,rv:.078,bumps:11},{u:.498,v:.535,ru:.052,rv:.08,bumps:10},{u:.365,v:.445,ru:.062,rv:.092,bumps:13},{u:.328,v:.375,ru:.052,rv:.078,bumps:11},{u:.425,v:.405,ru:.076,rv:.112,bumps:13},{u:.365,v:.315,ru:.078,rv:.105,bumps:11},{u:.525,v:.435,ru:.068,rv:.082,bumps:9},{u:.585,v:.435,ru:.05,rv:.072,bumps:11},{u:.628,v:.382,ru:.048,rv:.066,bumps:10},{u:.46,v:.255,ru:.125,rv:.155,bumps:12},{u:.558,v:.245,ru:.112,rv:.15,bumps:12},{u:.495,v:.085,ru:.175,rv:.145,bumps:10}],"#FAFFFA",p,1.15),c.globalCompositeOperation="source-atop",I(c,2048,1024,[{u:.478,v:.705,ru:.048,rv:.075,bumps:10},{u:.462,v:.595,ru:.064,rv:.095,bumps:11},{u:.438,v:.445,ru:.082,rv:.11,bumps:12},{u:.395,v:.34,ru:.085,rv:.105,bumps:10},{u:.585,v:.375,ru:.068,rv:.088,bumps:10}],"#BCE4FF","#E0F5FF",p),I(c,2048,1024,[{u:.522,v:.72,ru:.032,rv:.056,bumps:9},{u:.506,v:.648,ru:.042,rv:.068,bumps:10},{u:.494,v:.57,ru:.048,rv:.074,bumps:11},{u:.514,v:.485,ru:.056,rv:.082,bumps:11},{u:.486,v:.382,ru:.078,rv:.105,bumps:12},{u:.452,v:.255,ru:.115,rv:.135,bumps:12},{u:.595,v:.325,ru:.088,rv:.11,bumps:11},{u:.52,v:.145,ru:.145,rv:.145,bumps:10}],"#5BB9F7","#8AD6FF",p),I(c,2048,1024,[{u:.514,v:.555,ru:.034,rv:.055,bumps:8},{u:.502,v:.445,ru:.048,rv:.074,bumps:9},{u:.492,v:.315,ru:.074,rv:.095,bumps:10},{u:.608,v:.28,ru:.076,rv:.095,bumps:10},{u:.475,v:.16,ru:.115,rv:.125,bumps:9}],"#499BE5","#5BB9F7",p),Z(c,2048,1024,[{u:.472,v:.742,ru:.034,rv:.048,bumps:9},{u:.444,v:.692,ru:.038,rv:.056,bumps:9},{u:.365,v:.435,ru:.056,rv:.082,bumps:11},{u:.418,v:.388,ru:.058,rv:.082,bumps:10},{u:.578,v:.432,ru:.042,rv:.052,bumps:9}],"#FCFFFD",p,1.05);let l=c.createLinearGradient(0,1024*.88,0,1024);l.addColorStop(0,"rgba(210, 242, 255, 0.0)"),l.addColorStop(1,"rgba(218, 246, 255, 0.45)"),c.fillStyle=l,c.fillRect(0,1024*.88,2048,1024*.12),c.globalCompositeOperation="source-over";let m=document.createElement("canvas");m.width=2048,m.height=1024;let w=m.getContext("2d"),f=oe(77319);Z(w,2048,1024,[{u:-.02,v:.145,ru:.072,rv:.118,bumps:11},{u:.062,v:.105,ru:.062,rv:.09,bumps:10},{u:.155,v:.225,ru:.062,rv:.092,bumps:11},{u:.232,v:.205,ru:.06,rv:.088,bumps:11},{u:.295,v:.142,ru:.064,rv:.088,bumps:11},{u:.365,v:.188,ru:.062,rv:.096,bumps:11},{u:.422,v:.118,ru:.056,rv:.084,bumps:10},{u:.05,v:.025,ru:.105,rv:.105,bumps:8},{u:.17,v:.085,ru:.11,rv:.125,bumps:8},{u:.29,v:.045,ru:.12,rv:.115,bumps:8},{u:.4,v:.025,ru:.105,rv:.095,bumps:8},{u:.545,v:.205,ru:.062,rv:.096,bumps:11},{u:.622,v:.228,ru:.064,rv:.094,bumps:11},{u:.708,v:.278,ru:.072,rv:.105,bumps:12},{u:.798,v:.305,ru:.076,rv:.115,bumps:12},{u:.888,v:.265,ru:.078,rv:.118,bumps:12},{u:.985,v:.335,ru:.085,rv:.145,bumps:12},{u:.58,v:.035,ru:.12,rv:.12,bumps:8},{u:.74,v:.055,ru:.14,rv:.14,bumps:8},{u:.92,v:.075,ru:.15,rv:.16,bumps:8}],"#FAFFFD",f,1.12),w.globalCompositeOperation="source-atop",I(w,2048,1024,[{u:.135,v:.165,ru:.072,rv:.082,bumps:9},{u:.275,v:.135,ru:.085,rv:.09,bumps:9},{u:.395,v:.105,ru:.078,rv:.085,bumps:9},{u:.64,v:.19,ru:.095,rv:.105,bumps:9},{u:.79,v:.25,ru:.105,rv:.115,bumps:10},{u:.94,v:.27,ru:.11,rv:.13,bumps:10}],"#B6E2FF","#DFF4FF",f),I(w,2048,1024,[{u:.088,v:.058,ru:.056,rv:.075,bumps:9},{u:.175,v:.162,ru:.064,rv:.09,bumps:10},{u:.242,v:.125,ru:.068,rv:.095,bumps:10},{u:.315,v:.088,ru:.072,rv:.092,bumps:10},{u:.368,v:.145,ru:.064,rv:.096,bumps:10},{u:.418,v:.072,ru:.062,rv:.088,bumps:9},{u:.22,v:.015,ru:.14,rv:.082,bumps:8},{u:.375,v:.01,ru:.095,rv:.075,bumps:8},{u:.685,v:.215,ru:.078,rv:.105,bumps:11},{u:.785,v:.255,ru:.088,rv:.12,bumps:11},{u:.885,v:.215,ru:.095,rv:.13,bumps:11},{u:.985,v:.275,ru:.105,rv:.155,bumps:11},{u:.78,v:.07,ru:.18,rv:.145,bumps:9},{u:.96,v:.095,ru:.16,rv:.16,bumps:9}],"#55B2F4","#7FD0FE",f),I(w,2048,1024,[{u:.205,v:.082,ru:.058,rv:.072,bumps:9},{u:.285,v:.038,ru:.062,rv:.065,bumps:8},{u:.388,v:.078,ru:.064,rv:.078,bumps:9},{u:.755,v:.145,ru:.095,rv:.11,bumps:10},{u:.895,v:.135,ru:.115,rv:.125,bumps:10},{u:.99,v:.175,ru:.105,rv:.14,bumps:10}],"#4391E1","#52A8EE",f),Z(w,2048,1024,[{u:-.005,v:.095,ru:.065,rv:.092,bumps:10},{u:.048,v:.048,ru:.052,rv:.068,bumps:9},{u:.535,v:.125,ru:.062,rv:.088,bumps:10},{u:.602,v:.142,ru:.054,rv:.074,bumps:10}],"#FCFFFD",f,1.08),I(w,2048,1024,[{u:.025,v:.032,ru:.046,rv:.052,bumps:7},{u:.578,v:.072,ru:.068,rv:.078,bumps:8}],"#7CCBFF","#BBE5FF",f);let u=w.createLinearGradient(0,1024*.91,0,1024);return u.addColorStop(0,"rgba(215, 245, 255, 0.0)"),u.addColorStop(1,"rgba(225, 249, 255, 0.36)"),w.fillStyle=u,w.fillRect(0,1024*.91,2048,1024*.09),w.globalCompositeOperation="source-over",{farTex:re(a),heroTex:re(o),foreTex:re(m)}}var Ee=`
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.9999, 1.0);
}
`,Pe=`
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

  // 4. Plane 2: Central Towering Cumulonimbus Spire (\u5165\u9053\u96F2) with slow billowing life!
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
`;function ue(){let e=Fe(),t={uTime:{value:0},uAspect:{value:window.innerWidth/Math.max(1,window.innerHeight)},uParallax:{value:new _.Vector2(0,0)},uWindStrength:{value:1},uTurbineSpeed:{value:1},uSunbeamIntensity:{value:1},uAudioEnergy:{value:0},uFarClouds:{value:e.farTex},uHeroClouds:{value:e.heroTex},uForeClouds:{value:e.foreTex}},a=new _.ShaderMaterial({uniforms:t,vertexShader:Ee,fragmentShader:Pe,depthWrite:!1,depthTest:!1,toneMapped:!1}),i=new _.PlaneGeometry(2,2),n=new _.Mesh(i,a);return n.frustumCulled=!1,n.renderOrder=-100,{mesh:n,uniforms:t,update(r,s){t.uTime.value=r,t.uAspect.value=s.aspect,t.uParallax.value.set(s.parallaxX,s.parallaxY),t.uWindStrength.value=s.windStrength,t.uTurbineSpeed.value=s.turbineSpeed,t.uSunbeamIntensity.value=s.sunbeamIntensity,t.uAudioEnergy.value=s.audioEnergy},dispose(){i.dispose(),a.dispose(),e.farTex.dispose(),e.heroTex.dispose(),e.foreTex.dispose()}}}var S=window.THREE,k={x:.8,z:.16};function J(e){return-.22-.12*Math.sin(e*.72+.3)-.14*e}function L(e,t,a){let i=Math.max(0,Math.min(1,(a-e)/(t-e)));return i*i*(3-2*i)}function U(e,t){let a=J(t),i=e-a,n=L(-.22,.85,i)*.185,r=L(1.42,3.25,e)*.115,s=-.042*(t-.14)*(t-.14)+.008*Math.sin(e*1.15+t*.85),o=.008*Math.sin(e*1.9-t*1.3)*L(0,.65,i),c=-.18*(1-L(-.3,.1,i)),p=-.155+n+r+s+o+c,b=Math.hypot((e-k.x)*.85,(t-(k.z+.12))*1.15),l=1-L(.32,.78,b);return p*(1-l*.88)+.028*(l*.88)}function ne(e){let t=e>>>0;return function(){t|=0,t=t+1831565813|0;let a=Math.imul(t^t>>>15,1|t);return a=a+Math.imul(a^a>>>7,61|a)^a,((a^a>>>14)>>>0)/4294967296}}function Te(e){let o=new S.PlaneGeometry(5.4,4.6,76,56);o.rotateX(-Math.PI/2);let c=o.attributes.position;for(let l=0;l<c.count;l++){let m=c.getX(l)+1.48,w=c.getZ(l)+.42,f=U(m,w);c.setXYZ(l,m,f,w)}o.computeVertexNormals();let p=new S.ShaderMaterial({uniforms:{uTime:e.uTime,uCharPos:e.uCharPos,uShadowRadius:e.uShadowRadius},vertexShader:`
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,fragmentShader:`
      precision highp float;
      varying vec3 vWorldPos;
      varying vec3 vNormal;

      uniform float uTime;
      uniform vec2 uCharPos;
      uniform float uShadowRadius;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.5);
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

      void main() {
        vec3 p = vWorldPos;
        float shoreX = -0.22 - 0.12 * sin(p.z * 0.72 + 0.30) - 0.14 * p.z;
        float dx = p.x - shoreX;

        // Crisp organic anime lakeside shoreline edge (clean painted contour!)
        float shoreNoise = (vnoise(p.xz * 5.2) - 0.5) * 0.075 + (vnoise(p.xz * 12.0) - 0.5) * 0.028;
        float alpha = smoothstep(-0.016, 0.016, dx + shoreNoise);
        alpha *= smoothstep(-1.75, -1.05, p.z);
        if (alpha < 0.02) discard;

        // Top-left ~32 deg summer sunlight
        vec3 sunDir = normalize(vec3(-0.68, 0.65, 0.34));
        float ndl = dot(normalize(vNormal), sunDir);

        // Painterly anime brushstroke grass contours & sunlit meadow patches
        float paintBroad = vnoise(p.xz * 2.2 + vec2(1.7, 0.4));
        float paintTuft  = vnoise(vec2(p.x * 9.5 + p.z * 2.0, p.z * 6.5));
        float lightVal = ndl * 0.70 + 0.34 + (paintBroad - 0.5) * 0.28 + (paintTuft - 0.5) * 0.12 + smoothstep(-0.12, 0.14, p.y) * 0.18;

        // Rich Makoto Shinkai gouache summer meadow greens
        vec3 colDeepTeal  = vec3(0.145, 0.445, 0.435); // #25716F cool emerald-teal shadow
        vec3 colMidGreen  = vec3(0.305, 0.695, 0.365); // #4EB15D lush summer green
        vec3 colSunCrest  = vec3(0.575, 0.870, 0.395); // #93DE65 bright sunlit turf
        vec3 colWarmPatch = vec3(0.765, 0.945, 0.485); // #C3F17C warm sunlit highlight

        vec3 col = colDeepTeal;
        col = mix(col, colMidGreen,  smoothstep(0.45, 0.56, lightVal));
        col = mix(col, colSunCrest,  smoothstep(0.67, 0.78, lightVal));
        col = mix(col, colWarmPatch, smoothstep(0.86, 0.98, lightVal) * 0.72);

        // Cool azure-emerald water bounce along the shoreline edge
        float nearWater = 1.0 - smoothstep(0.0, 0.36, dx);
        col = mix(col, vec3(0.155, 0.485, 0.560), nearWater * 0.58);

        // Delicate luminous #C8F8FF water-kiss highlight right along the lake seam
        float foam = smoothstep(0.055, 0.0, abs(dx + shoreNoise - 0.015)) * (0.55 + 0.45 * sin(p.z * 7.0 + uTime * 1.5));
        col = mix(col, vec3(0.78, 0.97, 0.99), foam * 0.45);

        // Subtle sweeping sunlight breeze wave across the meadow
        float windWave = 0.5 + 0.5 * sin(p.x * 1.4 - uTime * 1.15 + p.z * 0.85);
        col += vec3(0.04, 0.06, 0.015) * windWave * smoothstep(0.08, 0.65, dx);

        // Soft stylized cool emerald-indigo contact shadow directly beneath ALL 4 seated contacts!
        // Hip center, Hand.R viewer-left (-0.42, 0.14), Boot.R center-front (-0.02, 0.30), Boot.L viewer-right (+0.42, 0.34)
        vec2 cRel = p.xz - uCharPos;
        float dHip   = length((cRel - vec2(0.02, 0.02)) * vec2(1.05, 1.35));
        float dHandR = length((cRel - vec2(-0.42, 0.14)) * vec2(2.25, 2.25));
        float dBootR = length((cRel - vec2(-0.02, 0.30)) * vec2(1.55, 1.85));
        float dBootL = length((cRel - vec2(0.42, 0.34)) * vec2(1.50, 1.65));

        float r = max(0.15, uShadowRadius);
        float shad = 0.0;
        shad = max(shad, smoothstep(0.50 * r, 0.08 * r, dHip) * 0.80);
        shad = max(shad, smoothstep(0.26 * r, 0.04 * r, dHandR) * 0.64);
        shad = max(shad, smoothstep(0.35 * r, 0.06 * r, dBootR) * 0.72);
        shad = max(shad, smoothstep(0.36 * r, 0.06 * r, dBootL) * 0.78);

        vec3 shadowTint = vec3(0.085, 0.265, 0.395); // rich grounded blue-emerald anime cast shadow
        col = mix(col, shadowTint, clamp(shad, 0.0, 0.82));

        // Soft sky-blue atmospheric distance haze at far back edge
        float backHaze = smoothstep(-0.42, -1.55, p.z);
        col = mix(col, vec3(0.44, 0.78, 0.96), backHaze * 0.44);

        gl_FragColor = vec4(col, alpha);
      }
    `,transparent:!0,depthWrite:!0,toneMapped:!1}),b=new S.Mesh(o,p);return b.renderOrder=1,b}function ce(e=5,t=.014,a=.26){let i=[],n=[],r=[];for(let o=0;o<=e;o++){let c=o/e,p=o===e?0:Math.pow(1-c,.8)*(.88+.28*Math.sin(c*Math.PI*.85)),b=t*p,l=c,m=c*c*a;o===e?(i.push(0,l,m),n.push(.5,c)):(i.push(-b,l,m),n.push(0,c),i.push(b,l,m),n.push(1,c))}for(let o=0;o<e;o++){let c=o*2;if(o<e-1){let p=(o+1)*2;r.push(c,c+1,p),r.push(c+1,p+1,p)}else{let p=e*2;r.push(c,c+1,p)}}let s=new S.BufferGeometry;return s.setAttribute("position",new S.Float32BufferAttribute(i,3)),s.setAttribute("uv",new S.Float32BufferAttribute(n,2)),s.setIndex(r),s}function ke(e,t=3200){let a=ce(5,.0135,.28),i=new S.InstancedBufferGeometry;i.index=a.index,i.attributes.position=a.attributes.position,i.attributes.uv=a.attributes.uv;let n=new Float32Array(t*3),r=new Float32Array(t*4),s=new Float32Array(t*3),o=ne(20260722),c=340,p=[],b=0;for(;p.length<c&&b<2500;){b++;let g=-.2+Math.pow(o(),.88)*3.25,u=-1.15+o()*3.05;g-J(u)<.02||u<-1.25||u>1.95||p.push({x:g,z:u,hue:o(),size:.72+o()*.56})}let l=0,m=0;for(let g=0;g<26;g++){let u=g<14,v=k.x+(u?.28+o()*.28:-.16+o()*.3),x=k.z+(u?.4+o()*.16:.38+o()*.14),P=U(v,x);n[l*3+0]=v,n[l*3+1]=P-.006,n[l*3+2]=x,r[l*4+0]=.8+o()*.45,r[l*4+1]=.072+o()*.044,r[l*4+2]=o()*Math.PI*2,r[l*4+3]=.25+o()*.35,s[l*3+0]=.45+o()*.55,s[l*3+1]=.9+o()*.2,s[l*3+2]=o()*Math.PI*2,l++}for(;l<t&&m<t*8;){m++;let g,u,v;if(o()<.66&&p.length>0){let F=p[Math.floor(o()*p.length)],B=o()*Math.PI*2,G=Math.sqrt(o())*.16;g=F.x+Math.cos(B)*G,u=F.z+Math.sin(B)*G,v=F.hue*.75+o()*.25}else o()<.28?(u=-.65+o()*2.55,g=J(u)+.02+o()*.28,v=.15+o()*.45):(g=-.22+o()*3.25,u=-1.1+o()*2.95,v=o());let x=J(u),P=g-x;if(P<0||u<-1.25||u>1.98)continue;let T=U(g,u),N=g-k.x,Y=u-k.z,q=Math.hypot(N,Y),y=Math.hypot(N*.9,(Y-.14)*1.1),C=Math.hypot(N+.4,Y-.1),h=.085+o()*.085;y<.4||C<.22?h=.028+o()*.032:y<.68?h=.062+o()*.058:g>1.65&&(h=.105+o()*.095),h*=L(0,.24,P)*.55+.45;let A=.75+o()*.55,M=o()*Math.PI*2,R=.24+o()*.42;n[l*3+0]=g,n[l*3+1]=T-.006,n[l*3+2]=u,r[l*4+0]=A,r[l*4+1]=h,r[l*4+2]=M,r[l*4+3]=R,s[l*3+0]=v,s[l*3+1]=.85+o()*.26,s[l*3+2]=o()*Math.PI*2,l++}i.instanceCount=l,i.setAttribute("aOffset",new S.InstancedBufferAttribute(n,3)),i.setAttribute("aScaleRot",new S.InstancedBufferAttribute(r,4)),i.setAttribute("aColorVar",new S.InstancedBufferAttribute(s,3));let w=new S.ShaderMaterial({uniforms:{uTime:e.uTime,uWindStrength:e.uWindStrength,uAudioEnergy:e.uAudioEnergy,uCharPos:e.uCharPos,uShadowRadius:e.uShadowRadius},vertexShader:`
      attribute vec3 aOffset;
      attribute vec4 aScaleRot;
      attribute vec3 aColorVar;

      uniform float uTime;
      uniform float uWindStrength;
      uniform float uAudioEnergy;

      varying vec2 vUv;
      varying vec3 vColorVar;
      varying vec3 vWorldPos;
      varying float vGust;

      void main() {
        vUv = uv;
        vColorVar = aColorVar;

        float wScale = aScaleRot.x;
        float hScale = aScaleRot.y;
        float rotY   = aScaleRot.z;
        float lean   = aScaleRot.w;

        vec3 local = vec3(position.x * wScale, position.y * hScale, position.z * hScale);

        float c = cos(rotY), s = sin(rotY);
        vec3 rot = vec3(c * local.x - s * local.z, local.y, s * local.x + c * local.z);

        // Flowing summer breeze gust waves rippling left-to-right across the meadow
        float wind = max(0.06, uWindStrength) * (1.0 + uAudioEnergy * 0.35);
        float t = uTime;
        float waveMain = sin(aOffset.x * 1.55 - t * 2.10 + aOffset.z * 0.78);
        float waveGust = sin(aOffset.x * 0.62 - t * 0.88 + aOffset.z * 0.40) * 0.5 + 0.5;
        float flutter  = sin(t * 4.0 + aColorVar.z) * 0.14;
        float bend = pow(uv.y, 1.72);

        float swayX = (0.34 * lean + (0.48 * waveMain + 0.52 * waveGust + flutter) * 0.40 * wind) * hScale * bend;
        float swayZ = (0.15 * cos(aOffset.x * 1.2 - t * 1.65 + aColorVar.z)) * hScale * bend * wind;
        float droopY = -0.22 * (swayX * swayX + swayZ * swayZ) / max(0.03, hScale);

        vec3 worldPos = aOffset + rot + vec3(swayX, droopY, swayZ);
        vWorldPos = worldPos;
        vGust = clamp(waveGust * 0.7 + waveMain * 0.3, 0.0, 1.0);

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,fragmentShader:`
      precision highp float;
      varying vec2 vUv;
      varying vec3 vColorVar;
      varying vec3 vWorldPos;
      varying float vGust;

      uniform vec2 uCharPos;
      uniform float uShadowRadius;

      void main() {
        float h = vUv.y;

        // Lush Makoto Shinkai gouache summer grass: rich emerald-teal roots -> vibrant green -> sunlit lime tips
        vec3 rootCol = mix(vec3(0.145, 0.455, 0.395), vec3(0.205, 0.545, 0.355), vColorVar.x);
        vec3 midCol  = mix(vec3(0.320, 0.735, 0.385), vec3(0.495, 0.835, 0.415), vColorVar.x);
        vec3 tipCol  = mix(vec3(0.765, 0.955, 0.485), vec3(0.925, 1.000, 0.645), vColorVar.x);

        vec3 col = mix(rootCol, midCol, smoothstep(0.08, 0.55, h));
        col = mix(col, tipCol, smoothstep(0.52, 0.96, h));

        // Sunlit wind-gust shimmer
        col += vec3(0.075, 0.095, 0.025) * vGust * smoothstep(0.45, 1.0, h);
        col *= vColorVar.y;

        // Grounded cool blue-emerald cast shadow beneath ALL 4 seated contacts (Hip, Hand.R, Boot.R, Boot.L)
        vec2 cRel = vWorldPos.xz - uCharPos;
        float r = max(0.15, uShadowRadius);
        float dHip   = length((cRel - vec2(0.02, 0.02)) * vec2(1.05, 1.32));
        float dHandR = length((cRel - vec2(-0.42, 0.14)) * vec2(2.15, 2.15));
        float dBootR = length((cRel - vec2(-0.02, 0.30)) * vec2(1.55, 1.80));
        float dBootL = length((cRel - vec2(0.42, 0.34)) * vec2(1.48, 1.62));
        float sMask = max(
          max(
            smoothstep(0.50 * r, 0.10 * r, dHip),
            smoothstep(0.26 * r, 0.04 * r, dHandR) * 0.82
          ),
          max(
            smoothstep(0.36 * r, 0.06 * r, dBootR) * 0.90,
            smoothstep(0.38 * r, 0.06 * r, dBootL) * 0.96
          )
        );
        float charShad = sMask * (1.0 - h * 0.42);
        col = mix(col, vec3(0.085, 0.265, 0.395), charShad * 0.76);

        // Cool atmospheric horizon blend at back of hill
        float backFade = smoothstep(-0.48, -1.35, vWorldPos.z);
        col = mix(col, vec3(0.44, 0.78, 0.95), backFade * 0.36);

        gl_FragColor = vec4(col, 1.0);
      }
    `,side:S.DoubleSide,toneMapped:!1}),f=new S.Mesh(i,w);return f.frustumCulled=!1,f.renderOrder=3,a.dispose(),f}function Re(e,t=80){let a=new S.PlaneGeometry(1,1),i=new S.InstancedBufferGeometry;i.index=a.index,i.attributes.position=a.attributes.position,i.attributes.uv=a.attributes.uv;let n=new Float32Array(t*3),r=new Float32Array(t*4),s=ne(991744),o=0,c=0;for(;o<t&&c<t*12;){c++;let l,m;if(s()<.48){let P=s()*Math.PI*2,T=.4+s()*.92;l=k.x+Math.cos(P)*T,m=k.z+Math.sin(P)*T*.72}else l=-.05+s()*2.75,m=-.7+s()*2.15;let w=J(m);if(l-w<.14||m<-.9||m>1.72)continue;let f=l-k.x,g=m-k.z;if(f>-.58&&f<.64&&g>-.26&&g<.6)continue;let u=U(l,m),v=.055+s()*.075;n[o*3+0]=l,n[o*3+1]=u+v,n[o*3+2]=m,r[o*4+0]=.032+s()*.024,r[o*4+1]=v,r[o*4+2]=s()*Math.PI*2;let x=s();r[o*4+3]=x<.68?0:x<.86?1:2,o++}i.instanceCount=o,i.setAttribute("aOffset",new S.InstancedBufferAttribute(n,3)),i.setAttribute("aMeta",new S.InstancedBufferAttribute(r,4));let p=new S.ShaderMaterial({uniforms:{uTime:e.uTime,uWindStrength:e.uWindStrength,uAudioEnergy:e.uAudioEnergy},vertexShader:`
      attribute vec3 aOffset;
      attribute vec4 aMeta;

      uniform float uTime;
      uniform float uWindStrength;
      uniform float uAudioEnergy;

      varying vec2 vUv;
      varying float vType;
      varying float vPhase;

      void main() {
        vUv = uv;
        vType = aMeta.w;
        vPhase = aMeta.z;

        float size = aMeta.x;
        float stemH = aMeta.y;
        float wind = max(0.06, uWindStrength) * (1.0 + uAudioEnergy * 0.35);

        float waveMain = sin(aOffset.x * 1.55 - uTime * 2.10 + aOffset.z * 0.78);
        float waveGust = sin(aOffset.x * 0.62 - uTime * 0.88 + aOffset.z * 0.40) * 0.5 + 0.5;
        float swayX = (0.06 + (0.48 * waveMain + 0.52 * waveGust) * 0.36 * wind) * stemH;
        float swayZ = 0.12 * cos(aOffset.x * 1.2 - uTime * 1.65 + aMeta.z) * stemH * wind;

        vec3 center = aOffset + vec3(swayX, 0.0, swayZ);

        vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camUp    = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec3 worldPos = center + (camRight * position.x + camUp * position.y) * size;

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,fragmentShader:`
      precision highp float;
      varying vec2 vUv;
      varying float vType;
      varying float vPhase;

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        float ang = atan(p.y, p.x) + vPhase;

        float petalEdge = 0.62 + 0.28 * cos(ang * 5.0);
        float petalMask = smoothstep(petalEdge + 0.08, petalEdge - 0.06, r);
        if (petalMask < 0.05) discard;

        float centerMask = smoothstep(0.30, 0.22, r);

        vec3 petalCol = vec3(0.99, 1.0, 0.99);
        vec3 centerCol = vec3(1.00, 0.88, 0.36);
        if (vType > 0.5 && vType < 1.5) {
          petalCol = vec3(1.00, 0.98, 0.74);
          centerCol = vec3(0.98, 0.78, 0.24);
        } else if (vType >= 1.5) {
          petalCol = vec3(0.68, 0.90, 1.00);
          centerCol = vec3(1.00, 0.94, 0.55);
        }

        petalCol = mix(petalCol, petalCol * vec3(0.84, 0.92, 0.98), smoothstep(0.1, -0.7, p.y) * 0.42);
        vec3 col = mix(petalCol, centerCol, centerMask);

        gl_FragColor = vec4(col, petalMask);
      }
    `,transparent:!0,depthWrite:!1,toneMapped:!1}),b=new S.Mesh(i,p);return b.frustumCulled=!1,b.renderOrder=4,a.dispose(),b}function Be(e){let a=ce(8,.025,.34),i=new S.InstancedBufferGeometry;i.index=a.index,i.attributes.position=a.attributes.position,i.attributes.uv=a.attributes.uv;let n=new Float32Array(156),r=new Float32Array(208),s=new Float32Array(156),o=ne(420799);for(let v=0;v<52;v++){let x=v/51,P=1.98+o()*.42,T=.18+Math.pow(x,.84)*1.24+(o()-.5)*.06,Y=.22+(P-2)*.06-.065-o()*.035,q=L(.62,1.12,T),y=L(.18,.38,T)*(1-L(.56,.8,T)),C=.15+o()*.11;C*=1-y*.32,C+=q*(.2+o()*.25);let h=.74+o()*.56+q*.26,A=-.35+o()*.75,M=.38+o()*.44;n[v*3+0]=T,n[v*3+1]=Y,n[v*3+2]=P,r[v*4+0]=h,r[v*4+1]=C,r[v*4+2]=A,r[v*4+3]=M,s[v*3+0]=o(),s[v*3+1]=.96+o()*.08,s[v*3+2]=o()*Math.PI*2}i.instanceCount=52,i.setAttribute("aOffset",new S.InstancedBufferAttribute(n,3)),i.setAttribute("aScaleRot",new S.InstancedBufferAttribute(r,4)),i.setAttribute("aColorVar",new S.InstancedBufferAttribute(s,3));let c=new S.ShaderMaterial({uniforms:{uTime:e.uTime,uWindStrength:e.uWindStrength,uAudioEnergy:e.uAudioEnergy},vertexShader:`
      attribute vec3 aOffset;
      attribute vec4 aScaleRot;
      attribute vec3 aColorVar;

      uniform float uTime;
      uniform float uWindStrength;
      uniform float uAudioEnergy;

      varying vec2 vUv;
      varying vec3 vColorVar;

      void main() {
        vUv = uv;
        vColorVar = aColorVar;

        float wScale = aScaleRot.x;
        float hScale = aScaleRot.y;
        float rotY   = aScaleRot.z;
        float lean   = aScaleRot.w;

        vec3 local = vec3(position.x * wScale, position.y * hScale, position.z * hScale);
        float c = cos(rotY), s = sin(rotY);
        vec3 rot = vec3(c * local.x - s * local.z, local.y, s * local.x + c * local.z);

        float wind = max(0.08, uWindStrength) * (1.0 + uAudioEnergy * 0.28);
        float t = uTime;
        float bend = pow(uv.y, 1.65);

        float sway = (sin(t * 1.12 + aColorVar.z + aOffset.x * 1.1) * 0.22 +
                      sin(t * 0.52 - aOffset.x * 0.7) * 0.14) * wind;
        float dispX = (0.36 * lean + sway) * hScale * bend;
        float dispZ = 0.06 * cos(t * 0.92 + aColorVar.z) * hScale * bend * wind;
        float droopY = -0.18 * (dispX * dispX) / max(0.06, hScale);

        vec3 worldPos = aOffset + rot + vec3(dispX, droopY, dispZ);
        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,fragmentShader:`
      precision highp float;
      varying vec2 vUv;
      varying vec3 vColorVar;

      void main() {
        float h = vUv.y;
        // Exact Blue Sky (\u9752\u7A7A) backlit yellow-lime anime grass (#C8F680 -> #E9FFA4 -> #F5FFB1)
        vec3 baseCol = mix(vec3(0.68, 0.93, 0.48), vec3(0.80, 0.97, 0.54), vColorVar.x);
        vec3 midCol  = vec3(0.914, 1.000, 0.643); // #E9FFA4
        vec3 tipCol  = vec3(0.961, 1.000, 0.694); // #F5FFB1

        vec3 col = mix(baseCol, midCol, smoothstep(0.05, 0.48, h));
        col = mix(col, tipCol, smoothstep(0.45, 0.94, h));

        gl_FragColor = vec4(col * vColorVar.y, 1.0);
      }
    `,side:S.DoubleSide,toneMapped:!1}),p=new S.Mesh(i,c);p.frustumCulled=!1,p.renderOrder=20,a.dispose();let b=[{x:.78,y:.16,z:2.08,h:.56,w:.052,lean:.22,phase:.6},{x:1,y:.16,z:2.12,h:.68,w:.058,lean:-.24,phase:1.9},{x:1.19,y:.17,z:2.04,h:.6,w:.052,lean:-.15,phase:3.2}],l=new S.PlaneGeometry(1,1,1,12);l.translate(0,.5,0);let m=new S.InstancedBufferGeometry;m.index=l.index,m.attributes.position=l.attributes.position,m.attributes.uv=l.attributes.uv;let w=new Float32Array(b.length*3),f=new Float32Array(b.length*4);b.forEach((v,x)=>{w[x*3+0]=v.x,w[x*3+1]=v.y,w[x*3+2]=v.z,f[x*4+0]=v.w,f[x*4+1]=v.h,f[x*4+2]=v.lean,f[x*4+3]=v.phase}),m.instanceCount=b.length,m.setAttribute("aOffset",new S.InstancedBufferAttribute(w,3)),m.setAttribute("aParams",new S.InstancedBufferAttribute(f,4));let g=new S.ShaderMaterial({uniforms:{uTime:e.uTime,uWindStrength:e.uWindStrength,uAudioEnergy:e.uAudioEnergy},vertexShader:`
      attribute vec3 aOffset;
      attribute vec4 aParams;
      uniform float uTime;
      uniform float uWindStrength;
      uniform float uAudioEnergy;
      varying vec2 vUv;

      void main() {
        vUv = uv;
        float w = aParams.x;
        float h = aParams.y;
        float lean = aParams.z;
        float phase = aParams.w;

        float wind = max(0.08, uWindStrength) * (1.0 + uAudioEnergy * 0.25);
        float bend = pow(uv.y, 1.6);
        float sway = (sin(uTime * 1.05 + phase) * 0.14 + sin(uTime * 0.48 + phase * 1.7) * 0.08) * wind;

        vec3 local = vec3(position.x * w, position.y * h, 0.0);
        local.x += (lean * 0.22 + sway) * h * bend;

        vec3 worldPos = aOffset + local;
        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,fragmentShader:`
      precision highp float;
      varying vec2 vUv;

      void main() {
        float x = (vUv.x - 0.5) * 2.0;
        float y = vUv.y;

        // Slender gracefully curving stem (y < 0.58) + iconic fuzzy backlit foxtail seed head (y in 0.52..0.99)
        float stemHalf = mix(0.13, 0.065, y);
        float stemMask = smoothstep(stemHalf + 0.04, stemHalf - 0.02, abs(x)) * step(y, 0.60);

        float ht = clamp((y - 0.52) / 0.47, 0.0, 1.0);
        float headWidth = sin(pow(ht, 0.68) * 3.14159) * 0.92;
        // Distinct feathery anime foxtail bristles catching golden-lime backlight!
        float bristle = 0.78 + 0.26 * sin(y * 125.0 - abs(x) * 16.0);
        float headMask = smoothstep(headWidth * bristle + 0.07, headWidth * bristle - 0.06, abs(x)) * step(0.52, y);

        float alpha = clamp(max(stemMask, headMask), 0.0, 1.0);
        if (alpha < 0.14) discard;

        vec3 col = mix(vec3(0.87, 0.985, 0.59), vec3(0.975, 1.000, 0.720), smoothstep(0.30, 0.88, y));
        // Subtle glowing backlit rim along foxtail silhouette
        col += vec3(0.03, 0.04, 0.01) * smoothstep(0.45, 0.95, abs(x) / max(0.1, headWidth)) * step(0.52, y);
        gl_FragColor = vec4(col, alpha);
      }
    `,transparent:!0,side:S.DoubleSide,depthWrite:!0,toneMapped:!1}),u=new S.Mesh(m,g);return u.frustumCulled=!1,u.renderOrder=21,l.dispose(),{bladeMesh:p,plumeMesh:u}}function ve(){let e=new S.Group;e.name="LakesideMeadow";let t={uTime:{value:0},uWindStrength:{value:1},uAudioEnergy:{value:0},uCharPos:{value:new S.Vector2(k.x,k.z)},uShadowRadius:{value:1}},a=Te(t),i=ke(t,3200),n=Re(t,80),r=Be(t);return e.add(a),e.add(i),e.add(n),e.add(r.bladeMesh),e.add(r.plumeMesh),{group:e,sharedUniforms:t,setCharacterAnchor(s,o,c=1){t.uCharPos.value.set(s,o),t.uShadowRadius.value=c},update(s,o){t.uTime.value=s,t.uWindStrength.value=o.windStrength,t.uAudioEnergy.value=o.audioEnergy},dispose(){e.traverse(s=>{s.geometry&&s.geometry.dispose(),s.material&&s.material.dispose()})}}}var W=window.THREE;function We(e){let t=e>>>0;return function(){t|=0,t=t+1831565813|0;let a=Math.imul(t^t>>>15,1|t);return a=a+Math.imul(a^a>>>7,61|a)^a,((a^a>>>14)>>>0)/4294967296}}function de(){let e=new W.Group;e.name="SummerParticles";let t=We(884210),a=64,i=new Float32Array(a*3),n=new Float32Array(a*4);for(let u=0;u<a;u++){let v=u<42,x=v?-.25+t()*2.65:-2.1+t()*4.4,P=v?-.22+t()*.92:.1+t()*1.65,T=v?-.2+t()*1.95:-.8+t()*2.1;i[u*3+0]=x,i[u*3+1]=P,i[u*3+2]=T,n[u*4+0]=28+t()*44,n[u*4+1]=t()*Math.PI*2,n[u*4+2]=.45+t()*.85,n[u*4+3]=t()}let r=new W.BufferGeometry;r.setAttribute("position",new W.BufferAttribute(i,3)),r.setAttribute("aMeta",new W.BufferAttribute(n,4));let s={uTime:{value:0},uPixelRatio:{value:1},uWindStrength:{value:1},uAudioEnergy:{value:0},uDensity:{value:1}},o=new W.ShaderMaterial({uniforms:s,vertexShader:`
      attribute vec4 aMeta;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uWindStrength;
      uniform float uAudioEnergy;

      varying float vTwinkle;
      varying float vColorMix;

      void main() {
        float size = aMeta.x;
        float phase = aMeta.y;
        float spd = aMeta.z;
        vColorMix = aMeta.w;

        float t = uTime * spd;
        // Lazy upward float & gentle summer breeze drift wrapping smoothly
        vec3 p = position;
        p.x += sin(t * 0.72 + phase) * 0.16 + fract(t * 0.035 * max(0.2, uWindStrength) + phase * 0.159) * 0.65 - 0.32;
        p.y += fract(t * 0.065 + phase * 0.318) * 0.58 - 0.14 + sin(t * 1.15 + phase * 1.3) * 0.05;
        p.z += cos(t * 0.61 + phase * 0.8) * 0.12;

        float lifeFade = sin(fract(t * 0.065 + phase * 0.318) * 3.14159);
        float pulse = 0.52 + 0.48 * sin(uTime * (1.4 + spd * 0.9) + phase * 2.1);
        vTwinkle = lifeFade * (pulse + uAudioEnergy * 0.55);

        vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPos;
        gl_PointSize = size * uPixelRatio * (3.6 / max(1.2, -mvPos.z)) * (0.85 + 0.25 * pulse + uAudioEnergy * 0.28);
      }
    `,fragmentShader:`
      precision highp float;
      varying float vTwinkle;
      varying float vColorMix;
      uniform float uDensity;

      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c) * 2.0;
        if (d > 1.0) discard;

        // Crisp bright core + dreamy soft cyan-white anime bokeh halo (just like Blue Sky!)
        float core = exp(-d * d * 12.5);
        float halo = pow(max(0.0, 1.0 - d), 2.6) * 0.65;

        vec3 cyanHalo = vec3(0.486, 0.910, 1.000); // #7CE8FF
        vec3 warmHalo = vec3(0.950, 1.000, 0.780); // warm summer sunlight mote
        vec3 coreCol  = vec3(0.940, 1.000, 1.000); // #E8FFFF

        vec3 col = mix(cyanHalo, warmHalo, vColorMix * 0.45) * halo + coreCol * core;
        float alpha = clamp((core * 1.15 + halo * 0.92) * vTwinkle * min(1.3, uDensity), 0.0, 1.0);
        gl_FragColor = vec4(col, alpha * 0.95);
      }
    `,transparent:!0,depthWrite:!1,blending:W.AdditiveBlending,toneMapped:!1}),c=new W.Points(r,o);c.frustumCulled=!1,c.renderOrder=25,e.add(c);let p=26,b=new Float32Array(p*3),l=new Float32Array(p*4);for(let u=0;u<p;u++)b[u*3+0]=-2.4+t()*4.8,b[u*3+1]=-.15+t()*1.95,b[u*3+2]=-.35+t()*2.05,l[u*4+0]=8+t()*9,l[u*4+1]=t()*Math.PI*2,l[u*4+2]=.55+t()*.65,l[u*4+3]=t();let m=new W.BufferGeometry;m.setAttribute("position",new W.BufferAttribute(b,3)),m.setAttribute("aMeta",new W.BufferAttribute(l,4));let w={uTime:{value:0},uPixelRatio:{value:1},uWindStrength:{value:1},uDensity:{value:1}},f=new W.ShaderMaterial({uniforms:w,vertexShader:`
      attribute vec4 aMeta;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uWindStrength;

      varying float vAngle;
      varying float vAlpha;

      void main() {
        float size = aMeta.x;
        float phase = aMeta.y;
        float spd = aMeta.z;

        float wind = max(0.15, uWindStrength);
        float cycle = fract(uTime * 0.042 * spd * (0.5 + 0.5 * wind) + aMeta.w);
        vec3 p = position;
        p.x = mix(-2.6, 2.7, cycle);
        p.y += sin(uTime * 1.3 * spd + phase) * 0.14 - cycle * 0.35 + 0.20;
        p.z += cos(uTime * 0.9 * spd + phase) * 0.10;

        vAngle = uTime * (1.8 + spd) + phase;
        vAlpha = sin(cycle * 3.14159);

        vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPos;
        gl_PointSize = size * uPixelRatio * (3.6 / max(1.2, -mvPos.z));
      }
    `,fragmentShader:`
      precision highp float;
      varying float vAngle;
      varying float vAlpha;
      uniform float uDensity;

      void main() {
        vec2 c = (gl_PointCoord - 0.5) * 2.0;
        float ca = cos(vAngle), sa = sin(vAngle);
        vec2 r = mat2(ca, -sa, sa, ca) * c;

        // Soft elliptical sunlit anime flower petal silhouette
        float d = length(vec2(r.x * 1.15, r.y * 2.15));
        float mask = smoothstep(0.95, 0.45, d);
        if (mask < 0.05) discard;

        vec3 col = mix(vec3(0.95, 0.99, 1.0), vec3(1.0, 0.99, 0.88), smoothstep(-0.5, 0.6, r.x));
        gl_FragColor = vec4(col, mask * vAlpha * min(1.0, uDensity) * 0.82);
      }
    `,transparent:!0,depthWrite:!1,toneMapped:!1}),g=new W.Points(m,f);return g.frustumCulled=!1,g.renderOrder=26,e.add(g),{group:e,update(u,v){let x=v.sparkleDensity,P=Math.round(Math.min(a,Math.max(0,32*x))),T=Math.round(Math.min(p,Math.max(0,14*x)));r.setDrawRange(0,P),m.setDrawRange(0,T),s.uTime.value=u,s.uPixelRatio.value=v.pixelRatio,s.uWindStrength.value=v.windStrength,s.uAudioEnergy.value=v.audioEnergy,s.uDensity.value=x,w.uTime.value=u,w.uPixelRatio.value=v.pixelRatio,w.uWindStrength.value=v.windStrength,w.uDensity.value=x},dispose(){r.dispose(),o.dispose(),m.dispose(),f.dispose()}}}var E=window.THREE,ze=window.THREE_GLTFLoader,pe={hair_mint:{lit:"#7EE2AE",shadow:"#52B488",rim:"#F4FFE8",rimStrength:.28,grassBounce:.08,specStrength:0,rampMid:.16},ahoge_gem:{lit:"#2A3F88",shadow:"#162048",rim:"#92D4FF",rimStrength:.55,grassBounce:.04,specStrength:.42,rampMid:.16},metal_grey:{lit:"#CFD4DC",shadow:"#92A6C2",rim:"#FFFFFF",rimStrength:.34,grassBounce:.18,specStrength:.18,rampMid:.14},white:{lit:"#FFFDF8",shadow:"#C6DCF8",rim:"#FFFFFF",rimStrength:.26,grassBounce:.18,specStrength:0,rampMid:.12},glasses_frame:{lit:"#363042",shadow:"#211C2E",rim:"#B8E0FF",rimStrength:.36,grassBounce:.04,specStrength:.22,rampMid:.16},dress_dark:{lit:"#2E2940",shadow:"#1C1830",rim:"#9FD0FF",rimStrength:.24,grassBounce:.16,specStrength:0,rampMid:.16},glove_dark:{lit:"#24242A",shadow:"#14141C",rim:"#96CCFF",rimStrength:.2,grassBounce:.14,specStrength:0,rampMid:.16}},_e=`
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
`,He=`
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

  // Crisp 2-step anime cel edge (\xB10.028) for clean graphic illustration look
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
`;function Le(e){if(!e)return null;let t=e.toLowerCase();if(t.includes("outline"))return"outline_black";if(t.includes("eye"))return"eye_black";for(let a of Object.keys(pe))if(t.includes(a))return a;return null}function me(e,t){let a=e&&e.name||"",i=Le(a);if(i==="outline_black"){let c=new E.MeshBasicMaterial({color:new E.Color("#09080E"),side:e?e.side:E.FrontSide,toneMapped:!1});return c.name=a||"outline_black",c}if(i==="eye_black"){let c=new E.MeshBasicMaterial({color:new E.Color("#0A0A0E"),side:e?e.side:E.DoubleSide,toneMapped:!1});return c.name=a||"eye_black",c}let n=pe[i],r,s;n?(r=new E.Color(n.lit),s=new E.Color(n.shadow)):(r=e&&e.color?e.color.clone():new E.Color("#EAEAEA"),s=r.clone().multiply(new E.Color("#84A8D8")));let o=new E.ShaderMaterial({uniforms:{uLitColor:{value:r},uShadowColor:{value:s},uRimColor:{value:new E.Color(n?n.rim:"#FFFCE0")},uRimStrength:{value:n?n.rimStrength:.25},uGrassBounce:{value:n?n.grassBounce:.12},uSpecStrength:{value:n?n.specStrength:0},uRampMid:{value:n?n.rampMid:.15},uSunBoost:t.uSunBoost,uGroundY:t.uGroundY},vertexShader:_e,fragmentShader:He,side:e?e.side:E.DoubleSide,toneMapped:!1});return o.name=a||"anime_cel",o}function X(e,t){let a=null;return e.traverse(i=>{if(a||!i.isBone)return;let n=i.name||"";for(let r of t)if(n===r||n.toLowerCase()===r.toLowerCase()){a=i;return}}),a||(e.traverse(i=>{if(a||!i.isBone)return;let n=(i.name||"").toLowerCase();for(let r of t)if(n.includes(r.toLowerCase())){a=i;return}}),a)}function fe(e,t){let a=new E.Group;a.name="GothRobotGirlContainer";let i=t(e.x,e.z);a.position.set(e.x,i,e.z);let n={uSunBoost:{value:1},uGroundY:{value:i}},r=null,s=null,o=null,c=!1,p=null,b=1,l=1,m=-.34,w=-.006,f={head:null,neck:null,twinL:null,twinR:null,ahoge1:null,ahoge2:null},g={yaw:0,pitch:0},u=new E.Quaternion,v=new E.Euler(0,0,0,"YXZ");function x(){if(!r)return;let y=b*l;r.scale.setScalar(y),r.position.y=w,r.rotation.y=m}function P(y){let C=new Map;y.traverse(h=>{if(h.isMesh){if(h.frustumCulled=!1,h.renderOrder=10,Array.isArray(h.material))h.material=h.material.map(A=>{let M=A?A.uuid:"null";return C.has(M)||C.set(M,me(A,n)),C.get(M)});else if(h.material){let A=h.material.uuid;C.has(A)||C.set(A,me(h.material,n)),h.material=C.get(A)}}})}function T(y){y.updateMatrixWorld(!0);let C=new E.Box3,h=new E.Vector3,A=!1;return y.traverse(M=>{if(!M.isMesh||!M.geometry)return;let R=M.geometry.attributes.position;if(R){if(M.isSkinnedMesh&&M.skeleton){M.skeleton.update();let F=Math.max(1,Math.floor(R.count/1200));for(let B=0;B<R.count;B+=F)h.fromBufferAttribute(R,B),M.applyBoneTransform(B,h),h.applyMatrix4(M.matrixWorld),C.expandByPoint(h),A=!0}else if(M.geometry.computeBoundingBox(),M.geometry.boundingBox){let F=M.geometry.boundingBox.clone().applyMatrix4(M.matrixWorld);C.union(F),A=!0}}}),A?C:new E.Box3(new E.Vector3(-.3,0,-.3),new E.Vector3(.3,1.2,.3))}function N(y){if(r=y.scene,r.name="GothRobotGirlSeated",P(r),f.head=X(r,["Head"]),f.neck=X(r,["Neck"]),f.twinL=X(r,["TwinDrill_L","TwinDrill.L"]),f.twinR=X(r,["TwinDrill_R","TwinDrill.R"]),f.ahoge1=X(r,["Ahoge_01","Ahoge.01"]),f.ahoge2=X(r,["Ahoge_02","Ahoge.02"]),a.add(r),y.animations&&y.animations.length>0){s=new E.AnimationMixer(r);let M=y.animations.find(R=>R.name.toLowerCase().includes("seated"))||y.animations.find(R=>R.name.toLowerCase().includes("idle"))||y.animations[0];o=s.clipAction(M),o.setLoop(E.LoopRepeat,1/0),o.play(),s.setTime(0)}let C=a.position.clone();a.position.set(0,0,0),a.updateMatrixWorld(!0),r.position.set(0,0,0),r.rotation.set(0,0,0),r.scale.setScalar(1);let h=T(r);a.position.copy(C),a.updateMatrixWorld(!0);let A=Math.max(.2,h.max.y-h.min.y);return b=E.MathUtils.clamp(1.2/A,.72,1.3),x(),c=!0,p=null,{rawHeight:A,baseScale:b,boundsMin:h.min.toArray(),boundsMax:h.max.toArray(),clipName:o?o.getClip().name:null,bonesFound:Object.fromEntries(Object.entries(f).map(([M,R])=>[M,R?R.name:null]))}}function Y(y="assets/goth_robot_girl_seated.glb"){let C=new ze;return new Promise(h=>{C.load(y,A=>{let M=N(A);h({ok:!0,info:M})},void 0,A=>{if(typeof window.__SEATED_GLB_B64__=="string"&&window.__SEATED_GLB_B64__.length>100)try{let M=atob(window.__SEATED_GLB_B64__),R=new Uint8Array(M.length);for(let F=0;F<M.length;F++)R[F]=M.charCodeAt(F);C.parse(R.buffer,"",F=>{let B=N(F);h({ok:!0,info:B,source:"inline-fallback"})},F=>{p=String(F),h({ok:!1,error:p})});return}catch(M){p=String(M)}else p=A&&A.message?A.message:String(A);h({ok:!1,error:p})})})}function q(y,C,h){if(n.uSunBoost.value=.78+.22*h.sunbeamIntensity+h.audioEnergy*.08,Math.abs(l-h.characterScale)>1e-4&&(l=h.characterScale,x()),!c||!r)return;s&&s.update(y);let A=h.headTracking?E.MathUtils.clamp((h.mouseX-.32)*.22,-.175,.175):0,M=h.headTracking?E.MathUtils.clamp(-h.mouseY*.12,-.105,.105):0,R=1-Math.exp(-y*4.5);g.yaw+=(A-g.yaw)*R,g.pitch+=(M-g.pitch)*R,f.neck&&(v.set(g.pitch*.35,g.yaw*.35,0,"YXZ"),u.setFromEuler(v),f.neck.quaternion.multiply(u)),f.head&&(v.set(g.pitch*.65,g.yaw*.65,-g.yaw*.12,"YXZ"),u.setFromEuler(v),f.head.quaternion.multiply(u));let F=h.windStrength*(1+h.audioEnergy*.28);if(F>.01){let B=Math.sin(C*1.35)*.5+Math.sin(C*2.45+.8)*.3+Math.sin(C*.55)*.2;if(f.twinL&&(v.set(.012*B*F,0,-.028*(.4+B)*F,"XYZ"),u.setFromEuler(v),f.twinL.quaternion.multiply(u)),f.twinR&&(v.set(-.01*B*F,0,-.024*(.4+B*.9)*F,"XYZ"),u.setFromEuler(v),f.twinR.quaternion.multiply(u)),f.ahoge1){let G=Math.sin(C*2.1+.4)*.65+Math.sin(C*3.8)*.35;v.set(.018*G*F,0,-.036*G*F,"XYZ"),u.setFromEuler(v),f.ahoge1.quaternion.multiply(u)}if(f.ahoge2){let G=Math.sin(C*2.1-.35)*.65+Math.sin(C*3.8-.5)*.35;v.set(.022*G*F,0,-.044*G*F,"XYZ"),u.setFromEuler(v),f.ahoge2.quaternion.multiply(u)}}}return{container:a,load:Y,update:q,isLoaded:()=>c,getLoadError:()=>p,setPlacement(y={}){typeof y.x=="number"&&(e.x=y.x),typeof y.z=="number"&&(e.z=y.z),typeof y.baseYaw=="number"&&(m=y.baseYaw),typeof y.seatSinkY=="number"&&(w=y.seatSinkY),typeof y.baseScale=="number"&&(b=y.baseScale);let C=t(e.x,e.z);a.position.set(e.x,C,e.z),n.uGroundY.value=C,x()},setAnimationTime(y){s&&s.setTime(y)}}}var H=window.THREE,d={windStrength:1,mouseParallax:.7,headTracking:!0,audioReactive:!0,sparkleDensity:1,turbineSpeed:1,sunbeamIntensity:1,characterScale:1,qualityPreset:"balanced",showClock:!1,targetMouseX:0,targetMouseY:0,mouseX:0,mouseY:0,parallaxX:0,parallaxY:0,audioEnergy:0,rawAudioEnergy:0,aspect:window.innerWidth/Math.max(1,window.innerHeight),pixelRatio:1},De=document.getElementById("wallpaper-canvas"),z=new H.WebGLRenderer({canvas:De,antialias:!0,alpha:!1,powerPreference:"high-performance",preserveDrawingBuffer:!1});z.outputColorSpace=H.SRGBColorSpace;z.toneMapping=H.NoToneMapping;z.shadowMap.enabled=!1;z.setClearColor(1068995,1);function Ge(){let e=window.devicePixelRatio||1,t=window.innerWidth;return d.qualityPreset==="high"?Math.min(e,1.5):d.qualityPreset==="saver"?Math.min(e,t>=2200?.85:1):Math.min(e,t>=2200?1:1.25)}function Ie(){return d.qualityPreset==="saver"?30:60}var $=new H.Scene,j=new H.Vector3(0,1.12,4.45),ee=new H.Vector3(0,.86,0),O=new H.PerspectiveCamera(34,window.innerWidth/Math.max(1,window.innerHeight),.1,60);O.position.copy(j);O.lookAt(ee);var be=ue();$.add(be.mesh);var K=ve();$.add(K.group);var ye=de();$.add(ye.group);var V=fe(k,U);$.add(V.container);var xe=null;V.load("assets/goth_robot_girl_seated.glb").then(e=>{xe=e,e.ok?K.setCharacterAnchor(k.x,k.z,d.characterScale):console.info("[Wallpaper] Character GLB not yet present or failed to load:",e.error)});function le(){let e=Math.max(1,window.innerWidth),t=Math.max(1,window.innerHeight),a=Ge();d.aspect=e/t,d.pixelRatio=a,O.aspect=d.aspect,O.updateProjectionMatrix(),z.setPixelRatio(a),z.setSize(e,t,!1)}window.addEventListener("resize",le,{passive:!0});le();window.addEventListener("mousemove",e=>{let t=e.clientX/Math.max(1,window.innerWidth)*2-1,a=-(e.clientY/Math.max(1,window.innerHeight)*2-1);d.targetMouseX=H.MathUtils.clamp(t,-1,1),d.targetMouseY=H.MathUtils.clamp(a,-1,1)},{passive:!0});window.addEventListener("mouseleave",()=>{d.targetMouseX=0,d.targetMouseY=0},{passive:!0});var ie=document.getElementById("clock-overlay"),Ne=document.getElementById("clock-time"),Ye=document.getElementById("clock-date"),he=-1;function Se(){if(!ie)return;if(!d.showClock){ie.classList.add("hidden");return}ie.classList.remove("hidden");let e=new Date;if(e.getMinutes()!==he){he=e.getMinutes();let t=String(e.getHours()).padStart(2,"0"),a=String(e.getMinutes()).padStart(2,"0");Ne.textContent=`${t}:${a}`;let i=["SUN","MON","TUE","WED","THU","FRI","SAT"],n=["JAN","FEB","MAR","APR","MAY","JUN","JUL","AUG","SEP","OCT","NOV","DEC"];Ye.textContent=`${i[e.getDay()]} \xB7 ${n[e.getMonth()]} ${e.getDate()}`}}window.wallpaperPropertyListener={applyUserProperties(e){e&&(e.wind_strength&&(d.windStrength=e.wind_strength.value/100),e.mouse_parallax&&(d.mouseParallax=e.mouse_parallax.value/100),e.head_tracking&&(d.headTracking=!!e.head_tracking.value),e.audio_reactive&&(d.audioReactive=!!e.audio_reactive.value),e.sparkle_density&&(d.sparkleDensity=e.sparkle_density.value/100),e.turbine_speed&&(d.turbineSpeed=e.turbine_speed.value/100),e.sunbeam_intensity&&(d.sunbeamIntensity=e.sunbeam_intensity.value/100),e.character_scale&&(d.characterScale=e.character_scale.value/100,K.setCharacterAnchor(k.x,k.z,d.characterScale)),e.quality_preset&&(d.qualityPreset=String(e.quality_preset.value||"balanced"),le()),e.show_clock&&(d.showClock=!!e.show_clock.value,Se()))},setPaused(e){Me=!!e}};typeof window.wallpaperRegisterAudioListener=="function"&&window.wallpaperRegisterAudioListener(e=>{if(!d.audioReactive||!e||e.length===0){d.rawAudioEnergy=0;return}let t=0,a=Math.min(24,e.length);for(let n=0;n<a;n++)t+=Math.min(1,e[n]||0);let i=e.length>=128?64:0;if(i>0){for(let n=0;n<a;n++)t+=Math.min(1,e[i+n]||0);d.rawAudioEnergy=Math.min(1,t/(a*2)*1.8)}else d.rawAudioEnergy=Math.min(1,t/a*1.8)});var Me=!1,D=0,te=performance.now(),ge=0,se=0,Q=0,Ce=60,we=new H.Vector3;document.addEventListener("visibilitychange",()=>{document.hidden||(te=performance.now())});function ae(e){D+=e;let t=1-Math.exp(-e*4.2);d.mouseX+=(d.targetMouseX-d.mouseX)*t,d.mouseY+=(d.targetMouseY-d.mouseY)*t,d.parallaxX=d.mouseX*d.mouseParallax,d.parallaxY=d.mouseY*d.mouseParallax;let a=d.audioReactive?d.rawAudioEnergy:0,i=1-Math.exp(-e*(a>d.audioEnergy?10:3.2));d.audioEnergy+=(a-d.audioEnergy)*i;let n=Math.sin(D*.35)*.018,r=Math.cos(D*.27)*.012;O.position.set(j.x+d.parallaxX*.14+n,j.y+d.parallaxY*.065+r,j.z),we.set(ee.x+d.parallaxX*.04,ee.y+d.parallaxY*.025,ee.z),O.lookAt(we),be.update(D,d),K.update(D,d),ye.update(D,d),V.update(e,D,d),d.showClock&&Se(),z.render($,O)}function Ae(e){if(requestAnimationFrame(Ae),Me||document.hidden){te=e;return}let t=1e3/Ie();if(e-ge<t-1.5)return;let a=Math.min(.05,Math.max(.001,(e-te)/1e3));te=e,ge=e,ae(a),se++,Q+=a,Q>=1&&(Ce=Math.round(se/Q),se=0,Q=0)}requestAnimationFrame(Ae);window.__WALLPAPER_DEBUG__={getStats(){return{simTime:D,measuredFps:Ce,drawCalls:z.info.render.calls,triangles:z.info.render.triangles,resolution:[z.domElement.width,z.domElement.height],pixelRatio:d.pixelRatio,characterLoaded:V.isLoaded(),characterLoadResult:xe}},setTime(e){D=e,V.setAnimationTime(e),ae(.001)},setMouse(e,t){d.targetMouseX=e,d.targetMouseY=t,d.mouseX=e,d.mouseY=t,ae(.001)},setPlacement(e){V.setPlacement(e),K.setCharacterAnchor(k.x,k.z,d.characterScale),ae(.001)},state:d};})();
