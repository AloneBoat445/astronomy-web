// ดาวสุดขั้วและดาวเคราะห์ไกลในชั้น Milky Way: พัลซาร์ แมกนีทาร์ หลุมดำเงียบ ดาวยักษ์แดง ดาวคู่เปลือกฝุ่น ระบบดาวเคราะห์
// ทุกแบบอยู่ในพิกัดรัศมี 1 (root ย่อ/หมุน) — วาดใหญ่เกินจริง (หมายเหตุบนการ์ด)
import * as THREE from "three";
import { ODDS } from "../models.js";
import { fadeFor, screenPx } from "../nebula.js";
import { rng } from "../rng.js";
import { starColor } from "../stars.js";
import { GLOW_STOPS, NOISE, aim, softDot } from "./nebula-view.js";
import { gasMat, lit, rockMat, starMat } from "./rock-mat.js";

const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
const RAD = Math.PI / 180;
const V = `varying float y; varying vec3 vP, vN, vV; void main(){ y = uv.y; vP = position; vec4 m = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vV = -m.xyz; gl_Position = projectionMatrix * m; }`;
// ลำคลื่นวิทยุ: กรวยแสงจางตามความยาว ขอบนุ่ม
const BEAM = `uniform vec3 col; uniform float fade; varying float y; varying vec3 vP, vN, vV;
  void main(){ float m = abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(col * pow(1.-y, 1.7) * m * m * 1.1 * fade, 1.);
    #include <colorspace_fragment>
  }`;
// เปลือกฝุ่นบาง: สว่างที่ขอบ เห็นแค่บางทิศ (WR 140)
const SHELL = `uniform vec3 col; uniform float fade, k, seed;` + NOISE(4) + ` varying float y; varying vec3 vP, vN, vV;
  void main(){ vec3 p = normalize(vP); float mu = abs(dot(normalize(vN), normalize(vV))), rim = pow(1.-mu, 3.);
    float n = fbm(p*3.+seed), face = clamp((dot(p, normalize(vec3(.75,.25,.55)))+.25+(n-.47)*1.1)*1.6, 0., 1.);
    gl_FragColor = vec4(col * (rim*.55+.012) * face * (.4+n) * k * fade, 1.);
    #include <colorspace_fragment>
  }`;

export function createOdd(id, at, view) {
  let mark = at, markR = 0; // ที่ของป้ายชื่อ (ดาวเคราะห์เด่น = ตัวดาวเคราะห์)
  const K = ODDS[id], bin = [], ticks = [], fades = [], time = { value: 3 }, fade = { value: 0 };
  const keep = (x) => (bin.push(x), x);
  const root = new THREE.Group();
  root.position.copy(at);
  root.scale.setScalar(K.r);
  root.quaternion.copy(aim([0.25, K.kind === "bh" || K.kind === "system" || K.kind === "shells" ? 0.75 : 0.32, 2.4], view.dir, view.up));
  root.visible = false;
  const halo = keep(softDot(GLOW_STOPS)), corona = keep(softDot([[0, 1], [0.14, 0.75], [0.2, 0.34], [0.34, 0.12], [0.6, 0.03], [1, 0]]));
  const puff = keep(softDot([[0, 0.8], [0.45, 0.32], [1, 0]]));
  const add = (o, to = root, order = 5) => { o.renderOrder = order; o.frustumCulled = false; to.add(o); return o; };
  const mesh = (geo, mat) => new THREE.Mesh(keep(geo), keep(mat));
  const glow = (hex, size, to, a = 1, map = corona) => {
    const m = keep(new THREE.SpriteMaterial({ map, color: hex, ...ADD })), s = add(new THREE.Sprite(m), to, 4);
    s.scale.setScalar(size);
    fades.push((f) => { m.opacity = a * f; });
    return s;
  };
  const line = (pts, hex, a, to = root, loop = false) => {
    const m = keep(new THREE.LineBasicMaterial({ color: hex, ...ADD })), g = keep(new THREE.BufferGeometry().setFromPoints(pts));
    fades.push((f) => { m.opacity = a * f; });
    return add(loop ? new THREE.LineLoop(g, m) : new THREE.Line(g, m), to, 4);
  };
  const circle = (r) => Array.from({ length: 160 }, (_, i) => new THREE.Vector3(r * Math.cos(i * Math.PI / 80), 0, r * Math.sin(i * Math.PI / 80)));
  const star = (tempK, s, to = root, o = {}) => {
    const hex = starColor(tempK), g = new THREE.Group();
    add(mesh(new THREE.SphereGeometry(s, 64, 40), starMat(hex, time, { spots: tempK > 7000 ? 0 : 1, grain: o.grain ?? 12, gain: s > 0.25 ? 0.6 : 0.72 })), g, 1);
    glow(hex, s * (o.halo ?? 8), g, s > 0.25 ? 0.35 : 0.5);
    to.add(g);
    return g;
  };
  // ผิวดาวเคราะห์: gas/rock ตามข้อมูล; sun = Vector3 ตำแหน่งดาวแม่ในพิกัดโลก
  const world = (p) => p.clone().multiplyScalar(K.r).applyQuaternion(root.quaternion).add(at);
  const planet = (p, name, sun, seg = 64) => add(lit(mesh(new THREE.SphereGeometry(p.s, seg, Math.round(seg * 0.65)), p.gas ? gasMat(name, ...p.gas, time) : rockMat(name, p.rock ?? [0xa9a39a, 0x66615a, 0.8, 5])), sun), root, 1);
  const orbiters = (ps, w0) => ps.forEach((p, i) => {
    const m = planet(p, `${id}-${i}`, at, 40);
    line(circle(p.a), p.me ? 0x9fb6e0 : 0x6f7fa0, p.me ? 0.6 : 0.3, root, true);
    const move = () => { const a = p.p * RAD - time.value * p.w * w0; m.position.set(p.a * Math.cos(a), 0, p.a * Math.sin(a)); };
    move();
    ticks.push(move);
  });

  const make = {
    // ดาวนิวตรอน: ลูกเล็กร้อนจัด + เส้นสนามแม่เหล็กไดโพล + ลำคลื่นสองข้าง หมุนรอบแกนที่ไม่ตรงกับแกนแม่เหล็ก
    pulsar(wild = false) {
      const S = (K.size ?? 1) * 0.085, g = new THREE.Group(), mag = new THREE.Group();
      g.rotation.z = 0.22;
      mag.rotation.z = K.tilt * RAD;
      g.add(mag);
      root.add(g);
      add(mesh(new THREE.SphereGeometry(S, 64, 40), starMat(K.col, time, { spots: 0, grain: wild ? 5 : 16 })), mag, 1);
      glow(K.col, S * 9, root, wild ? 1 : 0.8);
      const shells = wild ? [2.2, 3.4, 5, 7.2, 9.6] : [2.4, 4, 6.4, 9.6], nPhi = wild ? 16 : 12;
      shells.forEach((L, j) => {
        for (let i = 0; i < nPhi; i++) {
          const pts = [], t0 = Math.asin(Math.sqrt(1 / L));
          for (let q = 0; q <= 60; q++) {
            const th = t0 + (Math.PI - 2 * t0) * (q / 60), r = S * L * Math.sin(th) ** 2;
            const ph = (i / nPhi) * 2 * Math.PI + j * 0.26 + (wild ? 0.9 * Math.cos(th) : 0); // แมกนีทาร์: สนามบิด
            pts.push(new THREE.Vector3(r * Math.sin(th) * Math.cos(ph), r * Math.cos(th), r * Math.sin(th) * Math.sin(ph)));
          }
          line(pts, K.col, (wild ? 0.42 : 0.24) * (1 - j * 0.15), mag);
        }
      });
      if (!wild) for (const s of [1, -1]) {
        const geo = new THREE.CylinderGeometry(0.13, S * 0.25, 0.95, 40, 1, true).translate(0, 0.475 + S * 0.8, 0);
        const b = add(mesh(geo, new THREE.ShaderMaterial({ uniforms: { col: { value: new THREE.Color(K.col) }, fade }, vertexShader: V, fragmentShader: BEAM, side: THREE.DoubleSide, ...ADD })), mag, 5);
        if (s < 0) b.rotation.x = Math.PI;
      }
      else { // เปลวพลังงานวาบเป็นจังหวะ
        const f = glow(0xffffff, S * 16, root, 0);
        ticks.push(() => { const c = time.value % 5; f.material.opacity = fade.value * 0.75 * Math.exp(-c * 2.4); });
      }
      ticks.push(() => { g.rotation.y = 0; mag.rotation.set(0, 0, 0); mag.rotateY(time.value * K.spin); mag.rotateZ(K.tilt * RAD); });
      if (K.planets) orbiters(K.planets, 1);
      if (K.mate) { const m = star(9000, K.mate.s, root, { halo: 9 }); line(circle(K.mate.a), 0x6f7fa0, 0.3, root, true); ticks.push(() => m.position.set(K.mate.a * Math.cos(time.value * 0.25 + 2.6), 0, K.mate.a * Math.sin(time.value * 0.25 + 2.6))); }
    },
    magnetar() { make.pulsar(true); },
    // หลุมดำเงียบ: ลูกมืด + วงแสงบาง หันหากล้อง, ดาวคู่โคจรรอบ
    bh() {
      const back = root.quaternion.clone().invert();
      add(mesh(new THREE.SphereGeometry(K.hole, 48, 32), new THREE.MeshBasicMaterial({ color: 0 })), root, 0);
      const g = add(new THREE.Group(), root);
      for (const [a, b, o] of [[1.0, 1.05, 0.85], [1.05, 1.32, 0.16], [1.32, 1.9, 0.045]]) {
        const m = keep(new THREE.MeshBasicMaterial({ color: 0xffd9b0, side: THREE.DoubleSide, ...ADD }));
        fades.push((f) => { m.opacity = o * f; });
        add(new THREE.Mesh(keep(new THREE.RingGeometry(K.hole * a, K.hole * b, 96)), m), g, 6);
      }
      const s = star(K.star.tempK, K.star.s);
      line(circle(K.star.a), 0x8fa4c8, 0.45, root, true);
      ticks.push((cam) => { const a = 0.5 - time.value * 0.12; s.position.set(K.star.a * Math.cos(a), 0, K.star.a * Math.sin(a)); if (cam) g.quaternion.copy(back).multiply(cam.quaternion); });
    },
    // ดาวยักษ์แดง: ผิวเดือดเป็นก้อนใหญ่ + ก้อนฝุ่นที่พ่นออก
    hyper() {
      add(mesh(new THREE.SphereGeometry(0.42, 96, 64), starMat(0xff7a42, time, { spots: 1, grain: 3.2, gain: 0.8 })), root, 1);
      glow(0xff6a30, 2.4, root, 0.3);
      const rnd = rng(id), n = 900, P = new Float32Array(n * 3), C = new Float32Array(n * 3), c = new THREE.Color(), dirs = Array.from({ length: 7 }, () => new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize());
      for (let i = 0; i < n; i++) {
        const v = new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(0.85).add(dirs[i % 7]).normalize().multiplyScalar(0.46 + rnd() ** 1.6 * 0.62);
        v.toArray(P, i * 3);
        c.setHex(rnd() < 0.5 ? 0x8a4a28 : 0x5c3a34).multiplyScalar(0.25 + rnd() * 0.5).toArray(C, i * 3);
      }
      const g = keep(new THREE.BufferGeometry()); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("color", new THREE.BufferAttribute(C, 3));
      const m = keep(new THREE.PointsMaterial({ size: 0.3 * K.r, map: puff, vertexColors: true, ...ADD }));
      fades.push((f) => { m.opacity = 0.16 * f; });
      add(new THREE.Points(g, m), root, 3);
    },
    // WR 140: ดาวหนักสองดวง + เปลือกฝุ่นซ้อนกันทุกแปดปี
    shells() {
      const a = star(26000, 0.034, root, { halo: 10 }), b = star(38000, 0.022, root, { halo: 9 });
      ticks.push(() => { const t = time.value * 0.5; a.position.set(0.045 * Math.cos(t), 0, 0.045 * Math.sin(t)); b.position.set(-0.05 * Math.cos(t), 0, -0.05 * Math.sin(t)); });
      const col = new THREE.Color(0xe8793c), geo = keep(new THREE.SphereGeometry(1, 72, 48)), us = [];
      for (let i = 0; i < K.n; i++) {
        const u = { col: { value: col }, fade, k: { value: 1 }, seed: { value: 3 } };
        const s = add(new THREE.Mesh(geo, keep(new THREE.ShaderMaterial({ uniforms: u, vertexShader: V, fragmentShader: SHELL, side: THREE.DoubleSide, ...ADD }))), root, 3);
        us.push([s, u]);
      }
      ticks.push(() => us.forEach(([s, u], i) => { const k = (i + (time.value * 0.05) % 1) / K.n; s.scale.setScalar(0.06 + 0.94 * k); u.k.value = Math.min(1, k * 12) * (1 - k) ** 1.1 * 1.3; }));
    },
    // ทั้งระบบ: ดาวกลาง + ดาวเคราะห์เคลื่อนบนวง
    system() { star(K.star.tempK, K.star.s); orbiters(K.planets, 1); },
    // ดาวเคราะห์เด่นหน้า ดาวแม่อยู่ข้างหลัง
    planet() {
      const sp = new THREE.Vector3(0.62, 0.12, 0.3), sun = world(sp), me = { ...K.me };
      if (!K.stream && !K.tail) sp.set(0.92, 0.3, 0.55);
      sun.copy(world(sp));
      const s = star(K.star.tempK, K.star.s);
      s.position.copy(sp);
      if (K.star2) {
        const b = star(K.star2.tempK, K.star2.s, root, { halo: 9 });
        ticks.push(() => { const t = time.value * 0.3; b.position.set(sp.x + K.star2.a * Math.cos(t), sp.y + 0.1 * Math.sin(t), sp.z + K.star2.a * Math.sin(t)); });
      }
      const pos = new THREE.Vector3(K.stream || K.tail ? -0.42 : -0.24, 0, 0.1), b = planet(me, id, sun, 96);
      b.position.copy(pos);
      mark = world(pos);
      markR = me.s * K.r;
      const to = sp.clone().sub(pos);
      if (me.egg) { b.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), to.clone().normalize()); b.scale.set(me.egg, 0.92, 0.92); }
      else ticks.push(() => { b.rotation.y = time.value * 0.06; });
      const hex = K.tail ?? K.stream;
      if (!hex) return;
      // แก๊สที่หลุดออก: หางหลังดาวเคราะห์ (tail) หรือธารไหลเข้าหาดาวแม่ (stream)
      const rnd = rng(id), n = 700, q = Array.from({ length: n }, () => [rnd(), rnd() + rnd() - 1, rnd() + rnd() - 1, 0.3 + rnd() * 0.7]);
      const g = keep(new THREE.BufferGeometry()), pa = new THREE.BufferAttribute(new Float32Array(n * 3), 3), ca = new THREE.BufferAttribute(new Float32Array(n * 3), 3), c = new THREE.Color(hex);
      g.setAttribute("position", pa); g.setAttribute("color", ca);
      const m = keep(new THREE.PointsMaterial({ size: (K.tail ? 0.2 : 0.09) * K.r, map: puff, vertexColors: true, ...ADD }));
      fades.push((f) => { m.opacity = (K.tail ? 0.07 : 0.3) * f; });
      add(new THREE.Points(g, m), root, 3);
      const d = to.clone().normalize(), side = new THREE.Vector3(0, 0, 1).cross(d).normalize(), up = d.clone().cross(side), v = new THREE.Vector3();
      ticks.push(() => {
        q.forEach(([k0, a, e, w], i) => {
          const k = (k0 + time.value * 0.05) % 1, L = K.stream ? to.length() - K.star.s * 0.95 : 0.75;
          const wid = K.stream ? 0.05 + 0.03 * k : me.s * (0.75 + 0.9 * k);
          v.copy(pos).addScaledVector(d, K.stream ? me.s + (L - me.s) * k : -(me.s * 0.2 + L * k)).addScaledVector(side, a * wid + (K.stream ? -0.16 * Math.sin(k * Math.PI) : -0.18 * k * k)).addScaledVector(up, e * wid);
          pa.setXYZ(i, v.x, v.y, v.z);
          const o = w * Math.min(1, k * 8) * (1 - k) ** (K.stream ? 0.3 : 1.2);
          ca.setXYZ(i, c.r * o, c.g * o, c.b * o);
        });
        pa.needsUpdate = ca.needsUpdate = true;
      });
    },
  };
  make[K.kind]();
  root.updateMatrixWorld(true);

  let px = 0;
  function update(camera, h) {
    px = screenPx(K.r, camera.position.distanceTo(at), camera.fov, h);
    fade.value = fadeFor(px);
    root.visible = fade.value > 0;
    if (!root.visible) return;
    for (const f of fades) f(fade.value);
    for (const t of ticks) t(camera);
  }
  return { root, update, tick: (dt) => { if (root.visible) time.value += dt; }, dispose() { for (const x of bin) x.dispose(); }, get px() { return px; }, get mark() { return mark; }, get markR() { return markR; } };
}
