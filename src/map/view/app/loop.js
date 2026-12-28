// ลูปวาด: นาฬิกา, วัดเฟรม/ลดคุณภาพ, หนึ่งเฟรม, หยุด/เดินต่อ, resize
// "?map" = สำเนาแยกในชังก์แผนที่ (ไม่ให้ quality.js แยกชังก์ แล้วบันเดิล Hero เปลี่ยน)
import { canMeasure, frameAvg, stepDownMap } from "../../../lib/quality.js?map";
import { tick } from "../../clock.js";
import { OV_OF } from "../../edge.js";
import { GALAXY_OV } from "../../galaxy.js";
import { OVERVIEW } from "../../stars.js";
import { bhFrame, bhRemeasure } from "./bh.js";
import { cardRow, whereFrame } from "./card.js";
import { loadGalaxies } from "./catalog.js";
import { atSolarOv, galOv, galOvFit, galOvShift, outOv, overview, setLimits, starsOv } from "./framing.js";
import { stepScale } from "./scale.js";
import { LS, OUTER, act, sid, size } from "./state.js";
import { stepWarp } from "./warp.js";

export function setClock(ctx, c) {
  ctx.clock = c;
  for (const L of LS) if (ctx.vis[L]) ctx.scs[L].setDate(ctx.clock.date);
  ctx.ui.setDate(ctx.clock.date);
  ctx.ui.setRate(ctx.clock.rate);
  cardRow(ctx);
}
// ---- ลูปวาด ----
export function measure(ctx, now, ms) {
  const { bh, vis } = ctx;
  const outer = vis.group || vis.cosmos, near = vis.solar || vis.stars;
  const key = `${ctx.layer}|${vis.solar}|${vis.stars}|${vis.galaxy}|${vis.group}|${vis.cosmos}|${bh.a > 0}|${bh.to}`;
  if (key !== ctx.mKey) { ctx.mKey = key; ctx.mSince = now; ctx.mBuf = []; }
  const ok = canMeasure({ hidden: document.hidden, paused: !ms, active: near || vis.galaxy || outer || bh.a > 0, sinceMs: now - ctx.mSince });
  if (!ok) { ctx.mBuf = []; return; }
  const r = frameAvg(ctx.mBuf, ms);
  ctx.mBuf = r.buf;
  if (ctx.mBuf.length < 60 || now - ctx.mChk < 2000) return;
  ctx.mChk = now;
  if (near && !vis.galaxy && !outer && !bh.a) { // ชั้นสุริยะ/ดาวใกล้ไม่มีระดับคุณภาพ: ลดความละเอียดภาพแทน
    if (r.avg > 33) for (const L of ["solar", "stars"]) if (vis[L]) ctx.scs[L].ease();
    ctx.mBuf = [];
    ctx.mSince = now;
    return;
  }
  const next = stepDownMap(ctx.tier, r.avg, { hasBh: bh.a > 0 && !!ctx.bhv && !ctx.bhDead, neb: LS.some((L) => vis[L] && ctx.scs[L].nebBig), disc: vis.galaxy }); // ไม่มีหลุมดำให้วาด = ข้ามขั้นของมัน
  if (next === ctx.tier) return;
  ctx.tier = next;
  ctx.mSteps++;
  for (const L of ["galaxy", "group", "cosmos"]) ctx.scs[L].setTier(ctx.tier);
  if (ctx.bhv && !ctx.bhDead && !ctx.bhv.lost) ctx.bhv.setTier(ctx.tier);
  ctx.mBuf = [];
  ctx.mSince = now; // นิ่ง 1 วินาทีก่อนวัดใหม่
}
export function frame(ctx, now) {
  const { scs, ui, shift } = ctx;
  ctx.raf = 0;
  measure(ctx, now, ctx.last ? now - ctx.last : 0);
  const dt = ctx.last ? Math.min(0.1, (now - ctx.last) / 1000) : 0;
  ctx.last = now;
  const prev = ctx.clock;
  ctx.clock = tick(ctx.clock, dt * 1000);
  if (ctx.clock !== prev) {
    for (const L of LS) if (ctx.vis[L]) scs[L].setDate(ctx.clock.date); // ชั้นดาว: วงโคจรดาวเคราะห์นอกระบบ
    ui.setDate(ctx.clock.date);
    if (ctx.clock.rate !== prev.rate) ui.setRate(ctx.clock.rate);
    if (now - ctx.lastRow > 120) {
      ctx.lastRow = now;
      cardRow(ctx);
    }
  }
  if (ctx.vis.cosmos) loadGalaxies(ctx); // โหลดพลาดแล้วยังอยู่ที่เดิม: ลองใหม่เอง (โหลดแล้ว = ไม่ทำอะไร)
  stepScale(ctx, dt);
  if (ctx.warp) stepWarp(ctx, dt);
  else act(ctx).follow(sid(ctx.layer, ctx.cam), dt);
  if (!ctx.reduced) act(ctx).spin(dt);

  // เลื่อนภาพนุ่ม ๆ ไปกลางพื้นที่ที่แผง/การ์ดไม่บัง
  const ins = ui.insets;
  const gf = galOvShift(ctx) ? galOvFit(ctx) : null;
  const gx = gf ? gf.x : (ins.l - ins.r) / 2, gy = gf ? gf.y : (ins.t - ins.b) / 2;
  const k = ctx.reduced ? 1 : Math.min(1, dt * 5 || 1); // ลดการเคลื่อนไหว = ขยับทันที
  shift.x += (gx - shift.x) * k;
  shift.y += (gy - shift.y) * k;
  if (Math.abs(gx - shift.x) < 0.5) shift.x = gx;
  if (Math.abs(gy - shift.y) < 0.5) shift.y = gy;
  for (const L of LS) scs[L].setShift(shift.x, shift.y);

  if (ctx.bh.to || ctx.bh.a) bhFrame(ctx, dt); // ก่อนวาด: ปรับความทึบ Milky Way
  for (const L of LS) scs[L].render(); // ชั้นที่ซ่อนไม่วาด
  const { w, h } = act(ctx).size;
  whereFrame(ctx, now);
  if (!(ctx.layer === "galaxy" && ctx.bhUiOn)) ctx.lbls[ctx.layer].update(act(ctx).project, ctx.sel, w, h, ui.hudRects()); // ป้ายไม่ลอดใต้ปุ่ม/การ์ดของ HUD (ทุกชั้น)
  schedule(ctx);
}
// หยุดวาดเมื่อแท็บซ่อนหรือเลื่อนหน้าออกไป
export function schedule(ctx) {
  if (ctx.dead || ctx.raf || document.hidden || !ctx.onScreen) return;
  ctx.raf = requestAnimationFrame((now) => frame(ctx, now));
}
export function pause(ctx) {
  cancelAnimationFrame(ctx.raf);
  ctx.raf = 0;
  ctx.last = 0;
  ctx.mBuf = [];
}
// stage เปลี่ยนขนาด: วัดใหม่ + ภาพรวมพอดีจอใหม่
export function onResize(ctx) {
  const { scs, starsSc, galSc } = ctx;
  ctx.sz = null;
  bhRemeasure(ctx);
  const { w, h } = size(ctx);
  // กล้องพักที่ภาพรวม (ก่อน resize) หรือไม่
  const atOv = atSolarOv(ctx, ctx.ovDist);
  const atSOv = !ctx.warp && ctx.layer === "stars" && ctx.cam === OVERVIEW && Math.abs(starsSc.pose().dist / ctx.sovDist - 1) < 0.01;
  const atGOv = !ctx.warp && ctx.layer === "galaxy" && ctx.cam === GALAXY_OV && Math.abs(galSc.pose().dist / ctx.govDist - 1) < 0.01;
  const atOut = !ctx.warp && OUTER.has(ctx.layer) && ctx.cam === OV_OF[ctx.layer] && Math.abs(act(ctx).pose().dist / ctx.outDist - 1) < 0.01;
  for (const L of LS) scs[L].resize(w, h);
  ctx.bhv?.resize();
  for (const L of LS) ctx.lbls[L].measure();
  if (!ctx.warp) {
    // ขอบเขตซูมใหม่ + ภาพรวมพอดีจอใหม่ (เช่น หมุนจอมือถือ)
    setLimits(ctx);
    if (atOv || atSOv || atGOv || atOut) {
      const p = act(ctx).pose();
      act(ctx).place(p.target, atOv ? overview(ctx) : atSOv ? starsOv(ctx) : atOut ? outOv(ctx, ctx.layer) : galOv(ctx), p.dir);
    }
  }
  ctx.ovDist = overview(ctx);
  ctx.sovDist = starsOv(ctx);
  ctx.govDist = galOv(ctx);
  if (OUTER.has(ctx.layer)) ctx.outDist = outOv(ctx, ctx.layer);
  if (!ctx.raf) act(ctx).render();
}
// เลื่อนหน้าเข้า/ออกจากจอ
export function onSeen(ctx, e) {
  ctx.onScreen = e.isIntersecting;
  if (ctx.onScreen) schedule(ctx);
  else pause(ctx);
}
