// วางเส้นทาง warp ของกล้อง — คณิตล้วน หน่วย AU
// Pose = { target:{x,y,z}, dist }, Plan = { from, to, duration, peak, fade }
// poseAt คืน { target, dist, fade } ใหม่ทุกครั้ง; fade = 0 เมื่อ plan.fade เป็น false

const REDUCED_S = 0.6;

const easeInOutCubic = (t) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const lerp = (a, b, k) => a + (b - a) * k;
const cp = (p) => ({ x: p.x, y: p.y, z: p.z });
const cpose = (p) => ({ target: cp(p.target), dist: p.dist });

// ระยะทาง (AU) -> วินาที ยิ่งไกลยิ่งนาน 2..4 วิ (0.003 AU = 2s, 30 AU = 4s)
export function warpDuration(distanceAU, reduced) {
  if (reduced) return REDUCED_S;
  const d = Number.isFinite(distanceAU) && distanceAU > 0 ? distanceAU : 0;
  const s = 2 + 0.5 * Math.log10(Math.max(d, 1e-4) / 0.003);
  return Math.min(4, Math.max(2, s));
}

export function planWarp(from, to, opts = {}) {
  const reduced = !!opts.reduced;
  const dx = to.target.x - from.target.x;
  const dy = to.target.y - from.target.y;
  const dz = to.target.z - from.target.z;
  const d = Math.hypot(dx, dy, dz);
  const peak = Math.max(from.dist, to.dist, d * 1.4);
  return {
    from: cpose(from),
    to: cpose(to),
    duration: warpDuration(d, reduced),
    peak,
    fade: reduced,
  };
}

export function poseAt(plan, t) {
  const { from, to, duration, peak } = plan;
  const u = Number.isFinite(t) && duration > 0 ? Math.min(1, Math.max(0, t / duration)) : 0;

  // โหมดลดการเคลื่อนไหว: ตัดภาพตอน 50% ระหว่าง fade
  if (plan.fade) {
    const p = u < 0.5 ? from : to;
    return { target: cp(p.target), dist: p.dist, fade: 1 - Math.abs(2 * u - 1) };
  }

  // ปลายทางตรงเป๊ะ ไม่มีเศษทศนิยม
  if (u >= 1) return { target: cp(to.target), dist: to.dist, fade: 0 };
  let target, dist;
  if (u < 0.3) {
    target = cp(from.target);
    dist = lerp(from.dist, peak, easeInOutCubic(u / 0.3));
  } else if (u < 0.7) {
    const k = easeInOutCubic((u - 0.3) / 0.4);
    target = {
      x: lerp(from.target.x, to.target.x, k),
      y: lerp(from.target.y, to.target.y, k),
      z: lerp(from.target.z, to.target.z, k),
    };
    dist = peak;
  } else {
    target = cp(to.target);
    dist = lerp(peak, to.dist, easeInOutCubic((u - 0.7) / 0.3));
  }
  return { target, dist, fade: 0 };
}

// ข้าม warp ไปท่าสุดท้ายเลย
export function skipWarp(plan) {
  return cpose(plan.to);
}
