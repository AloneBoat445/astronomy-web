// warp ข้ามชั้น: เลือก/ไป/ถึง/ข้าม, ภาพรวมของชั้น, เริ่มต้นจากลิงก์
import { isCatId } from "../../catalog.js";
import { replay } from "../../clock.js";
import { VISITORS } from "../../data/visitors.js";
import { OV_OF, sameStop } from "../../edge.js";
import { azEl, dirFrom, dist3, warpView } from "../../frame.js";
import { CENTRE, GALAXY_OV } from "../../galaxy.js";
import { blendAt, canvasAlpha, convertPose, crossDone, crossPoseAt, planCross, realKm, srcKm } from "../../layers.js";
import { hashFor, parseHash, routeId } from "../../route.js";
import { ALL } from "../../search.js";
import { OVERVIEW } from "../../stars.js";
import { LY_KM, formatDistance, formatIn } from "../../units.js";
import { bhIn } from "./bh.js";
import { hint, openCard } from "./card.js";
import { arriveDist, endAe, limits, outOv, overview, upOf } from "./framing.js";
import { setAlpha, setLayer, showOnly } from "./layers.js";
import { setClock } from "./loop.js";
import { AZ0, EL, LS, OVS, REPLAY_DIST, OUTER, SGR, act, find, lay, posIn, size, spinOn } from "./state.js";

const OV_NAME = { solar: "Solar System", stars: "Nearby stars", galaxy: "Milky Way", group: "Local Group", cosmos: "Laniakea" };
// ---- warp ----
export const viewAt = (w, k) => warpView(w.d0, w.d1, w.up0, w.up1, k);
// ระยะภาพรวมของชั้น (ปลายทาง goOv): คิดใหม่ได้ทุกเฟรม เพราะการ์ดที่กำลังปิดยังบังกรอบตอนเริ่ม warp
export function ovOf(ctx, id) { return arriveDist(ctx, id === "sun" ? "solar-system" : id); }
// fit = ระยะปลายทางคือระยะถึง (อัปเดตได้ถ้าสลับสเกลกลางทาง); ov = ปลายทางคือภาพรวมของชั้น (ovOf ทุกเฟรม)
// ข้ามชั้นได้: เริ่มจากท่าปัจจุบันของชั้นที่ใช้งาน (กดใหม่กลางทาง = แผนใหม่จากตรงนั้น)
export function goTo(ctx, id, dist, fit = false, ov = false) {
  ctx.glide = null;
  ctx.trail = []; // ซูมทะลุตั้งรอยใหม่เองหลังเรียก
  ctx.edge.reset();
  hint(ctx, null);
  ctx.bh.to = 0; // ไปที่อื่น/สเกล = ออกจากหลุมดำ (เฟดออกพร้อม warp)
  const from = ctx.layer, to = lay(id);
  const p = act(ctx).pose();
  const { az } = azEl(p.dir);
  const end = endAe(ctx, id, az, fit);
  const { warp } = ctx;
  ctx.warp = {
    cross: planCross({ target: p.target, dist: p.dist }, from, { target: posIn(ctx, to, id), dist }, to, { reduced: ctx.reduced }),
    t: 0,
    fromId: warp ? null : ctx.cam, // เริ่มใหม่กลางทาง = เริ่มจากท่าปัจจุบัน
    srcId: ctx.cam, // ใช้คำนวณระยะจริงบนตัวบอกระยะ
    src: warp ? srcKm(p, from) : null, // เริ่มใหม่กลางทาง: ต้นทาง = ท่ากล้องตอนนี้ (กม.) ไม่ใช่เป้าเดิม
    toId: id, from, to, fit, ov,
    d0: p.dir, d1: dirFrom(end.az, end.el),
    up0: { ...act(ctx).camera.up }, // เริ่มใหม่กลางทาง = แกนที่ไล่ไปแล้ว ไม่กระโดดกลับ
    up1: upOf(to),
  };
  ctx.cam = id;
  for (const L of LS) {
    ctx.scs[L].controls.enabled = false;
    ctx.scs[L].controls.autoRotate = false;
  }
}

// card = false: ไปถึงโดยไม่เปิดการ์ด (ย้อนรอยด้วยการซูม) — ปุ่มข้อมูลยังเปิดเองได้
export function select(ctx, id, card = true) {
  if (OVS.has(id)) return goLayer(ctx, lay(id)); // ป้าย Milky Way ในกลุ่มท้องถิ่น = ไปชั้นทางช้างเผือก
  const d = find(id);
  if (!d) return;
  const { ui } = ctx;
  ctx.catWant = null; // เลือกที่อื่นแล้ว: แคตตาล็อกโหลดเสร็จทีหลังต้องไม่ดึงกล้องไป
  ctx.trail = [];
  ctx.sel = d.id;
  history.replaceState(null, "", hashFor(d.id));
  ui.setSelected(ctx.sel);
  for (const L of LS) ctx.scs[L].setSelected(ctx.sel);
  if (d.id === ctx.cam && !ctx.warp) {
    if (d.id === SGR && ctx.layer === "galaxy" && ctx.bh.to === 0) bhIn(ctx); // ออกมาแล้วกดซ้ำ = กลับเข้าไป
    openCard(ctx);
    return;
  }
  if (card) ui.hideCard(false, true); // การ์ดจะเปิดตอนถึง: คงการย้ายโฟกัสของมือถือไว้
  else ui.hideCard(true);
  ctx.wantCard = card;
  goTo(ctx, d.id, arriveDist(ctx, d.id), true);
}

export function startReplay(ctx, id) {
  const v = VISITORS.find((x) => x.id === id);
  if (!v) return;
  setClock(ctx, replay(ctx.clock, v));
  goTo(ctx, "sun", REPLAY_DIST); // มองจากดวงอาทิตย์ให้เห็นวัตถุโค้งผ่าน; การ์ดยังเปิดอยู่
}

export function stepWarp(ctx, dt) {
  const { scs, ui } = ctx;
  const w = ctx.warp;
  const c = w.cross;
  const first = c.legs[0].plan, last = c.legs[c.legs.length - 1].plan;
  w.t = Math.min(c.duration, w.t + dt);
  // เป้าเคลื่อนตามเวลา → อัปเดตปลายทาง (และต้นทางถ้าเป็นวัตถุ); ขานิ่งของโหมดลดการเคลื่อนไหวอัปเดตทั้งคู่
  last.to.target = posIn(ctx, w.to, w.toId);
  if (c.reduced && c.legs.length > 1) last.from.target = last.to.target;
  if (w.fromId) {
    first.from.target = posIn(ctx, w.from, w.fromId);
    if (c.reduced && c.legs.length > 1) first.to.target = first.from.target;
  }
  if (w.fit && w.to === "solar") last.to.dist = arriveDist(ctx, w.toId);
  if (w.ov) last.to.dist = ovOf(ctx, w.toId); // การ์ดปิดแล้ว = กรอบกว้างขึ้น → ระยะภาพรวมจริง

  const p = crossPoseAt(c, w.t);
  if (p.layer !== ctx.layer) setLayer(ctx, p.layer); // ส่งต่อ: ป้ายชื่อ/คลิก/แผงเปลี่ยนชั้น
  const u = c.duration > 0 ? w.t / c.duration : 1;
  const k = c.reduced ? (u < 0.5 ? 0 : 1) : u; // โหมด fade: ตัดมุมตอนจอมืด
  const { dir, up } = viewAt(w, k);
  scs[p.layer].setUp(up);
  scs[p.layer].place(p.target, p.dist, dir);

  // ครอสเฟด: blendAt บอกสองชั้นที่ผสมกัน (นอกช่วงเฟด = ชั้นเดียว) → ความทึบของทุก canvas
  // ชั้นที่เห็นแต่ไม่ใช่ชั้นของท่ากล้อง วางท่าเดียวกันแปลงหน่วย (ทิศกล้องเดียวกัน)
  const al = canvasAlpha(blendAt(c, w.t));
  setAlpha(ctx, al);
  for (const L of LS) {
    if (L === p.layer || !(al[L] > 0)) continue;
    const q = convertPose(p, p.layer, L);
    scs[L].setUp(up); // ทุกชั้นที่เห็นหมุนภาพเท่ากัน (ครอสเฟดไม่เหลื่อม)
    scs[L].place(q.target, q.dist, dir);
  }
  ui.setFade(c.reduced ? p.fade : 0); // ครอสเฟดจริงไม่ทำจอมืด

  // ระยะจริงระหว่างสองเป้า (ไม่ใช่ระยะที่วาด) + ส่วนที่เดินทางไปแล้ว; ชั้นดาวบอกเป็นปีแสง
  // ภาพรวม/บริเวณของชั้นนอกไม่มีจุดเดียวให้วัด: แสดงแค่ชื่อ
  const total = [w.srcId, w.toId].some(vague) ? 0 : dist3(w.src ?? kmOf(ctx, w.srcId), kmOf(ctx, w.toId));
  const name = find(w.toId)?.name ?? OV_NAME[lay(w.toId)];
  ui.setReadout(
    total > 0 ? `${name} · ${formatDistance(total)}` : name, // จุดชมที่ดวงอาทิตย์: ไม่มีระยะเดินทางให้บอก
    total > 0 ? `${formatIn(total * crossDone(c, w.t), p.layer)} travelled` : "",
  );
  if (w.t >= c.duration) arrive(ctx);
}

const vague = (id) => OUTER.has(lay(id)) && (OVS.has(id) || find(id)?.kind === "region");
// ตำแหน่งจริง (กม.) ของปลายทาง warp; ภาพรวม Milky Way = ใจกลางดาราจักร
export function kmOf(ctx, id) {
  return id === GALAXY_OV ? { x: CENTRE.x * LY_KM, y: CENTRE.y * LY_KM, z: CENTRE.z * LY_KM } : realKm(find(id), ctx.clock.date);
}

export function arrive(ctx) {
  const { scs, ui } = ctx;
  const w = ctx.warp;
  const end = crossPoseAt(w.cross, w.cross.duration);
  ctx.warp = null;
  setLayer(ctx, w.to);
  showOnly(ctx, w.to);
  const sc = scs[w.to];
  for (const L of LS) scs[L].setUp(null); // คืนแกนขึ้นของแต่ละชั้น
  sc.place(posIn(ctx, w.to, w.toId), end.dist, w.d1);
  // สเกลยังเปลี่ยนไม่เสร็จ → เลื่อนกล้องต่อไปจนถึงระยะใหม่ (ไม่กระตุก)
  if (w.to === "solar" && w.toId !== "solar-system" && ctx.S !== ctx.scaleTo) ctx.glide = { id: w.toId, d0: end.dist, s0: ctx.S };
  const [mn, mx] = limits(ctx, w.toId);
  sc.rest(mn, mx, spinOn(ctx));
  if (OUTER.has(w.to)) ctx.outDist = outOv(ctx, w.to);
  ui.setReadout(null);
  ctx.lastWhere = 0; // ตัวบอกระยะตอนพักขึ้นทันทีเฟรมนี้
  ui.setFade(0);
  if (w.to === "galaxy" && w.toId === SGR && !w.back) bhIn(ctx); // พักที่ Sagittarius A* แล้วค่อยเฟดเข้าหลุมดำ (ย้อนรอย = รอซูมเข้าอีกที)
  if (ctx.wantCard) {
    ctx.wantCard = false;
    openCard(ctx);
  }
}

// Esc / แตะตัวบอกระยะ → ถึงทันที (ข้ามชั้นก็ไปจบในชั้นปลายทาง)
export function skip(ctx) {
  if (ctx.warp) arrive(ctx);
}

// ไปภาพรวมของชั้น: r = OVERVIEW / GALAXY_OV / null (ภาพรวมระบบสุริยะ) — ไม่มีการ์ด
export function goOv(ctx, r) {
  ctx.catWant = null;
  ctx.sel = r ?? "sun";
  ctx.wantCard = false;
  ctx.ui.setSelected(ctx.sel);
  for (const L of LS) ctx.scs[L].setSelected(ctx.sel);
  ctx.ui.hideCard(!r);
  const id = r ?? "sun";
  goTo(ctx, id, ovOf(ctx, id), false, true);
}
// แถบสเกล / ซูมทะลุ → ภาพรวมของชั้น L (ลิงก์ตามไปด้วย; ระบบสุริยะ = ไม่มี #)
export function goLayer(ctx, L) {
  const r = L === "solar" ? null : OV_OF[L];
  ctx.trail = [];
  if (ctx.warp && sameStop(ctx.warp.toId, r ?? "sun")) return; // กดซ้ำระหว่างทาง (sun = solar-system): ไม่เริ่มใหม่
  history.replaceState(null, "", r ? hashFor(r) : location.pathname + location.search);
  goOv(ctx, r);
}

// ---- เริ่มต้นจากลิงก์ ----
export function startAt(ctx) {
  const { scs, ui } = ctx;
  const hid = parseHash(location.hash);
  let r = routeId(hid, ALL);
  if (isCatId(hid)) { r = OVERVIEW; ctx.catWant = hid; } // ดาวแคตตาล็อก: เริ่มที่ภาพรวมชั้นดาว แล้วบินไปเมื่อโหลดเสร็จ
  const { w, h } = size(ctx);
  for (const L of LS) scs[L].resize(w, h);
  if (!r) {
    // ไม่รู้จัก/ไม่มี → ภาพรวมที่ดวงอาทิตย์ (แบบเฟส 1)
    if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  } else {
    ctx.sel = ctx.cam = r;
    if (r !== hid && !ctx.catWant) history.replaceState(null, "", hashFor(r)); // ดาวเคราะห์ที่หายไป → ดาวแม่/ภาพรวม
  }
  const L = lay(ctx.cam);
  setLayer(ctx, L);
  showOnly(ctx, L);
  const ae = r ? endAe(ctx, ctx.cam, AZ0, true) : { az: AZ0, el: EL };
  scs[L].place(posIn(ctx, L, ctx.cam), r ? arriveDist(ctx, ctx.cam) : overview(ctx), dirFrom(ae.az, ae.el));
  if (r && !OVS.has(r)) openCard(ctx);
  else ui.hideCard(!r);
  const [mn, mx] = limits(ctx, ctx.cam);
  scs[L].rest(mn, mx, spinOn(ctx));
  if (OUTER.has(L)) ctx.outDist = outOv(ctx, L);
  if (L === "galaxy" && ctx.cam === SGR) bhIn(ctx, true); // ลิงก์ตรง: เปิดหลุมดำเลยที่ 2.4 AU
  ui.setSelected(ctx.sel);
  for (const k of LS) scs[k].setSelected(ctx.sel);
  ui.setDate(ctx.clock.date);
  ui.setRate(ctx.clock.rate);
}
