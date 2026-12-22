// สลับสเกลจริง (ชั้นสุริยะ) + ขยับสเกลทีละเฟรม
import sbdb from "../../../data/sbdb.json";
import { arrivalDist, scaleStep } from "../../bodies.js";
import { cardInfo } from "../../card.js";
import { findDestination } from "../../search.js";
import { atSolarOv, overview, setLimits } from "./framing.js";
import { find } from "./state.js";

// ---- สลับสเกลจริง (ชั้นสุริยะเท่านั้น; ชั้นดาวซ่อนปุ่ม) ----
export function toggleScale(ctx) {
  const { ui } = ctx;
  ctx.scaleTo = ctx.scaleTo ? 0 : 1;
  ui.setTrue(!!ctx.scaleTo);
  const u = new URL(location.href);
  if (ctx.scaleTo) u.searchParams.set("scale", "true");
  else u.searchParams.delete("scale");
  history.replaceState(null, "", u.pathname + u.search + u.hash);
  const d = find(ctx.sel);
  if (ui.cardOpen && d) ui.refreshCard(cardInfo(d, ctx.clock.date, sbdb, !!ctx.scaleTo));
  // พักอยู่ที่วัตถุชั้นสุริยะ (ไม่ใช่ภาพรวม) → เลื่อนกล้องไประยะถึงใหม่พร้อมกัน
  const ok = !ctx.warp && ctx.layer === "solar" && findDestination(ctx.cam) && !atSolarOv(ctx, overview(ctx));
  ctx.glide = ok ? { id: ctx.cam, d0: ctx.solar.pose().dist, s0: ctx.S } : null;
}

// ขยับสเกลหนึ่งเฟรม
export function stepScale(ctx, dt) {
  const { solar } = ctx;
  const s = scaleStep(ctx.S, ctx.scaleTo, dt * 1000, ctx.reduced);
  if (s === ctx.S) return;
  ctx.S = s;
  solar.setScale(ctx.S);
  if (ctx.warp || ctx.layer !== "solar") return; // warp อ่าน S เอง
  setLimits(ctx);
  const { glide } = ctx;
  if (glide) {
    const dest = findDestination(glide.id);
    const p = glide.s0 === ctx.scaleTo ? 1 : (ctx.S - glide.s0) / (ctx.scaleTo - glide.s0);
    const dist = arrivalDist(dest, ctx.S) * Math.pow(glide.d0 / arrivalDist(dest, glide.s0), 1 - p);
    const ps = solar.pose();
    solar.place(ps.target, dist, ps.dir);
    if (ctx.S === ctx.scaleTo) ctx.glide = null;
  }
}
