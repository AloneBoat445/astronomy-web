// ตำแหน่ง/ขนาดของวัตถุในชั้นระบบสุริยะ — คณิตล้วน หน่วย AU (heliocentric J2000 ecliptic)
import { PLANETS } from "./data/planets.js";
import { CRAFT, VISITORS } from "./data/visitors.js";
import { SOLAR_MORE } from "./data/solar-more.js";
import { SMALL } from "./data/smallbodies.js";
import { MOONS } from "./data/moons.js";
import { planetPosition, smallPosition } from "./kepler.js";
import { visitorPosition } from "./hyperbolic.js";
import { AU_KM } from "./units.js";

export const MOON_KM = 384400; // ระยะเฉลี่ยโลก–ดวงจันทร์ (NASA Moon facts)
export const MOON_R_KM = 1740;
export const VISITOR_R = 0.025; // ขนาดวาดของวัตถุระหว่างดาว (AU)
export const SUN_ARRIVE = 2; // ระยะกล้องเมื่อไปที่ดวงอาทิตย์ (AU)

const RAD = Math.PI / 180;
const DAY = 864e5;
const J2000 = Date.UTC(2000, 0, 1, 12);
const planet = (id) => PLANETS.find((p) => p.id === id);
const visitor = (id) => VISITORS.find((v) => v.id === id);
export const craft = (id) => CRAFT.find((v) => v.id === id);
const REGIONS = new Set(SOLAR_MORE.filter((d) => d.kind === "region").map((d) => d.id)); // แถบวัตถุ: จุดกลาง = ดวงอาทิตย์
const small = (id) => SMALL.find((s) => s.id === id);
export const satOf = (id) => MOONS.find((m) => m.id === id);
const SAT_FLOOR = 0.0015; // รัศมีวาดต่ำสุดของวัตถุเล็ก/บริวาร (AU) ให้เห็นได้ (ไม่ใช่สเกลจริง)
export const TRUE_MIN = 2e-7; // รัศมีวาดต่ำสุดที่สเกลจริง (AU) กันเล็กจนกล้องตัดทิ้ง

export const SUN_FIT = 0.17; // เพดานรัศมีดวงอาทิตย์โหมดพอดีตา (AU, ในวงโคจรพุธ)
export const EARTH_KM = 6378;
const FIT_K = 0.0125 / Math.pow(EARTH_KM, 0.95); // โลก = 0.0125 AU
const MARK_R = 1e-6; // ขนาดจุดของวัตถุระหว่างดาวที่สเกลจริง (AU)

const clamp01 = (s) => Math.min(1, Math.max(0, s));
// ผสมแบบ log: s=0 → a, s=1 → b
const logMix = (a, b, s) => a * Math.pow(b / a, clamp01(s));

// รัศมีโหมดพอดีตา: ~ km^0.95 (ยังคงสัดส่วนใกล้จริง)
export const fitRadius = (km) => FIT_K * Math.pow(km, 0.95);

// รัศมีจริง (AU)
export const trueRadius = (km) => km / AU_KM;

// รัศมีที่ s (0 = พอดีตา, 1 = จริง); ดวงอาทิตย์โดนเพดาน SUN_FIT
export const radiusAt = (km, s) => logMix(Math.min(SUN_FIT, fitRadius(km)), trueRadius(km), s);

// รัศมีวาดของจุดหมาย (วัตถุไม่มีขนาด = VISITOR_R → จุดเล็กมาก)
// บริวาร: พอดีตา = ใหญ่กว่าจริงเล็กน้อยตามส่วนของดาวแม่ (ไม่ต่ำกว่า SAT_FLOOR); วัตถุเล็ก = ไม่ต่ำกว่า SAT_FLOOR
export function drawRadius(dest, s = 0) {
  if (!dest.radiusKm) return logMix(VISITOR_R, MARK_R, s);
  const tr = Math.max(trueRadius(dest.radiusKm), TRUE_MIN);
  const sat = satOf(dest.id);
  if (sat) {
    const pr = radiusAt(planet(sat.parent)?.radiusKm ?? parentKm(sat.parent), 0);
    const fit = Math.max(fitRadius(dest.radiusKm), SAT_FLOOR, 0.1 * pr * Math.pow(dest.radiusKm / 2000, 0.3));
    return logMix(Math.min(fit, 0.5 * pr), tr, s);
  }
  if (small(dest.id)) return logMix(Math.max(fitRadius(dest.radiusKm), SAT_FLOOR), tr, s);
  return radiusAt(dest.radiusKm, s);
}

// รัศมี (km) ของดาวแม่ที่ไม่ใช่ดาวเคราะห์ (พลูโต) จาก destinations ผ่านตัวแปรตั้งต้น
const PARENT_KM = { pluto: 1188.5 }; // NASA: เส้นผ่านศูนย์กลางเส้นศูนย์สูตร 2,377 km
const parentKm = (id) => PARENT_KM[id];

// ระยะวาดบริวาร–ดาวแม่ (AU): พอดีตา = (1.6 + 0.8√(a/Rp)) เท่ารัศมีวาดของดาวแม่; จริง = a
export function satDrawDist(id, s = 0) {
  const m = satOf(id);
  const rp = planet(m.parent)?.radiusKm ?? parentKm(m.parent);
  const fit = radiusAt(rp, 0) * (1.6 + 0.8 * Math.sqrt(m.aKm / rp));
  return logMix(fit, m.aKm / AU_KM, s);
}

// ระยะวาดโลก–ดวงจันทร์: พอดีตา 7 เท่ารัศมีโลก, จริง 384,400 km
export const moonDrawDist = (s = 0) => logMix(7 * radiusAt(EARTH_KM, 0), MOON_KM / AU_KM, s);

// ระยะกล้องตอนถึงที่หมายแบบสเกลจริง
// ดาวหางมีแสงฟุ้ง/หาง → ถอยกล้องไกลกว่า (หัวยังเป็นจุดเล็กสว่าง)
const arriveK = (dest) => (dest.kind === "comet" ? 24 : 8);

function trueArrival(dest) {
  if (dest.id === "moon") return 8 * trueRadius(MOON_R_KM);
  if (dest.id === "sun") return 8 * trueRadius(dest.radiusKm);
  return arriveK(dest) * drawRadius(dest, 1);
}

// ระยะกล้องตอนถึงที่หมาย: พอดีตา = 8 เท่ารัศมีวาด (ดวงอาทิตย์ 2 AU)
// โลก: 2.4 เท่าระยะดวงจันทร์ทุกสเกล (เห็นโลก+ดวงจันทร์เสมอ)
export function arrivalDist(dest, s = 0) {
  if (dest.kind === "region") return dest.view; // แถบวัตถุ: เห็นทั้งแถบ (AU) ทุกสเกล
  if (dest.id === "earth") return 2.4 * moonDrawDist(s);
  if (dest.id === "pluto") return Math.max(3 * satDrawDist("charon", s), 8 * drawRadius(dest, s)); // เห็นชารอนด้วย
  if (satOf(dest.id)) return 9 * drawRadius(dest, s); // เห็นผิวชัด ดาวแม่ลอยอยู่ข้างหลัง (มุมจาก moonAz)
  return logMix(dest.id === "sun" ? SUN_ARRIVE : arriveK(dest) * drawRadius(dest, 0), trueArrival(dest), s);
}

// ขอบเขตซูม [ใกล้สุด, ไกลสุด] = 0.5×–4× ระยะถึง; ดวงอาทิตย์ถอยได้ถึงภาพรวม ov
// โลก: ระยะถึงรวมดวงจันทร์ → ให้ซูมเข้าได้ถึง 4 เท่ารัศมี (เห็นทวีปที่สเกลจริง)
export function zoomLimits(dest, s, ov) {
  const a = arrivalDist(dest, s);
  if (dest.id === "sun") return [0.5 * a, Math.max(4 * a, ov * 1.15)];
  if (dest.id === "earth" || dest.id === "pluto") return [Math.min(0.5 * a, 4 * drawRadius(dest, s)), 4 * a];
  if (satOf(dest.id)) return [Math.min(0.5 * a, 2.5 * drawRadius(dest, s)), 4 * a]; // ซูมชิดบริวารได้
  return [0.5 * a, 4 * a];
}

// ขยับ s ไปหา target 1 หน่วย/วินาที; ลดการเคลื่อนไหว = ถึงทันที
export function scaleStep(s, target, dtMs, reduced) {
  if (reduced) return target;
  const k = Math.max(0, dtMs) / 1000;
  return s < target ? Math.min(target, s + k) : Math.max(target, s - k);
}

// ลองจิจูดเฉลี่ยของดวงจันทร์ (สูตรย่อ Meeus: 218.316° + 13.176396°/วัน) เรเดียน 0..2π
export function moonLongitude(date) {
  const d = (date.getTime() - J2000) / DAY;
  const deg = (((218.316 + 13.176396 * d) % 360) + 360) % 360;
  return deg * RAD;
}

// เวกเตอร์จากโลกไปดวงจันทร์ ยาว r (วงกลมบนระนาบ ecliptic)
export function moonOffset(date, r) {
  const L = moonLongitude(date);
  return { x: r * Math.cos(L), y: r * Math.sin(L), z: 0 };
}

// เวกเตอร์จากดาวแม่ไปบริวาร ยาว r: วงกลมบนระนาบ ecliptic, มุม = node + w + M ที่ epoch (2000-01-01.5) เดินตามคาบ P
// i > 90° = สวนทิศ (Triton)
export function satOffset(m, date, r) {
  const d = (date.getTime() - J2000) / DAY;
  const dir = m.i > 90 ? -1 : 1;
  const deg = (((m.node + m.w + m.M + dir * 360 * (d / m.P)) % 360) + 360) % 360;
  const L = deg * RAD;
  return satPlane(m.parent, r * Math.cos(L), r * Math.sin(L));
}

// ระนาบวงโคจรบริวาร = เส้นศูนย์สูตรของดาวแม่: เสาร์เอียงเท่าวงแหวน, ยูเรนัสนอนตะแคง (แกนเดียวกับที่ฉากหมุนดาว)
export const TILT = { saturn: 0.47, uranus: 1.7 }; // เรเดียน
export function satPlane(parent, x, y) {
  const a = TILT[parent] ?? 0, c = Math.cos(a), s = Math.sin(a);
  if (parent === "saturn") return { x, y: y * c, z: y * s };
  if (parent === "uranus") return { x: x * c, y, z: x * s };
  return { x, y, z: 0 };
}

// ตำแหน่งจริง (AU) ของ id ณ วันที่ — ไม่รู้จัก = null
export function bodyPos(id, date) {
  if (id === "sun" || REGIONS.has(id)) return { x: 0, y: 0, z: 0 };
  if (id === "moon") {
    const e = planetPosition(planet("earth").el, date);
    const o = moonOffset(date, MOON_KM / AU_KM);
    return { x: e.x + o.x, y: e.y + o.y, z: e.z + o.z };
  }
  const m = satOf(id);
  if (m) {
    const c = bodyPos(m.parent, date), o = satOffset(m, date, m.aKm / AU_KM);
    return { x: c.x + o.x, y: c.y + o.y, z: c.z + o.z };
  }
  const sb = small(id);
  if (sb) return smallPosition(sb, date);
  const p = planet(id);
  if (p) return planetPosition(p.el, date);
  const v = visitor(id);
  if (v) return visitorPosition(v, date);
  const c = craft(id);
  if (c) return visitorPosition(c, new Date(Math.max(date.getTime(), Date.parse(c.from)))); // ก่อนผ่านดาวเคราะห์ดวงสุดท้าย: หยุดที่นั่น
  return null;
}

// ระยะจากโลก (km) ณ วันที่; ดวงจันทร์ใช้ระยะเฉลี่ย
export function distanceFromEarthKm(id, date) {
  if (id === "earth") return 0;
  if (id === "moon") return MOON_KM;
  const p = bodyPos(id, date);
  if (!p) return NaN;
  const e = bodyPos("earth", date);
  return Math.hypot(p.x - e.x, p.y - e.y, p.z - e.z) * AU_KM;
}

// จุดบนวงโคจร n จุดตลอดหนึ่งรอบ (คาบ ≈ 365.25·a^1.5 วัน) เริ่มที่วันที่ให้มา
export function orbitPoints(el, date, n = 256) {
  const period = 365.25 * Math.pow(el.a, 1.5) * DAY;
  const t0 = date.getTime();
  const out = [];
  for (let k = 0; k < n; k++) out.push(planetPosition(el, new Date(t0 + (period * k) / n)));
  return out;
}
