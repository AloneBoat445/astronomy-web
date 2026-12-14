// หลุมดำ Sagittarius A* — คณิตล้วน (ไม่ใช้ Three / DOM)
// หน่วยระยะกล้อง = AU; Rs = รัศมี Schwarzschild (M ≈ 4.15 ล้านดวงอาทิตย์, GRAVITY 2019)
export const RS_AU = 0.082;
export const BH_MIN = 0.5; // ใกล้สุด (AU)
export const BH_MAX = 6; // ไกลสุด (AU) — ซูมออกต่อที่นี่ = ออกจากหลุมดำ
export const BH_START = 2.4; // ระยะเริ่ม (≈ 30 Rs)
export const BH_EL = 0.42; // มุมเงยกล้อง (เรเดียน)

const EPS = 1e-6;

// AU → หน่วย Rs
export const auToRs = (au) => au / RS_AU;

// ซูมหนึ่งก้าว: "in" เข้าใกล้, "out" ถอยออก; บีบในช่วง [BH_MIN, BH_MAX] เสมอ
export function zoomBh(dist, dir, k = 1.15) {
  const d = dir === "in" ? dist / k : dir === "out" ? dist * k : dist;
  return Math.min(BH_MAX, Math.max(BH_MIN, d));
}

// ถึงขอบหรือยัง: เฉพาะซูมออกที่ BH_MAX (ซูมเข้าไม่ออกจากหลุมดำ)
export const atBhEdge = (dist, dir) => dir === "out" && dist >= BH_MAX - EPS;

// ใส่ `#define SGR 1` ต่อจากบรรทัด #version เมื่อ mode === "sgr"; โหมดอื่นคืน src เดิม
export function withMode(src, mode) {
  if (mode !== "sgr") return src;
  const nl = src.indexOf("\n");
  if (!src.startsWith("#version") || nl < 0) return "#define SGR 1\n" + src;
  const cr = src[nl - 1] === "\r" ? "\r" : "";
  return src.slice(0, nl + 1) + "#define SGR 1" + cr + "\n" + src.slice(nl + 1);
}

// ดาว S รอบหลุมดำ (ภาพประกอบ ไม่ใช่ตามจริง): a = กึ่งแกนยาว (หน่วย Rs), e, inc/node (rad), w = ความเร็วเชิงมุม/วินาที, p = เฟสเริ่ม
export const S_STARS = [
  { n: "S2", a: 55, e: 0.5, inc: 1.1, node: 0.4, w: 0.09, p: 0.3 },
  { n: "S14", a: 70, e: 0.3, inc: 0.4, node: 2.2, w: 0.06, p: 2.1 },
  { n: "S29", a: 42, e: 0.4, inc: 1.6, node: 4.0, w: 0.11, p: 4.0 },
  { n: "S62", a: 85, e: 0.2, inc: 0.8, node: 5.1, w: 0.05, p: 5.3 },
];

// ตำแหน่งดาว S ที่เวลา t (วินาที) → เขียนลง out {x,y,z} แล้วคืน out
export function sStarPos(o, t, out) {
  const M = o.p + t * o.w;
  const r = o.a * (1 - o.e * Math.cos(M));
  const x = r * Math.cos(M), z = r * Math.sin(M);
  const y1 = z * Math.sin(o.inc), z1 = z * Math.cos(o.inc);
  out.x = x * Math.cos(o.node) - z1 * Math.sin(o.node);
  out.y = y1;
  out.z = x * Math.sin(o.node) + z1 * Math.cos(o.node);
  return out;
}
