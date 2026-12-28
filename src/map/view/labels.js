// ป้ายชื่อ HTML ที่ตามวัตถุบนจอทุกเฟรม; ซ่อนตัวที่ทับกันตามลำดับความสำคัญ
import { declutter, labelPriority, labelSpots } from "../declutter.js";
import { el } from "./ui.js";

// พื้นที่แตะของป้ายที่อยู่ชิดกันซ้อนกันบนจอสัมผัส → ใช้ป้ายที่กรอบตัวอักษรใกล้นิ้วที่สุด (boxes = [{ id, x, y, w, h }])
export function nearestLabel(boxes, x, y) {
  let best = null, bd = Infinity;
  for (const b of boxes) {
    const d = Math.hypot(Math.max(b.x - x, 0, x - b.x - b.w), Math.max(b.y - y, 0, y - b.y - b.h));
    if (d < bd) { bd = d; best = b.id; }
  }
  return best;
}

// dests = จุดหมายของชั้นนี้ (หนึ่งชุดป้ายต่อหนึ่งชั้น); diag = ลองวางป้ายมุมทแยงด้วย
// extra(id) = จุดหมายที่ไม่มีป้ายประจำ (ดาวแคตตาล็อก): สร้างป้ายให้เฉพาะตอนถูกเลือก
export function createLabels(layer, dests, onPick, diag = false, extra = () => null) {
  const parents = new Map(dests.filter((d) => d.kind === "moon" && d.parent).map((d) => [d.id, d.parent]));
  const tapped = (e, id) => {
    if (!e.detail) return id; // กดจากคีย์บอร์ด/โปรแกรมอ่านจอ: ไม่มีตำแหน่ง
    const boxes = items.filter((it) => it.node.tagName === "BUTTON" && !it.node.classList.contains("off")).map((it) => {
      const r = it.node.getBoundingClientRect();
      return { id: it.id, x: r.left, y: r.top, w: r.width, h: r.height };
    });
    return nearestLabel(boxes, e.clientX, e.clientY) ?? id;
  };
  const make = (d) => {
    const cls = `m-label k-${d.kind}`;
    const node = d.kind === "ring" ? el("span", { class: cls, "aria-hidden": "true" }, d.name) : el( // วงระยะ = ข้อความ กดไม่ได้
      "button",
      { type: "button", class: `${cls}${d.you ? " you" : ""}`, tabindex: "-1", "data-id": d.id, onclick: (e) => onPick(tapped(e, d.id)) },
      d.label ?? d.name,
    );
    layer.append(node);
    // แขนกังหัน (ไม่มีวงแหวน) อยู่ห่างจุดกว่า: ไม่ชิดป้าย "You are here" ที่จุดเกือบเดียวกัน
    return { id: d.id, cat: d.kind === "catalog" || d.kind === "ring" || d.kind === "dwarfgal", pri: labelPriority(d), node, w: 0, h: 0, gap: d.kind === "arm" ? 12 : 6 };
  };
  const items = dests.map(make);
  // เพิ่มป้ายประจำทีหลัง (แคตตาล็อกโหลดเสร็จ)
  const add = (ds) => {
    for (const d of ds) if (!items.some((it) => it.id === d.id)) items.push(make(d));
    measure();
  };
  // ป้ายชั่วคราวของดาวที่เลือก: มีได้ครั้งละหนึ่ง
  let temp = null;
  const pin = (id) => {
    if (temp?.id === id) return;
    if (temp) { temp.node.remove(); items.splice(items.indexOf(temp), 1); temp = null; }
    const d = items.some((it) => it.id === id) ? null : extra(id);
    if (!d) return;
    temp = make(d);
    items.push(temp);
    temp.w = temp.node.offsetWidth; temp.h = temp.node.offsetHeight;
  };

  // วัดขนาดใหม่เมื่อฟอนต์โหลด/จอเปลี่ยน
  const measure = () => {
    for (const it of items) { it.w = it.node.offsetWidth; it.h = it.node.offsetHeight; }
  };
  let gone = false;
  document.fonts?.ready.then(() => { if (!gone) measure(); });

  // project(id) → { x, y, r, front }; W, H = ขนาดจอ; hud = กรอบแผง/ปุ่มบนจอที่ห้ามวางป้ายทับ
  function update(project, selId, W, H, hud = []) {
    pin(selId);
    if (!items[0].w) measure();
    const ps = items.map((it) => project(it.id));
    // จุดของดาวเป็นที่ห้ามวางป้ายทับ (ยกเว้นจุดแคตตาล็อก: เล็กและเยอะ ไม่ควรดันป้ายหลักหาย)
    const blocks = ps
      .filter((p, i) => p.front && !items[i].cat)
      .map((p) => {
        const d = Math.max(p.r, 3) + 1;
        return { x: p.x - d, y: p.y - d, w: 2 * d, h: 2 * d };
      });
    // บริวารชิดดาวแม่บนจอ (มองจากไกล) → ไม่ต้องมีป้ายแยก
    const at = (id) => ps[items.findIndex((it) => it.id === id)];
    const near = (id) => {
      const par = parents.get(id), a = par && at(par), b = at(id);
      return !!(a && b && Math.hypot(a.x - b.x, a.y - b.y) < 24);
    };
    const boxes = items.map((it, i) => {
      const p = ps[i];
      const show = p.front && p.x > -40 && p.x < W + 40 && p.y > -40 && p.y < H + 40 &&
        !(parents.has(it.id) && selId !== it.id && near(it.id));
      return { id: it.id, spots: labelSpots(p.x, p.y, p.r, it.w, it.h, it.gap, diag), w: it.w, h: it.h, pri: it.pri, show };
    });
    const vis = declutter(boxes, selId, W, H, hud.length ? [...blocks, ...hud] : blocks);
    items.forEach((it) => {
      const at = vis.get(it.id);
      if (at) it.node.style.transform = `translate(${Math.round(at.x)}px, ${Math.round(at.y)}px)`;
      it.node.classList.toggle("off", !at);
      it.node.classList.toggle("sel", it.id === selId);
    });
  }

  return { update, measure, add, destroy: () => { gone = true; items.forEach((it) => it.node.remove()); } };
}
