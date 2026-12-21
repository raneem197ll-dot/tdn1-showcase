import * as THREE from 'three';

export const GOLD = 0xc5a664;
const rnd = (() => { let s = 1337; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; })();
export const srand = rnd;

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

/** Horizontal brushed-metal streaks, used as roughness + bump. */
function brushedTexture() {
  const c = canvas(512, 512), g = c.getContext('2d');
  g.fillStyle = '#808080'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) {
    const y = rnd() * 512, v = 90 + rnd() * 110, len = 80 + rnd() * 420, x = rnd() * 512;
    g.fillStyle = `rgba(${v},${v},${v},${0.08 + rnd() * 0.18})`; g.fillRect(x, y, len, 1);
    g.fillRect(x - 512, y, len, 1);
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}

/** Top-down floor: dark stone with fine gold inlay rings (review cycles) and radial ticks. */
function rotundaFloorTexture() {
  const S = 2048, c = canvas(S, S), g = c.getContext('2d'), m = S / 2;
  g.fillStyle = '#16181b'; g.fillRect(0, 0, S, S);
  // grain
  for (let i = 0; i < 90000; i++) { const v = 14 + rnd() * 22; g.fillStyle = `rgba(${v},${v},${v + 2},.35)`; g.fillRect(rnd() * S, rnd() * S, 2, 2); }
  g.translate(m, m);
  const R = (r) => (r / 15.6) * m;
  const ring = (r, w, a, col = '197,166,100') => { g.strokeStyle = `rgba(${col},${a})`; g.lineWidth = w; g.beginPath(); g.arc(0, 0, R(r), 0, Math.PI * 2); g.stroke(); };
  ring(3.6, 4, 0.85); ring(4.1, 2, 0.55); ring(6.6, 2, 0.35); ring(9.2, 3, 0.5); ring(12.2, 2, 0.35); ring(14.9, 6, 0.6);
  // radial ticks matching the 36 wall fins
  for (let k = 0; k < 36; k++) {
    const a = (k / 36) * Math.PI * 2; g.save(); g.rotate(a); g.strokeStyle = 'rgba(197,166,100,.35)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, -R(14.3)); g.lineTo(0, -R(14.9)); g.stroke(); g.restore();
  }
  // six-sector hair lines (the six pillars / six gates)
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + Math.PI / 6; g.save(); g.rotate(a); g.strokeStyle = 'rgba(236,232,223,.07)'; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(0, -R(4.3)); g.lineTo(0, -R(14.1)); g.stroke(); g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

function stoneTexture(rep = 1) {
  const c = canvas(512, 512), g = c.getContext('2d');
  g.fillStyle = '#101114'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 14000; i++) { const v = 12 + rnd() * 26; g.fillStyle = `rgba(${v},${v},${v + 3},.5)`; g.fillRect(rnd() * 512, rnd() * 512, 1 + rnd() * 3, 1 + rnd() * 3); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

/** Shared, late-bound photographic detail (CC0 textures). Stays at 0 until the files have loaded, so offline/file:// still works. */
export const PBR = { uPBR: { value: 0 }, uDiff: { value: null }, uRough: { value: null } };

/** World-space architectural panelling for any wall: seams, per-panel tone, plinth strip, micro grain, roughness variation. */
export function patchWall(mat) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uPBR = PBR.uPBR; sh.uniforms.uDiff = PBR.uDiff; sh.uniforms.uRough = PBR.uRough;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWP;
      float wh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float wn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(wh(i), wh(i+vec2(1,0)), f.x), mix(wh(i+vec2(0,1)), wh(i+vec2(1,1)), f.x), f.y); }
      uniform float uPBR; uniform sampler2D uDiff, uRough;
      float gTone, gSeam, gRough = 0.6;
      vec3 tri(sampler2D t, vec3 p, vec3 w){ return texture2D(t, p.zy).rgb*w.x + texture2D(t, p.xz).rgb*w.y + texture2D(t, p.xy).rgb*w.z; }`)
    .replace('#include <map_fragment>', `#include <map_fragment>
      {
        vec3 fn = normalize(cross(dFdx(vWP), dFdy(vWP)));
        float h = abs(fn.x) > 0.5 ? vWP.z : vWP.x; float y = vWP.y;
        float pu = h / 1.35; float cell = floor(pu); float d = min(fract(pu), 1.0 - fract(pu));
        float seamV = 1.0 - smoothstep(0.0, 0.010, d);
        float seamH = (1.0 - smoothstep(0.0, 0.016, abs(y - 3.1))) + (1.0 - smoothstep(0.0, 0.012, abs(y - 0.42)));
        gSeam = clamp(seamV * step(0.42, y) + seamH, 0.0, 1.0);
        gTone = wh(vec2(cell, floor(y / 3.1))) * 0.34;
        float grain = wn(vec2(h, y) * 46.0) * 0.5 + wn(vec2(h, y) * 7.0) * 0.5;
        float strip = 1.0 - smoothstep(0.38, 0.44, y);
        if (uPBR > 0.001) {
          vec3 an = abs(fn); vec3 w = an / (an.x + an.y + an.z); vec3 tp = vWP / 3.4;
          vec3 td = tri(uDiff, tp, w); float lum = dot(td, vec3(.333));
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * (0.8 + lum * 2.4) * vec3(1.0, 1.0, 1.04), uPBR);
          gRough = mix(0.6, tri(uRough, tp, w).r, uPBR);
        }
        diffuseColor.rgb *= (0.8 + gTone + grain * 0.35) * (1.0 - gSeam * 0.65);
        diffuseColor.rgb += vec3(0.05, 0.045, 0.035) * strip + vec3(0.07, 0.06, 0.045) * smoothstep(0.012, 0.0, abs(y - 0.43)) ;
        float vg = smoothstep(0.0, 6.5, y); diffuseColor.rgb *= 1.0 - 0.35 * vg;
      }`)
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = mix(roughnessFactor, gRough * 0.85 + 0.1, uPBR * 0.7);
      roughnessFactor = clamp(roughnessFactor - 0.26 * gTone * 2.0 + 0.1 * gSeam - 0.12 * (1.0 - smoothstep(0.38, 0.44, vWP.y)), 0.18, 1.0);`);
  };
  mat.customProgramCacheKey = () => 'tdn-wall';
  return mat;
}

export function makeMaterials() {
  const brushed = brushedTexture();
  const titanium = new THREE.MeshStandardMaterial({ color: 0x9a9da3, metalness: 1, roughness: 0.42, roughnessMap: brushed, bumpMap: brushed, bumpScale: 0.6, envMapIntensity: 1 });
  const titaniumDark = new THREE.MeshStandardMaterial({ color: 0x4b4e54, metalness: 1, roughness: 0.48, roughnessMap: brushed, bumpMap: brushed, bumpScale: 0.4, envMapIntensity: 0.9 });
  const graphite = new THREE.MeshStandardMaterial({ color: 0x17181c, metalness: 0.35, roughness: 0.62, map: stoneTexture(6), envMapIntensity: 0.5 });
  const wall = patchWall(new THREE.MeshStandardMaterial({ color: 0x1b1c20, metalness: 0.35, roughness: 0.62, envMapIntensity: 0.55 }));
  const gold = new THREE.MeshStandardMaterial({ color: GOLD, metalness: 1, roughness: 0.26, envMapIntensity: 1.2 });
  const goldSoft = new THREE.MeshStandardMaterial({ color: 0x9d8651, metalness: 1, roughness: 0.4, envMapIntensity: 1 });
  const floorMap = rotundaFloorTexture();
  const floorRot = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: floorMap, metalness: 0.55, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.25, envMapIntensity: 0.55 });
  const floorHall = new THREE.MeshPhysicalMaterial({ color: 0x9a9a9c, map: stoneTexture(10), metalness: 0.5, roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.3, envMapIntensity: 0.5 });
  const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.0, 1.15), toneMapped: true });
  const glowCool = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.1, 1.25, 1.5), toneMapped: true });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x07080a, metalness: 1, roughness: 0.06, envMapIntensity: 2.0, clearcoat: 1 });
  return { titanium, titaniumDark, graphite, wall, gold, goldSoft, floorRot, floorHall, glow, glowCool, glass, brushed };
}

/** Soft vertical light-shaft material (additive, noise-modulated). */
export function makeShaftMaterial(color = new THREE.Color(1.0, 0.82, 0.5), strength = 0.5) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uColor: { value: color }, uStrength: { value: strength } },
    vertexShader: `varying vec2 vUv; varying vec3 vP; void main(){ vUv=uv; vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `
      varying vec2 vUv; varying vec3 vP; uniform float uTime; uniform vec3 uColor; uniform float uStrength;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){
        float v = vUv.y;                       // 0 bottom .. 1 top
        float fall = pow(v, 1.15) * (0.3 + 0.7*smoothstep(0.0, 0.25, v));
        float a = atan(vP.x, vP.z);
        float streak = 0.62 + 0.38 * n(vec2(a*5.0 + uTime*0.05, v*3.0 - uTime*0.12));
        float edge = 1.0;                      // cone side: fade near silhouette using uv.x for planes
        gl_FragColor = vec4(uColor * fall * streak * uStrength, 1.0);
      }`,
  });
}

/** Drifting dust motes (GPU animated). */
export function makeDust(zones, count = 700) {
  const pos = new Float32Array(count * 3), ph = new Float32Array(count * 2), sz = new Float32Array(count);
  const totalW = zones.reduce((s, z) => s + z.w, 0);
  let i = 0;
  for (const z of zones) {
    const n = Math.round((z.w / totalW) * count);
    for (let k = 0; k < n && i < count; k++, i++) {
      pos[i * 3] = z.c[0] + (rnd() - 0.5) * z.s[0]; pos[i * 3 + 1] = z.c[1] + (rnd() - 0.5) * z.s[1]; pos[i * 3 + 2] = z.c[2] + (rnd() - 0.5) * z.s[2];
      ph[i * 2] = rnd() * 6.28; ph[i * 2 + 1] = 0.3 + rnd() * 0.7; sz[i] = 0.5 + rnd() * 1.4;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aPh', new THREE.BufferAttribute(ph, 2));
  geo.setAttribute('aSz', new THREE.BufferAttribute(sz, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uPx: { value: 1 }, uOpacity: { value: 1 } },
    vertexShader: `attribute vec2 aPh; attribute float aSz; uniform float uTime; uniform float uPx; varying float vA;
      void main(){ vec3 p=position; p.x+=sin(uTime*.12*aPh.y+aPh.x)*.5; p.y+=sin(uTime*.09*aPh.y+aPh.x*2.)*.35; p.z+=cos(uTime*.1*aPh.y+aPh.x)*.5;
        vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; float d=-mv.z;
        gl_PointSize=aSz*uPx*(14./max(d,1.)); vA=smoothstep(60.,6.,d)*(.35+.65*sin(uTime*.6*aPh.y+aPh.x)*.5+.325); }`,
    fragmentShader: `varying float vA; uniform float uOpacity; void main(){ float r=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,0.,r); gl_FragColor=vec4(vec3(1.,.9,.7)*a*vA*.42*uOpacity, 1.); }`,
  });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; return pts;
}
