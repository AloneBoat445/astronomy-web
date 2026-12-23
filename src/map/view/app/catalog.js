// ดาวแคตตาล็อก HYG: โหลดครั้งเดียว แล้วใส่ในการค้นหา + ชั้นดาว
import { CAT_URL, brightest, catDest, dedup, named, unpack } from "../../catalog.js";
import { CAT, SYSTEMS, addCatalog } from "../../search.js";
import { DEBUG } from "./state.js";
import { select } from "./warp.js";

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
      if (ctx.catWant && CAT.has(ctx.catWant)) select(ctx, ctx.catWant);
      ctx.catWant = null;
    })
    .catch((err) => { if (DEBUG) console.warn("catalogue", err); });
  return ctx.catP;
}
