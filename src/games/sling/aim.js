// การเล็งของเกมเหวี่ยงยาน (ใช้ทั้งหน้าเกมและช่องลองยิงหน้าแรก)
// ดึงกลับแล้วปล่อย = ยิง, ปุ่มลูกศรเล็ง/ปรับกำลัง, เว้นวรรค = ยิง
const PULL = 300; // ลากไกลเท่านี้ = กำลังเต็ม (หน่วยของฉาก)
const DEAD = 12; // ลากสั้นกว่านี้ยังไม่นับ
const clamp01 = (x) => Math.min(1, Math.max(0, x));

// ระยะลาก (หน่วยของฉาก) → การเล็ง หรือ null ถ้าสั้นไป
export function aimFrom(dx, dy) {
  const d = Math.hypot(dx, dy);
  return d > DEAD ? { a: Math.atan2(dy, dx), p: clamp01((d - DEAD) / PULL) } : null;
}

// s = สถานะเกม { mode, aim, pulling } คืน { cancel } ไว้ยกเลิกการลากที่ค้างอยู่
export function bindAim(canvas, toWorld, s, fire) {
  let drag = null, finger = 0;
  const cancel = () => { drag = null; s.pulling = false; };
  const at = (e) => { const b = canvas.getBoundingClientRect(); return toWorld(e.clientX - b.left, e.clientY - b.top); };

  canvas.addEventListener("pointerdown", (e) => {
    if (drag || s.mode !== "aim" || e.button !== 0) return;
    drag = at(e);
    finger = e.pointerId; // นิ้วที่สองไม่เกี่ยว
    try { canvas.setPointerCapture(e.pointerId); } catch { /* นิ้วยกไปแล้ว */ }
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== finger) return;
    const [x, y] = at(e), aim = aimFrom(drag[0] - x, drag[1] - y);
    s.pulling = Boolean(aim);
    if (aim) s.aim = aim;
  });
  canvas.addEventListener("pointerup", (e) => {
    if (e.pointerId !== finger) return;
    const go = drag && s.pulling;
    cancel();
    if (go) fire();
  });
  canvas.addEventListener("pointercancel", (e) => { if (e.pointerId === finger) cancel(); });

  const KEYS = {
    ArrowLeft: (k) => { s.aim.a -= 0.0175 * k; },
    ArrowRight: (k) => { s.aim.a += 0.0175 * k; },
    ArrowUp: (k) => { s.aim.p = clamp01(s.aim.p + 0.02 * k); },
    ArrowDown: (k) => { s.aim.p = clamp01(s.aim.p - 0.02 * k); },
    " ": fire,
    Enter: fire,
  };
  canvas.addEventListener("keydown", (e) => {
    if (!Object.hasOwn(KEYS, e.key)) return;
    e.preventDefault();
    if (e.repeat && KEYS[e.key] === fire) return; // กดค้างไม่ยิงซ้ำ
    if (s.mode === "aim") KEYS[e.key](e.shiftKey ? 0.2 : 1);
  });
  return { cancel };
}
