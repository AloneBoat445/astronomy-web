// ตำแหน่ง/ขนาดของวัตถุในชั้นระบบสุริยะ — คณิตล้วน หน่วย AU (heliocentric J2000 ecliptic)
import { PLANETS } from "./data/planets.js";
import { VISITORS } from "./data/visitors.js";
import { planetPosition } from "./kepler.js";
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
export const drawRadius = (dest, s = 0) =>
  dest.radiusKm ? radiusAt(dest.radiusKm, s) : logMix(VISITOR_R, MARK_R, s);

// ระยะวาดโลก–ดวงจันทร์: พอดีตา 7 เท่ารัศมีโลก, จริง 384,400 km
export const moonDrawDist = (s = 0) => logMix(7 * radiusAt(EARTH_KM, 0), MOON_KM / AU_KM, s);

// ระยะกล้องตอนถึงที่หมายแบบสเกลจริง
function trueArrival(dest) {
  if (dest.id === "moon") return 8 * trueRadius(MOON_R_KM);
  if (dest.id === "sun") return 8 * trueRadius(dest.radiusKm);
  return 8 * drawRadius(dest, 1);
}

// ระยะกล้องตอนถึงที่หมาย: พอดีตา = 8 เท่ารัศมีวาด (ดวงอาทิตย์ 2 AU)
// โลก: 2.4 เท่าระยะดวงจันทร์ทุกสเกล (เห็นโลก+ดวงจันทร์เสมอ)
export const arrivalDist = (dest, s = 0) =>
  dest.id === "earth"
    ? 2.4 * moonDrawDist(s)
    : logMix(dest.id === "sun" ? SUN_ARRIVE : 8 * drawRadius(dest, 0), trueArrival(dest), s);

// ขอบเขตซูม [ใกล้สุด, ไกลสุด] = 0.5×–4× ระยะถึง; ดวงอาทิตย์ถอยได้ถึงภาพรวม ov
// โลก: ระยะถึงรวมดวงจันทร์ → ให้ซูมเข้าได้ถึง 4 เท่ารัศมี (เห็นทวีปที่สเกลจริง)
export function zoomLimits(dest, s, ov) {
  const a = arrivalDist(dest, s);
  if (dest.id === "sun") return [0.5 * a, Math.max(4 * a, ov * 1.15)];
  if (dest.id === "earth") return [Math.min(0.5 * a, 4 * drawRadius(dest, s)), 4 * a];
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

// ตำแหน่งจริง (AU) ของ id ณ วันที่ — ไม่รู้จัก = null
export function bodyPos(id, date) {
  if (id === "sun") return { x: 0, y: 0, z: 0 };
  if (id === "moon") {
    const e = planetPosition(planet("earth").el, date);
    const o = moonOffset(date, MOON_KM / AU_KM);
    return { x: e.x + o.x, y: e.y + o.y, z: e.z + o.z };
  }
  const p = planet(id);
  if (p) return planetPosition(p.el, date);
  const v = visitor(id);
  if (v) return visitorPosition(v, date);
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
