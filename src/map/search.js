// ค้นหาจุดหมาย — ไม่สนตัวพิมพ์/สำเนียง/ʻokina/อะพอสทรอฟี
import { DESTINATIONS } from "./data/destinations.js";

export { DESTINATIONS };

// ทำให้ข้อความเทียบกันได้
const norm = (s) =>
  String(s).normalize("NFD").replace(/[̀-ͯʻ'’‘ʼ]/g, "").toLowerCase().trim();

export function findDestination(id) {
  return DESTINATIONS.find((d) => d.id === id) ?? null;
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
