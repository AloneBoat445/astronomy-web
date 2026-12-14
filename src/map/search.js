// ค้นหาจุดหมาย — ไม่สนตัวพิมพ์/สำเนียง/ʻokina/อะพอสทรอฟี
import { DESTINATIONS } from "./data/destinations.js";
import { STARS, mergeSystems, starDestinations } from "./stars.js";
import { galaxyDestinations } from "./galaxy.js";
import exo from "../data/exoplanets.json";

// ชั้นดาวใกล้: ดาวรวมมา + ดาวเคราะห์จาก archive
export const SYSTEMS = mergeSystems(STARS, exo);
export const STAR_DESTS = starDestinations(SYSTEMS);
// ชั้น Milky Way
export const GALAXY_DESTS = galaxyDestinations();
export const ALL = [...DESTINATIONS, ...STAR_DESTS, ...GALAXY_DESTS]; // ทุกชั้น

export { DESTINATIONS };

// ทำให้ข้อความเทียบกันได้
const norm = (s) =>
  String(s).normalize("NFD").replace(/[̀-ͯʻ'’‘ʼ]/g, "").toLowerCase().trim();

// ค่าเริ่มต้นค้นเฉพาะชั้นสุริยะ (ส่ง ALL เพื่อค้นทุกชั้น)
export function findDestination(id, list = DESTINATIONS) {
  return list.find((d) => d.id === id) ?? null;
}

export function searchDestinations(query, list = DESTINATIONS) {
  const q = norm(query ?? "");
  if (!q) return [...list];
  const scored = [];
  list.forEach((d, i) => {
    const keys = [d.id, d.name, ...d.aliases].map(norm);
    let best = 2;
    for (const k of keys) {
      if (k.startsWith(q)) { best = 0; break; }
      if (k.includes(q)) best = 1;
    }
    if (best < 2) scored.push({ d, best, i });
  });
  scored.sort((a, b) => a.best - b.best || a.i - b.i);
  return scored.map((s) => s.d);
}
