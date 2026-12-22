// การ์ดข้อมูล, แถวระยะ, การ์ด where (ระยะ + View spans), คำใบ้
import sbdb from "../../../data/sbdb.json";
import { cardInfo, distRow } from "../../card.js";
import { GALAXY_OV } from "../../galaxy.js";
import { realKm } from "../../layers.js";
import { formatDistance } from "../../units.js";
import { SPAN_UNIT, bhSpan, spanText, viewSpan } from "../../where.js";
import { act, find, size } from "./state.js";
import { kmOf } from "./warp.js";

// ---- คำใบ้ (ซ่อนเองหลังไม่มีอินพุต 1.5 วิ) ----
export function hint(ctx, text) {
  clearTimeout(ctx.hintT);
  ctx.hintOn = !!text;
  ctx.ui.setHint(text);
  if (text) ctx.hintT = setTimeout(() => hint(ctx, null), 1500);
}

// ---- การ์ด where: ระยะจากดวงอาทิตย์ของเป้ากล้อง (ตอนพัก) + View spans (ทุก 200 ms) ----
export const shortLy = (t) => t.replace(" light-years", " ly");
export function whereFrame(ctx, now) {
  if (now - ctx.lastWhere < 200) return;
  ctx.lastWhere = now;
  const { ui } = ctx;
  const { w, h } = size(ctx);
  if (ctx.warp) { ui.setSpan(null); return; } // ข้ามชั้นได้ หน่วยเปลี่ยนกลางทาง: ไม่แสดง
  if (ctx.bhUiOn) { ui.setSpan(spanText(bhSpan(ctx.bh.dist, w, h), SPAN_UNIT.bh)); return; }
  const km = ctx.cam === GALAXY_OV ? kmOf(ctx, GALAXY_OV) : realKm(find(ctx.cam), ctx.clock.date);
  const d = Math.hypot(km.x, km.y, km.z);
  if (d > 0) ui.setReadout("Distance from the Sun", shortLy(formatDistance(d)), true);
  else ui.setReadout(null); // ดวงอาทิตย์/ภาพรวมระบบสุริยะ/ภาพรวมดาวใกล้: ไม่มีระยะให้บอก
  ui.setSpan(spanText(viewSpan(act(ctx).pose().dist, act(ctx).fov, w, h), SPAN_UNIT[ctx.layer]));
}

// แถวระยะของการ์ด (เฉพาะวัตถุชั้นสุริยะ ระยะเปลี่ยนตามวัน)
export function cardRow(ctx) {
  const d = find(ctx.sel);
  if (ctx.ui.cardOpen && d?.layer === "solar") ctx.ui.setCardRow(distRow(d, ctx.clock.date));
}

// ---- การ์ด ----
export function openCard(ctx) {
  const d = find(ctx.sel);
  if (d) ctx.ui.showCard(cardInfo(d, ctx.clock.date, sbdb, !!ctx.scaleTo));
}
export function closeCard(ctx) {
  ctx.ui.hideCard(true);
}
