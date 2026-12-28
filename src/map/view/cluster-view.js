// กระจุกดาวสามมิติ: จุดดาวกระจายแบบ Plummer (แน่นกลาง จางขอบ) ในขนาดจริงของกระจุก
import * as THREE from "three";
import { CLUSTERS } from "../models.js";
import { fadeFor, screenPx } from "../nebula.js";
import { rng } from "../rng.js";
import { GLOW_STOPS, softDot } from "./nebula-view.js";

// → { pos, col, size } พิกัดกระจุก รัศมี 1 (ล้วน: ทดสอบได้ไม่ต้องมี WebGL)
export function clusterStars(id) {
  const k = CLUSTERS[id], rnd = rng(`cl-${id}`), P = new Float32Array(k.n * 3), C = new Float32Array(k.n * 3), S = new Float32Array(k.n);
  const c = new THREE.Color(), old = [0xffc890, 0xffe2b8, 0xfff2dc], young = [0x9fbcff, 0xc8d8ff, 0xf0f4ff];
  for (let i = 0; i < k.n; i++) {
    let r; do r = k.core / Math.sqrt((rnd() * 0.985 + 1e-6) ** (-2 / 3) - 1); while (r > 1);
    const z = rnd() * 2 - 1, a = rnd() * 2 * Math.PI, q = Math.sqrt(1 - z * z);
    const dx = k.twin ? (i % 2 ? k.twin : -k.twin) : 0, f = k.twin ? 1 - k.twin : 1;
    P.set([r * q * Math.cos(a) * f + dx, r * z * f, r * q * Math.sin(a) * f + dx * 0.25], i * 3);
    const big = i < (k.big ?? k.n * 0.012), blue = rnd() < k.blue;
    c.setHex((blue ? young : old)[(rnd() * 3) | 0]);
    if (big && !blue) c.setHex(0xffa860); // ยักษ์แดง
    const b = big ? 1 : 0.16 + rnd() ** 3 * 0.75;
    C.set([c.r * b, c.g * b, c.b * b], i * 3);
    S[i] = big ? (k.open ? 7 : 4.2) + rnd() * 2 : 1.5 + b * 1.6;
  }
  return { pos: P, col: C, size: S };
}

export function createCluster(id, at) {
  const k = CLUSTERS[id], s = clusterStars(id), g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(s.pos, 3));
  g.setAttribute("color", new THREE.BufferAttribute(s.col, 3));
  g.setAttribute("size", new THREE.BufferAttribute(s.size, 1));
  const map = softDot(GLOW_STOPS), u = { map: { value: map }, op: { value: 0 }, z: { value: 1 }, gain: { value: k.open ? 1 : 0.4 } };
  const m = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    // ใกล้ขึ้น = จุดโตช้า ๆ (ยังเป็นดาว ไม่เป็นก้อน); มองไกล = จุดเล็กและจางลงพร้อมกัน ใจกลางไม่ล้นขาว
    vertexShader: `attribute float size; attribute vec3 color; uniform float z, gain; varying vec3 vC;
      void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p;
        float s = size * 1.9 * clamp(pow(z / max(.0001, -p.z), .5), .35, 2.6); gl_PointSize = max(s, 1.6); vC = color * min(1., s / 1.6) * min(1., s / 3.) * mix(gain, 1., smoothstep(.12, .45, length(position))); }`,
    fragmentShader: `uniform sampler2D map; uniform float op; varying vec3 vC;
      void main(){ gl_FragColor = vec4(vC * texture2D(map, gl_PointCoord).a * op, 1.);
        #include <colorspace_fragment>
      }`,
  });
  const root = new THREE.Group(), pts = new THREE.Points(g, m);
  root.position.copy(at);
  root.scale.setScalar(k.r);
  root.rotation.y = 0.9; // กระจุกคู่ไม่ซ้อนกันจากมุมตอนไปถึง
  pts.renderOrder = 3;
  pts.frustumCulled = false;
  root.add(pts);
  root.visible = false;
  let px = 0;
  function update(camera, h) {
    px = screenPx(k.r, camera.position.distanceTo(at), camera.fov, h);
    u.op.value = fadeFor(px);
    root.visible = u.op.value > 0;
    u.z.value = k.r * 2.4;
  }
  return { root, update, dispose() { g.dispose(); m.dispose(); map.dispose(); }, get px() { return px; } };
}
