// เวทีของบทความแบบเลื่อน (ใช้ร่วมกันทุกเรื่อง): อ่านการเลื่อน เดินเวลา ปรับคุณภาพ มืดลงตอนจบ
// แต่ละเรื่องส่งฟังก์ชันของตัวเองมา:
//   place({ i, f })  เลื่อนไปอยู่ระหว่างตอน i กับ i+1
//   step(still)      ขยับค่าหนึ่งเฟรม คืน true ถ้ายังไม่นิ่ง
//   show(dark)       อัปเดตข้อความ/ตัวเลข
//   draw({ time, scale })  วาดภาพ
import { storyAt, veilAt } from "./scroll.js";

const FRAME = 32; // ms ต่อเฟรมตอนอยู่นิ่ง (ภาพเคลื่อนช้า ไม่ต้อง 60 fps)
const SLOW = 55; // ms เฟรมที่ถือว่าช้า
const CHECK = 40; // วัดทุกกี่เฟรม
const MIN_SCALE = 0.45;

export const prefersStill = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function createStage({ root, canvas, makeView, place, step, show, draw }) {
  const veil = root.querySelector('[data-el="veil"]');
  const chrome = root.querySelectorAll("[data-chrome]"); // ปุ่ม/แผงตัวเลขที่ซ่อนตอนจบ
  const stops = [...root.querySelectorAll("[data-stop]")];
  let view = makeView(canvas);
  let still = prefersStill() || Boolean(view?.slow); // ไม่ขยับเอง วาดเฉพาะตอนเลื่อน
  let scale = view?.slow ? 0.5 : Math.min(devicePixelRatio || 1, 1);
  let dark = 0, dirty = true, moving = false, then = 0, frames = 0, slowFrames = 0;
  // วาดไม่ได้ (หรือการ์ดจอหลุด) → หน้าใช้ภาพนิ่งแทน
  function setView(v) { view = v; root.classList.toggle("no-view", !v); }
  setView(view);

  function read() {
    const mids = stops.map((s) => { const b = s.getBoundingClientRect(); return b.top + scrollY + b.height / 2; });
    mids[0] = innerHeight / 2; // ตอนแรกเริ่มที่บนสุดของหน้า
    const mid = scrollY + innerHeight / 2;
    dark = veilAt(mid, mids.at(-1), innerHeight);
    place(storyAt(mid, mids));
    dirty = true;
  }

  // ช้าต่อเนื่อง → ลดความละเอียด ต่ำสุดแล้วยังช้า → หยุดภาพเคลื่อนไหวเอง
  function measure(dt) {
    if (still || dt > 500) return;
    slowFrames += dt > SLOW;
    if (++frames < CHECK) return;
    if (slowFrames > CHECK / 2) { if (scale > MIN_SCALE) scale *= 0.75; else still = true; }
    frames = slowFrames = 0;
  }

  function loop(now) {
    requestAnimationFrame(loop);
    if (document.hidden || (dark >= 1 && !dirty && !moving)) return;
    if (!dirty && !moving && (still || now - then < FRAME)) return;
    const dt = now - then;
    then = now;
    dirty = false;
    moving = step(still);
    show(dark);
    const over = dark > 0.98;
    veil.style.opacity = dark;
    for (const el of chrome) el.hidden = over;
    canvas.style.visibility = veil.style.visibility = over ? "hidden" : "";
    if (!view || over) return;
    draw(view, { time: still ? 40 : 40 + now / 1000, scale });
    measure(dt);
  }

  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); setView(null); });
  canvas.addEventListener("webglcontextrestored", () => { setView(makeView(canvas)); dirty = true; });
  addEventListener("scroll", read, { passive: true });
  addEventListener("resize", read);

  return {
    start() { read(); step(true); requestAnimationFrame(loop); },
    refresh() { dirty = true; },
    get ok() { return Boolean(view); },
  };
}

export const toTop = () => scrollTo({ top: 0, behavior: prefersStill() ? "auto" : "smooth" });

// ปุ่มเลือก (เช่นขนาดหลุมดำ มวลดาว): กดแล้วเรียก pick(id)
export function choices(root, pick) {
  const buttons = [...root.querySelectorAll("[data-pick]")];
  for (const b of buttons) b.addEventListener("click", () => pick(b.dataset.pick));
  return (id) => buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.pick === id)));
}

// เขียนข้อความเฉพาะเมื่อเปลี่ยนจริง (เรียกทุกเฟรมได้)
export function put(el, text) {
  if (el.textContent !== text) el.textContent = text;
}

// ใส่ข้อความลงช่อง data-v
export function fill(root, words) {
  for (const n of root.querySelectorAll("[data-v]")) n.textContent = words[n.dataset.v] ?? "";
}
