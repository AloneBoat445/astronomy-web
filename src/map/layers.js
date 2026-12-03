// ชั้นของแผนที่ (solar = AU, stars = ly) — คณิตล้วน ไม่มี Three.js
import { planWarp, poseAt, warpDuration } from "./warp.js";
import { AU_PER_LY, AU_KM, LY_KM } from "./units.js";
import { bodyPos } from "./bodies.js";

export const LAYERS = {
  solar: { unit: "AU", extent: 50 },
  stars: { unit: "ly", extent: 100 },
};

const LEG_S = 1.2; // วินาทีต่อชั้นที่ข้าม
const MAX_S = 7;
const REDUCED_S = 0.8;
const FADE_S = 0.4; // ช่วงครอสเฟดรอบจุดส่งต่อ
const SUN = { x: 0, y: 0, z: 0 };
const FLOOR = { solar: 1e-7, stars: 1e-12 };
const FAR = { solar: 500, stars: 1000 };

// แปลงระยะกล้องข้ามหน่วย
export function toLayer(dist, from, to) {
  if (from === to) return dist;
  return from === "solar" ? dist / AU_PER_LY : dist * AU_PER_LY;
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

export function planCross(fromPose, fromLayer, toPose, toLayer_, opts = {}) {
  const reduced = !!opts.reduced;
  if (fromLayer === toLayer_) {
    const plan = planWarp(fromPose, toPose, { reduced });
    return { legs: [{ layer: fromLayer, plan }], fadeAt: null, duration: plan.duration, reduced };
  }
  if (reduced) {
    // เฟดครั้งเดียว สลับชั้นตอนกึ่งกลาง
    const h = REDUCED_S / 2;
    return {
      legs: [
        { layer: fromLayer, plan: still(fromPose, h) },
        { layer: toLayer_, plan: still(toPose, h) },
      ],
      fadeAt: h,
      duration: REDUCED_S,
      reduced,
    };
  }
  const hand = LAYERS.solar.extent * 40; // AU
  const h1 = toLayer(hand, "solar", fromLayer);
  const h2 = toLayer(hand, "solar", toLayer_);
  const l1 = leg(fromLayer, fromPose, { target: { ...SUN }, dist: h1 });
  const l2 = leg(toLayer_, { target: { ...SUN }, dist: h2 }, toPose);
  const raw = l1.plan.duration + l2.plan.duration;
  if (raw > MAX_S) {
    const k = MAX_S / raw;
    l1.plan.duration *= k;
    l2.plan.duration *= k;
  }
  const d1 = l1.plan.duration;
  return { legs: [l1, l2], fadeAt: d1, duration: d1 + l2.plan.duration, reduced };
}

export function crossPoseAt(cross, t) {
  const { legs, duration } = cross;
  const tt = Number.isFinite(t) ? Math.min(duration, Math.max(0, t)) : 0;
  if (legs.length === 1) {
    const p = poseAt(legs[0].plan, tt);
    return { layer: legs[0].layer, target: p.target, dist: p.dist, fade: p.fade };
  }
  const d1 = cross.fadeAt;
  const second = tt >= d1;
  const l = second ? legs[1] : legs[0];
  const lt = second ? tt - d1 : tt;
  const p = cross.reduced ? poseAt(l.plan, lt) : legPose(l.plan, lt); // ลดการเคลื่อนไหว: ขานิ่งเหมือนเดิม
  let fade;
  if (cross.reduced) fade = 1 - Math.abs((2 * tt) / duration - 1);
  else if (second) fade = Math.max(0, 1 - (tt - d1) / FADE_S);
  else fade = Math.max(0, 1 - (d1 - tt) / FADE_S);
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

// น้ำหนักของชั้นปลายทางตอนครอสเฟด: 0 → 0.5 (จุดส่งต่อ) → 1; ลดการเคลื่อนไหว = ตัดตอนกึ่งกลาง
export function mixAt(cross, t) {
  if (cross.legs.length === 1) return 1;
  const tt = clampT(cross, t);
  const after = tt >= cross.fadeAt;
  if (cross.reduced) return after ? 1 : 0;
  const { fade } = crossPoseAt(cross, tt);
  return after ? 1 - fade / 2 : fade / 2;
}

// ท่ากล้อง (เป้า + ระยะ) ในอีกชั้น: ดวงอาทิตย์เป็นจุดกำเนิดของทั้งสองชั้น
export function convertPose(p, from, to) {
  const k = toLayer(1, from, to);
  return { target: { x: p.target.x * k, y: p.target.y * k, z: p.target.z * k }, dist: p.dist * k };
}

const KM = { solar: AU_KM, stars: LY_KM };
const d3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

// ส่วนของทางที่เป้าเลื่อนไปแล้ว (0..1) นับเป็นกม.จริงของทุกขา
export function crossDone(cross, t) {
  const tt = clampT(cross, t);
  if (cross.reduced && cross.legs.length > 1) return tt >= cross.fadeAt ? 1 : 0; // ขานิ่ง: ตัดตอนจอมืด
  const spans = cross.legs.map((l) => d3(l.plan.from.target, l.plan.to.target) * KM[l.layer]);
  const total = spans.reduce((a, b) => a + b, 0);
  if (!(total > 0)) return 1;
  const i = cross.legs.length > 1 && tt >= cross.fadeAt ? 1 : 0;
  const leg = cross.legs[i];
  const p = crossPoseAt(cross, tt);
  const done = spans.slice(0, i).reduce((a, b) => a + b, 0) +
    Math.min(spans[i], d3(p.target, leg.plan.from.target) * KM[leg.layer]);
  return Math.min(1, done / total);
}

const O = () => ({ x: 0, y: 0, z: 0 });
// ตำแหน่งจริง (กม., กรอบ ecliptic) ของจุดหมาย: ดาว = ระยะจริง (ดาวขอบก็ด้วย), ดาวเคราะห์นอกระบบ = ดาวแม่
export function realKm(dest, date) {
  if (!dest || dest.kind === "anchor") return O();
  if (dest.layer === "stars") {
    const p = dest.system.pos, r = Math.hypot(p.x, p.y, p.z);
    const k = r > 0 ? (dest.system.distanceLy * LY_KM) / r : 0;
    return { x: p.x * k, y: p.y * k, z: p.z * k };
  }
  const p = bodyPos(dest.id, date);
  return p ? { x: p.x * AU_KM, y: p.y * AU_KM, z: p.z * AU_KM } : O();
}
