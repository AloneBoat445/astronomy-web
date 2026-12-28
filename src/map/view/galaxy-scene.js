// ฉาก Three.js ของชั้น Milky Way (หน่วย = ปีแสง, ดวงอาทิตย์ที่จุดกำเนิด)
// ภาพตาม mockup galaxy-bloom ("Proposed"): ดาวนุ่มหลายโทน, เลนฝุ่น, หมอก, แสงใจกลาง, ขอบจาง,
// ดาวพื้นหลัง, เมฆแมเจลแลนเรืองแสง + bloom (EffectComposer) — จุดหมาย/ดวงอาทิตย์/pick/project/extent/FRAME เหมือนเดิม
// รูปทรงทั้งหมดมาจาก galaxy-geom.js; ตำแหน่งแปลงด้วย toWorld ที่เดียว; ไม่มีงาน CPU ต่อเฟรม
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { ciColor, farSize, isCatId, nearestPx } from "../catalog.js";
import { CYGNUS } from "../cygnus.js";
import { toWorld } from "../frame.js";
import { CENTRE, GALAXY_OV, RINGS, RING_LABELS, farFade, ringPoint, veil } from "../galaxy.js";
import { cloudPoints, galBasis, galView, GAL_SIDE, GAL_TILT, DISC_LY, GAL_MAX_POLAR, richDisc, dustLanes, haze, toLinear } from "../galaxy-geom.js";
import { mapTier } from "../../lib/quality.js";
import { rng } from "../rng.js";
import { glowTex } from "./mesh.js";
import { createRig } from "./rig.js";
import { createCloudPass } from "./cloud-pass.js";
import { createCygnus } from "./cygnus-view.js";
import { GLOW_STOPS, createNebula, softDot } from "./nebula-view.js";
import { NEBULA, NEB_BIG, fadeFor, screenPx } from "../nebula.js";
import { CLUSTERS, MODEL_FRAME, ODDS, modelR } from "../models.js";
import { createCluster } from "./cluster-view.js";
import { createOdd } from "./odd-view.js";

const U = DISC_LY / 10; // 1 หน่วย mockup (รัศมีดิสก์ = 10) = 5,000 ly
const BLUE = 0x8fb0db; // --blue ใน MASTER.md: ดวงอาทิตย์ "you are here" + จุดที่เลือก
const INK = 0xece6da; // --ink: จุดหมาย
const CLOUD_R = { lmc: 7000, smc: 3500 }; // รัศมีเมฆแมเจลแลน (ly)
const CLOUD_N = { lmc: 5000, smc: 2400 }; // จำนวนดาวในเมฆ (mockup)
// รัศมีที่ควรเห็นในกรอบเมื่อไปถึง (ly); ไม่มีในตาราง = 5,000 ly รอบจุด; ภาพรวมเผื่อ 10% ไม่ให้ขอบดิสก์ชนแถบเวลา
const FRAME = { [GALAXY_OV]: DISC_LY * 1.1, "sgr-a-star": 10000, lmc: CLOUD_R.lmc * 1.5, smc: CLOUD_R.smc * 1.5, "bright-stars": 1500, "cygnus-x-1": CYGNUS.r * CYGNUS.frame };
const FRAME_CAT = 150; // ดาวสว่างที่เลือก: เห็นเพื่อนบ้านรอบ ๆ
const RING_A = 0.4; // ความทึบวงบอกระยะ
const FRAME_DEF = 5000;
const NEB_FRAME = 1.4; // เนบิวลา: กรอบเมื่อไปถึง = รัศมีเมฆ × ค่านี้
const TOP = mapTier({ width: Infinity, cores: Infinity }); // ไม่ส่ง tier มา = ระดับสูงสุด
const BLOOM = [0.6, 0.5, 0.32]; // strength, radius, threshold (mockup)
const MINOR_LY = 9000; // ป้ายวัตถุรอง: ขึ้นเมื่อกล้องใกล้กว่านี้ (ly) หรือถูกเลือก
const MINOR_A = 0.4; // จุดของวัตถุรองจางกว่าจุดหลัก
const STAR_PX = 3; // ขนาดดาวบนจอสูงสุด (px CSS) — ซูมใกล้แล้วไม่กลายเป็นก้อน
const BG_PX = 2.5;
const BULGE_A = 0.42; // ใจกลาง+คานหรี่ลง (กันก้อนขาวแบน)
const NEAR = [12000, 60000]; // ระยะกล้องถึงใจกลาง (ly): ใกล้กว่านี้หรี่แสงใจกลาง

const v3 = (p) => new THREE.Vector3(p.x, p.y, p.z);
const HOME = "solar-system";

// เท็กซ์เจอร์จุดนุ่ม (ไล่สีวงกลม)
function softTex(stops) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d"), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  stops.forEach(([o, s]) => r.addColorStop(o, s));
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ecliptic ly (Float32Array) → พิกัดโลก (อาร์เรย์ใหม่)
function worldPos(src) {
  const out = new Float32Array(src.length);
  for (let i = 0; i < src.length; i += 3) {
    const w = toWorld({ x: src[i], y: src[i + 1], z: src[i + 2] });
    out[i] = w.x; out[i + 1] = w.y; out[i + 2] = w.z;
  }
  return out;
}

export function createGalaxyScene(canvas, { dests, tier } = {}) {
  let T = { ...TOP, ...tier };
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  const pr = Math.min(globalThis.devicePixelRatio || 1, 1.5);
  renderer.setPixelRatio(pr);
  renderer.setClearColor(0x05060f, 1);

  const scene = new THREE.Scene();
  // พื้นหลังผ่าน scene.background: สีถูกแปลงตาม render target (ผ่าน composer แล้วไม่สว่างเพี้ยน)
  scene.background = new THREE.Color(0x05060f);
  // near/far จาก clipFor(dist, "galaxy") (far ≥ 1e7 ly → ดาวพื้นหลังที่ ≤ 1e6 ly อยู่ในกรอบทุกระยะ)
  // หมุน/ลากรอบขั้วดาราจักรได้รอบทิศ; ขอบจอบน = ขั้วเหนือดาราจักร (ภาพไม่หมุนพลิกใกล้ขั้ว ecliptic)
  const rig = createRig(canvas, renderer, "galaxy", undefined, { axis: toWorld(galBasis()[2]), maxPolar: GAL_MAX_POLAR, upIsAxis: true });
  const { camera, controls, place, rest, pose, setShift, setUp } = rig;

  const disposables = [];
  const keep = (...xs) => (disposables.push(...xs), xs[0]);
  const dotTex = keep(glowTex("rgba(255,255,255,1)", "rgba(255,255,255,0)"));
  const dot = keep(softTex([[0, "rgba(255,255,255,1)"], [0.25, "rgba(255,255,255,.75)"], [1, "rgba(255,255,255,0)"]]));
  const puff = keep(softTex([[0, "rgba(255,255,255,.55)"], [0.5, "rgba(255,255,255,.18)"], [1, "rgba(255,255,255,0)"]]));
  const core = keep(softTex([[0, "rgba(255,236,205,.85)"], [0.18, "rgba(255,206,150,.35)"], [0.55, "rgba(200,140,90,.08)"], [1, "rgba(0,0,0,0)"]]));
  const sheet = keep(softTex([[0, "rgba(255,210,170,.16)"], [0.45, "rgba(150,110,140,.07)"], [1, "rgba(0,0,0,0)"]]));

  // ขนาดจุดบนจอ (px จริง) ผ่าน onBeforeCompile: ไม่เกิน pMax (ซูมใกล้ไม่เป็นก้อน)
  // จุดเล็กกว่า 1 px: GPU วาด 1 px อยู่ดี → หรี่ตามขนาด (s) ใจกลางไม่ล้นขาวตอนมองไกล แต่แขนยังสว่างพอ
  function capSize(m, px) {
    const u = { value: px * pr };
    m.onBeforeCompile = (sh) => {
      sh.uniforms.pMax = u;
      sh.vertexShader = sh.vertexShader
        .replace("void main() {", "uniform float pMax;\nvoid main() {")
        .replace("#include <logdepthbuf_vertex>", [
          "float s0 = gl_PointSize;",
          "gl_PointSize = clamp(s0, 1.0, pMax);",
          "#ifdef USE_COLOR",
          "vColor *= min(1.0, s0);",
          "#endif",
          "#include <logdepthbuf_vertex>",
        ].join("\n"));
    };
  }

  // ชั้นจุดแบบ mockup: ขนาดเป็นหน่วย mockup (× U ly), ย่อตามระยะ, เท็กซ์เจอร์นุ่ม
  function layer(geo, sizeU, { map = dot, blend = THREE.AdditiveBlending, opacity = 1, order = 0, px } = {}) {
    const m = keep(new THREE.PointsMaterial({
      size: sizeU * U, map, vertexColors: true, transparent: true, depthWrite: false,
      blending: blend, opacity, sizeAttenuation: true,
    }));
    if (px) capSize(m, px);
    const p = new THREE.Points(geo, m);
    p.renderOrder = order;
    p.frustumCulled = false;
    scene.add(p);
    return p;
  }
  // บัฟเฟอร์ (พิกัดโลก, สี linear) → BufferGeometry
  function geom(pos, col) {
    const g = keep(new THREE.BufferGeometry());
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, col.length / (pos.length / 3)));
    return g;
  }

  // 1–3) ดิสก์: แขน / ระหว่างแขน / ใจกลาง+คาน — บัฟเฟอร์เดียว แบ่งช่วงวาดตามขนาดจุดของ mockup
  const DISC_SIZE = [0.075, 0.06, 0.09];
  const DISC_A = [1, 1, BULGE_A];
  const discPts = DISC_SIZE.map((s, i) => layer(new THREE.BufferGeometry(), s, { px: STAR_PX, opacity: DISC_A[i] }));
  const bulge = discPts[2].material;
  let discGeo = [];
  function buildDisc(n) {
    const d = richDisc(n, "rich");
    const pos = new THREE.BufferAttribute(worldPos(d.pos), 3);
    const col = new THREE.BufferAttribute(toLinear(d.col, true), 3);
    for (const g of discGeo) g.dispose();
    let at0 = 0;
    discGeo = d.parts.map((k, i) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", pos);
      g.setAttribute("color", col);
      g.setDrawRange(at0, k);
      at0 += k;
      discPts[i].geometry = g;
      return g;
    });
  }
  buildDisc(T.stars);

  // 4) เลนฝุ่น (มืด, normal blending) วาดทับดาว
  const dust = dustLanes(14000, "dust");
  const DUST_A = 0.2, HAZE_A = 0.22;
  const dustM = layer(geom(worldPos(dust.pos), toLinear(dust.col)), 0.5, { map: puff, blend: THREE.NormalBlending, opacity: DUST_A, order: 2 }).material;
  // 5) หมอกนวลตามแขน
  const hz = haze(2600, "haze");
  const hazeM = layer(geom(worldPos(hz.pos), toLinear(hz.col)), 1.9, { map: puff, opacity: HAZE_A, order: 1 }).material;

  // 6) แสงนวลใจกลาง + แผ่นแสงจาง ๆ ในระนาบดาราจักร
  const C0 = v3(toWorld(CENTRE));
  const glow = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: core, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })));
  glow.scale.set(5.5 * U, 5.5 * U, 1);
  glow.position.copy(C0);
  scene.add(glow);
  const [GX, GY, GZ] = galBasis().map((b) => v3(toWorld(b)));
  const plane = new THREE.Mesh(
    keep(new THREE.CircleGeometry(15 * U, 64)),
    keep(new THREE.MeshBasicMaterial({ map: sheet, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })),
  );
  plane.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(GX, GY, GZ)); // วงกลม XY → ระนาบดาราจักร
  plane.position.copy(C0);
  scene.add(plane);

  // สุ่มคงที่สำหรับดาวพื้นหลัง/เมฆ (เกาส์แบบ Box–Muller)
  const rnd = rng("mw-sky");
  const gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
  const C = (h) => new THREE.Color(h);
  const warm = C(0xffdcae), cool = C(0xb9ccff), white = C(0xf4f1ff);

  // 7) ดาวพื้นหลัง: เปลือกทรงกลม 600k–900k ly รอบใจกลาง (อยู่ใน far ของ clipFor ทุกกรอบ)
  {
    const n = 9000, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), v = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      v.set(gauss(), gauss(), gauss()).normalize().multiplyScalar((120 + rnd() * 60) * U).add(C0);
      v.toArray(pos, 3 * i);
      const c = rnd() < 0.3 ? warm : rnd() < 0.5 ? cool : white, b = 0.15 + rnd() ** 3 * 0.85;
      col[3 * i] = c.r * b; col[3 * i + 1] = c.g * b; col[3 * i + 2] = c.b * b;
    }
    layer(geom(pos, col), 0.55, { px: BG_PX });
  }

  // 8) เมฆแมเจลแลน: ดาวรอบตำแหน่งจริงของจุดหมาย + sprite เรืองแสง
  for (const d of dests) {
    const R = CLOUD_R[d.id];
    if (!R) continue;
    const ps = cloudPoints(CLOUD_N[d.id], d.id, d.pos, R);
    const pos = new Float32Array(ps.length * 3), col = new Float32Array(ps.length * 3), c = new THREE.Color();
    ps.forEach((p, i) => {
      const w = toWorld(p);
      pos[3 * i] = w.x; pos[3 * i + 1] = w.y; pos[3 * i + 2] = w.z;
      c.copy(cool).lerp(warm, rnd());
      const b = 0.3 + rnd() * 0.6;
      col[3 * i] = c.r * b; col[3 * i + 1] = c.g * b; col[3 * i + 2] = c.b * b;
    });
    layer(geom(pos, col), 0.06, { px: 2 }); // ดาวในเมฆเล็กกว่าในดิสก์ (ไม่เป็นเม็ดหยาบตอนไปถึง)
    const s = new THREE.Sprite(keep(new THREE.SpriteMaterial({
      map: puff, color: 0xd9c8b8, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55,
    })));
    const sd = R / 2; // ส่วนเบี่ยงเบนของ cloudPoints
    s.scale.set(sd * 4.5, sd * 3, 1);
    s.position.copy(v3(toWorld(d.pos)));
    scene.add(s);
  }

  // id → ตำแหน่ง (Vector3 คงที่, ไม่สร้างใหม่ทุกเฟรม); ภาพรวม = ใจกลาง
  const at = new Map();
  const ids = [];
  for (const d of dests) {
    at.set(d.id, v3(toWorld(d.pos)));
    if (d.kind !== "region") ids.push(d.id); // จุดชมไม่มีจุด/ไม่รับคลิก (ตำแหน่ง = ดวงอาทิตย์)
  }
  at.set(GALAXY_OV, C0.clone());

  // 9) เนบิวลาสามมิติ (ray march) — วาดเมื่อใหญ่พอบนจอเท่านั้น
  // สร้างเมื่อเข้าใกล้ครั้งแรก (มีหลายสิบแบบ: ไม่ต้องสร้างทั้งหมดตอนเปิดชั้น); sel = วาดเฉพาะตอนถูกเลือก
  let sel = null;
  const lazy = (id, r, make, only = false) => {
    let m = null, px = 0;
    return {
      id, get px() { return px; }, get big() { return px >= NEB_BIG; }, get mesh() { return m?.mesh; }, get mark() { return m?.markR ? m : null; },
      update(cam, h, t) {
        px = only && sel !== id ? 0 : screenPx(r, cam.position.distanceTo(at.get(id)), cam.fov, h);
        if (!m && fadeFor(px) > 0) scene.add((m = make()).root);
        if (!m) return;
        if (only && sel !== id) m.root.visible = false;
        else m.update(cam, h, t);
      },
      tick: (dt) => m?.tick?.(dt),
      dispose: () => m?.dispose(),
    };
  };
  const galAxes = new THREE.Matrix4().makeBasis(GY, GZ, GX); // y ของแบบ = ขั้วเหนือดาราจักร
  const nebs = [];
  const arrive = { dir: galView(GAL_TILT, GAL_SIDE), up: toWorld(galBasis()[2]) }; // ท่ากล้องตอนไปถึงทุกจุดหมายของชั้น
  for (const d of dests) {
    const k = NEBULA[d.id];
    if (k) nebs.push(lazy(d.id, k.r, () => createNebula(d.id, at.get(d.id), k.gal ? { ...k, axes: galAxes } : k, arrive), k.sel));
  }
  // กระจุกดาว ดาวสุดขั้ว ดาวเคราะห์ไกล
  const things = [];
  for (const d of dests) {
    if (CLUSTERS[d.id]) things.push(lazy(d.id, modelR(d.id), () => createCluster(d.id, at.get(d.id))));
    else if (ODDS[d.id]) things.push(lazy(d.id, modelR(d.id), () => createOdd(d.id, at.get(d.id), arrive)));
  }
  const minor = new Set(dests.filter((d) => d.minor).map((d) => d.id));
  // 10) Cygnus X-1: ดาวยักษ์ + หลุมดำ
  const cyg = at.has("cygnus-x-1") ? createCygnus(at.get("cygnus-x-1"), arrive) : null;
  if (cyg) scene.add(cyg.root);

  // 11) ดาวสว่างจริงรอบดวงอาทิตย์ (โหลดทีหลัง) + วงบอกระยะ — จางหายเมื่อถอยไปเห็นทั้งดาราจักร
  const far = new Map(); // id → { i, v }
  let farList = [], farMat = null;
  function setCatalog(list) {
    if (farMat) return;
    farList = list;
    const n = list.length, P = new Float32Array(n * 3), K = new Float32Array(n * 3), S = new Float32Array(n), c = new THREE.Color();
    list.forEach((d, i) => {
      const v = v3(toWorld(d.pos));
      v.toArray(P, i * 3);
      c.setHex(ciColor(d.cat.ci, d.cat.spect)).toArray(K, i * 3);
      S[i] = farSize(d.cat.mag, d.cat.d) * pr;
      far.set(d.id, { i, v });
      at.set(d.id, v);
    });
    const g = geom(P, K);
    g.setAttribute("size", new THREE.BufferAttribute(S, 1));
    farMat = keep(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { map: { value: keep(softDot(GLOW_STOPS)) }, op: { value: 1 } },
      vertexShader: `attribute float size; attribute vec3 color; varying vec3 vC;
        void main() { vC = color; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p;
          gl_PointSize = size * 1.7 * clamp(pow(2400.0 / max(1.0, -p.z), 0.45), 0.45, 2.2); }`,
      fragmentShader: `uniform sampler2D map; uniform float op; varying vec3 vC;
        void main() { gl_FragColor = vec4(vC * texture2D(map, gl_PointCoord).a * op, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    const p = new THREE.Points(g, farMat);
    p.frustumCulled = false;
    p.renderOrder = 2;
    scene.add(p);
    farPts = p;
  }
  let farPts = null, farA = 0, ringA = 0;
  const hi = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: dotTex, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, sizeAttenuation: false })));
  hi.scale.setScalar(0.03); // วงเรืองของดาวที่เลือก
  hi.visible = false;
  scene.add(hi);
  const rings = new THREE.Group();
  const ringMat = keep(new THREE.LineBasicMaterial({ color: BLUE, transparent: true, depthWrite: false }));
  for (const r of RINGS) {
    const pts = Array.from({ length: 180 }, (_, i) => v3(toWorld(ringPoint(r, i * 2))));
    rings.add(new THREE.LineLoop(keep(new THREE.BufferGeometry().setFromPoints(pts)), ringMat));
  }
  scene.add(rings);
  const ringAt = new Map(RING_LABELS.map((d) => [d.id, v3(toWorld(d.pos))]));
  // จุดของจุดหมายหายไปเมื่อภาพสามมิติของมันใหญ่พอแล้ว
  const models = [...nebs, ...things, ...(cyg ? [Object.assign(cyg, { id: "cygnus-x-1" })] : [])];
  const modelOf = new Map(models.map((m) => [m.id, m]));
  function dimMarks() {
    const a = marks.geometry.attributes.color;
    for (const m of models) {
      const i = ids.indexOf(m.id), v = (1 - fadeFor(m.px)) * (minor.has(m.id) && m.id !== sel ? MINOR_A : 1);
      if (i < 0) continue; // โครงสร้างใหญ่ไม่มีจุด
      if (Math.abs(a.getW(i) - v) > 0.01) { a.setW(i, v); a.needsUpdate = true; }
    }
  }
  // ต่อเฟรม: จางตามระยะกล้องถึงดวงอาทิตย์; เนบิวลา/หลุมดำใหญ่บนจอ = ไม่มีวงพาดหน้า
  function fadeFar() {
    farA = farFade(camera.position.length());
    const big = Math.max(0, ...models.map((m) => m.px));
    ringA = farA * (1 - Math.min(1, Math.max(0, (big - 20) / 60)));
    rings.visible = ringA > 0;
    ringMat.opacity = RING_A * ringA;
    if (farPts) { farPts.visible = farA > 0; farMat.uniforms.op.value = farA; }
  }
  const pickFar = (x, y) => {
    if (farA < 0.5) return null;
    const i = nearestPx(farList.map((d, i) => ({ i, ...rig.project(far.get(d.id).v, 0) })), x, y, 7);
    return i >= 0 ? farList[i].id : null;
  };

  // จุดขนาดคงที่บนจอ (จุดหมาย/ดวงอาทิตย์) — เหมือนเดิม
  function marker(pts, hex, px, order) {
    const pos = new Float32Array(pts.length * 3), col = new Float32Array(pts.length * 4), c = new THREE.Color(hex);
    pts.forEach((p, i) => {
      const w = toWorld(p);
      pos[i * 3] = w.x; pos[i * 3 + 1] = w.y; pos[i * 3 + 2] = w.z;
      col.set([c.r, c.g, c.b, 1], i * 4); // ช่องที่สี่ = ความทึบของจุด
    });
    const m = keep(new THREE.PointsMaterial({ size: px, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false, map: dotTex }));
    const p = new THREE.Points(geom(pos, col), m);
    p.renderOrder = order;
    scene.add(p);
    return p;
  }
  // จุดหมาย: จุดสี ink วาดทับทุกชั้น; ดวงอาทิตย์ "you are here"
  const marks = marker(dests.filter((d) => d.kind !== "region").map((d) => d.pos), INK, 6, 4);
  marker([{ x: 0, y: 0, z: 0 }], BLUE, 8, 5);

  const SUN = new THREE.Vector3();
  const posV = (id) => at.get(id) ?? SUN; // ไม่รู้จัก = ดวงอาทิตย์ (เหมือนชั้นดาว)
  const pos = (id) => {
    const p = posV(id);
    return { x: p.x, y: p.y, z: p.z };
  };
  const follow = (id, dt) => rig.track(posV(id), dt);

  const OFF = { x: 0, y: 0, r: 0, front: false };
  // HOME = ป้าย "You are here" ที่ดวงอาทิตย์ (ไม่ใช่จุดหมายของชั้นนี้ จึงไม่อยู่ใน ids/pick)
  function project(id) {
    if (id === HOME) return rig.project(SUN, 0);
    if (ringAt.has(id)) return ringA > 0.3 ? rig.project(ringAt.get(id), 0) : OFF;
    if (far.has(id) && farA < 0.5) return OFF;
    if (cyg && id === "cygnus-x-1" && cyg.px > 60) return rig.project(cyg.hole, 0.35 * CYGNUS.r); // ป้ายชี้หลุมดำ ไม่ใช่กลางธาร
    if (minor.has(id) && id !== sel && camera.position.distanceTo(at.get(id)) > MINOR_LY) return OFF;
    const m = modelOf.get(id), big = m && m.px > 12 && m.px < 0.32 * rig.h; // เห็นทั้งก้อน: ป้ายอยู่ข้างวัตถุ ไม่ทับกลาง
    if (big && m.mark) return rig.project(m.mark.mark, m.mark.markR);
    return at.has(id) ? rig.project(at.get(id), big ? (NEBULA[id]?.r ?? modelR(id)) * 0.9 : 0) : OFF;
  }

  // คลิก: ไม่มี mesh → จุดที่ใกล้สุดบนจอ (14 px)
  const pick = (x, y, far) => rig.pick(x, y, [], ids, project, undefined, far) ?? pickFar(x, y);

  // จุดที่เลือกเป็นสี --blue
  const cAttr = marks.geometry.attributes.color;
  const ink = new THREE.Color(INK), blue = new THREE.Color(BLUE);
  function setSelected(id) {
    sel = id;
    ids.forEach((x, i) => {
      const c = x === id ? blue : ink;
      cAttr.setXYZ(i, c.r, c.g, c.b); // ไม่แตะความทึบ
    });
    cAttr.needsUpdate = true;
    const s = far.get(id);
    hi.visible = !!s;
    if (s) { hi.position.copy(s.v); hi.material.color.setHex(ciColor(farList[s.i].cat.ci, farList[s.i].cat.spect)); }
  }

  // bloom: สร้างเมื่อใช้ครั้งแรก; ขนาดตาม resize × bloomRes
  let comp = null, bloom = null, out = null;
  function ensureComp() {
    if (comp) return;
    comp = new EffectComposer(renderer);
    comp.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(rig.w, rig.h), ...BLOOM);
    comp.addPass(bloom);
    out = new OutputPass();
    comp.addPass(out);
    sizeComp();
  }
  function sizeComp() {
    if (!comp) return;
    comp.setSize(rig.w, rig.h);
    const k = pr * T.bloomRes;
    bloom.setSize(Math.max(1, Math.round(rig.w * k)), Math.max(1, Math.round(rig.h * k)));
  }
  if (T.bloom) ensureComp();

  function resize(w, h) {
    rig.resize(w, h);
    sizeComp();
  }

  // ระดับคุณภาพ: bloomRes, bloom, stars (สร้างดิสก์ใหม่เมื่อจำนวนดาวเปลี่ยน; รูปแขนไม่เปลี่ยน)
  function setTier(t) {
    const prev = T;
    T = { ...T, ...t };
    if (T.stars !== prev.stars) buildDisc(T.stars);
    if (T.bloom) ensureComp();
    else if (comp) { // ปิด bloom: คืน render target (สร้างใหม่เมื่อเปิดอีก)
      bloom.dispose(); out.dispose(); comp.dispose();
      comp = bloom = out = null;
    }
    if (T.bloomRes !== prev.bloomRes) sizeComp();
  }

  // ดิสก์ไม่หมุนเอง (แขนต้องผ่านดวงอาทิตย์ตลอด) — กล้องหมุนช้า ๆ ผ่าน rest()
  function spin(dt) { cyg?.tick(dt); for (const t of things) t.tick(dt); }

  const clouds = createCloudPass(renderer, scene, camera);

  let shown = true;
  // ซูมใกล้ใจกลาง: หรี่ sprite แสงนวลและดาวใจกลาง (คำนวณระยะเดียวต่อเฟรม)
  function nearDim() {
    const d = camera.position.distanceTo(C0);
    const k = Math.min(1, Math.max(0, (d - NEAR[0]) / (NEAR[1] - NEAR[0])));
    glow.material.opacity = 0.2 + 0.6 * k;
    bulge.opacity = BULGE_A * (0.4 + 0.6 * k);
    const v = veil(camera.position.distanceTo(controls.target));
    hazeM.opacity = HAZE_A * v;
    dustM.opacity = DUST_A * v;
    plane.material.opacity = v;
  }

  function render() {
    if (!shown) return;
    nearDim();
    for (const n of nebs) n.update(camera, rig.h, T);
    for (const t of things) t.update(camera, rig.h);
    cyg?.update(camera, rig.h);
    fadeFar();
    dimMarks();
    clouds.render(nebs, rig.w * pr, rig.h * pr, T.nebScale);
    if (T.bloom && comp) comp.render();
    else renderer.render(scene, camera);
  }

  // ครอสเฟด: ฉากนี้ใช้ canvas ของตัวเอง → ซ้อน canvas แล้วปรับความทึบ
  function setVisible(v) {
    shown = !!v;
    canvas.style.visibility = shown ? "" : "hidden";
  }
  const setOpacity = (a) => { canvas.style.opacity = String(Math.min(1, Math.max(0, a))); };

  // รัศมี (ly) ที่ควรเห็นในกรอบเมื่อไปถึง id
  const extent = (id) => (!at.has(id) ? 0 : isCatId(id) ? FRAME_CAT : NEBULA[id] ? NEBULA[id].r * NEB_FRAME : modelR(id) ? modelR(id) * MODEL_FRAME(id) : FRAME[id] ?? FRAME_DEF);

  function dispose() {
    controls.dispose();
    for (const x of disposables) x.dispose?.();
    for (const n of [...nebs, ...things]) n.dispose();
    cyg?.dispose();
    clouds.dispose();
    for (const g of discGeo) g.dispose();
    if (comp) { bloom.dispose(); out.dispose(); comp.dispose(); } // คืน render target ของ bloom
    renderer.dispose();
    if (!renderer.getContext().isContextLost()) renderer.forceContextLoss(); // คืนบริบท WebGL ทันที (มีหลายฉาก)
  }

  return {
    camera, controls, renderer, ids,
    get fov() { return camera.fov; },
    setDate() {}, setScale() {}, pos, place, rest, follow, pose, resize, setShift, project, pick, setSelected, spin, render, dispose, setUp,
    setVisible, setOpacity, extent, setTier, setCatalog,
    get nebBig() { return nebs.some((n) => n.big); }, // มีเนบิวลาใหญ่บนจอ
    get tier() { return { ...T }; },
    get size() { return { w: rig.w, h: rig.h }; },
  };
}
