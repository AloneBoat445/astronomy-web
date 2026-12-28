// จุดของแถบวัตถุ: การ์ดจอคิดตำแหน่งตามเคปเลอร์จากธาตุวงโคจร (belts.js) จึงโคจรตามเวลาได้โดยไม่กิน CPU
import * as THREE from "three";
import { beltElements } from "../belts.js";

const VERT = `attribute vec3 e1, e2; attribute float tone; uniform float days, px, op; uniform vec3 A, B; varying vec4 vC;
  void main(){
    float a = e1.x, e = e1.y, M = mod(e2.z + .01720209895/pow(a,1.5)*days, 6.2831853), E = M + e*sin(M);
    for (int k=0;k<4;k++) E -= (E - e*sin(E) - M)/(1. - e*cos(E));
    float x = a*(cos(E)-e), y = a*sqrt(1.-e*e)*sin(E), cw = cos(e2.y), sw = sin(e2.y), cn = cos(e2.x), sn = sin(e2.x), ci = cos(e1.z), si = sin(e1.z);
    vec3 p = vec3((cw*cn-sw*sn*ci)*x + (-sw*cn-cw*sn*ci)*y, (cw*sn+sw*cn*ci)*x + (-sw*sn+cw*cn*ci)*y, sw*si*x + cw*si*y);
    gl_Position = projectionMatrix*modelViewMatrix*vec4(p.x, p.z, -p.y, 1.);
    gl_PointSize = px*(.7 + .9*tone*tone); vC = vec4(mix(A, B, fract(tone*7.3)), op*(.25 + .75*tone)); }`;
const FRAG = `varying vec4 vC; void main(){ float r = length(gl_PointCoord-.5)*2.; if (r > 1.) discard; gl_FragColor = vec4(vC.rgb, vC.a*(1.-r*r*.7));
  #include <colorspace_fragment>
}`;

// คืน { root, setDate, setSelected, dispose }; J2000 = วันที่ 0 ของ M0
export function createBelts(pr) {
  const root = new THREE.Group(), days = { value: 0 }, bin = [], mats = {};
  const add = (kind, group, n, a, b, px, op) => {
    const { el, tone } = beltElements(kind, n), g = new THREE.BufferGeometry(), ib = new THREE.InterleavedBuffer(el, 6);
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3)); // three ต้องมี แต่ shader ไม่ใช้
    g.setAttribute("e1", new THREE.InterleavedBufferAttribute(ib, 3, 0));
    g.setAttribute("e2", new THREE.InterleavedBufferAttribute(ib, 3, 3));
    g.setAttribute("tone", new THREE.BufferAttribute(tone, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: { days, px: { value: px * pr }, op: { value: op }, A: { value: new THREE.Color(a) }, B: { value: new THREE.Color(b) } },
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
    });
    m.userData.op = op;
    const p = new THREE.Points(g, m);
    p.frustumCulled = false;
    p.renderOrder = -0.5;
    root.add(p);
    bin.push(g, m);
    (mats[group] ??= []).push(m);
  };
  add("main", "asteroid-belt", 9000, 0xb9a78e, 0x8d8a86, 1.6, 0.62);
  add("trojan", "asteroid-belt", 1700, 0x9a7a62, 0x7d726a, 1.5, 0.45);
  add("kuiper", "kuiper-belt", 7000, 0x9db4cc, 0xb58a74, 1.7, 0.62);
  return {
    root,
    setDate: (d) => { days.value = (d.getTime() - Date.UTC(2000, 0, 1, 12)) / 864e5; },
    // แถบที่เลือกสว่างขึ้น อีกแถบจางลง
    setSelected: (id) => { for (const k in mats) for (const m of mats[k]) m.uniforms.op.value = m.userData.op * (id === k ? 1.7 : id in mats ? 0.45 : 1); },
    dispose: () => { for (const x of bin) x.dispose(); },
  };
}
