// ขนาด/สี/ระยะ LOD สำหรับวาดชั้น Nearby stars — คณิตล้วน (ไม่ใช้ Three)
// หน่วย: ภายในระบบ = AU, ระยะกล้อง/ตำแหน่งในชั้น = ปีแสง
import { systemLayout, starColor, EDGE_LY } from "./stars.js";
import { fitRadius, EARTH_KM } from "./bodies.js";
import { AU_PER_LY } from "./units.js";
import { rng } from "./rng.js";

const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);

// ชนิดดาวเคราะห์ตามรัศมี (R⊕) → สี; giant มีแถบ
const LOOK = {
  rocky: { color: 0x9a8b7c, bands: 0 }, // เทาอมน้ำตาล
  subneptune: { color: 0x5fb3d9, bands: 0 }, // ฟ้าอมเขียว
  giant: { color: 0xc9a77a, bands: 6 }, // น้ำตาลอ่อนมีแถบ
  unknown: { color: 0xa3a7b3, bands: 0 }, // ไม่รู้ขนาด
};
export function planetLook(radiusEarth) {
  const r = num(radiusEarth);
  const cls = r == null ? "unknown" : r <= 1.6 ? "rocky" : r <= 4 ? "subneptune" : "giant";
  return { cls, ...LOOK[cls] };
}

const ROOM = 0.4; // ดาวเคราะห์กว้างได้ไม่เกิน 40% ของช่องว่างรอบวง

// รัศมีวาด (AU): ขนาดพอดีตาเดียวกับชั้นสุริยะ แต่ไม่เกิน 0.4 ของช่องว่าง
export function planetDrawR(radiusEarth, gapAu) {
  const r = num(radiusEarth) > 0 ? radiusEarth : 1; // ไม่รู้ขนาด = เท่าโลก
  return Math.max(1e-9, Math.min(fitRadius(r * EARTH_KM), ROOM * gapAu));
}

// วางทั้งระบบ: ดาว ดาวคู่ ดาวเคราะห์ (ขนาด + ชนิด) และรัศมีรวม (AU)
export function systemDraw(system) {
  const L = systemLayout(system);
  const byId = new Map((system.planets ?? []).map((p) => [p.id, p]));
  const c = L.companion;
  const a = L.orbits.map((o) => o.drawAu);
  const planets = L.orbits.map((o, i) => {
    // ช่องว่างที่แคบที่สุด: ถึงผิวดาว/วงข้างใน, วงข้างนอก, ดาวคู่
    let gap = a[i] - (i ? a[i - 1] : L.starR);
    if (i + 1 < a.length) gap = Math.min(gap, a[i + 1] - a[i]);
    if (c) gap = Math.min(gap, Math.abs(c.offsetAu - a[i]) - c.r);
    const p = byId.get(o.planetId);
    const look = planetLook(p?.radiusEarth);
    return { id: o.planetId, drawAu: o.drawAu, estimated: o.estimated, r: planetDrawR(p?.radiusEarth, gap), ...look };
  });
  let extent = L.starR;
  const last = planets[planets.length - 1];
  if (last) extent = Math.max(extent, last.drawAu + last.r);
  if (c) extent = Math.max(extent, c.offsetAu + c.r);
  const out = { starR: L.starR, planets, extent };
  if (c) out.companion = c;
  return out;
}

// รัศมีที่ต้องให้เห็นในกรอบ (AU): ระบบ = ทั้งระบบ (อย่างน้อย 3 เท่ารัศมีดาว), ดาวเคราะห์ = วงของมัน + ดาวแม่
export function frameAu(system, id) {
  const d = systemDraw(system);
  const p = d.planets.find((q) => q.id === id);
  return p ? p.drawAu + d.starR : Math.max(d.extent, 3 * d.starR);
}

// LOD: แสดงรายละเอียดระบบเมื่อกล้องอยู่ใกล้กว่า LOD_K เท่ารัศมีระบบ (ระบบกว้าง ≳ 15 px บนจอ)
export const LOD_K = 50;
export const lodDist = (extentAu) => (LOD_K * extentAu) / AU_PER_LY;
export const showDetail = (camDistLy, extentAu) => camDistLy < lodDist(extentAu);

// ขนาดแสงเรืองบนจอ (สัดส่วนมุมมอง) ตามรัศมีดาว: ดาวยักษ์ใหญ่กว่าเล็กน้อย
// near = แสดงรายละเอียดระบบอยู่ → ครึ่งเดียว (ไม่กลบวงโคจรด้านใน)
export function glowSize(radiusSun, near = false) {
  const r = num(radiusSun) > 0 ? radiusSun : 1;
  const g = Math.min(0.07, Math.max(0.025, 0.035 + 0.012 * Math.log10(r)));
  return near ? g / 2 : g;
}

// จุดดาวตกแต่ง (ไม่ใช่ข้อมูลจริง): กระจายสม่ำเสมอในทรงกลม 3–100 ly ส่วนใหญ่เป็นดาวแคระแดง
const MIX = [[0.7, 3200], [0.85, 4500], [0.93, 5700], [0.98, 6800], [1, 9000]];
export function decorStars(n, seed) {
  const rand = rng(seed);
  const r0 = 3 ** 3, r1 = EDGE_LY ** 3;
  const out = [];
  for (let i = 0; i < n; i++) {
    const r = Math.cbrt(r0 + rand() * (r1 - r0));
    const u = rand() * 2 - 1, a = rand() * Math.PI * 2, q = Math.sqrt(1 - u * u);
    const t = rand();
    const temp = MIX.find(([p]) => t < p)[1];
    out.push({ x: r * q * Math.cos(a), y: r * q * Math.sin(a), z: r * u, color: starColor(temp), b: 0.35 + rand() * 0.5 });
  }
  return out;
}

const OV_LY = 15;
// รัศมีภาพรวมชั้น (ly): ครอบทุกระบบยกเว้นดาวขอบ
export function overviewR(systems) {
  let m = 0;
  // ภาพรวมจัดกรอบแค่ย่านใกล้: ดาวเด่นที่ไกลกว่านี้ยังอยู่ในฉาก ซูมออกแล้วเห็น
  for (const s of systems ?? []) if (!s.edge && s.distanceLy <= OV_LY) m = Math.max(m, Math.hypot(s.pos.x, s.pos.y, s.pos.z));
  return Math.max(1, 1.1 * m);
}
