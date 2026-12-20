// แปลง response จาก API ให้เป็นรูปแบบที่หน้าเว็บใช้
// ถ้าข้อมูลใช้ไม่ได้ -> throw เพื่อให้สคริปต์เก็บไฟล์เก่าไว้

const str = (v) => (typeof v === "string" ? v.trim() : "");

// APOD: ภาพ/วิดีโอดาราศาสตร์ประจำวันของ NASA
export function parseApod(json) {
  const title = str(json?.title);
  const url = str(json?.url);
  const mediaType = json?.media_type;
  // บางวัน API ส่งโลโก้/ชื่อเว็บมาแทนภาพจริง -> ถือว่าใช้ไม่ได้ ไปลองวันก่อนหน้า
  const looksBroken = /logo/i.test(url) || title === "NASA Science";
  if (!title || !url || looksBroken || (mediaType !== "image" && mediaType !== "video")) {
    throw new Error("bad apod");
  }
  return {
    date: str(json.date),
    title,
    mediaType,
    url,
    // ภาพความละเอียดสูง (มีเฉพาะวันที่เป็นรูป)
    hd: mediaType === "image" ? str(json.hdurl) || null : null,
    credit: str(json.copyright).replace(/\s+/g, " ") || "NASA",
    // มีเจ้าของลิขสิทธิ์ (ไม่ใช่ภาพของ NASA) → ไม่แสดงภาพบนเว็บเรา ให้ลิงก์ไปดูที่ APOD แทน
    copyrighted: Boolean(str(json.copyright).trim()),
    // ตัดข้อความ "Tomorrow's picture: ..." ที่ติดมาท้ายคำอธิบาย
    explanation: str(json.explanation).replace(/\s*Tomorrow's picture:.*$/s, "").trim(),
  };
}

const num = (v) => {
  const n = typeof v === "number" ? v : parseFloat(v);
  return Number.isFinite(n) ? n : null;
};
const PC_TO_LY = 3.26156;

// JPL SBDB: ข้อมูลวงโคจรของดาวหาง/ดาวเคราะห์น้อย 1 ดวง
export function parseSbdb(json) {
  const name = str(json?.object?.fullname);
  if (!name) throw new Error("bad sbdb");
  const el = (key) => json.orbit?.elements?.find((e) => e.name === key)?.value;
  const diameter = json.phys_par?.find((p) => p.name === "diameter")?.value;
  return {
    name,
    orbitClass: str(json.object.orbit_class?.name) || "Unknown",
    eccentricity: num(el("e")),
    diameterKm: num(diameter),
  };
}

// NASA Exoplanet Archive (TAP, JSON rows)
// ไม่ใช้ top/order by: TAP ของ archive ตัด top ก่อนเรียง -> ได้ 12 แถวสุ่ม (ดู docs/data-notes)
export const exoQuery =
  "select pl_name,hostname,ra,dec,sy_dist,sy_plx,pl_rade,pl_orbsmax,pl_orbper,st_teff,st_rad,st_mass,st_spectype,disc_year,discoverymethod from pscomppars where sy_dist < 30";

// ระยะ (pc): ใช้ parallax ก่อน (sy_dist ของ archive ผิดบางดาว เช่น GJ 411) ไม่มีค่อยใช้ sy_dist
const parsecs = (r) => {
  const plx = num(r.sy_plx);
  return plx !== null && plx > 0 ? 1000 / plx : num(r.sy_dist);
};

// ไม่รู้ระยะ -> ไว้ท้ายสุด
const far = (d) => (d === null ? Infinity : d);

// เก็บดาวเคราะห์ทุกดวงของ n ระบบที่ใกล้ที่สุด เรียงตามระยะ แล้วตามคาบโคจร
export function nearestSystems(planets, n = 12) {
  const dist = new Map();
  for (const p of planets) dist.set(p.hostStar, Math.min(dist.get(p.hostStar) ?? Infinity, far(p.distanceLy)));
  const hosts = new Set([...dist].sort((a, b) => a[1] - b[1]).slice(0, n).map(([h]) => h));
  return planets
    .filter((p) => hosts.has(p.hostStar))
    .sort((a, b) =>
      far(a.distanceLy) - far(b.distanceLy) ||
      a.hostStar.localeCompare(b.hostStar) ||
      far(a.periodDays) - far(b.periodDays));
}

export function parseExoplanets(rows) {
  if (!Array.isArray(rows) || rows.length === 0) throw new Error("bad exoplanets");
  const planets = rows
    .filter((r) => str(r?.pl_name))
    .map((r) => {
      const pc = parsecs(r);
      return {
        name: str(r.pl_name),
        hostStar: str(r.hostname),
        radiusEarth: num(r.pl_rade),
        distanceLy: pc === null ? null : Math.round(pc * PC_TO_LY * 100) / 100,
        ra: num(r.ra),
        dec: num(r.dec),
        orbitAu: num(r.pl_orbsmax),
        periodDays: num(r.pl_orbper),
        starTempK: num(r.st_teff),
        starRadiusSun: num(r.st_rad),
        starMassSun: num(r.st_mass),
        spectralType: str(r.st_spectype) || null,
        discYear: num(r.disc_year),
        discMethod: str(r.discoverymethod) || null,
      };
    });
  // ต้องมีอย่างน้อย 1 แถวที่แผนที่ใช้ได้ (มี ra, dec, ระยะ) ไม่งั้นเก็บไฟล์เก่าไว้
  const ok = (p) => p.ra !== null && p.dec !== null && p.distanceLy !== null;
  if (!planets.some(ok)) throw new Error("bad exoplanets");
  return nearestSystems(planets);
}

// NASA NeoWs feed: ดาวเคราะห์น้อยที่ผ่านใกล้โลกช่วง 7 วัน เรียงจากใกล้สุด
export function parseNeo(json) {
  const days = json?.near_earth_objects;
  if (!days || typeof days !== "object") throw new Error("bad neo");
  return Object.values(days)
    .flat()
    .map((o) => {
      const ca = o.close_approach_data?.[0];
      return {
        name: str(o.name),
        diameterMax: num(o.estimated_diameter?.meters?.estimated_diameter_max),
        missKm: num(ca?.miss_distance?.kilometers),
        hazardous: Boolean(o.is_potentially_hazardous_asteroid),
        date: str(ca?.close_approach_date),
      };
    })
    .filter((o) => o.name && o.missKm !== null)
    .sort((a, b) => a.missKm - b.missKm);
}

// Launch Library 2: การปล่อยจรวดที่กำลังจะมาถึง
export function parseLaunches(json) {
  if (!Array.isArray(json?.results)) throw new Error("bad launches");
  return json.results
    .map((r) => ({
      name: str(r.name),
      net: str(r.net),
      provider: str(r.launch_service_provider?.name) || str(r.lsp_name) || "Unknown",
    }))
    .filter((r) => r.name && r.net);
}
