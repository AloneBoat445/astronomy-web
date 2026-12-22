// ต่อทุกส่วนเข้าด้วยกัน: ตรวจ GPU, สามฉาก (ระบบสุริยะ + ดาวใกล้ + Milky Way), UI, warp ข้ามชั้น, นาฬิกา, ลิงก์ #/map/<id>, ลูปวาด
import sbdb from "../../data/sbdb.json";
import { findDestination, ALL, DESTINATIONS, STAR_DESTS, GALAXY_DESTS, SYSTEMS, CAT, addCatalog } from "../search.js";
import { CAT_URL, unpack, dedup, catDest, named, isCatId } from "../catalog.js";
import { VISITORS } from "../data/visitors.js";
import { ORDER, planCross, crossPoseAt, blendAt, canvasAlpha, convertPose, crossDone, realKm, srcKm } from "../layers.js";
import { OVERVIEW, EDGE_LY } from "../stars.js";
import { GALAXY_OV, CENTRE } from "../galaxy.js";
import { ovLimits } from "../galaxy-geom.js";
import { overviewR } from "../sysdraw.js";
import { createClock, tick, setRate, toNow, replay } from "../clock.js";
// "?map" = สำเนาแยกในชังก์แผนที่ (ไม่ให้ quality.js แยกชังก์ แล้วบันเดิล Hero เปลี่ยน)
import { isSoftwareGpu, mapTier, stepDownMap, frameAvg, canMeasure } from "../../lib/quality.js?map";
import { formatDistance, formatIn, LY_KM } from "../units.js";
import { arrivalDist, scaleStep, zoomLimits } from "../bodies.js";
import { NEBULA, nebulaLimits } from "../nebula.js";
import { dirFrom, azEl, overviewDist, dist3, moonSideAz, litAz, sideAz, fitPoints, warpView } from "../frame.js";
import { createEdge, climbTo, trailStep, sameStop, OV_OF, hintText, wheelStep, pinchStep } from "../edge.js";
import { BH_HINT, bhPhase, bhStep, bhOwns, bhUi, bhEnter, bhZoom, bhKOf, bhShadowPx } from "../bh.js";
import { cardInfo, distRow } from "../card.js";
import { viewSpan, bhSpan, spanText, SPAN_UNIT } from "../where.js";
import { parseHash, hashFor, routeId } from "../route.js";
import { buildUi, el } from "./ui.js";
import { createLabels } from "./labels.js";
import { renderFallback } from "./fallback.js";
import {
  EL, AZ0, LIT_KINDS, SYS_R, REPLAY_DIST, GAL_AE, GAL_EL, OVS, OV_PTS, OV_ALL, OV_PAD, GAL_UP, WORLD_UP, SGR, DEBUG,
  find, lay, route, sid, createState, act, posIn, size, spinOn,
} from "./app/state.js";

const LS = ORDER;

// มี WebGL2 และไม่ใช่ GPU ซอฟต์แวร์?
function gpuOk() {
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2");
    if (!gl) return false;
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return DEBUG || !isSoftwareGpu(name);
  } catch {
    return false;
  }
}

export function startMap(root) {
  let impl = null;
  let dead = false;
  const fallback = (lost = false) => {
    impl?.destroy();
    impl = dead ? null : renderFallback(root, new Date(), lost);
  };
  if (!gpuOk()) fallback();
  else {
    Promise.all([import("./scene.js"), import("./stars-scene.js"), import("./galaxy-scene.js"), import("./bh-view.js")])
      .then(([{ createScene }, { createStarsScene }, { createGalaxyScene }, { createBhView }]) => {
        if (dead) return;
        try {
          impl = run(root, { createScene, createStarsScene, createGalaxyScene, createBhView }, fallback);
        } catch (err) {
          console.warn("3D map disabled:", err?.message);
          fallback();
        }
      })
      .catch(() => fallback());
  }
  return {
    destroy() {
      dead = true;
      impl?.destroy();
      impl = null;
    },
  };
}

function run(root, { createScene, createStarsScene, createGalaxyScene, createBhView }, onLost) {
  const mqMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const scaleTo = new URLSearchParams(location.search).get("scale") === "true" ? 1 : 0;
  const ctx = createState({ reduced: mqMotion.matches, clock: createClock(new Date()), scaleTo });
  Object.assign(ctx, { root, mqMotion, onLost, createBhView });

  const ui = buildUi(root, {
    onSelect: (id) => select(ctx, id), onSkip: () => skip(ctx), onInfo: () => openCard(ctx), onClose: () => closeCard(ctx),
    onRate: (r) => { ctx.clock = setRate(ctx.clock, r); ui.setRate(ctx.clock.rate); },
    onNow: () => setClock(ctx, toNow(ctx.clock, new Date())),
    onReplay: (id) => startReplay(ctx, id),
    onScale: () => toggleScale(ctx),
    onLayer: (L) => goLayer(ctx, L),
  });
  ctx.ui = ui;
  // สามฉาก สร้างครั้งเดียว ซ้อนตาม ORDER: solar (AU) ui.canvas → stars (ly) ui.canvas2 → galaxy (ly) ui.canvas3
  const solar = createScene(ui.canvas, { date: ctx.clock.date });
  // ระดับคุณภาพของแผนที่ (ดาราจักร + หลุมดำ) ลดเองเมื่อเฟรมช้า
  ctx.tier = mapTier({ width: innerWidth, dpr: devicePixelRatio, cores: navigator.hardwareConcurrency, reducedMotion: ctx.reduced });
  let starsSc, galSc;
  try {
    starsSc = createStarsScene(ui.canvas2, { date: ctx.clock.date, systems: SYSTEMS });
    galSc = createGalaxyScene(ui.canvas3, { dests: GALAXY_DESTS, tier: ctx.tier });
  } catch (err) {
    solar.dispose();
    starsSc?.dispose();
    throw err;
  }
  ctx.solar = solar;
  ctx.starsSc = starsSc;
  ctx.galSc = galSc;
  ctx.scs = { solar, stars: starsSc, galaxy: galSc };
  ctx.cvs = { solar: ui.canvas, stars: ui.canvas2, galaxy: ui.canvas3 };
  // ชั้น galaxy: ป้าย "You are here" ที่ดวงอาทิตย์ (กด = กลับระบบสุริยะ เหมือนป้าย Solar System ในชั้นดาว)
  const home = { ...STAR_DESTS.find((d) => d.id === "solar-system"), name: "You are here", you: true };
  // กดป้าย = เลือก (ผ่าน pickLbl: ไม่นับนิ้วที่ยกหลังบีบ)
  const lblPick = (id) => pickLbl(ctx, id);
  ctx.lbls = {
    solar: createLabels(ui.labels, DESTINATIONS, lblPick),
    stars: createLabels(ui.labels2, STAR_DESTS, lblPick, true),
    galaxy: createLabels(ui.labels3, [...GALAXY_DESTS, home], lblPick, true),
  };
  if (ctx.S) { solar.setScale(ctx.S); ui.setTrue(true); }
  // ซูมทะลุ: นับก้าวที่ขอบ + คำใบ้ (ซ่อนเองหลังไม่มีอินพุต 1.5 วิ)
  ctx.edge = createEdge();
  document.fonts?.ready.then(() => bhRemeasure(ctx));
  // ภาพรวมชั้นดาว (ly)
  ctx.sovR = overviewR(SYSTEMS);

  startAt(ctx);
  if (DEBUG) window.__map = testHook(ctx);
  bindInput(ctx);
  ctx.ovDist = overview(ctx);
  ctx.sovDist = starsOv(ctx);
  ctx.govDist = galOv(ctx);
  ctx.ro = new ResizeObserver(() => onResize(ctx));
  ctx.ro.observe(ui.stage);
  ctx.io = new IntersectionObserver(([e]) => onSeen(ctx, e));
  ctx.io.observe(root);

  schedule(ctx);

  const destroy = () => destroyMap(ctx);
  ctx.destroy = destroy;
  return { destroy };
}

// ธงทดสอบ: อ่านอย่างเดียว (ชั้น/เป้ากล้อง/warp/หลุมดำ/ระยะ+ขอบซูม)
function testHook(ctx) {
  const { scs, cvs, galSc, starsSc } = ctx;
  return {
    get tier() { return { ...ctx.tier }; }, get steps() { return ctx.mSteps; },
    get layer() { return ctx.layer; }, get cam() { return ctx.cam; }, get warp() { return !!ctx.warp; },
    get bh() { return { ...ctx.bh }; }, get hint() { return ctx.hintOn; }, get trail() { return ctx.trail.map((t) => t.id); },
    get zoom() { const c = act(ctx).controls; return { dist: act(ctx).pose().dist, min: c.minDistance, max: c.maxDistance }; },
    get pose() { const p = act(ctx).pose(); const u = act(ctx).camera.up; return { ...p, up: { x: u.x, y: u.y, z: u.z } }; },
    // ใจกลางดาราจักรบนจอ (px ใน canvas) + ขนาด canvas
    proj(id) { const p = galSc.project(id); return { x: p.x, y: p.y, front: p.front }; }, // วัตถุชั้น galaxy บนจอ
    sproj(id) { const p = starsSc.project(id); return { x: p.x, y: p.y, front: p.front }; }, // วัตถุชั้นดาวบนจอ (รวมดาวแคตตาล็อก)
    get core() { const p = galSc.project(GALAXY_OV); return { x: p.x, y: p.y, w: galSc.size?.w ?? cvs.galaxy.clientWidth, h: galSc.size?.h ?? cvs.galaxy.clientHeight }; },
    get bhEl() { return ctx.bhv && !ctx.bhDead ? ctx.bhv.el : null; },
    // มุมราบที่ลากเองในหลุมดำ (ไม่รวมการหมุนช้าตามเวลา); px ที่ลากแนวนอนครบหนึ่งรอบ (ชั้น/หลุมดำ)
    get bhYaw() { return ctx.bhv && !ctx.bhDead ? ctx.bhv.yaw : null; },
    get turnPx() { return bhOwns(ctx.bh) && ctx.bhv ? ctx.bhv.turnPx : cvs[ctx.layer].clientHeight / act(ctx).controls.rotateSpeed; },
    // จุดหมายทุกชั้น (จาก search.js) + ภาพรวมของแต่ละชั้น
    get dests() { return ALL.map((d) => ({ id: d.id, layer: d.layer, name: d.name, kind: d.kind })); },
    get stops() { return { ...OV_OF }; },
    // หยุด/คืนการหมุนเอง (ให้วัดมุมหลังลากได้)
    still(on = true) { ctx.still = on; for (const L of LS) scs[L].controls.autoRotate = L === ctx.layer && spinOn(ctx); },
  };
}

function destroyMap(ctx) {
  if (ctx.dead) return;
  ctx.dead = true;
  pause(ctx);
  clearTimeout(ctx.idle);
  ctx.ro.disconnect();
  ctx.io.disconnect();
  unbindInput(ctx);
  clearTimeout(ctx.hintT);
  for (const L of LS) {
    ctx.lbls[L].destroy();
    ctx.scs[L].dispose();
  }
  ctx.bhv?.dispose(); // ครั้งเดียว ตอนปิดหน้า
  if (DEBUG) delete window.__map;
  ctx.ui.destroy();
}

// ---- หลุมดำ Sagittarius A* (canvas ที่สี่) ----
function bhGet(ctx) {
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
function bhKill(ctx) {
  ctx.bhDead = true;
  ctx.bh.to = 0;
  ctx.bh.a = 0;
  ctx.bhv?.dispose();
  bhOff(ctx);
  setAlpha(ctx, ctx.base);
}
// เข้า (ทุกทาง: เลือก/กดซ้ำ/ซูมเข้า/ลิงก์ตรง): ระยะเป้า 2.4 AU เสมอ แม้กำลังเฟดออก (ภาพเลื่อนจากระยะเดิม)
// now = เปิดทันที (ลิงก์ตรง)
function bhIn(ctx, now = false) {
  const v = bhGet(ctx);
  if (!v) return;
  ctx.edge.reset(); // เหมือน goTo: ก้าวที่ขอบเริ่มนับใหม่
  Object.assign(ctx.bh, bhEnter(ctx.bh, now));
  v.setDist(ctx.bh.dist);
  v.resize();
  setAlpha(ctx, ctx.base);
}
// ซ่อนป้าย/ตัวบอกระยะของหลุมดำ (หลังเฟดออกจนหมด)
function bhOff(ctx) {
  ctx.bhv?.show(0);
  bhUiSet(ctx, false);
  if (ctx.bhShown) {
    ctx.bhShown = false;
    if (!ctx.warp) { ctx.ui.setReadout(null); ctx.lastWhere = 0; }
  }
  if (ctx.hintOn && ctx.bh.to === 0) hint(ctx, null);
}
// canvas ที่สี่รับอินพุต + ป้ายหลุมดำ (แทนป้าย Milky Way): เฉพาะตอน bhUi; ออก = คืนดาราจักรทันที
function bhUiSet(ctx, on) {
  if (on === ctx.bhUiOn) return;
  ctx.bhUiOn = on;
  ctx.ui.setBh(on);
}
// ป้ายชื่อหลุมดำ: Sagittarius A* (สี --disc) + ดาว S; ขนาดวัดครั้งเดียว (ล้างตอน resize/ฟอนต์โหลด)
const BH_NAMES = { [SGR]: "Sagittarius A*" };
function bhLabel(ctx, id) {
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
function bhRemeasure(ctx) { for (const b of ctx.bhLbl.values()) b.w = 0; }
// กล่องชนกัน?
const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
function bhLabels(ctx) {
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
function bhFrame(ctx, dt) {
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

// ---- คำใบ้ (ซ่อนเองหลังไม่มีอินพุต 1.5 วิ) ----
function hint(ctx, text) {
  clearTimeout(ctx.hintT);
  ctx.hintOn = !!text;
  ctx.ui.setHint(text);
  if (text) ctx.hintT = setTimeout(() => hint(ctx, null), 1500);
}

// ---- การ์ด where: ระยะจากดวงอาทิตย์ของเป้ากล้อง (ตอนพัก) + View spans (ทุก 200 ms) ----
const shortLy = (t) => t.replace(" light-years", " ly");
function whereFrame(ctx, now) {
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

// ---- ดาวแคตตาล็อก HYG: โหลดครั้งเดียวตอนเปิดชั้นดาวครั้งแรก ----
function loadCat(ctx) {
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

// ---- แสดง/ซ่อนชั้น ----
function setVis(ctx, L, on) {
  if (on && L === "stars") loadCat(ctx);
  if (ctx.vis[L] === on) return;
  ctx.vis[L] = on;
  ctx.scs[L].setVisible(on);
  if (on) ctx.scs[L].setDate(ctx.clock.date); // ซ่อนอยู่ไม่ได้อัปเดตเวลา
}
// ความทึบของทุก canvas (0 = ซ่อน ไม่วาด); Milky Way จางลงตามหลุมดำ (1 − bh.a)
function setAlpha(ctx, al) {
  ctx.base = al;
  for (const L of LS) {
    const v = L === "galaxy" ? al[L] * (1 - ctx.bh.a) : al[L];
    setVis(ctx, L, v > 0);
    ctx.scs[L].setOpacity(v);
  }
}
// เห็นแค่ชั้น L
function showOnly(ctx, L) { setAlpha(ctx, canvasAlpha({ a: L, b: L, m: 1 })); }
// ชั้นที่ใช้งาน: ชั้นอื่นไม่รับคลิก ไม่หมุนเอง; หัวแผง/ป้ายชื่อ/ปุ่มสเกลตามชั้น
function setLayer(ctx, L) {
  const { scs, cvs } = ctx;
  for (const o of LS) {
    if (o === L) continue;
    scs[o].controls.enabled = false;
    scs[o].controls.autoRotate = false;
    cvs[o].style.pointerEvents = "none";
  }
  cvs[L].style.pointerEvents = "";
  if (L === "stars") loadCat(ctx);
  ctx.layer = L;
  ctx.ui.setLayer(L);
}

// ---- จัดกรอบ ----
// ภาพรวมทั้งระบบ พอดีกับพื้นที่ที่แผงไม่บัง
function overview(ctx) {
  const { w, h } = size(ctx);
  return overviewDist(SYS_R, ctx.solar.fov, w, h, ctx.ui.insets);
}
// ภาพรวมชั้นดาว (ly) + ระยะถอยสุด (เห็นดาวที่ขอบชั้น)
function starsOv(ctx) {
  const { w, h } = size(ctx);
  return overviewDist(ctx.sovR, ctx.starsSc.fov, w, h, ctx.ui.insets);
}
function starsEdge(ctx) {
  const { w, h } = size(ctx);
  return overviewDist(EDGE_LY * 1.1, ctx.starsSc.fov, w, h, ctx.ui.insets);
}
// ชั้น Milky Way: จุดหมายพอดีพื้นที่ที่การ์ดไม่บัง
function galFit(ctx, id, ins) {
  const { w, h } = size(ctx);
  return overviewDist(ctx.galSc.extent(id), ctx.galSc.fov, w, h, ins, GAL_EL);
}
// ภาพรวม Milky Way (เป้า = ใจกลาง): ดิสก์อยู่ในกรอบที่แผง/แถบสเกล/แถบเวลาไม่บัง
// ใจกลางอยู่กลางจอเสมอ (centre): HUD บังด้านไหน = ถอยกล้องแทนการเลื่อนภาพ → x = y = 0; จำค่าตามขนาดจอ
// all = ระยะที่เห็นเมฆแมเจลแลนด้วย (ขอบซูมออก)
function galOvFit(ctx) {
  const { w, h } = size(ctx);
  const { galSc } = ctx;
  const bs = ctx.ui.frameBoxes;
  const key = [w, h, galSc.fov, ...bs.flatMap((b) => [b.l, b.r, b.t, b.b])].join();
  if (key !== ctx.ovKey) {
    ctx.ovKey = key;
    // ลองทุกกรอบที่ HUD ให้มา เลือกที่ภาพใหญ่สุด (ระยะกล้องน้อยสุด)
    for (const b of bs) {
      const box = { l: b.l + OV_PAD, r: b.r + OV_PAD, t: b.t + OV_PAD, b: b.b + OV_PAD };
      const fit = (pts) => fitPoints(pts, dirFrom(GAL_AE.az, GAL_AE.el), galSc.fov, w, h, box, GAL_UP, true);
      const f = { ...fit(OV_PTS), all: fit(OV_ALL).dist };
      if (b === bs[0] || f.dist < ctx.ovFit.dist) ctx.ovFit = f;
    }
  }
  return ctx.ovFit;
}
function galOv(ctx) { return galOvFit(ctx).dist; }
// ระยะถึง (หน่วยของชั้นของ id); ชั้นดาว: ทั้งระบบ / ดาวเคราะห์ + ดาวแม่ พอดีพื้นที่ที่การ์ดไม่บัง
function arriveDist(ctx, id) {
  if (id === "solar-system") return overview(ctx);
  if (id === OVERVIEW) return starsOv(ctx);
  if (id === GALAXY_OV) return galOv(ctx);
  if (lay(id) === "galaxy") return galFit(ctx, id, ctx.ui.cardInsets);
  const d = find(id);
  if (d?.layer !== "stars") return arrivalDist(d, ctx.S);
  const { w, h } = size(ctx);
  return overviewDist(ctx.starsSc.extent(id), ctx.starsSc.fov, w, h, ctx.ui.cardInsets);
}
// ขอบเขตซูม (กฎชั้นสุริยะอยู่ใน bodies.js)
function limits(ctx, id) {
  if (id === GALAXY_OV) return ovLimits(galOv(ctx), galOvFit(ctx).all); // ซูมออกสุด = เห็นเมฆแมเจลแลนนอกดิสก์
  if (lay(id) === "stars" || lay(id) === "galaxy") {
    if (id === OVERVIEW) return [0.02 * starsOv(ctx), starsEdge(ctx)];
    const a = arriveDist(ctx, id);
    if (NEBULA[id]) return nebulaLimits(NEBULA[id].r, a); // เนบิวลา: ซูมเข้าไปในเมฆได้
    return [0.5 * a, 4 * a];
  }
  return zoomLimits(find(sid("solar", id)), ctx.S, overview(ctx));
}
function setLimits(ctx) {
  const [mn, mx] = limits(ctx, ctx.cam);
  act(ctx).controls.minDistance = mn;
  act(ctx).controls.maxDistance = mx;
}
// ภาพรวม Milky Way ใช้การเลื่อนภาพของตัวเอง (จัดกรอบกลางจอ = 0) แทนค่าจากแผง
const galOvShift = (ctx) => ctx.layer === "galaxy" && ctx.cam === GALAXY_OV;
// กล้องพักที่ภาพรวมระบบสุริยะ (ระยะ dOv) หรือไม่
const atSolarOv = (ctx, dOv) =>
  !ctx.warp && ctx.layer === "solar" && (ctx.cam === "sun" || ctx.cam === "solar-system") && Math.abs(ctx.solar.pose().dist / dOv - 1) < 0.01;

function setClock(ctx, c) {
  ctx.clock = c;
  for (const L of LS) if (ctx.vis[L]) ctx.scs[L].setDate(ctx.clock.date);
  ctx.ui.setDate(ctx.clock.date);
  ctx.ui.setRate(ctx.clock.rate);
  cardRow(ctx);
}
// แถวระยะของการ์ด (เฉพาะวัตถุชั้นสุริยะ ระยะเปลี่ยนตามวัน)
function cardRow(ctx) {
  const d = find(ctx.sel);
  if (ctx.ui.cardOpen && d?.layer === "solar") ctx.ui.setCardRow(distRow(d, ctx.clock.date));
}

// ---- การ์ด ----
function openCard(ctx) {
  const d = find(ctx.sel);
  if (d) ctx.ui.showCard(cardInfo(d, ctx.clock.date, sbdb, !!ctx.scaleTo));
}
function closeCard(ctx) {
  ctx.ui.hideCard(true);
}

// ---- มุมตอนถึง ----
// มุม az ที่ถึงโลก/พลูโตแล้วเห็นบริวาร (ดวงจันทร์/ชารอน) อยู่ข้าง ๆ
function hostAz(ctx, hostId, satId) {
  const { solar } = ctx;
  const e = solar.pos(hostId), m = solar.pos(satId);
  const { w, h } = size(ctx);
  const off = { x: m.x - e.x, y: m.y - e.y, z: m.z - e.z };
  const el = Math.hypot(e.x, e.z) || 1;
  const sun = { x: -e.x / el, z: -e.z / el }; // ทิศโฮสต์→ดวงอาทิตย์
  return moonSideAz(off, arrivalDist(find(hostId), ctx.S), w / h, solar.fov, EL, sun);
}
// บริวารของดาวเคราะห์: ดาวแม่อยู่ด้านข้างจอ (ทิศกล้องตั้งฉากกับแนวบริวาร→ดาวแม่)
function satAz(ctx, id, az) {
  const p = ctx.solar.pos(id), c = ctx.solar.pos(find(id).parent);
  return sideAz({ x: c.x - p.x, y: c.y - p.y, z: c.z - p.z }, az, 85);
}
// ดาวเคราะห์นอกระบบ: ดาวแม่อยู่ด้านข้างในกรอบ ค่อนมาฝั่งที่ถูกแสง (กรอบ extent = วงโคจร + ดาว)
// ระบบดาว: วงโคจรขนานระนาบ ecliptic → มุมเงยปกติเห็นระนาบวงทุก az (คง az เดิม ไม่หมุนเปล่า ๆ)
function starAz(ctx, id, az) {
  const d = find(id);
  if (d?.kind !== "exoplanet") return az;
  const p = ctx.starsSc.pos(id), s = ctx.starsSc.pos(d.hostId);
  return sideAz({ x: s.x - p.x, y: s.y - p.y, z: s.z - p.z }, az);
}
// มุม az ตอนถึง: โลก = เห็นดวงจันทร์, ดาวเคราะห์อื่น = ฝั่งกลางวัน
function arriveAz(ctx, id, az) {
  if (lay(id) === "stars") return starAz(ctx, id, az);
  if (id === "earth") return hostAz(ctx, "earth", "moon");
  if (id === "pluto") return hostAz(ctx, "pluto", "charon");
  const d = find(id);
  if (d?.kind === "moon" && d.parent && id !== "moon") return satAz(ctx, id, az);
  return LIT_KINDS.has(d?.kind) ? litAz(ctx.solar.pos(id), az) : az;
}
// มุมกล้องตอนถึง {az, el}: ชั้น galaxy = มุมคงที่จากขั้วดาราจักร; ชั้นอื่น = el ปกติ, az ตามกฎของวัตถุ (fit) หรือคงเดิม
function endAe(ctx, id, az, fit) {
  if (lay(id) === "galaxy") return GAL_AE;
  return { az: fit ? arriveAz(ctx, id, az) : az, el: EL };
}
// แกนขึ้นของชั้น: galaxy = ขั้วเหนือดาราจักร, ชั้นอื่น = ขั้วเหนือ ecliptic
// ระหว่าง warp ทิศกล้อง + แกนขึ้นมาจาก warpView: ไล่มุมรอบแกนขึ้นที่หมุนตาม → ไม่ข้ามขั้ว (ภาพไม่หมุนพลิก)
const upOf = (L) => (L === "galaxy" ? GAL_UP : WORLD_UP);

// ---- warp ----
const viewAt = (w, k) => warpView(w.d0, w.d1, w.up0, w.up1, k);
// ระยะภาพรวมของชั้น (ปลายทาง goOv): คิดใหม่ได้ทุกเฟรม เพราะการ์ดที่กำลังปิดยังบังกรอบตอนเริ่ม warp
function ovOf(ctx, id) { return id === GALAXY_OV ? galOv(ctx) : id === OVERVIEW ? starsOv(ctx) : overview(ctx); }
// fit = ระยะปลายทางคือระยะถึง (อัปเดตได้ถ้าสลับสเกลกลางทาง); ov = ปลายทางคือภาพรวมของชั้น (ovOf ทุกเฟรม)
// ข้ามชั้นได้: เริ่มจากท่าปัจจุบันของชั้นที่ใช้งาน (กดใหม่กลางทาง = แผนใหม่จากตรงนั้น)
function goTo(ctx, id, dist, fit = false, ov = false) {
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
function select(ctx, id, card = true) {
  const d = find(id);
  if (!d) return;
  const { ui } = ctx;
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

function startReplay(ctx, id) {
  const v = VISITORS.find((x) => x.id === id);
  if (!v) return;
  setClock(ctx, replay(ctx.clock, v));
  goTo(ctx, "sun", REPLAY_DIST); // มองจากดวงอาทิตย์ให้เห็นวัตถุโค้งผ่าน; การ์ดยังเปิดอยู่
}

function stepWarp(ctx, dt) {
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
  const total = dist3(w.src ?? kmOf(ctx, w.srcId), kmOf(ctx, w.toId));
  const name = find(w.toId)?.name ?? (w.toId === GALAXY_OV ? "Milky Way" : "Nearby stars");
  ui.setReadout(
    `${name} · ${formatDistance(total)}`,
    `${formatIn(total * crossDone(c, w.t), p.layer)} travelled`,
  );
  if (w.t >= c.duration) arrive(ctx);
}

// ตำแหน่งจริง (กม.) ของปลายทาง warp; ภาพรวม Milky Way = ใจกลางดาราจักร
function kmOf(ctx, id) {
  return id === GALAXY_OV ? { x: CENTRE.x * LY_KM, y: CENTRE.y * LY_KM, z: CENTRE.z * LY_KM } : realKm(find(id), ctx.clock.date);
}

function arrive(ctx) {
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
function skip(ctx) {
  if (ctx.warp) arrive(ctx);
}

// ไปภาพรวมของชั้น: r = OVERVIEW / GALAXY_OV / null (ภาพรวมระบบสุริยะ) — ไม่มีการ์ด
function goOv(ctx, r) {
  ctx.sel = r ?? "sun";
  ctx.wantCard = false;
  ctx.ui.setSelected(ctx.sel);
  for (const L of LS) ctx.scs[L].setSelected(ctx.sel);
  ctx.ui.hideCard(!r);
  const id = r === GALAXY_OV ? GALAXY_OV : r ? OVERVIEW : "sun";
  goTo(ctx, id, ovOf(ctx, id), false, true);
}
// แถบสเกล / ซูมทะลุ → ภาพรวมของชั้น L (ลิงก์ตามไปด้วย; ระบบสุริยะ = ไม่มี #)
function goLayer(ctx, L) {
  const r = L === "solar" ? null : OV_OF[L];
  ctx.trail = [];
  if (ctx.warp && sameStop(ctx.warp.toId, r ?? "sun")) return; // กดซ้ำระหว่างทาง (sun = solar-system): ไม่เริ่มใหม่
  history.replaceState(null, "", r ? hashFor(r) : location.pathname + location.search);
  goOv(ctx, r);
}

// ---- เริ่มต้นจากลิงก์ ----
function startAt(ctx) {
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
  if (L === "galaxy" && ctx.cam === SGR) bhIn(ctx, true); // ลิงก์ตรง: เปิดหลุมดำเลยที่ 2.4 AU
  ui.setSelected(ctx.sel);
  for (const k of LS) scs[k].setSelected(ctx.sel);
  ui.setDate(ctx.clock.date);
  ui.setRate(ctx.clock.rate);
}

// ---- สลับสเกลจริง (ชั้นสุริยะเท่านั้น; ชั้นดาวซ่อนปุ่ม) ----
function toggleScale(ctx) {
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
function stepScale(ctx, dt) {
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

// ---- ลูปวาด ----
function measure(ctx, now, ms) {
  const { bh, vis } = ctx;
  const key = `${ctx.layer}|${vis.galaxy}|${bh.a > 0}|${bh.to}`;
  if (key !== ctx.mKey) { ctx.mKey = key; ctx.mSince = now; ctx.mBuf = []; }
  const ok = canMeasure({ hidden: document.hidden, paused: !ms, active: vis.galaxy || bh.a > 0, sinceMs: now - ctx.mSince });
  if (!ok) { ctx.mBuf = []; return; }
  const r = frameAvg(ctx.mBuf, ms);
  ctx.mBuf = r.buf;
  if (ctx.mBuf.length < 60 || now - ctx.mChk < 2000) return;
  ctx.mChk = now;
  const next = stepDownMap(ctx.tier, r.avg, { hasBh: bh.a > 0 && !!ctx.bhv && !ctx.bhDead }); // ไม่มีหลุมดำให้วาด = ข้ามขั้นของมัน
  if (next === ctx.tier) return;
  ctx.tier = next;
  ctx.mSteps++;
  ctx.galSc.setTier(ctx.tier);
  if (ctx.bhv && !ctx.bhDead && !ctx.bhv.lost) ctx.bhv.setTier(ctx.tier);
  ctx.mBuf = [];
  ctx.mSince = now; // นิ่ง 1 วินาทีก่อนวัดใหม่
}
function frame(ctx, now) {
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
function schedule(ctx) {
  if (ctx.dead || ctx.raf || document.hidden || !ctx.onScreen) return;
  ctx.raf = requestAnimationFrame((now) => frame(ctx, now));
}
function pause(ctx) {
  cancelAnimationFrame(ctx.raf);
  ctx.raf = 0;
  ctx.last = 0;
  ctx.mBuf = [];
}
// stage เปลี่ยนขนาด: วัดใหม่ + ภาพรวมพอดีจอใหม่
function onResize(ctx) {
  const { scs, starsSc, galSc } = ctx;
  ctx.sz = null;
  bhRemeasure(ctx);
  const { w, h } = size(ctx);
  // กล้องพักที่ภาพรวม (ก่อน resize) หรือไม่
  const atOv = atSolarOv(ctx, ctx.ovDist);
  const atSOv = !ctx.warp && ctx.layer === "stars" && ctx.cam === OVERVIEW && Math.abs(starsSc.pose().dist / ctx.sovDist - 1) < 0.01;
  const atGOv = !ctx.warp && ctx.layer === "galaxy" && ctx.cam === GALAXY_OV && Math.abs(galSc.pose().dist / ctx.govDist - 1) < 0.01;
  for (const L of LS) scs[L].resize(w, h);
  ctx.bhv?.resize();
  for (const L of LS) ctx.lbls[L].measure();
  if (!ctx.warp) {
    // ขอบเขตซูมใหม่ + ภาพรวมพอดีจอใหม่ (เช่น หมุนจอมือถือ)
    setLimits(ctx);
    if (atOv || atSOv || atGOv) {
      const p = act(ctx).pose();
      act(ctx).place(p.target, atOv ? overview(ctx) : atSOv ? starsOv(ctx) : galOv(ctx), p.dir);
    }
  }
  ctx.ovDist = overview(ctx);
  ctx.sovDist = starsOv(ctx);
  ctx.govDist = galOv(ctx);
  if (!ctx.raf) act(ctx).render();
}
// เลื่อนหน้าเข้า/ออกจากจอ
function onSeen(ctx, e) {
  ctx.onScreen = e.isIntersecting;
  if (ctx.onScreen) schedule(ctx);
  else pause(ctx);
}

// ---- อินพุต (ทุก canvas; ชั้นที่ไม่ใช้งานมี pointer-events: none) ----
function onDown(ctx, e) { ctx.down = { x: e.clientX, y: e.clientY, t: performance.now() }; }
function onUp(ctx, e) {
  if (!ctx.down) return;
  if (performance.now() < ctx.pinchT) { ctx.down = null; return; } // นิ้วที่ยกหลังบีบ ไม่ใช่การแตะ
  const moved = Math.hypot(e.clientX - ctx.down.x, e.clientY - ctx.down.y);
  const quick = performance.now() - ctx.down.t < 600;
  ctx.down = null;
  if (moved > 6 || !quick) return;
  const r = e.currentTarget.getBoundingClientRect();
  const id = act(ctx).pick(e.clientX - r.left, e.clientY - r.top);
  if (id) select(ctx, id);
}
function onHover(ctx, e) {
  if (e.buttons) return;
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.cursor = act(ctx).pick(e.clientX - r.left, e.clientY - r.top) ? "pointer" : "grab";
}
function onKey(ctx, e) {
  if (e.key !== "Escape") return;
  if (ctx.warp) skip(ctx);
  else if (ctx.ui.cardOpen && !(e.target instanceof HTMLInputElement)) closeCard(ctx);
}
function onHash(ctx) {
  const r = route(parseHash(location.hash));
  if (isCatId(r) && !CAT.has(r)) { ctx.catWant = r; loadCat(ctx); return; } // รอโหลดแคตตาล็อก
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
function edgeTo(ctx, dir) {
  const c = act(ctx).controls;
  if (ctx.warp || !c.enabled) return null;
  const { trail } = ctx;
  const to = climbTo(ctx.layer, ctx.cam, dir, act(ctx).pose().dist, c.minDistance, c.maxDistance, trail[trail.length - 1], (id) => !!find(id));
  // หลุมดำใช้ไม่ได้ (ไม่มี WebGL / บริบทหลุด): ไม่เสนอให้ปีนเข้า (ไม่มีคำใบ้ ไม่นับก้าว)
  return to?.kind === "bh" && !bhGet(ctx) ? null : to;
}
function zoomStep(ctx, dir, now) {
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
const stamp = (e) => (e.timeStamp > 0 ? e.timeStamp : performance.now());
// ซูมในหลุมดำ: k = ตัวคูณ (เข้าใกล้/ถอย); ที่ 6 AU ซูมออก = นับก้าวตามกฎ edge.js แล้วออก
function bhZoomStep(ctx, dir, k, now) {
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
function bhWheel(ctx, e, now) {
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
const bhHas = (ctx, e) => bhOwns(ctx.bh) && !!ctx.bhv && e.target === ctx.ui.canvas4;
function onWheel(ctx, e) {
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
const onLbl = (ctx, t) => t instanceof Node && ctx.LBLS.some((n) => n.contains(t));
const live = (ctx) => (ctx.bhUiOn && ctx.bhv ? ctx.ui.canvas4 : ctx.cvs[ctx.layer]); // canvas ที่รับอินพุตตอนนี้
// ล้อบนป้าย: ไม่เลื่อนหน้า แล้วส่งสำเนาให้ canvas (ผ่าน onWheel + OrbitControls เหมือนหมุนล้อบนฉาก)
function lblWheel(ctx, e) {
  e.preventDefault();
  live(ctx).dispatchEvent(new WheelEvent("wheel", e));
}
// นิ้วบนจอ: นิ้วเดียวบนป้าย = แตะป้าย; พอมีนิ้วที่สอง นิ้วบนป้ายถูกส่งต่อเป็น pointerdown ให้ canvas (บีบได้ทุกที่)
// OrbitControls ฟัง move/up ที่ document จึงส่งต่อแค่ pointerdown ก็พอ
function fwd(ctx, id, t) {
  return live(ctx).dispatchEvent(new PointerEvent("pointerdown", {
    pointerId: id, pointerType: "touch", isPrimary: false, clientX: t.x, clientY: t.y,
    button: 0, buttons: 1, bubbles: true, cancelable: true, composed: true,
  }));
}
// กดป้าย: ไม่นับถ้าเพิ่งบีบนิ้ว (นิ้วที่ยกบนป้ายกลายเป็นคลิก)
function pickLbl(ctx, id) { if (performance.now() >= ctx.pinchT) select(ctx, id); }
// บีบนิ้วสองนิ้ว (touch)
function spread(ctx) {
  const [a, b] = [...ctx.fingers.values()];
  return Math.hypot(a.x - b.x, a.y - b.y);
}
function onTDown(ctx, e) {
  if (e.pointerType !== "touch") return;
  const { touch, fingers } = ctx;
  const lbl = onLbl(ctx, e.target);
  touch.set(e.pointerId, { x: e.clientX, y: e.clientY, lbl });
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
function onTMove(ctx, e) {
  const { fingers, edge } = ctx;
  const t = ctx.touch.get(e.pointerId);
  if (t) { t.x = e.clientX; t.y = e.clientY; }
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
function onTUp(ctx, e) {
  if (ctx.touch.delete(e.pointerId) && ctx.multi) {
    ctx.pinchT = performance.now() + 400;
    if (!ctx.touch.size) ctx.multi = false;
  }
  if (!ctx.fingers.delete(e.pointerId)) return;
  ctx.pd = 0;
  ctx.pAcc = 0;
}
// ลากในหลุมดำ = มองรอบ ๆ (นิ้วเดียว/เมาส์); สองนิ้ว = บีบ (ไม่ลาก)
function onBDown(ctx, e) {
  if (!bhOwns(ctx.bh) || !ctx.bhv) return;
  ctx.drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  ctx.ui.canvas4.setPointerCapture?.(e.pointerId);
  ctx.ui.canvas4.style.cursor = "grabbing";
}
function onBMove(ctx, e) {
  const { drag } = ctx;
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  drag.x = e.clientX;
  drag.y = e.clientY;
  if (ctx.fingers.size < 2 && bhOwns(ctx.bh) && ctx.bhv) ctx.bhv.look(dx, dy);
}
function onBUp(ctx, e) {
  if (!ctx.drag || e.pointerId !== ctx.drag.id) return;
  ctx.drag = null;
  ctx.ui.canvas4.style.cursor = "";
}
const noScroll = (e) => e.preventDefault(); // ล้อบน canvas หลุมดำไม่เลื่อนหน้า
// หยุดหมุนอัตโนมัติขณะผู้ใช้ลาก แล้วกลับมาหมุนหลัง 3 วินาที
function onStart(ctx) { clearTimeout(ctx.idle); act(ctx).controls.autoRotate = false; }
function onEnd(ctx) { clearTimeout(ctx.idle); ctx.idle = setTimeout(() => { act(ctx).controls.autoRotate = spinOn(ctx); }, 3000); }
function onVis(ctx) { return document.hidden ? pause(ctx) : schedule(ctx); }
function onMotion(ctx) { ctx.reduced = ctx.mqMotion.matches; act(ctx).controls.autoRotate = spinOn(ctx); }
// บริบท WebGL หาย: preventDefault เพื่อให้กู้คืนได้ (three.js ตั้งค่าใหม่เอง) ถ้าไม่กลับใน 4 วินาที → รายการ + ปุ่ม Reload
function onLostCtx(ctx, e) {
  e.preventDefault();
  pause(ctx);
  clearTimeout(ctx.lostT);
  ctx.lostT = setTimeout(() => { ctx.destroy(); ctx.onLost(true); }, 4000);
}
function onRestoredCtx(ctx) {
  clearTimeout(ctx.lostT);
  ctx.last = 0;
  schedule(ctx);
}

// capture ที่ stage: ทำงานก่อน OrbitControls บน canvas
const CAP = { capture: true, passive: true };
// ผูกตัวฟังทั้งหมด (ตัวที่ผูกเก็บใน ctx.h เพื่อถอดได้ตอน destroy)
function bindInput(ctx) {
  const { ui, scs, cvs } = ctx;
  const h = (fn) => (e) => fn(ctx, e);
  ctx.h = {
    down: h(onDown), up: h(onUp), hover: h(onHover), key: h(onKey), hash: h(onHash),
    wheel: h(onWheel), lblWheel: h(lblWheel), tDown: h(onTDown), tMove: h(onTMove), tUp: h(onTUp),
    bDown: h(onBDown), bMove: h(onBMove), bUp: h(onBUp), start: h(onStart), end: h(onEnd),
    vis: h(onVis), motion: h(onMotion), lost: h(onLostCtx), restored: h(onRestoredCtx),
  };
  const H = ctx.h;
  ctx.LBLS = [ui.labels, ui.labels2, ui.labels3, ui.labels4];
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
function unbindInput(ctx) {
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
