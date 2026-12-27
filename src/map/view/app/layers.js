// แสดง/ซ่อนชั้น, ความทึบของ canvas, ชั้นที่ใช้งาน
import { canvasAlpha } from "../../layers.js";
import { loadCat, loadGalaxies } from "./catalog.js";
import { LS } from "./state.js";

// ---- แสดง/ซ่อนชั้น ----
export function setVis(ctx, L, on) {
  if (on && L !== "solar") loadCat(ctx);
  if (on && L === "cosmos") loadGalaxies(ctx);
  if (ctx.vis[L] === on) return;
  ctx.vis[L] = on;
  ctx.scs[L].setVisible(on);
  if (on) ctx.scs[L].setDate(ctx.clock.date); // ซ่อนอยู่ไม่ได้อัปเดตเวลา
}
// ความทึบของทุก canvas (0 = ซ่อน ไม่วาด); Milky Way จางลงตามหลุมดำ (1 − bh.a)
export function setAlpha(ctx, al) {
  ctx.base = al;
  for (const L of LS) {
    const v = L === "galaxy" ? al[L] * (1 - ctx.bh.a) : al[L];
    setVis(ctx, L, v > 0);
    ctx.scs[L].setOpacity(v);
  }
}
// เห็นแค่ชั้น L
export function showOnly(ctx, L) { setAlpha(ctx, canvasAlpha({ a: L, b: L, m: 1 })); }
// ชั้นที่ใช้งาน: ชั้นอื่นไม่รับคลิก ไม่หมุนเอง; หัวแผง/ป้ายชื่อ/ปุ่มสเกลตามชั้น
export function setLayer(ctx, L) {
  const { scs, cvs } = ctx;
  for (const o of LS) {
    if (o === L) continue;
    scs[o].controls.enabled = false;
    scs[o].controls.autoRotate = false;
    cvs[o].style.pointerEvents = "none";
  }
  cvs[L].style.pointerEvents = "";
  if (L !== "solar") loadCat(ctx);
  ctx.layer = L;
  ctx.ui.setLayer(L);
}
