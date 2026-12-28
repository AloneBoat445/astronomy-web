// อินพุต: แตะ/คลิก, hover, Esc, ลิงก์ #, ล้อ/บีบนิ้ว/ซูมทะลุ, หลุมดำ, ป้ายชื่อ, ผูก/ถอดตัวฟัง
import { BH_HINT, bhKOf, bhOwns, bhZoom } from "../../bh.js";
import { isCatId } from "../../catalog.js";
import { climbTo, hintText, pinchStep, trailStep, wheelStep } from "../../edge.js";
import { hashFor, parseHash } from "../../route.js";
import { CAT } from "../../search.js";
import { bhGet, bhIn } from "./bh.js";
import { closeCard, hint } from "./card.js";
import { openCat } from "./catalog.js";
import { pause, schedule } from "./loop.js";
import { LS, OVS, act, find, route, spinOn } from "./state.js";
import { goLayer, goOv, select, skip } from "./warp.js";

// ---- อินพุต (ทุก canvas; ชั้นที่ไม่ใช้งานมี pointer-events: none) ----
export function onDown(ctx, e) { ctx.down = { x: e.clientX, y: e.clientY, t: performance.now() }; }
export function onUp(ctx, e) {
  if (!ctx.down) return;
  if (performance.now() < ctx.pinchT) { ctx.down = null; return; } // นิ้วที่ยกหลังบีบ ไม่ใช่การแตะ
  const moved = Math.hypot(e.clientX - ctx.down.x, e.clientY - ctx.down.y);
  const quick = performance.now() - ctx.down.t < 600;
  ctx.down = null;
  const finger = e.pointerType === "touch";
  if (moved > (finger ? 12 : 6) || !quick) return; // นิ้วสั่นได้มากกว่าเมาส์
  const r = e.currentTarget.getBoundingClientRect();
  const id = act(ctx).pick(e.clientX - r.left, e.clientY - r.top, finger ? 10 : 0);
  if (id) select(ctx, id);
}
export function onHover(ctx, e) {
  if (e.buttons) return;
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.cursor = act(ctx).pick(e.clientX - r.left, e.clientY - r.top) ? "pointer" : "grab";
}
export function onKey(ctx, e) {
  if (e.key !== "Escape") return;
  if (ctx.warp) skip(ctx);
  else if (ctx.ui.cardOpen && !(e.target instanceof HTMLInputElement)) closeCard(ctx);
}
export function onHash(ctx) {
  const r = route(parseHash(location.hash));
  if (isCatId(r) && !CAT.has(r)) { openCat(ctx, r); return; } // รอโหลดแคตตาล็อก
  if (r && !OVS.has(r)) {
    select(ctx, r);
    return;
  }
  // ไม่รู้จัก → ภาพรวมระบบสุริยะ; ภาพรวมชั้นดาว / ดาวเคราะห์ที่ไม่มีโฮสต์ → ภาพรวมชั้นดาว; ภาพรวม Milky Way
  if (r) history.replaceState(null, "", hashFor(r));
  goOv(ctx, r);
}

// ---- ซูมทะลุขอบชั้น (ล้อเมาส์/ทัชแพด/บีบนิ้ว) ----
// ก้าวที่นับ = ตอนกล้องอยู่ที่ขอบแล้ว (ฟังแบบ capture ก่อน OrbitControls ขยับกล้อง)
// ปีนทีละขั้น (climbTo): วัตถุ → ภาพรวมของชั้น → ชั้นนอก; ซูมเข้าสุดที่ Sagittarius A* = หลุมดำ
export function edgeTo(ctx, dir) {
  const c = act(ctx).controls;
  if (ctx.warp || !c.enabled) return null;
  const { trail } = ctx;
  const to = climbTo(ctx.layer, ctx.cam, dir, act(ctx).pose().dist, c.minDistance, c.maxDistance, trail[trail.length - 1], (id) => !!find(id));
  // หลุมดำใช้ไม่ได้ (ไม่มี WebGL / บริบทหลุด): ไม่เสนอให้ปีนเข้า (ไม่มีคำใบ้ ไม่นับก้าว)
  return to?.kind === "bh" && !bhGet(ctx) ? null : to;
}
export function zoomStep(ctx, dir, now) {
  const to = edgeTo(ctx, dir);
  if (!to) {
    ctx.edge.hold(now); // ไม่อยู่ที่ขอบ/กำลัง warp: ไม่นับ แต่ยังเป็นท่าซูมเดิม
    if (ctx.hintOn) hint(ctx, null);
    return;
  }
  const r = ctx.edge.push(dir, now);
  if (r === "go") {
    const next = trailStep(ctx.trail, ctx.layer, ctx.cam, dir, to); // คิดก่อนย้าย (ใช้ชั้น/เป้าเดิม)
    // goTo ซ่อนคำใบ้เอง; overview = ภาพรวมของชั้นนี้ (goLayer ทำให้เหมือนแถบสเกล); back = ย้อนไปวัตถุเดิม
    if (to.kind === "bh") { hint(ctx, null); bhIn(ctx); }
    else if (to.kind === "back") {
      select(ctx, to.to, false); // ย้อนรอย = ไม่เปิดการ์ด (เหมือนตอนปีนออก)
      if (ctx.warp) ctx.warp.back = true;
    } else goLayer(ctx, to.to);
    ctx.trail = next; // goTo/select ล้างรอย → ตั้งใหม่หลังสุด
  } else if (r === "hint" || ctx.hintOn) hint(ctx, hintText(ctx.layer, dir, to.kind, find(to.to)?.name)); // ยังซูมต่อ: คงคำใบ้ไว้
}
// เวลาที่เกิดอินพุตจริง (ไม่ใช่ตอนจัดการ): เฟรมหนักตอน warp ไม่ทำให้ดูเหมือนผู้ใช้หยุดซูม
export const stamp = (e) => (e.timeStamp > 0 ? e.timeStamp : performance.now());
// ซูมในหลุมดำ: k = ตัวคูณ (เข้าใกล้/ถอย); ที่ 6 AU ซูมออก = นับก้าวตามกฎ edge.js แล้วออก
export function bhZoomStep(ctx, dir, k, now) {
  const { bh, edge } = ctx;
  const z = bhZoom(bh.dist, dir, k);
  if (!z.edge) {
    edge.hold(now);
    if (ctx.hintOn) hint(ctx, null);
    bh.dist = z.dist;
    ctx.bhv.setDist(z.dist);
    return;
  }
  const r = edge.push(dir, now);
  if (r === "go") { bh.to = 0; hint(ctx, null); ctx.trail = trailStep(ctx.trail, "galaxy", "bh", "out"); } // ออก: อยู่ที่กรอบ Sagittarius A* ในดาราจักร (จดรอยไว้ซูมกลับ)
  else if (r === "hint" || ctx.hintOn) hint(ctx, BH_HINT);
}
// ล้อในหลุมดำ: ไม่ถึงขอบ = ซูมตาม Δ; ที่ขอบ = สะสม Δ เป็นก้าว (wheelStep) เหมือนขอบชั้น
export function bhWheel(ctx, e, now) {
  const dir = e.deltaY > 0 ? "out" : e.deltaY < 0 ? "in" : null;
  if (!dir) return;
  if (!bhZoom(ctx.bh.dist, dir, 1).edge) {
    ctx.wAcc = 0;
    bhZoomStep(ctx, dir, bhKOf(e.deltaY, e.deltaMode), now);
    return;
  }
  const s = wheelStep(ctx.wAcc, e.deltaY, e.deltaMode);
  ctx.wAcc = s.acc;
  if (s.dir) bhZoomStep(ctx, s.dir, 1, now);
  else ctx.edge.seen(now);
}
// หลุมดำเป็นเจ้าของอินพุต (canvas ที่สี่อยู่บนสุด รับเอง ดาราจักรข้างใต้ไม่ได้)
export const bhHas = (ctx, e) => bhOwns(ctx.bh) && !!ctx.bhv && e.target === ctx.ui.canvas4;
export function onWheel(ctx, e) {
  if (bhHas(ctx, e)) {
    const now = stamp(e);
    if (now - ctx.wLast > 600) ctx.wAcc = 0;
    ctx.wLast = now;
    bhWheel(ctx, e, now);
    return;
  }
  if (e.target !== ctx.cvs[ctx.layer]) return;
  const now = stamp(e);
  if (now - ctx.wLast > 600) ctx.wAcc = 0;
  ctx.wLast = now;
  const dir = e.deltaY > 0 ? "out" : e.deltaY < 0 ? "in" : null;
  if (!dir) return;
  if (!edgeTo(ctx, dir)) {
    ctx.wAcc = 0;
    zoomStep(ctx, dir, now);
    return;
  }
  const s = wheelStep(ctx.wAcc, e.deltaY, e.deltaMode);
  ctx.wAcc = s.acc;
  if (s.dir) zoomStep(ctx, s.dir, now);
  else ctx.edge.seen(now); // Δ เล็กของทัชแพด: ยังไม่ครบก้าว
}
// ---- ป้ายชื่อไม่กินล้อ/บีบนิ้ว: ส่งต่อให้ canvas ที่ใช้งาน (แตะ/คลิกป้ายยังเลือกได้) ----
export const onLbl = (ctx, t) => t instanceof Node && ctx.LBLS.some((n) => n.contains(t));
export const live = (ctx) => (ctx.bhUiOn && ctx.bhv ? ctx.ui.canvas4 : ctx.cvs[ctx.layer]); // canvas ที่รับอินพุตตอนนี้
// ล้อบนป้าย: ไม่เลื่อนหน้า แล้วส่งสำเนาให้ canvas (ผ่าน onWheel + OrbitControls เหมือนหมุนล้อบนฉาก)
export function lblWheel(ctx, e) {
  e.preventDefault();
  live(ctx).dispatchEvent(new WheelEvent("wheel", e));
}
// นิ้วบนจอ: นิ้วเดียวบนป้าย = แตะป้าย; พอมีนิ้วที่สอง นิ้วบนป้ายถูกส่งต่อเป็น pointerdown ให้ canvas (บีบได้ทุกที่)
// OrbitControls ฟัง move/up ที่ document จึงส่งต่อแค่ pointerdown ก็พอ
export function fwd(ctx, id, t) {
  return live(ctx).dispatchEvent(new PointerEvent("pointerdown", {
    pointerId: id, pointerType: "touch", isPrimary: false, clientX: t.x, clientY: t.y,
    button: 0, buttons: 1, bubbles: true, cancelable: true, composed: true,
  }));
}
// กดป้าย: ไม่นับถ้าเพิ่งบีบนิ้ว (นิ้วที่ยกบนป้ายกลายเป็นคลิก)
export function pickLbl(ctx, id) { if (performance.now() >= ctx.pinchT) select(ctx, id); }
// บีบนิ้วสองนิ้ว (touch)
export function spread(ctx) {
  const [a, b] = [...ctx.fingers.values()];
  return Math.hypot(a.x - b.x, a.y - b.y);
}
export function onTDown(ctx, e) {
  if (e.pointerType !== "touch") return;
  const { touch, fingers } = ctx;
  const lbl = onLbl(ctx, e.target);
  touch.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, lbl });
  if (touch.size >= 2) {
    ctx.multi = true;
    // นิ้วก่อนหน้าที่ค้างบนป้าย ส่งต่อก่อน (ล้าง lbl ก่อนส่ง: ตัวที่ส่งจะวนกลับมาที่นี่)
    for (const [id, t] of touch) if (t.lbl && id !== e.pointerId) { t.lbl = false; fwd(ctx, id, t); }
    if (lbl) { touch.get(e.pointerId).lbl = false; fwd(ctx, e.pointerId, { x: e.clientX, y: e.clientY }); return; }
  }
  if (e.target !== ctx.cvs[ctx.layer] && !bhHas(ctx, e)) return;
  fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  ctx.pd = fingers.size === 2 ? spread(ctx) : 0;
  ctx.pAcc = 0;
}
export function onTMove(ctx, e) {
  const { fingers, edge } = ctx;
  const t = ctx.touch.get(e.pointerId);
  if (t) { t.x = e.clientX; t.y = e.clientY; }
  // นิ้วเดียวเริ่มบนป้ายแล้วลาก = หมุนแผนที่ (ไม่ใช่แตะป้าย)
  if (t?.lbl && ctx.touch.size === 1 && Math.hypot(t.x - t.x0, t.y - t.y0) > 12) {
    t.lbl = false;
    ctx.multi = true; // ยกนิ้วแล้วไม่นับเป็นแตะป้าย
    fwd(ctx, e.pointerId, { x: t.x0, y: t.y0 });
  }
  if (!fingers.has(e.pointerId)) return;
  fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (fingers.size !== 2) return;
  const d = spread(ctx);
  if (!(ctx.pd > 0 && d > 0) || d === ctx.pd) return;
  const ratio = d / ctx.pd;
  ctx.pd = d;
  const now = stamp(e);
  const dir = ratio > 1 ? "in" : "out";
  if (bhOwns(ctx.bh) && ctx.bhv) {
    // บีบในหลุมดำ: ระยะตามอัตราส่วนนิ้ว; ที่ขอบ = สะสมเป็นก้าว
    if (!bhZoom(ctx.bh.dist, dir, 1).edge) {
      ctx.pAcc = 0;
      bhZoomStep(ctx, dir, ratio > 1 ? ratio : 1 / ratio, now);
      return;
    }
    const s = pinchStep(ctx.pAcc, ratio);
    ctx.pAcc = s.acc;
    if (s.dir) bhZoomStep(ctx, s.dir, 1, now);
    else edge.seen(now);
    return;
  }
  if (!edgeTo(ctx, dir)) {
    ctx.pAcc = 0;
    zoomStep(ctx, dir, now);
    return;
  }
  const s = pinchStep(ctx.pAcc, ratio);
  ctx.pAcc = s.acc;
  if (s.dir) zoomStep(ctx, s.dir, now);
  else edge.seen(now);
}
export function onTUp(ctx, e) {
  if (ctx.touch.delete(e.pointerId) && ctx.multi) {
    ctx.pinchT = performance.now() + 400;
    if (!ctx.touch.size) ctx.multi = false;
  }
  if (!ctx.fingers.delete(e.pointerId)) return;
  ctx.pd = 0;
  ctx.pAcc = 0;
}
// ลากในหลุมดำ = มองรอบ ๆ (นิ้วเดียว/เมาส์); สองนิ้ว = บีบ (ไม่ลาก)
export function onBDown(ctx, e) {
  if (!bhOwns(ctx.bh) || !ctx.bhv) return;
  ctx.drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  ctx.ui.canvas4.setPointerCapture?.(e.pointerId);
  ctx.ui.canvas4.style.cursor = "grabbing";
}
export function onBMove(ctx, e) {
  const { drag } = ctx;
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  drag.x = e.clientX;
  drag.y = e.clientY;
  if (ctx.fingers.size < 2 && bhOwns(ctx.bh) && ctx.bhv) ctx.bhv.look(dx, dy);
}
export function onBUp(ctx, e) {
  if (!ctx.drag || e.pointerId !== ctx.drag.id) return;
  ctx.drag = null;
  ctx.ui.canvas4.style.cursor = "";
}
export const noScroll = (e) => e.preventDefault(); // ล้อบน canvas หลุมดำไม่เลื่อนหน้า
// หยุดหมุนอัตโนมัติขณะผู้ใช้ลาก แล้วกลับมาหมุนหลัง 3 วินาที
export function onStart(ctx) { clearTimeout(ctx.idle); act(ctx).controls.autoRotate = false; }
export function onEnd(ctx) { clearTimeout(ctx.idle); ctx.idle = setTimeout(() => { act(ctx).controls.autoRotate = spinOn(ctx); }, 3000); }
export function onVis(ctx) { return document.hidden ? pause(ctx) : schedule(ctx); }
export function onMotion(ctx) { ctx.reduced = ctx.mqMotion.matches; act(ctx).controls.autoRotate = spinOn(ctx); }
// บริบท WebGL หาย: preventDefault เพื่อให้กู้คืนได้ (three.js ตั้งค่าใหม่เอง) ถ้าไม่กลับใน 4 วินาที → รายการ + ปุ่ม Reload
export function onLostCtx(ctx, e) {
  e.preventDefault();
  pause(ctx);
  clearTimeout(ctx.lostT);
  ctx.lostT = setTimeout(() => { ctx.destroy(); ctx.onLost(true); }, 4000);
}
export function onRestoredCtx(ctx) {
  clearTimeout(ctx.lostT);
  ctx.last = 0;
  schedule(ctx);
}

// capture ที่ stage: ทำงานก่อน OrbitControls บน canvas
export const CAP = { capture: true, passive: true };
// ผูกตัวฟังทั้งหมด (ตัวที่ผูกเก็บใน ctx.h เพื่อถอดได้ตอน destroy)
export function bindInput(ctx) {
  const { ui, scs, cvs } = ctx;
  const h = (fn) => (e) => fn(ctx, e);
  ctx.h = {
    down: h(onDown), up: h(onUp), hover: h(onHover), key: h(onKey), hash: h(onHash),
    wheel: h(onWheel), lblWheel: h(lblWheel), tDown: h(onTDown), tMove: h(onTMove), tUp: h(onTUp),
    bDown: h(onBDown), bMove: h(onBMove), bUp: h(onBUp), start: h(onStart), end: h(onEnd),
    vis: h(onVis), motion: h(onMotion), lost: h(onLostCtx), restored: h(onRestoredCtx),
  };
  const H = ctx.h;
  ctx.LBLS = [ui.labels, ui.labels2, ui.labels3, ui.labels4, ui.labels5, ui.labels6];
  for (const n of ctx.LBLS) n.addEventListener("wheel", H.lblWheel, { passive: false });
  for (const L of LS) {
    const c = cvs[L];
    c.addEventListener("pointerdown", H.down);
    c.addEventListener("pointerup", H.up);
    c.addEventListener("pointermove", H.hover);
    c.addEventListener("webglcontextlost", H.lost);
    c.addEventListener("webglcontextrestored", H.restored);
    scs[L].controls.addEventListener("start", H.start);
    scs[L].controls.addEventListener("end", H.end);
  }
  ui.canvas4.addEventListener("pointerdown", H.bDown);
  ui.canvas4.addEventListener("pointermove", H.bMove);
  ui.canvas4.addEventListener("pointerup", H.bUp);
  ui.canvas4.addEventListener("pointercancel", H.bUp);
  ui.canvas4.addEventListener("wheel", noScroll, { passive: false });
  ui.stage.addEventListener("wheel", H.wheel, CAP);
  ui.stage.addEventListener("pointerdown", H.tDown, CAP);
  ui.stage.addEventListener("pointermove", H.tMove, CAP);
  ui.stage.addEventListener("pointerup", H.tUp, CAP);
  ui.stage.addEventListener("pointercancel", H.tUp, CAP);
  addEventListener("keydown", H.key);
  addEventListener("hashchange", H.hash);
  document.addEventListener("visibilitychange", H.vis);
  ctx.mqMotion.addEventListener?.("change", H.motion);
}
// ถอดตัวฟังทั้งหมด (ตอน destroy)
export function unbindInput(ctx) {
  const { ui, cvs } = ctx;
  const H = ctx.h;
  for (const L of LS) {
    const c = cvs[L];
    c.removeEventListener("pointerdown", H.down);
    c.removeEventListener("pointerup", H.up);
    c.removeEventListener("pointermove", H.hover);
    c.removeEventListener("webglcontextlost", H.lost);
    c.removeEventListener("webglcontextrestored", H.restored);
  }
  clearTimeout(ctx.lostT);
  ui.stage.removeEventListener("wheel", H.wheel, CAP);
  ui.stage.removeEventListener("pointerdown", H.tDown, CAP);
  ui.stage.removeEventListener("pointermove", H.tMove, CAP);
  ui.stage.removeEventListener("pointerup", H.tUp, CAP);
  ui.stage.removeEventListener("pointercancel", H.tUp, CAP);
  removeEventListener("keydown", H.key);
  removeEventListener("hashchange", H.hash);
  document.removeEventListener("visibilitychange", H.vis);
  ctx.mqMotion.removeEventListener?.("change", H.motion);
  ui.canvas4.removeEventListener("pointerdown", H.bDown);
  ui.canvas4.removeEventListener("pointermove", H.bMove);
  ui.canvas4.removeEventListener("pointerup", H.bUp);
  ui.canvas4.removeEventListener("pointercancel", H.bUp);
  ui.canvas4.removeEventListener("wheel", noScroll);
  for (const n of ctx.LBLS) n.removeEventListener("wheel", H.lblWheel, { passive: false });
}
