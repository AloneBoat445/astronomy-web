// ต่อทุกส่วนเข้าด้วยกัน: ตรวจ GPU, สามฉาก (ระบบสุริยะ + ดาวใกล้ + Milky Way), UI, warp ข้ามชั้น, นาฬิกา, ลิงก์ #/map/<id>, ลูปวาด
import sbdb from "../../data/sbdb.json";
import { findDestination, ALL, DESTINATIONS, STAR_DESTS, GALAXY_DESTS, SYSTEMS, CAT, addCatalog } from "../search.js";
import { CAT_URL, unpack, dedup, catDest, named, isCatId } from "../catalog.js";
import { VISITORS } from "../data/visitors.js";
import { ORDER, planCross, crossPoseAt, blendAt, canvasAlpha, convertPose, crossDone, realKm, srcKm } from "../layers.js";
import { OVERVIEW, EDGE_LY } from "../stars.js";
import { GALAXY_OV, CENTRE } from "../galaxy.js";
import { galView, ovPoints, ovLimits, galBasis, GAL_SIDE } from "../galaxy-geom.js";
import { overviewR } from "../sysdraw.js";
import { createClock, tick, setRate, toNow, replay } from "../clock.js";
// "?map" = สำเนาแยกในชังก์แผนที่ (ไม่ให้ quality.js แยกชังก์ แล้วบันเดิล Hero เปลี่ยน)
import { isSoftwareGpu, mapTier, stepDownMap, frameAvg, canMeasure } from "../../lib/quality.js?map";
import { formatDistance, formatIn, LY_KM } from "../units.js";
import { arrivalDist, scaleStep, zoomLimits } from "../bodies.js";
import { NEBULA, nebulaLimits } from "../nebula.js";
import { dirFrom, azEl, overviewDist, dist3, moonSideAz, litAz, sideAz, fitPoints, toWorld, warpView } from "../frame.js";
import { createEdge, climbTo, trailStep, sameStop, OV_OF, hintText, wheelStep, pinchStep } from "../edge.js";
import { BH_START, BH_HINT, bhPhase, bhStep, bhOwns, bhUi, bhEnter, bhZoom, bhKOf, bhShadowPx } from "../bh.js";
import { cardInfo, distRow } from "../card.js";
import { viewSpan, bhSpan, spanText, SPAN_UNIT } from "../where.js";
import { parseHash, hashFor, routeId, layerOf } from "../route.js";
import { buildUi, el } from "./ui.js";
import { createLabels } from "./labels.js";
import { renderFallback } from "./fallback.js";

const EL = (25 * Math.PI) / 180; // มุมกล้องเหนือระนาบ ecliptic
const AZ0 = 0.6; // มุมเริ่มต้นรอบแกน
const LIT_KINDS = new Set(["planet", "dwarf", "asteroid", "comet"]); // ถึงแล้วมองจากฝั่งกลางวัน
const SYS_R = 31; // AU: วงโคจรเนปจูน + เผื่อ (ภาพรวม)
const REPLAY_DIST = 4; // AU: ระยะกล้องจากดวงอาทิตย์ตอนรีเพลย์
// ชั้น Milky Way: มองเอียง 30° จากขั้วดาราจักร (= 60° เหนือระนาบดิสก์) ทุกจุดหมายในชั้น
const GAL_TILT = 30;
const GAL_AE = azEl(galView(GAL_TILT, GAL_SIDE));
const GAL_EL = 90 - GAL_TILT; // องศาเหนือระนาบดิสก์ สำหรับจัดกรอบ
const OVS = new Set([OVERVIEW, GALAXY_OV]); // id ภาพรวมของชั้น (ไม่มีการ์ด)
// ภาพรวม Milky Way จัดกรอบแค่ขอบดิสก์; ซูมออกสุดต้องเห็นเมฆแมเจลแลนด้วย (พิกัดโลกเทียบใจกลาง)
const OV_PTS = ovPoints([]).map(toWorld);
const OV_ALL = ovPoints(GALAXY_DESTS).map(toWorld);
const OV_PAD = 24; // px เผื่อป้ายชื่อรอบกรอบ
// แกนขึ้นของกล้อง: ชั้น galaxy = ขั้วเหนือดาราจักร (ขอบจอบน), ชั้นอื่น = ขั้วเหนือ ecliptic
const GAL_UP = toWorld(galBasis()[2]);
const WORLD_UP = { x: 0, y: 1, z: 0 };
const SGR = "sgr-a-star"; // ถึงที่นี่ (ชั้น galaxy) = เฟดเข้าหลุมดำ

// ธงทดสอบ: ตั้งได้จากสคริปต์ก่อนโหลดเท่านั้น (ไม่ใช่ URL) = เปิด window.__map และยอมรับ GPU ซอฟต์แวร์
const DEBUG = globalThis.__MAP_TEST__ === true;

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
  let reduced = mqMotion.matches;
  let clock = createClock(new Date());
  const find = (id) => findDestination(id, ALL) ?? CAT.get(id) ?? null;
  const lay = (id) => (isCatId(id) ? "stars" : layerOf(id, ALL));
  const route = (h) => (isCatId(h) ? h : routeId(h, ALL));

  const ui = buildUi(root, {
    onSelect: select, onSkip: skip, onInfo: openCard, onClose: closeCard,
    onRate: (r) => { clock = setRate(clock, r); ui.setRate(clock.rate); },
    onNow: () => setClock(toNow(clock, new Date())),
    onReplay: startReplay,
    onScale: toggleScale,
    onLayer: goLayer,
  });
  // สามฉาก สร้างครั้งเดียว ซ้อนตาม ORDER: solar (AU) ui.canvas → stars (ly) ui.canvas2 → galaxy (ly) ui.canvas3
  const solar = createScene(ui.canvas, { date: clock.date });
  // ระดับคุณภาพของแผนที่ (ดาราจักร + หลุมดำ) ลดเองเมื่อเฟรมช้า
  let tier = mapTier({ width: innerWidth, dpr: devicePixelRatio, cores: navigator.hardwareConcurrency, reducedMotion: reduced });
  let starsSc, galSc;
  try {
    starsSc = createStarsScene(ui.canvas2, { date: clock.date, systems: SYSTEMS });
    galSc = createGalaxyScene(ui.canvas3, { dests: GALAXY_DESTS, tier });
  } catch (err) {
    solar.dispose();
    starsSc?.dispose();
    throw err;
  }
  const scs = { solar, stars: starsSc, galaxy: galSc };
  const cvs = { solar: ui.canvas, stars: ui.canvas2, galaxy: ui.canvas3 };
  const LS = ORDER;
  // ชั้น galaxy: ป้าย "You are here" ที่ดวงอาทิตย์ (กด = กลับระบบสุริยะ เหมือนป้าย Solar System ในชั้นดาว)
  const home = { ...STAR_DESTS.find((d) => d.id === "solar-system"), name: "You are here", you: true };
  // กดป้าย = เลือก (ผ่าน pickLbl: ไม่นับนิ้วที่ยกหลังบีบ — ประกาศทีหลังในส่วนอินพุต)
  const lblPick = (id) => pickLbl(id);
  const lbls = {
    solar: createLabels(ui.labels, DESTINATIONS, lblPick),
    stars: createLabels(ui.labels2, STAR_DESTS, lblPick, true),
    galaxy: createLabels(ui.labels3, [...GALAXY_DESTS, home], lblPick, true),
  };
  let layer = "solar"; // ชั้นที่ใช้งาน (กล้อง/คลิก/ป้าย)
  const act = () => scs[layer];

  // สเกล: S = ค่าปัจจุบัน (0..1), scaleTo = เป้า; ?scale=true = เริ่มที่สเกลจริง (เฉพาะชั้นสุริยะ)
  let scaleTo = new URLSearchParams(location.search).get("scale") === "true" ? 1 : 0;
  let S = scaleTo;
  let glide = null; // { id, d0, s0 } เลื่อนกล้องไประยะถึงใหม่ตอนสลับสเกล
  if (S) { solar.setScale(S); ui.setTrue(true); }

  let sel = "sun"; // วัตถุของการ์ด
  let catWant = null; // id ดาวแคตตาล็อกที่รอโหลด (จากลิงก์)
  let cam = "sun"; // วัตถุที่กล้องเล็ง ("sun"/"solar-system" ระยะภาพรวม, OVERVIEW = ภาพรวมชั้นดาว)
  let warp = null; // { cross, t, fromId, srcId, src, toId, from, to, fit, d0, d1, up0, up1 }
  let wantCard = false; // เปิดการ์ดเมื่อถึง
  // ซูมทะลุ: นับก้าวที่ขอบ + คำใบ้ (ซ่อนเองหลังไม่มีอินพุต 1.5 วิ)
  const edge = createEdge();
  // รอยที่ปีนออกมา [{id, layer}] (ล่าสุดท้ายสุด): ซูมเข้าที่ภาพรวม = ย้อนทางเดิม; เลือก/ค้นหา/แถบสเกล = ล้าง
  let trail = [];
  let hintOn = false, hintT = 0;
  function hint(text) {
    clearTimeout(hintT);
    hintOn = !!text;
    ui.setHint(text);
    if (text) hintT = setTimeout(() => hint(null), 1500);
  }
  const shift = { x: 0, y: 0 };
  let dead = false;

  // ---- หลุมดำ Sagittarius A* (canvas ที่สี่) ----
  // a = ความทึบตอนนี้, to = เป้า (1 = เปิด), dist = ระยะเป้า (AU); view สร้างครั้งเดียวเมื่อต้องใช้ ไม่ทิ้งจนปิดหน้า
  const bh = { a: 0, to: 0, dist: BH_START };
  let bhv = null, bhDead = false, bhShown = false;
  function bhGet() {
    if (bhDead) return null;
    if (!bhv) {
      try {
        bhv = createBhView(ui.canvas4, { tier });
      } catch (err) {
        console.warn("black hole disabled:", err?.message);
        bhDead = true; // ไม่มี WebGL: อยู่กับดาราจักร ไม่ลองใหม่
        return null;
      }
    }
    if (bhv.lost) { bhKill(); return null; }
    return bhv;
  }
  // บริบทหลุด/shader พัง: กลับดาราจักรทันที ไม่ลองใหม่ทั้ง session
  function bhKill() {
    bhDead = true;
    bh.to = 0;
    bh.a = 0;
    bhv?.dispose();
    bhOff();
    setAlpha(base);
  }
  // เข้า (ทุกทาง: เลือก/กดซ้ำ/ซูมเข้า/ลิงก์ตรง): ระยะเป้า 2.4 AU เสมอ แม้กำลังเฟดออก (ภาพเลื่อนจากระยะเดิม)
  // now = เปิดทันที (ลิงก์ตรง)
  function bhIn(now = false) {
    const v = bhGet();
    if (!v) return;
    edge.reset(); // เหมือน goTo: ก้าวที่ขอบเริ่มนับใหม่
    Object.assign(bh, bhEnter(bh, now));
    v.setDist(bh.dist);
    v.resize();
    setAlpha(base);
  }
  // ซ่อนป้าย/ตัวบอกระยะของหลุมดำ (หลังเฟดออกจนหมด)
  function bhOff() {
    bhv?.show(0);
    bhUiSet(false);
    if (bhShown) {
      bhShown = false;
      if (!warp) { ui.setReadout(null); lastWhere = 0; }
    }
    if (hintOn && bh.to === 0) hint(null);
  }
  // canvas ที่สี่รับอินพุต + ป้ายหลุมดำ (แทนป้าย Milky Way): เฉพาะตอน bhUi; ออก = คืนดาราจักรทันที
  let bhUiOn = false;
  function bhUiSet(on) {
    if (on === bhUiOn) return;
    bhUiOn = on;
    ui.setBh(on);
  }
  // ป้ายชื่อหลุมดำ: Sagittarius A* (สี --disc) + ดาว S; ขนาดวัดครั้งเดียว (ล้างตอน resize/ฟอนต์โหลด)
  const BH_NAMES = { [SGR]: "Sagittarius A*" };
  const bhLbl = new Map(); // id → { n, w, h }
  function bhLabel(id) {
    let b = bhLbl.get(id);
    if (!b) {
      const k = id === SGR ? "k-bh" : "k-sstar";
      b = { n: el("span", { class: `m-label m-bhl ${k}` }, BH_NAMES[id] ?? id), w: 0, h: 0 };
      ui.labels4.append(b.n);
      bhLbl.set(id, b);
    }
    if (!b.w) { b.w = b.n.offsetWidth; b.h = b.n.offsetHeight; }
    return b;
  }
  const bhRemeasure = () => { for (const b of bhLbl.values()) b.w = 0; };
  document.fonts?.ready.then(bhRemeasure);
  // กล่องชนกัน?
  const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  function bhLabels() {
    const { w, h } = size();
    const r = bhShadowPx(bh.dist, w, h);
    const hud = ui.hudRects();
    for (const p of bhv.labels()) {
      const { n, w: lw, h: lh } = bhLabel(p.id);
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
  function bhFrame(dt) {
    if (bhv?.lost) { bhKill(); return; }
    if (!bhv) { bh.to = 0; bh.a = 0; return; }
    bh.a = bhStep(bh.a, bh.to, dt, reduced);
    setAlpha(base);
    if (bhPhase(bh.a, bh.to) === "off") { bhOff(); return; }
    if (bh.a === 0) return; // เฟดเข้ายังไม่เริ่ม (dt = 0): ไม่วาด ไม่อ่านป้าย
    bhShown = true;
    bhUiSet(bhUi(bh));
    bhv.show(bh.a);
    bhv.render(dt, reduced);
    if (bhv.lost) { bhKill(); return; } // พังตอนวาดครั้งแรก
    if (bhUiOn) bhLabels(); // กำลังออก: ป้ายหลุมดำซ่อนแล้ว ไม่ต้องวาง
    if (!warp && bh.to === 1) ui.setReadout("Distance to Sagittarius A*", `${bh.dist.toFixed(1)} AU`, true);
  }

  // ---- การ์ด where: ระยะจากดวงอาทิตย์ของเป้ากล้อง (ตอนพัก) + View spans (ทุก 200 ms) ----
  let lastWhere = 0;
  const shortLy = (t) => t.replace(" light-years", " ly");
  function whereFrame(now) {
    if (now - lastWhere < 200) return;
    lastWhere = now;
    const { w, h } = size();
    if (warp) { ui.setSpan(null); return; } // ข้ามชั้นได้ หน่วยเปลี่ยนกลางทาง: ไม่แสดง
    if (bhUiOn) { ui.setSpan(spanText(bhSpan(bh.dist, w, h), SPAN_UNIT.bh)); return; }
    const km = cam === GALAXY_OV ? kmOf(GALAXY_OV) : realKm(find(cam), clock.date);
    const d = Math.hypot(km.x, km.y, km.z);
    if (d > 0) ui.setReadout("Distance from the Sun", shortLy(formatDistance(d)), true);
    else ui.setReadout(null); // ดวงอาทิตย์/ภาพรวมระบบสุริยะ/ภาพรวมดาวใกล้: ไม่มีระยะให้บอก
    ui.setSpan(spanText(viewSpan(act().pose().dist, act().fov, w, h), SPAN_UNIT[layer]));
  }

  // id ในฉาก: solar-system ในชั้นสุริยะ = ดวงอาทิตย์
  const sid = (L, id) => (L === "solar" && id === "solar-system" ? "sun" : id);
  const posIn = (L, id) => scs[L].pos(sid(L, id));

  // ---- ดาวแคตตาล็อก HYG: โหลดครั้งเดียวตอนเปิดชั้นดาวครั้งแรก ----
  let catP = null;
  function loadCat() {
    catP ??= fetch(CAT_URL)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HYG ${res.status}`))))
      .then((pack) => {
        if (dead) return;
        const dests = dedup(unpack(pack), SYSTEMS).map(catDest); // ไม่ซ้ำกับดาวรวมมา
        addCatalog(dests, named(dests, pack));
        starsSc.setCatalog(dests);
        if (catWant && CAT.has(catWant)) select(catWant);
        catWant = null;
      })
      .catch((err) => { if (DEBUG) console.warn("catalogue", err); });
    return catP;
  }

  // ---- แสดง/ซ่อนชั้น ----
  const vis = { solar: true, stars: true, galaxy: true };
  function setVis(L, on) {
    if (on && L === "stars") loadCat();
    if (vis[L] === on) return;
    vis[L] = on;
    scs[L].setVisible(on);
    if (on) scs[L].setDate(clock.date); // ซ่อนอยู่ไม่ได้อัปเดตเวลา
  }
  // ความทึบของทุก canvas (0 = ซ่อน ไม่วาด); Milky Way จางลงตามหลุมดำ (1 − bh.a)
  let base = { solar: 1, stars: 0, galaxy: 0 }; // ค่าล่าสุดก่อนคูณหลุมดำ
  function setAlpha(al) {
    base = al;
    for (const L of LS) {
      const v = L === "galaxy" ? al[L] * (1 - bh.a) : al[L];
      setVis(L, v > 0);
      scs[L].setOpacity(v);
    }
  }
  // เห็นแค่ชั้น L
  const showOnly = (L) => setAlpha(canvasAlpha({ a: L, b: L, m: 1 }));
  // ชั้นที่ใช้งาน: ชั้นอื่นไม่รับคลิก ไม่หมุนเอง; หัวแผง/ป้ายชื่อ/ปุ่มสเกลตามชั้น
  function setLayer(L) {
    for (const o of LS) {
      if (o === L) continue;
      scs[o].controls.enabled = false;
      scs[o].controls.autoRotate = false;
      cvs[o].style.pointerEvents = "none";
    }
    cvs[L].style.pointerEvents = "";
    if (L === "stars") loadCat();
    layer = L;
    ui.setLayer(L);
  }

  // ขนาด stage: อ่านครั้งเดียวต่อ resize (ไม่อ่าน layout ทุกเฟรม)
  let sz = null;
  const size = () => sz ?? (sz = { w: ui.stage.clientWidth || 1, h: ui.stage.clientHeight || 1 });
  // ภาพรวมทั้งระบบ พอดีกับพื้นที่ที่แผงไม่บัง
  const overview = () => {
    const { w, h } = size();
    return overviewDist(SYS_R, solar.fov, w, h, ui.insets);
  };
  // ภาพรวมชั้นดาว (ly) + ระยะถอยสุด (เห็นดาวที่ขอบชั้น)
  const SOV_R = overviewR(SYSTEMS);
  const starsOv = () => {
    const { w, h } = size();
    return overviewDist(SOV_R, starsSc.fov, w, h, ui.insets);
  };
  const starsEdge = () => {
    const { w, h } = size();
    return overviewDist(EDGE_LY * 1.1, starsSc.fov, w, h, ui.insets);
  };
  // ชั้น Milky Way: จุดหมายพอดีพื้นที่ที่การ์ดไม่บัง
  const galFit = (id, ins) => {
    const { w, h } = size();
    return overviewDist(galSc.extent(id), galSc.fov, w, h, ins, GAL_EL);
  };
  // ภาพรวม Milky Way (เป้า = ใจกลาง): ดิสก์อยู่ในกรอบที่แผง/แถบสเกล/แถบเวลาไม่บัง
  // ใจกลางอยู่กลางจอเสมอ (centre): HUD บังด้านไหน = ถอยกล้องแทนการเลื่อนภาพ → x = y = 0; จำค่าตามขนาดจอ
  // all = ระยะที่เห็นเมฆแมเจลแลนด้วย (ขอบซูมออก)
  let ovFit = null, ovKey = "";
  const galOvFit = () => {
    const { w, h } = size();
    const bs = ui.frameBoxes;
    const key = [w, h, galSc.fov, ...bs.flatMap((b) => [b.l, b.r, b.t, b.b])].join();
    if (key !== ovKey) {
      ovKey = key;
      // ลองทุกกรอบที่ HUD ให้มา เลือกที่ภาพใหญ่สุด (ระยะกล้องน้อยสุด)
      for (const b of bs) {
        const box = { l: b.l + OV_PAD, r: b.r + OV_PAD, t: b.t + OV_PAD, b: b.b + OV_PAD };
        const fit = (pts) => fitPoints(pts, dirFrom(GAL_AE.az, GAL_AE.el), galSc.fov, w, h, box, GAL_UP, true);
        const f = { ...fit(OV_PTS), all: fit(OV_ALL).dist };
        if (b === bs[0] || f.dist < ovFit.dist) ovFit = f;
      }
    }
    return ovFit;
  };
  const galOv = () => galOvFit().dist;
  // ระยะถึง (หน่วยของชั้นของ id); ชั้นดาว: ทั้งระบบ / ดาวเคราะห์ + ดาวแม่ พอดีพื้นที่ที่การ์ดไม่บัง
  function arriveDist(id) {
    if (id === "solar-system") return overview();
    if (id === OVERVIEW) return starsOv();
    if (id === GALAXY_OV) return galOv();
    if (lay(id) === "galaxy") return galFit(id, ui.cardInsets);
    const d = find(id);
    if (d?.layer !== "stars") return arrivalDist(d, S);
    const { w, h } = size();
    return overviewDist(starsSc.extent(id), starsSc.fov, w, h, ui.cardInsets);
  }
  // ขอบเขตซูม (กฎชั้นสุริยะอยู่ใน bodies.js)
  function limits(id) {
    if (id === GALAXY_OV) return ovLimits(galOv(), galOvFit().all); // ซูมออกสุด = เห็นเมฆแมเจลแลนนอกดิสก์
    if (lay(id) === "stars" || lay(id) === "galaxy") {
      if (id === OVERVIEW) return [0.02 * starsOv(), starsEdge()];
      const a = arriveDist(id);
      if (NEBULA[id]) return nebulaLimits(NEBULA[id].r, a); // เนบิวลา: ซูมเข้าไปในเมฆได้
      return [0.5 * a, 4 * a];
    }
    return zoomLimits(find(sid("solar", id)), S, overview());
  }
  const setLimits = () => {
    const [mn, mx] = limits(cam);
    act().controls.minDistance = mn;
    act().controls.maxDistance = mx;
  };
  let still = false; // ธงทดสอบ: หยุดหมุนเอง (ตั้งผ่าน __map.still เท่านั้น)
  const spinOn = () => !reduced && !warp && !still;
  // ภาพรวม Milky Way ใช้การเลื่อนภาพของตัวเอง (จัดกรอบกลางจอ = 0) แทนค่าจากแผง
  const galOvShift = () => layer === "galaxy" && cam === GALAXY_OV;
  // กล้องพักที่ภาพรวมระบบสุริยะ (ระยะ dOv) หรือไม่
  const atSolarOv = (dOv) =>
    !warp && layer === "solar" && (cam === "sun" || cam === "solar-system") && Math.abs(solar.pose().dist / dOv - 1) < 0.01;

  function setClock(c) {
    clock = c;
    for (const L of LS) if (vis[L]) scs[L].setDate(clock.date);
    ui.setDate(clock.date);
    ui.setRate(clock.rate);
    cardRow();
  }
  // แถวระยะของการ์ด (เฉพาะวัตถุชั้นสุริยะ ระยะเปลี่ยนตามวัน)
  function cardRow() {
    const d = find(sel);
    if (ui.cardOpen && d?.layer === "solar") ui.setCardRow(distRow(d, clock.date));
  }

  // ---- การ์ด ----
  function openCard() {
    const d = find(sel);
    if (d) ui.showCard(cardInfo(d, clock.date, sbdb, !!scaleTo));
  }
  function closeCard() {
    ui.hideCard(true);
  }

  // ---- warp ----
  // มุม az ที่ถึงโลก/พลูโตแล้วเห็นบริวาร (ดวงจันทร์/ชารอน) อยู่ข้าง ๆ
  function hostAz(hostId, satId) {
    const e = solar.pos(hostId), m = solar.pos(satId);
    const { w, h } = size();
    const off = { x: m.x - e.x, y: m.y - e.y, z: m.z - e.z };
    const el = Math.hypot(e.x, e.z) || 1;
    const sun = { x: -e.x / el, z: -e.z / el }; // ทิศโฮสต์→ดวงอาทิตย์
    return moonSideAz(off, arrivalDist(find(hostId), S), w / h, solar.fov, EL, sun);
  }
  // บริวารของดาวเคราะห์: ดาวแม่อยู่ด้านข้างจอ (ทิศกล้องตั้งฉากกับแนวบริวาร→ดาวแม่)
  function satAz(id, az) {
    const p = solar.pos(id), c = solar.pos(find(id).parent);
    return sideAz({ x: c.x - p.x, y: c.y - p.y, z: c.z - p.z }, az, 85);
  }
  // ดาวเคราะห์นอกระบบ: ดาวแม่อยู่ด้านข้างในกรอบ ค่อนมาฝั่งที่ถูกแสง (กรอบ extent = วงโคจร + ดาว)
  // ระบบดาว: วงโคจรขนานระนาบ ecliptic → มุมเงยปกติเห็นระนาบวงทุก az (คง az เดิม ไม่หมุนเปล่า ๆ)
  function starAz(id, az) {
    const d = find(id);
    if (d?.kind !== "exoplanet") return az;
    const p = starsSc.pos(id), s = starsSc.pos(d.hostId);
    return sideAz({ x: s.x - p.x, y: s.y - p.y, z: s.z - p.z }, az);
  }
  // มุม az ตอนถึง: โลก = เห็นดวงจันทร์, ดาวเคราะห์อื่น = ฝั่งกลางวัน
  function arriveAz(id, az) {
    if (lay(id) === "stars") return starAz(id, az);
    if (id === "earth") return hostAz("earth", "moon");
    if (id === "pluto") return hostAz("pluto", "charon");
    const d = find(id);
    if (d?.kind === "moon" && d.parent && id !== "moon") return satAz(id, az);
    return LIT_KINDS.has(d?.kind) ? litAz(solar.pos(id), az) : az;
  }
  // มุมกล้องตอนถึง {az, el}: ชั้น galaxy = มุมคงที่จากขั้วดาราจักร; ชั้นอื่น = el ปกติ, az ตามกฎของวัตถุ (fit) หรือคงเดิม
  function endAe(id, az, fit) {
    if (lay(id) === "galaxy") return GAL_AE;
    return { az: fit ? arriveAz(id, az) : az, el: EL };
  }
  // แกนขึ้นของชั้น: galaxy = ขั้วเหนือดาราจักร, ชั้นอื่น = ขั้วเหนือ ecliptic
  // ระหว่าง warp ทิศกล้อง + แกนขึ้นมาจาก warpView: ไล่มุมรอบแกนขึ้นที่หมุนตาม → ไม่ข้ามขั้ว (ภาพไม่หมุนพลิก)
  const upOf = (L) => (L === "galaxy" ? GAL_UP : WORLD_UP);
  const viewAt = (w, k) => warpView(w.d0, w.d1, w.up0, w.up1, k);

  // ระยะภาพรวมของชั้น (ปลายทาง goOv): คิดใหม่ได้ทุกเฟรม เพราะการ์ดที่กำลังปิดยังบังกรอบตอนเริ่ม warp
  const ovOf = (id) => (id === GALAXY_OV ? galOv() : id === OVERVIEW ? starsOv() : overview());
  // fit = ระยะปลายทางคือระยะถึง (อัปเดตได้ถ้าสลับสเกลกลางทาง); ov = ปลายทางคือภาพรวมของชั้น (ovOf ทุกเฟรม)
  // ข้ามชั้นได้: เริ่มจากท่าปัจจุบันของชั้นที่ใช้งาน (กดใหม่กลางทาง = แผนใหม่จากตรงนั้น)
  function goTo(id, dist, fit = false, ov = false) {
    glide = null;
    trail = []; // ซูมทะลุตั้งรอยใหม่เองหลังเรียก
    edge.reset();
    hint(null);
    bh.to = 0; // ไปที่อื่น/สเกล = ออกจากหลุมดำ (เฟดออกพร้อม warp)
    const from = layer, to = lay(id);
    const p = act().pose();
    const { az } = azEl(p.dir);
    const end = endAe(id, az, fit);
    warp = {
      cross: planCross({ target: p.target, dist: p.dist }, from, { target: posIn(to, id), dist }, to, { reduced }),
      t: 0,
      fromId: warp ? null : cam, // เริ่มใหม่กลางทาง = เริ่มจากท่าปัจจุบัน
      srcId: cam, // ใช้คำนวณระยะจริงบนตัวบอกระยะ
      src: warp ? srcKm(p, from) : null, // เริ่มใหม่กลางทาง: ต้นทาง = ท่ากล้องตอนนี้ (กม.) ไม่ใช่เป้าเดิม
      toId: id, from, to, fit, ov,
      d0: p.dir, d1: dirFrom(end.az, end.el),
      up0: { ...act().camera.up }, // เริ่มใหม่กลางทาง = แกนที่ไล่ไปแล้ว ไม่กระโดดกลับ
      up1: upOf(to),
    };
    cam = id;
    for (const L of LS) {
      scs[L].controls.enabled = false;
      scs[L].controls.autoRotate = false;
    }
  }

  // card = false: ไปถึงโดยไม่เปิดการ์ด (ย้อนรอยด้วยการซูม) — ปุ่มข้อมูลยังเปิดเองได้
  function select(id, card = true) {
    const d = find(id);
    if (!d) return;
    trail = [];
    sel = d.id;
    history.replaceState(null, "", hashFor(d.id));
    ui.setSelected(sel);
    for (const L of LS) scs[L].setSelected(sel);
    if (d.id === cam && !warp) {
      if (d.id === SGR && layer === "galaxy" && bh.to === 0) bhIn(); // ออกมาแล้วกดซ้ำ = กลับเข้าไป
      openCard();
      return;
    }
    if (card) ui.hideCard(false, true); // การ์ดจะเปิดตอนถึง: คงการย้ายโฟกัสของมือถือไว้
    else ui.hideCard(true);
    wantCard = card;
    goTo(d.id, arriveDist(d.id), true);
  }

  function startReplay(id) {
    const v = VISITORS.find((x) => x.id === id);
    if (!v) return;
    setClock(replay(clock, v));
    goTo("sun", REPLAY_DIST); // มองจากดวงอาทิตย์ให้เห็นวัตถุโค้งผ่าน; การ์ดยังเปิดอยู่
  }

  function stepWarp(dt) {
    const w = warp;
    const c = w.cross;
    const first = c.legs[0].plan, last = c.legs[c.legs.length - 1].plan;
    w.t = Math.min(c.duration, w.t + dt);
    // เป้าเคลื่อนตามเวลา → อัปเดตปลายทาง (และต้นทางถ้าเป็นวัตถุ); ขานิ่งของโหมดลดการเคลื่อนไหวอัปเดตทั้งคู่
    last.to.target = posIn(w.to, w.toId);
    if (c.reduced && c.legs.length > 1) last.from.target = last.to.target;
    if (w.fromId) {
      first.from.target = posIn(w.from, w.fromId);
      if (c.reduced && c.legs.length > 1) first.to.target = first.from.target;
    }
    if (w.fit && w.to === "solar") last.to.dist = arriveDist(w.toId);
    if (w.ov) last.to.dist = ovOf(w.toId); // การ์ดปิดแล้ว = กรอบกว้างขึ้น → ระยะภาพรวมจริง

    const p = crossPoseAt(c, w.t);
    if (p.layer !== layer) setLayer(p.layer); // ส่งต่อ: ป้ายชื่อ/คลิก/แผงเปลี่ยนชั้น
    const u = c.duration > 0 ? w.t / c.duration : 1;
    const k = c.reduced ? (u < 0.5 ? 0 : 1) : u; // โหมด fade: ตัดมุมตอนจอมืด
    const { dir, up } = viewAt(w, k);
    scs[p.layer].setUp(up);
    scs[p.layer].place(p.target, p.dist, dir);

    // ครอสเฟด: blendAt บอกสองชั้นที่ผสมกัน (นอกช่วงเฟด = ชั้นเดียว) → ความทึบของทุก canvas
    // ชั้นที่เห็นแต่ไม่ใช่ชั้นของท่ากล้อง วางท่าเดียวกันแปลงหน่วย (ทิศกล้องเดียวกัน)
    const al = canvasAlpha(blendAt(c, w.t));
    setAlpha(al);
    for (const L of LS) {
      if (L === p.layer || !(al[L] > 0)) continue;
      const q = convertPose(p, p.layer, L);
      scs[L].setUp(up); // ทุกชั้นที่เห็นหมุนภาพเท่ากัน (ครอสเฟดไม่เหลื่อม)
      scs[L].place(q.target, q.dist, dir);
    }
    ui.setFade(c.reduced ? p.fade : 0); // ครอสเฟดจริงไม่ทำจอมืด

    // ระยะจริงระหว่างสองเป้า (ไม่ใช่ระยะที่วาด) + ส่วนที่เดินทางไปแล้ว; ชั้นดาวบอกเป็นปีแสง
    const total = dist3(w.src ?? kmOf(w.srcId), kmOf(w.toId));
    const name = find(w.toId)?.name ?? (w.toId === GALAXY_OV ? "Milky Way" : "Nearby stars");
    ui.setReadout(
      `${name} · ${formatDistance(total)}`,
      `${formatIn(total * crossDone(c, w.t), p.layer)} travelled`,
    );
    if (w.t >= c.duration) arrive();
  }

  // ตำแหน่งจริง (กม.) ของปลายทาง warp; ภาพรวม Milky Way = ใจกลางดาราจักร
  const kmOf = (id) =>
    id === GALAXY_OV ? { x: CENTRE.x * LY_KM, y: CENTRE.y * LY_KM, z: CENTRE.z * LY_KM } : realKm(find(id), clock.date);

  function arrive() {
    const w = warp;
    const end = crossPoseAt(w.cross, w.cross.duration);
    warp = null;
    setLayer(w.to);
    showOnly(w.to);
    const sc = scs[w.to];
    for (const L of LS) scs[L].setUp(null); // คืนแกนขึ้นของแต่ละชั้น
    sc.place(posIn(w.to, w.toId), end.dist, w.d1);
    // สเกลยังเปลี่ยนไม่เสร็จ → เลื่อนกล้องต่อไปจนถึงระยะใหม่ (ไม่กระตุก)
    if (w.to === "solar" && w.toId !== "solar-system" && S !== scaleTo) glide = { id: w.toId, d0: end.dist, s0: S };
    const [mn, mx] = limits(w.toId);
    sc.rest(mn, mx, spinOn());
    ui.setReadout(null);
    lastWhere = 0; // ตัวบอกระยะตอนพักขึ้นทันทีเฟรมนี้
    ui.setFade(0);
    if (w.to === "galaxy" && w.toId === SGR && !w.back) bhIn(); // พักที่ Sagittarius A* แล้วค่อยเฟดเข้าหลุมดำ (ย้อนรอย = รอซูมเข้าอีกที)
    if (wantCard) {
      wantCard = false;
      openCard();
    }
  }

  // ---- สลับสเกลจริง (ชั้นสุริยะเท่านั้น; ชั้นดาวซ่อนปุ่ม) ----
  function toggleScale() {
    scaleTo = scaleTo ? 0 : 1;
    ui.setTrue(!!scaleTo);
    const u = new URL(location.href);
    if (scaleTo) u.searchParams.set("scale", "true");
    else u.searchParams.delete("scale");
    history.replaceState(null, "", u.pathname + u.search + u.hash);
    const d = find(sel);
    if (ui.cardOpen && d) ui.refreshCard(cardInfo(d, clock.date, sbdb, !!scaleTo));
    // พักอยู่ที่วัตถุชั้นสุริยะ (ไม่ใช่ภาพรวม) → เลื่อนกล้องไประยะถึงใหม่พร้อมกัน
    const ok = !warp && layer === "solar" && findDestination(cam) && !atSolarOv(overview());
    glide = ok ? { id: cam, d0: solar.pose().dist, s0: S } : null;
  }

  // ขยับสเกลหนึ่งเฟรม
  function stepScale(dt) {
    const s = scaleStep(S, scaleTo, dt * 1000, reduced);
    if (s === S) return;
    S = s;
    solar.setScale(S);
    if (warp || layer !== "solar") return; // warp อ่าน S เอง
    setLimits();
    if (glide) {
      const dest = findDestination(glide.id);
      const p = glide.s0 === scaleTo ? 1 : (S - glide.s0) / (scaleTo - glide.s0);
      const dist = arrivalDist(dest, S) * Math.pow(glide.d0 / arrivalDist(dest, glide.s0), 1 - p);
      const ps = solar.pose();
      solar.place(ps.target, dist, ps.dir);
      if (S === scaleTo) glide = null;
    }
  }

  // Esc / แตะตัวบอกระยะ → ถึงทันที (ข้ามชั้นก็ไปจบในชั้นปลายทาง)
  function skip() {
    if (warp) arrive();
  }

  // ---- เริ่มต้นจากลิงก์ ----
  {
    const hid = parseHash(location.hash);
    let r = routeId(hid, ALL);
    if (isCatId(hid)) { r = OVERVIEW; catWant = hid; } // ดาวแคตตาล็อก: เริ่มที่ภาพรวมชั้นดาว แล้วบินไปเมื่อโหลดเสร็จ
    const { w, h } = size();
    for (const L of LS) scs[L].resize(w, h);
    if (!r) {
      // ไม่รู้จัก/ไม่มี → ภาพรวมที่ดวงอาทิตย์ (แบบเฟส 1)
      if (location.hash) history.replaceState(null, "", location.pathname + location.search);
    } else {
      sel = cam = r;
      if (r !== hid && !catWant) history.replaceState(null, "", hashFor(r)); // ดาวเคราะห์ที่หายไป → ดาวแม่/ภาพรวม
    }
    const L = lay(cam);
    setLayer(L);
    showOnly(L);
    const ae = r ? endAe(cam, AZ0, true) : { az: AZ0, el: EL };
    scs[L].place(posIn(L, cam), r ? arriveDist(cam) : overview(), dirFrom(ae.az, ae.el));
    if (r && !OVS.has(r)) openCard();
    else ui.hideCard(!r);
    const [mn, mx] = limits(cam);
    scs[L].rest(mn, mx, spinOn());
    if (L === "galaxy" && cam === SGR) bhIn(true); // ลิงก์ตรง: เปิดหลุมดำเลยที่ 2.4 AU
    ui.setSelected(sel);
    for (const k of LS) scs[k].setSelected(sel);
    ui.setDate(clock.date);
    ui.setRate(clock.rate);
  }

  // ---- ลูปวาด ----
  let raf = 0, last = 0, lastRow = 0, onScreen = true;
  // วัดเฟรม: buf = เวลาเฟรมล่าสุด, since = เวลาที่ชั้น/หลุมดำเปลี่ยนล่าสุด, chk = เช็กล่าสุด
  let mBuf = [], mKey = "", mSince = 0, mChk = 0, mSteps = 0;
  function measure(now, ms) {
    const key = `${layer}|${vis.galaxy}|${bh.a > 0}|${bh.to}`;
    if (key !== mKey) { mKey = key; mSince = now; mBuf = []; }
    const ok = canMeasure({ hidden: document.hidden, paused: !ms, active: vis.galaxy || bh.a > 0, sinceMs: now - mSince });
    if (!ok) { mBuf = []; return; }
    const r = frameAvg(mBuf, ms);
    mBuf = r.buf;
    if (mBuf.length < 60 || now - mChk < 2000) return;
    mChk = now;
    const next = stepDownMap(tier, r.avg, { hasBh: bh.a > 0 && !!bhv && !bhDead }); // ไม่มีหลุมดำให้วาด = ข้ามขั้นของมัน
    if (next === tier) return;
    tier = next;
    mSteps++;
    galSc.setTier(tier);
    if (bhv && !bhDead && !bhv.lost) bhv.setTier(tier);
    mBuf = [];
    mSince = now; // นิ่ง 1 วินาทีก่อนวัดใหม่
  }
  // ธงทดสอบ: อ่านอย่างเดียว (ชั้น/เป้ากล้อง/warp/หลุมดำ/ระยะ+ขอบซูม)
  if (DEBUG) window.__map = {
    get tier() { return { ...tier }; }, get steps() { return mSteps; },
    get layer() { return layer; }, get cam() { return cam; }, get warp() { return !!warp; },
    get bh() { return { ...bh }; }, get hint() { return hintOn; }, get trail() { return trail.map((t) => t.id); },
    get zoom() { const c = act().controls; return { dist: act().pose().dist, min: c.minDistance, max: c.maxDistance }; },
    get pose() { const p = act().pose(); const u = act().camera.up; return { ...p, up: { x: u.x, y: u.y, z: u.z } }; },
    // ใจกลางดาราจักรบนจอ (px ใน canvas) + ขนาด canvas
    proj(id) { const p = galSc.project(id); return { x: p.x, y: p.y, front: p.front }; }, // วัตถุชั้น galaxy บนจอ
    sproj(id) { const p = starsSc.project(id); return { x: p.x, y: p.y, front: p.front }; }, // วัตถุชั้นดาวบนจอ (รวมดาวแคตตาล็อก)
    get core() { const p = galSc.project(GALAXY_OV); return { x: p.x, y: p.y, w: galSc.size?.w ?? cvs.galaxy.clientWidth, h: galSc.size?.h ?? cvs.galaxy.clientHeight }; },
    get bhEl() { return bhv && !bhDead ? bhv.el : null; },
    // มุมราบที่ลากเองในหลุมดำ (ไม่รวมการหมุนช้าตามเวลา); px ที่ลากแนวนอนครบหนึ่งรอบ (ชั้น/หลุมดำ)
    get bhYaw() { return bhv && !bhDead ? bhv.yaw : null; },
    get turnPx() { return bhOwns(bh) && bhv ? bhv.turnPx : cvs[layer].clientHeight / act().controls.rotateSpeed; },
    // จุดหมายทุกชั้น (จาก search.js) + ภาพรวมของแต่ละชั้น
    get dests() { return ALL.map((d) => ({ id: d.id, layer: d.layer, name: d.name, kind: d.kind })); },
    get stops() { return { ...OV_OF }; },
    // หยุด/คืนการหมุนเอง (ให้วัดมุมหลังลากได้)
    still(on = true) { still = on; for (const L of LS) scs[L].controls.autoRotate = L === layer && spinOn(); },
  };
  function frame(now) {
    raf = 0;
    measure(now, last ? now - last : 0);
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    const prev = clock;
    clock = tick(clock, dt * 1000);
    if (clock !== prev) {
      for (const L of LS) if (vis[L]) scs[L].setDate(clock.date); // ชั้นดาว: วงโคจรดาวเคราะห์นอกระบบ
      ui.setDate(clock.date);
      if (clock.rate !== prev.rate) ui.setRate(clock.rate);
      if (now - lastRow > 120) {
        lastRow = now;
        cardRow();
      }
    }
    stepScale(dt);
    if (warp) stepWarp(dt);
    else act().follow(sid(layer, cam), dt);
    if (!reduced) act().spin(dt);

    // เลื่อนภาพนุ่ม ๆ ไปกลางพื้นที่ที่แผง/การ์ดไม่บัง
    const ins = ui.insets;
    const gf = galOvShift() ? galOvFit() : null;
    const gx = gf ? gf.x : (ins.l - ins.r) / 2, gy = gf ? gf.y : (ins.t - ins.b) / 2;
    const k = reduced ? 1 : Math.min(1, dt * 5 || 1); // ลดการเคลื่อนไหว = ขยับทันที
    shift.x += (gx - shift.x) * k;
    shift.y += (gy - shift.y) * k;
    if (Math.abs(gx - shift.x) < 0.5) shift.x = gx;
    if (Math.abs(gy - shift.y) < 0.5) shift.y = gy;
    for (const L of LS) scs[L].setShift(shift.x, shift.y);

    if (bh.to || bh.a) bhFrame(dt); // ก่อนวาด: ปรับความทึบ Milky Way
    for (const L of LS) scs[L].render(); // ชั้นที่ซ่อนไม่วาด
    const { w, h } = act().size;
    whereFrame(now);
    if (!(layer === "galaxy" && bhUiOn)) lbls[layer].update(act().project, sel, w, h, ui.hudRects()); // ป้ายไม่ลอดใต้ปุ่ม/การ์ดของ HUD (ทุกชั้น)
    schedule();
  }
  // หยุดวาดเมื่อแท็บซ่อนหรือเลื่อนหน้าออกไป
  function schedule() {
    if (dead || raf || document.hidden || !onScreen) return;
    raf = requestAnimationFrame(frame);
  }
  function pause() {
    cancelAnimationFrame(raf);
    raf = 0;
    last = 0;
    mBuf = [];
  }

  // ---- อินพุต (ทุก canvas; ชั้นที่ไม่ใช้งานมี pointer-events: none) ----
  let down = null;
  const onDown = (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; };
  const onUp = (e) => {
    if (!down) return;
    if (performance.now() < pinchT) { down = null; return; } // นิ้วที่ยกหลังบีบ ไม่ใช่การแตะ
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    const quick = performance.now() - down.t < 600;
    down = null;
    if (moved > 6 || !quick) return;
    const r = e.currentTarget.getBoundingClientRect();
    const id = act().pick(e.clientX - r.left, e.clientY - r.top);
    if (id) select(id);
  };
  const onHover = (e) => {
    if (e.buttons) return;
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.cursor = act().pick(e.clientX - r.left, e.clientY - r.top) ? "pointer" : "grab";
  };
  const onKey = (e) => {
    if (e.key !== "Escape") return;
    if (warp) skip();
    else if (ui.cardOpen && !(e.target instanceof HTMLInputElement)) closeCard();
  };
  const onHash = () => {
    const r = route(parseHash(location.hash));
    if (isCatId(r) && !CAT.has(r)) { catWant = r; loadCat(); return; } // รอโหลดแคตตาล็อก
    if (r && !OVS.has(r)) {
      select(r);
      return;
    }
    // ไม่รู้จัก → ภาพรวมระบบสุริยะ; ภาพรวมชั้นดาว / ดาวเคราะห์ที่ไม่มีโฮสต์ → ภาพรวมชั้นดาว; ภาพรวม Milky Way
    if (r) history.replaceState(null, "", hashFor(r));
    goOv(r);
  };
  // ไปภาพรวมของชั้น: r = OVERVIEW / GALAXY_OV / null (ภาพรวมระบบสุริยะ) — ไม่มีการ์ด
  function goOv(r) {
    sel = r ?? "sun";
    wantCard = false;
    ui.setSelected(sel);
    for (const L of LS) scs[L].setSelected(sel);
    ui.hideCard(!r);
    const id = r === GALAXY_OV ? GALAXY_OV : r ? OVERVIEW : "sun";
    goTo(id, ovOf(id), false, true);
  }
  // แถบสเกล / ซูมทะลุ → ภาพรวมของชั้น L (ลิงก์ตามไปด้วย; ระบบสุริยะ = ไม่มี #)
  function goLayer(L) {
    const r = L === "solar" ? null : OV_OF[L];
    trail = [];
    if (warp && sameStop(warp.toId, r ?? "sun")) return; // กดซ้ำระหว่างทาง (sun = solar-system): ไม่เริ่มใหม่
    history.replaceState(null, "", r ? hashFor(r) : location.pathname + location.search);
    goOv(r);
  }

  // ---- ซูมทะลุขอบชั้น (ล้อเมาส์/ทัชแพด/บีบนิ้ว) ----
  // ก้าวที่นับ = ตอนกล้องอยู่ที่ขอบแล้ว (ฟังแบบ capture ก่อน OrbitControls ขยับกล้อง)
  // ปีนทีละขั้น (climbTo): วัตถุ → ภาพรวมของชั้น → ชั้นนอก; ซูมเข้าสุดที่ Sagittarius A* = หลุมดำ
  function edgeTo(dir) {
    const c = act().controls;
    if (warp || !c.enabled) return null;
    const to = climbTo(layer, cam, dir, act().pose().dist, c.minDistance, c.maxDistance, trail[trail.length - 1], (id) => !!find(id));
    // หลุมดำใช้ไม่ได้ (ไม่มี WebGL / บริบทหลุด): ไม่เสนอให้ปีนเข้า (ไม่มีคำใบ้ ไม่นับก้าว)
    return to?.kind === "bh" && !bhGet() ? null : to;
  }
  function zoomStep(dir, now) {
    const to = edgeTo(dir);
    if (!to) {
      edge.hold(now); // ไม่อยู่ที่ขอบ/กำลัง warp: ไม่นับ แต่ยังเป็นท่าซูมเดิม
      if (hintOn) hint(null);
      return;
    }
    const r = edge.push(dir, now);
    if (r === "go") {
      const next = trailStep(trail, layer, cam, dir, to); // คิดก่อนย้าย (ใช้ชั้น/เป้าเดิม)
      // goTo ซ่อนคำใบ้เอง; overview = ภาพรวมของชั้นนี้ (goLayer ทำให้เหมือนแถบสเกล); back = ย้อนไปวัตถุเดิม
      if (to.kind === "bh") { hint(null); bhIn(); }
      else if (to.kind === "back") {
        select(to.to, false); // ย้อนรอย = ไม่เปิดการ์ด (เหมือนตอนปีนออก)
        if (warp) warp.back = true;
      } else goLayer(to.to);
      trail = next; // goTo/select ล้างรอย → ตั้งใหม่หลังสุด
    } else if (r === "hint" || hintOn) hint(hintText(layer, dir, to.kind, find(to.to)?.name)); // ยังซูมต่อ: คงคำใบ้ไว้
  }
  // เวลาที่เกิดอินพุตจริง (ไม่ใช่ตอนจัดการ): เฟรมหนักตอน warp ไม่ทำให้ดูเหมือนผู้ใช้หยุดซูม
  const stamp = (e) => (e.timeStamp > 0 ? e.timeStamp : performance.now());
  let wAcc = 0, wLast = 0;
  // ซูมในหลุมดำ: k = ตัวคูณ (เข้าใกล้/ถอย); ที่ 6 AU ซูมออก = นับก้าวตามกฎ edge.js แล้วออก
  function bhZoomStep(dir, k, now) {
    const z = bhZoom(bh.dist, dir, k);
    if (!z.edge) {
      edge.hold(now);
      if (hintOn) hint(null);
      bh.dist = z.dist;
      bhv.setDist(z.dist);
      return;
    }
    const r = edge.push(dir, now);
    if (r === "go") { bh.to = 0; hint(null); trail = trailStep(trail, "galaxy", "bh", "out"); } // ออก: อยู่ที่กรอบ Sagittarius A* ในดาราจักร (จดรอยไว้ซูมกลับ)
    else if (r === "hint" || hintOn) hint(BH_HINT);
  }
  // ล้อในหลุมดำ: ไม่ถึงขอบ = ซูมตาม Δ; ที่ขอบ = สะสม Δ เป็นก้าว (wheelStep) เหมือนขอบชั้น
  function bhWheel(e, now) {
    const dir = e.deltaY > 0 ? "out" : e.deltaY < 0 ? "in" : null;
    if (!dir) return;
    if (!bhZoom(bh.dist, dir, 1).edge) {
      wAcc = 0;
      bhZoomStep(dir, bhKOf(e.deltaY, e.deltaMode), now);
      return;
    }
    const s = wheelStep(wAcc, e.deltaY, e.deltaMode);
    wAcc = s.acc;
    if (s.dir) bhZoomStep(s.dir, 1, now);
    else edge.seen(now);
  }
  // หลุมดำเป็นเจ้าของอินพุต (canvas ที่สี่อยู่บนสุด รับเอง ดาราจักรข้างใต้ไม่ได้)
  const bhHas = (e) => bhOwns(bh) && !!bhv && e.target === ui.canvas4;
  const onWheel = (e) => {
    if (bhHas(e)) {
      const now = stamp(e);
      if (now - wLast > 600) wAcc = 0;
      wLast = now;
      bhWheel(e, now);
      return;
    }
    if (e.target !== cvs[layer]) return;
    const now = stamp(e);
    if (now - wLast > 600) wAcc = 0;
    wLast = now;
    const dir = e.deltaY > 0 ? "out" : e.deltaY < 0 ? "in" : null;
    if (!dir) return;
    if (!edgeTo(dir)) {
      wAcc = 0;
      zoomStep(dir, now);
      return;
    }
    const s = wheelStep(wAcc, e.deltaY, e.deltaMode);
    wAcc = s.acc;
    if (s.dir) zoomStep(s.dir, now);
    else edge.seen(now); // Δ เล็กของทัชแพด: ยังไม่ครบก้าว
  };
  // ---- ป้ายชื่อไม่กินล้อ/บีบนิ้ว: ส่งต่อให้ canvas ที่ใช้งาน (แตะ/คลิกป้ายยังเลือกได้) ----
  const LBLS = [ui.labels, ui.labels2, ui.labels3, ui.labels4];
  const onLbl = (t) => t instanceof Node && LBLS.some((n) => n.contains(t));
  const live = () => (bhUiOn && bhv ? ui.canvas4 : cvs[layer]); // canvas ที่รับอินพุตตอนนี้
  // ล้อบนป้าย: ไม่เลื่อนหน้า แล้วส่งสำเนาให้ canvas (ผ่าน onWheel + OrbitControls เหมือนหมุนล้อบนฉาก)
  const lblWheel = (e) => {
    e.preventDefault();
    live().dispatchEvent(new WheelEvent("wheel", e));
  };
  for (const n of LBLS) n.addEventListener("wheel", lblWheel, { passive: false });
  // นิ้วบนจอ: นิ้วเดียวบนป้าย = แตะป้าย; พอมีนิ้วที่สอง นิ้วบนป้ายถูกส่งต่อเป็น pointerdown ให้ canvas (บีบได้ทุกที่)
  // OrbitControls ฟัง move/up ที่ document จึงส่งต่อแค่ pointerdown ก็พอ
  const touch = new Map(); // pointerId → { x, y, lbl }
  let multi = false, pinchT = 0; // pinchT = เวลาที่การแตะ (ป้าย/ฉาก) ยังไม่นับ หลังยกนิ้วจากการบีบ
  const fwd = (id, t) => live().dispatchEvent(new PointerEvent("pointerdown", {
    pointerId: id, pointerType: "touch", isPrimary: false, clientX: t.x, clientY: t.y,
    button: 0, buttons: 1, bubbles: true, cancelable: true, composed: true,
  }));
  // กดป้าย: ไม่นับถ้าเพิ่งบีบนิ้ว (นิ้วที่ยกบนป้ายกลายเป็นคลิก)
  const pickLbl = (id) => { if (performance.now() >= pinchT) select(id); };
  // บีบนิ้วสองนิ้ว (touch)
  const fingers = new Map();
  let pd = 0, pAcc = 0;
  const spread = () => {
    const [a, b] = [...fingers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  const onTDown = (e) => {
    if (e.pointerType !== "touch") return;
    const lbl = onLbl(e.target);
    touch.set(e.pointerId, { x: e.clientX, y: e.clientY, lbl });
    if (touch.size >= 2) {
      multi = true;
      // นิ้วก่อนหน้าที่ค้างบนป้าย ส่งต่อก่อน (ล้าง lbl ก่อนส่ง: ตัวที่ส่งจะวนกลับมาที่นี่)
      for (const [id, t] of touch) if (t.lbl && id !== e.pointerId) { t.lbl = false; fwd(id, t); }
      if (lbl) { touch.get(e.pointerId).lbl = false; fwd(e.pointerId, { x: e.clientX, y: e.clientY }); return; }
    }
    if (e.target !== cvs[layer] && !bhHas(e)) return;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    pd = fingers.size === 2 ? spread() : 0;
    pAcc = 0;
  };
  const onTMove = (e) => {
    const t = touch.get(e.pointerId);
    if (t) { t.x = e.clientX; t.y = e.clientY; }
    if (!fingers.has(e.pointerId)) return;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size !== 2) return;
    const d = spread();
    if (!(pd > 0 && d > 0) || d === pd) return;
    const ratio = d / pd;
    pd = d;
    const now = stamp(e);
    const dir = ratio > 1 ? "in" : "out";
    if (bhOwns(bh) && bhv) {
      // บีบในหลุมดำ: ระยะตามอัตราส่วนนิ้ว; ที่ขอบ = สะสมเป็นก้าว
      if (!bhZoom(bh.dist, dir, 1).edge) {
        pAcc = 0;
        bhZoomStep(dir, ratio > 1 ? ratio : 1 / ratio, now);
        return;
      }
      const s = pinchStep(pAcc, ratio);
      pAcc = s.acc;
      if (s.dir) bhZoomStep(s.dir, 1, now);
      else edge.seen(now);
      return;
    }
    if (!edgeTo(dir)) {
      pAcc = 0;
      zoomStep(dir, now);
      return;
    }
    const s = pinchStep(pAcc, ratio);
    pAcc = s.acc;
    if (s.dir) zoomStep(s.dir, now);
    else edge.seen(now);
  };
  const onTUp = (e) => {
    if (touch.delete(e.pointerId) && multi) {
      pinchT = performance.now() + 400;
      if (!touch.size) multi = false;
    }
    if (!fingers.delete(e.pointerId)) return;
    pd = 0;
    pAcc = 0;
  };
  // ลากในหลุมดำ = มองรอบ ๆ (นิ้วเดียว/เมาส์); สองนิ้ว = บีบ (ไม่ลาก)
  let drag = null;
  const onBDown = (e) => {
    if (!bhOwns(bh) || !bhv) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    ui.canvas4.setPointerCapture?.(e.pointerId);
    ui.canvas4.style.cursor = "grabbing";
  };
  const onBMove = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.x = e.clientX;
    drag.y = e.clientY;
    if (fingers.size < 2 && bhOwns(bh) && bhv) bhv.look(dx, dy);
  };
  const onBUp = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    drag = null;
    ui.canvas4.style.cursor = "";
  };
  const noScroll = (e) => e.preventDefault(); // ล้อบน canvas หลุมดำไม่เลื่อนหน้า
  // หยุดหมุนอัตโนมัติขณะผู้ใช้ลาก แล้วกลับมาหมุนหลัง 3 วินาที
  let idle = 0;
  const onStart = () => { clearTimeout(idle); act().controls.autoRotate = false; };
  const onEnd = () => { clearTimeout(idle); idle = setTimeout(() => { act().controls.autoRotate = spinOn(); }, 3000); };
  const onVis = () => (document.hidden ? pause() : schedule());
  const onMotion = () => { reduced = mqMotion.matches; act().controls.autoRotate = spinOn(); };
  // บริบท WebGL หาย: preventDefault เพื่อให้กู้คืนได้ (three.js ตั้งค่าใหม่เอง) ถ้าไม่กลับใน 4 วินาที → รายการ + ปุ่ม Reload
  let lostT = 0;
  const onLostCtx = (e) => {
    e.preventDefault();
    pause();
    clearTimeout(lostT);
    lostT = setTimeout(() => { destroy(); onLost(true); }, 4000);
  };
  const onRestoredCtx = () => {
    clearTimeout(lostT);
    last = 0;
    schedule();
  };

  for (const L of LS) {
    const c = cvs[L];
    c.addEventListener("pointerdown", onDown);
    c.addEventListener("pointerup", onUp);
    c.addEventListener("pointermove", onHover);
    c.addEventListener("webglcontextlost", onLostCtx);
    c.addEventListener("webglcontextrestored", onRestoredCtx);
    scs[L].controls.addEventListener("start", onStart);
    scs[L].controls.addEventListener("end", onEnd);
  }
  ui.canvas4.addEventListener("pointerdown", onBDown);
  ui.canvas4.addEventListener("pointermove", onBMove);
  ui.canvas4.addEventListener("pointerup", onBUp);
  ui.canvas4.addEventListener("pointercancel", onBUp);
  ui.canvas4.addEventListener("wheel", noScroll, { passive: false });
  // capture ที่ stage: ทำงานก่อน OrbitControls บน canvas
  const CAP = { capture: true, passive: true };
  ui.stage.addEventListener("wheel", onWheel, CAP);
  ui.stage.addEventListener("pointerdown", onTDown, CAP);
  ui.stage.addEventListener("pointermove", onTMove, CAP);
  ui.stage.addEventListener("pointerup", onTUp, CAP);
  ui.stage.addEventListener("pointercancel", onTUp, CAP);
  addEventListener("keydown", onKey);
  addEventListener("hashchange", onHash);
  document.addEventListener("visibilitychange", onVis);
  mqMotion.addEventListener?.("change", onMotion);

  let ovDist = overview(), sovDist = starsOv(), govDist = galOv(); // ระยะภาพรวมล่าสุด
  const ro = new ResizeObserver(() => {
    sz = null;
    bhRemeasure();
    const { w, h } = size();
    // กล้องพักที่ภาพรวม (ก่อน resize) หรือไม่
    const atOv = atSolarOv(ovDist);
    const atSOv = !warp && layer === "stars" && cam === OVERVIEW && Math.abs(starsSc.pose().dist / sovDist - 1) < 0.01;
    const atGOv = !warp && layer === "galaxy" && cam === GALAXY_OV && Math.abs(galSc.pose().dist / govDist - 1) < 0.01;
    for (const L of LS) scs[L].resize(w, h);
    bhv?.resize();
    for (const L of LS) lbls[L].measure();
    if (!warp) {
      // ขอบเขตซูมใหม่ + ภาพรวมพอดีจอใหม่ (เช่น หมุนจอมือถือ)
      setLimits();
      if (atOv || atSOv || atGOv) {
        const p = act().pose();
        act().place(p.target, atOv ? overview() : atSOv ? starsOv() : galOv(), p.dir);
      }
    }
    ovDist = overview();
    sovDist = starsOv();
    govDist = galOv();
    if (!raf) act().render();
  });
  ro.observe(ui.stage);
  const io = new IntersectionObserver(([e]) => {
    onScreen = e.isIntersecting;
    if (onScreen) schedule();
    else pause();
  });
  io.observe(root);

  schedule();

  function destroy() {
    if (dead) return;
    dead = true;
    pause();
    clearTimeout(idle);
    ro.disconnect();
    io.disconnect();
    for (const L of LS) {
      const c = cvs[L];
      c.removeEventListener("pointerdown", onDown);
      c.removeEventListener("pointerup", onUp);
      c.removeEventListener("pointermove", onHover);
      c.removeEventListener("webglcontextlost", onLostCtx);
      c.removeEventListener("webglcontextrestored", onRestoredCtx);
    }
    clearTimeout(lostT);
    clearTimeout(hintT);
    ui.stage.removeEventListener("wheel", onWheel, CAP);
    ui.stage.removeEventListener("pointerdown", onTDown, CAP);
    ui.stage.removeEventListener("pointermove", onTMove, CAP);
    ui.stage.removeEventListener("pointerup", onTUp, CAP);
    ui.stage.removeEventListener("pointercancel", onTUp, CAP);
    removeEventListener("keydown", onKey);
    removeEventListener("hashchange", onHash);
    document.removeEventListener("visibilitychange", onVis);
    mqMotion.removeEventListener?.("change", onMotion);
    ui.canvas4.removeEventListener("pointerdown", onBDown);
    ui.canvas4.removeEventListener("pointermove", onBMove);
    ui.canvas4.removeEventListener("pointerup", onBUp);
    ui.canvas4.removeEventListener("pointercancel", onBUp);
    ui.canvas4.removeEventListener("wheel", noScroll);
    for (const n of LBLS) n.removeEventListener("wheel", lblWheel, { passive: false });
    for (const L of LS) {
      lbls[L].destroy();
      scs[L].dispose();
    }
    bhv?.dispose(); // ครั้งเดียว ตอนปิดหน้า
    if (DEBUG) delete window.__map;
    ui.destroy();
  }
  return { destroy };
}
