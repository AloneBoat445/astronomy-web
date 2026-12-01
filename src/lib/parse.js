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
export function parseExoplanets(rows) {
  if (!Array.isArray(rows) || rows.length === 0) throw new Error("bad exoplanets");
  return rows
    .filter((r) => str(r?.pl_name))
    .map((r) => {
      const pc = num(r.sy_dist);
      return {
        name: str(r.pl_name),
        hostStar: str(r.hostname),
        radiusEarth: num(r.pl_rade),
        distanceLy: pc === null ? null : Math.round(pc * PC_TO_LY * 100) / 100,
      };
    });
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
