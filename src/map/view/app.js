// ต่อทุกส่วนเข้าด้วยกัน: ตรวจ GPU, ฉาก, UI, warp, นาฬิกา, ลิงก์ #/map/<id>, ลูปวาด
import sbdb from "../../data/sbdb.json";
import { findDestination } from "../search.js";
import { VISITORS } from "../data/visitors.js";
import { planWarp, poseAt, skipWarp } from "../warp.js";
import { createClock, tick, setRate, toNow, replay } from "../clock.js";
// "?map" = สำเนาแยกในชังก์แผนที่ (ไม่ให้ quality.js แยกชังก์ แล้วบันเดิล Hero เปลี่ยน)
import { isSoftwareGpu } from "../../lib/quality.js?map";
import { AU_KM, formatDistance } from "../units.js";
import { arrivalDist, bodyPos, scaleStep, zoomLimits } from "../bodies.js";
import { dirFrom, azEl, overviewDist, dist3, moonSideAz, litAz } from "../frame.js";
import { cardInfo, distRow } from "../card.js";
import { parseHash, hashFor } from "../route.js";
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
    import("./scene.js")
      .then(({ createScene }) => {
        if (dead) return;
        try {
          impl = run(root, createScene, fallback);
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

function run(root, createScene, onLost) {
  const mqMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let reduced = mqMotion.matches;
  let clock = createClock(new Date());

  const ui = buildUi(root, {
    onSelect: select, onSkip: skip, onInfo: openCard, onClose: closeCard,
    onRate: (r) => { clock = setRate(clock, r); ui.setRate(clock.rate); },
    onNow: () => setClock(toNow(clock, new Date())),
    onReplay: startReplay,
    onScale: toggleScale,
  });
  const sc = createScene(ui.canvas, { date: clock.date });
  const labels = createLabels(ui.labels, select);

  // สเกล: S = ค่าปัจจุบัน (0..1), scaleTo = เป้า; ?scale=true = เริ่มที่สเกลจริง
  let scaleTo = new URLSearchParams(location.search).get("scale") === "true" ? 1 : 0;
  let S = scaleTo;
  let glide = null; // { id, d0, s0 } เลื่อนกล้องไประยะถึงใหม่ตอนสลับสเกล
  if (S) { sc.setScale(S); ui.setTrue(true); }

  let sel = "sun"; // วัตถุของการ์ด
  let cam = "sun"; // วัตถุที่กล้องเล็ง
  let warp = null; // { plan, t, fromId, srcId, toId, az, el0 }
  let wantCard = false; // เปิดการ์ดเมื่อถึง
  const shift = { x: 0, y: 0 };
  let dead = false;

  const size = () => ({ w: ui.stage.clientWidth || 1, h: ui.stage.clientHeight || 1 });
  // ภาพรวมทั้งระบบ พอดีกับพื้นที่ที่แผงไม่บัง
  const overview = () => {
    const { w, h } = size();
    return overviewDist(SYS_R, sc.fov, w, h, ui.insets);
  };
  // ขอบเขตซูมตามสเกล (กฎอยู่ใน bodies.js)
  const limits = (id) => zoomLimits(findDestination(id), S, overview());
  const setLimits = () => {
    const [mn, mx] = limits(cam);
    sc.controls.minDistance = mn;
    sc.controls.maxDistance = mx;
  };
  const spinOn = () => !reduced && !warp;

  function setClock(c) {
    clock = c;
    sc.setDate(clock.date);
    ui.setDate(clock.date);
    ui.setRate(clock.rate);
    if (ui.cardOpen) ui.setCardRow(distRow(findDestination(sel), clock.date));
  }

  // ---- การ์ด ----
  function openCard() {
    ui.showCard(cardInfo(findDestination(sel), clock.date, sbdb, !!scaleTo));
  }
  function closeCard() {
    ui.hideCard(true);
  }

  // ---- warp ----
  // มุม az ที่ถึงโลกแล้วเห็นดวงจันทร์อยู่ข้าง ๆ
  function earthAz() {
    const e = sc.pos("earth"), m = sc.pos("moon");
    const { w, h } = size();
    const off = { x: m.x - e.x, y: m.y - e.y, z: m.z - e.z };
    const el = Math.hypot(e.x, e.z) || 1;
    const sun = { x: -e.x / el, z: -e.z / el }; // ทิศโลก→ดวงอาทิตย์
    return moonSideAz(off, arrivalDist(findDestination("earth"), S), w / h, sc.fov, EL, sun);
  }
  // มุม az ตอนถึง: โลก = เห็นดวงจันทร์, ดาวเคราะห์อื่น = ฝั่งกลางวัน
  function arriveAz(id, az) {
    if (id === "earth") return earthAz();
    return findDestination(id).kind === "planet" ? litAz(sc.pos(id), az) : az;
  }
  // มุม az ระหว่าง warp: หมุนทางสั้นจาก az ไป az1 ตาม k (0..1)
  const azAt = (w, k) => {
    const d = ((((w.az1 - w.az + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
    return w.az + d * k;
  };

  // fit = ระยะปลายทางคือระยะถึงตามสเกล (อัปเดตได้ถ้าสลับสเกลกลางทาง)
  function goTo(id, dist, fit = false) {
    glide = null;
    const p = sc.pose();
    const { az, el } = azEl(p.dir);
    warp = {
      plan: planWarp({ target: p.target, dist: p.dist }, { target: sc.pos(id), dist }, { reduced }),
      t: 0,
      fromId: warp ? null : cam, // เริ่มใหม่กลางทาง = เริ่มจากท่าปัจจุบัน
      srcId: cam, // ใช้คำนวณระยะจริงบนตัวบอกระยะ
      toId: id, az, el0: el, fit,
      az1: fit ? arriveAz(id, az) : az,
    };
    cam = id;
    sc.controls.enabled = false;
    sc.controls.autoRotate = false;
  }

  function select(id) {
    const d = findDestination(id);
    if (!d) return;
    sel = d.id;
    history.replaceState(null, "", hashFor(d.id));
    ui.setSelected(sel);
    sc.setSelected(sel);
    if (d.id === cam && !warp) {
      openCard();
      return;
    }
    ui.hideCard(false);
    wantCard = true;
    goTo(d.id, arrivalDist(d, S), true);
  }

  function startReplay(id) {
    const v = VISITORS.find((x) => x.id === id);
    if (!v) return;
    setClock(replay(clock, v));
    goTo("sun", REPLAY_DIST); // มองจากดวงอาทิตย์ให้เห็นวัตถุโค้งผ่าน; การ์ดยังเปิดอยู่
  }

  function stepWarp(dt) {
    const w = warp;
    const pl = w.plan;
    w.t = Math.min(pl.duration, w.t + dt);
    // เป้าเคลื่อนตามเวลา → อัปเดตปลายทาง (และต้นทางถ้าเป็นวัตถุ)
    pl.to.target = sc.pos(w.toId);
    if (w.fromId) pl.from.target = sc.pos(w.fromId);
    if (w.fit) pl.to.dist = arrivalDist(findDestination(w.toId), S);
    const pose = poseAt(pl, w.t);
    const u = pl.duration > 0 ? w.t / pl.duration : 1;
    const k = pl.fade ? (u < 0.5 ? 0 : 1) : u; // โหมด fade: ตัดมุมตอนจอมืด
    sc.place(pose.target, pose.dist, dirFrom(azAt(w, k), w.el0 + (EL - w.el0) * k));
    ui.setFade(pose.fade);

    // ระยะจริงระหว่างสองเป้า (ไม่ใช่ระยะที่วาด) + ส่วนที่เดินทางไปแล้ว
    const a = bodyPos(w.srcId, clock.date), b = bodyPos(w.toId, clock.date);
    const total = dist3(a, b) * AU_KM;
    const span = dist3(pl.from.target, pl.to.target);
    const f = span > 0 ? Math.min(1, dist3(pose.target, pl.from.target) / span) : 1;
    ui.setReadout(
      `${findDestination(w.toId).name} · ${formatDistance(total)}`,
      `${formatDistance(total * f)} travelled`,
    );
    if (w.t >= pl.duration) arrive();
  }

  function arrive() {
    const w = warp;
    const end = skipWarp(w.plan);
    warp = null;
    sc.place(sc.pos(w.toId), end.dist, dirFrom(azAt(w, 1), EL));
    // สเกลยังเปลี่ยนไม่เสร็จ → เลื่อนกล้องต่อไปจนถึงระยะใหม่ (ไม่กระตุก)
    if (S !== scaleTo) glide = { id: w.toId, d0: end.dist, s0: S };
    const [mn, mx] = limits(w.toId);
    sc.rest(mn, mx, spinOn());
    ui.setReadout(null);
    ui.setFade(0);
    if (wantCard) {
      wantCard = false;
      openCard();
    }
  }

  // ---- สลับสเกลจริง ----
  function toggleScale() {
    scaleTo = scaleTo ? 0 : 1;
    ui.setTrue(!!scaleTo);
    const u = new URL(location.href);
    if (scaleTo) u.searchParams.set("scale", "true");
    else u.searchParams.delete("scale");
    history.replaceState(null, "", u.pathname + u.search + u.hash);
    if (ui.cardOpen) ui.refreshCard(cardInfo(findDestination(sel), clock.date, sbdb, !!scaleTo));
    // พักอยู่ที่วัตถุ (ไม่ใช่ภาพรวม) → เลื่อนกล้องไประยะถึงใหม่พร้อมกัน
    const d = sc.pose().dist;
    const atOv = cam === "sun" && Math.abs(d / overview() - 1) < 0.01;
    glide = !warp && !atOv ? { id: cam, d0: d, s0: S } : null;
  }

  // ขยับสเกลหนึ่งเฟรม
  function stepScale(dt) {
    const s = scaleStep(S, scaleTo, dt * 1000, reduced);
    if (s === S) return;
    S = s;
    sc.setScale(S);
    if (warp) return; // warp อ่าน S เอง
    setLimits();
    if (glide) {
      const dest = findDestination(glide.id);
      const p = glide.s0 === scaleTo ? 1 : (S - glide.s0) / (scaleTo - glide.s0);
      const dist = arrivalDist(dest, S) * Math.pow(glide.d0 / arrivalDist(dest, glide.s0), 1 - p);
      const ps = sc.pose();
      sc.place(ps.target, dist, ps.dir);
      if (S === scaleTo) glide = null;
    }
  }

  // Esc / แตะตัวบอกระยะ → ถึงทันที
  function skip() {
    if (warp) arrive();
  }

  // ---- เริ่มต้นจากลิงก์ ----
  {
    const hid = parseHash(location.hash);
    const d = hid && findDestination(hid);
    const { w, h } = size();
    sc.resize(w, h);
    if (d) {
      sel = cam = d.id;
      sc.place(sc.pos(cam), arrivalDist(d, S), dirFrom(arriveAz(d.id, AZ0), EL));
      openCard();
    } else {
      // ไม่รู้จัก/ไม่มี → ภาพรวมที่ดวงอาทิตย์
      if (location.hash) history.replaceState(null, "", location.pathname + location.search);
      sc.place(sc.pos("sun"), overview(), dirFrom(AZ0, EL));
      ui.hideCard(true);
    }
    const [mn, mx] = limits(cam);
    sc.rest(mn, mx, spinOn());
    ui.setSelected(sel);
    sc.setSelected(sel);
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
      sc.setDate(clock.date);
      ui.setDate(clock.date);
      if (clock.rate !== prev.rate) ui.setRate(clock.rate);
      if (ui.cardOpen && now - lastRow > 120) {
        lastRow = now;
        ui.setCardRow(distRow(findDestination(sel), clock.date));
      }
    }
    stepScale(dt);
    if (warp) stepWarp(dt);
    else sc.follow(cam, dt);
    if (!reduced) sc.spin(dt);

    // เลื่อนภาพนุ่ม ๆ ไปกลางพื้นที่ที่แผง/การ์ดไม่บัง
    const ins = ui.insets;
    const gx = (ins.l - ins.r) / 2, gy = (ins.t - ins.b) / 2;
    const k = reduced ? 1 : Math.min(1, dt * 5 || 1); // ลดการเคลื่อนไหว = ขยับทันที
    shift.x += (gx - shift.x) * k;
    shift.y += (gy - shift.y) * k;
    if (Math.abs(gx - shift.x) < 0.5) shift.x = gx;
    if (Math.abs(gy - shift.y) < 0.5) shift.y = gy;
    sc.setShift(shift.x, shift.y);

    sc.render();
    const { w, h } = sc.size;
    labels.update(sc.project, sel, w, h);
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

  // ---- อินพุต ----
  let down = null;
  const onDown = (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; };
  const onUp = (e) => {
    if (!down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    const quick = performance.now() - down.t < 600;
    down = null;
    if (moved > 6 || !quick) return;
    const r = ui.canvas.getBoundingClientRect();
    const id = sc.pick(e.clientX - r.left, e.clientY - r.top);
    if (id) select(id);
  };
  const onHover = (e) => {
    if (e.buttons) return;
    const r = ui.canvas.getBoundingClientRect();
    ui.canvas.style.cursor = sc.pick(e.clientX - r.left, e.clientY - r.top) ? "pointer" : "grab";
  };
  const onKey = (e) => {
    if (e.key !== "Escape") return;
    if (warp) skip();
    else if (ui.cardOpen && !(e.target instanceof HTMLInputElement)) closeCard();
  };
  const onHash = () => {
    const d = findDestination(parseHash(location.hash) ?? "");
    if (d) select(d.id);
    else {
      // ลิงก์ไม่รู้จัก → ภาพรวม
      sel = "sun";
      wantCard = false;
      ui.setSelected(sel);
      sc.setSelected(sel);
      ui.hideCard(true);
      goTo("sun", overview());
    }
  };
  // หยุดหมุนอัตโนมัติขณะผู้ใช้ลาก แล้วกลับมาหมุนหลัง 3 วินาที
  let idle = 0;
  const onStart = () => { clearTimeout(idle); sc.controls.autoRotate = false; };
  const onEnd = () => { clearTimeout(idle); idle = setTimeout(() => { sc.controls.autoRotate = spinOn(); }, 3000); };
  const onVis = () => (document.hidden ? pause() : schedule());
  const onMotion = () => { reduced = mqMotion.matches; sc.controls.autoRotate = spinOn(); };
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

  ui.canvas.addEventListener("pointerdown", onDown);
  ui.canvas.addEventListener("pointerup", onUp);
  ui.canvas.addEventListener("pointermove", onHover);
  ui.canvas.addEventListener("webglcontextlost", onLostCtx);
  ui.canvas.addEventListener("webglcontextrestored", onRestoredCtx);
  sc.controls.addEventListener("start", onStart);
  sc.controls.addEventListener("end", onEnd);
  addEventListener("keydown", onKey);
  addEventListener("hashchange", onHash);
  document.addEventListener("visibilitychange", onVis);
  mqMotion.addEventListener?.("change", onMotion);

  let ovDist = overview(); // ระยะภาพรวมล่าสุด
  const ro = new ResizeObserver(() => {
    const { w, h } = size();
    // กล้องพักที่ภาพรวม (ก่อน resize) หรือไม่
    const atOv = !warp && cam === "sun" && Math.abs(sc.pose().dist / ovDist - 1) < 0.01;
    sc.resize(w, h);
    labels.measure();
    if (!warp) {
      // ขอบเขตซูมใหม่ + ภาพรวมพอดีจอใหม่ (เช่น หมุนจอมือถือ)
      setLimits();
      if (atOv) {
        const p = sc.pose();
        sc.place(p.target, overview(), p.dir);
      }
    }
    ovDist = overview();
    if (!raf) { sc.render(); }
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
    ui.canvas.removeEventListener("pointerdown", onDown);
    ui.canvas.removeEventListener("pointerup", onUp);
    ui.canvas.removeEventListener("pointermove", onHover);
    ui.canvas.removeEventListener("webglcontextlost", onLostCtx);
    ui.canvas.removeEventListener("webglcontextrestored", onRestoredCtx);
    clearTimeout(lostT);
    removeEventListener("keydown", onKey);
    removeEventListener("hashchange", onHash);
    document.removeEventListener("visibilitychange", onVis);
    mqMotion.removeEventListener?.("change", onMotion);
    labels.destroy();
    sc.dispose();
    ui.destroy();
  }
  return { destroy };
}
