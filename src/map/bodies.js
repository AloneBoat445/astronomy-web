// ตำแหน่ง/ขนาดของวัตถุในชั้นระบบสุริยะ — คณิตล้วน หน่วย AU (heliocentric J2000 ecliptic)
import { PLANETS } from "./data/planets.js";
import { VISITORS } from "./data/visitors.js";
import { planetPosition } from "./kepler.js";
import { visitorPosition } from "./hyperbolic.js";
import { AU_KM } from "./units.js";

export const MOON_KM = 384400; // ระยะเฉลี่ยโลก–ดวงจันทร์ (NASA Moon facts)
export const MOON_R_KM = 1740;
export const VISITOR_R = 0.025; // ขนาดวาดของวัตถุระหว่างดาว (AU)
export const MOON_GAP = 0.03; // ช่องว่างวาดระหว่างผิวโลกกับดวงจันทร์ (AU, ไม่ตามสเกล)
export const SUN_ARRIVE = 2; // ระยะกล้องเมื่อไปที่ดวงอาทิตย์ (AU)

const RAD = Math.PI / 180;
const DAY = 864e5;
const J2000 = Date.UTC(2000, 0, 1, 12);
const planet = (id) => PLANETS.find((p) => p.id === id);
const visitor = (id) => VISITORS.find((v) => v.id === id);

// รัศมีที่วาด (ขยายเกินจริง) จากรัศมีจริง km
export const displayRadius = (km) => 0.02 + 0.012 * Math.log10(km);

// รัศมีวาดของจุดหมาย (วัตถุไม่มีขนาด = ใช้ค่าคงที่)
export const drawRadius = (dest) =>
  dest.radiusKm ? displayRadius(dest.radiusKm) : VISITOR_R;

// ระยะกล้องตอนถึงที่หมาย = 8 เท่ารัศมีวาด (ดวงอาทิตย์ 2 AU)
export const arrivalDist = (dest) => (dest.id === "sun" ? SUN_ARRIVE : 8 * drawRadius(dest));

// ระยะวาดจากศูนย์กลางโลกถึงดวงจันทร์ (ไม่ให้ทับกัน)
export const moonDrawDist = () =>
  displayRadius(planet("earth").radiusKm) + displayRadius(MOON_R_KM) + MOON_GAP;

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
