// ดาวแคตตาล็อก HYG: โหลดครั้งเดียว แล้วใส่ในการค้นหา + ชั้นดาว
import { CAT_URL, catDest, dedup, named, unpack } from "../../catalog.js";
import { CAT, SYSTEMS, addCatalog } from "../../search.js";
import { select } from "../app.js";
import { DEBUG } from "./state.js";

// ---- ดาวแคตตาล็อก HYG: โหลดครั้งเดียวตอนเปิดชั้นดาวครั้งแรก ----
export function loadCat(ctx) {
  ctx.catP ??= fetch(CAT_URL)
    .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HYG ${res.status}`))))
    .then((pack) => {
      if (ctx.dead) return;
      const dests = dedup(unpack(pack), SYSTEMS).map(catDest); // ไม่ซ้ำกับดาวรวมมา
      addCatalog(dests, named(dests, pack));
      ctx.starsSc.setCatalog(dests);
      if (ctx.catWant && CAT.has(ctx.catWant)) select(ctx, ctx.catWant);
      ctx.catWant = null;
    })
    .catch((err) => { if (DEBUG) console.warn("catalogue", err); });
  return ctx.catP;
}
