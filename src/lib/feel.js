// "ความรู้สึก" ทั้งเว็บ: ลิงก์ถูกดึงเข้าหาเมาส์ + วงคลื่นตอนคลิก (ดู MASTER.md)

// ระยะดึงของแม่เหล็ก: dx, dy = เมาส์ห่างจากกลางปุ่ม (px)
// ยิ่งใกล้ยิ่งดึงแรง สูงสุด max px, เกิน reach ไม่ดึงเลย
export function magnetOffset(dx, dy, { max = 6, reach = 80 } = {}) {
  const d = Math.hypot(dx, dy);
  if (d === 0 || d >= reach) return { x: 0, y: 0 };
  const pull = max * Math.sin((Math.PI * d) / reach); // 0 ที่กลาง, สูงสุดกลางทาง, 0 ที่ขอบ
  return { x: (dx / d) * pull, y: (dy / d) * pull };
}

// ติดตั้งบนหน้าเว็บ (เรียกครั้งเดียวจาก Base)
export function initFeel(doc = document) {
  const win = doc.defaultView;
  const reduced = win.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const fine = win.matchMedia?.("(pointer: fine)").matches;
  if (reduced) return;

  // วงคลื่น: หนึ่งวงต่อหนึ่งคลิก
  doc.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || doc.body.classList.contains("fs")) return;
    const r = doc.createElement("span");
    r.className = "ripple";
    r.style.left = `${e.clientX}px`;
    r.style.top = `${e.clientY}px`;
    r.addEventListener("animationend", () => r.remove(), { once: true });
    doc.body.append(r);
  });

  if (!fine) return; // จอสัมผัส: ไม่มีแม่เหล็ก
  for (const el of doc.querySelectorAll(".btn, .ln, [data-magnet]")) {
    el.addEventListener("pointermove", (e) => {
      const b = el.getBoundingClientRect();
      const o = magnetOffset(e.clientX - (b.left + b.width / 2), e.clientY - (b.top + b.height / 2), { max: 6, reach: Math.max(b.width, b.height) });
      el.style.translate = `${o.x.toFixed(2)}px ${o.y.toFixed(2)}px`;
    });
    el.addEventListener("pointerleave", () => { el.style.translate = ""; });
  }
}
