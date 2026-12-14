// ลิงก์ #/map/<id> — คณิตล้วน
import { resolveId, OVERVIEW } from "./stars.js";
import { GALAXY_OV } from "./galaxy.js";

// คืน id (ตัวพิมพ์เล็ก) หรือ null ถ้าไม่ใช่รูปแบบนี้
export function parseHash(hash) {
  const m = /^#\/map\/([a-z0-9-]+)\/?$/i.exec(String(hash ?? ""));
  return m ? m[1].toLowerCase() : null;
}

export const hashFor = (id) => `#/map/${id}`;

// id จากลิงก์ → id ที่จะไป / OVERVIEW (ภาพรวมชั้นดาว) / GALAXY_OV (ภาพรวม Milky Way) / null (ภาพรวมระบบสุริยะ แบบเฟส 1)
// รูปแบบดาวเคราะห์ (<โฮสต์>-<ตัวอักษร>) ที่ไม่มีแล้ว → ดาวแม่ → ภาพรวมชั้นดาว
export function routeId(id, dests) {
  const v = String(id ?? "").toLowerCase();
  if (!v) return null;
  if (v === OVERVIEW || v === GALAXY_OV || dests.some((d) => d.id === v)) return v;
  if (/^.+-[a-z]$/.test(v)) return resolveId(v, dests);
  return null;
}

// ชั้นของ id; solar-system = ภาพรวมระบบสุริยะ (ทางกลับบ้าน)
export function layerOf(id, dests) {
  if (id === OVERVIEW) return "stars";
  if (id === GALAXY_OV) return "galaxy";
  if (id === "solar-system") return "solar";
  const l = dests.find((d) => d.id === id)?.layer;
  return l === "stars" || l === "galaxy" ? l : "solar";
}
