// กาแล็กซีจริงจากแคตตาล็อก OpenNGC (CC BY-SA 4.0) — เลือก/บีบ/คลายข้อมูล ไม่มี DOM
// ระยะ: กาแล็กซีในกระจุกใช้ระยะของกระจุก, ที่เหลือคิดจากความเร็วถอยห่าง (75 กม./วินาที ต่อ Mpc) = โดยประมาณ
import { MLY_PER_MPC } from "./outer.js";
import { galToXyz } from "./galaxy.js";
import { rng } from "./rng.js";
import { raDecToXyz } from "./stars.js";

export const GAL_URL = "/data/ngc-galaxies.json";
export const H0 = 75;
export const MAX_MLY = 560;
const C_KMS = 299792.458, RAD = Math.PI / 180;
// กระจุก: [ชื่อ, RA, Dec, รัศมีบนฟ้า (องศา), ความเร็วสูงสุด หรือ null = ใช้ช่วงระยะ, ระยะ (Mpc), ความลึก (ล้านปีแสง)]
const CLUSTERS = [
  ["Virgo", 187.7, 12.39, 6, 2700, 16.5, 3.5], ["Fornax", 54.62, -35.45, 4, 2300, 20, 1.6],
  ["Coma", 194.95, 27.98, 1.8, null, 98.5, 4], ["Perseus", 49.95, 41.51, 1.6, null, 72, 4],
];
// มีจุดหมายสามมิติของตัวเองแล้ว
const OWN = new Set(["NGC5194", "NGC4594", "NGC5457", "NGC3031", "NGC5128", "NGC0253", "NGC0224", "NGC0598", "NGC0221", "NGC0205",
  "NGC0300", "NGC3034", "IC0342", "NGC4826", "NGC4736", "NGC4258", "NGC4631", "NGC6946", "NGC5055", "NGC0891", "NGC0628", "NGC3627", "NGC4565", "NGC1068", "NGC7331", "NGC4321", "NGC4486", "NGC1365", "NGC1300", "NGC4038", "NGC4039", "NGC7318A", "NGC7318B", "NGC7319", "NGC7317"]);

const sexa = (s) => { const v = s.split(":").reduce((a, x, i) => a + Math.abs(parseFloat(x)) / 60 ** i, 0); return s.startsWith("-") ? -v : v; };
export function galType(h) {
  if (h.startsWith("E") || h.startsWith("S0")) return 0;
  return /^(SAB|SB|S)?[cdm]|^I/.test(h) ? 2 : 1;
}

// แถว CSV → [{ x, y, z (ล้านปีแสง, ecliptic), lum 0–9, type 0 รี/1 กังหัน/2 กังหันหลวม }]
export function pickGalaxies(rows) {
  const rnd = rng("ngc-depth"), gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
  const apex = galToXyz(90, 0, 1); // ทิศที่กลุ่มท้องถิ่นเคลื่อนไป (การแก้ความเร็ว 300 กม./วินาที)
  const cl = CLUSTERS.map(([, ra, de, rad, vmax, mpc, sig]) => ({ u: raDecToXyz(ra, de, 1), cos: Math.cos(rad * RAD), vmax, d: mpc * MLY_PER_MPC, sig }));
  const seen = new Set(), out = [];
  for (const r of rows) {
    if (r.Type !== "G" || !r.RA || !r.Redshift || OWN.has(r.Name)) continue;
    const ra = sexa(r.RA) * 15, de = sexa(r.Dec), u = raDecToXyz(ra, de, 1);
    const dot = (p) => u.x * p.x + u.y * p.y + u.z * p.z;
    const v = parseFloat(r.Redshift) * C_KMS, vl = v + 300 * dot(apex);
    let d = (vl / H0) * MLY_PER_MPC;
    const c = cl.find((k) => dot(k.u) > k.cos && (k.vmax ? v < k.vmax : Math.abs(d - k.d) < 70));
    if (c) d = c.d + gauss() * c.sig;
    else if (vl < 500) continue; // ใกล้เกินไป: ความเร็วบอกระยะไม่ได้
    if (!(d > 0) || d > MAX_MLY) continue;
    const key = `${ra.toFixed(2)},${de.toFixed(2)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const m = [["B-Mag", 0], ["V-Mag", 0.8], ["J-Mag", 2.9]].map(([k, o]) => (r[k] ? parseFloat(r[k]) + o : NaN)).find(Number.isFinite) ?? 14.5;
    const lum = Math.min(9, Math.max(0, -(m - 5 * Math.log10((d * 1e6) / 32.6156)) - 14));
    out.push({ x: u.x * d, y: u.y * d, z: u.z * d, lum, type: galType(r.Hubble ?? "") });
  }
  return out;
}

// เก็บเป็นจำนวนเต็ม (0.1 ล้านปีแสง) เรียงยาวแถวเดียว: x, y, z, lum×10, type
export const packGalaxies = (list) => ({
  source: "OpenNGC by Mattia Verga, https://github.com/mattiaverga/OpenNGC", licence: "CC BY-SA 4.0",
  note: `galaxies within ${MAX_MLY} million light-years; five numbers each: x, y, z (0.1 Mly, ecliptic), brightness x10, type`,
  data: list.flatMap((g) => [Math.round(g.x * 10), Math.round(g.y * 10), Math.round(g.z * 10), Math.round(g.lum * 10), g.type]),
});
export function unpackGalaxies({ data }) {
  const out = [];
  for (let i = 0; i + 4 < data.length; i += 5) out.push({ x: data[i] / 10, y: data[i + 1] / 10, z: data[i + 2] / 10, lum: data[i + 3] / 10, type: data[i + 4] });
  return out;
}
