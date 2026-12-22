// หลุมดำ Sagittarius A*: สร้าง/ทิ้ง view, เข้า/ออก, ป้ายชื่อ, หนึ่งเฟรมของหลุมดำ
import { bhEnter, bhPhase, bhShadowPx, bhStep, bhUi } from "../../bh.js";
import { el } from "../ui.js";
import { hint } from "../app.js";
import { setAlpha } from "./layers.js";
import { SGR, size } from "./state.js";

// ---- หลุมดำ Sagittarius A* (canvas ที่สี่) ----
export function bhGet(ctx) {
  if (ctx.bhDead) return null;
  if (!ctx.bhv) {
    try {
      ctx.bhv = ctx.createBhView(ctx.ui.canvas4, { tier: ctx.tier });
    } catch (err) {
      console.warn("black hole disabled:", err?.message);
      ctx.bhDead = true; // ไม่มี WebGL: อยู่กับดาราจักร ไม่ลองใหม่
      return null;
    }
  }
  if (ctx.bhv.lost) { bhKill(ctx); return null; }
  return ctx.bhv;
}
// บริบทหลุด/shader พัง: กลับดาราจักรทันที ไม่ลองใหม่ทั้ง session
export function bhKill(ctx) {
  ctx.bhDead = true;
  ctx.bh.to = 0;
  ctx.bh.a = 0;
  ctx.bhv?.dispose();
  bhOff(ctx);
  setAlpha(ctx, ctx.base);
}
// เข้า (ทุกทาง: เลือก/กดซ้ำ/ซูมเข้า/ลิงก์ตรง): ระยะเป้า 2.4 AU เสมอ แม้กำลังเฟดออก (ภาพเลื่อนจากระยะเดิม)
// now = เปิดทันที (ลิงก์ตรง)
export function bhIn(ctx, now = false) {
  const v = bhGet(ctx);
  if (!v) return;
  ctx.edge.reset(); // เหมือน goTo: ก้าวที่ขอบเริ่มนับใหม่
  Object.assign(ctx.bh, bhEnter(ctx.bh, now));
  v.setDist(ctx.bh.dist);
  v.resize();
  setAlpha(ctx, ctx.base);
}
// ซ่อนป้าย/ตัวบอกระยะของหลุมดำ (หลังเฟดออกจนหมด)
export function bhOff(ctx) {
  ctx.bhv?.show(0);
  bhUiSet(ctx, false);
  if (ctx.bhShown) {
    ctx.bhShown = false;
    if (!ctx.warp) { ctx.ui.setReadout(null); ctx.lastWhere = 0; }
  }
  if (ctx.hintOn && ctx.bh.to === 0) hint(ctx, null);
}
// canvas ที่สี่รับอินพุต + ป้ายหลุมดำ (แทนป้าย Milky Way): เฉพาะตอน bhUi; ออก = คืนดาราจักรทันที
export function bhUiSet(ctx, on) {
  if (on === ctx.bhUiOn) return;
  ctx.bhUiOn = on;
  ctx.ui.setBh(on);
}
// ป้ายชื่อหลุมดำ: Sagittarius A* (สี --disc) + ดาว S; ขนาดวัดครั้งเดียว (ล้างตอน resize/ฟอนต์โหลด)
export const BH_NAMES = { [SGR]: "Sagittarius A*" };
export function bhLabel(ctx, id) {
  let b = ctx.bhLbl.get(id);
  if (!b) {
    const k = id === SGR ? "k-bh" : "k-sstar";
    b = { n: el("span", { class: `m-label m-bhl ${k}` }, BH_NAMES[id] ?? id), w: 0, h: 0 };
    ctx.ui.labels4.append(b.n);
    ctx.bhLbl.set(id, b);
  }
  if (!b.w) { b.w = b.n.offsetWidth; b.h = b.n.offsetHeight; }
  return b;
}
export function bhRemeasure(ctx) { for (const b of ctx.bhLbl.values()) b.w = 0; }
// กล่องชนกัน?
export const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
export function bhLabels(ctx) {
  const { w, h } = size(ctx);
  const r = bhShadowPx(ctx.bh.dist, w, h);
  const hud = ctx.ui.hudRects();
  for (const p of ctx.bhv.labels()) {
    const { n, w: lw, h: lh } = bhLabel(ctx, p.id);
    // ใจกลาง: เหนือขวาของเงาดำ แล้วใต้ขวา (ไม่ทับจานดำ); ดาว S: ข้างขวาของดาว
    const spots = p.id === SGR
      ? [{ x: p.x + 0.9 * r, y: p.y - 1.1 * r - lh }, { x: p.x + 0.9 * r, y: p.y + 1.1 * r }]
      : [{ x: p.x + 8, y: p.y - lh / 2 }];
    // ที่ว่างแรกที่อยู่ในจอและไม่ทับแผง/ปุ่ม; ไม่มี = ซ่อน
    const at = p.on && spots.find((q) => q.x >= 4 && q.y >= 4 && q.x + lw <= w - 4 && q.y + lh <= h - 4 &&
      !hud.some((b) => hit({ x: q.x, y: q.y, w: lw, h: lh }, b)));
    n.classList.toggle("off", !at);
    if (at) n.style.transform = `translate(${Math.round(at.x)}px, ${Math.round(at.y)}px)`;
  }
}
// หนึ่งเฟรม: เฟด, ความทึบ Milky Way, วาด, ป้าย, ตัวบอกระยะ
export function bhFrame(ctx, dt) {
  const { bh } = ctx;
  if (ctx.bhv?.lost) { bhKill(ctx); return; }
  if (!ctx.bhv) { bh.to = 0; bh.a = 0; return; }
  const bhv = ctx.bhv;
  bh.a = bhStep(bh.a, bh.to, dt, ctx.reduced);
  setAlpha(ctx, ctx.base);
  if (bhPhase(bh.a, bh.to) === "off") { bhOff(ctx); return; }
  if (bh.a === 0) return; // เฟดเข้ายังไม่เริ่ม (dt = 0): ไม่วาด ไม่อ่านป้าย
  ctx.bhShown = true;
  bhUiSet(ctx, bhUi(bh));
  bhv.show(bh.a);
  bhv.render(dt, ctx.reduced);
  if (bhv.lost) { bhKill(ctx); return; } // พังตอนวาดครั้งแรก
  if (ctx.bhUiOn) bhLabels(ctx); // กำลังออก: ป้ายหลุมดำซ่อนแล้ว ไม่ต้องวาง
  if (!ctx.warp && bh.to === 1) ctx.ui.setReadout("Distance to Sagittarius A*", `${bh.dist.toFixed(1)} AU`, true);
}
