// ส่วน UI แบบ HTML ทับฉาก 3D: แผงจุดหมาย + ค้นหา, การ์ด, แถบเวลา, ตัวบอกระยะตอน warp, แถบสเกล
// ไม่มีคณิต — รับค่าที่คำนวณแล้วจากโมดูลล้วน
import { ALL, searchDestinations } from "../search.js";
import { RATES, RATE_LABELS } from "../clock.js";
import { fmtDate } from "../card.js";

// สร้าง element แบบสั้น (ใช้ textContent เสมอ ไม่ใช้ innerHTML)
export function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === "class") n.className = v;
    else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else if (k === "hidden") n.hidden = true;
    else n.setAttribute(k, v === true ? "" : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) n.append(c);
  return n;
}

// เวลาเลื่อนการ์ดออก (ms): ผู้ใช้ที่ลดการเคลื่อนไหว = ปิดทันที
export function cardCloseMs(reduced) {
  return reduced ? 0 : 180;
}

export const GROUPS = [
  ["star", "Star"],
  ["planet", "Planets"],
  ["moon", "Moon"],
  ["visitor", "Interstellar visitors"],
  ["stars", "Nearby stars"], // ทั้งชั้นดาวใกล้: ระบบเรียงตามระยะ ดาวเคราะห์ย่อหน้าใต้ดาวแม่
  ["galaxy", "Milky Way"], // ทั้งชั้น Milky Way ตามลำดับข้อมูล
];

// กลุ่มทั้งชั้น (เลือกด้วย layer ไม่ใช่ kind)
const WHOLE = new Set(["stars", "galaxy"]);

// ลำดับกลุ่มที่แผงเลื่อนไปเมื่อเปลี่ยนชั้น: ชั้นดาว/Milky Way = กลุ่มของชั้น, ชั้นสุริยะ = บนสุด
export function layerGroup(layer) {
  const i = WHOLE.has(layer) ? GROUPS.findIndex(([key]) => key === layer) : -1;
  return Math.max(0, i);
}

// กลุ่มของรายการ: [{ title, items: [{ id, name, sub }] }]
export function listGroups(dests) {
  return GROUPS.map(([key, title]) => ({
    title,
    items: dests
      .filter((d) => (WHOLE.has(d.layer) ? key === d.layer : d.kind === key))
      .map((d) => ({ id: d.id, name: d.name, sub: d.kind === "exoplanet" })),
  }));
}

// การ์ดข้อมูล (ใช้ทั้งโหมด 3D และโหมดรายการ)
export function renderCard(info, { onClose, onReplay } = {}) {
  const rowEls = {};
  const rows = info.rows.map((r) => {
    const dd = el("dd", {}, r.value, r.note ? el("small", {}, ` ${r.note}`) : null);
    rowEls[r.key] = dd;
    return el("div", { class: r.pending ? "m-row pending" : "m-row" }, el("dt", {}, r.label), dd);
  });
  const node = el(
    "section",
    { class: "m-card", "aria-label": `About ${info.name}` },
    el(
      "header",
      { class: "m-ch" },
      el("div", {}, el("p", { class: "m-type" }, info.type), el("h2", { class: "m-name" }, info.name)),
      onClose ? el("button", { class: "m-x", type: "button", "aria-label": "Close card", onclick: onClose }, "×") : null,
    ),
    el("dl", { class: "m-rows" }, rows),
    info.note ? el("p", { class: "m-cnote" }, info.note) : null,
    el("ul", { class: "m-facts" }, info.facts.map((f) => el("li", {}, f))),
    info.replay && onReplay || info.readMore
      ? el(
          "div",
          { class: "m-actions" },
          info.replay && onReplay
            ? el("button", { class: "m-btn", type: "button", onclick: () => onReplay(info.id) }, "Replay flyby")
            : null,
          info.readMore ? el("a", { class: "m-btn ghost", href: info.readMore }, "Read more") : null,
        )
      : null,
    el(
      "div",
      { class: "m-src" },
      el("p", {}, "Sources"),
      el("ul", {}, info.sources.map((s) => el("li", {}, el("a", { href: s.url, target: "_blank", rel: "noopener" }, s.label)))),
    ),
  );
  // อัปเดตเฉพาะแถวระยะ (ไม่วาดการ์ดใหม่ทั้งใบ)
  const setRow = (r) => {
    const dd = rowEls[r.key];
    if (!dd) return;
    dd.replaceChildren(r.value, r.note ? el("small", {}, ` ${r.note}`) : "");
  };
  return { node, setRow };
}

// แถบสเกล: ชั้นละปุ่ม (ชื่อ + ขนาดชั้นเป็นเมตร ค่าคงที่) เรียงจากในไปนอก
export const SCALE = [
  ["solar", "Solar System", "10¹³ m"],
  ["stars", "Nearby stars", "10¹⁸ m"],
  ["galaxy", "Milky Way", "10²¹ m"],
];

// แถบสเกล: กด = ไปภาพรวมของชั้นนั้น (onLayer); ชั้นปัจจุบันมี aria-current สี --blue
export function scaleBar(onLayer) {
  const btns = new Map();
  const kids = SCALE.flatMap(([id, name, pow], i) => {
    const b = el(
      "button",
      { type: "button", class: "m-lv", "data-layer": id, onclick: () => onLayer(id) },
      el("span", { class: "m-lvn" }, name),
      el("span", { class: "m-lvp" }, pow),
    );
    btns.set(id, b);
    return i ? [el("span", { class: "m-lvs", "aria-hidden": "true" }, "›"), b] : [b];
  });
  const node = el("nav", { class: "m-bar", "aria-label": "Scale" }, kids);
  function set(layer) {
    for (const [k, b] of btns) {
      if (k === layer) b.setAttribute("aria-current", "true");
      else b.removeAttribute("aria-current");
    }
  }
  return { node, set };
}

// รายการจุดหมายแยกกลุ่ม: คืน { node, filter(q), setSelected(id), showGroup(i) }
export function destList(onPick) {
  const btns = new Map();
  const groups = listGroups(ALL).map(({ title, items }) => {
    const ul = el(
      "ul",
      {},
      items.map((d) => {
        const b = el("button", { type: "button", class: d.sub ? "m-item m-sub" : "m-item", "data-id": d.id, onclick: () => onPick(d.id) }, d.name);
        btns.set(d.id, b);
        return el("li", {}, b);
      }),
    );
    return { node: el("div", { class: "m-group" }, el("h3", {}, title), ul), items };
  });
  const none = el("p", { class: "m-none", hidden: true }, "No matches");
  const node = el("div", { class: "m-list" }, groups.map((g) => g.node), none);

  function filter(q) {
    const hits = searchDestinations(q, ALL);
    const set = new Set(hits.map((d) => d.id));
    for (const [id, b] of btns) b.parentElement.hidden = !set.has(id);
    for (const g of groups) g.node.hidden = !g.items.some((d) => set.has(d.id));
    none.hidden = hits.length > 0;
    return hits;
  }
  function setSelected(id) {
    for (const [k, b] of btns) b.setAttribute("aria-current", k === id ? "true" : "false");
  }
  // เลื่อนรายการให้หัวกลุ่มที่ i อยู่บนสุด (ไม่เปลี่ยนลำดับกลุ่ม)
  function showGroup(i) {
    const g = groups[i]?.node;
    if (g) node.scrollTop += g.getBoundingClientRect().top - node.getBoundingClientRect().top;
  }
  return { node, filter, setSelected, showGroup };
}

export function buildUi(root, h) {
  // สาม canvas ซ้อนกันตาม ORDER: ชั้นสุริยะ (ล่าง) → ดาวใกล้ → Milky Way (บน); ชั้นบนปรับความทึบตอนครอสเฟด
  const canvas = el("canvas", { class: "m-canvas", "aria-label": "3D map of the Solar System. Use the destination list to travel." });
  const canvas2 = el("canvas", { class: "m-canvas", "aria-label": "3D map of nearby stars. Use the destination list to travel." });
  const canvas3 = el("canvas", { class: "m-canvas", "aria-label": "3D map of the Milky Way. Use the destination list to travel." });
  const labels = el("div", { class: "m-labels" });
  const labels2 = el("div", { class: "m-labels", hidden: true });
  const labels3 = el("div", { class: "m-labels", hidden: true });
  // canvas ที่สี่: หลุมดำ Sagittarius A* ซ้อนบน Milky Way (รับอินพุตเฉพาะตอนเปิด: .m-bh.on)
  const canvas4 = el("canvas", { class: "m-canvas m-bh", "aria-label": "Ray-traced view of the black hole Sagittarius A*. Scroll or pinch to zoom, drag to look around." });
  canvas4.style.opacity = "0"; // ซ่อนจนกว่าหลุมดำจะเฟดเข้า (view ตั้งค่าเองหลังสร้าง)
  canvas4.style.visibility = "hidden";
  const labels4 = el("div", { class: "m-labels", "aria-hidden": "true", hidden: true });
  const fade = el("div", { class: "m-fade", "aria-hidden": "true" });
  const stage = el("div", { class: "m-stage" }, canvas, canvas2, canvas3, canvas4, labels, labels2, labels3, labels4, fade);

  // ตัวบอกระยะตอน warp (แตะ = ข้าม)
  const readMain = el("span", { class: "m-rmain" });
  const readSub = el("span", { class: "m-rsub", "aria-hidden": "true" }); // เปลี่ยนทุกเฟรม ห้ามอ่านออกเสียง
  const readSkip = el("span", { class: "m-rskip" }, "Skip ⏭");
  // ประกาศครั้งเดียวต่อ warp (เช่น "Travelling to Mars")
  const announce = el("span", { class: "m-sr", role: "status", "aria-live": "polite" });
  const readout = el(
    "button",
    { class: "m-read", type: "button", hidden: true, title: "Skip (Esc)", onclick: () => h.onSkip() },
    readMain, readSub, readSkip,
  );
  stage.append(announce);

  // แถบสเกล + คำใบ้ตอนซูมถึงขอบชั้น (ตัวที่เห็นไม่อ่านออกเสียง; อ่านผ่าน hintSr ครั้งเดียว)
  const bar = scaleBar((layer) => h.onLayer(layer));
  const hint = el("p", { class: "m-hint", "aria-hidden": "true" });
  const hintSr = el("span", { class: "m-sr", role: "status", "aria-live": "polite" });
  stage.append(hintSr);

  // แผงจุดหมาย + ค้นหา
  const list = destList((id) => {
    if (narrow()) setPanel(false);
    h.onSelect(id);
  });
  const search = el("input", {
    type: "search", class: "m-search", placeholder: "Search: Mars, Sirius, Proxima b…",
    "aria-label": "Search destinations", autocomplete: "off", spellcheck: "false",
  });
  const tog = el("button", { class: "m-tog", type: "button", "aria-expanded": "true", "aria-controls": "m-list" }, "Hide");
  list.node.id = "m-list";
  // ปุ่มสเกลจริง + ข้อความบอกสเกล
  const trueBtn = el("button", { class: "m-tog m-true", type: "button", "aria-pressed": "false", onclick: () => h.onScale() }, "True scale");
  const note = el("p", { class: "m-scale" }, "Sizes not to scale");
  const title = el("h2", {}, "Solar System");
  const panel = el(
    "aside",
    { class: "m-panel", "aria-label": "Destinations" },
    el("div", { class: "m-ph" }, el("div", {}, title), tog),
    el("div", { class: "m-sc" }, note, trueBtn),
    search,
    list.node,
  );
  function setPanel(open) {
    panel.dataset.open = open ? "true" : "false";
    tog.setAttribute("aria-expanded", String(open));
    tog.textContent = open ? "Hide" : "List";
    if (open) toGroup();
  }
  // เปลี่ยนชั้น → เลื่อนแผงไปกลุ่มของชั้นนั้น (เฉพาะตอนช่องค้นหาว่าง); แผงซ่อนอยู่ = ค้างไว้ทำตอนเปิด
  let wantGroup = -1;
  function toGroup() {
    if (wantGroup < 0 || search.value || !list.node.clientHeight) return;
    list.showGroup(wantGroup);
    wantGroup = -1;
  }
  tog.addEventListener("click", () => setPanel(panel.dataset.open !== "true"));
  search.addEventListener("input", () => {
    list.filter(search.value);
    setPanel(true);
  });
  search.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const top = searchDestinations(search.value, ALL)[0];
    if (!top) return;
    // ไปแล้วล้างช่องค้นหา ให้รายการกลับมาครบ
    search.value = "";
    list.filter("");
    search.blur();
    if (narrow()) setPanel(false);
    h.onSelect(top.id);
  });

  // การ์ด
  const slot = el("div", { class: "m-slot" });
  const info = el("button", { class: "m-info", type: "button", hidden: true, onclick: () => h.onInfo() }, "ⓘ Info");
  let card = null;
  let closing = 0; // ตัวจับเวลาตอนการ์ดกำลังเลื่อนออก

  // แถบเวลา
  const dateOut = el("output", { class: "m-date" });
  const rateBtns = RATES.map((r, i) =>
    el("button", { type: "button", class: "m-rate", "aria-pressed": "false", onclick: () => h.onRate(r) }, RATE_LABELS[i]),
  );
  const time = el(
    "div",
    { class: "m-time", role: "group", "aria-label": "Time control" },
    dateOut,
    el("div", { class: "m-rates" }, rateBtns),
    el("button", { type: "button", class: "m-now", onclick: () => h.onNow() }, "Now"),
  );
  const hud = el("div", { class: "m-hud" }, bar.node, hint, readout, panel, slot, info, time);
  root.replaceChildren(stage, hud);
  root.classList.add("m-live");

  const mq = globalThis.matchMedia?.("(max-width: 759px)");
  const narrow = () => !!mq?.matches;
  setPanel(!narrow()); // มือถือ: เริ่มแบบพับ
  // ข้ามขนาดจอ (หมุนจอ/ย่อหน้าต่าง) → พับ/กางแผงให้เหมาะ
  const onMq = () => setPanel(!narrow());
  mq?.addEventListener?.("change", onMq);

  // ส่วนของจอที่ถูกแผงบัง (px) → ให้แอปเลื่อนภาพไปกลางพื้นที่ว่าง
  // band = แถบบน/ล่างที่แถบสเกล + แถบเวลาบัง (เต็มความกว้าง) ใช้จัดกรอบภาพรวม Milky Way
  let ins = { l: 0, r: 0, t: 0, b: 0 };
  let band = { t: 0, b: 0 };
  const measureIns = () => {
    const S = stage.getBoundingClientRect();
    const R = (n) => {
      const r = n.getBoundingClientRect();
      return r.width && r.height ? r : null;
    };
    const p = R(panel), c = R(slot), t = R(time);
    if (narrow()) {
      ins = {
        l: 0, r: 0,
        t: t ? t.bottom - S.top : 0,
        b: Math.max(p ? S.bottom - p.top : 0, c ? S.bottom - c.top : 0),
      };
    } else {
      ins = { l: p ? p.right - S.left : 0, r: c ? S.right - c.left : 0, t: 0, b: 0 };
    }
    band = { t: 0, b: 0 };
    for (const n of [bar.node, time]) {
      const r = R(n);
      if (!r) continue;
      if (r.top - S.top < S.height / 2) band.t = Math.max(band.t, r.bottom - S.top);
      else band.b = Math.max(band.b, S.bottom - r.top);
    }
  };
  measureIns();
  const ro = new ResizeObserver(measureIns);
  for (const n of [stage, panel, slot, time, bar.node]) ro.observe(n);

  let lastDate = "";
  let cur = "solar", onTrue = false, bhOn = false;
  const TITLES = { solar: "Solar System", stars: "Nearby stars", galaxy: "Milky Way" };
  const NOTES = {
    stars: "Sizes and orbits not to scale. Faint background stars are decorative.",
    galaxy: "Distances and directions are real; the arms are an illustration.",
  };
  const setNote = () => {
    note.textContent = NOTES[cur] ?? (onTrue ? "True scale: real sizes and distances" : "Sizes not to scale");
  };
  return {
    get insets() { return ins; },
    // กรอบที่ห้ามวาง (รวมแผง + แถบสเกล + แถบเวลา) สำหรับภาพรวมที่ต้องเห็นทุกจุด
    get frameBox() {
      return { l: ins.l, r: ins.r, t: Math.max(ins.t, band.t), b: Math.max(ins.b, band.b) };
    },
    // กรอบ (px เทียบ stage) ของแผง/ปุ่มบน HUD ที่เห็นอยู่ → ป้ายชื่อไม่วางทับ
    hudRects() {
      const S = stage.getBoundingClientRect();
      const out = [];
      for (const n of [bar.node, time, panel, slot, info, readout, hint]) {
        const r = n.getBoundingClientRect();
        if (!r.width || !r.height || (n === hint && !hint.classList.contains("on"))) continue;
        out.push({ x: r.left - S.left, y: r.top - S.top, w: r.width, h: r.height });
      }
      return out;
    },
    // คำใบ้ซูมทะลุ: ข้อความ = แสดง, null = ซ่อน
    setHint(text) {
      hint.classList.toggle("on", !!text);
      if (text) hint.textContent = text;
      if ((text || "") !== hintSr.textContent) hintSr.textContent = text || "";
    },
    // ส่วนที่จะถูกบังเมื่อการ์ดเปิด (ใช้จัดกรอบตอนถึงก่อนการ์ดเปิดจริง) — ขนาดตาม CSS ของ .m-slot
    get cardInsets() {
      const S = stage.getBoundingClientRect();
      if (narrow()) return { l: 0, r: 0, t: ins.t, b: 0.46 * S.height }; // มือถือ: แผงซ่อนเมื่อการ์ดเปิด
      return { l: ins.l, r: 14 + 320, t: 0, b: 0 };
    },
    canvas, canvas2, canvas3, canvas4, stage, labels, labels2, labels3, labels4,
    narrow,
    // quiet = ค่าที่อ่านอยู่กับที่ (เช่น ระยะถึงหลุมดำ): ไม่มีปุ่มข้าม ไม่ประกาศ "Travelling to"
    setReadout(main, sub, quiet = false) {
      if (main == null) { readout.hidden = true; announce.textContent = ""; return; }
      readout.hidden = false;
      readSkip.hidden = quiet;
      readout.title = quiet ? "" : "Skip (Esc)";
      if (readMain.textContent !== main) {
        readMain.textContent = main;
        announce.textContent = quiet ? "" : `Travelling to ${main.split(" · ")[0]}`;
      }
      if (readSub.textContent !== (sub || "")) readSub.textContent = sub || "";
    },
    // หลุมดำเปิด: ป้าย Milky Way ซ่อน ป้ายหลุมดำแสดง; canvas หลุมดำรับอินพุต
    setBh(on) {
      bhOn = on;
      canvas4.classList.toggle("on", on);
      labels3.hidden = cur !== "galaxy" || on;
      labels4.hidden = !on;
    },
    setFade(f) { fade.style.opacity = String(f); },
    showCard(ci) {
      clearTimeout(closing); // การ์ดเก่ากำลังเลื่อนออก: แทนที่ทันที
      card = renderCard(ci, { onClose: () => h.onClose(), onReplay: (id) => h.onReplay(id) });
      card.node.classList.add("m-in"); // เลื่อนเข้าเฉพาะตอนเปิดใหม่ ไม่ใช่ตอนอัปเดต
      slot.replaceChildren(card.node);
      hud.classList.add("card-open");
      info.hidden = true;
      if (narrow()) setPanel(false);
    },
    hideCard(showInfo = true) {
      const old = card?.node;
      card = null;
      hud.classList.remove("card-open");
      info.hidden = !showInfo;
      clearTimeout(closing);
      const ms = cardCloseMs(matchMedia("(prefers-reduced-motion: reduce)").matches);
      if (!old || ms === 0) { slot.replaceChildren(); return; }
      // เลื่อนออกก่อน แล้วค่อยเอาออกจากหน้า
      old.classList.remove("m-in");
      old.classList.add("m-out");
      closing = setTimeout(() => { if (old.parentNode === slot) slot.replaceChildren(); }, ms);
    },
    // วาดการ์ดที่เปิดอยู่ใหม่ (ไม่ยุ่งแผง)
    refreshCard(ci) {
      if (!card) return;
      card = renderCard(ci, { onClose: () => h.onClose(), onReplay: (id) => h.onReplay(id) });
      slot.replaceChildren(card.node);
    },
    get cardOpen() { return !!card; },
    setCardRow(r) { card?.setRow(r); },
    setDate(d) {
      const s = fmtDate(d);
      if (s !== lastDate) dateOut.textContent = lastDate = s;
    },
    setRate(rate) {
      rateBtns.forEach((b, i) => b.setAttribute("aria-pressed", String(RATES[i] === rate)));
    },
    setSelected: list.setSelected,
    setTrue(on) {
      onTrue = on;
      trueBtn.setAttribute("aria-pressed", String(on));
      setNote();
    },
    // สลับชั้น: หัวแผง, ข้อความสเกล, ปุ่มสเกลจริง (เฉพาะชั้นสุริยะ), ชุดป้ายชื่อ
    setLayer(layer) {
      if (layer !== cur) wantGroup = layerGroup(layer);
      cur = layer;
      title.textContent = TITLES[layer];
      trueBtn.hidden = layer !== "solar";
      labels.hidden = layer !== "solar";
      labels2.hidden = layer !== "stars";
      labels3.hidden = layer !== "galaxy" || bhOn;
      bar.set(layer);
      setNote();
      toGroup();
    },
    destroy() { clearTimeout(closing); ro.disconnect(); mq?.removeEventListener?.("change", onMq); root.replaceChildren(); root.classList.remove("m-live"); },
  };
}
