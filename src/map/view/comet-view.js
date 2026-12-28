// หางดาวหาง: แผ่นบางหันหากล้องเสมอ สองหาง — ไอออนสีน้ำเงินตรงแคบ (ลมสุริยะพัด) และฝุ่นสีครีมโค้งกว้าง (ฝุ่นตามหลัง)
import * as THREE from "three";

const N = 48; // จำนวนท่อนตามความยาว
const VERT = `attribute vec2 q; uniform vec3 away, lag; uniform float len, wide, bend; varying vec3 k; varying float near;
  void main(){ float u = q.x; vec3 c = away*u + lag*u*u*bend, t = normalize(away + lag*2.*u*bend);
    vec3 w = (modelMatrix*vec4(c*len,1.)).xyz, s = cross(t, normalize(cameraPosition - w)); float l = length(s); s /= max(l, 1e-4);
    near = smoothstep(.05,.35,l);                                                // มองตามแนวหางพอดี: จางแทนแผ่นบิด
    vec3 p = (c + s*q.y*wide*pow(u,.62))*len; float w0 = max(wide*pow(u,.62), 1e-4); k = vec3(u, q.y*w0, w0); // หารกลับใน fragment: ลายไม่หักตามสามเหลี่ยม
    gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.); }`;
const FRAG = `uniform vec3 col; uniform float op, streak; varying vec3 k; varying float near;
  float h(float x){ return fract(sin(x*127.1)*43758.5453); } float n(float x){ float i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(h(i),h(i+1.),f); }
  void main(){ float y = k.y/k.z, a = exp(-y*y*4.5) - .011, l = pow(1.-k.x, 1.7)/(1. + 1.5*k.x) + .9*exp(-k.x*14.);
    float s = mix(1., .45 + .9*n(y*9.+3.)*n(y*23.+k.x*2.), streak); gl_FragColor = vec4(col*max(a,0.)*l*s*op*near, 1.);
    #include <colorspace_fragment>
  }`;

export function createTail() {
  const g = new THREE.BufferGeometry(), q = [], idx = [];
  for (let i = 0; i <= N; i++) { const u = (i / N) ** 1.4; q.push(u, -1, u, 1); if (i) { const b = i * 2; idx.push(b - 2, b - 1, b, b - 1, b + 1, b); } }
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array((N + 1) * 6), 3));
  g.setAttribute("q", new THREE.Float32BufferAttribute(q, 2));
  g.setIndex(idx);
  const away = { value: new THREE.Vector3(1, 0, 0) }, lag = { value: new THREE.Vector3(0, 0, 1) }, root = new THREE.Group();
  const strip = (color, wide, bend, streak) => {
    const m = new THREE.ShaderMaterial({
      uniforms: { away, lag, len: { value: 1 }, wide: { value: wide }, bend: { value: bend }, col: { value: new THREE.Color(color) }, op: { value: 1 }, streak: { value: streak } },
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    });
    const o = new THREE.Mesh(g, m);
    o.frustumCulled = false;
    root.add(o);
    return m;
  };
  const dust = strip(0xe8d6b0, 0.2, 0.38, 0.35), ion = strip(0x5f9dff, 0.05, 0.03, 0.9);
  const v = new THREE.Vector3();
  // out = ทิศออกจากดวงอาทิตย์, vel = ทิศที่ดาวหางวิ่ง (หน่วย), len = ความยาว (AU), power 0..1 = ความสว่าง
  function set(out, vel, len, power) {
    root.visible = power > 0.02;
    if (!root.visible) return;
    away.value.copy(out);
    v.copy(vel).negate().addScaledVector(out, vel.dot(out)); // เฉพาะส่วนที่ตั้งฉากกับหาง
    lag.value.copy(v.lengthSq() < 1e-6 ? v.set(out.z, 0, -out.x) : v).normalize();
    dust.uniforms.len.value = len * 0.75; ion.uniforms.len.value = len;
    dust.uniforms.op.value = 0.34 * power; ion.uniforms.op.value = 0.3 * power;
  }
  return { root, set, dispose() { g.dispose(); dust.dispose(); ion.dispose(); } };
}
