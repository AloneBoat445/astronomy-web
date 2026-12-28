// แป้นพิมพ์ในเกม (จอสัมผัส): ไม่ต้องเปิดแป้นของเครื่อง จอไม่ถูกบัง และเป็นภาษาอังกฤษเสมอ
export const ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];

// box = กล่องว่างในหน้า, onKey(ตัวอักษร), onSwitch() = เปลี่ยนเป้า
export function createKeys(box, onKey, onSwitch) {
  const key = (text, name, run) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = name;
    b.textContent = text;
    b.tabIndex = -1; // คีย์บอร์ดจริงพิมพ์ตรงได้ ไม่ต้อง Tab ผ่าน 27 ปุ่ม
    // กดปุ๊บนับปั๊บ (ไม่รอยกนิ้ว) และหลายนิ้วพร้อมกันได้; กันไม่ให้แย่งโฟกัส
    b.addEventListener("pointerdown", (e) => { e.preventDefault(); b.classList.add("on"); run(); });
    for (const t of ["pointerup", "pointercancel", "pointerleave"]) b.addEventListener(t, () => b.classList.remove("on"));
    b.addEventListener("click", (e) => { if (e.detail === 0) run(); }); // โปรแกรมอ่านหน้าจอกดแบบคลิก
    return b;
  };
  box.replaceChildren(...ROWS.map((letters, i) => {
    const row = document.createElement("div");
    row.className = "row";
    row.append(...[...letters].map((ch) => key(ch, "key", () => onKey(ch))));
    if (i === 2) row.append(key("Switch", "key wide", onSwitch));
    return row;
  }));
}
