import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/**
 * The central exhibit. It is a deliberately abstract, representative
 * "display sculpture" (polished core + machined rings + six gold stage nodes).
 * It is NOT a depiction of any real airframe, mechanism or payload.
 * If /assets/models/tdn1.glb exists it replaces this sculpture at runtime.
 */
export function buildShowcase(M) {
  const root = new THREE.Group(); root.name = 'showcase';
  const spin = new THREE.Group(); root.add(spin);
  const shadowCast = (o) => { o.castShadow = true; o.receiveShadow = true; };

  const core = new THREE.Mesh(new THREE.SphereGeometry(0.82, 96, 64), M.glass); shadowCast(core); spin.add(core);
  // thin gold seam around the core
  const seam = new THREE.Mesh(new THREE.TorusGeometry(0.835, 0.008, 12, 160), M.gold); seam.rotation.x = Math.PI / 2 + 0.38; spin.add(seam);
  const seam2 = seam.clone(); seam2.rotation.set(Math.PI / 2 - 0.5, 0.9, 0); spin.add(seam2);

  // ring A: machined titanium, with four notch blocks
  const ringA = new THREE.Group(); spin.add(ringA);
  const a = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.055, 24, 220), M.titanium); shadowCast(a); ringA.add(a);
  for (let k = 0; k < 4; k++) {
    const n = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.09), M.titaniumDark); shadowCast(n);
    const ang = (k / 4) * Math.PI * 2 + 0.4; n.position.set(Math.cos(ang) * 1.7, Math.sin(ang) * 1.7, 0); n.rotation.z = ang; ringA.add(n);
  }
  ringA.rotation.x = Math.PI / 2.4;

  // ring B: thin gold hairline
  const ringB = new THREE.Group(); spin.add(ringB);
  const b = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.022, 16, 260), M.gold); ringB.add(b);
  ringB.rotation.set(0.3, 0, 0.55);

  // ring C: twelve titanium arcs (stages) with six gold nodes
  const ringC = new THREE.Group(); spin.add(ringC);
  const nodes = [];
  for (let k = 0; k < 12; k++) {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.085, 20, 40, 0.44), k % 2 ? M.titaniumDark : M.titanium);
    arc.rotation.z = (k / 12) * Math.PI * 2; shadowCast(arc); ringC.add(arc);
    if (k % 2 === 0) {
      const mid = (k / 12) * Math.PI * 2 + 0.22;
      const nd = new THREE.Mesh(new THREE.SphereGeometry(0.075, 24, 16), M.gold);
      nd.position.set(Math.cos(mid) * 2.55, Math.sin(mid) * 2.55, 0); ringC.add(nd); nodes.push(nd);
    }
  }
  ringC.rotation.set(Math.PI / 2 - 0.12, 0.1, 0);

  // anchors (hotspot targets) in root-local space
  const anchors = {};
  const addAnchor = (id, v) => { const o = new THREE.Object3D(); o.position.fromArray(v); root.add(o); anchors[id] = o; };

  function update(t) {
    spin.rotation.y = t * 0.06;
    ringA.rotation.z = t * 0.11; ringB.rotation.y = -t * 0.08; ringC.rotation.z = t * 0.035;
    core.rotation.y = t * 0.03;
    root.position.y = (root.userData.baseY || 0) + Math.sin(t * 0.5) * 0.04;
  }

  // optional drop-in replacement model
  async function tryLoadModel(url) {
    try {
      const head = await fetch(url, { method: 'HEAD' });
      if (!head.ok || !/octet|gltf|model/.test(head.headers.get('content-type') || '')) return false;
      const gltf = await new GLTFLoader().loadAsync(url);
      const m = gltf.scene, box = new THREE.Box3().setFromObject(m), size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
      const s = 3.4 / Math.max(size.x, size.y, size.z); m.scale.setScalar(s); m.position.sub(ctr.multiplyScalar(s));
      m.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
      spin.visible = false; const holder = new THREE.Group(); holder.add(m); root.add(holder); root.userData.holder = holder; root.userData.customModel = true;
      return true;
    } catch { return false; }
  }

  return { root, spin, update, anchors, addAnchor, tryLoadModel, nodes };
}
