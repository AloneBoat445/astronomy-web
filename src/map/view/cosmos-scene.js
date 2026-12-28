// ฉากเอกภพใกล้เรา: กาแล็กซีจริงจาก OpenNGC, กระจุก, กาแล็กซีเด่น (สามมิติ) และเส้นไหลของลาเนียเคีย
// ซูมใกล้ = ย่านกาแล็กซีใกล้เรา (100 ล้านปีแสง); ถอยออก = ลาเนียเคียทั้งหลังกับเพื่อนบ้าน
import * as THREE from "three";
import { COSMOS_OV, SG_AXES, createFlow, outerExtent, wideAt } from "../outer.js";
import { unpackGalaxies } from "../ngc.js";
import { BLUE, at3, createOuterBase, v3 } from "./outer-base.js";
import { createSpiral } from "./spiral-view.js";
import { createVoid, plume, tails } from "./cosmos-extra.js";

const LINES = 4200; // จุดปล่อยเส้นไหล (ใช้จริงราวครึ่งหนึ่ง)
const CHUNK = 260; // เส้นต่อหนึ่งก้อนวาด
const BUDGET_MS = 7; // เวลาคิดเส้นต่อเฟรม: ค่อย ๆ โผล่ ไม่ค้าง
const COL_IN = [0x7a3512, 0xe3a15c, 0xfff0d6], COL_OUT = [0x14264d, 0x3a5fa8, 0x9db8ff]; // ทอง = บ้านเรา, น้ำเงิน = เพื่อนบ้าน
const GAL_COL = [0xffc58f, 0xf2ead8, 0x9fc0ff]; // รี, กังหัน, กังหันหลวม

export function createCosmosScene(canvas, { dests, tier, onFail } = {}) {
  const c0 = at3(dests.find((d) => d.id === "laniakea").pos);
  const b = createOuterBase(canvas, "cosmos", { dests, ov: [COSMOS_OV, c0], bloom: [0.42, 0.5, 0.35], extent: outerExtent, sky: [2400, 6000], tier, onFail });
  const { scene, keep, glow } = b;
  const ZERO = new THREE.Vector3();

  // กาแล็กซีเด่น + แสงของกระจุก
  const clusters = [];
  for (const d of dests) {
    if (d.normal) {
      const s = createSpiral(b.at.get(d.id), d.r, v3(d.normal), d.look, { size: 1024 });
      Object.defineProperty(s, "id", { value: d.id });
      scene.add(s.root);
      b.spirals.push(s);
      // กาแล็กซีที่ชนกัน/อยู่เป็นกลุ่ม: เพื่อนวางในกรอบจานของตัวหลัก
      for (const [i, m] of (d.mates ?? []).entries()) {
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v3(d.normal).normalize());
        const o = createSpiral(b.at.get(d.id).clone().addScaledVector(new THREE.Vector3(m.x, m.y, m.z).applyQuaternion(q), d.r), d.r * m.r, new THREE.Vector3(Math.sin(m.tilt), Math.cos(m.tilt), 0).applyQuaternion(q), m.look, { size: 512 });
        Object.defineProperty(o, "id", { value: `${d.id}~${i}` });
        scene.add(o.root);
        b.spirals.push(o);
      }
      if (d.wind) scene.add(plume(b, d, d.wind, { len: 0.62, w0: 0.1, w1: 0.34, both: true, a: 0.16 }));
      if (d.jet) scene.add(plume(b, d, d.jet, { len: 0.5, w0: 0.006, w1: 0.03, a: 1 }));
      if (d.tails) scene.add(tails(b, d));
      glow(0xf2ead8, 1.6, b.at.get(d.id), 0.5).name = d.id;
    } else if (d.kind === "cluster") {
      const s = glow(d.home || d.id === "fornax-cluster" ? 0xffc98a : 0x9db8ff, 1, b.at.get(d.id), 0.35);
      clusters.push({ d, s, wide: d.id === "great-attractor" ? 110 : d.home ? 34 : 60 });
    }
  }
  const gap = createVoid(b, dests.find((d) => d.kind === "void"));
  const dots = scene.children.filter((o) => o.name);
  const me = glow(BLUE, 3, ZERO, 1);

  // กาแล็กซีจริง (โหลดทีหลัง): ขนาดตามความสว่างแท้ สีตามชนิด
  const gu = { map: { value: b.GLOW }, pr: { value: b.pr }, d0: { value: 60 }, k: { value: 1 }, dim: { value: 1 }, lim: { value: 105 } };
  let field = null;
  function setGalaxies(pack) {
    if (field) return;
    const list = unpackGalaxies(pack), n = list.length, P = new Float32Array(n * 3), C = new Float32Array(n * 3), S = new Float32Array(n);
    const col = GAL_COL.map((h) => new THREE.Color(h));
    list.forEach((g, i) => { at3(g).toArray(P, i * 3); col[g.type].toArray(C, i * 3); S[i] = 1.6 + g.lum ** 1.5 * 0.55; });
    const geo = keep(new THREE.BufferGeometry());
    geo.setAttribute("position", new THREE.BufferAttribute(P, 3));
    geo.setAttribute("c", new THREE.BufferAttribute(C, 3));
    geo.setAttribute("s", new THREE.BufferAttribute(S, 1));
    field = new THREE.Points(geo, keep(new THREE.ShaderMaterial({
      ...b.lit, uniforms: gu,
      vertexShader: `attribute vec3 c; attribute float s; varying vec3 v; varying float a; uniform float pr, d0, k, lim;
        void main(){ v = c; vec4 p = modelViewMatrix*vec4(position,1.); float q = clamp(pow(d0/max(.01,-p.z),.7),.35,3.5);
          a = clamp(q,.45,1.)*(1.-smoothstep(lim*.88,lim,length(position))); gl_PointSize = a > .003 ? s*k*q*pr*1.5 : 0.; gl_Position = projectionMatrix*p; }`,
      fragmentShader: `varying vec3 v; varying float a; uniform sampler2D map; uniform float dim;
        void main(){ if (a < .003) discard; gl_FragColor = vec4(v*texture2D(map,gl_PointCoord).a*a*dim,1.);
          #include <colorspace_fragment>
        }`,
    })));
    field.frustumCulled = false;
    scene.add(field);
  }

  // เส้นไหล: คิดทีละนิดต่อเฟรม แล้วต่อเป็นก้อน ๆ
  const sg = new THREE.Group();
  sg.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(...SG_AXES.map(v3)));
  scene.add(sg);
  const lu = { t: { value: 0 }, op: { value: 0 } };
  const lineMat = keep(new THREE.ShaderMaterial({
    ...b.lit, uniforms: lu,
    vertexShader: `attribute vec3 c; attribute float u, o; varying vec3 v; varying float w, h; void main(){ v = c; w = u; h = o; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float t, op; varying vec3 v; varying float w, h;
      void main(){ float k = pow(max(.5+.5*cos((w - t*.35)*2.1),0.), 10.); gl_FragColor = vec4(mix(v, vec3(.28,.48,.8), h*.7)*(.75+2.2*k)*op, 1.);
        #include <colorspace_fragment>
      }`,
  }));
  const cin = COL_IN.map((h) => new THREE.Color(h)), cout = COL_OUT.map((h) => new THREE.Color(h)), cc = new THREE.Color();
  let flow = null, left = LINES, buf = { P: [], C: [], U: [], O: [], n: 0 }, path = null;
  function flush() {
    if (!buf.P.length) return;
    const g = keep(new THREE.BufferGeometry());
    for (const [k, a, n] of [["position", buf.P, 3], ["c", buf.C, 3], ["u", buf.U, 1], ["o", buf.O, 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
    const l = new THREE.LineSegments(g, lineMat);
    l.frustumCulled = false;
    sg.add(l);
    buf = { P: [], C: [], U: [], O: [], n: 0 };
  }
  function put({ pts, home, off, first }) {
    const col = home ? cin : cout, end = home ? flow.GA : pts[pts.length - 1], n = pts.length - 1, far = (p) => Math.hypot(p.x - end.x, p.y - end.y, p.z - end.z);
    const step = first ? 1 : 2; // เก็บจุดเว้นจุด: มองจากไกลไม่ต่าง หน่วยความจำครึ่งเดียว
    for (let k = 0; k < n; k += step) {
      for (const j of [k, Math.min(n, k + step)]) {
        const e = j / n, p = pts[j];
        cc.copy(e < 0.7 ? col[0] : col[1]).lerp(e < 0.7 ? col[1] : col[2], e < 0.7 ? e / 0.7 : (e - 0.7) / 0.3);
        const a = (home ? 0.2 : 0.11) * Math.min(1, j / 8) * (first ? 3 : 1) * (0.12 + 0.88 * Math.min(1, far(p) / 120));
        buf.P.push(p.x, p.y, p.z); buf.C.push(cc.r * a, cc.g * a, cc.b * a); buf.U.push(j * 0.06 + off); buf.O.push(first ? 1 : 0);
      }
    }
    if (first) { // ทางของทางช้างเผือก: จุดฟ้าตลอดเส้น
      path = b.points(pts.flatMap((p) => [p.x, p.y, p.z]), pts.flatMap(() => [0.3, 0.6, 1]), 5, sg);
      path.material.opacity = 0;
    }
    if (++buf.n >= CHUNK) flush();
  }
  function grow() {
    if (!left) return;
    flow ??= createFlow(dests);
    const t0 = performance.now();
    while (left && performance.now() - t0 < BUDGET_MS) {
      const l = flow.next();
      left--;
      if (l) put(l);
    }
    if (!left) flush();
  }

  // ต่อเฟรม: ผสมสองมุมมองตามระยะซูม
  const mix = (a, z, t) => a + (z - a) * t;
  let wide = -1;
  function blend() {
    const d = b.api.camera.position.distanceTo(b.api.controls.target);
    wide = wideAt(Math.max(d, b.api.camera.position.length() * 0.6));
    gu.d0.value = mix(60, 420, wide); gu.k.value = mix(1, 0.55, wide); gu.dim.value = mix(1, 0.5, wide); gu.lim.value = Math.max(mix(105, 560, wide), b.api.controls.target.length() + 60); // ไปกระจุกไกล: เห็นกาแล็กซีรอบ ๆ ด้วย
    lu.op.value = wide;
    sg.visible = wide > 0.01;
    if (path) path.material.opacity = wide;
    for (const { d: q, s, wide: w } of clusters) { s.scale.setScalar(mix(q.r, w, wide)); s.material.opacity = mix(0.4, q.id === "great-attractor" ? 0.3 : 0.35, wide) * Math.min(1, b.api.camera.position.distanceTo(s.position) / (q.r * 0.8)) ** 2; } // กล้องอยู่ในกระจุก: แสงนวลไม่เต็มจอ
    me.scale.setScalar(mix(3, 26, wide));
    b.setRings(1 - wide);
    b.setBloom(mix(0.3, 0.42, wide));
    b.hide.clear();
    const close = b.spirals.some((s) => s.px > 60);
    if (close) b.setRings(0);
    for (const s of b.spirals) if (wide > 0.45) b.hide.add(s.id);
    if (wide > 0.25) b.hide.add("local-void");
    for (const { d: q } of clusters) if (wide < 0.25 && q.distanceLy > 1.05e8) b.hide.add(q.id); // กระจุกไกล: ป้ายโผล่เมื่อถอยออก
    for (const { d: q } of clusters) b.setMark(q.id, b.hide.has(q.id) && q.id !== b.sel ? 0 : 1); // ไม่มีป้าย = ไม่มีจุดให้สงสัย
    // จุดนวลของกาแล็กซีเด่นหายไปเมื่อเห็นตัวจริงแล้ว
    for (const o of dots) { const s = b.spirals.find((x) => x.id === o.name); o.material.opacity = 0.5 * (1 - wide) * (1 - Math.min(1, Math.max(0, (s.px - 2) / 10))); }
    gap.visible = b.sel === "local-void";
    me.material.opacity = close ? 0.3 : 1;
  }
  function render() {
    if (!b.on || !b.gl()) return;
    blend();
    grow();
    b.draw();
  }
  return Object.defineProperties({
    render, setGalaxies, spin(dt) { lu.t.value += dt; },
    get lines() { return LINES - left; }, get wide() { return wide; },
  }, Object.fromEntries(Object.entries(Object.getOwnPropertyDescriptors(b.api)).filter(([k]) => k !== "spin")));
}
