// ฉาก Three.js ของชั้นระบบสุริยะ: กล้อง แสง ดาวแบบ low-poly วงโคจร เส้นทางวัตถุระหว่างดาว การคลิกเลือก
// ตำแหน่งทั้งหมดมาจากโมดูลคณิต (bodies / hyperbolic) แล้วแปลงด้วย toWorld ที่เดียว
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { PLANETS } from "../data/planets.js";
import { VISITORS } from "../data/visitors.js";
import { DESTINATIONS } from "../search.js";
import { visitorPath } from "../hyperbolic.js";
import { bodyPos, drawRadius, moonOffset, moonDrawDist, orbitPoints } from "../bodies.js";
import { toWorld } from "../frame.js";
import { surfaceColor, cloudAlpha, ringColor, RING, CLOUD } from "../surface.js";

const YEAR = 365.25 * 864e5;
const FOV = 50;
const HFOV_MIN = (36 * Math.PI) / 180;
const SUN_GOLD = 0xffc46b;
const PATH_BLUE = 0x38bdf8;

// สุ่มแบบกำหนด seed (ผลเหมือนเดิมทุกครั้ง)
function rng(seed) {
  let s = 0;
  for (const ch of String(seed)) s = (s * 31 + ch.charCodeAt(0)) | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// สีต่อหน้า ±8% ให้ดู low-poly; bands > 0 = แถบตามละติจูด (ดาวแก๊ส)
function faceColors(geo, hex, seed, bands = 0) {
  const base = new THREE.Color(hex);
  const rand = rng(seed);
  const pos = geo.attributes.position;
  const n = pos.count;
  geo.computeBoundingSphere();
  const R = geo.boundingSphere.radius || 1;
  const arr = new Float32Array(n * 3);
  const c = new THREE.Color();
  for (let i = 0; i < n; i += 3) {
    let f = 1 + (rand() * 2 - 1) * 0.08;
    if (bands) {
      const y = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3 / R;
      f *= 1 + 0.1 * Math.sin(y * bands * Math.PI);
    }
    c.setRGB(Math.min(1, base.r * f), Math.min(1, base.g * f), Math.min(1, base.b * f));
    for (let k = 0; k < 3; k++) arr.set([c.r, c.g, c.b], (i + k) * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  return geo;
}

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

// ภาพวงกลมเรืองแสงสำหรับ sprite / จุด
function glowTex(inner, outer) {
  const s = 128;
  const cv = document.createElement("canvas");
  cv.width = cv.height = s;
  const g = cv.getContext("2d");
  const grd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grd.addColorStop(0, inner);
  grd.addColorStop(0.25, inner);
  grd.addColorStop(1, outer);
  g.fillStyle = grd;
  g.fillRect(0, 0, s, s);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const v3 = (p) => new THREE.Vector3(p.x, p.y, p.z);

export function createScene(canvas, { date }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 1.5));
  renderer.setClearColor(0x05060f, 1);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.001, 5000);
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
    } else {
      // ความละเอียด: โลก 4, ดาวที่มีลวดลายมาก 3, ที่เหลือ 2
      const detail = d.id === "earth" ? 4 : ["mars", "venus", "jupiter", "saturn"].includes(d.id) ? 3 : 2;
      const geo = keep(paint(new THREE.IcosahedronGeometry(r, detail), d.id));
      mesh = new THREE.Mesh(geo, keep(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1, metalness: 0 })));
      if (d.id === "earth") {
        // เปลือกเมฆโปร่งแสง (ลูกของโลก → หมุน/ย่อขยายตาม) อัปเดตแค่ค่า alpha
        const cg = keep(new THREE.IcosahedronGeometry(r * 1.02, 4));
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
    bodies.set(d.id, { obj, g, mesh, r, r0: r, k0: g.scale.clone(), dest: d, kind: d.kind });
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
      const p = PLANETS.find((x) => x.id === id);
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

  // กล้อง + การหมุนรอบเป้า
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.rotateSpeed = 0.6;
  controls.minPolarAngle = 0.15;
  controls.maxPolarAngle = Math.PI - 0.15;
  controls.autoRotateSpeed = 1 / 3; // = 2°/วินาที เมื่อส่ง dt
  controls.enabled = false;

  // ---- ตำแหน่งตามวันที่ ----
  let lastDate = date;
  function setDate(d) {
    lastDate = d;
    for (const [id, b] of bodies) {
      if (id === "moon") continue;
      const p = bodyPos(id, d);
      if (p) b.obj.position.copy(v3(toWorld(p)));
    }
    const e = bodies.get("earth").obj.position;
    bodies.get("moon").obj.position.copy(e).add(v3(toWorld(moonOffset(d, moonDrawDist(S)))));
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
    }
    orbits.get("moon").scale.setScalar(moonDrawDist(s) / moonR0);
    setDate(lastDate);
  }

  const pos = (id) => {
    const p = bodies.get(id)?.obj.position ?? new THREE.Vector3();
    return { x: p.x, y: p.y, z: p.z };
  };

  // วางกล้องที่ target + dir·dist
  function place(t, dist, dir) {
    controls.target.set(t.x, t.y, t.z);
    camera.position.set(t.x + dir.x * dist, t.y + dir.y * dist, t.z + dir.z * dist);
    camera.lookAt(controls.target);
    fitClip(dist);
  }

  // ระยะ near/far ตามระยะกล้อง (กันภาพกระพริบ/โดนตัด) — ดาวพื้นหลังตามกล้อง
  function fitClip(dist) {
    stars.position.copy(camera.position);
    const near = Math.max(1e-7, dist * 0.01);
    const far = Math.max(500, dist * 1e5);
    if (Math.abs(near - camera.near) / camera.near > 0.05 || Math.abs(far - camera.far) / camera.far > 0.05) {
      camera.near = near;
      camera.far = far;
      camera.updateProjectionMatrix();
    }
  }

  // พักที่เป้า: เปิดการลาก/ซูม และหมุนช้า ๆ
  function rest(min, max, spin) {
    controls.minDistance = min;
    controls.maxDistance = max;
    controls.autoRotate = spin;
    controls.enabled = true;
  }

  // ตามเป้าที่เคลื่อนที่ (เวลาเดิน) + อัปเดตการควบคุม
  function follow(id, dt) {
    const p = bodies.get(id).obj.position;
    const delta = p.clone().sub(controls.target);
    camera.position.add(delta);
    controls.target.copy(p);
    controls.update(dt);
    fitClip(camera.position.distanceTo(controls.target));
  }

  // ทิศจากเป้าไปกล้อง + ระยะ (ท่ากล้องปัจจุบัน)
  function pose() {
    const t = controls.target;
    const d = camera.position.clone().sub(t);
    const dist = d.length() || 1;
    d.divideScalar(dist);
    return { target: { x: t.x, y: t.y, z: t.z }, dist, dir: { x: d.x, y: d.y, z: d.z } };
  }

  let W = 1, H = 1, sx = 0, sy = 0;
  function resize(w, h) {
    W = Math.max(1, w); H = Math.max(1, h);
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    // จอแนวตั้ง: ขยาย fov แนวตั้งให้มุมแนวนอนไม่แคบกว่า 36°
    camera.fov = Math.max(FOV, (2 * Math.atan(Math.tan(HFOV_MIN / 2) / camera.aspect) * 180) / Math.PI);
    applyShift();
  }
  // เลื่อนภาพ (px) ไปกลางพื้นที่ที่แผงไม่บัง
  function setShift(x, y) {
    if (x === sx && y === sy) return;
    sx = x; sy = y;
    applyShift();
  }
  function applyShift() {
    if (sx || sy) camera.setViewOffset(W, H, -sx, -sy, W, H);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }

  // ฉายตำแหน่งวัตถุลงจอ: { x, y (px), r (px), front }
  const tmp = new THREE.Vector3();
  const camDir = new THREE.Vector3();
  function project(id) {
    const b = bodies.get(id);
    const p = b.obj.position;
    camera.getWorldDirection(camDir);
    const depth = tmp.copy(p).sub(camera.position).dot(camDir);
    tmp.copy(p).project(camera);
    const front = depth > 0 && Math.abs(tmp.x) < 1.2 && Math.abs(tmp.y) < 1.2;
    const scale = H / 2 / Math.tan((camera.fov * Math.PI) / 360);
    const r = depth > 0 ? (b.r * scale) / depth : 0;
    return { x: ((tmp.x + 1) / 2) * W, y: ((1 - tmp.y) / 2) * H, r, front };
  }

  // คลิกเลือก: raycast ก่อน ถ้าไม่โดนใช้จุดที่ใกล้ที่สุดบนจอ (ภายใน 14 px)
  const ray = new THREE.Raycaster();
  function pick(x, y) {
    ray.setFromCamera(new THREE.Vector2((x / W) * 2 - 1, -(y / H) * 2 + 1), camera);
    const hit = ray.intersectObjects(meshes, false)[0];
    if (hit) return hit.object.userData.id;
    let best = null, bd = Infinity;
    for (const id of ids) {
      const s = project(id);
      if (!s.front) continue;
      const d = Math.hypot(s.x - x, s.y - y) - s.r;
      if (d < 14 && d < bd) { bd = d; best = id; }
    }
    return best;
  }

  // เน้นวงโคจรของที่เลือก
  function setSelected(id) {
    for (const [k, line] of orbits) {
      const base = k === "moon" ? 0.25 : bodies.get(k)?.kind === "visitor" ? 0.45 : 0.32;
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

  const render = () => renderer.render(scene, camera);

  function dispose() {
    controls.dispose();
    for (const x of disposables) x.dispose?.();
    renderer.dispose();
  }

  return {
    camera, controls, renderer, ids,
    get fov() { return camera.fov; },
    setDate, setScale, pos, place, rest, follow, pose, resize, setShift, project, pick, setSelected, spin, render, dispose,
    get size() { return { w: W, h: H }; },
  };
}
