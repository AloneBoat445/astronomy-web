// Cygnus X-1: ดาวยักษ์ผิวเดียวที่ยืดเป็นธารแก๊ส สลายเป็นแสงร้อนวนเข้าหลุมดำ + จานพอกพูนมวล + ลำเจ็ต (mockup 2026-12-23)
// รูปทรงมาจาก cygnus.js; ทุกอย่างอยู่ในพิกัดแบบ (root ย่อ/หมุน) → ความละเอียดไม่ตกแม้อยู่ไกล 7,000 ปีแสง
import * as THREE from "three";
import { CYGNUS, HOLE, STAR, skinMesh, streamLine } from "../cygnus.js";
import { fadeFor, screenPx } from "../nebula.js";
import { rng } from "../rng.js";
import { GLOW_STOPS, NOISE, aim, softDot } from "./nebula-view.js";

const N = 1400; // จำนวนละอองรอบธาร
const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
const SS = `float ss(float a, float b, float x){ float k = clamp((x-a)/(b-a), 0., 1.); return k*k*(3.-2.*k); }`;

const SKIN_V = `attribute float aS, aT; attribute vec2 aA; varying float s, k; varying vec2 an; varying vec3 vP, vN, vV;
  void main(){ s = aS; k = aT; an = aA; vP = position - vec3(${STAR.x.toFixed(2)}, 0., 0.); vec4 m = modelViewMatrix * vec4(position, 1.);
    vN = normalMatrix * normal; vV = -m.xyz; gl_Position = projectionMatrix * m; }`;
// ความเร็วไหลต้องเท่ากันทั้งธาร: ถ้าต่างตามตำแหน่ง ลายจะถูกยืดสะสมจนแตกเป็นเม็ดเมื่อเปิดทิ้งไว้
// solid: 1 = ผิวดาวทึบ → 0 = แก๊สโปร่ง (ขาดเป็นริ้วตาม noise ที่ไหลไปตามธาร)
const SKIN_F = `uniform float t, fade; varying float s, k; varying vec2 an; varying vec3 vP, vN, vV;` + NOISE(4) + SS + `
  void main(){
    float st = fbm(vec3(an * 3.4, s * 2.6 - t * .7));
    float solid = 1. - ss(0., .42, k + (st - .47) * .30 * ss(0., .06, k));`;
const HIDE_F = SKIN_F + `
    if (solid < .6) discard;
    gl_FragColor = vec4(0.); }`;
const STAR_F = SKIN_F + `
    float mu = abs(dot(normalize(vN), normalize(vV))), fl = ss(0., .10, k);
    float n = fbm(vP * 7. + t * .06), g = fbm(vP * 22. - t * .08), sf = fbm(vec3(an * 8., s * 7. - t * 1.6));
    vec3 c = mix(vec3(.10, .24, .85), vec3(.50, .66, 1.), pow(mu, .7));                    // ผิวดาว: ขอบน้ำเงินเข้ม
    c *= mix(.82 + .28 * n + .22 * g, .62 + .72 * st, fl); c = c * c * vec3(.60, .61, .68);
    vec3 hot = mix(vec3(.16, .34, 1.), vec3(.70, .80, 1.), ss(.04, .22, k));               // แก๊ส: น้ำเงิน → ขาว → ทอง
    hot = mix(hot, vec3(1., .66, .30), ss(.22, .50, k)); hot = mix(hot, vec3(1., .86, .62), ss(.70, 1., k));
    float wisp = pow(max(st * 1.5 - .32, 0.), 2.) * (.35 + 2.4 * sf * sf);
    vec3 gas = hot * wisp * pow(mu, 1.3) * (.85 + .2 * k) * ss(1., .93, k);
    gl_FragColor = vec4(c * solid + gas * ss(0., .25, k) * (1. - solid * .6), solid) * fade;
    #include <colorspace_fragment>
  }`;
// จานหมุนตามเคปเลอร์: ในร้อนขาว นอกแดง; ฝั่งที่หมุนเข้าหาเราสว่างกว่า
const DISC_V = `varying vec2 q; void main(){ q = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const DISC_F = `uniform float t, fade; uniform vec3 cam; varying vec2 q;` + NOISE(4) + SS + `
  // ลายจานที่เวลา u: วงในหมุนเร็วกว่าวงนอก (เฉือน) → ใช้ได้แค่ช่วงสั้น ๆ
  float swirl(float r, float a, float u){
    float w = a * 2. + 5. * log(r) - u * .5 / pow(r + .12, 1.5), b = a - u * .35 / (r + .1);
    return fbm(vec3(cos(w) * 2.2, sin(w) * 2.2, r * 13.)) * fbm(vec3(cos(b) * 4., sin(b) * 4., r * 26.));
  }
  void main(){
    float r = length(q), a = atan(q.y, q.x); if (r < .1 || r > ${HOLE.disc}) discard;
    // สองลายเหลื่อมครึ่งรอบ สลับกันจางเข้าออก: หมุนได้ไม่รู้จบโดยลายไม่สะสมการเฉือน
    float p1 = fract(t / 12.), p2 = fract(t / 12. + .5), m = abs(2. * p1 - 1.);
    float ng = mix(swirl(r, a, (p1 - .5) * 12.), swirl(r, a + 1.7, (p2 - .5) * 12.), m);
    vec3 c = mix(vec3(.70, .85, 1.), vec3(1., .72, .38), ss(.12, .34, r)); c = mix(c, vec3(1., .26, .07), ss(.32, .75, r));
    float dop = 1. + .55 * dot(vec3(-sin(a), 0., -cos(a)), normalize(cam - vec3(${HOLE.x} + q.x, 0., -q.y)));
    gl_FragColor = vec4(c * ss(.1, .15, r) * ss(${HOLE.disc}, .5, r) * (.10 + 1.9 * ng) * dop * dop * (.17 / (r + .08)) * fade, 1.);
    #include <colorspace_fragment>
  }`;
const JET_V = `varying float y; varying vec3 vN, vV; void main(){ y = position.y; vec4 m = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vV = -m.xyz; gl_Position = projectionMatrix * m; }`;
const JET_F = `uniform float fade, dir; varying float y; varying vec3 vN, vV;
  void main(){ float k = clamp(dir * y / 1.9 + .5, 0., 1.), m = abs(dot(normalize(vN), normalize(vV)));
    gl_FragColor = vec4(vec3(.22, .42, 1.) * pow(1. - k, 1.6) * m * m * .55 * fade, 1.);
    #include <colorspace_fragment>
  }`;

// at = จุดหมาย (Vector3, จุดที่กล้องเล็ง), view = { dir, up } ท่ากล้องตอนไปถึง
export function createCygnus(at, view) {
  const K = CYGNUS, bin = [];
  const keep = (x) => (bin.push(x), x);
  const root = new THREE.Group();
  root.quaternion.copy(aim(K.look, view.dir, view.up));
  root.scale.setScalar(K.r);
  root.position.copy(at).sub(new THREE.Vector3(K.mid * K.r, 0, 0).applyQuaternion(root.quaternion));
  root.visible = false;
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(), back = root.quaternion.clone().invert();
  const hole = new THREE.Vector3(HOLE.x, 0, 0).applyMatrix4(root.matrixWorld); // ที่ของป้ายชื่อ

  const time = { value: 8 }, fade = { value: 0 }, cam = { value: new THREE.Vector3() };
  const add = (o, order) => { o.renderOrder = order; o.frustumCulled = false; root.add(o); return o; };

  // ผิวดาว + ธาร: รอบแรกเขียนแค่ความลึกของส่วนทึบ (บังจานข้างหลัง) รอบสองลงสี
  const line = streamLine(), sk = skinMesh(line);
  const sg = keep(new THREE.BufferGeometry());
  sg.setIndex(sk.idx);
  sg.setAttribute("position", new THREE.Float32BufferAttribute(sk.pos, 3));
  sg.setAttribute("aS", new THREE.Float32BufferAttribute(sk.s, 1));
  sg.setAttribute("aT", new THREE.Float32BufferAttribute(sk.t, 1));
  sg.setAttribute("aA", new THREE.Float32BufferAttribute(sk.a, 2));
  sg.computeVertexNormals();
  const uni = { t: time, fade };
  const hide = add(new THREE.Mesh(sg, keep(new THREE.ShaderMaterial({ uniforms: uni, vertexShader: SKIN_V, fragmentShader: HIDE_F, colorWrite: false }))), -1);
  add(new THREE.Mesh(sg, keep(new THREE.ShaderMaterial({
    uniforms: uni, vertexShader: SKIN_V, fragmentShader: STAR_F, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  }))), 7);

  const halo = keep(softDot(GLOW_STOPS)), dot = keep(softDot([[0, 1], [0.25, 0.6], [1, 0]]));
  const gm = keep(new THREE.SpriteMaterial({ map: halo, color: 0x5f8dff, ...ADD }));
  const glow = add(new THREE.Sprite(gm), 5);
  glow.position.x = STAR.x;
  glow.scale.setScalar(5.2);

  const disc = add(new THREE.Mesh(keep(new THREE.PlaneGeometry(1.7, 1.7)), keep(new THREE.ShaderMaterial({
    uniforms: { t: time, fade, cam }, vertexShader: DISC_V, fragmentShader: DISC_F, side: THREE.DoubleSide, ...ADD,
  }))), 5);
  disc.rotation.x = -Math.PI / 2;
  disc.position.x = HOLE.x;
  const ball = add(new THREE.Mesh(keep(new THREE.SphereGeometry(HOLE.r, 48, 32)), keep(new THREE.MeshBasicMaterial({ color: 0 }))), 0);
  ball.position.x = HOLE.x;
  const rm = keep(new THREE.MeshBasicMaterial({ color: 0x9a7a58, side: THREE.DoubleSide, ...ADD }));
  const ring = add(new THREE.Mesh(keep(new THREE.RingGeometry(HOLE.r * 1.02, HOLE.r * 1.17, 96)), rm), 6); // วงแสงรอบหลุมดำ หันหากล้องเสมอ
  ring.position.x = HOLE.x;
  for (const s of [1, -1]) {
    const j = add(new THREE.Mesh(keep(new THREE.CylinderGeometry(s > 0 ? 0.13 : 0.015, s > 0 ? 0.015 : 0.13, 1.9, 40, 1, true)),
      keep(new THREE.ShaderMaterial({ uniforms: { fade, dir: { value: s } }, vertexShader: JET_V, fragmentShader: JET_F, side: THREE.DoubleSide, ...ADD }))), 5);
    j.position.set(HOLE.x, s * 0.97, 0);
  }

  // ละอองรอบธาร: น้ำเงิน → ขาว → ทอง
  const M = sk.pos.length / 3 / line.length;
  const i0 = line.findIndex((_, i) => sk.t[i * M] > 0.03), span = line.length - 1 - i0;
  const rnd = rng("cygnus"), g3 = () => rnd() + rnd() + rnd() - 1.5;
  const q = Array.from({ length: N }, () => [rnd(), g3() * 1.5, g3() * 1.1, 0.06 + rnd() ** 3 * 0.4]);
  const pg = keep(new THREE.BufferGeometry());
  const pa = new THREE.BufferAttribute(new Float32Array(N * 3), 3), ca = new THREE.BufferAttribute(new Float32Array(N * 3), 3);
  pg.setAttribute("position", pa);
  pg.setAttribute("color", ca);
  const pm = keep(new THREE.PointsMaterial({ size: 0.036 * K.r, map: dot, vertexColors: true, ...ADD }));
  add(new THREE.Points(pg, pm), 8);
  const c1 = new THREE.Color(0x5f8dff), c2 = new THREE.Color(0xe6eeff), c3 = new THREE.Color(0xffa85c), c = new THREE.Color();
  let drawn = null;
  function flow() {
    if (drawn === time.value) return;
    drawn = time.value;
    q.forEach(([k, a, b, w], i) => {
      const u = (k + drawn * 0.045) % 1, f = i0 + u * span, m = Math.min(line.length - 2, Math.floor(f)), h = f - m;
      const A = line[m], Z = line[m + 1], dx = Z.x - A.x, dz = Z.z - A.z, l = Math.hypot(dx, dz) || 1, r = A.r + 0.02;
      pa.setXYZ(i, A.x + dx * h - (dz / l) * a * r, b * r * A.f, A.z + dz * h + (dx / l) * a * r);
      if (u < 0.3) c.copy(c1).lerp(c2, u / 0.3);
      else c.copy(c2).lerp(c3, Math.min(1, (u - 0.3) / 0.3));
      const o = w * Math.min(1, u * 9) * Math.min(1, (1 - u) * 6);
      ca.setXYZ(i, c.r * o, c.g * o, c.b * o);
    });
    pa.needsUpdate = ca.needsUpdate = true;
  }

  let px = 0;
  function update(camera, h) {
    px = screenPx(K.r * K.frame, camera.position.distanceTo(at), camera.fov, h);
    const f = fadeFor(px);
    root.visible = f > 0;
    if (!root.visible) return;
    fade.value = f;
    hide.visible = ball.visible = f > 0.9; // ยังจางอยู่ = ไม่บังดาวข้างหลัง
    gm.opacity = 0.5 * f;
    rm.opacity = pm.opacity = f;
    cam.value.copy(camera.position).applyMatrix4(inv);
    ring.quaternion.copy(back).multiply(camera.quaternion);
    flow();
  }
  return {
    root, hole, update, tick: (dt) => { if (root.visible) time.value += dt; },
    dispose: () => { for (const x of bin) x.dispose(); }, get px() { return px; },
  };
}
