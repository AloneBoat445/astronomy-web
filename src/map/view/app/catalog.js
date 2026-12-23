// ดาวแคตตาล็อก HYG: โหลดครั้งเดียว แล้วใส่ในการค้นหา + ชั้นดาว
import { CAT_URL, FAR_URL, brightest, catDest, dedup, named, unpack } from "../../catalog.js";
import { CAT, SYSTEMS, addCatalog } from "../../search.js";
import { DEBUG } from "./state.js";
import { hashFor } from "../../route.js";
import { OVERVIEW } from "../../stars.js";
import { goOv, select } from "./warp.js";

const LABELS = 40; // จำนวนดาวแคตตาล็อกที่มีป้ายประจำ (ที่เหลือมีป้ายเมื่อเลือก)

// ---- ดาวแคตตาล็อก HYG: โหลดครั้งเดียวตอนออกจากชั้นสุริยะครั้งแรก (หรือเปิดช่องค้นหา) ----
export function loadCat(ctx) {
  const get = (url) => fetch(url).then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HYG ${res.status}`))));
  ctx.catP ??= Promise.all([get(CAT_URL), get(FAR_URL)]) // ใกล้ (ชั้นดาว) + สว่างไกล (ชั้น Milky Way)
    .then((packs) => {
      if (ctx.dead) return;
      for (const [pack, L] of [[packs[0], "stars"], [packs[1], "galaxy"]]) {
        const dests = dedup(unpack(pack), SYSTEMS).map(catDest); // ไม่ซ้ำกับดาวรวมมา
        const nm = named(dests, pack);
        addCatalog(dests, nm.filter((d) => !SYSTEMS.some((s) => s.name === d.name))); // Betelgeuse รวมมาแล้ว: ค้นเจอที่เดียว
        ctx.scs[L].setCatalog(dests);
        ctx.lbls[L].add(brightest(nm, LABELS)); // ดาวสว่างที่มีชื่อ = มีป้ายประจำ
      }
      ctx.ui.refilter(); // กำลังพิมพ์ค้นหาอยู่ → เติมผลจากแคตตาล็อก
      catLink(ctx);
    })
    .catch((err) => { ctx.catP = null; if (DEBUG) console.warn("catalogue", err); }); // เน็ตสะดุด: ลองใหม่ครั้งหน้า
  return ctx.catP;
}

// ลิงก์ #/map/hyg-N ที่รออยู่: มีดาว = บินไป, ไม่มี (เลขผิด/ซ้ำกับดาวที่รวมมา) = ภาพรวมชั้นดาว
function catLink(ctx) {
  const id = ctx.catWant;
  if (!id) return;
  ctx.catWant = null;
  if (CAT.has(id)) return select(ctx, id);
  history.replaceState(null, "", hashFor(OVERVIEW));
  goOv(ctx, OVERVIEW);
}
// เปิดลิงก์ดาวแคตตาล็อก (โหลดก่อนถ้ายังไม่มี)
export function openCat(ctx, id) {
  ctx.catWant = id;
  if (CAT.size) catLink(ctx);
  else loadCat(ctx);
}
