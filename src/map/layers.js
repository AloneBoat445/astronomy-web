// ชั้นของแผนที่ (solar = AU, stars/galaxy = ly, group/cosmos = ล้านปีแสง) — คณิตล้วน ไม่มี Three.js
// ดวงอาทิตย์เป็นจุดกำเนิดของทุกชั้น
import { planWarp, poseAt, warpDuration } from "./warp.js";
import { AU_PER_LY, AU_KM, LY_KM } from "./units.js";
import { bodyPos } from "./bodies.js";

export const LAYERS = {
  solar: { unit: "AU", extent: 50 },
  stars: { unit: "ly", extent: 100 },
  galaxy: { unit: "ly", extent: 60000 },
  group: { unit: "Mly", extent: 4 },
  cosmos: { unit: "Mly", extent: 300 },
};

// ลำดับชั้นจากในสุดไปนอกสุด
export const ORDER = ["solar", "stars", "galaxy", "group", "cosmos"];
// ระยะส่งต่อระหว่างชั้นที่ติดกัน (หน่วยของชั้นใน): 2,000 AU, 2,000 ly, 400,000 ly, 20 ล้านปีแสง
const HAND = { "solar|stars": 2000, "stars|galaxy": 2000, "galaxy|group": 400000, "group|cosmos": 20 };
const PER_AU = { AU: 1, ly: AU_PER_LY, Mly: AU_PER_LY * 1e6 }; // หนึ่งหน่วย = กี่ AU

const LEG_S = 1.2; // วินาทีต่อชั้นที่ข้าม
const MAX_S = 7;
const REDUCED_S = 0.8;
const FADE_S = 0.4; // ช่วงครอสเฟดรอบจุดส่งต่อ
const SUN = { x: 0, y: 0, z: 0 };
const FLOOR = { solar: 1e-7, stars: 1e-12, galaxy: 1e-9, group: 1e-6, cosmos: 1e-5 };
const FAR = { solar: 500, stars: 1000, galaxy: 1e7, group: 200, cosmos: 1e4 };

// แปลงระยะกล้องข้ามหน่วย (หน่วยเดียวกัน = 1:1)
export function toLayer(dist, from, to) {
  const a = LAYERS[from].unit, b = LAYERS[to].unit;
  if (a === b) return dist;
  if (a === "AU" && b === "ly") return dist / AU_PER_LY;
  return dist * (PER_AU[a] / PER_AU[b]);
}

// ระยะส่งต่อระหว่างชั้น a|b แปลงเป็นหน่วยของชั้น layer
function handDist(a, b, layer) {
  const [inner, outer] = ORDER.indexOf(a) < ORDER.indexOf(b) ? [a, b] : [b, a];
  return toLayer(HAND[`${inner}|${outer}`], inner, layer);
}

// ชั้นที่ผ่านจาก a ไป b ตามลำดับ (รวมปลายทั้งสอง)
function path(a, b) {
  const i = ORDER.indexOf(a), j = ORDER.indexOf(b);
  if (i < 0 || j < 0) throw new Error(`unknown layer: ${i < 0 ? a : b}`);
  const s = ORDER.slice(Math.min(i, j), Math.max(i, j) + 1);
  return i <= j ? s : s.reverse();
}

const still = (p, dur) => {
  const pl = planWarp(p, p);
  pl.duration = dur;
  return pl;
};

// leg = ขาเดียวในชั้นเดียว; เวลา = 1.2 วิ + เวลาแพน (0..2 วิ)
function leg(layer, from, to) {
  const plan = planWarp(from, to);
  const dx = to.target.x - from.target.x;
  const dy = to.target.y - from.target.y;
  const dz = to.target.z - from.target.z;
  const panAU = toLayer(Math.hypot(dx, dy, dz), layer, "solar");
  // ขาฝั่งจุดส่งต่อที่แพนมองไม่เห็น (peak = ระยะปลายข้างหนึ่ง): ซูมต่อเนื่องทั้งขา ไม่มีช่วงค้าง
  plan.flat = plan.peak === Math.max(from.dist, to.dist);
  plan.duration = plan.flat ? LEG_S : LEG_S + (warpDuration(panAU, false) - 2);
  return { layer, plan };
}

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const cp = (p) => ({ x: p.x, y: p.y, z: p.z });
const mix = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k });
const logLerp = (a, b, k) => a * Math.pow(b / a, k); // ระยะไล่แบบ log: หลายหลักทศนิยมก็ลื่น

// ท่ากล้องในขาเดียวของ warp ข้ามชั้น: จังหวะเดียวกับ poseAt แต่ระยะไล่ใน log
// ขา flat: ระยะ log ทั้งขา, เป้าเลื่อนตามสัดส่วนระยะจริง (ใกล้ ๆ ยังเล็งวัตถุเดิม ไกลแล้วค่อยหันไปดวงอาทิตย์)
function legPose(plan, t) {
  const { from, to, duration, peak } = plan;
  const u = duration > 0 ? Math.min(1, Math.max(0, t / duration)) : 1;
  if (u <= 0) return { target: cp(from.target), dist: from.dist };
  if (u >= 1) return { target: cp(to.target), dist: to.dist };
  if (plan.flat) {
    const dist = logLerp(from.dist, to.dist, ease(u));
    const span = to.dist - from.dist;
    const k = span ? (dist - from.dist) / span : ease(u);
    return { target: mix(from.target, to.target, k), dist };
  }
  if (u < 0.3) return { target: cp(from.target), dist: logLerp(from.dist, peak, ease(u / 0.3)) };
  if (u < 0.7) return { target: mix(from.target, to.target, ease((u - 0.3) / 0.4)), dist: peak };
  return { target: cp(to.target), dist: logLerp(peak, to.dist, ease((u - 0.7) / 0.3)) };
}

// warp ข้ามชั้น: ขาละชั้นตามลำดับ ส่งต่อที่ดวงอาทิตย์; handoffs = เวลาส่งต่อแต่ละจุด
export function planCross(fromPose, fromLayer, toPose, toLayer_, opts = {}) {
  const reduced = !!opts.reduced;
  if (fromLayer === toLayer_) {
    const plan = planWarp(fromPose, toPose, { reduced });
    return { legs: [{ layer: fromLayer, plan }], handoffs: [], fadeAt: null, duration: plan.duration, reduced };
  }
  if (reduced) {
    // เฟดครั้งเดียวระหว่างชั้นปลายทั้งสอง ไม่ผ่านชั้นกลาง สลับชั้นตอนกึ่งกลาง
    const h = REDUCED_S / 2;
    return {
      legs: [
        { layer: fromLayer, plan: still(fromPose, h) },
        { layer: toLayer_, plan: still(toPose, h) },
      ],
      handoffs: [h],
      fadeAt: h,
      duration: REDUCED_S,
      reduced,
    };
  }
  const p = path(fromLayer, toLayer_);
  const last = p.length - 1;
  const legs = p.map((layer, i) => {
    const a = i === 0 ? fromPose : { target: { ...SUN }, dist: handDist(p[i - 1], layer, layer) };
    const b = i === last ? toPose : { target: { ...SUN }, dist: handDist(layer, p[i + 1], layer) };
    return leg(layer, a, b);
  });
  const raw = legs.reduce((s, l) => s + l.plan.duration, 0);
  if (raw > MAX_S) {
    const k = MAX_S / raw;
    for (const l of legs) l.plan.duration *= k;
  }
  const handoffs = [];
  let duration = 0;
  legs.forEach((l, i) => {
    duration += l.plan.duration;
    if (i < last) handoffs.push(duration);
  });
  return { legs, handoffs, fadeAt: handoffs[0] ?? null, duration, reduced };
}

// ขาที่เวลา tt อยู่ (นับจุดส่งต่อที่ผ่านแล้ว)
function legAt(cross, tt) {
  const h = cross.handoffs;
  let i = 0;
  while (i < h.length && tt >= h[i]) i++;
  return i;
}

// ครึ่งความกว้างหน้าต่างเฟดของจุดส่งต่อ j: ไม่เกินครึ่งขากลาง (เฟดสองจุดไม่ซ้อนกัน)
function win(cross, j) {
  const { legs } = cross;
  let w = FADE_S;
  if (j > 0) w = Math.min(w, legs[j].plan.duration / 2);
  if (j + 1 < legs.length - 1) w = Math.min(w, legs[j + 1].plan.duration / 2);
  return w;
}

export function crossPoseAt(cross, t) {
  const { legs, duration } = cross;
  const tt = Number.isFinite(t) ? Math.min(duration, Math.max(0, t)) : 0;
  if (legs.length === 1) {
    const p = poseAt(legs[0].plan, tt);
    return { layer: legs[0].layer, target: p.target, dist: p.dist, fade: p.fade };
  }
  const H = cross.handoffs;
  const i = legAt(cross, tt);
  const l = legs[i];
  const lt = i ? tt - H[i - 1] : tt;
  const p = cross.reduced ? poseAt(l.plan, lt) : legPose(l.plan, lt); // ลดการเคลื่อนไหว: ขานิ่งเหมือนเดิม
  let fade = 0;
  if (cross.reduced) fade = 1 - Math.abs((2 * tt) / duration - 1);
  else {
    if (i > 0) fade = Math.max(fade, 1 - (tt - H[i - 1]) / win(cross, i - 1)); // หลังจุดส่งต่อ
    if (i < legs.length - 1) fade = Math.max(fade, 1 - (H[i] - tt) / win(cross, i)); // ก่อนจุดส่งต่อ
  }
  return { layer: l.layer, target: p.target, dist: p.dist, fade };
}

// ระยะตัดภาพของกล้องตามชั้น
export function clipFor(dist, layer) {
  return {
    near: Math.max(FLOOR[layer], dist * 0.01),
    far: Math.max(FAR[layer], dist * 1e5),
  };
}

const clampT = (cross, t) => (Number.isFinite(t) ? Math.min(cross.duration, Math.max(0, t)) : 0);

// สองชั้นที่กำลังครอสเฟด (a → b) และน้ำหนักของ b; นอกช่วงเฟด a === b, m = 1
// ลดการเคลื่อนไหว = ตัดตอนกึ่งกลาง (จอมืดพอดี) ไม่มีการผสมชั้น
export function blendAt(cross, t) {
  const { legs } = cross;
  const tt = clampT(cross, t);
  const i = legAt(cross, tt);
  const here = legs[i].layer;
  const one = { a: here, b: here, m: 1 };
  if (legs.length === 1 || cross.reduced) return one;
  const H = cross.handoffs;
  if (i > 0) {
    const f = 1 - (tt - H[i - 1]) / win(cross, i - 1);
    if (f > 0) return { a: legs[i - 1].layer, b: here, m: 1 - f / 2 };
  }
  if (i < legs.length - 1) {
    const f = 1 - (H[i] - tt) / win(cross, i);
    if (f > 0) return { a: here, b: legs[i + 1].layer, m: f / 2 };
  }
  return one;
}

// ความทึบของแต่ละ canvas จาก blendAt: canvas ซ้อนตาม ORDER (ชั้นนอกอยู่บน) และทึบทั้งคู่
// → ชั้นล่างทึบ 1, ชั้นบนใช้น้ำหนักของตัวเอง; ไม่อยู่ในเฟด = เห็นชั้นเดียว
export function canvasAlpha({ a, b, m }) {
  const out = Object.fromEntries(ORDER.map((L) => [L, 0]));
  if (a === b) {
    out[a] = 1;
    return out;
  }
  const [lo, hi] = ORDER.indexOf(a) < ORDER.indexOf(b) ? [a, b] : [b, a];
  out[hi] = hi === b ? m : 1 - m;
  out[lo] = out[hi] >= 1 ? 0 : 1; // ชั้นบนทึบเต็ม = ไม่ต้องวาดชั้นล่าง
  return out;
}

// น้ำหนักของชั้นปลายทาง: 0 → 0.5 (จุดส่งต่อสุดท้าย) → 1; ลดการเคลื่อนไหว = ตัดตอนกึ่งกลาง
export function mixAt(cross, t) {
  const { legs } = cross;
  const end = legs[legs.length - 1].layer;
  const { a, b, m } = blendAt(cross, t);
  if (b !== end) return 0;
  return a === b ? 1 : m;
}

// ท่ากล้อง (เป้า + ระยะ) ในอีกชั้น: ดวงอาทิตย์เป็นจุดกำเนิดของทุกชั้น
export function convertPose(p, from, to) {
  const k = toLayer(1, from, to);
  return { target: { x: p.target.x * k, y: p.target.y * k, z: p.target.z * k }, dist: p.dist * k };
}

const KM = { solar: AU_KM, stars: LY_KM, galaxy: LY_KM, group: LY_KM * 1e6, cosmos: LY_KM * 1e6 };
const d3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

// ส่วนของทางที่เป้าเลื่อนไปแล้ว (0..1) นับเป็นกม.จริงของทุกขา
export function crossDone(cross, t) {
  const tt = clampT(cross, t);
  if (cross.reduced && cross.legs.length > 1) return tt >= cross.fadeAt ? 1 : 0; // ขานิ่ง: ตัดตอนจอมืด
  const spans = cross.legs.map((l) => d3(l.plan.from.target, l.plan.to.target) * KM[l.layer]);
  const total = spans.reduce((a, b) => a + b, 0);
  if (!(total > 0)) return 1;
  const i = legAt(cross, tt);
  const leg = cross.legs[i];
  const p = crossPoseAt(cross, tt);
  const done = spans.slice(0, i).reduce((a, b) => a + b, 0) +
    Math.min(spans[i], d3(p.target, leg.plan.from.target) * KM[leg.layer]);
  return Math.min(1, done / total);
}

const O = () => ({ x: 0, y: 0, z: 0 });
// ตำแหน่งจริง (กม., กรอบ ecliptic) ของจุดหมาย: ดาว = ระยะจริง (ดาวขอบก็ด้วย), ดาวเคราะห์นอกระบบ = ดาวแม่
// ชั้น galaxy: pos (ly) + distanceLy อยู่บนตัวจุดหมายเอง
// ท่ากล้อง (พิกัด Three ของชั้น layer) → ตำแหน่งจริง (กม., กรอบเดียวกับ realKm)
// ดวงอาทิตย์เป็นจุดกำเนิดของทุกชั้น จึงคูณหน่วยตรง ๆ ได้; กลับด้าน toWorld: (x, y, z) → (x, −z, y)
export function srcKm(pose, layer) {
  const t = pose.target, k = KM[layer];
  return { x: t.x * k, y: -t.z * k, z: t.y * k };
}

export function realKm(dest, date) {
  if (!dest || dest.kind === "anchor" || dest.kind === "region") return O(); // จุดชม/บริเวณที่เราอยู่ข้างใน
  if (dest.layer !== "solar" && LAYERS[dest.layer]) {
    const s = dest.layer === "stars" ? dest.system ?? dest : dest; // ดาวแคตตาล็อกมี pos/distanceLy เอง
    const p = s.pos, r = Math.hypot(p.x, p.y, p.z);
    const k = r > 0 ? (s.distanceLy * LY_KM) / r : 0;
    return { x: p.x * k, y: p.y * k, z: p.z * k };
  }
  const p = bodyPos(dest.id, date);
  return p ? { x: p.x * AU_KM, y: p.y * AU_KM, z: p.z * AU_KM } : O();
}
