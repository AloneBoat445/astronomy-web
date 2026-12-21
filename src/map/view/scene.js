// ฉาก Three.js ของชั้นระบบสุริยะ: กล้อง แสง ดาวแบบ low-poly วงโคจร เส้นทางวัตถุระหว่างดาว การคลิกเลือก
// ตำแหน่งทั้งหมดมาจากโมดูลคณิต (bodies / hyperbolic) แล้วแปลงด้วย toWorld ที่เดียว
import * as THREE from "three";
import { PLANETS } from "../data/planets.js";
import { VISITORS } from "../data/visitors.js";
import { SMALL } from "../data/smallbodies.js";
import { MOONS } from "../data/moons.js";
import { DESTINATIONS } from "../search.js";
import { visitorPath } from "../hyperbolic.js";
import { bodyPos, drawRadius, moonOffset, moonDrawDist, orbitPoints, satDrawDist, satOffset } from "../bodies.js";
import { smallOrbit } from "../kepler.js";
import { toWorld } from "../frame.js";
import { surfaceColor, cloudAlpha, ringColor, RING, CLOUD } from "../surface.js";
import { rng } from "../rng.js";
import { faceColors, glowTex } from "./mesh.js";
import { lodPlan } from "../lod.js";
import { createRig } from "./rig.js";

const SMALL_OP = 0.12; // วงโคจรวัตถุเล็กจางกว่าดาวเคราะห์ (ไม่ตัดภาพรวม) — เลือกแล้วเข้มขึ้น
const SMALL_KINDS = new Set(["dwarf", "asteroid", "comet"]);
const YEAR = 365.25 * 864e5;
const SUN_GOLD = 0xffc46b;
const PATH_BLUE = 0x38bdf8;

// จุดกลางหน้า (พิกัด mesh: Y = เหนือ) → เวกเตอร์หนึ่งหน่วยแบบ z = เหนือ (กลับด้านของ toWorld)
function faceDirs(geo) {
  const pos = geo.attributes.position;
  const out = [];
  for (let i = 0; i < pos.count; i += 3) {
    const x = pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2);
    const y = pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2);
    const z = pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2);
    const l = Math.hypot(x, y, z) || 1;
    out.push({ x: x / l, y: -z / l, z: y / l });
  }
  return out;
}

// ระบายสีต่อหน้าตามพื้นผิวของดาว (surface.js)
function paint(geo, id) {
  const c = new THREE.Color();
  const dirs = faceDirs(geo);
  const arr = new Float32Array(dirs.length * 9);
  dirs.forEach((p, f) => {
    c.setHex(surfaceColor(id, p));
    for (let k = 0; k < 3; k++) arr.set([c.r, c.g, c.b], f * 9 + k * 3);
  });
  geo.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  return geo;
}

// ระบายสีวงแหวนต่อหน้าตามระยะจากศูนย์กลาง (หน่วยรัศมีดาว R)
function paintRing(geo, R) {
  const pos = geo.attributes.position;
  const c = new THREE.Color();
  const arr = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i += 3) {
    const x = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
    const y = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3;
    c.setHex(ringColor(Math.hypot(x, y) / R, i / 3));
    for (let k = 0; k < 3; k++) arr.set([c.r, c.g, c.b], (i + k) * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  return geo;
}

const v3 = (p) => new THREE.Vector3(p.x, p.y, p.z);

export function createScene(canvas, { date }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 1.5));
  renderer.setClearColor(0x05060f, 1);

  const scene = new THREE.Scene();
  // กล้อง + การควบคุม (ระยะตัดภาพตาม clipFor ของชั้น solar) — ดาวพื้นหลังตามกล้อง
  const rig = createRig(canvas, renderer, "solar", () => stars.position.copy(camera.position));
  const { camera, controls, place, rest, pose, resize, setShift } = rig;
  let S = 0; // สเกล 0 = พอดีตา, 1 = จริง
  scene.add(new THREE.AmbientLight(0x9aa0d0, 0.45));
  scene.add(new THREE.PointLight(0xfff2e0, 3.2, 0, 0)); // แสงจากดวงอาทิตย์ ไม่จางตามระยะ

  const disposables = [];
  const keep = (...xs) => (disposables.push(...xs), xs[0]);

  // ดาวพื้นหลัง (ตกแต่ง)
  let stars;
  {
    const rand = rng("stars");
    const n = 1600;
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const u = rand() * 2 - 1, a = rand() * Math.PI * 2, r = 400; // ติดกล้อง (ในระยะ far เสมอ)
      const q = Math.sqrt(1 - u * u);
      pos.set([r * q * Math.cos(a), r * u, r * q * Math.sin(a)], i * 3);
      const b = 0.35 + rand() * 0.5;
      col.set([b * 0.9, b * 0.92, b], i * 3);
    }
    const g = keep(new THREE.BufferGeometry());
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const m = keep(new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, depthWrite: false }));
    stars = new THREE.Points(g, m);
    stars.renderOrder = -1;
    scene.add(stars);
  }

  // วัตถุทั้งหมด: id → { obj, r, kind, mesh }
  const bodies = new Map();
  const meshes = [];
  let clouds = null; // เปลือกเมฆโลก { geo, dirs }
  const dotTex = keep(glowTex("rgba(255,255,255,1)", "rgba(255,255,255,0)"));

  for (const d of DESTINATIONS) {
    const r = drawRadius(d);
    const obj = new THREE.Group();
    const g = new THREE.Group(); // ส่วนที่ย่อ/ขยายตามสเกล
    obj.add(g);
    let mesh;
    if (d.kind === "star") {
      const geo = keep(paint(new THREE.IcosahedronGeometry(r, 2), d.id));
      // ดวงอาทิตย์สว่างในตัว (ไม่ต้องรับแสง)
      mesh = new THREE.Mesh(geo, keep(new THREE.MeshBasicMaterial({ vertexColors: true })));
      const glow = new THREE.Sprite(
        keep(new THREE.SpriteMaterial({
          map: keep(glowTex("rgba(255,200,120,0.9)", "rgba(255,150,60,0)")),
          blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
        })),
      );
      glow.scale.setScalar(r * 7);
      // แสงขนาดคงที่บนจอ ให้เห็นดวงอาทิตย์จากไกล ๆ
      const far = new THREE.Sprite(glow.material.clone());
      keep(far.material);
      far.material.sizeAttenuation = false;
      far.material.opacity = 0.7;
      far.scale.setScalar(0.07);
      g.add(glow);
      obj.add(far);
    } else if (d.kind === "visitor") {
      const geo = keep(faceColors(new THREE.IcosahedronGeometry(r, 0), 0xb9c4d8, d.id));
      mesh = new THREE.Mesh(geo, keep(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 })));
      g.scale.set(1.6, 0.6, 0.6); // ทรงยาว (ภาพประกอบ)
    } else if (d.kind === "comet") {
      // หัวดาวหาง: จุดเล็กสว่าง + แสงฟุ้ง (หางสร้างด้านล่าง)
      const geo = keep(new THREE.IcosahedronGeometry(r * 0.5, 1)); // หัวเล็กกว่าแสงฟุ้ง
      mesh = new THREE.Mesh(geo, keep(new THREE.MeshBasicMaterial({ color: 0xeaf6ff })));
      const glow = new THREE.Sprite(
        keep(new THREE.SpriteMaterial({
          map: keep(glowTex("rgba(210,235,255,0.95)", "rgba(150,200,255,0)")),
          blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
        })),
      );
      glow.scale.setScalar(r * 3.2);
      g.add(glow);
    } else {
      // low-poly 3 ระดับ: ใกล้กล้องละเอียด ไกลหยาบ (lod.js) ใช้วัสดุร่วมกัน
      const mat = keep(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1, metalness: 0 }));
      mesh = new THREE.LOD();
      for (const { detail, dist } of lodPlan(d.id, r)) {
        const lvl = new THREE.Mesh(keep(paint(new THREE.IcosahedronGeometry(r, detail), d.id)), mat);
        lvl.userData.id = d.id;
        mesh.addLevel(lvl, dist);
      }
      if (d.id === "earth") {
        // เปลือกเมฆโปร่งแสง (ลูกของโลก → หมุน/ย่อขยายตาม) อัปเดตแค่ค่า alpha
        const cg = keep(new THREE.IcosahedronGeometry(r * 1.02, 10)); // เมฆละเอียดใกล้เคียงพื้นผิว
        const dirs = faceDirs(cg);
        const ct = new THREE.Color(CLOUD.tint);
        const ca = new Float32Array(dirs.length * 12);
        for (let i = 0; i < ca.length; i += 4) ca.set([ct.r, ct.g, ct.b, 1], i);
        cg.setAttribute("color", new THREE.BufferAttribute(ca, 4));
        clouds = { geo: cg, dirs, t: 0, wait: 0 };
        setClouds(0);
        mesh.add(new THREE.Mesh(cg, keep(new THREE.MeshStandardMaterial({
          vertexColors: true, flatShading: true, roughness: 1, transparent: true, depthWrite: false,
        }))));
      }
      if (d.id === "saturn") {
        // วงแหวน 2 ชิ้น เว้นช่องว่างตรงกลาง
        const rm = keep(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0.7, depthWrite: false }));
        for (const [a, b] of [[RING.inner, RING.gapIn], [RING.gapOut, RING.outer]]) {
          const rg0 = new THREE.RingGeometry(r * a, r * b, 64, 2);
          const rg = keep(paintRing(rg0.toNonIndexed(), r));
          rg0.dispose();
          const ring = new THREE.Mesh(rg, rm);
          ring.rotation.x = -Math.PI / 2 + 0.47; // เอียง ~27°
          g.add(ring);
        }
        mesh.rotation.x = 0.47; // แกนดาวเอียงเท่าวงแหวน
      }
    }
    mesh.userData.id = d.id;
    g.add(mesh);
    scene.add(obj);
    meshes.push(mesh);
    bodies.set(d.id, { obj, g, mesh, r, r0: r, k0: g.scale.clone(), dest: d, kind: d.kind, lod0: mesh.isLOD ? mesh.levels.map((l) => l.distance) : null });
  }

  // อัปเดต alpha ของเมฆตามเวลา t (วินาที)
  function setClouds(t) {
    const a = clouds.geo.attributes.color;
    clouds.dirs.forEach((p, f) => {
      const v = cloudAlpha(p, t) * CLOUD.alpha;
      for (let k = 0; k < 3; k++) a.array[(f * 3 + k) * 4 + 3] = v;
    });
    a.needsUpdate = true;
  }

  // จุดขนาดคงที่บนจอ ให้เห็นดาวเคราะห์ตอนมองไกล
  const ids = [...bodies.keys()];
  const dotGeo = keep(new THREE.BufferGeometry());
  dotGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(ids.length * 3), 3));
  {
    const col = new Float32Array(ids.length * 3);
    ids.forEach((id, i) => {
      const p = PLANETS.find((x) => x.id === id) ?? SMALL.find((x) => x.id === id);
      const c = new THREE.Color(id === "sun" ? SUN_GOLD : bodies.get(id).kind === "visitor" ? PATH_BLUE : p ? p.color : "#c8ccd8");
      col.set([c.r, c.g, c.b], i * 3);
    });
    dotGeo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  }
  const dots = new THREE.Points(
    dotGeo,
    keep(new THREE.PointsMaterial({ size: 7, sizeAttenuation: false, vertexColors: true, map: dotTex, transparent: true, depthWrite: false })),
  );
  scene.add(dots);

  // วงโคจรดาวเคราะห์ 256 จุด
  const orbits = new Map();
  for (const p of PLANETS) {
    const pts = orbitPoints(p.el, date, 256).map((q) => v3(toWorld(q)));
    const g = keep(new THREE.BufferGeometry().setFromPoints(pts));
    const m = keep(new THREE.LineBasicMaterial({ color: p.color, transparent: true, opacity: 0.32 }));
    const line = new THREE.LineLoop(g, m);
    scene.add(line);
    orbits.set(p.id, line);
  }

  // วงดวงจันทร์ (ติดกับโลก)
  {
    const R = moonDrawDist();
    const pts = [];
    for (let k = 0; k < 64; k++) pts.push(v3(toWorld({ x: R * Math.cos((k / 64) * Math.PI * 2), y: R * Math.sin((k / 64) * Math.PI * 2), z: 0 })));
    const line = new THREE.LineLoop(
      keep(new THREE.BufferGeometry().setFromPoints(pts)),
      keep(new THREE.LineBasicMaterial({ color: 0xc8ccd8, transparent: true, opacity: 0.25 })),
    );
    bodies.get("earth").obj.add(line);
    orbits.set("moon", line);
  }

  // วงโคจรวัตถุเล็ก (วงรี 256 จุด)
  for (const o of SMALL) {
    const pts = smallOrbit(o, 256).map((q) => v3(toWorld(q)));
    const line = new THREE.LineLoop(
      keep(new THREE.BufferGeometry().setFromPoints(pts)),
      keep(new THREE.LineBasicMaterial({ color: o.color, transparent: true, opacity: SMALL_OP })),
    );
    scene.add(line);
    orbits.set(o.id, line);
  }

  // วงของบริวาร (ติดกับดาวแม่ ย่อ/ขยายตามสเกลระยะวาด)
  const satR0 = new Map();
  for (const m of MOONS) {
    const R = satDrawDist(m.id, 0);
    satR0.set(m.id, R);
    const pts = [];
    for (let k = 0; k < 64; k++) pts.push(v3(toWorld({ x: R * Math.cos((k / 64) * Math.PI * 2), y: R * Math.sin((k / 64) * Math.PI * 2), z: 0 })));
    const line = new THREE.LineLoop(
      keep(new THREE.BufferGeometry().setFromPoints(pts)),
      keep(new THREE.LineBasicMaterial({ color: 0xc8ccd8, transparent: true, opacity: 0.25 })),
    );
    bodies.get(m.parent).obj.add(line);
    orbits.set(m.id, line);
  }

  // หางดาวหาง: เส้นจางสั้น ๆ ชี้ออกจากดวงอาทิตย์ (ยาวขึ้นเมื่อเข้าใกล้) — ภาพประกอบ
  const tails = new Map();
  for (const d of DESTINATIONS) {
    if (d.kind !== "comet") continue;
    const pos = new Float32Array(18), col = new Float32Array(18);
    for (let k = 0; k < 3; k++) col.set([0.65, 0.82, 1, 0, 0, 0], k * 6); // หัวสว่าง → ปลายดับ
    const g = keep(new THREE.BufferGeometry());
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const line = new THREE.LineSegments(g, keep(new THREE.LineBasicMaterial({
      vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    })));
    line.frustumCulled = false;
    bodies.get(d.id).obj.add(line);
    tails.set(d.id, line);
  }
  const TAIL_AU = 5.5; // ไกลกว่านี้ไม่มีหาง
  function setTails() {
    for (const [id, line] of tails) {
      const p = bodyPos(id, lastDate), r = Math.hypot(p.x, p.y, p.z) || 1;
      const L = r < TAIL_AU ? 0.9 * (1 - r / TAIL_AU) : 0;
      const u = toWorld({ x: p.x / r, y: p.y / r, z: p.z / r });
      const a = line.geometry.attributes.position.array;
      // 3 เส้นแผ่ออกเล็กน้อย (หัวอยู่ที่ศูนย์กลางของ obj)
      for (let k = 0; k < 3; k++) {
        const s = (k - 1) * 0.12;
        a.set([0, 0, 0, (u.x + s * u.z) * L, u.y * L, (u.z - s * u.x) * L], k * 6);
      }
      line.geometry.attributes.position.needsUpdate = true;
      line.visible = L > 0.02;
    }
  }

  // เส้นทางวัตถุระหว่างดาว ±3 ปีรอบจุดใกล้ดวงอาทิตย์ (เส้นประ)
  for (const v of VISITORS) {
    const tp = Date.parse(v.tp);
    const pts = visitorPath(v, new Date(tp - 3 * YEAR), new Date(tp + 3 * YEAR), 600).map((q) => v3(toWorld(q)));
    const g = keep(new THREE.BufferGeometry().setFromPoints(pts));
    const m = keep(new THREE.LineDashedMaterial({ color: PATH_BLUE, dashSize: 0.3, gapSize: 0.2, transparent: true, opacity: 0.45 }));
    const line = new THREE.Line(g, m);
    line.computeLineDistances();
    scene.add(line);
    orbits.set(v.id, line);
  }

  // ---- ตำแหน่งตามวันที่ ----
  let lastDate = date;
  const isSat = (id) => id === "moon" || satR0.has(id);
  function setDate(d) {
    lastDate = d;
    for (const [id, b] of bodies) {
      if (isSat(id)) continue;
      const p = bodyPos(id, d);
      if (p) b.obj.position.copy(v3(toWorld(p)));
    }
    const e = bodies.get("earth").obj.position;
    bodies.get("moon").obj.position.copy(e).add(v3(toWorld(moonOffset(d, moonDrawDist(S)))));
    for (const m of MOONS) {
      const c = bodies.get(m.parent).obj.position;
      bodies.get(m.id).obj.position.copy(c).add(v3(toWorld(satOffset(m, d, satDrawDist(m.id, S)))));
    }
    setTails();
    const arr = dotGeo.attributes.position.array;
    ids.forEach((id, i) => {
      const p = bodies.get(id).obj.position;
      arr[i * 3] = p.x; arr[i * 3 + 1] = p.y; arr[i * 3 + 2] = p.z;
    });
    dotGeo.attributes.position.needsUpdate = true;
    dotGeo.computeBoundingSphere();
  }
  setDate(date);

  // เปลี่ยนสเกล: ย่อ/ขยายดาว + วงดวงจันทร์ แล้ววางตำแหน่งใหม่
  const moonR0 = moonDrawDist(0);
  function setScale(s) {
    if (s === S) return;
    S = s;
    for (const b of bodies.values()) {
      b.r = drawRadius(b.dest, s);
      b.g.scale.copy(b.k0).multiplyScalar(b.r / b.r0);
      // ดาวขยาย/ย่อ → ระยะสลับความละเอียดขยาย/ย่อตาม
      if (b.mesh.isLOD) b.mesh.levels.forEach((l, i) => { l.distance = b.lod0[i] * (b.r / b.r0); });
    }
    orbits.get("moon").scale.setScalar(moonDrawDist(s) / moonR0);
    for (const m of MOONS) orbits.get(m.id).scale.setScalar(satDrawDist(m.id, s) / satR0.get(m.id));
    setDate(lastDate);
  }

  const pos = (id) => {
    const p = bodies.get(id)?.obj.position ?? new THREE.Vector3();
    return { x: p.x, y: p.y, z: p.z };
  };

  // ตามเป้าที่เคลื่อนที่ (เวลาเดิน) + อัปเดตการควบคุม
  const follow = (id, dt) => rig.track(bodies.get(id).obj.position, dt);

  // ฉายตำแหน่งวัตถุลงจอ: { x, y (px), r (px), front }
  function project(id) {
    const b = bodies.get(id);
    return rig.project(b.obj.position, b.r);
  }

  // คลิกเลือก: raycast ก่อน ถ้าไม่โดนใช้จุดที่ใกล้ที่สุดบนจอ (ภายใน 14 px)
  const parents = new Map(DESTINATIONS.filter((d) => d.kind === "moon" && d.parent).map((d) => [d.id, d.parent]));
  const pick = (x, y) => rig.pick(x, y, meshes, ids, project, parents);

  // เน้นวงโคจรของที่เลือก
  function setSelected(id) {
    for (const [k, line] of orbits) {
      const kind = bodies.get(k)?.kind;
      if (SMALL_KINDS.has(kind)) { line.material.opacity = k === id ? 0.3 : SMALL_OP; continue; }
      const base = kind === "moon" ? 0.25 : kind === "visitor" ? 0.45 : 0.32;
      line.material.opacity = k === id ? Math.min(1, base * 2.4) : base;
    }
  }

  // หมุนรอบตัวเองช้า ๆ (แอปไม่เรียกเมื่อลดการเคลื่อนไหว)
  function spin(dt) {
    for (const b of bodies.values()) if (b.kind !== "star") b.mesh.rotation.y += dt * 0.25;
    // เมฆเคลื่อนช้า ๆ: คำนวณใหม่ทุก ~0.5 วินาที
    clouds.t += dt;
    clouds.wait += dt;
    if (clouds.wait >= 0.5) { clouds.wait = 0; setClouds(clouds.t); }
  }

  let shown = true;
  const render = () => { if (shown) renderer.render(scene, camera); };

  // ครอสเฟดกับชั้นดาวใกล้: ซ่อน canvas (ไม่วาด) / ปรับความทึบ
  function setVisible(v) {
    shown = !!v;
    canvas.style.visibility = shown ? "" : "hidden";
  }
  const setOpacity = (a) => { canvas.style.opacity = String(Math.min(1, Math.max(0, a))); };

  function dispose() {
    controls.dispose();
    for (const x of disposables) x.dispose?.();
    renderer.dispose();
    if (!renderer.getContext().isContextLost()) renderer.forceContextLoss(); // คืนบริบท WebGL ทันที (มีสองฉาก)
  }

  return {
    camera, controls, renderer, ids,
    get fov() { return camera.fov; },
    setDate, setScale, pos, place, rest, follow, pose, resize, setShift, setUp: rig.setUp, project, pick, setSelected, spin, render, dispose,
    setVisible, setOpacity,
    get size() { return { w: rig.w, h: rig.h }; },
  };
}
