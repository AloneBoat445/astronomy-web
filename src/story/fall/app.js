// ต่อหน้าบทความเข้ากับการเลื่อน ปุ่ม และภาพ
import { storyAt, mixLog, veilAt } from "../scroll.js";
import { createFallView } from "./view.js";
import { tideG } from "./physics.js";
import { HOLES, START_R, readout, storyText, signalText, bodyPull } from "./text.js";

const FRAME = 32; // ms ต่อเฟรมตอนอยู่นิ่ง (จานหมุนช้า ไม่ต้อง 60 fps)
const SLOW = 55; // ms เฟรมที่ถือว่าช้า

export function initFall(root) {
  const $ = (name) => root.querySelector(`[data-el="${name}"]`);
  const canvas = $("canvas"), veil = $("veil"), body = $("body"), msg = $("msg"), torn = $("torn");
  const hud = $("hud"), tools = $("tools"), back = $("back");
  const stops = [...root.querySelectorAll("[data-r]")];
  const radii = stops.map((s) => Number(s.dataset.r));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  let view = createFallView(canvas);
  let still = reduced || Boolean(view?.slow); // ไม่ขยับเอง วาดเฉพาะตอนเลื่อน
  let scale = view?.slow ? 0.5 : Math.min(devicePixelRatio || 1, 1);
  root.classList.toggle("no-view", !view);

  let hole = "sgr", target = START_R, r = START_R, dark = 0;
  let yaw = 0, pitch = 0, yawTo = 0, pitchTo = 0, drag = null;
  let dirty = true, then = 0, frames = 0, slowFrames = 0, msgTimer = 0, sentAt = 0;

  function showNumbers() {
    const { mass } = HOLES[hole];
    for (const [k, v] of Object.entries(readout(r, mass))) $(k).textContent = v;
    const pull = bodyPull(tideG(r, mass));
    body.style.opacity = pull * (1 - dark);
    body.style.transform = `scale(${1 - 0.45 * pull}, ${1 + 1.6 * pull * pull})`;
    if (sentAt && Math.abs(Math.log(r / sentAt)) > 0.4) { msg.hidden = true; sentAt = 0; } // ตกต่อไปแล้ว ข้อความเก่าไม่จริง
    torn.hidden = !(hole === "star" && r < START_R * 0.9 && dark < 0.5);
    veil.style.opacity = dark;
    const over = dark > 0.98;
    hud.hidden = tools.hidden = over;
    canvas.style.visibility = veil.style.visibility = over ? "hidden" : "";
  }

  function pickHole(id) {
    hole = id;
    const words = storyText(id);
    for (const n of root.querySelectorAll("[data-v]")) n.textContent = words[n.dataset.v];
    for (const b of root.querySelectorAll("[data-hole]")) b.setAttribute("aria-pressed", String(b.dataset.hole === id));
    dirty = true;
  }

  function onScroll() {
    const mids = stops.map((s) => { const b = s.getBoundingClientRect(); return b.top + scrollY + b.height / 2; });
    mids[0] = innerHeight / 2; // ตอนแรกเริ่มที่บนสุดของหน้า
    const mid = scrollY + innerHeight / 2;
    const { i, f } = storyAt(mid, mids);
    target = mixLog(radii[i], radii[i + 1], f);
    dark = veilAt(mid, mids.at(-1), innerHeight);
    dirty = true;
  }

  function loop(now) {
    requestAnimationFrame(loop);
    if (document.hidden || (dark >= 1 && !dirty)) return;
    const turning = Math.abs(yawTo - yaw) + Math.abs(pitchTo - pitch) > 0.002;
    const moving = r !== target || turning;
    if (!dirty && !moving && (still || now - then < FRAME)) return;
    const dt = now - then;
    then = now;
    // ตามการเลื่อนแบบมีน้ำหนักเล็กน้อย
    r = still || Math.abs(Math.log(target / r)) < 0.002 ? target : mixLog(r, target, 0.14);
    yaw += (yawTo - yaw) * (still ? 1 : 0.12);
    pitch += (pitchTo - pitch) * (still ? 1 : 0.12);
    dirty = false;
    showNumbers();
    if (!view || dark >= 1) return;
    view.draw({ r, yaw, pitch, scale, time: still ? 40 : 40 + now / 1000 });
    // ช้าต่อเนื่อง → ลดความละเอียด ถ้าต่ำสุดแล้วยังช้า → หยุดภาพเคลื่อนไหวเอง
    if (still || dt > 500) return;
    slowFrames += dt > SLOW;
    if (++frames < 40) return;
    if (slowFrames > 20) { if (scale > 0.45) scale *= 0.75; else still = true; }
    frames = slowFrames = 0;
  }

  for (const b of root.querySelectorAll("[data-hole]")) b.addEventListener("click", () => pickHole(b.dataset.hole));
  back.addEventListener("click", () => {
    const on = back.getAttribute("aria-pressed") !== "true";
    back.setAttribute("aria-pressed", String(on));
    yawTo = on ? Math.PI : 0;
    pitchTo = 0;
    dirty = true;
  });
  $("signal").addEventListener("click", () => {
    msg.textContent = signalText(r);
    msg.hidden = false;
    sentAt = r;
    clearTimeout(msgTimer);
    msgTimer = setTimeout(() => (msg.hidden = true), 5000);
  });
  $("again").addEventListener("click", () => scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" }));

  // ลากเพื่อมองรอบ ๆ (นิ้ว: ซ้ายขวาเท่านั้น ขึ้นลงคือเลื่อนหน้า)
  root.addEventListener("pointerdown", (e) => { if (e.isPrimary && !e.target.closest(".box, button, a, .end")) drag = [e.clientX, e.clientY]; });
  addEventListener("pointermove", (e) => {
    if (!drag) return;
    yawTo -= (e.clientX - drag[0]) * 0.005;
    if (e.pointerType === "mouse") pitchTo = Math.max(-1.2, Math.min(1.2, pitchTo + (e.clientY - drag[1]) * 0.004));
    drag = [e.clientX, e.clientY];
    dirty = true;
  });
  for (const t of ["pointerup", "pointercancel"]) addEventListener(t, () => (drag = null));

  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); view = null; });
  canvas.addEventListener("webglcontextrestored", () => { view = createFallView(canvas); dirty = true; });
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll);

  pickHole(hole);
  onScroll();
  r = target;
  requestAnimationFrame(loop);
  if (globalThis.__STORY_TEST__) globalThis.__story = { get r() { return r; }, get target() { return target; }, get ok() { return Boolean(view); } };
}
