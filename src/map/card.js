// ข้อมูลบนการ์ด — คณิตล้วน (ไม่ยุ่ง DOM)
// ทุกตัวเลขที่โชว์ต้องมีที่มาใน sources
import { readLink } from "./read.js";
import { formatDistance } from "./units.js";
import { craft, distanceFromEarthKm, MOON_KM, TRUE_MIN } from "./bodies.js";
import { AU_KM } from "./units.js";
import { PLANETS } from "./data/planets.js";
import { catRows } from "./catalog.js";

export const JPL_POS = {
  label: "JPL: Approximate Positions of the Planets",
  url: "https://ssd.jpl.nasa.gov/planets/approx_pos.html",
};
export const JPL_SBDB = {
  label: "JPL Small-Body Database",
  url: "https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html",
};

const nf = (n) => n.toLocaleString("en-US", { maximumFractionDigits: 0 });

// วันที่แบบอ่านง่าย (UTC)
export const fmtDate = (d) =>
  d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });

// แถวระยะจากโลก (คำนวณใหม่ตามวันที่ของนาฬิกา)
export function distRow(dest, date) {
  if (dest.id === "earth") return { key: "dist", label: "Distance from Earth", value: "You are here" };
  if (dest.kind === "region") return { key: "dist", label: "Where", value: dest.span };
  if (dest.id === "moon") {
    return { key: "dist", label: "Distance from Earth", value: `${formatDistance(MOON_KM)} (average)` };
  }
  const c = dest.kind === "craft" && craft(dest.id);
  if (c && date.getTime() < Date.parse(c.from)) return { key: "dist", label: "Distance from Earth", value: `Shown from ${fmtDate(new Date(c.from))}` };
  return {
    key: "dist",
    label: "Distance from Earth",
    value: formatDistance(distanceFromEarthKm(dest.id, date)),
    note: `on ${fmtDate(date)}`,
  };
}

// ข้อมูลสด: sbdb.json ของ 'Oumuamua เท่านั้น
function liveRow(dest, sbdb) {
  if (dest.id !== "oumuamua" || !sbdb) return null;
  if (sbdb.pending || !Number.isFinite(sbdb.eccentricity)) {
    return { key: "live", pending: true, label: "Live data", value: "Appears after the daily update runs." };
  }
  return {
    key: "live",
    label: "Eccentricity (live, JPL SBDB)",
    value: sbdb.eccentricity.toFixed(3),
    note: "above 1 = escaping the Sun",
  };
}

// ตัวเลขแบบอ่านง่าย: ≥ 100 ไม่มีทศนิยม, ≥ 0.1 สองตำแหน่ง, เล็กกว่านั้น 3 หลักนัยสำคัญ
const fx = (v) =>
  v >= 100 ? nf(v)
  : v >= 0.1 ? v.toLocaleString("en-US", { maximumFractionDigits: 2 })
  : v.toLocaleString("en-US", { maximumSignificantDigits: 3 });
const isNum = (v) => typeof v === "number" && Number.isFinite(v);
const ly = (v) => `${v >= 100 ? nf(v) : v.toFixed(2)} light-years`;
const unknown = (key, label) => ({ key, label, value: "unknown" });

export const ORBIT_NOTE = "Position along the orbit is illustrative.";

export const FAR_NOTE = "Measured by parallax. Beyond about 1,000 light-years the distance can be far off.";
// การ์ดดาวแคตตาล็อก (ทั้งชั้นดาวใกล้และชั้น Milky Way)
const catCard = (dest) => ({
  id: dest.id, name: dest.name, type: dest.type, rows: catRows(dest.cat), facts: [], sources: dest.sources,
  readMore: readLink(dest), replay: false, note: dest.cat.d > 1000 ? FAR_NOTE : null,
});

// การ์ดชั้นดาวใกล้: ระบบดาว / ดาวเคราะห์นอกระบบ / จุดกลับบ้าน
function starCard(dest) {
  if (dest.kind === "region") return { id: dest.id, name: dest.name, type: dest.type, rows: [{ key: "dist", label: "Where", value: dest.span }], facts: dest.facts, sources: dest.sources, readMore: readLink(dest), replay: false, note: dest.note };
  const s = dest.system;
  const rows = [];
  let note = null;
  if (dest.kind === "anchor") {
    rows.push({ key: "dist", label: "Distance from Earth", value: "You are here" });
  } else if (dest.kind === "system") {
    const st = s.star, c = s.companion;
    rows.push({ key: "spec", label: "Spectral type", value: st.spectralType ?? "unknown" });
    rows.push({ key: "dist", label: "Distance from Earth", value: ly(s.distanceLy), ...(s.edge ? { note: "drawn at the layer edge" } : {}) });
    rows.push(isNum(st.tempK) ? { key: "temp", label: "Temperature", value: `${nf(st.tempK)} K` } : unknown("temp", "Temperature"));
    rows.push(isNum(st.radiusSun) ? { key: "radius", label: "Radius", value: `${fx(st.radiusSun)} × Sun` } : unknown("radius", "Radius"));
    if (c) {
      const bits = [c.spectralType, isNum(c.tempK) ? `${nf(c.tempK)} K` : null, isNum(c.radiusSun) ? `${fx(c.radiusSun)} × Sun` : null];
      rows.push({ key: "comp", label: "Companion", value: `${c.name} (${bits.filter(Boolean).join(", ")})` });
      rows.push({ key: "sep", label: "Average separation", value: `${fx(c.sepAu)} AU` });
    }
    const n = s.planets.length;
    rows.push({ key: "planets", label: "Planets", value: n ? `${n} known planet${n > 1 ? "s" : ""}` : "None known" });
    if (s.edge) note = `Too far for this map: drawn at the layer edge in its real direction. Its real distance is about ${ly(s.distanceLy)}.`;
  } else {
    const p = dest.planet;
    rows.push(isNum(p.radiusEarth) ? { key: "radius", label: "Radius", value: `${fx(p.radiusEarth)} × Earth` } : unknown("radius", "Radius"));
    rows.push(isNum(p.periodDays)
      ? { key: "period", label: "Orbital period", value: `${p.periodDays < 100 ? p.periodDays.toFixed(2) : nf(p.periodDays)} days` }
      : unknown("period", "Orbital period"));
    rows.push(isNum(p.orbitAu)
      ? { key: "orbit", label: "Distance from its star", value: `${fx(p.orbitAu)} AU`,
          ...(p.orbitEstimated ? { note: "estimated from its period and the star's mass" } : {}) }
      : unknown("orbit", "Distance from its star"));
    rows.push({ key: "host", label: "Host star", value: s.name });
    rows.push({ key: "dist", label: "Distance from Earth", value: ly(s.distanceLy) });
    if (isNum(p.discYear)) {
      rows.push({ key: "disc", label: "Discovered", value: [p.discYear, p.discMethod].filter(Boolean).join(" · ") });
    }
    note = isNum(p.orbitAu) ? ORBIT_NOTE : `${ORBIT_NOTE} Its distance from the star is unknown, so the orbit is drawn for illustration.`;
  }
  return {
    id: dest.id, name: dest.name, type: dest.type, rows,
    facts: dest.facts, sources: dest.sources, readMore: readLink(dest), replay: false, note,
  };
}

export const ARM_NOTE = "The Sun's position is real; the spiral arms are an illustration.";

// การ์ดชั้น Milky Way: ระยะจากดวงอาทิตย์ (ปีแสง, kpc ของเปเปอร์เป็นหมายเหตุ)
function galaxyCard(dest) {
  const row = dest.span || dest.kind === "region"
    ? { key: "dist", label: "Distance from the Sun", value: dest.span ?? "100 to 3,000 light-years" }
    : dest.here
    ? { key: "dist", label: "Distance from the Sun", value: "The Sun lies inside it", note: `marker drawn ${nf(dest.distanceLy)} light-years along the arm` }
    : { key: "dist", label: "Distance from the Sun", value: ly(dest.distanceLy),
        ...(isNum(dest.kpc) ? { note: `${dest.kpc.toLocaleString("en-US", { maximumFractionDigits: 3 })} kpc` } : {}) };
  return {
    id: dest.id, name: dest.name, type: dest.type, rows: [row],
    facts: dest.facts, sources: dest.sources, readMore: readLink(dest), replay: false,
    note: dest.here ? ARM_NOTE : dest.note ?? null,
  };
}

// การ์ดชั้นนอกทางช้างเผือก: ระยะเป็นล้านปีแสง (ค่าในเปเปอร์เป็นหมายเหตุ)
const mlyText = (v) => `${v.toLocaleString("en-US", { maximumFractionDigits: v < 10 ? 2 : v < 100 ? 1 : 0 })} million light-years`;
function outerCard(dest) {
  const v = dest.distanceLy;
  const pc = dest.mpc < 1 ? `${nf(dest.mpc * 1000)} kpc` : `${dest.mpc} Mpc`;
  const row = dest.kind === "region"
    ? { key: "dist", label: "Distance from the Sun", value: dest.span ?? "The Sun lies inside it" }
    : { key: "dist", label: "Distance from the Sun", value: v < 1e6 ? ly(Math.round(v / 1000) * 1000) : mlyText(v / 1e6), note: pc };
  return {
    id: dest.id, name: dest.name, type: dest.type, rows: [row, ...(dest.rows ?? [])],
    facts: dest.facts, sources: dest.sources, readMore: readLink(dest), replay: false, note: dest.note ?? null,
  };
}

const SMALL_KINDS = new Set(["dwarf", "asteroid", "comet"]);
const tinyAtTrue = (d) => d.radiusKm / AU_KM < TRUE_MIN; // ถูกบังคับขนาดต่ำสุดตอนสเกลจริง
const parentName = (id) => PLANETS.find((p) => p.id === id)?.name ?? (id === "pluto" ? "Pluto" : id);

// หมายเหตุใต้การ์ด: ดวงจันทร์/บริวารต้องตรงกับที่วาด; วัตถุเล็กวาดใหญ่กว่าจริงในโหมดพอดีตา
function noteFor(dest, trueScale) {
  if (dest.id === "moon") {
    return trueScale ? "Shown at its real size and distance." : "Drawn much closer to Earth than it really is (not to scale).";
  }
  if (dest.kind === "moon" && dest.parent) {
    return trueScale
      ? `${tinyAtTrue(dest) ? "Shown at its real distance, but at a minimum size because it is tiny." : "Shown at its real size and distance."} Its position along the orbit is illustrative.`
      : `Drawn much closer to ${parentName(dest.parent)} than it really is (not to scale). Its position along the orbit is illustrative.`;
  }
  if (dest.kind === "craft") return "The probe is drawn millions of times larger than it is. Its path is worked out from its measured position and speed.";
  if (SMALL_KINDS.has(dest.kind)) {
    if (!trueScale) return "Drawn larger than its real size so it can be seen (not to scale).";
    return tinyAtTrue(dest) ? "Too small to see at true scale, so it is drawn at a minimum size." : null;
  }
  return null;
}

// trueScale = โหมดสเกลจริง (ข้อความดวงจันทร์ต้องตรงกับที่วาด)
export function cardInfo(dest, date, sbdb = null, trueScale = false) {
  if (dest.kind === "catalog") return catCard(dest);
  if (dest.layer === "stars") return starCard(dest);
  if (dest.layer === "galaxy") return galaxyCard(dest);
  if (dest.layer === "group" || dest.layer === "cosmos") return outerCard(dest);
  const rows = [distRow(dest, date)];
  if (dest.radiusKm) rows.push({ key: "radius", label: "Radius", value: `${fx(dest.radiusKm)} km` });
  const live = liveRow(dest, sbdb);
  if (live) rows.push(live);

  // ที่มา: ของวัตถุเอง + ที่มาของระยะที่คำนวณ + ข้อมูลสด
  const src = [...dest.sources];
  const calc = dest.id !== "earth" && dest.id !== "moon" && dest.kind !== "region"; // ระยะคำนวณจากวงโคจร
  if (calc) src.push(JPL_POS); // ตำแหน่งโลก (และดาวเคราะห์)
  if (calc && (dest.kind === "visitor" || SMALL_KINDS.has(dest.kind))) src.push(JPL_SBDB); // ธาตุวงโคจรของวัตถุ
  if (live && !live.pending) src.push(JPL_SBDB);
  const seen = new Set();
  const sources = src.filter((s) => (seen.has(s.url) ? false : seen.add(s.url)));

  return {
    id: dest.id,
    name: dest.name,
    type: dest.type,
    rows,
    facts: dest.facts,
    sources,
    readMore: readLink(dest),
    replay: dest.kind === "visitor",
    note: dest.note ?? noteFor(dest, trueScale),
  };
}
