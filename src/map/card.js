// ข้อมูลบนการ์ด — คณิตล้วน (ไม่ยุ่ง DOM)
// ทุกตัวเลขที่โชว์ต้องมีที่มาใน sources
import { formatDistance } from "./units.js";
import { distanceFromEarthKm, MOON_KM } from "./bodies.js";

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
  if (dest.id === "moon") {
    return { key: "dist", label: "Distance from Earth", value: `${formatDistance(MOON_KM)} (average)` };
  }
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

// trueScale = โหมดสเกลจริง (ข้อความดวงจันทร์ต้องตรงกับที่วาด)
export function cardInfo(dest, date, sbdb = null, trueScale = false) {
  const rows = [distRow(dest, date)];
  if (dest.radiusKm) rows.push({ key: "radius", label: "Radius", value: `${nf(dest.radiusKm)} km` });
  const live = liveRow(dest, sbdb);
  if (live) rows.push(live);

  // ที่มา: ของวัตถุเอง + ที่มาของระยะที่คำนวณ + ข้อมูลสด
  const src = [...dest.sources];
  const calc = dest.id !== "earth" && dest.id !== "moon"; // ระยะคำนวณจากวงโคจร
  if (calc) src.push(JPL_POS); // ตำแหน่งโลก (และดาวเคราะห์)
  if (calc && dest.kind === "visitor") src.push(JPL_SBDB); // ธาตุวงโคจรของวัตถุ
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
    readMore: dest.articleSlug ? `/explore/${dest.articleSlug}/` : null,
    replay: dest.kind === "visitor",
    note: dest.id !== "moon" ? null
      : trueScale ? "Shown at its real size and distance."
      : "Drawn much closer to Earth than it really is (not to scale).",
  };
}
