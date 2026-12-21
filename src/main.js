import * as THREE from 'three';
import gsap from 'gsap';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CHAPTERS, UI } from './content.js';
import { buildWorld, OBJ_Y, WEST, EAST } from './world.js';
import { buildFlight } from './flight.js';
import { createPost } from './post.js';
import { Sound } from './audio.js';
import { createUI } from './ui.js';
import { loadPBR } from './pbr.js';

const params = new URLSearchParams(location.search);
const DEBUG = params.has('debug');
const coarse = matchMedia('(pointer:coarse)').matches;
const state = {
  lang: params.get('lang') === 'en' ? 'en' : 'ar', mode: params.get('mode') || 'interactive', chapter: -1, line: -1, playing: true,
  sound: false, voice: false, subs: true, quality: params.get('q') || 'auto', uiHidden: false, ready: false, seen: new Set(), cam: 'chase',
};
const SPOT = 1500, SHAFT = 0.15;
const FZ = -6000;                                    // flight environment lives far away; no visibility toggling needed
const $ = (id) => document.getElementById(id);
const sound = new Sound();

// ---------------------------------------------------------------- UI shell
const ui = createUI(state, {
  setMode: (m) => { state.mode = m; },
  setSound: (v) => { state.sound = v; },
  setQuality: (q) => { state.quality = q; },
  goto: (i) => goChapter(i),
  cam: (k) => setCam(k),
  refreshTitle: () => state.chapter >= 0 && ui.titleIn(CHAPTERS[state.chapter]),
});
ui.applyLang();

// ---------------------------------------------------------------- renderer
let renderer, scene, camera, world, flight, post, effQ = 'high';
const pick = (q) => (q === 'auto' ? (coarse || (navigator.deviceMemory && navigator.deviceMemory < 4) ? 'medium' : 'high') : q);

function fail(msg) { $('failTitle').textContent = UI[state.lang].loadFailTitle; $('failMsg').textContent = msg || UI[state.lang].loadFail; $('fail').hidden = false; $('intro').classList.add('gone'); $('hud').hidden = true; }

try {
  renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: false, powerPreference: 'high-performance', alpha: false, stencil: false });
} catch (e) { fail(); throw e; }
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.setClearColor(0x0a0b0c, 1);
$('gl').addEventListener('webglcontextlost', (e) => { e.preventDefault(); fail(); });

scene = new THREE.Scene(); scene.background = new THREE.Color(0x0a0b0c); scene.fog = new THREE.FogExp2(0x0c0d0f, 0.0055);
camera = new THREE.PerspectiveCamera(52, innerWidth / innerHeight, 0.1, 400);
const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.38;

// ---------------------------------------------------------------- camera rig
const rig = { pos: new THREE.Vector3(0, 1.7, 54), look: new THREE.Vector3(0, 2.6, 20), fov: 52, yaw: 0, pitch: 0 };
const orbit = { on: false, th: 0.9, ph: 1.4, r: 8, thT: 0.9, phT: 1.4, rT: 8, idle: 0 };
const ptr = { x: 0, y: 0, tx: 0, ty: 0 };
const input = { x: 0, y: 0, kx: 0, ky: 0, dx: 0, dy: 0 };
let camMode = 'rig';                                // 'rig' | 'orbit' | 'flight'
let tl = null, demo = null, token = 0, pending = 0;
const OBJ = new THREE.Vector3(0, OBJ_Y, 0);
const keys = new Set();

// ---------------------------------------------------------------- build
const t0 = performance.now();
async function boot() {
  const fonts = ['300 20px "Plex Arabic"', '400 20px "Plex Arabic"', '600 20px "Plex Arabic"', '300 20px "Plex Arabic"', '400 12px "Plex Mono"'];
  try { await Promise.all([...fonts.map((f) => document.fonts.load(f, 'TDN-1')), document.fonts.load('300 20px "Plex Arabic"', 'التكوين')]); } catch {}
  $('loadFill').style.width = '25%';
  effQ = pick(state.quality);
  world = buildWorld({ quality: effQ, lang: state.lang }); scene.add(world.group); $('loadFill').style.width = '55%';
  flight = buildFlight({ quality: effQ }); flight.group.position.set(0, 0, FZ); scene.add(flight.group); $('loadFill').style.width = '75%';
  post = createPost(renderer, scene, camera, effQ);
  applyQuality(effQ); resize();
  if (new URLSearchParams(location.search).has('model')) world.showcase.tryLoadModel(`${import.meta.env.BASE_URL}assets/models/tdn1.glb`).then((ok) => { if (ok) { state.customModel = true; ui.toast(state.lang === 'ar' ? 'تم تحميل النموذج المعتمد المحلي' : 'Loaded local approved model'); } });
  hotspotSetup();
  placeStart();
  loadPBR({ renderer, scene, M: world.M, quality: effQ }).then((ok) => { state.pbr = ok; });
  world.update(0, 0.016, ptr); post.render(0, 0.016); renderer.compile(scene, camera);
  $('loadFill').style.width = '100%'; state.ready = true; ui.applyLang(); $('enterBtn').disabled = false;
  if (DEBUG) console.info('boot ms', Math.round(performance.now() - t0));
  requestAnimationFrame(frame);
}

function applyQuality(q) {
  effQ = q; const dpr = Math.min(devicePixelRatio || 1, q === 'high' ? 2 : q === 'medium' ? 1.5 : 1); state.pr = dpr;
  renderer.setPixelRatio(dpr); renderer.shadowMap.enabled = q !== 'low'; post.setQuality(q); post.setSize(innerWidth, innerHeight, dpr);
  const sh = world.spot.shadow; const sz = q === 'high' ? 2048 : 1024; if (sh.mapSize.x !== sz) { sh.mapSize.set(sz, sz); sh.map?.dispose(); sh.map = null; }
  world.dust.visible = q !== 'low'; flight.sunL.castShadow = q !== 'low';
  scene.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => (m.needsUpdate = true)); });
  ui.buildBar();
}

function resize() {
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  post?.setSize(w, h, state.pr || 1);
}
addEventListener('resize', resize);
let idleT = 0; const wake = () => { idleT = 0; document.body.classList.remove('ui-idle'); };
['pointermove', 'pointerdown', 'keydown', 'touchstart'].forEach((ev) => addEventListener(ev, wake, { passive: true }));

// ---------------------------------------------------------------- colour script (one grade per chapter, one identity)
const SCRIPT = [
  { tint: [0.93, 0.98, 1.05], sat: 0.82, exp: 0.88 },   // 0 genesis: cold graphite, waiting
  { tint: [1.06, 1.0, 0.91], sat: 0.95, exp: 0.9 },     // 1 reveal: warm gold arrives
  { tint: [1.0, 1.0, 1.0], sat: 1.0, exp: 0.92 },       // 2 explore: neutral, honest materials
  { tint: [1.05, 1.0, 0.92], sat: 1.12, exp: 0.82 },    // 3 flight: daylight, the only warm exterior
  { tint: [0.94, 0.99, 1.05], sat: 0.78, exp: 0.9 },    // 4 institution: steel, sober
  { tint: [0.92, 1.02, 1.03], sat: 0.9, exp: 0.9 },     // 5 localisation: cool teal, industrial
  { tint: [1.07, 1.0, 0.9], sat: 0.95, exp: 0.9 },      // 6 roadmap: dusk gold, horizon
  { tint: [1.05, 1.0, 0.93], sat: 1.0, exp: 0.92 },     // 7 final
];
const TRANS = ['rise', 'iris', 'focus', 'flash', 'focus', 'iris', 'iris', 'flash'];   // a different way in for each chapter
const blur = { k: 0 };
function applyScript(i, d = 2.2) {
  const s = SCRIPT[i], g = post.grade.uniforms;
  gsap.to(g.uTint.value, { x: s.tint[0], y: s.tint[1], z: s.tint[2], duration: d, ease: 'sine.inOut' });
  gsap.to(g.uSat, { value: s.sat, duration: d, ease: 'sine.inOut' });
  if (i !== 3) gsap.to(renderer, { toneMappingExposure: s.exp, duration: d, ease: 'sine.inOut' });
}
function transOut(kind) {
  const g = post.grade.uniforms, D = 0.55;
  if (kind === 'flash') return gsap.to(g.uFlash, { value: 1, duration: D, ease: 'power3.in' });
  if (kind === 'iris') return gsap.to(g.uIris, { value: 1, duration: D + 0.1, ease: 'power2.in' });
  if (kind === 'focus') { gsap.to(g.uFade, { value: 0, duration: D, ease: 'power2.in' }); return gsap.to(blur, { k: 1, duration: D, ease: 'power2.in' }); }
  return gsap.to(g.uFade, { value: 0, duration: D });
}
function transIn(kind, first) {
  const g = post.grade.uniforms;
  if (kind === 'flash') { g.uFade.value = 1; return gsap.to(g.uFlash, { value: 0, duration: 2.0, ease: 'power2.out' }); }
  if (kind === 'iris') { g.uFade.value = 1; return gsap.to(g.uIris, { value: 0, duration: 1.6, ease: 'power2.out' }); }
  if (kind === 'focus') { g.uFade.value = 1; blur.k = 1; gsap.fromTo(g.uFade, { value: 0.0 }, { value: 1, duration: 0.5 }); return gsap.to(blur, { k: 0, duration: 2.2, ease: 'power3.out' }); }
  return gsap.to(g.uFade, { value: 1, duration: first ? 2.6 : 1.2, ease: 'power2.out' });
}

// ---------------------------------------------------------------- free roam (walk) — the world is the interface
const walk = { on: false, yaw: 0, pitch: 0, pos: new THREE.Vector3(), vel: new THREE.Vector3(), hinted: false };
function enterWalk() {
  if (walk.on || camMode !== 'rig' || state.mode === 'executive' || state.chapter < 0) return;
  gsap.killTweensOf([rig, rig.pos, rig.look]);
  const d = camera.getWorldDirection(new THREE.Vector3());
  walk.yaw = Math.atan2(-d.x, -d.z); walk.pitch = Math.asin(THREE.MathUtils.clamp(d.y, -1, 1)); walk.pos.copy(camera.position); walk.vel.set(0, 0, 0);
  walk.on = true; state.walking = true; camMode = 'walk'; ui.toast(state.lang === 'ar' ? 'تجوّل حر · W A S D للحركة، اسحب للنظر، Esc للعودة' : 'Free roam · W A S D to move, drag to look, Esc to return', 4200); ui.buildBar();
}
function exitWalk() {
  if (!walk.on) return; walk.on = false; state.walking = false; camMode = 'rig';
  const d = camera.getWorldDirection(new THREE.Vector3()); rig.pos.copy(camera.position); rig.look.copy(camera.position).addScaledVector(d, 10); rig.yaw = rig.pitch = 0; ui.buildBar();
}
const toggleWalk = () => (walk.on ? exitWalk() : enterWalk());
function stepWalk(dt) {
  const f = (keys.has('w') ? 1 : 0) - (keys.has('s') ? 1 : 0), r = (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0);
  const af = state.mode === 'presenter' ? 0 : (keys.has('arrowup') ? 1 : 0) - (keys.has('arrowdown') ? 1 : 0), ar = state.mode === 'presenter' ? 0 : (keys.has('arrowright') ? 1 : 0) - (keys.has('arrowleft') ? 1 : 0);
  const sp = keys.has('shift') ? 6.2 : 3.2, fw = THREE.MathUtils.clamp(f + af, -1, 1), rt = THREE.MathUtils.clamp(r + ar, -1, 1);
  const want = new THREE.Vector3(-Math.sin(walk.yaw) * fw + Math.cos(walk.yaw) * rt, 0, -Math.cos(walk.yaw) * fw - Math.sin(walk.yaw) * rt);
  if (want.lengthSq() > 1) want.normalize(); want.multiplyScalar(sp);
  walk.vel.lerp(want, Math.min(1, dt * 7));
  const tryMove = (dx, dz) => { const p = walk.pos.clone(); p.x += dx; p.z += dz; p.y = 1.7; if (world.inside(p, 0.45) && Math.hypot(p.x, p.z) > 2.9) { walk.pos.x = p.x; walk.pos.z = p.z; } };
  tryMove(walk.vel.x * dt, 0); tryMove(0, walk.vel.z * dt);
  walk.pos.y += (1.7 - walk.pos.y) * Math.min(1, dt * 4);
  camera.position.copy(walk.pos).y += Math.sin(T * 7.5) * 0.012 * Math.min(1, walk.vel.length() / 3);
  const yaw = walk.yaw - ptr.x * 0.02; camera.rotation.set(0, 0, 0); camera.rotateY(yaw); camera.rotateX(walk.pitch + ptr.y * 0.015);
}

// ---------------------------------------------------------------- helpers
const effBokeh = () => effQ === 'high';
const fade = (v, d = 0.6) => gsap.to(post.grade.uniforms.uFade, { value: v, duration: d, ease: 'power2.inOut', overwrite: true });
const fogTo = (hex, dens, d = 0.01) => { gsap.to(scene.fog.color, { ...new THREE.Color(hex), duration: d }); gsap.to(scene.fog, { density: dens, duration: d }); };
let flightEnv = false;
function setEnv(kind) {
  const f = kind === 'flight'; flightEnv = f;
  scene.fog.color.set(f ? 0xcfa874 : 0x0c0d0f); scene.fog.density = f ? 0.00052 : 0.0055; scene.background.set(f ? 0xcfa874 : 0x0a0b0c);
  camera.far = f ? 4600 : 400; camera.updateProjectionMatrix(); flight.setActive(f);
  world.lights.fillA.visible = world.lights.fillB.visible = true;
  renderer.toneMappingExposure = f ? 0.82 : renderer.toneMappingExposure;
}
function cam(tl_, at, d, pos, look, fov, ease = 'sine.inOut') {
  if (pos) tl_.to(rig.pos, { x: pos[0], y: pos[1], z: pos[2], duration: d, ease }, at);
  if (look) tl_.to(rig.look, { x: look[0], y: look[1], z: look[2], duration: d, ease }, at);
  if (fov) tl_.to(rig, { fov, duration: d, ease }, at);
}
function placeStart() { rig.pos.set(0, 1.7, 59.5); rig.look.set(0, 2.6, 20); rig.fov = 52; }
const setSpot = (v) => (world.lights.spot.intensity = v);
const setShaft = (v) => world.shafts.forEach((s, i) => (s.uniforms.uStrength.value = v * (i ? 0.44 : 1)));

function resetWorld(full = true) {
  world.screens.forEach((s) => (s.target = 0)); world.pillars.forEach((p) => { p.riseT = 0; p.litT = 0; });
  world.gates.forEach((g, i) => (g.litT = i === 0 ? 0.35 : 0)); world.locNodes.forEach((n) => (n.hoverT = 0));
  world.pool.visible = true;
  if (full) { setSpot(SPOT); setShaft(SHAFT); }
}

// ---------------------------------------------------------------- hotspots & panels
function hotspotSetup() {
  const ex = CHAPTERS[2].hotspots; ex.forEach((h) => world.showcase.addAnchor(h.id, h.local));
}
const wp = (o) => (v) => o.getWorldPosition(v);

function panelFor(item, tagOverride) { const build = () => ({ tag: tagOverride || item.tag, title: item[state.lang].t, body: item[state.lang].b, refresh: build }); return build(); }

function exploreHotspots(open) {
  const items = CHAPTERS[2].hotspots.map((h, i) => ({
    key: h.id, label: () => h[state.lang].t, getWorld: wp(world.showcase.anchors[h.id]), center: new THREE.Vector3(0, OBJ_Y, 0),
    onClick: () => { takeover(); open(i, true); }, onHover: () => {},
  }));
  ui.setHotspots(items); return items;
}
function pillarHotspots() {
  const items = CHAPTERS[4].pillars.map((p, i) => ({
    key: p.id, always: true, label: () => `${String(i + 1).padStart(2, '0')} ${p[state.lang].t}`, getWorld: wp(world.pillars[i].anchor),
    onClick: () => { takeover(); openPillar(i, true); }, onHover: (on) => { if (!demo) world.pillars[i].litT = on ? 1 : (litPillar === i ? 1 : 0.25); },
  }));
  ui.setHotspots(items); return items;
}
function nodeHotspots() {
  const items = CHAPTERS[5].nodes.map((n, i) => ({
    key: n.id, always: false, label: () => n[state.lang].t, getWorld: wp(world.locNodes[i].anchor), center: null,
    onClick: () => { takeover(); openNode(i, true); }, onHover: (on) => { if (!demo) world.locNodes[i].hoverT = on || litNode === i ? 1 : 0; },
  }));
  ui.setHotspots(items); return items;
}
function gateHotspots() {
  const items = CHAPTERS[6].gates.map((g, i) => ({
    key: g.id, always: false, label: () => `${String(i + 1).padStart(2, '0')} ${g[state.lang].t}`, getWorld: wp(world.gates[i].anchor),
    onClick: () => { takeover(); goGate(i, true); }, onHover: () => {},
  }));
  ui.setHotspots(items); return items;
}

let litPillar = -1, litNode = -1, litGate = 0, litHot = -1, hotItems = [];
function openHot(i, user) {
  litHot = i; hotItems.forEach((h, k) => (h.active = k === i)); const h = CHAPTERS[2].hotspots[i]; ui.showPanel(panelFor(h), hotItems[i]); sound.tick(1500 - i * 80);
}
function openPillar(i) {
  litPillar = i; world.pillars.forEach((p, k) => (p.litT = k === i ? 1 : 0.25)); hotItems.forEach((h, k) => (h.active = k === i)); ui.showPanel(panelFor(CHAPTERS[4].pillars[i]), hotItems[i]); sound.tick(1100 + i * 90);
}
function openNode(i) {
  litNode = i; world.locNodes.forEach((n, k) => (n.hoverT = k === i ? 1 : 0)); hotItems.forEach((h, k) => (h.active = k === i)); ui.showPanel(panelFor(CHAPTERS[5].nodes[i]), hotItems[i]); sound.tick(980 + i * 110);
}
function goGate(i, user) {
  litGate = i; const gx = EAST.gx(i); hotItems.forEach((h, k) => (h.active = k === i));
  world.gates.forEach((g, k) => (g.litT = k === i ? 1 : k < i ? 0.45 : 0.12));
  gsap.to(rig.pos, { x: gx - 7.6, y: 2.0, z: 0, duration: user ? 2.2 : 3, ease: 'power2.inOut', overwrite: 'auto' });
  gsap.to(rig.look, { x: gx, y: 3.3, z: 0, duration: user ? 2.2 : 3, ease: 'power2.inOut', overwrite: 'auto' });
  world.lights.eL1.position.x = gx - 3; world.lights.eL2.position.x = gx - 6;
  ui.showPanel(panelFor(CHAPTERS[6].gates[i]), hotItems[i]); sound.tick(900 + i * 100);
}

function takeover() {
  if (state.mode === 'executive') return;
  if (demo) { demo.kill(); demo = null; }
}

// ---------------------------------------------------------------- chapters
function clearChapter() {
  tl?.kill(); demo?.kill(); tl = demo = null; gsap.killTweensOf([rig, rig.pos, rig.look, orbit]);
  ui.hidePanel(); ui.clearHotspots(); ui.titleOut(); ui.markOut(); ui.showLine(null);
  ui.el.risk.hidden = true; ui.el.flight.hidden = true; ui.el.recap.hidden = true; hotItems = []; litPillar = litNode = litHot = -1;
  sound.stopVoice(); rig.yaw = rig.pitch = 0; camMode = 'rig'; orbit.on = false;
}

function runLines(ch, idx, startAt = 0) {
  let c = startAt; const t = gsap.timeline({ paused: false });
  ch.lines.forEach((ln, k) => { t.call(() => { state.line = k; ui.showLine(ln); sound.voiceOn = state.voice; sound.speak(ch.id, k, ln[state.lang], state.lang); }, null, c); c += ln.d; });
  t.to({}, { duration: 0.001 }, c); return t;
}

function endCheck() {
  pending--; if (pending > 0) return;
  if (state.mode === 'executive' && state.chapter < CHAPTERS.length - 1) goChapter(state.chapter + 1);
}

async function goChapter(i, opts = {}) {
  if (!state.ready || i < 0 || i >= CHAPTERS.length) return;
  const my = ++token; const first = state.chapter < 0;
  const kind = TRANS[i]; if (!effBokeh() && kind === 'focus') { /* DoF off on lower tiers: plain fade-through-black is used */ }
  if (first) post.grade.uniforms.uFade.value = 0; else transOut(kind);
  if (!first) await new Promise((r) => setTimeout(r, 680)); if (my !== token) return;
  exitWalk();
  clearChapter(); state.chapter = i; state.seen.add(i); ui.updateRail(); state.line = -1;
  const ch = CHAPTERS[i], S = SETUP[i]; resetWorld(); setEnv(i === 3 ? 'flight' : 'hall'); sound.mood(i); applyScript(i, first ? 0.01 : 2.2);
  tl = S.build(ch); demo = S.demo?.(ch) ?? null; pending = demo ? 2 : 1;
  tl.add(runLines(ch, i, S.lineStart || 0), 0);   // narration lives inside the chapter timeline, so pause/play covers both
  tl.eventCallback('onComplete', endCheck); demo?.eventCallback('onComplete', endCheck);
  ui.titleIn(ch); gsap.delayedCall(S.titleHold ?? 5.5, () => my === token && ui.titleOut());
  applyPlaying(); sound.hit(0.12, 60);
  transIn(kind, first);
  ui.buildBar();
  if (!walk.hinted && state.mode === 'interactive' && i !== 2 && i !== 3) { walk.hinted = true; gsap.delayedCall(9, () => my === token && !walk.on && ui.toast(state.lang === 'ar' ? 'جرّب التجوّل الحر: اضغط W A S D' : 'Try free roam: press W A S D', 5000)); }
}
function applyPlaying() { tl?.paused(!state.playing); demo?.paused(!state.playing); ui.buildBar(); }

// Per-chapter staging ------------------------------------------------------
const SETUP = [
  { // 0 Genesis
    build(ch) {
      const t = gsap.timeline({ paused: false }); const L = ch.lines; camMode = 'rig';
      rig.pos.set(0, 1.7, 59.5); rig.look.set(0, 2.5, 22); rig.fov = 50;
      cam(t, 0, 27, [0, 1.75, 33], [0, 2.4, 6], 50, 'none');
      let c = 0; L.forEach((ln, k) => {
        t.call(() => (world.screens[k].target = 1), null, c + 0.4); sound.tick();
        const side = k % 2 ? -1 : 1; /* +yaw looks west */ t.to(rig, { yaw: side * 0.62, duration: 2.2, ease: 'sine.inOut' }, c + 0.2).to(rig, { yaw: 0, duration: 2.4, ease: 'sine.inOut' }, c + ln.d - 2.3);
        c += ln.d;
      });
      return t;
    },
  },
  { // 1 Reveal
    lineStart: 6,
    build(ch) {
      const t = gsap.timeline(); camMode = 'rig'; world.screens.forEach((s) => (s.target = 0.0));
      rig.pos.set(0, 1.7, 28.6); rig.look.set(0, 2.2, 6); rig.fov = 48; setSpot(0); setShaft(0); world.pool.visible = false;
      cam(t, 0, 7, [0, 1.8, 13.4], [0, 2.4, 2], 46, 'power2.inOut');
      cam(t, 7, 18, [5.4, 2.5, 9.4], [0, OBJ_Y, 0], 40, 'sine.inOut');
      t.call(() => sound.whoosh(1), null, 0.2)
        .to({ v: 0 }, { v: 1, duration: 3.4, ease: 'power2.out', onUpdate() { const k = this.targets()[0].v; setSpot(SPOT * k); setShaft(SHAFT * k); world.pool.visible = k > 0.3; } }, 5.4)
        .call(() => { sound.hit(0.42, 48); ui.markIn('TDN-1'); }, null, 7.2).call(() => ui.markOut(), null, 15.5);
      return t;
    },
  },
  { // 2 Explore
    lineStart: 0, titleHold: 5,
    build() {
      const t = gsap.timeline(); camMode = 'orbit'; orbit.on = true; setSpot(SPOT); setShaft(SHAFT);
      const p = camera.position.clone().sub(OBJ); orbit.r = Math.max(4, p.length()); orbit.th = Math.atan2(p.x, p.z); orbit.ph = Math.acos(THREE.MathUtils.clamp(p.y / orbit.r, -1, 1));
      orbit.thT = orbit.th; orbit.phT = orbit.ph; orbit.rT = orbit.r;
      t.to(orbit, { rT: 6.6, phT: 1.4, duration: 6, ease: 'sine.inOut' }, 0);
      t.call(() => ui.toast(UI[state.lang][ui.touch ? 'controlsHintTouch' : 'controlsHintDesktop'], 5200), null, 3);
      return t;
    },
    demo() {
      hotItems = exploreHotspots(openHot); const d = gsap.timeline();
      d.call(() => hotItems.forEach((h) => h.el?.classList.add('on')), null, 1.5);
      CHAPTERS[2].hotspots.forEach((h, k) => d.call(() => openHot(k), null, 5 + k * 5.2));
      d.call(() => ui.hidePanel(), null, 5 + 5 * 5.2); d.to({}, { duration: 1 }, 5 + 5 * 5.2 + 0.5); return d;
    },
  },
  { // 3 Flight
    titleHold: 5,
    build() {
      const t = gsap.timeline(); camMode = 'flight'; ui.el.flight.hidden = false; flight.st.u = 0.02; flight.st.lat = flight.st.latT = 0; flight.st.vert = flight.st.vertT = 0; flight.st.primed = false;
      state.cam = 'orbit'; flight.setMode('orbit'); ui.applyLang(); ui.el.flight.hidden = false;
      t.call(() => setCam('chase'), null, 9);
      t.call(() => sound.whoosh(0.7), null, 0.1);
      return t;
    },
    demo() { const d = gsap.timeline(); d.to({}, { duration: 28 }); return d; },
  },
  { // 4 Institution
    titleHold: 5,
    build() {
      const t = gsap.timeline(); camMode = 'rig'; rig.pos.set(0, 2.5, 13.4); rig.look.set(0, 3.2, -3); rig.fov = 56; setSpot(SPOT); setShaft(SHAFT);
      cam(t, 0, 28, [0, 2.1, 11.4], [0, 3.5, -4], 52, 'sine.inOut');
      world.pillars.forEach((p, i) => t.call(() => { p.riseT = 1; sound.tick(300 + i * 90); }, null, 1 + i * 0.4));
      t.call(() => { world.pillars.forEach((p) => (p.litT = 0.25)); ui.el.risk.hidden = false; }, null, 5.2);
      t.call(() => (hotItems = pillarHotspots()), null, 3.5);
      return t;
    },
    demo() { const d = gsap.timeline(); CHAPTERS[4].pillars.forEach((p, k) => d.call(() => openPillar(k), null, 8 + k * 4.4)); d.call(() => ui.hidePanel(), null, 8 + 6 * 4.4); d.to({}, { duration: 1 }, 8 + 6 * 4.4 + 0.5); return d; },
  },
  { // 5 Localisation
    titleHold: 5,
    build() {
      const t = gsap.timeline(); camMode = 'rig'; rig.pos.set(-8.5, 1.7, 0); rig.look.set(-30, 2.4, 0); rig.fov = 52;
      cam(t, 0, 7, [-26, 1.7, 0], [-36, 2.6, 0], 52, 'power1.inOut'); cam(t, 7, 7, [-39, 2.5, 8.8], [-40, 3.4, 0], 50, 'sine.inOut');
      t.call(() => sound.whoosh(0.6), null, 0.1).call(() => (hotItems = nodeHotspots()), null, 12);
      return t;
    },
    demo() { const d = gsap.timeline(); CHAPTERS[5].nodes.forEach((n, k) => d.call(() => openNode(k), null, 14 + k * 4.4)); d.call(() => { ui.hidePanel(); world.locNodes.forEach((n) => (n.hoverT = 0)); }, null, 14 + 5 * 4.4); d.to({}, { duration: 1 }, 14 + 5 * 4.4 + 0.5); return d; },
  },
  { // 6 Roadmap
    titleHold: 5,
    build() {
      const t = gsap.timeline(); camMode = 'rig'; rig.pos.set(16.6, 1.7, 0); rig.look.set(46, 2.8, 0); rig.fov = 54;
      cam(t, 0, 8, [32.4, 2.0, 0], [40, 3.2, 0], 52, 'power2.inOut');
      t.call(() => sound.whoosh(0.6), null, 0.1).call(() => (hotItems = gateHotspots()), null, 3);
      return t;
    },
    demo() { const d = gsap.timeline(); CHAPTERS[6].gates.forEach((g, k) => d.call(() => goGate(k), null, 9 + k * 6)); d.call(() => ui.hidePanel(), null, 9 + 6 * 6); d.to({}, { duration: 1 }, 9 + 6 * 6 + 0.5); return d; },
  },
  { // 7 Final
    titleHold: 4.5,
    build(ch) {
      const t = gsap.timeline(); camMode = 'rig'; rig.pos.set(0, 1.5, 13.8); rig.look.set(0, 6.2, 0); rig.fov = 52; setSpot(SPOT); setShaft(SHAFT * 1.25);
      cam(t, 0, 24, [0, 2.0, 9.6], [0, 4.6, 0], 46, 'sine.inOut');
      t.call(() => ui.markIn('TDN-1'), null, 1.5).call(() => { ui.el.recap.hidden = false; $('recapList').innerHTML = ch.recap[state.lang].map((x) => `<li>${x}</li>`).join(''); }, null, 9);
      t.call(() => sound.hit(0.3, 44), null, 1.6);
      return t;
    },
  },
];

function setCam(k) { state.cam = k; flight.setMode(k); ui.seg(ui.el.camSeg, Object.entries(UI[state.lang].flightCams), k, (x) => setCam(x)); }

// ---------------------------------------------------------------- input
const drag = { id: null, x: 0, y: 0, sx: 0, sy: 0, pts: new Map(), pinch: 0 };
const cv = $('gl');
cv.addEventListener('pointerdown', (e) => {
  cv.setPointerCapture(e.pointerId); drag.pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); drag.id = e.pointerId; drag.x = drag.sx = e.clientX; drag.y = drag.sy = e.clientY;
  if (drag.pts.size === 2) { const [a, b] = [...drag.pts.values()]; drag.pinch = Math.hypot(a.x - b.x, a.y - b.y); }
  if (camMode === 'orbit') takeover();
});
cv.addEventListener('pointermove', (e) => {
  ptr.tx = (e.clientX / innerWidth) * 2 - 1; ptr.ty = -((e.clientY / innerHeight) * 2 - 1);
  if (!drag.pts.has(e.pointerId)) return; drag.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (drag.pts.size === 2 && camMode === 'orbit') { const [a, b] = [...drag.pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y); orbit.rT = THREE.MathUtils.clamp(orbit.rT * (drag.pinch / Math.max(d, 1)), 3.2, 10.5); drag.pinch = d; return; }
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
  if (camMode === 'orbit') { orbit.thT -= dx * 0.006; orbit.phT = THREE.MathUtils.clamp(orbit.phT - dy * 0.005, 0.55, 2.0); orbit.idle = 0; }
  else if (camMode === 'flight') { input.dx = THREE.MathUtils.clamp((e.clientX - drag.sx) / 90, -1, 1); input.dy = THREE.MathUtils.clamp(-(e.clientY - drag.sy) / 90, -1, 1); const s = $('stick').firstElementChild; s.style.transform = `translate(${input.dx * 34}px,${-input.dy * 34}px)`; }
  else if (camMode === 'walk') { walk.yaw -= dx * 0.0042; walk.pitch = THREE.MathUtils.clamp(walk.pitch - dy * 0.0036, -1.1, 1.1); }
  else { rig.yaw = THREE.MathUtils.clamp(rig.yaw - dx * 0.0032, -0.55, 0.55); rig.pitch = THREE.MathUtils.clamp(rig.pitch - dy * 0.0028, -0.3, 0.3); }
});
const up = (e) => { drag.pts.delete(e.pointerId); input.dx = input.dy = 0; const s = $('stick').firstElementChild; if (s) s.style.transform = ''; };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('wheel', (e) => { e.preventDefault(); if (camMode === 'orbit') { takeover(); orbit.rT = THREE.MathUtils.clamp(orbit.rT * Math.exp(e.deltaY * 0.0012), 3.2, 10.5); } else if (camMode === 'flight') flight.setSpeed(flight.st.speed - e.deltaY * 0.001); }, { passive: false });

addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' && e.key !== 'Escape') return;
  const k = e.key; keys.add(k.toLowerCase());
  const rtl = state.lang === 'ar'; const nextK = rtl ? 'ArrowLeft' : 'ArrowRight', prevK = rtl ? 'ArrowRight' : 'ArrowLeft';
  if (!$('hud').hidden) {
    if (state.mode === 'presenter' && k === nextK || k === 'PageDown' || k.toLowerCase() === 'n') { e.preventDefault(); goChapter(state.chapter + 1); }
    else if (state.mode === 'presenter' && k === prevK || k === 'PageUp' || k.toLowerCase() === 'p') { e.preventDefault(); goChapter(state.chapter - 1); }
    else if (k === ' ') { e.preventDefault(); togglePlay(); }
    else if (k.toLowerCase() === 'r') replay(); else if (k.toLowerCase() === 'h') toggleHide(); else if (k.toLowerCase() === 'm') toggleSound();
    else if (k.toLowerCase() === 'f') toggleFull(); else if (k === 'Escape') { if (walk.on) exitWalk(); else ui.hidePanel(); } else if (k.toLowerCase() === 'g') toggleWalk();
    else if (camMode === 'rig' && 'wasd'.includes(k.toLowerCase()) && k.length === 1) { enterWalk(); }
    else if (k.toLowerCase() === 'c' && camMode === 'flight') { const o = ['chase', 'orbit', 'fpv', 'top']; setCam(o[(o.indexOf(state.cam) + 1) % 4]); }
    else if (camMode === 'flight' && (k === '+' || k === '=')) flight.setSpeed(flight.st.speed + 0.15); else if (camMode === 'flight' && (k === '-' || k === '_')) flight.setSpeed(flight.st.speed - 0.15);
    else if (/^[1-8]$/.test(k)) goChapter(+k - 1);
    else if (camMode === 'orbit' && k.startsWith('Arrow')) { takeover(); if (k === 'ArrowLeft') orbit.thT += 0.25; if (k === 'ArrowRight') orbit.thT -= 0.25; if (k === 'ArrowUp') orbit.phT = Math.max(0.55, orbit.phT - 0.15); if (k === 'ArrowDown') orbit.phT = Math.min(2.0, orbit.phT + 0.15); }
    if (camMode === 'flight' && (k.startsWith('Arrow') || 'wasd'.includes(k.toLowerCase()))) e.preventDefault();
  }
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

// ---------------------------------------------------------------- controls
function togglePlay() { state.playing = !state.playing; applyPlaying(); }
function replay() { goChapter(state.chapter); }
function toggleHide() { state.uiHidden = !state.uiHidden; document.body.classList.toggle('ui-hidden', state.uiHidden); ui.buildBar(); }
function toggleSound() { state.sound = !state.sound; sound.setEnabled(state.sound); if (state.sound) sound.mood(Math.max(0, state.chapter)); ui.buildBar(); }
function toggleFull() { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); }
$('bPlay').onclick = togglePlay; $('bReplay').onclick = replay; $('bNext').onclick = () => goChapter(state.chapter + 1); $('bPrev').onclick = () => goChapter(state.chapter - 1);
$('bHide').onclick = toggleHide; $('bWalk').onclick = toggleWalk; $('bSound').onclick = toggleSound; $('bFull').onclick = toggleFull; $('panelX').onclick = () => ui.hidePanel();
$('bVol').oninput = (e) => sound.setVolume(+e.target.value);
$('bVoice').onclick = () => { state.voice = !state.voice; sound.voiceOn = state.voice; if (state.voice && !state.sound) toggleSound(); if (state.voice) ui.toast(UI[state.lang].voiceNote, 5200); else sound.stopVoice(); ui.buildBar(); };
$('bSubs').onclick = () => { state.subs = !state.subs; ui.el.subs.classList.toggle('off', !state.subs); ui.buildBar(); };
$('bQual').onclick = () => { const o = ['auto', 'high', 'medium', 'low']; state.quality = o[(o.indexOf(state.quality) + 1) % 4]; applyQuality(pick(state.quality)); };
$('bLang').onclick = switchLang; $('introLang').onclick = switchLang;
$('bMode').onclick = () => { const o = ['executive', 'interactive', 'presenter']; state.mode = o[(o.indexOf(state.mode) + 1) % 3]; ui.buildBar(); if (state.mode === 'executive') { state.playing = true; applyPlaying(); } };
function switchLang() {
  state.lang = state.lang === 'ar' ? 'en' : 'ar'; ui.applyLang(); world.setLang(state.lang);
  if (state.chapter >= 0) { const ch = CHAPTERS[state.chapter]; ui.titleIn(ch); if (state.line >= 0 && ch.lines[state.line]) ui.showLine(ch.lines[state.line]); if (!ui.el.recap.hidden) $('recapList').innerHTML = ch.recap[state.lang].map((x) => `<li>${x}</li>`).join(''); }
  hotItems.forEach((h) => h.el && (h.el.querySelector('b').textContent = h.label()));
}
$('enterBtn').onclick = async () => {
  if (!state.ready) return;
  sound.init(); sound.setEnabled(state.sound); $('bVol').value = sound.volume;
  $('intro').classList.add('gone'); $('hud').hidden = false; document.body.classList.remove('ui-hidden');
  state.playing = true; if (state.mode === 'presenter') ui.toast(UI[state.lang].presenterKeys, 5000);
  goChapter(params.has('ch') ? +params.get('ch') : 0);
};

// ---------------------------------------------------------------- loop
let last = performance.now(), T = 0, slow = 0, frames = 0, acc = 0;
const tmpD = new THREE.Vector3(), q1 = new THREE.Quaternion(), UPV = new THREE.Vector3(0, 1, 0);
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now; T += dt;
  // adaptive quality (auto only)
  acc += dt; frames++; if (acc > 3) { const ms = (acc / frames) * 1000; acc = 0; frames = 0; if (state.quality === 'auto' && ms > 34 && state.chapter >= 0) { slow++; if (slow >= 2 && effQ !== 'low') { applyQuality(effQ === 'high' ? 'medium' : 'low'); ui.toast(UI[state.lang].reduce); slow = 0; } } else slow = 0; }

  idleT += dt; if (idleT > 5 && state.chapter >= 0 && !ui.panelOpen) document.body.classList.add('ui-idle');
  if (state.chapter < 0 && rig) { rig.pos.z = 59.5 - (1 - Math.cos(Math.min(T, 40) * 0.12)) * 1.8; rig.pos.x = Math.sin(T * 0.1) * 0.5; }
  ptr.x += (ptr.tx - ptr.x) * Math.min(1, dt * 3); ptr.y += (ptr.ty - ptr.y) * Math.min(1, dt * 3);
  // flight input
  const kx = (keys.has('arrowright') || keys.has('d') ? 1 : 0) - (keys.has('arrowleft') || keys.has('a') ? 1 : 0), ky = (keys.has('arrowup') || keys.has('w') ? 1 : 0) - (keys.has('arrowdown') || keys.has('s') ? 1 : 0);
  input.x = THREE.MathUtils.clamp(kx + input.dx, -1, 1); input.y = THREE.MathUtils.clamp(ky + input.dy, -1, 1);

  world.update(T, state.playing ? dt : dt * 0.15, ptr);
  // the exhibit's key light follows the visitor's cursor
  const L = world.lights.key; L.position.x += (ptr.x * 4.2 - L.position.x) * Math.min(1, dt * 4); L.position.y += (2.2 + ptr.y * 1.8 - L.position.y) * Math.min(1, dt * 4); L.intensity = 38;

  if (state.playing) world.screens.forEach(() => {});
  let fov = rig.fov;
  if (camMode === 'flight') {
    flight.update(T, dt, state.mode === 'executive' ? { x: 0, y: 0 } : input, ptr.x);
    camera.position.copy(flight.st.camPos).add(new THREE.Vector3(0, 0, FZ)); tmpD.copy(flight.st.camLook).add(new THREE.Vector3(0, 0, FZ)); camera.lookAt(tmpD); fov = flight.st.fov;
  } else if (camMode === 'walk') {
    stepWalk(dt); fov = 62;
  } else if (camMode === 'orbit') {
    orbit.idle += dt; if (orbit.idle > 4 || demo) orbit.thT += dt * 0.07;
    const k = Math.min(1, dt * 5); orbit.th += (orbit.thT - orbit.th) * k; orbit.ph += (orbit.phT - orbit.ph) * k; orbit.r += (orbit.rT - orbit.r) * k;
    const s = Math.sin(orbit.ph); camera.position.set(Math.sin(orbit.th) * s * orbit.r, OBJ_Y + Math.cos(orbit.ph) * orbit.r, Math.cos(orbit.th) * s * orbit.r); camera.position.y = Math.max(camera.position.y, 0.9); camera.lookAt(OBJ.x, OBJ.y - 0.15, OBJ.z); fov = 42;
  } else {
    camera.position.copy(rig.pos); tmpD.copy(rig.look).sub(rig.pos);
    const yaw = rig.yaw - ptr.x * 0.045, pit = rig.pitch + ptr.y * 0.03; tmpD.applyAxisAngle(UPV, yaw); const right = new THREE.Vector3().crossVectors(tmpD, UPV).normalize(); tmpD.applyAxisAngle(right, pit);
    camera.lookAt(tmpD.add(rig.pos));
    
  }
  if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov * (camera.aspect < 1 ? 1.35 : 1); camera.updateProjectionMatrix(); }
  camera.updateMatrixWorld();
  if (DEBUG && camMode === 'rig' && !world.inside(camera.position, 0.1)) window.__oob = (window.__oob || 0) + 1;

  post.focus(Math.max(1, camMode === 'walk' ? 9 : camera.position.distanceTo(camMode === 'orbit' ? OBJ : rig.look)), (camMode === 'orbit' ? 0.00016 : 0.0001) + blur.k * 0.0016);
  post.bokeh.enabled = (!flightEnv && effQ === 'high') || (blur.k > 0.02 && effQ !== 'low');
  ui.updateHotspots(camera, innerWidth, innerHeight);
  const lf = world.lights; lf.wLight.intensity = 60; post.render(T, dt);
}

if (DEBUG) window.__tdn = { walk, enterWalk, exitWalk, seek: (t) => { tl?.time(t, false); demo?.time(t, false); }, state, rig, orbit, goChapter, camera, get world() { return world; }, get flight() { return flight; }, setQuality: (q) => { state.quality = q; applyQuality(pick(q)); }, ui, togglePlay, scene };
boot().catch((e) => { console.error(e); fail(); });
