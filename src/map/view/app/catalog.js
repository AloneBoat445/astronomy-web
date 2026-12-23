// ดาวแคตตาล็อก HYG: โหลดครั้งเดียว แล้วใส่ในการค้นหา + ชั้นดาว
import { CAT_URL, brightest, catDest, dedup, named, unpack } from "../../catalog.js";
import { CAT, SYSTEMS, addCatalog } from "../../search.js";
import { DEBUG } from "./state.js";
import { hashFor } from "../../route.js";
import { OVERVIEW } from "../../stars.js";
import { goOv, select } from "./warp.js";

const LABELS = 40; // จำนวนดาวแคตตาล็อกที่มีป้ายประจำ (ที่เหลือมีป้ายเมื่อเลือก)

// ---- ดาวแคตตาล็อก HYG: โหลดครั้งเดียวตอนเปิดชั้นดาวครั้งแรก ----
export function loadCat(ctx) {
  ctx.catP ??= fetch(CAT_URL)
    .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HYG ${res.status}`))))
    .then((pack) => {
      if (ctx.dead) return;
      const dests = dedup(unpack(pack), SYSTEMS).map(catDest); // ไม่ซ้ำกับดาวรวมมา
      const nm = named(dests, pack);
      addCatalog(dests, nm);
      ctx.starsSc.setCatalog(dests);
      ctx.lbls.stars.add(brightest(nm, LABELS)); // ดาวสว่างที่มีชื่อ = มีป้ายประจำ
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
