// ต่อทุกส่วนเข้าด้วยกัน: ตรวจ GPU, สองฉาก (ระบบสุริยะ + ดาวใกล้), UI, warp ข้ามชั้น, นาฬิกา, ลิงก์ #/map/<id>, ลูปวาด
import sbdb from "../../data/sbdb.json";
import { findDestination, ALL, DESTINATIONS, STAR_DESTS, SYSTEMS } from "../search.js";
import { VISITORS } from "../data/visitors.js";
import { planCross, crossPoseAt, mixAt, convertPose, crossDone, realKm } from "../layers.js";
import { OVERVIEW, EDGE_LY } from "../stars.js";
import { overviewR } from "../sysdraw.js";
import { createClock, tick, setRate, toNow, replay } from "../clock.js";
// "?map" = สำเนาแยกในชังก์แผนที่ (ไม่ให้ quality.js แยกชังก์ แล้วบันเดิล Hero เปลี่ยน)
import { isSoftwareGpu } from "../../lib/quality.js?map";
import { formatDistance, formatIn } from "../units.js";
import { arrivalDist, scaleStep, zoomLimits } from "../bodies.js";
import { dirFrom, azEl, overviewDist, dist3, moonSideAz, litAz, sideAz } from "../frame.js";
import { cardInfo, distRow } from "../card.js";
import { parseHash, hashFor, routeId, layerOf } from "../route.js";
import { buildUi } from "./ui.js";
import { createLabels } from "./labels.js";
import { renderFallback } from "./fallback.js";

const EL = (25 * Math.PI) / 180; // มุมกล้องเหนือระนาบ ecliptic
const AZ0 = 0.6; // มุมเริ่มต้นรอบแกน
const SYS_R = 31; // AU: วงโคจรเนปจูน + เผื่อ (ภาพรวม)
const REPLAY_DIST = 4; // AU: ระยะกล้องจากดวงอาทิตย์ตอนรีเพลย์

// มี WebGL2 และไม่ใช่ GPU ซอฟต์แวร์?
function gpuOk() {
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2");
    if (!gl) return false;
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return !isSoftwareGpu(name);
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
    Promise.all([import("./scene.js"), import("./stars-scene.js")])
      .then(([{ createScene }, { createStarsScene }]) => {
        if (dead) return;
        try {
          impl = run(root, createScene, createStarsScene, fallback);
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

function run(root, createScene, createStarsScene, onLost) {
  const mqMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let reduced = mqMotion.matches;
  let clock = createClock(new Date());
  const find = (id) => findDestination(id, ALL);
  const lay = (id) => layerOf(id, ALL);

  const ui = buildUi(root, {
    onSelect: select, onSkip: skip, onInfo: openCard, onClose: closeCard,
    onRate: (r) => { clock = setRate(clock, r); ui.setRate(clock.rate); },
    onNow: () => setClock(toNow(clock, new Date())),
    onReplay: startReplay,
    onScale: toggleScale,
  });
  // สองฉาก สร้างครั้งเดียว: solar (AU) บน ui.canvas, stars (ly) บน ui.canvas2 ที่ซ้อนอยู่ด้านบน
  const solar = createScene(ui.canvas, { date: clock.date });
  let starsSc;
  try {
    starsSc = createStarsScene(ui.canvas2, { date: clock.date, systems: SYSTEMS });
  } catch (err) {
    solar.dispose();
    throw err;
  }
  const scs = { solar, stars: starsSc };
  const cvs = { solar: ui.canvas, stars: ui.canvas2 };
  const LS = ["solar", "stars"];
  const other = (L) => (L === "solar" ? "stars" : "solar");
  const lbls = {
    solar: createLabels(ui.labels, DESTINATIONS, select),
    stars: createLabels(ui.labels2, STAR_DESTS, select, true),
  };
  let layer = "solar"; // ชั้นที่ใช้งาน (กล้อง/คลิก/ป้าย)
  const act = () => scs[layer];

  // สเกล: S = ค่าปัจจุบัน (0..1), scaleTo = เป้า; ?scale=true = เริ่มที่สเกลจริง (เฉพาะชั้นสุริยะ)
  let scaleTo = new URLSearchParams(location.search).get("scale") === "true" ? 1 : 0;
  let S = scaleTo;
  let glide = null; // { id, d0, s0 } เลื่อนกล้องไประยะถึงใหม่ตอนสลับสเกล
  if (S) { solar.setScale(S); ui.setTrue(true); }

  let sel = "sun"; // วัตถุของการ์ด
  let cam = "sun"; // วัตถุที่กล้องเล็ง ("sun"/"solar-system" ระยะภาพรวม, OVERVIEW = ภาพรวมชั้นดาว)
  let warp = null; // { cross, t, fromId, srcId, toId, from, to, az, az1, el0, fit }
  let wantCard = false; // เปิดการ์ดเมื่อถึง
  const shift = { x: 0, y: 0 };
  let dead = false;

  // id ในฉาก: solar-system ในชั้นสุริยะ = ดวงอาทิตย์
  const sid = (L, id) => (L === "solar" && id === "solar-system" ? "sun" : id);
  const posIn = (L, id) => scs[L].pos(sid(L, id));

  // ---- แสดง/ซ่อนชั้น ----
  const vis = { solar: true, stars: true };
  function setVis(L, on) {
    if (vis[L] === on) return;
    vis[L] = on;
    scs[L].setVisible(on);
    if (on) scs[L].setDate(clock.date); // ซ่อนอยู่ไม่ได้อัปเดตเวลา
  }
  // เห็นแค่ชั้น L
  function showOnly(L) {
    setVis(L, true);
    setVis(other(L), false);
    scs.stars.setOpacity(1);
  }
  // ชั้นที่ใช้งาน: อีกชั้นไม่รับคลิก ไม่หมุนเอง; หัวแผง/ป้ายชื่อ/ปุ่มสเกลตามชั้น
  function setLayer(L) {
    const o = other(L);
    scs[o].controls.enabled = false;
    scs[o].controls.autoRotate = false;
    cvs[o].style.pointerEvents = "none";
    cvs[L].style.pointerEvents = "";
    layer = L;
    ui.setLayer(L);
  }

  const size = () => ({ w: ui.stage.clientWidth || 1, h: ui.stage.clientHeight || 1 });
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
  // ระยะถึง (หน่วยของชั้นของ id); ชั้นดาว: ทั้งระบบ / ดาวเคราะห์ + ดาวแม่ พอดีพื้นที่ที่การ์ดไม่บัง
  function arriveDist(id) {
    if (id === "solar-system") return overview();
    if (id === OVERVIEW) return starsOv();
    const d = find(id);
    if (d?.layer !== "stars") return arrivalDist(d, S);
    const { w, h } = size();
    return overviewDist(starsSc.extent(id), starsSc.fov, w, h, ui.cardInsets);
  }
  // ขอบเขตซูม (กฎชั้นสุริยะอยู่ใน bodies.js)
  function limits(id) {
    if (lay(id) === "stars") {
      if (id === OVERVIEW) return [0.02 * starsOv(), starsEdge()];
      const a = arriveDist(id);
      return [0.5 * a, 4 * a];
    }
    return zoomLimits(find(sid("solar", id)), S, overview());
  }
  const setLimits = () => {
    const [mn, mx] = limits(cam);
    act().controls.minDistance = mn;
    act().controls.maxDistance = mx;
  };
  const spinOn = () => !reduced && !warp;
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
    if (ui.cardOpen && d && d.layer !== "stars") ui.setCardRow(distRow(d, clock.date));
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
  // มุม az ที่ถึงโลกแล้วเห็นดวงจันทร์อยู่ข้าง ๆ
  function earthAz() {
    const e = solar.pos("earth"), m = solar.pos("moon");
    const { w, h } = size();
    const off = { x: m.x - e.x, y: m.y - e.y, z: m.z - e.z };
    const el = Math.hypot(e.x, e.z) || 1;
    const sun = { x: -e.x / el, z: -e.z / el }; // ทิศโลก→ดวงอาทิตย์
    return moonSideAz(off, arrivalDist(find("earth"), S), w / h, solar.fov, EL, sun);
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
    if (id === "earth") return earthAz();
    return find(id)?.kind === "planet" ? litAz(solar.pos(id), az) : az;
  }
  // มุม az ระหว่าง warp: หมุนทางสั้นจาก az ไป az1 ตาม k (0..1)
  const azAt = (w, k) => {
    const d = ((((w.az1 - w.az + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
    return w.az + d * k;
  };

  // fit = ระยะปลายทางคือระยะถึง (อัปเดตได้ถ้าสลับสเกลกลางทาง)
  // ข้ามชั้นได้: เริ่มจากท่าปัจจุบันของชั้นที่ใช้งาน (กดใหม่กลางทาง = แผนใหม่จากตรงนั้น)
  function goTo(id, dist, fit = false) {
    glide = null;
    const from = layer, to = lay(id);
    const p = act().pose();
    const { az, el } = azEl(p.dir);
    warp = {
      cross: planCross({ target: p.target, dist: p.dist }, from, { target: posIn(to, id), dist }, to, { reduced }),
      t: 0,
      fromId: warp ? null : cam, // เริ่มใหม่กลางทาง = เริ่มจากท่าปัจจุบัน
      srcId: cam, // ใช้คำนวณระยะจริงบนตัวบอกระยะ
      toId: id, from, to, az, el0: el, fit,
      az1: fit ? arriveAz(id, az) : az,
    };
    cam = id;
    for (const L of LS) {
      scs[L].controls.enabled = false;
      scs[L].controls.autoRotate = false;
    }
  }

  function select(id) {
    const d = find(id);
    if (!d) return;
    sel = d.id;
    history.replaceState(null, "", hashFor(d.id));
    ui.setSelected(sel);
    for (const L of LS) scs[L].setSelected(sel);
    if (d.id === cam && !warp) {
      openCard();
      return;
    }
    ui.hideCard(false);
    wantCard = true;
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

    const p = crossPoseAt(c, w.t);
    if (p.layer !== layer) setLayer(p.layer); // ส่งต่อ: ป้ายชื่อ/คลิก/แผงเปลี่ยนชั้น
    const u = c.duration > 0 ? w.t / c.duration : 1;
    const k = c.reduced ? (u < 0.5 ? 0 : 1) : u; // โหมด fade: ตัดมุมตอนจอมืด
    const dir = dirFrom(azAt(w, k), w.el0 + (EL - w.el0) * k);
    scs[p.layer].place(p.target, p.dist, dir);

    // ครอสเฟด: น้ำหนักของชั้นดาว (canvas บน); อีกชั้นวางท่าเดียวกันแปลงหน่วย (ทิศกล้องเดียวกัน)
    const m = mixAt(c, w.t);
    const ws = w.to === "stars" ? m : w.from === "stars" ? 1 - m : 0;
    const o = other(p.layer);
    const wo = o === "stars" ? ws : 1 - ws;
    setVis(p.layer, true);
    if (wo > 0) {
      const q = convertPose(p, p.layer, o);
      setVis(o, true);
      scs[o].place(q.target, q.dist, dir);
    } else setVis(o, false);
    scs.stars.setOpacity(ws);
    ui.setFade(c.reduced ? p.fade : 0); // ครอสเฟดจริงไม่ทำจอมืด

    // ระยะจริงระหว่างสองเป้า (ไม่ใช่ระยะที่วาด) + ส่วนที่เดินทางไปแล้ว; ชั้นดาวบอกเป็นปีแสง
    const total = dist3(realKm(find(w.srcId), clock.date), realKm(find(w.toId), clock.date));
    const name = find(w.toId)?.name ?? "Nearby stars";
    ui.setReadout(
      `${name} · ${formatDistance(total)}`,
      `${formatIn(total * crossDone(c, w.t), p.layer)} travelled`,
    );
    if (w.t >= c.duration) arrive();
  }

  function arrive() {
    const w = warp;
    const end = crossPoseAt(w.cross, w.cross.duration);
    warp = null;
    setLayer(w.to);
    showOnly(w.to);
    const sc = scs[w.to];
    sc.place(posIn(w.to, w.toId), end.dist, dirFrom(azAt(w, 1), EL));
    // สเกลยังเปลี่ยนไม่เสร็จ → เลื่อนกล้องต่อไปจนถึงระยะใหม่ (ไม่กระตุก)
    if (w.to === "solar" && w.toId !== "solar-system" && S !== scaleTo) glide = { id: w.toId, d0: end.dist, s0: S };
    const [mn, mx] = limits(w.toId);
    sc.rest(mn, mx, spinOn());
    ui.setReadout(null);
    ui.setFade(0);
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
    const r = routeId(hid, ALL);
    const { w, h } = size();
    for (const L of LS) scs[L].resize(w, h);
    if (!r) {
      // ไม่รู้จัก/ไม่มี → ภาพรวมที่ดวงอาทิตย์ (แบบเฟส 1)
      if (location.hash) history.replaceState(null, "", location.pathname + location.search);
    } else {
      sel = cam = r;
      if (r !== hid) history.replaceState(null, "", hashFor(r)); // ดาวเคราะห์ที่หายไป → ดาวแม่/ภาพรวม
    }
    const L = lay(cam);
    setLayer(L);
    showOnly(L);
    scs[L].place(posIn(L, cam), r ? arriveDist(cam) : overview(), dirFrom(r ? arriveAz(cam, AZ0) : AZ0, EL));
    if (r && r !== OVERVIEW) openCard();
    else ui.hideCard(!r);
    const [mn, mx] = limits(cam);
    scs[L].rest(mn, mx, spinOn());
    ui.setSelected(sel);
    for (const k of LS) scs[k].setSelected(sel);
    ui.setDate(clock.date);
    ui.setRate(clock.rate);
  }

  // ---- ลูปวาด ----
  let raf = 0, last = 0, lastRow = 0, onScreen = true;
  function frame(now) {
    raf = 0;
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
    const gx = (ins.l - ins.r) / 2, gy = (ins.t - ins.b) / 2;
    const k = reduced ? 1 : Math.min(1, dt * 5 || 1); // ลดการเคลื่อนไหว = ขยับทันที
    shift.x += (gx - shift.x) * k;
    shift.y += (gy - shift.y) * k;
    if (Math.abs(gx - shift.x) < 0.5) shift.x = gx;
    if (Math.abs(gy - shift.y) < 0.5) shift.y = gy;
    for (const L of LS) scs[L].setShift(shift.x, shift.y);

    for (const L of LS) scs[L].render(); // ชั้นที่ซ่อนไม่วาด
    const { w, h } = act().size;
    lbls[layer].update(act().project, sel, w, h);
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
  }

  // ---- อินพุต (ทั้งสอง canvas; ชั้นที่ไม่ใช้งานมี pointer-events: none) ----
  let down = null;
  const onDown = (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; };
  const onUp = (e) => {
    if (!down) return;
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
    const r = routeId(parseHash(location.hash), ALL);
    if (r && r !== OVERVIEW) {
      select(r);
      return;
    }
    // ไม่รู้จัก → ภาพรวมระบบสุริยะ; ภาพรวมชั้นดาว / ดาวเคราะห์ที่ไม่มีโฮสต์ → ภาพรวมชั้นดาว
    if (r) history.replaceState(null, "", hashFor(OVERVIEW));
    sel = r ?? "sun";
    wantCard = false;
    ui.setSelected(sel);
    for (const L of LS) scs[L].setSelected(sel);
    ui.hideCard(!r);
    if (r) goTo(OVERVIEW, starsOv());
    else goTo("sun", overview());
  };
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
  addEventListener("keydown", onKey);
  addEventListener("hashchange", onHash);
  document.addEventListener("visibilitychange", onVis);
  mqMotion.addEventListener?.("change", onMotion);

  let ovDist = overview(), sovDist = starsOv(); // ระยะภาพรวมล่าสุด
  const ro = new ResizeObserver(() => {
    const { w, h } = size();
    // กล้องพักที่ภาพรวม (ก่อน resize) หรือไม่
    const atOv = atSolarOv(ovDist);
    const atSOv = !warp && layer === "stars" && cam === OVERVIEW && Math.abs(starsSc.pose().dist / sovDist - 1) < 0.01;
    for (const L of LS) scs[L].resize(w, h);
    for (const L of LS) lbls[L].measure();
    if (!warp) {
      // ขอบเขตซูมใหม่ + ภาพรวมพอดีจอใหม่ (เช่น หมุนจอมือถือ)
      setLimits();
      if (atOv || atSOv) {
        const p = act().pose();
        act().place(p.target, atOv ? overview() : starsOv(), p.dir);
      }
    }
    ovDist = overview();
    sovDist = starsOv();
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
    removeEventListener("keydown", onKey);
    removeEventListener("hashchange", onHash);
    document.removeEventListener("visibilitychange", onVis);
    mqMotion.removeEventListener?.("change", onMotion);
    for (const L of LS) {
      lbls[L].destroy();
      scs[L].dispose();
    }
    ui.destroy();
  }
  return { destroy };
}
