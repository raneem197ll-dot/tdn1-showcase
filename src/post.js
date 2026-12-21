import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

const Grade = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uFade: { value: 1 }, uVig: { value: 0.55 }, uGrain: { value: 0.035 }, uCA: { value: 0.0007 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uTime,uFade,uVig,uGrain,uCA; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233))+uTime)*43758.5453); }
    void main(){
      vec2 d = vUv-.5; float r = dot(d,d);
      vec3 c; c.r = texture2D(tDiffuse, vUv + d*uCA*(1.+r*4.)).r; c.g = texture2D(tDiffuse, vUv).g; c.b = texture2D(tDiffuse, vUv - d*uCA*(1.+r*4.)).b;
      c *= 1.0 - uVig*smoothstep(.12,.62,r*1.6);
      c += (h(vUv*vec2(1920.,1080.))-.5)*uGrain;
      gl_FragColor = vec4(c*uFade, 1.);
    }`,
};

export function createPost(renderer, scene, camera, quality) {
  const size = renderer.getSize(new THREE.Vector2());
  const composer = new EffectComposer(renderer);
  const render = new RenderPass(scene, camera); composer.addPass(render);
  const bloom = new UnrealBloomPass(size, 0.3, 0.55, 0.9); composer.addPass(bloom);
  const bokeh = new BokehPass(scene, camera, { focus: 14, aperture: 0.00012, maxblur: 0.0045 }); composer.addPass(bokeh);
  const grade = new ShaderPass(Grade); composer.addPass(grade);
  composer.addPass(new OutputPass());
  const api = {
    composer, bloom, bokeh, grade,
    setQuality(q) { bloom.enabled = q !== 'low'; bokeh.enabled = q === 'high'; bloom.strength = q === 'high' ? 0.32 : 0.26; grade.uniforms.uGrain.value = q === 'low' ? 0 : 0.035; grade.uniforms.uCA.value = q === 'high' ? 0.0007 : 0.0; },
    setSize(w, h, pr) { composer.setPixelRatio(pr); composer.setSize(w, h); },
    focus(dist, aperture = 0.00012) { bokeh.uniforms.focus.value = dist; bokeh.uniforms.aperture.value = aperture; },
    render(t, dt) { grade.uniforms.uTime.value = t % 10; composer.render(dt); },
  };
  api.setQuality(quality); return api;
}
