// ชั้น Nearby stars — คณิต/ข้อมูลล้วน (ไม่ใช้ Three)
// หน่วย: ตำแหน่งระบบ = ปีแสง (กรอบ ecliptic เดียวกับชั้นสุริยะ), ภายในระบบ = AU
import { STARS, NAMES } from "./data/stars.js";

const RAD = Math.PI / 180;
const EPS = 23.4393 * RAD; // ความเอียงแกนโลก J2000
const DAY = 864e5;
const J2000 = Date.UTC(2000, 0, 1, 12);
const YEAR = 365.25; // วัน
const R_SUN_AU = 695700 / 149597870.7; // รัศมีดวงอาทิตย์เป็น AU

export const EDGE_LY = 100; // ขอบชั้น (ปีแสง)
export const OVERVIEW = "stars-overview";

const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);

// ชื่อ → id: ตัดอะพอสทรอฟี แล้วเหลือแค่ a-z0-9 กับขีด
export const slug = (s) =>
  String(s ?? "").normalize("NFD").replace(/[̀-ͯ'’ʼ]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

// RA/Dec (องศา) + ระยะ → {x,y,z} ปีแสง ในกรอบ ecliptic (x = จุดวสันตวิษุวัต, z = ขั้วเหนือ ecliptic)
export function raDecToXyz(raDeg, decDeg, distLy) {
  const a = raDeg * RAD, d = decDeg * RAD;
  const x = Math.cos(d) * Math.cos(a), y = Math.cos(d) * Math.sin(a), z = Math.sin(d);
  // หมุนรอบแกน x ด้วยมุมเอียง (equatorial → ecliptic)
  return {
    x: distLy * x,
    y: distLy * (y * Math.cos(EPS) + z * Math.sin(EPS)),
    z: distLy * (-y * Math.sin(EPS) + z * Math.cos(EPS)),
  };
}

// อุณหภูมิตัวแทนของแต่ละชนิดสเปกตรัม (ใช้แค่หาสี ไม่แสดงเป็นตัวเลข)
const TYPE_K = { O: 35000, B: 15000, A: 9000, F: 6800, G: 5700, K: 4500, M: 3200 };
const letter = (sp) => /^\s*(?:sd)?([OBAFGKM])/.exec(String(sp ?? ""))?.[1] ?? null;

// สีวัตถุดำโดยประมาณ (สูตรของ Tanner Helland) → 0xRRGGBB
export function starColor(tempK, spectralType = null) {
  let t = num(tempK) > 0 ? tempK : TYPE_K[letter(spectralType)];
  if (!t) return 0xffffff;
  t = Math.min(40000, Math.max(1000, t)) / 100;
  const c = (v) => Math.round(Math.min(255, Math.max(0, v)));
  const r = t <= 66 ? 255 : 329.698727446 * Math.pow(t - 60, -0.1332047592);
  const g = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * Math.pow(t - 60, -0.0755148492);
  const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  return (c(r) << 16) | (c(g) << 8) | c(b);
}

// กฎข้อ 3 ของเคปเลอร์: a (AU) = (M · P²)^(1/3), P เป็นปี
export const keplerAu = (periodDays, massSun) =>
  num(periodDays) > 0 && num(massSun) > 0 ? Math.cbrt(massSun * (periodDays / YEAR) ** 2) : null;

const archiveSrc = (host) => ({
  label: `NASA Exoplanet Archive: ${host}`,
  url: `https://exoplanetarchive.ipac.caltech.edu/overview/${encodeURIComponent(host)}`,
});

// รวมที่มาโดยไม่ซ้ำ url
const uniqSrc = (list) => {
  const seen = new Set();
  return list.filter((s) => s && (seen.has(s.url) ? false : seen.add(s.url)));
};
const uniqStr = (list) => [...new Set(list.filter(Boolean))];

// ค่าแรกที่เป็นตัวเลขจริง/ข้อความ จากรายการดาวเคราะห์ของโฮสต์
const first = (recs, k) => recs.map((r) => r[k]).find((v) => v != null && v !== "" && (typeof v !== "number" || Number.isFinite(v))) ?? null;

// บันทึกที่ใช้ได้: มีชื่อ, โฮสต์, ra/dec, ระยะ ≤ ขอบชั้น
const usable = (r) =>
  r && typeof r === "object" && r.name && r.hostStar &&
  num(r.ra) != null && num(r.dec) != null && num(r.distanceLy) != null && r.distanceLy <= EDGE_LY;

// ดาวรวมมา + ดาวเคราะห์จาก archive → ระบบดาว (เรียงใกล้→ไกล)
export function mergeSystems(bundled, planets, names = NAMES) {
  const groups = new Map(); // โฮสต์ → บันทึก
  for (const r of Array.isArray(planets) ? planets : []) {
    if (!usable(r)) continue;
    if (!groups.has(r.hostStar)) groups.set(r.hostStar, []);
    groups.get(r.hostStar).push(r);
  }

  const out = [];
  for (const b of bundled ?? []) {
    if (num(b.ra) == null || num(b.dec) == null || num(b.distanceLy) == null) continue;
    if (b.distanceLy > EDGE_LY && !b.edge) continue;
    const recs = (b.archiveHost && groups.get(b.archiveHost)) || [];
    if (b.archiveHost) groups.delete(b.archiveHost);
    out.push(build(b, recs));
  }
  for (const [host, recs] of groups) {
    const n = names?.[host];
    out.push(build({
      id: slug(n?.name ?? host), name: n?.name ?? host, aliases: n?.aliases ?? [], archiveHost: host,
      ra: recs[0].ra, dec: recs[0].dec, distanceLy: recs[0].distanceLy,
      facts: [], sources: n?.sources ?? [],
    }, recs));
  }

  out.sort((a, b) => a.distanceLy - b.distanceLy);
  // กัน id ซ้ำ (ระบบ + ดาวเคราะห์)
  const used = new Set();
  const take = (id) => {
    let v = id || "star", k = 2;
    while (used.has(v)) v = `${id}-${k++}`;
    used.add(v);
    return v;
  };
  for (const s of out) {
    s.id = take(s.id);
    for (const p of s.planets) { p.id = take(p.id); p.hostId = s.id; }
  }
  return out;
}

function build(b, recs) {
  const host = b.archiveHost ?? null;
  const star = {
    tempK: num(b.tempK) ?? first(recs, "starTempK"),
    radiusSun: num(b.radiusSun) ?? first(recs, "starRadiusSun"),
    massSun: num(b.massSun) ?? first(recs, "starMassSun"),
    spectralType: b.spectralType ?? first(recs, "spectralType"),
  };
  star.color = starColor(star.tempK, star.spectralType);
  const d = b.edge ? Math.min(b.distanceLy, EDGE_LY) : b.distanceLy; // ดาวขอบ: วาดที่ขอบชั้น
  const s = {
    id: b.id ?? slug(b.name), name: b.name,
    aliases: uniqStr([...(b.aliases ?? []), host !== b.name ? host : null]),
    kind: "system", archiveHost: host,
    pos: raDecToXyz(b.ra, b.dec, d), distanceLy: b.distanceLy, star,
    planets: recs.map((r) => planetOf(r, star.massSun)).sort(
      (p, q) => (p.orbitAu ?? Infinity) - (q.orbitAu ?? Infinity) || p.name.localeCompare(q.name)),
    facts: [...(b.facts ?? [])],
    sources: uniqSrc([...(b.sources ?? []), recs.length ? archiveSrc(host) : null]),
  };
  if (b.companion) s.companion = { ...b.companion, color: starColor(b.companion.tempK, b.companion.spectralType) };
  if (b.edge) s.edge = true;
  if (b.anchor) s.anchor = true;
  return s;
}

function planetOf(r, massSun) {
  let orbitAu = num(r.orbitAu), est = false;
  if (orbitAu == null) {
    orbitAu = keplerAu(r.periodDays, num(r.starMassSun) ?? massSun);
    est = orbitAu != null;
  }
  return {
    id: slug(r.name), name: r.name, hostId: null,
    radiusEarth: num(r.radiusEarth), orbitAu, periodDays: num(r.periodDays), orbitEstimated: est,
    discYear: num(r.discYear), discMethod: r.discMethod ?? null,
    sources: [archiveSrc(r.hostStar)],
  };
}

// ขนาดวาดในกรอบระบบ (AU)
const STAR_K = 0.17; // ดวงอาทิตย์ = 0.17 AU เท่ากับโหมดพอดีตาของชั้นสุริยะ
const STAR_P = 0.5; // ยกกำลัง: ดาวยักษ์ไม่ใหญ่เกินเหตุ
const INNER = 2.5; // วงในสุดอยู่ที่ 2.5 เท่ารัศมีดาว
const STEP = 1.15; // วงถัดไปห่างอย่างน้อย 15%
const EXTRA = 1.4; // วงสมมติ (ไม่รู้ระยะ) ห่างกัน 40%

// รัศมีวาดของดาว: กฎยกกำลัง แต่ไม่เล็กกว่าขนาดจริง
const fitStar = (rSun) => {
  const r = num(rSun) > 0 ? rSun : 1;
  return Math.max(STAR_K * Math.pow(r, STAR_P), r * R_SUN_AU);
};

// วางดาว ดาวคู่ และวงโคจร (AU): ระยะวาดเพิ่มตามระยะจริงเสมอ วงในสุดอยู่นอกดาว
export function systemLayout(system) {
  let starR = fitStar(system.star?.radiusSun);
  const planets = system.planets ?? [];
  const known = planets.filter((p) => num(p.orbitAu) > 0).sort((a, b) => a.orbitAu - b.orbitAu);
  const unknown = planets.filter((p) => !(num(p.orbitAu) > 0));
  // ขยายทุกวงด้วยตัวคูณเดียว (คงสัดส่วน) จนวงในสุดพ้นดาว
  const k = known.length ? Math.max(1, (INNER * starR) / known[0].orbitAu) : 1;

  const orbits = [];
  let last = 0;
  for (const p of known) {
    const a = Math.max(p.orbitAu * k, last * STEP);
    orbits.push({ planetId: p.id, drawAu: a, estimated: false });
    last = a;
  }
  for (const p of unknown) {
    const a = last ? last * EXTRA : INNER * starR;
    orbits.push({ planetId: p.id, drawAu: a, estimated: true });
    last = a;
  }
  // เพดาน: ดาวต้องเล็กกว่า 0.6 เท่าวงในสุด
  if (orbits.length) starR = Math.min(starR, 0.59 * orbits[0].drawAu);

  const out = { starR, orbits };
  const c = system.companion;
  if (c && num(c.sepAu) > 0) {
    const offsetAu = c.sepAu * k;
    out.companion = { offsetAu, r: Math.min(fitStar(c.radiusSun), 0.3 * offsetAu) };
  }
  return out;
}

// แฮชชื่อ → 0..1 (FNV-1a)
function hash01(s) {
  let h = 0x811c9dc5;
  for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return h / 4294967296;
}

// มุมบนวงโคจร (เรเดียน): เฟสเริ่มจากชื่อ (สมมติ) + เดินตามคาบ
export function planetAngle(planet, date) {
  const a0 = hash01(planet.name) * 2 * Math.PI;
  const P = num(planet.periodDays);
  if (!(P > 0)) return a0;
  const t = (+date - J2000) / DAY;
  return a0 + (2 * Math.PI * t) / P;
}

// ชนิดดาวจากสเปกตรัม (ไม่เดา: ไม่มีชั้นความสว่างก็บอกแค่ชนิด)
const DWARF = { M: "Red dwarf", K: "Orange dwarf", G: "Yellow dwarf" };
export function starType(sp) {
  const s = String(sp ?? "");
  const L = letter(s);
  if (/^\s*[LTY]\d/.test(s)) return "Brown dwarf";
  if (!L) return /^\s*D/.test(s) ? "White dwarf" : "Star";
  const c = /(?:^|[^A-Za-z])(III|II|IV|VI|V|I)(?:ab|a|b)?(?![A-Za-z])/.exec(s)?.[1];
  if (c === "I") return L === "M" ? "Red supergiant" : `${L}-type supergiant`;
  if (c === "II" || c === "III") return L === "M" ? "Red giant" : `${L}-type giant`;
  if (c === "IV") return `${L}-type subgiant`;
  if (c === "V") return DWARF[L] ?? `${L}-type main-sequence star`;
  return `${L}-type star`;
}

// ระบบ → จุดหมาย (ระบบ ตามด้วยดาวเคราะห์ของมัน)
export function starDestinations(systems) {
  const out = [];
  for (const s of systems) {
    const type = s.anchor ? "Our home star system"
      : [s.star, s.companion].filter(Boolean).map((x) => starType(x.spectralType)).join(" + ");
    out.push({
      id: s.id, name: s.name, aliases: s.aliases, layer: "stars", kind: s.anchor ? "anchor" : "system",
      type, facts: s.facts, sources: s.sources, system: s,
    });
    for (const p of s.planets) {
      const L = /\s([a-z])$/.exec(p.name)?.[1];
      const aliases = L ? uniqStr([`${s.name} ${L}`, s.archiveHost ? `${s.archiveHost} ${L}` : null]).filter((x) => x !== p.name) : [];
      out.push({
        id: p.id, name: p.name, aliases, layer: "stars", kind: "exoplanet", type: "Exoplanet",
        facts: [], sources: uniqSrc([...p.sources, ...s.sources]), hostId: s.id, system: s, planet: p,
      });
    }
  }
  return out;
}

// id จากลิงก์ → id ที่มีอยู่ / ดาวแม่ของดาวเคราะห์ที่หายไป / ภาพรวมชั้น
export function resolveId(id, dests) {
  const v = String(id ?? "").toLowerCase();
  if (v === "sun") return "sun";
  if (v === OVERVIEW) return OVERVIEW;
  if (v && dests.some((d) => d.id === v)) return v;
  const m = /^(.+)-[a-z]$/.exec(v); // รูปแบบดาวเคราะห์: <โฮสต์>-<ตัวอักษร>
  if (m) {
    const host = dests.find((d) => (d.kind === "system" || d.kind === "anchor") &&
      [d.id, ...(d.aliases ?? [])].some((a) => slug(a) === m[1]));
    if (host) return host.id;
  }
  return OVERVIEW;
}

export { STARS, NAMES };
