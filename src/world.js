import * as THREE from 'three';
import { patchWall, makeMaterials, makeShaftMaterial, makeDust, GOLD } from './materials.js';
import { buildShowcase } from './showcase.js';
import { Screen, labelTexture } from './screens.js';

// ---- layout constants (metres) ----
export const R = 15, RW = R + 0.6, H_ROT = 11;
export const OPEN = 0.2;                       // half-angle of the three rotunda openings
export const REC = { z0: 27, z1: 62, hw: 9, h: 7 };
export const COR = { z0: 15.6, z1: 27, hw: 3, h: 5.5 };
export const WEST = { c: new THREE.Vector3(-40, 0, 0), r: 12, h: 9, x1: -28 };
export const EAST = { x0: 15.6, x1: 108, hw: 4.5, h: 8, gx: (i) => 40 + 11 * i };
export const OBJ_Y = 3.3;

const glowMat = (r, g, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) });
const box = (w, h, d, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; };

export function buildWorld({ quality = 'high', lang = 'ar' } = {}) {
  const group = new THREE.Group(); group.name = 'world';
  const M = makeMaterials();
  const shafts = [];
  const hi = quality !== 'low';

  // =============== ROTUNDA ===============
  const rot = new THREE.Group(); group.add(rot);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(RW, 128), M.floorRot); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; rot.add(floor);

  const arcs = [[OPEN, Math.PI / 2 - OPEN], [Math.PI / 2 + OPEN, Math.PI * 1.5 - OPEN], [Math.PI * 1.5 + OPEN, Math.PI * 2 - OPEN]];
  for (const [s, e] of arcs) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(RW, RW, H_ROT, 64, 1, true, s, e - s), M.wall); w.material.side = THREE.BackSide; w.position.y = H_ROT / 2; rot.add(w);
  }
  // fins + slits
  const finAngles = [];
  for (let k = 0; k < 36; k++) {
    const a = (k / 36) * Math.PI * 2; const open = [0, Math.PI / 2, Math.PI * 1.5].some((o) => Math.abs(Math.atan2(Math.sin(a - o), Math.cos(a - o))) < OPEN + 0.075);
    if (!open) finAngles.push(a);
  }
  const fins = new THREE.InstancedMesh(new THREE.BoxGeometry(2.3, 9.3, 0.75), M.titanium, finAngles.length);
  const slits = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 9.0, 0.12), glowMat(1.5, 1.15, 0.65), finAngles.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s1 = new THREE.Vector3(1, 1, 1);
  finAngles.forEach((a, i) => {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), a);
    m4.compose(new THREE.Vector3(Math.sin(a) * (R - 0.1), 4.75, Math.cos(a) * (R - 0.1)), q, s1); fins.setMatrixAt(i, m4);
    const b = a + Math.PI / 36; q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), b);
    m4.compose(new THREE.Vector3(Math.sin(b) * (R + 0.35), 4.75, Math.cos(b) * (R + 0.35)), q, s1); slits.setMatrixAt(i, m4);
  });
  fins.receiveShadow = true; rot.add(fins, slits);
  // beams
  const beam = new THREE.Mesh(new THREE.TorusGeometry(R + 0.1, 0.32, 16, 160), M.titaniumDark); beam.rotation.x = Math.PI / 2; beam.position.y = 9.55; rot.add(beam);
  const base = new THREE.Mesh(new THREE.TorusGeometry(R + 0.05, 0.22, 12, 160), M.titaniumDark); base.rotation.x = Math.PI / 2; base.position.y = 0.12; rot.add(base);
  // ceiling with oculus
  const ceil = new THREE.Mesh(new THREE.RingGeometry(3.5, RW, 96, 1), M.wall); ceil.material.side = THREE.DoubleSide; ceil.rotation.x = Math.PI / 2; ceil.position.y = H_ROT; rot.add(ceil);
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2, rib = box(0.32, 0.5, RW - 3.4, M.titaniumDark);
    rib.position.set(Math.sin(a) * (3.4 + RW) / 2, H_ROT - 0.25, Math.cos(a) * (3.4 + RW) / 2); rib.rotation.y = a; rot.add(rib);
  }
  const oc = new THREE.Mesh(new THREE.TorusGeometry(3.45, 0.13, 16, 128), M.gold); oc.rotation.x = Math.PI / 2; oc.position.y = H_ROT; rot.add(oc);
  const sky = new THREE.Mesh(new THREE.CircleGeometry(3.4, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.7, 1.8) })); sky.rotation.x = Math.PI / 2; sky.position.y = H_ROT + 1.6; rot.add(sky);

  // plinth
  const plinth = new THREE.Group(); rot.add(plinth);
  const tier = (r0, r1, h, y, mat) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, 112), mat); m.position.y = y; m.castShadow = m.receiveShadow = true; plinth.add(m); return m; };
  tier(3.0, 3.1, 0.3, 0.15, M.titaniumDark); tier(2.5, 2.6, 0.3, 0.45, M.titanium); tier(2.0, 2.1, 0.36, 0.78, M.graphite);
  const top = new THREE.Mesh(new THREE.CircleGeometry(1.95, 96), M.glass); top.rotation.x = -Math.PI / 2; top.position.y = 0.965; plinth.add(top);
  const topRing = new THREE.Mesh(new THREE.RingGeometry(1.52, 1.57, 128), M.gold); topRing.rotation.x = -Math.PI / 2; topRing.position.y = 0.972; plinth.add(topRing);
  const glowRing = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.03, 128), glowMat(2.6, 2.0, 1.1)); glowRing.rotation.x = -Math.PI / 2; glowRing.position.y = 0.975; plinth.add(glowRing);
  const baseGlow = new THREE.Mesh(new THREE.TorusGeometry(3.13, 0.018, 8, 200), glowMat(2.4, 1.9, 1.1)); baseGlow.rotation.x = Math.PI / 2; baseGlow.position.y = 0.04; plinth.add(baseGlow);

  // showcase
  const showcase = buildShowcase(M); showcase.root.position.set(0, OBJ_Y, 0); showcase.root.userData.baseY = OBJ_Y; rot.add(showcase.root);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1.8, 64), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(0.9, 0.7, 0.36), opacity: 0.0, map: radialTexture() }));
  pool.rotation.x = -Math.PI / 2; pool.position.y = 1.0; rot.add(pool);

  // lights: one shadow-casting spot through the oculus, warm fills
  const spot = new THREE.SpotLight(0xffe6bd, 1500, 0, 0.34, 0.85, 2); spot.position.set(0, 12.6, 0); spot.target.position.set(0, 0, 0);
  spot.castShadow = hi; spot.shadow.mapSize.set(quality === 'high' ? 2048 : 1024, quality === 'high' ? 2048 : 1024); spot.shadow.bias = -0.0004; spot.shadow.radius = 4; spot.shadow.camera.near = 6; spot.shadow.camera.far = 20;
  rot.add(spot, spot.target);
  const fillA = new THREE.PointLight(0xffd9a0, 28, 0, 2); fillA.position.set(-8, 3.2, 8); rot.add(fillA);
  const fillB = new THREE.PointLight(0xb9c8e8, 26, 0, 2); fillB.position.set(8, 3.2, -8); rot.add(fillB);
  const key = new THREE.PointLight(0xffe2b0, 40, 0, 2); key.position.set(0, 1.9, 4.2); rot.add(key); // gentle front fill on the exhibit

  // volumetrics
  const shaftMat = makeShaftMaterial(new THREE.Color(1.0, 0.82, 0.5), 0.5); shafts.push(shaftMat);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 2.7, 10.4, 64, 1, true), shaftMat); shaft.position.y = 5.9; rot.add(shaft);
  const shaftMat2 = makeShaftMaterial(new THREE.Color(1.0, 0.8, 0.46), 0.22); shafts.push(shaftMat2);
  const shaft2 = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.4, 10.4, 64, 1, true), shaftMat2); shaft2.position.y = 5.9; rot.add(shaft2);

  // six pillars (chapter 05) — rise from the floor on demand
  const pillars = [];
  const pg = new THREE.Group(); rot.add(pg);
  [-75, -45, -15, 15, 45, 75].forEach((deg, i) => {
    const f = THREE.MathUtils.degToRad(deg), x = Math.sin(f) * 8.5, z = -Math.cos(f) * 8.5;
    const p = new THREE.Group(); p.position.set(x, 0, z); p.lookAt(0, 0, 0); pg.add(p);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 5.4, 0.55), M.titanium); body.position.y = 2.7; body.castShadow = true; p.add(body);
    const sm = glowMat(0.5, 0.42, 0.28); const slit = box(0.06, 4.6, 0.04, sm, 0, 2.7, 0.29); p.add(slit);
    const capm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 0.7), M.gold); capm.position.y = 5.46; p.add(capm);
    const anchor = new THREE.Object3D(); anchor.position.set(0, 5.9, 0); p.add(anchor);
    const hot = new THREE.Mesh(new THREE.CircleGeometry(1.3, 48), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(1, 0.8, 0.45), opacity: 0, map: radialTexture() }));
    hot.rotation.x = -Math.PI / 2; hot.position.y = 0.03; p.add(hot);
    p.scale.y = 0.001; p.visible = false;
    pillars.push({ g: p, slit: sm, hot, anchor, rise: 0, riseT: 0, lit: 0, litT: 0 });
  });
  const pillarRing = new THREE.Mesh(new THREE.TorusGeometry(8.5, 0.012, 6, 220, Math.PI * 1.0), glowMat(1.4, 1.1, 0.6)); pillarRing.rotation.set(Math.PI / 2, 0, Math.PI); pillarRing.position.y = 0.03; pillarRing.visible = false; pg.add(pillarRing);

  // =============== RECEPTION ===============
  const rec = new THREE.Group(); group.add(rec);
  const rcz = (REC.z0 + REC.z1) / 2, rlen = REC.z1 - REC.z0;
  const rfloor = new THREE.Mesh(new THREE.PlaneGeometry(REC.hw * 2, rlen), M.floorHall); rfloor.rotation.x = -Math.PI / 2; rfloor.position.set(0, 0, rcz); rfloor.material.map.repeat.set(3, 5); rfloor.receiveShadow = true; rec.add(rfloor);
  const wallMat = patchWall(M.wall.clone()); wallMat.side = THREE.DoubleSide;
  const mkWall = (w, h, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallMat); m.position.set(x, y, z); m.rotation.y = ry; rec.add(m); return m; };
  mkWall(rlen, REC.h, -REC.hw, REC.h / 2, rcz, Math.PI / 2); mkWall(rlen, REC.h, REC.hw, REC.h / 2, rcz, -Math.PI / 2);
  mkWall(REC.hw * 2, REC.h, 0, REC.h / 2, REC.z1, Math.PI);
  mkWall(REC.hw - COR.hw, REC.h, -(REC.hw + COR.hw) / 2, REC.h / 2, REC.z0, 0); mkWall(REC.hw - COR.hw, REC.h, (REC.hw + COR.hw) / 2, REC.h / 2, REC.z0, 0);
  mkWall(COR.hw * 2, REC.h - COR.h, 0, (REC.h + COR.h) / 2, REC.z0, 0);
  const rceil = new THREE.Mesh(new THREE.PlaneGeometry(REC.hw * 2, rlen), wallMat); rceil.rotation.x = Math.PI / 2; rceil.position.set(0, REC.h, rcz); rec.add(rceil);
  // wall slats (skip around screens)
  const screenZ = [48, 31.5], slatList = [];
  for (const side of [-1, 1]) for (let z = REC.z0 + 1.5; z < REC.z1 - 0.5; z += 1.05) if (!screenZ.some((sz) => Math.abs(z - sz) < 4.2)) slatList.push([side * (REC.hw - 0.2), z]);
  const slats = new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, 6.6, 0.34), M.titaniumDark, slatList.length);
  slatList.forEach(([x, z], i) => { m4.makeTranslation(x, 3.35, z); slats.setMatrixAt(i, m4); }); rec.add(slats);
  // ceiling light bars + floor edge strips
  const barMat = glowMat(1.25, 1.0, 0.6);
  for (let i = 0; i < 11; i++) { rec.add(box(REC.hw * 1.4, 0.05, 0.28, barMat, 0, REC.h - 0.03, REC.z0 + 1.6 + i * 3.05)); }
  for (const s of [-1, 1]) rec.add(box(0.07, 0.05, rlen - 1, glowMat(1.4, 1.1, 0.65), s * (REC.hw - 0.55), 0.03, rcz));
  rec.add(box(0.05, 0.015, rlen, glowMat(1.2, 0.95, 0.55), 0, 0.012, rcz));
  // benches (low titanium monoliths)
  for (const [x, z] of [[-3.6, 55], [3.6, 45], [-3.6, 38]]) { const b = box(3.2, 0.45, 1.0, M.titanium, x, 0.225, z); b.castShadow = b.receiveShadow = true; rec.add(b); rec.add(box(3.22, 0.02, 1.02, M.gold, x, 0.46, z)); }
  // screens
  const screens = []; const sp = [[-1, 48], [1, 48], [-1, 31.5], [1, 31.5]]; const TOE = 0.4;
  sp.forEach(([side, z], i) => {
    const s = new Screen(i); s.setLang(lang); const ry = side < 0 ? Math.PI / 2 - TOE : -(Math.PI / 2 - TOE); s.mesh.position.set(side * (REC.hw - 1.9), 3.4, z); s.mesh.rotation.y = ry; rec.add(s.mesh); screens.push(s);
    const fr = new THREE.Mesh(new THREE.BoxGeometry(7.4, 4.25, 0.1), M.titanium); fr.position.copy(s.mesh.position); fr.rotation.y = ry; fr.translateZ(-0.07); rec.add(fr);
  });
  const recL = new THREE.PointLight(0xffe0aa, 14, 0, 2); recL.position.set(0, 5.4, 40); rec.add(recL);
  const recL2 = new THREE.PointLight(0xffe0aa, 12, 0, 2); recL2.position.set(0, 5.4, 54); rec.add(recL2);
  const recWash = new THREE.PointLight(0xc8d4ec, 0, 0, 2); recWash.position.set(0, 3.4, 41); rec.add(recWash); // follows active screen

  // =============== CORRIDORS ===============
  const corridor = (x0, z0, x1, z1, hw, h, axis) => {
    const g = new THREE.Group(); const len = axis === 'z' ? Math.abs(z1 - z0) : Math.abs(x1 - x0); const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(axis === 'z' ? hw * 2 : len, axis === 'z' ? len : hw * 2), M.floorHall); fl.rotation.x = -Math.PI / 2; fl.position.set(cx, 0.001, cz); g.add(fl);
    const ce = new THREE.Mesh(new THREE.PlaneGeometry(axis === 'z' ? hw * 2 : len, axis === 'z' ? len : hw * 2), wallMat); ce.rotation.x = Math.PI / 2; ce.position.set(cx, h, cz); g.add(ce);
    for (const s of [-1, 1]) {
      const wl = new THREE.Mesh(new THREE.PlaneGeometry(len, h), wallMat);
      if (axis === 'z') { wl.rotation.y = s < 0 ? Math.PI / 2 : -Math.PI / 2; wl.position.set(s * hw, h / 2, cz); } else { wl.rotation.y = s < 0 ? 0 : Math.PI; wl.position.set(cx, h / 2, s * hw); }
      g.add(wl);
    }
    const n = Math.floor(len / 2.2);
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; const bar = axis === 'z' ? box(hw * 1.5, 0.05, 0.22, barMat, 0, h - 0.03, z0 + (z1 - z0) * t) : box(0.22, 0.05, hw * 1.5, barMat, x0 + (x1 - x0) * t, h - 0.03, 0); g.add(bar); }
    group.add(g); return g;
  };
  corridor(0, COR.z0, 0, COR.z1, COR.hw, COR.h, 'z');
  corridor(-RW, 0, WEST.x1, 0, COR.hw, COR.h, 'x');

  // =============== WEST — Industrial localisation chamber ===============
  const west = new THREE.Group(); west.position.copy(WEST.c); group.add(west);
  const wf = new THREE.Mesh(new THREE.CircleGeometry(WEST.r, 96), M.floorRot.clone()); wf.material.map = M.floorRot.map; wf.rotation.x = -Math.PI / 2; wf.scale.setScalar(WEST.r / RW); west.add(wf);
  const wa0 = Math.PI / 2 + 0.26, wa1 = Math.PI / 2 - 0.26 + Math.PI * 2;
  const ww = new THREE.Mesh(new THREE.CylinderGeometry(WEST.r, WEST.r, WEST.h, 64, 1, true, wa0, wa1 - wa0), wallMat); ww.material = wallMat; ww.position.y = WEST.h / 2; west.add(ww);
  for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2; if (Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < 0.34) continue; const f = box(1.5, 7.6, 0.5, M.titaniumDark, Math.sin(a) * (WEST.r - 0.3), 3.9, Math.cos(a) * (WEST.r - 0.3)); f.rotation.y = a; west.add(f); }
  const wc = new THREE.Mesh(new THREE.CircleGeometry(WEST.r, 64), wallMat); wc.rotation.x = Math.PI / 2; wc.position.y = WEST.h; west.add(wc);
  const wOc = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.05, 8, 96), glowMat(2.2, 1.75, 1.0)); wOc.rotation.x = Math.PI / 2; wOc.position.y = WEST.h - 0.05; west.add(wOc);
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, WEST.h, 12), glowMat(2.4, 1.9, 1.1)); spire.position.y = WEST.h / 2; west.add(spire);
  const wLight = new THREE.PointLight(0xffdca0, 60, 0, 2); wLight.position.set(0, 6.5, 0); west.add(wLight);
  const wLight2 = new THREE.PointLight(0xb8c8e8, 16, 0, 2); wLight2.position.set(0, 2.2, 6); west.add(wLight2);
  // lattice
  const locNodes = []; const latt = new THREE.Group(); latt.position.y = 3.4; west.add(latt);
  const coreMesh = new THREE.Mesh(new THREE.SphereGeometry(0.55, 64, 48), M.glass); latt.add(coreMesh);
  const coreRing = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.014, 8, 100), M.gold); coreRing.rotation.x = Math.PI / 2.3; latt.add(coreRing);
  const edgePos = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + Math.PI / 10, r = 4.4, y = Math.sin(i * 1.7) * 0.9;
    const n = new THREE.Group(); n.position.set(Math.sin(a) * r, y, Math.cos(a) * r); latt.add(n);
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.3, 48, 32), M.titanium); m.castShadow = true; n.add(m);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.012, 8, 72), M.gold); n.add(halo);
    const gl = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(1, 0.8, 0.45), opacity: 0.0, map: radialTexture() })); gl.scale.setScalar(1.5); n.add(gl);
    const anchor = new THREE.Object3D(); n.add(anchor);
    locNodes.push({ g: n, m, halo, gl, anchor, hover: 0, hoverT: 0, base: n.position.clone() });
    edgePos.push(0, 0, 0, n.position.x, n.position.y, n.position.z);
    const nb = (i + 1) % 5, a2 = (nb / 5) * Math.PI * 2 + Math.PI / 10, y2 = Math.sin(nb * 1.7) * 0.9; edgePos.push(n.position.x, n.position.y, n.position.z, Math.sin(a2) * r, y2, Math.cos(a2) * r);
  }
  const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.Float32BufferAttribute(edgePos, 3));
  const edges = new THREE.LineSegments(eg, new THREE.LineBasicMaterial({ color: new THREE.Color(1.1, 0.88, 0.5), transparent: true, opacity: 0.38 })); latt.add(edges);
  const coreAnchor = new THREE.Object3D(); latt.add(coreAnchor);

  // =============== EAST — Roadmap gallery ===============
  const east = new THREE.Group(); group.add(east);
  const elen = EAST.x1 - EAST.x0, ecx = (EAST.x0 + EAST.x1) / 2;
  const ef = new THREE.Mesh(new THREE.PlaneGeometry(elen, EAST.hw * 2), M.floorHall.clone()); ef.material.map = M.floorHall.map.clone(); ef.material.map.repeat.set(16, 2); ef.material.map.needsUpdate = true; ef.rotation.x = -Math.PI / 2; ef.position.set(ecx, 0.002, 0); east.add(ef);
  for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(elen, EAST.h), wallMat); w.position.set(ecx, EAST.h / 2, s * EAST.hw); w.rotation.y = s < 0 ? 0 : Math.PI; east.add(w); }
  const ec = new THREE.Mesh(new THREE.PlaneGeometry(elen, EAST.hw * 2), wallMat); ec.rotation.x = Math.PI / 2; ec.position.set(ecx, EAST.h, 0); east.add(ec);
  const eEnd = new THREE.Mesh(new THREE.PlaneGeometry(EAST.hw * 2, EAST.h), wallMat); eEnd.rotation.y = -Math.PI / 2; eEnd.position.set(EAST.x1, EAST.h / 2, 0); east.add(eEnd);
  const eslat = []; for (const s of [-1, 1]) for (let x = EAST.x0 + 3; x < EAST.x1 - 1; x += 2.2) eslat.push([x, s * (EAST.hw - 0.2)]);
  const es = new THREE.InstancedMesh(new THREE.BoxGeometry(0.34, 7.2, 0.3), M.titaniumDark, eslat.length); eslat.forEach(([x, z], i) => { m4.makeTranslation(x, 3.7, z); es.setMatrixAt(i, m4); }); east.add(es);
  for (let x = EAST.x0 + 2; x < EAST.x1; x += 3.3) east.add(box(0.2, 0.05, EAST.hw * 1.5, barMat, x, EAST.h - 0.03, 0));
  for (const s of [-1, 1]) east.add(box(elen, 0.05, 0.07, glowMat(1.3, 1.02, 0.6), ecx, 0.03, s * (EAST.hw - 0.55)));
  // dashed centre line
  for (let x = EAST.x0 + 1; x < EAST.x1; x += 1.6) east.add(box(0.7, 0.012, 0.05, glowMat(1.1, 0.88, 0.5), x, 0.012, 0));
  // end disc (terminus)
  const term = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.04, 8, 120), glowMat(2.2, 1.75, 1.0)); term.rotation.y = Math.PI / 2; term.position.set(EAST.x1 - 0.1, 3.8, 0); east.add(term);
  const gates = [];
  for (let i = 0; i < 6; i++) {
    const x = EAST.gx(i), g = new THREE.Group(); g.position.x = x; east.add(g);
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(1.0, 6.6, 0.75), M.titanium); p.position.set(0, 3.3, s * 2.9); p.castShadow = true; g.add(p); }
    const lint = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.7, 6.55), M.titanium); lint.position.set(0, 6.55, 0); g.add(lint);
    const gm = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.25, 0.21, 0.14) });
    g.add(box(0.05, 6.0, 0.05, gm, 0.52, 3.0, 2.45), box(0.05, 6.0, 0.05, gm, 0.52, 3.0, -2.45), box(0.05, 0.05, 4.95, gm, 0.52, 6.0, 0), box(0.05, 0.05, 4.95, gm, 0.52, 0.05, 0));
    const num = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.6), new THREE.MeshBasicMaterial({ map: labelTexture('0' + (i + 1), { color: i === 0 ? '#c5a664' : '#8d9094' }), transparent: true }));
    num.position.set(0.52, 6.55, 0); num.rotation.y = Math.PI / 2; g.add(num);
    const floorGlow = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 5.4), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(1, 0.8, 0.45), opacity: 0, map: radialTexture() }));
    floorGlow.rotation.x = -Math.PI / 2; floorGlow.position.set(0.4, 0.02, 0); g.add(floorGlow);
    const anchor = new THREE.Object3D(); anchor.position.set(0, 7.2, 0); g.add(anchor);
    gates.push({ g, gm, floorGlow, num, anchor, lit: 0, litT: i === 0 ? 0.4 : 0 });
  }
  const eL1 = new THREE.PointLight(0xffdca0, 50, 0, 2); eL1.position.set(40, 5.4, 0); east.add(eL1);
  const eL2 = new THREE.PointLight(0xb8c8e8, 14, 0, 2); eL2.position.set(40, 2.4, 3); east.add(eL2);

  // =============== dust ===============
  const dust = makeDust([
    { c: [0, 5.5, 0], s: [8, 9, 8], w: 220 }, { c: [0, 3.2, 45], s: [16, 5.5, 34], w: 220 },
    { c: [0, 2.6, 21], s: [4, 3.2, 10], w: 40 }, { c: [60, 3.8, 0], s: [90, 6.5, 8], w: 190 },
    { c: [-40, 4, 0], s: [16, 7, 16], w: 110 }, { c: [-21, 2.6, 0], s: [10, 3, 4], w: 30 },
  ], quality === 'high' ? 900 : quality === 'medium' ? 520 : 200);
  group.add(dust);

  // =============== runtime ===============
  function setLang(l) { screens.forEach((s) => s.setLang(l)); }
  function inside(p, pad = 0.25) {
    const x = p.x, z = p.z, y = p.y;
    if (y < 0.3 || y > 10.5) return false;
    if (Math.hypot(x, z) < RW - pad) return true;
    if (Math.abs(x) < COR.hw - pad && z >= 14 && z <= REC.z1 - pad) return true;
    if (Math.abs(z) < COR.hw - pad && x <= -14 && x >= WEST.x1 - 1) return true;
    if (Math.hypot(x - WEST.c.x, z - WEST.c.z) < WEST.r - pad && x < WEST.x1 + 1) return true;
    if (Math.abs(x) < REC.hw - pad && z >= REC.z0 && z <= REC.z1 - pad) return true;
    if (z > -EAST.hw + pad && z < EAST.hw - pad && x >= 14 && x <= EAST.x1 - pad) return y < EAST.h - 0.3;
    return false;
  }

  let T = 0;
  function update(t, dt, pointer) {
    T = t;
    showcase.update(t);
    shafts.forEach((s) => (s.uniforms.uTime.value = t)); dust.material.uniforms.uTime.value = t;
    screens.forEach((s) => s.update(t, dt));
    // wash light follows the brightest screen
    let best = 0, bi = 0; screens.forEach((s, i) => { if (s.act > best) { best = s.act; bi = i; } });
    recWash.position.set(sp[bi][0] * 5.2, 3.4, sp[bi][1]); recWash.intensity = 10 * best;
    // pillars
    for (const p of pillars) {
      p.rise += (p.riseT - p.rise) * Math.min(1, dt * 1.8); p.lit += (p.litT - p.lit) * Math.min(1, dt * 4);
      const e = 1 - Math.pow(1 - p.rise, 3); p.g.visible = p.rise > 0.002; p.g.scale.y = Math.max(0.001, e);
      p.slit.color.setRGB(0.5 + p.lit * 2.4, 0.42 + p.lit * 1.9, 0.28 + p.lit * 1.0); p.hot.material.opacity = p.lit * 0.9 * e;
    }
    pillarRing.visible = pillars[0].rise > 0.05;
    // lattice
    latt.rotation.y = t * 0.05; coreRing.rotation.z = t * 0.2;
    for (const n of locNodes) {
      n.hover += (n.hoverT - n.hover) * Math.min(1, dt * 5);
      const s = 1 + n.hover * 0.9; n.m.scale.setScalar(s); n.halo.scale.setScalar(1 + n.hover * 0.6); n.halo.rotation.x = t * 0.4; n.gl.material.opacity = n.hover * 0.8;
      n.g.position.copy(n.base).multiplyScalar(1 + n.hover * 0.12);
    }
    // gates
    for (const g of gates) {
      g.lit += (g.litT - g.lit) * Math.min(1, dt * 3);
      const v = 0.22 + g.lit * 2.4; g.gm.color.setRGB(v, v * 0.82, v * 0.5); g.floorGlow.material.opacity = g.lit * 0.55;
    }
    pool.material.opacity = 0.18 + Math.sin(t * 0.7) * 0.03;
  }

  return { group, M, showcase, screens, pillars, gates, locNodes, coreAnchor, latt, update, setLang, inside, spot, lights: { spot, fillA, fillB, key, recL, recL2, recWash, wLight, wLight2, eL1, eL2 }, dust, shafts, parts: { rot, rec, west, east }, shaft, shaft2, pool, floorRot: M.floorRot };
}

let _radial;
export function radialTexture() {
  if (_radial) return _radial;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); _radial = new THREE.CanvasTexture(c); return _radial;
}
