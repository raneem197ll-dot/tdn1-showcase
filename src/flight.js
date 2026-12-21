import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { GOLD } from './materials.js';

/**
 * Chapter 04 environment: a calm desert valley at golden hour and a GENERIC,
 * UNARMED multirotor. Purely visual. It models no real airframe, no payload,
 * no targeting and no performance data.
 */

function hash(x, z) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}
export function terrainH(x, z) {
  // long wind-shaped dunes: ridged noise on a rotated, stretched domain + large swells
  const c = Math.cos(0.5), s = Math.sin(0.5), u = (x * c - z * s) * 0.0075, v = (x * s + z * c) * 0.0026;
  let h = 0, amp = 1, f = 1;
  for (let o = 0; o < 4; o++) { const n = 1 - Math.abs(vnoise(u * f + o * 7.3, v * f - o * 3.1) * 2 - 1); h += n * n * amp; amp *= 0.46; f *= 2.1; }
  h = h * 22 - 10;
  h += vnoise(x * 0.0016 + 40, z * 0.0016) * 38;
  h += (vnoise(x * 0.09, z * 0.09) - 0.5) * 0.35;     // fine ripples
  return h;
}

export function buildFlight({ quality = 'high' } = {}) {
  const group = new THREE.Group(); group.name = 'flight'; group.visible = false;

  // --- terrain ---
  const SEG = quality === 'low' ? 160 : 260, SIZE = 1700;
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG); geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) pos.setY(i, terrainH(pos.getX(i), pos.getZ(i)));
  geo.computeVertexNormals();
  const nrm = geo.attributes.normal, sun = new THREE.Vector3(-0.8, 0.22, -0.5).normalize(), lit = new THREE.Color(0xdcc08d), shade = new THREE.Color(0x5e4630), ridge = new THREE.Color(0xf0d9a8), tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const d = Math.pow(THREE.MathUtils.clamp(new THREE.Vector3(nrm.getX(i), nrm.getY(i), nrm.getZ(i)).dot(sun) * 1.7 + 0.35, 0, 1), 1.35);
    tmp.copy(shade).lerp(lit, d).lerp(ridge, THREE.MathUtils.clamp((pos.getY(i) - 18) / 30, 0, 0.5));
    const j = (hash(pos.getX(i) * 0.7, pos.getZ(i) * 0.7) - 0.5) * 0.05; col[i * 3] = tmp.r + j; col[i * 3 + 1] = tmp.g + j; col[i * 3 + 2] = tmp.b + j;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const terrain = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, envMapIntensity: 0.25 })); terrain.receiveShadow = true; group.add(terrain);

  // --- mesas on the horizon (ragged, banded rock) ---
  const mesaMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
  const bands = [0x6b5039, 0x9b7650, 0x7c5c40, 0xb08a5c, 0x72543a, 0x9a7449, 0x5f4632].map((c) => new THREE.Color(c));
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + hash(i, 3) * 0.5, r = 640 + hash(i, 9) * 200, h = 55 + hash(i, 5) * 95, w = 45 + hash(i, 7) * 70;
    const g = new THREE.CylinderGeometry(w * 0.66, w, h, 20, 6, false), pp = g.attributes.position, cc = new Float32Array(pp.count * 3);
    for (let k = 0; k < pp.count; k++) {
      const x = pp.getX(k), y = pp.getY(k), z = pp.getZ(k), isCap = Math.abs(x) + Math.abs(z) < 0.01;
      if (!isCap) { const j = 1 + (hash(x * 0.21 + i, z * 0.21) - 0.5) * 0.3 + Math.sin(y * 0.15 + i) * 0.05; pp.setX(k, x * j); pp.setZ(k, z * j); }
      const band = bands[Math.floor(((y / h + 0.5) * 7 + hash(i, 2) * 3)) % bands.length]; cc[k * 3] = band.r; cc[k * 3 + 1] = band.g; cc[k * 3 + 2] = band.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(cc, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mesaMat); m.position.set(Math.sin(a) * r, terrainH(Math.sin(a) * r, Math.cos(a) * r) + h / 2 - 10, Math.cos(a) * r); m.rotation.y = hash(i, 1) * 6; group.add(m);
  }

  // --- sky dome ---
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uSun: { value: sun.clone() } },
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec3 vD; uniform vec3 uSun;
      void main(){ float h = clamp(vD.y,0.,1.); vec3 hor = vec3(.95,.74,.46), mid = vec3(.46,.47,.55), top = vec3(.07,.10,.17);
        vec3 c = mix(hor, mid, smoothstep(0.,.22,h)); c = mix(c, top, smoothstep(.15,.85,h));
        float s = max(dot(normalize(vD), normalize(uSun)),0.); c += vec3(1.,.72,.4)*pow(s,24.)*.55 + vec3(1.,.9,.7)*pow(s,900.)*6.;
        gl_FragColor = vec4(c,1.); }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(2600, 32, 24), skyMat); sky.renderOrder = -1; group.add(sky);

  // --- lights (always present so shader variants never change) ---
  const sunL = new THREE.DirectionalLight(0xffd7a0, 0); sunL.position.copy(sun).multiplyScalar(300); sunL.castShadow = quality !== 'low';
  sunL.shadow.mapSize.set(2048, 2048); const sc = sunL.shadow.camera; sc.left = sc.bottom = -45; sc.right = sc.top = 45; sc.near = 10; sc.far = 700; sunL.shadow.bias = -0.0006; sunL.shadow.normalBias = 0.6;
  group.add(sunL, sunL.target);
  const hemi = new THREE.HemisphereLight(0xb7c4e2, 0x8a6a42, 0); group.add(hemi);

  // --- route ---
  const pts = []; const N = 12;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2, r = 150 + Math.sin(a * 3 + 0.6) * 55, x = Math.sin(a) * r, z = Math.cos(a) * r;
    let hmax = -1e9; for (let dx = -24; dx <= 24; dx += 12) for (let dz = -24; dz <= 24; dz += 12) hmax = Math.max(hmax, terrainH(x + dx, z + dz));
    pts.push(new THREE.Vector3(x, hmax + 15 + Math.sin(a * 2) * 6, z));
  }
  const curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5); const curveLen = curve.getLength();

  // route markers: slim posts with a warm top light — scale and rhythm, nothing more
  const postMat = new THREE.MeshStandardMaterial({ color: 0xb9bbbf, metalness: 0.6, roughness: 0.45 }), topMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.3, 1.2) });
  for (let i = 0; i < 24; i++) {
    const p = curve.getPointAt(i / 24), x = p.x + 18, z = p.z, h = terrainH(x, z);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 9, 8), postMat); post.position.set(x, h + 4.4, z); post.castShadow = true; group.add(post);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), topMat); tip.position.set(x, h + 9.1, z); group.add(tip);
  }

  // --- drone (generic, unarmed) ---
  const drone = new THREE.Group(); const dm = new THREE.MeshStandardMaterial({ color: 0x25272b, metalness: 0.7, roughness: 0.38 }), ti = new THREE.MeshStandardMaterial({ color: 0x9a9da3, metalness: 1, roughness: 0.35 }), gold = new THREE.MeshStandardMaterial({ color: GOLD, metalness: 1, roughness: 0.3 });
  const body = new THREE.Mesh(new RoundedBoxGeometry(1.15, 0.3, 0.62, 4, 0.12), dm); body.castShadow = true; drone.add(body);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.02, 0.08), gold); stripe.position.y = 0.155; drone.add(stripe);
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), ti); canopy.scale.set(1.5, 0.7, 1); canopy.position.set(-0.05, 0.14, 0); drone.add(canopy);
  const gimbal = new THREE.Mesh(new THREE.SphereGeometry(0.12, 24, 16), dm); gimbal.position.set(0.52, -0.14, 0); drone.add(gimbal);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.05, 24), new THREE.MeshStandardMaterial({ color: 0x050607, metalness: 1, roughness: 0.05 })); lens.position.set(0.635, -0.14, 0); lens.rotation.y = Math.PI / 2; drone.add(lens);
  const discTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 8, 64, 64, 62); gr.addColorStop(0, 'rgba(230,226,215,0)'); gr.addColorStop(0.55, 'rgba(230,226,215,.07)'); gr.addColorStop(0.92, 'rgba(230,226,215,.22)'); gr.addColorStop(1, 'rgba(230,226,215,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const rotors = [];
  [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sz]) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.09), dm); arm.position.set(sx * 0.6, 0.0, sz * 0.38); arm.rotation.y = -sx * sz * 0.62; arm.castShadow = true; drone.add(arm);
    const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.1, 16), ti); motor.position.set(sx * 0.98, 0.06, sz * 0.62); drone.add(motor);
    const bl = new THREE.Group(); bl.position.copy(motor.position).add(new THREE.Vector3(0, 0.07, 0)); drone.add(bl);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.008, 0.045), dm); bl.add(blade); const blade2 = blade.clone(); blade2.rotation.y = Math.PI / 2; bl.add(blade2);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.4, 32), new THREE.MeshBasicMaterial({ map: discTex, transparent: true, depthWrite: false, side: THREE.DoubleSide })); disc.rotation.x = -Math.PI / 2; disc.position.copy(bl.position).add(new THREE.Vector3(0, 0.01, 0)); drone.add(disc);
    rotors.push(bl);
  });
  const ledF = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.3, 1.1) })); ledF.position.set(0.58, 0.0, 0.2); drone.add(ledF);
  const ledB = ledF.clone(); ledB.position.set(-0.58, 0.0, 0); ledB.material = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.4, 2.6) }); drone.add(ledB);
  drone.scale.setScalar(2.3); group.add(drone);

  // --- state ---
  const st = { u: 0, speed: 1, lat: 0, latT: 0, vert: 0, vertT: 0, bank: 0, camPos: new THREE.Vector3(), camLook: new THREE.Vector3(), orbit: 0, mode: 'chase', primed: false };
  const tan = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), tmpV = new THREE.Vector3(), dpos = new THREE.Vector3(), prevLat = { v: 0 };
  const quat = new THREE.Quaternion(), m = new THREE.Matrix4();

  function setActive(on) {
    group.visible = on; sunL.intensity = on ? 3.0 : 0; hemi.intensity = on ? 0.38 : 0; if (on) st.primed = false;
  }

  /** input: {x,y} in -1..1 (steer), pointerX: -1..1; returns camera target in st.camPos/st.camLook */
  function update(t, dt, input, pointerX = 0) {
    dt = Math.min(dt, 0.05);
    st.latT = THREE.MathUtils.clamp(st.latT + input.x * dt * 14, -26, 26); st.vertT = THREE.MathUtils.clamp(st.vertT + input.y * dt * 10, -6, 18);
    if (!input.x) st.latT *= 1 - Math.min(1, dt * 0.15); if (!input.y) st.vertT *= 1 - Math.min(1, dt * 0.15);
    st.lat += (st.latT - st.lat) * Math.min(1, dt * 2.2); st.vert += (st.vertT - st.vert) * Math.min(1, dt * 2.2);
    st.u = (st.u + (dt * 14 * st.speed) / curveLen) % 1;
    curve.getPointAt(st.u, dpos); curve.getTangentAt(st.u, tan); right.crossVectors(tan, up).normalize();
    dpos.addScaledVector(right, st.lat).addScaledVector(up, st.vert);
    dpos.y = Math.max(dpos.y, terrainH(dpos.x, dpos.z) + 5);
    const lv = (st.lat - prevLat.v) / Math.max(dt, 1e-3); prevLat.v = st.lat; st.bank += (THREE.MathUtils.clamp(-lv * 0.06, -0.5, 0.5) - st.bank) * Math.min(1, dt * 3);
    drone.position.copy(dpos); drone.visible = st.mode !== 'fpv';
    { const xa = tan.clone(), ya = up.clone().addScaledVector(xa, -up.dot(xa)).normalize(), za = new THREE.Vector3().crossVectors(xa, ya); m.makeBasis(xa, ya, za); quat.setFromRotationMatrix(m); }
    drone.quaternion.copy(quat); drone.rotateX(st.bank); drone.rotateZ(-0.05 - st.speed * 0.02);
    rotors.forEach((r, i) => (r.rotation.y += dt * (60 + i) * (i % 2 ? -1 : 1)));
    // sun shadow follows drone
    sunL.target.position.copy(dpos); sunL.position.copy(dpos).addScaledVector(sun, 260); sunL.target.updateMatrixWorld();

    // camera
    let cp = tmpV; const mode = st.mode; let fov = 55;
    if (mode === 'chase') { cp.copy(dpos).addScaledVector(tan, -12.5).addScaledVector(up, 3.8); st.camLookT = dpos.clone().addScaledVector(tan, 8); }
    else if (mode === 'orbit') { st.orbit += dt * 0.12 + pointerX * dt * 0.6; cp.set(dpos.x + Math.cos(st.orbit) * 17, dpos.y + 4.2, dpos.z + Math.sin(st.orbit) * 17); st.camLookT = dpos.clone(); }
    else if (mode === 'fpv') { cp.copy(dpos).addScaledVector(tan, 3.4).addScaledVector(up, 0.15); st.camLookT = dpos.clone().addScaledVector(tan, 40).addScaledVector(up, -3.5); fov = 78; }
    else { cp.copy(dpos).addScaledVector(up, 34).addScaledVector(tan, -6); st.camLookT = dpos.clone().addScaledVector(tan, 6); fov = 50; }
    const k = st.primed ? Math.min(1, dt * (mode === 'fpv' ? 7 : 3)) : 1; st.primed = true;
    st.camPos.lerp(cp, k); st.camLook.lerp(st.camLookT, k); st.fov = fov;
    const ground = terrainH(st.camPos.x, st.camPos.z) + 2.2; if (st.camPos.y < ground) st.camPos.y = ground;   // camera never enters the dunes
  }

  return { group, update, setActive, st, drone, terrain, sunL, hemi, curve, setMode(m) { st.mode = m; }, setSpeed(v) { st.speed = THREE.MathUtils.clamp(v, 0.4, 2.4); } };
}
