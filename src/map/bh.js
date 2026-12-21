// หลุมดำ Sagittarius A* — คณิตล้วน (ไม่ใช้ Three / DOM)
// หน่วยระยะกล้อง = AU; Rs = รัศมี Schwarzschild (M ≈ 4.15 ล้านดวงอาทิตย์, GRAVITY 2019)
export const RS_AU = 0.082;
export const BH_MIN = 1.2; // ใกล้สุด (AU) — วงแหวนเต็มจอพอดี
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

// ---------- ในแอป: เฟดเข้า/ออก + อินพุต ----------
export const BH_FADE_S = 0.8; // วินาทีของครอสเฟดดาราจักร ↔ หลุมดำ
export const BH_HINT = "Keep zooming to leave the black hole";

// สถานะเฟด: a = ความทึบตอนนี้, to = เป้า (0/1)
export function bhPhase(a, to) {
  if (to === 1) return a >= 1 ? "on" : "in";
  return a > 0 ? "out" : "off";
}

// เฟดหนึ่งเฟรม (เส้นตรง); ลดการเคลื่อนไหว = กระโดดถึงเป้าทันที
export function bhStep(a, to, dt, reduced) {
  if (reduced) return to;
  const s = Math.max(0, dt) / BH_FADE_S;
  return to > a ? Math.min(to, a + s) : Math.max(to, a - s);
}

// ล้อ/บีบนิ้ว/ลาก เป็นของหลุมดำเมื่อเป้าคือหลุมดำ (กำลังออก = คืนให้ดาราจักร)
export const bhOwns = (bh) => bh.to === 1;

// canvas ที่สี่รับอินพุต + ป้ายหลุมดำแสดง: เฉพาะตอนเป็นเป้าและเห็นแล้ว (ออก = คืนดาราจักรทันที ไม่รอเฟดจบ)
export const bhUi = (bh) => bh.to === 1 && bh.a > 0;

// เข้าหลุมดำ (ทุกทาง): ระยะเป้า 2.4 AU เสมอ; a เดิมคงไว้ (กำลังเฟดออก = เฟดกลับจากตรงนั้น ภาพเลื่อนจากระยะเดิมเข้าหา 2.4)
// now = เปิดเต็มทันที (ลิงก์ตรง)
export const bhEnter = (bh, now = false) => ({ a: now ? 1 : bh.a, to: 1, dist: BH_START });

// อินพุตหนึ่งครั้ง: ที่ขอบ 6 AU + ซูมออก = edge (ไม่ขยับ, ให้ edge.js นับ); อื่น ๆ = ซูมตาม k
export function bhZoom(dist, dir, k) {
  if (atBhEdge(dist, dir)) return { dist, edge: true };
  return { dist: zoomBh(dist, dir, k), edge: false };
}

const PX = [1, 33, 800]; // deltaMode: px, บรรทัด, หน้า (ตรงกับ edge.js)
// Δ ล้อ → ตัวคูณซูม: 100 px = 1.15 หนึ่งก้าว; เต็มที่ 3 ก้าวต่อเหตุการณ์
export function bhKOf(dy, mode = 0) {
  const px = Math.abs(dy) * (PX[mode] ?? 1);
  return Math.pow(1.15, Math.min(px, 300) / 100);
}

// รัศมีเงาดำบนจอ (px) ≈ 2.6 Rs — สเกลเดียวกับ bhProject (ใช้วางป้ายไม่ให้ทับเงา)
export function bhShadowPx(au, W, H) {
  const base = W < H ? W * 0.85 : Math.min(H, W * 0.5625);
  return (2.6 / auToRs(au)) * BH_FOCAL * base;
}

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

// ---------- กล้องของ shader โหมด SGR (ต้องตรงกับ main() ใน blackhole.frag.glsl) ----------
export const BH_AZ0 = 0.55; // มุมเริ่ม
export const BH_SPIN = 0.01; // หมุนช้า ๆ (เรเดียน/วินาที)
export const BH_FOCAL = 2.2;
export const EL_MIN = -1.3, EL_MAX = 1.3; // มองจากด้านล่างจานได้ด้วย (cos el ≥ 0.27 → แกนจอไม่เสื่อม)
// ช่วงที่ลากเพิ่ม/ลดมุมเงยได้ (เทียบ BH_EL) = ทั้งช่วงของ bhEl
export const BH_AIM = [EL_MIN - BH_EL, EL_MAX - BH_EL];

// มุมราบ = BH_AZ0 + BH_SPIN·t + off (off = ส่วนที่ลากเอง → uCam.x)
export const bhAz = (t, off) => BH_AZ0 + t * BH_SPIN + off;
// มุมเงย = BH_EL + dy บีบใน [−1.3, 1.3] (→ uCam.y)
export const bhEl = (dy) => Math.min(EL_MAX, Math.max(EL_MIN, BH_EL + dy));

const norm = (v) => {
  const l = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / l, y: v.y / l, z: v.z / l };
};
const cross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;

// ตำแหน่งกล้อง ro + แกน r/u/f แบบ lookAt(ro, 0) ใน shader (หน่วย Rs)
export function bhBasis(az, el, dist) {
  const ro = { x: dist * Math.cos(el) * Math.cos(az), y: dist * Math.sin(el), z: dist * Math.cos(el) * Math.sin(az) };
  const f = norm({ x: -ro.x, y: -ro.y, z: -ro.z });
  const r = norm(cross(f, { x: 0, y: 1, z: 0 }));
  const u = cross(r, f);
  return { ro, f, r, u };
}

// ทิศ dir (จากกล้อง) → พิกัดจอ CSS {x, y} (y ลง); หลังกล้อง/ขนานจอ = null
// W, H = ขนาด CSS; shift = uShift (หน่วยเดียวกับ uv ใน shader)
export function bhProject(dir, cam, W, H, shift) {
  const z = dot(dir, cam.f);
  if (!(z > 1e-9)) return null;
  const base = W < H ? W * 0.85 : Math.min(H, W * 0.5625);
  const ux = (dot(dir, cam.r) / z) * BH_FOCAL + shift.x;
  const uy = (dot(dir, cam.u) / z) * BH_FOCAL + shift.y;
  return { x: W / 2 + ux * base, y: H / 2 - uy * base };
}

// รัศมีที่ shader หยุดตามแสง (หน่วย Rs) — ต้องตรงกับ `max(45.0, 1.6 * uCam.z)` ใน blackhole.frag.glsl
export const bhEsc = (dist) => Math.max(45, 1.6 * dist);

// มุมเบนของแสงแบบสนามอ่อน (Rs = 1) สำหรับแสงที่ออกจากกล้องที่ระยะ D ทำมุม th กับแกน
// เบนเต็ม = 2/b; ตัดส่วนก่อนกล้องและหลังรัศมีหยุด (bhEsc) ให้ตรงกับที่ shader อินทิเกรต
function bend(th, D) {
  const b = D * Math.sin(th), c = D * Math.cos(th);
  const R = bhEsc(D);
  const se = b < R ? Math.sqrt(R * R - b * b) : 0;
  const re = Math.hypot(b, se);
  return (se * (2 * se * se + 3 * b * b) / re ** 3 + c * (2 * c * c + 3 * b * b) / D ** 3) / (2 * b);
}

// ดาวไกล (ทิศ dir จากกล้อง) ปรากฏที่ไหนหลังแสงโค้ง → ทิศใหม่ (หน่วย) หรือ null
// ภาพหลัก: แก้ th - bend(th) = beta ด้วยการแบ่งครึ่ง (ใช้กับป้ายชื่อดาว S ให้ตรงกับภาพใน shader)
export function bhLens(dir, cam, D) {
  const v = norm(dir);
  const cb = dot(v, cam.f);
  const p = { x: v.x - cb * cam.f.x, y: v.y - cb * cam.f.y, z: v.z - cb * cam.f.z };
  const sp = Math.hypot(p.x, p.y, p.z);
  if (sp < 1e-6) return null; // ตรงหลังหลุมดำ: เป็นวงแหวน
  if (cb <= 0) return null; // อยู่หลังกล้อง
  const beta = Math.atan2(sp, cb);
  const g = (th) => th - bend(th, D) - beta;
  let lo = beta, hi = Math.PI / 2;
  if (!(g(hi) > 0)) return null;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (g(m) > 0) hi = m; else lo = m;
  }
  const th = (lo + hi) / 2, c = Math.cos(th), s = Math.sin(th) / sp;
  return { x: cam.f.x * c + p.x * s, y: cam.f.y * c + p.y * s, z: cam.f.z * c + p.z * s };
}
