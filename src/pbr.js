import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { PBR } from './materials.js';

/**
 * Progressive enhancement with CC0 Poly Haven assets (public/assets/pbr, see LICENSE.txt).
 * Works over http(s). From file:// browsers refuse to upload local images to WebGL, so the
 * procedural materials simply stay — nothing breaks.
 */
export async function loadPBR({ renderer, scene, M, quality }) {
  if (location.protocol === 'file:' || quality === 'low') return false;
  const base = `${import.meta.env.BASE_URL}assets/pbr/`;
  const tl = new THREE.TextureLoader(); const load = (n, srgb) => tl.loadAsync(base + n).then((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; });
  try {
    const [wd, wr, fd, fn, fr] = await Promise.all([load('wall_diff.jpg', true), load('wall_rough.jpg'), load('floor_diff.jpg', true), load('floor_nor.jpg'), load('floor_rough.jpg')]);
    PBR.uDiff.value = wd; PBR.uRough.value = wr; PBR.uPBR.value = 1;
    const old = M.floorHall.map; const rep = old ? old.repeat.clone() : new THREE.Vector2(10, 10);
    [fd, fn, fr].forEach((t) => t.repeat.copy(rep));
    Object.assign(M.floorHall, { map: fd, normalMap: fn, roughnessMap: fr, roughness: 0.75, color: new THREE.Color(0x9c9ea2) }); M.floorHall.normalScale.set(0.9, 0.9); M.floorHall.needsUpdate = true;
    const hdr = await new HDRLoader().loadAsync(base + 'studio_1k.hdr');
    const pm = new THREE.PMREMGenerator(renderer); const env = pm.fromEquirectangular(hdr).texture; hdr.dispose(); pm.dispose();
    scene.environment = env; scene.environmentIntensity = 0.62;
    return true;
  } catch (e) { console.info('PBR assets unavailable, using procedural materials', e?.message); return false; }
}
