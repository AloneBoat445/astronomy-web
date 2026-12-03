// ชั้นของแผนที่ (solar = AU, stars = ly) — คณิตล้วน ไม่มี Three.js
import { planWarp, poseAt, warpDuration } from "./warp.js";
import { AU_PER_LY } from "./units.js";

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
  plan.duration = LEG_S + (warpDuration(panAU, false) - 2);
  return { layer, plan };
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
  const p = poseAt(l.plan, second ? tt - d1 : tt);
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
