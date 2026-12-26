// ซูมทะลุขอบชั้น — คณิตล้วน ไม่มี DOM
// นับก้าวซูมทิศเดียวกันที่ขอบ: ก้าวแรก = บอกใบ้, ครบ need ก้าวติดกัน = ข้ามชั้น; ซูมเล็ก ๆ ครั้งเดียวไม่ข้าม
import { ORDER } from "./layers.js";
import { OVERVIEW } from "./stars.js";
import { GALAXY_OV } from "./galaxy.js";
import { COSMOS_OV, GROUP_OV } from "./outer.js";

const LOCK_MS = 1200; // หลังข้าม: ไม่รับอินพุตอย่างน้อยเท่านี้

// push(dir, now) → "hint" | "go" | null; hold(now) = อินพุตที่ไม่นับ (ไม่อยู่ที่ขอบ/กำลัง warp) ล้างจำนวน
// seen(now) = อินพุตย่อยระหว่างก้าว (ทัชแพด) แค่จดเวลา; reset() = ล้างจำนวน
// หลัง "go" ล็อกจนครบ 1.2 วิ และท่าซูมเดิมหยุดแล้ว (เงียบเกิน resetMs) → ข้ามได้ครั้งเดียวต่อท่า (แรงเฉื่อยทัชแพด)
export function createEdge({ need = 3, resetMs = 600 } = {}) {
  let n = 0, dir = null, last = -Infinity, lock = false, until = -Infinity;
  function seen(now) {
    const gap = now - last;
    last = now;
    if (lock && now >= until && gap > resetMs) lock = false;
    return gap;
  }
  function push(d, now) {
    const gap = seen(now);
    if (lock) return null;
    if (d !== dir || gap > resetMs) { n = 0; dir = d; }
    n++;
    if (n >= need) {
      n = 0; dir = null;
      lock = true; until = now + LOCK_MS;
      return "go";
    }
    return n === 1 ? "hint" : null;
  }
  function reset() { n = 0; dir = null; }
  function hold(now) { seen(now); reset(); }
  return { push, hold, seen, reset };
}

// ชั้นถัดไปตามทิศ: out = ชั้นนอก, in = ชั้นใน; ไม่มี = null
export function nextLayer(layer, dir) {
  const i = ORDER.indexOf(layer);
  if (i < 0) return null;
  return ORDER[i + (dir === "out" ? 1 : -1)] ?? null;
}

// กล้องอยู่ที่ขอบซูมของทิศนั้นแล้วหรือยัง (เผื่อ 1%)
export function atLimit(dist, min, max, dir, eps = 0.01) {
  return dir === "out" ? dist >= max * (1 - eps) : dist <= min * (1 + eps);
}

// ภาพรวมของแต่ละชั้น (แถบสเกล/ซูมทะลุ)
export const OV_OF = { solar: "sun", stars: OVERVIEW, galaxy: GALAXY_OV, group: GROUP_OV, cosmos: COSMOS_OV };
// "sun" กับ "solar-system" = ภาพรวมระบบสุริยะเดียวกัน
const stop = (id) => (id === "solar-system" ? "sun" : id);
export const sameStop = (a, b) => stop(a) === stop(b);
// กล้องเล็งภาพรวมของชั้นอยู่ไหม
export const isOverview = (layer, cam) => OV_OF[layer] != null && sameStop(cam, OV_OF[layer]);

// ซูมทะลุ: ได้เฉพาะจากภาพรวมของชั้น ที่ขอบของทิศนั้น → ชั้นปลายทาง; ไม่ได้ = null (ไม่บอกใบ้ ไม่นับ)
export function crossTo(layer, cam, dir, dist, min, max) {
  const to = nextLayer(layer, dir);
  if (!to || !isOverview(layer, cam)) return null;
  return atLimit(dist, min, max, dir) ? to : null;
}

const SGR = "sgr-a-star"; // ซูมเข้าสุดที่นี่ (ชั้น galaxy) = เข้าหลุมดำ

// ปีนทีละขั้น ที่ขอบของทิศนั้นเท่านั้น (ไม่ถึงขอบ/ไปไม่ได้ = null):
// ออก: ภาพรวม → ชั้นนอก, วัตถุอื่น → ภาพรวมของชั้นตัวเอง
// เข้า: ภาพรวม → ชั้นใน, Sagittarius A* → หลุมดำ, วัตถุอื่น = null
// back = ขั้นบนสุดของรอย {id, layer}: ภาพรวมที่ปีนออกมาจากวัตถุในชั้นเดียวกัน → ซูมเข้า = กลับวัตถุนั้น
// known(id) = มีจุดหมายนี้จริงไหม (ไม่มี = ไม่ย้อน ใช้กฎเดิม); "bh" ไม่ใช่ที่ย้อนไปได้
export function climbTo(layer, cam, dir, dist, min, max, back = null, known = () => true) {
  if (!atLimit(dist, min, max, dir)) return null;
  if (isOverview(layer, cam)) {
    const ok = back && back.id !== "bh" && back.layer === layer && !isOverview(layer, back.id) && known(back.id);
    if (dir === "in" && ok) return { kind: "back", to: back.id };
    const to = nextLayer(layer, dir);
    return to ? { kind: "layer", to } : null;
  }
  if (dir === "out") return OV_OF[layer] != null ? { kind: "overview", to: layer } : null;
  return layer === "galaxy" && cam === SGR ? { kind: "bh" } : null;
}

// รอยที่ปีนออกมา (ใหม่ทุกครั้ง ไม่แก้ของเดิม): ออก = จดจุดที่จากมา, เข้าตามรอย = ลบขั้นบนสุด, เข้าทางอื่น = ล้าง
export function trailStep(trail, layer, cam, dir, to) {
  if (dir === "out") return [...trail, { id: cam, layer }];
  const top = trail[trail.length - 1];
  const ok = top && (to.kind === "back" ? top.id === to.to
    : to.kind === "bh" ? top.id === "bh"
    : top.layer === to.to && isOverview(to.to, top.id));
  return ok ? trail.slice(0, -1) : [];
}

const HINT = {
  "solar|out": "Keep zooming to leave the Solar System",
  "stars|out": "Keep zooming to leave the nearby stars",
  "galaxy|in": "Keep zooming in to return to the nearby stars",
  "stars|in": "Keep zooming in to return to the Solar System",
  "galaxy|out": "Keep zooming to leave the Milky Way",
  "group|out": "Keep zooming to leave the Local Group",
  "group|in": "Keep zooming in to return to the Milky Way",
  "cosmos|in": "Keep zooming in to return to the Local Group",
  "solar|up": "Keep zooming to see the whole Solar System",
  "stars|up": "Keep zooming to see all the nearby stars",
  "galaxy|up": "Keep zooming to see the whole Milky Way",
  "group|up": "Keep zooming to see the whole Local Group",
  "cosmos|up": "Keep zooming to see all of Laniakea",
  "bh|in": "Keep zooming in to fall into the black hole",
};
// kind (จาก climbTo): overview = ปีนไปภาพรวม, bh = เข้าหลุมดำ, อื่น ๆ/ไม่ใส่ = ข้ามชั้นแบบเดิม
// back: name = ชื่อวัตถุที่จะกลับไป
export function hintText(layer, dir, kind, name) {
  if (kind === "back") return `Keep zooming to go back to ${name}`;
  const key = kind === "overview" ? `${layer}|up` : kind === "bh" ? "bh|in" : `${layer}|${dir}`;
  return HINT[key] ?? null;
}

const NOTCH = 50; // px: Δ ต่อเหตุการณ์ตั้งแต่นี้ = ล้อเมาส์หนึ่งรอย
const STEP = 100; // px: Δ เล็ก ๆ (ทัชแพด) สะสมครบนี้ = หนึ่งก้าว
const MODE_PX = [1, 33, 800]; // deltaMode: px, บรรทัด, หน้า

// ล้อ/ทัชแพด → ก้าวซูม: { acc, dir } (dy > 0 = ซูมออก); เปลี่ยนทิศ = เริ่มสะสมใหม่
export function wheelStep(acc, dy, mode = 0) {
  const d = dy * (MODE_PX[mode] ?? 1);
  if (!d) return { acc, dir: null };
  const dir = d > 0 ? "out" : "in";
  if (Math.abs(d) >= NOTCH) return { acc: 0, dir };
  const a = Math.sign(acc) === Math.sign(d) ? acc + d : d;
  return Math.abs(a) >= STEP ? { acc: 0, dir } : { acc: a, dir: null };
}

// บีบนิ้ว → ก้าวซูม: สะสม log ของอัตราส่วนระยะนิ้ว ครบ k (15%) = หนึ่งก้าว (กางออก = in, หุบ = out)
export function pinchStep(acc, ratio, k = 1.15) {
  const a = acc + Math.log(ratio);
  const s = Math.log(k);
  if (a >= s) return { acc: 0, dir: "in" };
  if (a <= -s) return { acc: 0, dir: "out" };
  return { acc: a, dir: null };
}
