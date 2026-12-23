// ต่อทุกส่วนเข้าด้วยกัน: ตรวจ GPU, สามฉาก (ระบบสุริยะ + ดาวใกล้ + Milky Way), UI, warp ข้ามชั้น, นาฬิกา, ลิงก์ #/map/<id>, ลูปวาด
// "?map" = สำเนาแยกในชังก์แผนที่ (ไม่ให้ quality.js แยกชังก์ แล้วบันเดิล Hero เปลี่ยน)
import { isSoftwareGpu, mapTier } from "../../lib/quality.js?map";
import { bhOwns } from "../bh.js";
import { createClock, setRate, toNow } from "../clock.js";
import { OV_OF, createEdge } from "../edge.js";
import { GALAXY_OV, RING_LABELS } from "../galaxy.js";
import { ALL, CAT, DESTINATIONS, GALAXY_DESTS, STAR_DESTS, SYSTEMS } from "../search.js";
import { overviewR } from "../sysdraw.js";
import { bhRemeasure } from "./app/bh.js";
import { closeCard, openCard } from "./app/card.js";
import { galOv, overview, starsOv } from "./app/framing.js";
import { bindInput, pickLbl, unbindInput } from "./app/input.js";
import { onResize, onSeen, pause, schedule, setClock } from "./app/loop.js";
import { toggleScale } from "./app/scale.js";
import { DEBUG, LS, act, createState, spinOn } from "./app/state.js";
import { goLayer, select, skip, startAt, startReplay } from "./app/warp.js";
import { renderFallback } from "./fallback.js";
import { loadCat } from "./app/catalog.js";
import { createLabels } from "./labels.js";
import { buildUi } from "./ui.js";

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
    onSearch: () => loadCat(ctx),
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
  const catOf = (L) => (id) => (CAT.get(id)?.layer === L ? CAT.get(id) : null);
  ctx.lbls = {
    solar: createLabels(ui.labels, DESTINATIONS, lblPick),
    stars: createLabels(ui.labels2, STAR_DESTS, lblPick, true, catOf("stars")),
    // bright-stars = จุดชม ไม่ใช่วัตถุ (มีป้าย "You are here" แล้ว); วงระยะมีป้ายแต่กดไม่ได้
    galaxy: createLabels(ui.labels3, [...GALAXY_DESTS.filter((d) => d.kind !== "region"), home, ...RING_LABELS], lblPick, true, catOf("galaxy")),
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
