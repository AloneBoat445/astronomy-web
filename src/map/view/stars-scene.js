// ฉาก Three.js ของชั้น Nearby stars (หน่วย = ปีแสง): จุด/แสงเรืองของแต่ละระบบ + รายละเอียดระบบเมื่อเข้าใกล้
// รายละเอียดระบบสร้างเป็นหน่วย AU ในกลุ่มลูกที่ตำแหน่งดาว แล้วย่อด้วย 1/AU_PER_LY (ตัวเลขในจอใกล้ ๆ จึงไม่สั่น)
// ขนาด/สี/LOD ทั้งหมดมาจาก sysdraw.js / stars.js; ตำแหน่งแปลงด้วย toWorld ที่เดียว
import * as THREE from "three";
import { toWorld } from "../frame.js";
import { AU_PER_LY } from "../units.js";
import { planetAngle } from "../stars.js";
import { systemDraw, showDetail, glowSize, decorStars, frameAu } from "../sysdraw.js";
import { faceColors, glowTex } from "./mesh.js";
import { createRig } from "./rig.js";
import { ciColor, magSize, nearestPx } from "../catalog.js";

const K = 1 / AU_PER_LY; // AU → ly
const GOLD = 0xffc46b; // สีเดียวกับดวงอาทิตย์ในชั้นสุริยะ
const DECOR_N = 400;
const ORBIT_A = 0.32; // ความทึบเส้นวงโคจร
const COMP_A = 0.18; // เส้นวงดาวคู่ (ภาพประกอบ)
const CAT_R = 0.05; // รัศมีกรอบตอนถึงดาวแคตตาล็อก (ly)

const v3 = (p) => new THREE.Vector3(p.x, p.y, p.z);
// จุดบนระนาบวงโคจร (AU, ระนาบ ecliptic ของระบบ) → พิกัด Three
const ring = (a, t) => v3(toWorld({ x: a * Math.cos(t), y: a * Math.sin(t), z: 0 }));

export function createStarsScene(canvas, { date, systems }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 1.5));
  renderer.setClearColor(0x05060f, 1);

  const scene = new THREE.Scene();
  const rig = createRig(canvas, renderer, "stars"); // near/far จาก clipFor(dist, "stars")
  const { camera, controls, place, rest, pose, resize, setShift } = rig;
  scene.add(new THREE.AmbientLight(0x9aa0d0, 0.45));
  const light = new THREE.PointLight(0xfff2e0, 3.2, 0, 0); // ย้ายไปที่ระบบที่กำลังดูอยู่
  scene.add(light);

  const disposables = [];
  const keep = (...xs) => (disposables.push(...xs), xs[0]);
  const dotTex = keep(glowTex("rgba(255,255,255,1)", "rgba(255,255,255,0)"));
  const glowMap = keep(glowTex("rgba(255,255,255,0.9)", "rgba(255,255,255,0)"));

  // ดาวตกแต่ง (ไม่ใช่ข้อมูลจริง ไม่คลิกได้)
  {
    const pts = decorStars(DECOR_N, "decor");
    const pos = new Float32Array(pts.length * 3);
    const col = new Float32Array(pts.length * 3);
    const c = new THREE.Color();
    pts.forEach((p, i) => {
      const w = toWorld(p);
      pos.set([w.x, w.y, w.z], i * 3);
      c.setHex(p.color);
      col.set([c.r * p.b, c.g * p.b, c.b * p.b], i * 3);
    });
    const g = keep(new THREE.BufferGeometry());
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const m = keep(new THREE.PointsMaterial({ size: 1.8, sizeAttenuation: false, vertexColors: true, depthWrite: false }));
    const decor = new THREE.Points(g, m);
    decor.renderOrder = -1;
    scene.add(decor);
  }

  // แสงเรือง: attn ปิด = ขนาดคงที่บนจอ (scale = สัดส่วนมุมมอง, ต้องอยู่ในกลุ่มที่ไม่ย่อ)
  // attn เปิด = ขนาดจริงในระบบ (AU) วาดก่อน mesh ทึบ → ไม่ทับผิวดาวตอนดาวอยู่ข้างจอ
  const glow = (color, size, attn = false) => {
    const s = new THREE.Sprite(keep(new THREE.SpriteMaterial({
      map: glowMap, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: !attn, sizeAttenuation: attn,
    })));
    if (attn) s.renderOrder = -1;
    s.scale.setScalar(size);
    return s;
  };
  // จุดขนาดคงที่ (px) n จุด
  const dots = (n, px) => {
    const g = keep(new THREE.BufferGeometry());
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const m = keep(new THREE.PointsMaterial({ size: px, sizeAttenuation: false, vertexColors: true, map: dotTex, transparent: true, depthWrite: false }));
    return new THREE.Points(g, m);
  };
  const setDot = (pts, i, p, hex) => {
    pts.geometry.attributes.position.setXYZ(i, p.x, p.y, p.z);
    if (hex != null) {
      const c = new THREE.Color(hex);
      pts.geometry.attributes.color.setXYZ(i, c.r, c.g, c.b);
    }
  };

  // ระบบ: id → { s, obj, d, detail, star, comp, marks, planets: [{ p, d, mesh, line, i }] }
  const sys = new Map();
  // id ใด ๆ (ระบบ/ดาวเคราะห์) → { sys, planet? }
  const items = new Map();
  const ids = [];

  for (const s of systems) {
    const obj = new THREE.Group();
    obj.position.copy(v3(toWorld(s.pos)));
    scene.add(obj);
    const color = s.anchor ? GOLD : s.star.color;
    const g0 = glow(color, s.anchor ? 0.03 : glowSize(s.star.radiusSun));
    obj.add(g0);
    const dot = dots(1, s.anchor ? 6 : 7);
    setDot(dot, 0, { x: 0, y: 0, z: 0 }, color);
    obj.add(dot);
    const e = { s, obj, glow: g0, d: null, detail: null, near: null, on: false, planets: [] };
    sys.set(s.id, e);
    items.set(s.id, { sys: e });
    ids.push(s.id);
    if (s.anchor) continue; // ระบบสุริยะ: แค่จุดสีทอง (ทางกลับ)

    // รายละเอียดระบบ (AU) — ซ่อนเมื่ออยู่ไกล (LOD)
    const d = systemDraw(s);
    e.d = d;
    const detail = new THREE.Group();
    detail.scale.setScalar(K);
    detail.visible = false;
    // กลุ่มไม่ย่อ (หน่วย ly) สำหรับของขนาดคงที่บนจอที่แสดงพร้อมรายละเอียด
    const nearG = new THREE.Group();
    nearG.visible = false;
    obj.add(detail, nearG);
    e.detail = detail;
    e.near = nearG;

    const star = new THREE.Mesh(
      keep(faceColors(new THREE.IcosahedronGeometry(d.starR, 3), color, s.id)),
      keep(new THREE.MeshBasicMaterial({ vertexColors: true })),
    );
    star.userData.id = s.id;
    detail.add(star, glow(color, d.starR * 7, true));
    e.star = star;

    // จุดขนาดคงที่ของดาวเคราะห์ + ดาวคู่ (ให้เห็นแม้วงในอยู่ชิดดาวบนจอ)
    const nm = d.planets.length + (d.companion ? 1 : 0);
    const marks = nm ? dots(nm, 5) : null;
    if (marks) { marks.renderOrder = 2; detail.add(marks); } // วาดทับแสงเรืองของดาว
    e.marks = marks;

    if (d.companion) {
      const c = s.companion;
      const at = ring(d.companion.offsetAu, planetAngle({ name: c.name }, date)); // ตำแหน่งบนวงเป็นภาพประกอบ
      const cm = new THREE.Mesh(
        keep(faceColors(new THREE.IcosahedronGeometry(d.companion.r, 2), c.color, c.name)),
        keep(new THREE.MeshBasicMaterial({ vertexColors: true })),
      );
      cm.position.copy(at);
      cm.userData.id = s.id;
      const cg = glow(c.color, d.companion.r * 7, true);
      cg.position.copy(at);
      detail.add(cm, cg, orbitLine(d.companion.offsetAu, c.color, COMP_A, true));
      // แสงเรืองขนาดคงที่ของดาวคู่ (ดาวแคระขาวเล็กมาก ต้องเห็นได้)
      const cf = glow(c.color, glowSize(c.radiusSun, true));
      cf.position.copy(at).multiplyScalar(K);
      nearG.add(cf);
      e.comp = cm;
      setDot(marks, nm - 1, at, c.color);
    }

    d.planets.forEach((pd, i) => {
      const p = s.planets.find((q) => q.id === pd.id);
      const mesh = new THREE.Mesh(
        keep(faceColors(new THREE.IcosahedronGeometry(pd.r, 2), pd.color, pd.id, pd.bands)),
        keep(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1, metalness: 0 })),
      );
      mesh.userData.id = pd.id;
      const line = orbitLine(pd.drawAu, pd.color, ORBIT_A, pd.estimated);
      detail.add(mesh, line);
      setDot(marks, i, { x: 0, y: 0, z: 0 }, pd.color);
      const it = { p, d: pd, mesh, line, i };
      e.planets.push(it);
      items.set(pd.id, { sys: e, planet: it });
      ids.push(pd.id);
    });
  }

  // เส้นวงโคจรวงกลม 128 จุด (AU); dashed = วงสมมติ (ไม่รู้ระยะจริง)
  function orbitLine(a, color, opacity, dashed) {
    const pts = [];
    for (let k = 0; k < 128; k++) pts.push(ring(a, (k / 128) * Math.PI * 2));
    const g = keep(new THREE.BufferGeometry().setFromPoints(pts));
    const m = keep(dashed
      ? new THREE.LineDashedMaterial({ color, dashSize: a * 0.12, gapSize: a * 0.08, transparent: true, opacity })
      : new THREE.LineBasicMaterial({ color, transparent: true, opacity }));
    const line = new THREE.LineLoop(g, m);
    if (dashed) line.computeLineDistances();
    line.userData.base = opacity;
    return line;
  }

  // ---- ตำแหน่งดาวเคราะห์ตามวันที่ (มุมบนวงเป็นภาพประกอบ) ----
  function setDate(dt) {
    for (const e of sys.values()) {
      for (const it of e.planets) {
        const at = ring(it.d.drawAu, planetAngle(it.p, dt));
        it.mesh.position.copy(at);
        setDot(e.marks, it.i, at);
      }
      if (e.marks) {
        e.marks.geometry.attributes.position.needsUpdate = true;
        e.marks.geometry.computeBoundingSphere();
      }
    }
  }
  setDate(date);

  // ---- ดาวแคตตาล็อก HYG: THREE.Points ก้อนเดียว (ขนาดจากความสว่าง สีจาก B−V) ----
  const cat = new Map(); // id → { i, v }
  let catPts = null, catList = [];
  const hi = glow(0xffffff, 0.035); // วงเรืองของดาวแคตตาล็อกที่เลือก
  hi.visible = false;
  scene.add(hi);
  function setCatalog(dests) {
    if (catPts) return;
    catList = dests;
    const n = dests.length;
    const P = new Float32Array(n * 3), C = new Float32Array(n * 3), S = new Float32Array(n);
    const c = new THREE.Color();
    dests.forEach((d, i) => {
      const w = toWorld(d.cat.pos);
      P.set([w.x, w.y, w.z], i * 3);
      c.setHex(ciColor(d.cat.ci, d.cat.spect));
      C.set([c.r, c.g, c.b], i * 3);
      S[i] = magSize(d.cat.mag) * renderer.getPixelRatio();
      cat.set(d.id, { i, v: new THREE.Vector3(w.x, w.y, w.z) });
    });
    const g = keep(new THREE.BufferGeometry());
    g.setAttribute("position", new THREE.BufferAttribute(P, 3));
    g.setAttribute("color", new THREE.BufferAttribute(C, 3));
    g.setAttribute("size", new THREE.BufferAttribute(S, 1));
    const m = keep(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float size; attribute vec3 color; varying vec3 vC;
        void main() { vC = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = size; }`,
      fragmentShader: `varying vec3 vC;
        void main() { float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;
          float a = smoothstep(1.0, 0.0, r); gl_FragColor = vec4(vC * (0.35 + 0.65 * a), a);
          #include <colorspace_fragment>
        }`,
    }));
    catPts = new THREE.Points(g, m);
    catPts.renderOrder = 0;
    scene.add(catPts);
  }
  // ดาวแคตตาล็อกที่ใกล้จุดคลิกที่สุด (7 px: แตะที่ว่างในภาพรวมไม่ควรติดดาวมั่ว)
  function pickCat(x, y) {
    if (!catPts) return null;
    const pts = catList.map((d, i) => ({ i, ...rig.project(cat.get(d.id).v, 0) }));
    const i = nearestPx(pts, x, y, 7);
    return i >= 0 ? catList[i].id : null;
  }

  // ระบบนี้แสดงรายละเอียดอยู่ไหม (ตามระยะกล้องตอนนี้)
  const near = (e) => !!e.d && showDetail(camera.position.distanceTo(e.obj.position), e.d.extent);

  // ตำแหน่งในชั้น (ly, พิกัด Three) — ดาวเคราะห์ = ดาวแม่ + ตำแหน่งในระบบ × 1/AU_PER_LY
  function posV(id) {
    if (cat.has(id)) return cat.get(id).v.clone();
    const it = items.get(id);
    if (!it) return new THREE.Vector3();
    const p = it.sys.obj.position.clone();
    if (it.planet) p.addScaledVector(it.planet.mesh.position, K);
    return p;
  }
  const pos = (id) => {
    const p = posV(id);
    return { x: p.x, y: p.y, z: p.z };
  };

  const follow = (id, dt) => rig.track(posV(id), dt);

  // ฉายลงจอ; ดาวเคราะห์ของระบบที่ซ่อนรายละเอียด = ไม่อยู่บนจอ (ไม่มีป้าย/คลิกไม่ได้)
  const OFF = { x: 0, y: 0, r: 0, front: false };
  function project(id) {
    if (cat.has(id)) return rig.project(cat.get(id).v, 0);
    const it = items.get(id);
    if (!it) return OFF;
    const e = it.sys;
    const shown = near(e);
    if (it.planet) return shown ? rig.project(posV(id), it.planet.d.r * K) : OFF;
    return rig.project(e.obj.position, shown ? e.d.starR * K : 0);
  }

  // คลิก: raycast เฉพาะ mesh ที่แสดงอยู่ แล้วค่อยใช้จุดใกล้สุดบนจอ (14 px)
  function pick(x, y, far) {
    const meshes = [];
    for (const e of sys.values()) {
      if (!near(e)) continue;
      meshes.push(e.star, ...e.planets.map((it) => it.mesh));
      if (e.comp) meshes.push(e.comp);
    }
    return rig.pick(x, y, meshes, ids, project, undefined, far) ?? pickCat(x, y); // ดาวรวมมาก่อน แล้วค่อยแคตตาล็อก
  }

  // เน้นวงโคจรของดาวเคราะห์ที่เลือก
  function setSelected(id) {
    const c = cat.get(id);
    hi.visible = !!c;
    if (c) {
      hi.position.copy(c.v);
      hi.material.color.setHex(ciColor(catList[c.i].cat.ci, catList[c.i].cat.spect));
    }
    for (const e of sys.values()) {
      for (const it of e.planets) {
        const b = it.line.userData.base;
        it.line.material.opacity = it.d.id === id ? Math.min(1, b * 2.4) : b;
      }
    }
  }

  // หมุนรอบตัวเองช้า ๆ (แอปไม่เรียกเมื่อลดการเคลื่อนไหว)
  function spin(dt) {
    for (const e of sys.values()) {
      if (!e.detail?.visible) continue;
      e.star.rotation.y += dt * 0.05;
      for (const it of e.planets) it.mesh.rotation.y += dt * 0.25;
    }
  }

  // LOD + ย้ายแสงไปที่ระบบใกล้กล้องที่สุดที่แสดงอยู่ แล้ววาด
  let shown = true;
  function render() {
    if (!shown) return;
    let best = null, bd = Infinity;
    for (const e of sys.values()) {
      if (!e.detail) continue;
      const dist = camera.position.distanceTo(e.obj.position);
      const on = showDetail(dist, e.d.extent);
      if (on !== e.on) {
        e.on = on;
        e.detail.visible = e.near.visible = on;
        e.glow.scale.setScalar(glowSize(e.s.star.radiusSun, on));
      }
      if (on && dist < bd) { bd = dist; best = e; }
    }
    if (best) light.position.copy(best.obj.position);
    light.visible = !!best;
    renderer.render(scene, camera);
  }

  // ครอสเฟด: ฉากนี้ใช้ canvas ของตัวเอง → ซ้อน canvas แล้วปรับความทึบ
  function setVisible(v) {
    shown = !!v;
    canvas.style.visibility = shown ? "" : "hidden";
  }
  const setOpacity = (a) => { canvas.style.opacity = String(Math.min(1, Math.max(0, a))); };

  // รัศมี (ly) ที่ควรเห็นในกรอบเมื่อไปถึง id: ระบบทั้งระบบ / ดาวเคราะห์ + ดาวแม่
  function extent(id) {
    if (cat.has(id)) return CAT_R;
    const it = items.get(id);
    if (!it) return 0;
    const s = it.sys.s;
    return (s.anchor ? systemDraw(s).extent : frameAu(s, id)) * K;
  }

  function dispose() {
    controls.dispose();
    for (const x of disposables) x.dispose?.();
    renderer.dispose();
    if (!renderer.getContext().isContextLost()) renderer.forceContextLoss(); // คืนบริบท WebGL ทันที (มีสองฉาก)
  }

  return {
    camera, controls, renderer, ids,
    get fov() { return camera.fov; },
    setDate, setScale() {}, pos, place, rest, follow, pose, resize, setShift, setUp: rig.setUp, project, pick, setSelected, spin, render, dispose,
    setVisible, setOpacity, extent, setCatalog, hasCat: (id) => cat.has(id),
    get size() { return { w: rig.w, h: rig.h }; },
  };
}
