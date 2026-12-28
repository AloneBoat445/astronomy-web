// ฉาก Three.js ของชั้นระบบสุริยะ: กล้อง แสง ดาวเคราะห์ shader สีจริง วงโคจร เส้นทางวัตถุระหว่างดาว การคลิกเลือก
// ตำแหน่งทั้งหมดมาจากโมดูลคณิต (bodies / hyperbolic) แล้วแปลงด้วย toWorld ที่เดียว
import * as THREE from "three";
import { PLANETS } from "../data/planets.js";
import { CRAFT, VISITORS } from "../data/visitors.js";
import { SMALL } from "../data/smallbodies.js";
import { MOONS } from "../data/moons.js";
import { DESTINATIONS } from "../search.js";
import { visitorPath } from "../hyperbolic.js";
import { TILT, bodyPos, drawRadius, moonOffset, moonDrawDist, orbitPoints, satDrawDist, satOffset, satPlane } from "../bodies.js";
import { smallOrbit } from "../kepler.js";
import { outside, toWorld } from "../frame.js";
import { rng } from "../rng.js";
import { glowTex } from "./mesh.js";
import { KINDS, SEGS, planetMat, ringMesh, loadEarth } from "./planet-mat.js";
import { rockLod, starMat } from "./rock-mat.js";
import { softDot } from "./nebula-view.js";
import { createBelts } from "./belt-view.js";
import { createTail } from "./comet-view.js";
import { createCraft } from "./craft-view.js";
import { createRig } from "./rig.js";

const MINOR_AU = 4; // วัตถุเล็กที่ไม่เด่น: กล้องใกล้กว่านี้ถึงมีป้าย
const SMALL_OP = 0.12; // วงโคจรวัตถุเล็กจางกว่าดาวเคราะห์ (ไม่ตัดภาพรวม) — เลือกแล้วเข้มขึ้น
const SMALL_KINDS = new Set(["dwarf", "asteroid", "comet"]);
const YEAR = 365.25 * 864e5;
const SUN_GOLD = 0xffc46b;
const PATH_BLUE = 0x38bdf8;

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
  const time = { value: 0 }; // เวลาร่วมของ shader ดาวเคราะห์ (เมฆ/กระแสเลื่อนช้า ๆ)
  const dotTex = keep(glowTex("rgba(255,255,255,1)", "rgba(255,255,255,0)"));

  const belts = keep(createBelts(renderer.getPixelRatio()));
  scene.add(belts.root);

  for (const d of DESTINATIONS) {
    if (d.kind === "region") continue; // แถบวัตถุ: วาดใน belt-view.js
    const r = drawRadius(d);
    const obj = new THREE.Group();
    const g = new THREE.Group(); // ส่วนที่ย่อ/ขยายตามสเกล
    obj.add(g);
    let mesh;
    if (d.kind === "star") {
      // ดวงอาทิตย์สว่างในตัว (ไม่ต้องรับแสง)
      mesh = new THREE.Mesh(keep(new THREE.SphereGeometry(r, ...SEGS)), keep(starMat(0xffc56e, time)));
      const glow = new THREE.Sprite(
        keep(new THREE.SpriteMaterial({
          map: keep(softDot([[0, 1], [0.14, 0.75], [0.2, 0.34], [0.34, 0.12], [0.6, 0.03], [1, 0]])), color: 0xffb866,
          blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
        })),
      );
      glow.scale.setScalar(r * 13);
      // แสงขนาดคงที่บนจอ ให้เห็นดวงอาทิตย์จากไกล ๆ
      const far = new THREE.Sprite(glow.material.clone());
      keep(far.material);
      far.material.sizeAttenuation = false;
      far.material.opacity = 0.7;
      far.scale.setScalar(0.07);
      g.add(glow);
      obj.add(far);
    } else if (d.kind === "visitor") {
      mesh = rockLod(d.id === "oumuamua" ? "eros" : "67p", r * 0.7, keep); // หินแดงทรงยาว / ดาวหาง (ภาพประกอบ)
      if (d.id === "oumuamua") g.scale.set(1.9, 0.6, 0.6);
    } else if (d.kind === "craft") {
      mesh = createCraft(d.id, r * 0.6, keep);
    } else if (d.kind === "comet") {
      // หัวดาวหาง: จุดเล็กสว่าง + แสงฟุ้ง (หางสร้างด้านล่าง)
      mesh = rockLod(d.id, r * 0.5, keep); // แกนหินเข้ม เล็กกว่าแสงฟุ้ง
      const glow = new THREE.Sprite(
        keep(new THREE.SpriteMaterial({
          map: keep(glowTex("rgba(170,205,215,0.55)", "rgba(90,150,160,0)")),
          blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
        })),
      );
      glow.scale.setScalar(r * 3.2);
      g.add(glow);
    } else if (d.id in KINDS) {
      // ดาวเคราะห์: ทรงกลมเรียบ + shader สีตามภาพถ่าย (โปรแกรมเดียว แยกด้วย kind)
      const mat = keep(planetMat(d.id, time));
      mesh = new THREE.Mesh(keep(new THREE.SphereGeometry(r, ...SEGS)), mat);
      if (d.id === "earth") loadEarth(mat, (texs) => keep(...texs));
      if (d.id === "saturn") {
        // วงแหวนชิ้นเดียว: แถบละเอียด ช่องแคสสินี เงาดาว
        const ring = ringMesh(r);
        keep(ring.geometry, ring.material);
        ring.rotation.x = -Math.PI / 2 + 0.47; // เอียง ~27°
        g.add(ring);
        mesh.rotation.x = 0.47; // แกนดาวเอียงเท่าวงแหวน
      }
      if (d.id === "uranus") {
        mesh.rotation.order = "ZYX"; mesh.rotation.z = TILT.uranus; // แกนนอนตะแคง: หมุนรอบแกนตัวเองก่อนแล้วค่อยเอียง
        // วงแหวนบาง: วงในจาง ๆ + วงเอปไซลอนที่สว่างสุด (ราว 2 เท่ารัศมีดาว)
        for (const [a, b, op] of [[1.64, 1.66, 0.22], [1.75, 1.765, 0.22], [1.87, 1.885, 0.25], [1.995, 2.012, 0.6]]) {
          const ring = new THREE.Mesh(keep(new THREE.RingGeometry(r * a, r * b, 128)), keep(new THREE.MeshBasicMaterial({ color: 0x9aa7b0, transparent: true, opacity: op, side: THREE.DoubleSide, depthWrite: false })));
          ring.rotation.set(Math.PI / 2, 0, 0);
          const hold = new THREE.Group();
          hold.rotation.z = TILT.uranus;
          hold.add(ring);
          g.add(hold);
        }
      }
    } else {
      mesh = rockLod(d.id, r, keep); // ดวงจันทร์ ดาวเคราะห์แคระ ดาวเคราะห์น้อย
    }
    mesh.userData.id = d.id;
    g.add(mesh);
    scene.add(obj);
    meshes.push(mesh);
    bodies.set(d.id, { obj, g, mesh, r, r0: r, k0: g.scale.clone(), dest: d, kind: d.kind, lod0: mesh.isLOD ? mesh.levels.map((l) => l.distance) : null });
  }

  // จุดขนาดคงที่บนจอ ให้เห็นดาวเคราะห์ตอนมองไกล
  const ids = [...bodies.keys()];
  const dotGeo = keep(new THREE.BufferGeometry());
  dotGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(ids.length * 3), 3));
  {
    const col = new Float32Array(ids.length * 3);
    ids.forEach((id, i) => {
      const p = PLANETS.find((x) => x.id === id) ?? SMALL.find((x) => x.id === id);
      const c = new THREE.Color(id === "sun" ? SUN_GOLD : ["visitor", "craft"].includes(bodies.get(id).kind) ? PATH_BLUE : p ? p.color : "#c8ccd8");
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
    const m = keep(new THREE.LineBasicMaterial({ depthWrite: false, color: p.color, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending })); // แสงบวก: ไม่เป็นเส้นดำหน้าดวงอาทิตย์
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
      keep(new THREE.LineBasicMaterial({ depthWrite: false, color: 0xc8ccd8, transparent: true, opacity: 0.25 })),
    );
    bodies.get("earth").obj.add(line);
    orbits.set("moon", line);
  }

  // วงโคจรวัตถุเล็ก (วงรี 256 จุด)
  for (const o of SMALL) {
    const pts = smallOrbit(o, o.e > 0.9 ? 1400 : 256).map((q) => v3(toWorld(q)));
    const line = new THREE.LineLoop(
      keep(new THREE.BufferGeometry().setFromPoints(pts)),
      keep(new THREE.LineBasicMaterial({ depthWrite: false, color: o.color, transparent: true, opacity: SMALL_OP, blending: THREE.AdditiveBlending })),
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
    for (let k = 0; k < 128; k++) pts.push(v3(toWorld(satPlane(m.parent, R * Math.cos((k / 64) * Math.PI), R * Math.sin((k / 64) * Math.PI)))));
    const line = new THREE.LineLoop(
      keep(new THREE.BufferGeometry().setFromPoints(pts)),
      keep(new THREE.LineBasicMaterial({ depthWrite: false, color: 0xc8ccd8, transparent: true, opacity: 0.25 })),
    );
    bodies.get(m.parent).obj.add(line);
    orbits.set(m.id, line);
  }

  // หางดาวหาง ชี้ออกจากดวงอาทิตย์ ยาวและสว่างขึ้นเมื่อเข้าใกล้ (ความยาวเป็นภาพประกอบ)
  const tails = new Map();
  for (const d of DESTINATIONS) {
    if (d.kind !== "comet") continue;
    const t = keep(createTail());
    bodies.get(d.id).obj.add(t.root);
    tails.set(d.id, t);
  }
  const TAIL_AU = 6; // ไกลกว่านี้ไม่มีหาง
  function setTails() {
    for (const [id, t] of tails) {
      const p = bodyPos(id, lastDate), q = bodyPos(id, new Date(lastDate.getTime() + 864e5)), r = Math.hypot(p.x, p.y, p.z) || 1;
      const k = r < TAIL_AU ? 1 - r / TAIL_AU : 0;
      const vel = v3(toWorld({ x: q.x - p.x, y: q.y - p.y, z: q.z - p.z })).normalize();
      t.set(v3(toWorld(p)).divideScalar(r), vel, 0.25 + 1.1 * k * k, k);
    }
  }

  // เส้นทางวัตถุระหว่างดาว ±3 ปีรอบจุดใกล้ดวงอาทิตย์ (เส้นประ)
  for (const v of VISITORS) {
    const tp = Date.parse(v.tp);
    const pts = visitorPath(v, new Date(tp - 3 * YEAR), new Date(tp + 3 * YEAR), 600).map((q) => v3(toWorld(q)));
    const g = keep(new THREE.BufferGeometry().setFromPoints(pts));
    const m = keep(new THREE.LineDashedMaterial({ depthWrite: false, color: PATH_BLUE, dashSize: 0.3, gapSize: 0.2, transparent: true, opacity: 0.45 }));
    const line = new THREE.Line(g, m);
    line.computeLineDistances();
    scene.add(line);
    orbits.set(v.id, line);
  }

  // เส้นทางยานสำรวจ: จากดาวเคราะห์ดวงสุดท้ายที่ผ่าน ถึงปี 2050
  for (const c of CRAFT) {
    const pts = visitorPath(c, new Date(c.from), new Date(Date.UTC(2050, 0, 1)), 400).map((q) => v3(toWorld(q)));
    const line = new THREE.Line(keep(new THREE.BufferGeometry().setFromPoints(pts)), keep(new THREE.LineBasicMaterial({ depthWrite: false, color: PATH_BLUE, transparent: true, opacity: 0.3 })));
    scene.add(line);
    orbits.set(c.id, line);
  }

  // ---- ตำแหน่งตามวันที่ ----
  let lastDate = date;
  const UP = new THREE.Vector3(0, 1, 0);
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
    // จานของยานหันกลับมาทางโลก (เฉียงเล็กน้อยให้เห็นตัวยาน)
    for (const c of CRAFT) {
      const b = bodies.get(c.id);
      b.obj.visible = d.getTime() >= Date.parse(c.from); // ก่อนวันนี้ไม่มีเส้นทางในแผนที่
      b.obj.quaternion.setFromUnitVectors(UP, b.obj.position.clone().negate().normalize());
    }
    setTails();
    belts.setDate(d);
    const arr = dotGeo.attributes.position.array;
    ids.forEach((id, i) => {
      const p = bodies.get(id).obj.position;
      arr[i * 3] = p.x; arr[i * 3 + 1] = p.y; arr[i * 3 + 2] = p.z;
    });
    dotGeo.attributes.position.needsUpdate = true;
    dotGeo.computeBoundingSphere();
  }
  setDate(date);
  // เริ่มโดยหันด้านเด่นเข้าหาแสง (หัวใจพลูโต หลุมใหญ่มิมัส จุดสว่างซีรีส ทะเลลาวาดวงจันทร์ อยู่ฝั่ง +z ของแบบ)
  for (const b of bodies.values()) if (b.mesh.isLOD) b.mesh.rotation.y = Math.atan2(-b.obj.position.x, -b.obj.position.z);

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
  const SUN = new THREE.Vector3();
  function follow(id, dt) {
    rig.track(bodies.get(id)?.obj.position ?? SUN, dt);
    // ดูดวงจันทร์: กล้องไม่ทะลุเข้าไปในดาวแม่ (เลื่อนออกมาที่ผิว)
    const par = bodies.get(bodies.get(id)?.dest.parent);
    const p = par && outside(camera.position, par.obj.position, par.r * 1.12);
    if (p) { camera.position.set(p.x, p.y, p.z); camera.lookAt(controls.target); }
  }

  const OFF = { x: 0, y: 0, r: 0, front: false };
  // ฉายตำแหน่งวัตถุลงจอ: { x, y (px), r (px), front }
  function project(id) {
    const b = bodies.get(id);
    if (!b || !b.obj.visible) return OFF; // แถบวัตถุ: ไม่มีจุดให้ชี้
    if (b.dest.minor && id !== sel && camera.position.distanceTo(b.obj.position) > MINOR_AU) return OFF;
    return rig.project(b.obj.position, b.r);
  }

  // คลิกเลือก: raycast ก่อน ถ้าไม่โดนใช้จุดที่ใกล้ที่สุดบนจอ (ภายใน 14 px)
  const parents = new Map(DESTINATIONS.filter((d) => d.kind === "moon" && d.parent).map((d) => [d.id, d.parent]));
  const pick = (x, y, far) => rig.pick(x, y, meshes, ids, project, parents, far);

  // เน้นวงโคจรของที่เลือก
  let sel = null;
  function setSelected(id) {
    sel = id;
    belts.setSelected(id);
    for (const [k, line] of orbits) {
      const kind = bodies.get(k)?.kind;
      if (SMALL_KINDS.has(kind)) { line.material.opacity = k === id ? 0.3 : bodies.get(k).dest.minor ? 0.04 : SMALL_OP; continue; }
      const base = kind === "moon" ? 0.25 : kind === "visitor" ? (bodies.get(k).dest.minor ? 0.2 : 0.45) : kind === "craft" ? 0.3 : 0.32;
      line.material.opacity = k === id ? Math.min(1, base * 2.4) : base;
    }
  }

  // หมุนรอบตัวเองช้า ๆ (แอปไม่เรียกเมื่อลดการเคลื่อนไหว)
  function spin(dt) {
    for (const b of bodies.values()) if (b.kind !== "star" && b.kind !== "craft") b.mesh.rotation.y += dt * 0.25;
    time.value += dt; // เมฆโลก/ศุกร์ กระแสพฤหัส เลื่อนช้า ๆ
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
    setVisible, setOpacity, ease: rig.ease,
    get size() { return { w: rig.w, h: rig.h }; },
  };
}
