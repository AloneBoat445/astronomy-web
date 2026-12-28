// ค้นหาจุดหมาย — ไม่สนตัวพิมพ์/สำเนียง/ʻokina/อะพอสทรอฟี
import { DESTINATIONS as BASE } from "./data/destinations.js";
import { SOLAR_MORE } from "./data/solar-more.js";
import { STARS, mergeSystems, starDestinations } from "./stars.js";
import { galaxyDestinations } from "./galaxy.js";
import { FAMOUS_PLANETS, FAMOUS_STARS, OORT } from "./data/famous.js";
import { cosmosDestinations, groupDestinations } from "./outer.js";
import exo from "../data/exoplanets.json";

export const DESTINATIONS = [...BASE, ...SOLAR_MORE]; // ชั้นสุริยะ
// ชั้นดาวใกล้: ดาวรวมมา + ดาวเคราะห์จาก archive
// (ดาวเคราะห์ของดาวเด่นที่ข้อมูลรายวันมีแล้ว ใช้ของรายวัน)
const daily = new Set(exo.map((p) => p.hostStar));
export const SYSTEMS = mergeSystems([...STARS, ...FAMOUS_STARS], [...exo, ...FAMOUS_PLANETS.filter((p) => !daily.has(p.hostStar))]);
const [sun, ...others] = starDestinations(SYSTEMS);
export const STAR_DESTS = [sun, OORT, ...others]; // เมฆออร์ตอยู่ถัดจากระบบสุริยะ
// ชั้น Milky Way
export const GALAXY_DESTS = galaxyDestinations();
// ชั้นนอกทางช้างเผือก: กลุ่มท้องถิ่น + เอกภพใกล้เรา (ลาเนียเคีย)
export const GROUP_DESTS = groupDestinations();
export const COSMOS_DESTS = cosmosDestinations();
export const ALL = [...DESTINATIONS, ...STAR_DESTS, ...GALAXY_DESTS, ...GROUP_DESTS, ...COSMOS_DESTS]; // ทุกชั้น

// ดาวแคตตาล็อก HYG (โหลดทีหลังตอนเปิดชั้นดาว): id → จุดหมาย; FOUND = ที่มีชื่อเฉพาะ (ค้นหาได้)
export const CAT = new Map();
export const FOUND = [];
const OWN = new Set(STAR_DESTS.map((d) => d.name)); // ดาวที่รวมมาแล้ว (Betelgeuse): ค้นเจอที่เดียว
export function addCatalog(dests, namedDests = []) {
  for (const d of dests) CAT.set(d.id, d);
  FOUND.push(...namedDests.filter((d) => !OWN.has(d.name)));
}

// ค้นแคตตาล็อก: ชื่อเฉพาะก่อน; พิมพ์ ≥ 3 ตัว = ค้นเลข HIP/Gliese ของทุกดวงด้วย
export function searchCatalog(q, n = 12) {
  if (!norm(q ?? "")) return [];
  const a = searchDestinations(q, FOUND).slice(0, n);
  if (a.length >= n || norm(q).length < 3) return a;
  const has = new Set(a.map((d) => d.id));
  return [...a, ...searchDestinations(q, [...CAT.values()]).filter((d) => !has.has(d.id) && !OWN.has(d.name))].slice(0, n);
}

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
    if (norm(d.name) === q) { scored.push({ d, best: -1, i }); return; } // ชื่อตรงเป๊ะมาก่อนชื่ออื่นของวัตถุอื่น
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
