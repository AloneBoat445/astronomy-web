// ส่วนพิเศษของกาแล็กซีเด่น: ลมแก๊ส/ลำเจ็ต หางดาวจากการชน และฟองที่ว่าง (หน่วย = ล้านปีแสง)
import * as THREE from "three";
import { rng } from "../rng.js";
import { NOISE } from "./nebula-view.js";
import { v3 } from "./outer-base.js";

const V = `varying float y; varying vec3 vP, vN, vV; void main(){ y = uv.y; vP = position; vec4 m = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vV = -m.xyz; gl_Position = projectionMatrix * m; }`;
const PLUME = `uniform vec3 col; uniform float a, len;` + NOISE(4) + ` varying float y; varying vec3 vP, vN, vV;
  void main(){ float m = abs(dot(normalize(vN), normalize(vV))), n = fbm(vec3(vP.x*9., vP.y*3.5, vP.z*9.)/len + 3.);
    gl_FragColor = vec4(col * pow(1.-y, 1.4) * m * m * a * (.15 + 1.9*n*n*1.6), 1.);
    #include <colorspace_fragment>
  }`;
const BUBBLE = `uniform vec3 col; varying float y; varying vec3 vP, vN, vV;
  void main(){ float mu = abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(col * (pow(1.-mu, 2.6)*.26 + .012), 1.);
    #include <colorspace_fragment>
  }`;

const local = (d) => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v3(d.normal).normalize());

// กรวยแก๊สตามแกนหมุนของกาแล็กซี (พิกัดในตัว: รัศมีกาแล็กซี = 1)
export function plume(b, d, hex, { len, w0, w1, both = false, a = 1 }) {
  const g = new THREE.Group();
  g.position.copy(b.at.get(d.id));
  g.quaternion.copy(local(d));
  g.scale.setScalar(d.r);
  const m = b.keep(new THREE.ShaderMaterial({ ...b.lit, side: THREE.DoubleSide, uniforms: { col: { value: new THREE.Color(hex) }, a: { value: a }, len: { value: len } }, vertexShader: V, fragmentShader: PLUME }));
  for (const s of both ? [1, -1] : [1]) for (const k of both ? [1, 0.62, 0.3] : [1]) { // กรวยซ้อนกัน = มีเนื้อ
    const p = new THREE.Mesh(b.keep(new THREE.CylinderGeometry(w1 * k, w0 * k, len, 48, 1, true).translate(0, len / 2, 0)), m);
    if (s < 0) p.rotation.x = Math.PI;
    p.renderOrder = 4;
    g.add(p);
  }
  return g;
}

// หางดาวยาวสองเส้นที่แรงดึงเหวี่ยงออกไป (กาแล็กซีแอนเทนนา)
export function tails(b, d) {
  const g = new THREE.Group(), rnd = rng(`tails-${d.id}`), P = [], C = [], n3 = () => rnd() + rnd() + rnd() - 1.5;
  g.position.copy(b.at.get(d.id));
  g.quaternion.copy(local(d));
  g.scale.setScalar(d.r);
  for (let i = 0; i < 5200; i++) {
    const s = i % 2 ? 1 : -1, t = rnd() ** 0.8, a = 0.6 + 2.5 * t, r = 0.55 + 2.0 * t, w = 0.05 + 0.09 * t, k = (1 - t * 0.75) * (0.12 + rnd() ** 3 * 0.55);
    P.push(s * Math.cos(a) * r + n3() * w + 0.15, n3() * w, s * Math.sin(a) * r * 0.85 + n3() * w + 0.15);
    const q = rnd();
    C.push(k * (0.8 + q * 0.2), k * 0.86, k * (1.05 - q * 0.35));
  }
  b.points(P, C, 1.7, g).renderOrder = 4;
  return g;
}

// ฟองที่ว่าง: ขอบเรืองจาง ๆ (แสดงเฉพาะตอนเลือก)
export function createVoid(b, d) {
  const m = new THREE.Mesh(b.keep(new THREE.SphereGeometry(1, 64, 40)), b.keep(new THREE.ShaderMaterial({ ...b.lit, side: THREE.BackSide, uniforms: { col: { value: new THREE.Color(0x8fb0db) } }, vertexShader: V, fragmentShader: BUBBLE })));
  m.position.copy(b.at.get(d.id));
  m.scale.setScalar(d.r);
  m.visible = false;
  b.scene.add(m);
  return m;
}
