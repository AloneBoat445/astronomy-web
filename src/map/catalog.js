// ดาวจากแคตตาล็อก HYG v4.2 — คณิต/ข้อมูลล้วน (ไม่ใช้ Three, ไม่ยุ่ง DOM)
// ไฟล์ข้อมูล public/data/hyg-stars.json ใช้สัญญาอนุญาต CC BY-SA 4.0 แยกจากเว็บ
import { raDecToXyz, starColor, starType, EDGE_LY } from "./stars.js";

export const PC_LY = 3.261563777; // 1 พาร์เซก = ปีแสง
export const HYG_SRC = { label: "HYG Database v4.2 (CC BY-SA 4.0), astronexus", url: "https://codeberg.org/astronexus/hyg" };
export const HYG_LABEL = "HYG Database v4.2 (CC BY-SA 4.0)";
export const CAT_URL = "/data/hyg-stars.json";
export const FAR_URL = "/data/hyg-bright.json"; // ดาวสว่างนอกชั้นดาวใกล้ (วาดในชั้น Milky Way)
export const FAR_LY = 3000; // ไกลสุดของชุดดาวสว่าง
export const FAR_MAG = 5; // จางสุด (เห็นด้วยตาเปล่า)
// สมาชิกดาวลูกไก่ (HIP): วาดในกระจุกที่ระยะ VLBI แล้ว ไม่วาดซ้ำที่ระยะเดิมของแคตตาล็อก
const PLEIADES_HIP = new Set([17702, 17847, 17499, 17573, 17608, 17531, 17851, 17489, 17579]);
export const FIELDS = ["id", "x", "y", "z", "mag", "ci", "name", "hip", "spect", "con"];

// ตัวย่อกลุ่มดาว IAU → ชื่อเต็ม (88 กลุ่ม)
const CON = Object.fromEntries("And Andromeda|Ant Antlia|Aps Apus|Aql Aquila|Aqr Aquarius|Ara Ara|Ari Aries|Aur Auriga|Boo Boötes|Cae Caelum|Cam Camelopardalis|Cap Capricornus|Car Carina|Cas Cassiopeia|Cen Centaurus|Cep Cepheus|Cet Cetus|Cha Chamaeleon|Cir Circinus|CMa Canis Major|CMi Canis Minor|Cnc Cancer|Col Columba|Com Coma Berenices|CrA Corona Australis|CrB Corona Borealis|Crt Crater|Cru Crux|Crv Corvus|CVn Canes Venatici|Cyg Cygnus|Del Delphinus|Dor Dorado|Dra Draco|Equ Equuleus|Eri Eridanus|For Fornax|Gem Gemini|Gru Grus|Her Hercules|Hor Horologium|Hya Hydra|Hyi Hydrus|Ind Indus|Lac Lacerta|Leo Leo|Lep Lepus|Lib Libra|LMi Leo Minor|Lup Lupus|Lyn Lynx|Lyr Lyra|Men Mensa|Mic Microscopium|Mon Monoceros|Mus Musca|Nor Norma|Oct Octans|Oph Ophiuchus|Ori Orion|Pav Pavo|Peg Pegasus|Per Perseus|Phe Phoenix|Pic Pictor|PsA Piscis Austrinus|Psc Pisces|Pup Puppis|Pyx Pyxis|Ret Reticulum|Scl Sculptor|Sco Scorpius|Sct Scutum|Ser Serpens|Sex Sextans|Sge Sagitta|Sgr Sagittarius|Tau Taurus|Tel Telescopium|TrA Triangulum Australe|Tri Triangulum|Tuc Tucana|UMa Ursa Major|UMi Ursa Minor|Vel Vela|Vir Virgo|Vol Volans|Vul Vulpecula"
  .split("|").map((s) => [s.slice(0, 3), s.slice(4)]));
export const conName = (c) => CON[c] ?? c;

// ระยะในแคตตาล็อกผิดชัดเจน (ดาวยักษ์ใหญ่แต่จางเกินกว่าจะอยู่ใกล้ขนาดนี้) → ไม่แสดง
const BAD_HIP = new Set([58910, 43177]);

// ตัวย่อ Bayer ของ HYG → อักษรกรีก
const GREEK = {
  Alp: "α", Bet: "β", Gam: "γ", Del: "δ", Eps: "ε", Zet: "ζ", Eta: "η", The: "θ", Iot: "ι", Kap: "κ", Lam: "λ", Mu: "μ",
  Nu: "ν", Xi: "ξ", Omi: "ο", Pi: "π", Rho: "ρ", Sig: "σ", Tau: "τ", Ups: "υ", Phi: "φ", Chi: "χ", Psi: "ψ", Ome: "ω",
};
const greek = (b) => {
  const m = /^([A-Z][a-z]{1,2})(-?\d*)$/.exec(b);
  return m && GREEK[m[1]] ? GREEK[m[1]] + (m[2] ? m[2].replace("-", "") : "") : b;
};

const fnum = (v) => (v === "" || v == null ? null : Number.isFinite(+v) ? +v : null);

// ชื่อที่แสดง: ชื่อเฉพาะ → Bayer/Flamsteed + กลุ่มดาว → Gliese → HIP → HD → HYG
export function nameOf(r) {
  if (r.proper) return r.proper;
  if (r.bayer && r.con) return `${greek(r.bayer)} ${r.con}`;
  if (r.flam && r.con) return `${r.flam} ${r.con}`;
  if (r.gl) return r.gl.replace(/^Gl\s*/, "Gliese ").replace(/^GJ\s*/, "GJ ");
  if (r.hip) return `HIP ${r.hip}`;
  if (r.hd) return `HD ${r.hd}`;
  return `HYG ${r.id}`;
}

// แถว CSV → ดาวในชั้น (ปีแสง, กรอบ ecliptic เดียวกับ stars.js)
export function rowStar(r) {
  const dpc = fnum(r.dist);
  const ra = fnum(r.ra), dec = fnum(r.dec);
  if (dpc == null || ra == null || dec == null) return null;
  const d = dpc * PC_LY;
  return { id: +r.id, hip: fnum(r.hip), d, pos: raDecToXyz(ra * 15, dec, d), mag: fnum(r.mag), ci: fnum(r.ci),
    name: nameOf(r), proper: !!r.proper, spect: r.spect || "", con: r.con || "" };
}

// เลือก: ไม่เอา Sol, dist ≥ 100000 pc (parallax เสีย), ไกลกว่าขอบชั้น
export function pickRows(rows, edgeLy = EDGE_LY) {
  const out = [];
  for (const r of rows) {
    if (r.id === "0" || r.proper === "Sol") continue;
    const dpc = fnum(r.dist);
    if (!(dpc > 0) || dpc >= 100000 || dpc * PC_LY > edgeLy) continue;
    const s = rowStar(r);
    if (s) out.push(s);
  }
  return out.sort((a, b) => a.d - b.d);
}

// ดาวสว่างไกลกว่าขอบชั้นดาวใกล้: EDGE_LY < d ≤ 3,000 ly และสว่างกว่า mag 5
export function pickFar(rows) {
  return pickRows(rows, FAR_LY).filter((s) => s.d > EDGE_LY && s.mag != null && s.mag <= FAR_MAG && !PLEIADES_HIP.has(s.hip));
}

// ความสว่างแท้ (absolute magnitude) → ขนาดจุด px: ดาวที่สว่างจริงใหญ่กว่า ไม่ว่าอยู่ไกลแค่ไหน
export const absMag = (mag, dLy) => mag - 5 * Math.log10(dLy / PC_LY / 10);
export const farSize = (mag, dLy) => Math.min(22, Math.max(2.6, 5.2 - 1.75 * absMag(mag, dLy)));

const r3 = (v) => Math.round(v * 1000) / 1000;
const r2 = (v) => (v == null ? null : Math.round(v * 100) / 100);

// ดาว → ไฟล์ข้อมูลกะทัดรัด (ตำแหน่ง ly ปัด 0.001, ตารางชื่อแยก)
export function packCatalog(stars, subset = "subset within 100 ly") {
  const names = [], at = new Map();
  const ni = (n) => (at.has(n) ? at.get(n) : (at.set(n, names.length), names.push(n), names.length - 1));
  return {
    source: "HYG Database v4.2 by astronexus — https://codeberg.org/astronexus/hyg",
    license: "CC BY-SA 4.0 — https://creativecommons.org/licenses/by-sa/4.0/ (this file only; derived from HYG v4.2: SUBSET, converted to light-years in the map's ecliptic frame)".replace("SUBSET", subset),
    fields: FIELDS,
    names,
    named: stars.filter((s) => s.proper).map((s) => s.id), // ดาวที่มีชื่อเฉพาะ (ค้นหาได้)
    stars: stars.map((s) => [s.id, r3(s.pos.x), r3(s.pos.y), r3(s.pos.z), r2(s.mag), r2(s.ci), ni(s.name), s.hip, s.spect, s.con]),
  };
}

// ไฟล์ → ดาว
export function unpack(pack) {
  return (pack?.stars ?? []).map(([id, x, y, z, mag, ci, n, hip, spect, con]) => ({
    id, hip, pos: { x, y, z }, d: Math.hypot(x, y, z), mag, ci, name: pack.names[n] ?? `HYG ${id}`, spect, con,
  }));
}

// ดัชนีสี B−V → อุณหภูมิ (Ballesteros 2012) → สี (ใช้ starColor ตัวเดียวกับดาวรวมมา)
export const ciTemp = (ci) => 4600 * (1 / (0.92 * ci + 1.7) + 1 / (0.92 * ci + 0.62));
export function ciColor(ci, spect = null) {
  if (typeof ci !== "number" || !Number.isFinite(ci)) return starColor(null, spect);
  return starColor(ciTemp(Math.min(2.2, Math.max(-0.4, ci))));
}

// ขนาดจุด (px) จากความสว่างปรากฏ: สว่างกว่า = ใหญ่กว่า
export function magSize(mag) {
  const m = typeof mag === "number" && Number.isFinite(mag) ? mag : 10;
  return Math.min(7, Math.max(1.6, 6.2 - 0.42 * m));
}

const SAME_DIR = Math.cos((0.02 * Math.PI) / 180);
// ตัดดาวซ้ำกับระบบที่รวมมาแล้ว: HIP ตรงกับ alias หรืออยู่ห่างไม่ถึง 0.5% ของระยะ
// หรือทิศเดียวกัน (< 0.02°) ที่ระยะต่างกันไม่ถึง 25% (ดาวเดียวกัน วัดระยะคนละค่า เช่น GJ 1061)
export function dedup(stars, systems) {
  const hips = new Set();
  const pts = [];
  const ang = (a, b) => (a.x * b.x + a.y * b.y + a.z * b.z) / (Math.hypot(a.x, a.y, a.z) * Math.hypot(b.x, b.y, b.z));
  for (const s of systems ?? []) {
    if (s.edge) continue; // วาดที่ขอบชั้นดาว (Betelgeuse): ที่จริงอยู่ชั้น Milky Way → ดู asCurated
    for (const a of [s.name, ...(s.aliases ?? [])]) {
      const m = /^HIP\s*(\d+)/i.exec(a ?? "");
      if (m) hips.add(+m[1]);
    }
    if (s.pos && !s.anchor) pts.push(s.pos);
  }
  return stars.filter((c) => {
    if (c.hip && (hips.has(c.hip) || BAD_HIP.has(c.hip))) return false;
    const tol = Math.max(0.05, 0.005 * c.d);
    return !pts.some((p) => Math.hypot(p.x - c.pos.x, p.y - c.pos.y, p.z - c.pos.z) < tol ||
      (ang(p, c.pos) > SAME_DIR && Math.abs(Math.hypot(p.x, p.y, p.z) / c.d - 1) < 0.25));
  });
}

// ดาวไกลที่รวมมาแล้ว (Betelgeuse): ใช้ระยะและที่มาของข้อมูลที่รวมมา ให้สองการ์ดบอกระยะเดียวกัน
export function asCurated(stars, systems) {
  const own = new Map((systems ?? []).filter((s) => s.edge).map((s) => [s.name, s]));
  return stars.map((c) => {
    const s = own.get(c.name);
    if (!s) return c;
    const k = s.distanceLy / c.d;
    return { ...c, d: s.distanceLy, pos: { x: c.pos.x * k, y: c.pos.y * k, z: c.pos.z * k }, sources: s.sources };
  });
}

// ชนิดดาว: แคตตาล็อกเขียน "dM4" / "m" แทน "M4 V" → แปลงก่อนให้ starType
export const catType = (sp) =>
  starType(String(sp ?? "").trim().replace(/^s?d([OBAFGKM]\S*)/, "$1 V").replace(/^([obafgkm])(?![a-z])/, (c) => c.toUpperCase()));

export const catId = (id) => `hyg-${id}`;
export const isCatId = (id) => /^hyg-\d+$/.test(String(id ?? ""));

// ดาว → จุดหมาย (ชั้น stars; ไกลกว่าขอบชั้น = ชั้น galaxy)
export function catDest(c) {
  return {
    id: catId(c.id), name: c.name, aliases: c.hip ? [`HIP ${c.hip}`] : [], layer: c.d > EDGE_LY ? "galaxy" : "stars", kind: "catalog",
    type: c.spect ? catType(c.spect) : "Star", facts: [], sources: [HYG_SRC, ...(c.sources ?? [])], cat: c,
    pos: c.pos, distanceLy: c.d,
  };
}

// ดาวที่มีชื่อเฉพาะ (เข้ารายการค้นหา)
export const named = (dests, pack) => {
  const ids = new Set(pack?.named ?? []);
  return dests.filter((d) => ids.has(d.cat.id));
};

// ดาวที่สว่างสุด n ดวงแรก (มีป้ายชื่อบนจอ); ไม่รู้ความสว่าง = ท้ายสุด
export const brightest = (dests, n) =>
  [...dests].sort((a, b) => (a.cat.mag ?? 99) - (b.cat.mag ?? 99)).slice(0, n);

// จุดใกล้สุดบนจอภายใน px (ไม่นับที่อยู่หลังกล้อง); pts = [{ i, x, y, front }]
export function nearestPx(pts, x, y, px = 10) {
  let best = -1, bd = px * px;
  for (const p of pts) {
    if (!p.front) continue;
    const d = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (d <= bd) { bd = d; best = p.i; }
  }
  return best;
}

// แถวการ์ดของดาวแคตตาล็อก
export function catRows(c) {
  const nf = (v) => v.toLocaleString("en-US", { maximumFractionDigits: v >= 100 ? 0 : 2 });
  const rows = [
    { key: "dist", label: "Distance from Earth", value: `${nf(c.d)} light-years` },
    { key: "spec", label: "Spectral type", value: c.spect || "unknown" },
    { key: "mag", label: "Apparent magnitude", value: c.mag == null ? "unknown" : c.mag.toFixed(2) },
    { key: "con", label: "Constellation", value: c.con ? conName(c.con) : "unknown" },
    { key: "src", label: "Source", value: HYG_LABEL },
  ];
  return rows;
}
