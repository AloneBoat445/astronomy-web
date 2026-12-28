// ส่วน UI แบบ HTML ทับฉาก 3D: แผงจุดหมาย + ค้นหา, การ์ด, แถบเวลา, ตัวบอกระยะตอน warp, แถบสเกล
// ไม่มีคณิต — รับค่าที่คำนวณแล้วจากโมดูลล้วน
import { ALL, searchCatalog, searchDestinations } from "../search.js";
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
  ["dwarf", "Dwarf planets"],
  ["moon", "Moons"],
  ["asteroid", "Asteroids"],
  ["comet", "Comets"],
  ["visitor", "Interstellar visitors"],
  ["craft", "Spacecraft"],
  ["region", "Belts"],
  ["stars", "Nearby stars"], // ทั้งชั้นดาวใกล้: ระบบเรียงตามระยะ ดาวเคราะห์ย่อหน้าใต้ดาวแม่
  ["galaxy", "Milky Way"], // ชั้น Milky Way: โครงสร้างใหญ่ แล้วแยกตามชนิด
  ["galaxy:nebula", "Nebulae"],
  ["galaxy:cluster", "Star clusters"],
  ["galaxy:odd", "Extreme stars"],
  ["galaxy:farplanet", "Distant planets"],
  ["group", "Local Group"],
  ["cosmos", "Nearby universe"],
];

// กลุ่มทั้งชั้น (เลือกด้วย layer ไม่ใช่ kind)
const WHOLE = new Set(["stars", "galaxy", "group", "cosmos"]);
const SECT = { nebula: "nebula", cluster: "cluster", farplanet: "farplanet", pulsar: "odd", oddstar: "odd", "stellar-bh": "odd" };
const groupOf = (d) => (d.layer === "galaxy" && SECT[d.kind] ? `galaxy:${SECT[d.kind]}` : d.layer);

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
      .filter((d) => (WHOLE.has(d.layer) ? key === groupOf(d) : d.kind === key))
      .map((d) => ({ id: d.id, name: d.name, sub: d.kind === "exoplanet" })),
  }));
}

// ปัดการ์ดบนมือถือ (dy = ระยะนิ้ว, ลบ = ขึ้น): ขึ้น = กาง, ลง = ย่อ แล้วลงอีกครั้ง = ปิด, สั้น = ไม่ทำอะไร
export function swipeCard(dy, mini) {
  if (Math.abs(dy) < 30) return null;
  if (dy < 0) return mini ? "open" : null;
  return mini ? "close" : "mini";
}

// การ์ดข้อมูล (ใช้ทั้งโหมด 3D และโหมดรายการ); onMini = มีปุ่ม More/Less (แสดงเฉพาะมือถือ), mini = เริ่มแบบย่อ
export function renderCard(info, { onClose, onReplay, onMini, mini = false } = {}) {
  const rowEls = {};
  const rows = info.rows.map((r) => {
    const dd = el("dd", {}, r.value, r.note ? el("small", {}, ` ${r.note}`) : null);
    rowEls[r.key] = dd;
    return el("div", { class: r.pending ? "m-row pending" : "m-row" }, el("dt", {}, r.label), dd);
  });
  const fold = (on) => {
    mini = on;
    node.classList.toggle("m-mini", on);
    node.scrollTop = 0;
    more.textContent = on ? "More" : "Less";
    more.setAttribute("aria-expanded", String(!on));
  };
  const more = el("button", { class: "m-more", type: "button", onclick: () => { fold(!mini); onMini?.(mini); } }, "Less");
  const node = el(
    "section",
    { class: "m-card", "aria-label": `About ${info.name}` },
    el(
      "header",
      { class: "m-ch" },
      el("div", {}, el("p", { class: "m-type" }, info.type), el("h2", { class: "m-name", tabindex: "-1" }, info.name)),
      onMini ? more : null,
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
  if (onMini) {
    fold(mini);
    // ปัดหัวการ์ดขึ้นลง (มือถือ: หัวการ์ดไม่เลื่อนหน้า ดู .m-ch ใน map.astro)
    let y0 = null;
    const head = node.querySelector(".m-ch");
    head.addEventListener("pointerdown", (e) => { y0 = e.pointerType === "touch" ? e.clientY : null; });
    head.addEventListener("pointerup", (e) => {
      const act = y0 === null || !more.offsetWidth ? null : swipeCard(e.clientY - y0, mini);
      y0 = null;
      if (act === "close") onClose?.();
      else if (act) { fold(act === "mini"); onMini(mini); }
    });
  }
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
  ["group", "Local Group", "10²³ m"],
  ["cosmos", "Laniakea", "10²⁵ m"],
];

// ชื่อสเกลของชั้น (แถวสเกลในการ์ด where)
export const SCALE_NAME = { solar: "Solar System scale", stars: "Stellar neighbourhood scale", galaxy: "Galactic scale", group: "Local Group scale", cosmos: "Supercluster scale" };

// การ์ด where มุมซ้ายล่าง: ตัวบอกระยะ (k = ป้าย, v = ค่า), บรรทัด View spans, แถวสเกลที่กางเป็น 3 ชั้น
// onLayer(id) = ไปภาพรวมชั้น, onSkip() = ข้าม warp; ชั้นปัจจุบันมี aria-current สี --blue
export function whereCard(onLayer, onSkip) {
  const k = el("p", { class: "m-wk", hidden: true });
  const v = el("p", { class: "m-wv", hidden: true });
  const s = el("p", { class: "m-ws", hidden: true });
  const skip = el("button", { type: "button", class: "m-wskip", hidden: true, title: "Skip (Esc)", onclick: () => onSkip?.() }, "Skip ⏭");
  const top = el("div", { class: "m-wtop" }, k, v, s, skip);
  const name = el("span", { class: "m-wsn" }, SCALE_NAME.solar);
  const sc = el(
    "button",
    { type: "button", class: "m-wsc", "aria-expanded": "false", "aria-controls": "m-wl", onclick: () => open(sc.getAttribute("aria-expanded") !== "true") },
    name, el("span", { class: "m-wsx" }, "Change scale ⌃"),
  );
  const btns = new Map();
  const list = el(
    "ol",
    { class: "m-wl", id: "m-wl", hidden: true, "aria-label": "Scale" },
    SCALE.map(([id, nm, pow]) => {
      const b = el(
        "button",
        { type: "button", class: "m-lv", "data-layer": id, onclick: () => { open(false); onLayer(id); } },
        el("span", { class: "m-lvn" }, nm),
        el("span", { class: "m-lvp" }, pow),
      );
      btns.set(id, b);
      return el("li", {}, b);
    }),
  );
  const node = el("section", { class: "m-where bare", "aria-label": "Where you are" }, top, sc, list);
  // ไม่มีอะไรในส่วนบน = ซ่อนส่วนบน (เหลือแถวสเกล)
  const sync = () => node.classList.toggle("bare", k.hidden && s.hidden);
  function open(on) {
    list.hidden = !on;
    sc.setAttribute("aria-expanded", String(on));
  }
  function set(layer) {
    name.textContent = SCALE_NAME[layer] ?? "";
    for (const [id, b] of btns) {
      if (id === layer) b.setAttribute("aria-current", "true");
      else b.removeAttribute("aria-current");
    }
  }
  // r = { k, v, skip } หรือ null (ซ่อน)
  function setReadout(r) {
    k.hidden = v.hidden = !r;
    skip.hidden = !r?.skip;
    node.classList.toggle("warp", !!r?.skip);
    if (r) {
      if (k.textContent !== r.k) k.textContent = r.k;
      if (v.textContent !== (r.v || "")) v.textContent = r.v || "";
      v.hidden = !r.v;
    }
    sync();
  }
  function setSpan(text) {
    s.hidden = !text;
    if (text && s.textContent !== text) s.textContent = text;
    sync();
  }
  set("solar");
  return { node, set, setReadout, setSpan, open, get isOpen() { return !list.hidden; } };
}
// ชื่อเดิม (เฟส 3) ยังใช้ได้
export const scaleBar = whereCard;

// ปุ่ม "/" เปิดช่องค้นหา: ไม่ทำงานตอนพิมพ์ในช่องกรอก หรือกด Ctrl/Alt/Cmd ค้าง
export function slashKey(e) {
  if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return false;
  const t = e.target;
  const tag = t?.tagName;
  return !(tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || t?.isContentEditable);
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
  // ดาวแคตตาล็อกที่มีชื่อ: แสดงเฉพาะตอนค้นหา (สูงสุด 12)
  const catUl = el("ul", {});
  const catG = el("div", { class: "m-group", hidden: true }, el("h3", {}, "Catalogue stars (HYG)"), catUl);
  const node = el("div", { class: "m-list" }, groups.map((g) => g.node), catG, none);

  function filter(q) {
    const hits = searchDestinations(q, ALL);
    const set = new Set(hits.map((d) => d.id));
    for (const [id, b] of btns) b.parentElement.hidden = !set.has(id);
    for (const g of groups) g.node.hidden = !g.items.some((d) => set.has(d.id));
    const more = searchCatalog(q);
    catUl.replaceChildren(...more.map((d) =>
      el("li", {}, el("button", { type: "button", class: "m-item", "data-id": d.id, onclick: () => onPick(d.id) }, d.name))));
    catG.hidden = !more.length;
    none.hidden = hits.length + more.length > 0;
    return [...hits, ...more];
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

const MINI_H = 118; // ความสูงการ์ดย่อบนมือถือ (px) ใช้จัดกรอบก่อนการ์ดเปิด
export function buildUi(root, h) {
  // canvas ซ้อนกันตาม ORDER: ชั้นสุริยะ (ล่าง) → ดาวใกล้ → Milky Way → กลุ่มท้องถิ่น → ลาเนียเคีย (บน); ชั้นบนปรับความทึบตอนครอสเฟด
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
  const canvas5 = el("canvas", { class: "m-canvas", "aria-label": "3D map of the Local Group of galaxies. Use the destination list to travel." });
  const canvas6 = el("canvas", { class: "m-canvas", "aria-label": "3D map of nearby galaxies and the Laniakea supercluster. Use the destination list to travel." });
  const labels5 = el("div", { class: "m-labels", hidden: true });
  const labels6 = el("div", { class: "m-labels", hidden: true });
  const stage = el("div", { class: "m-stage" }, canvas, canvas2, canvas3, canvas4, canvas5, canvas6, labels, labels2, labels3, labels4, labels5, labels6, fade);

  // ประกาศครั้งเดียวต่อ warp (เช่น "Travelling to Mars")
  const announce = el("span", { class: "m-sr", role: "status", "aria-live": "polite" });
  stage.append(announce);

  // การ์ด where (ตัวบอกระยะ + View spans + แถวสเกล) + คำใบ้ซูมทะลุเหนือการ์ด (อ่านผ่าน hintSr ครั้งเดียว)
  const where = whereCard((layer) => h.onLayer(layer), () => h.onSkip());
  const hint = el("p", { class: "m-hint", "aria-hidden": "true" });
  const hintSr = el("span", { class: "m-sr", role: "status", "aria-live": "polite" });
  stage.append(hintSr);

  // แผงจุดหมาย + ค้นหา: เริ่มพับเป็นปุ่ม "Find a planet, star or galaxy" (ปุ่มลัด /)
  // มือถือ: เลือกแล้วแผงพับ → โฟกัสไปปุ่ม Find ก่อน แล้วไปหัวการ์ดเมื่อการ์ดเปิด (ไม่หลุดไป body)
  // แท็บเล็ต (นิ้ว): พับเหมือนกัน จอไม่รก; ใช้เมาส์: แผงค้างไว้เลือกต่อได้
  let focusCard = false;
  const pickOnPhone = () => {
    if (!narrow() && !finger()) return;
    focusCard = true;
    setPanel(false, true);
  };
  const list = destList((id) => {
    pickOnPhone();
    h.onSelect(id);
  });
  const search = el("input", {
    type: "search", class: "m-search", placeholder: "Search: Mars, Sirius, Proxima b…",
    "aria-label": "Search destinations", autocomplete: "off", spellcheck: "false",
  });
  list.node.id = "m-list";
  const find = el(
    "button",
    { class: "m-find", type: "button", "aria-expanded": "false", "aria-controls": "m-panel", "aria-keyshortcuts": "/", onclick: () => setPanel(true, true) },
    el("span", { class: "m-mag", "aria-hidden": "true" }),
    "Find a planet, star or galaxy",
    el("kbd", { class: "m-kbd", "aria-hidden": "true" }, "/"),
  );
  const tog = el("button", { class: "m-tog", type: "button", "aria-controls": "m-panel", onclick: () => setPanel(false, true) }, "Close");
  // ปุ่มสเกลจริง + ข้อความบอกสเกล
  const trueBtn = el("button", { class: "m-tog m-true", type: "button", "aria-pressed": "false", onclick: () => h.onScale() }, "True scale");
  const note = el("p", { class: "m-scale" }, "Sizes not to scale");
  const title = el("h2", { tabindex: "-1" }, "Solar System");
  const panel = el(
    "aside",
    { class: "m-panel", id: "m-panel", "aria-label": "Destinations", hidden: true },
    el("div", { class: "m-ph" }, el("div", {}, title), tog),
    el("div", { class: "m-sc" }, note, trueBtn),
    search,
    list.node,
  );
  // เปิด/พับแผง; focus = ย้ายโฟกัส (เปิด → ช่องค้นหา, พับ → ปุ่ม Find)
  function setPanel(open, focus = false) {
    panel.hidden = !open;
    find.hidden = open;
    find.setAttribute("aria-expanded", String(open));
    hud.classList.toggle("panel-open", open);
    if (open) {
      focusCard = false;
      toGroup();
      // นิ้ว: ไม่เปิดแป้นพิมพ์เอง (บังรายการ) แตะช่องค้นหาเองเมื่ออยากพิมพ์
      if (focus) (finger() ? title : search).focus();
    } else if (focus) find.focus();
  }
  // เปลี่ยนชั้น → เลื่อนแผงไปกลุ่มของชั้นนั้น (เฉพาะตอนช่องค้นหาว่าง); แผงซ่อนอยู่ = ค้างไว้ทำตอนเปิด
  let wantGroup = -1;
  function toGroup() {
    if (wantGroup < 0 || search.value || !list.node.clientHeight) return;
    list.showGroup(wantGroup);
    wantGroup = -1;
  }
  search.addEventListener("focus", () => h.onSearch?.()); // ดาวแคตตาล็อกค้นได้จากทุกชั้น
  search.addEventListener("input", () => {
    list.filter(search.value);
    if (panel.hidden) setPanel(true);
  });
  search.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const top = searchDestinations(search.value, ALL)[0] ?? searchCatalog(search.value, 1)[0];
    if (!top) return;
    // ไปแล้วล้างช่องค้นหา ให้รายการกลับมาครบ
    search.value = "";
    list.filter("");
    search.blur();
    pickOnPhone();
    h.onSelect(top.id);
  });

  // การ์ด
  const slot = el("div", { class: "m-slot" });
  const info = el("button", { class: "m-info", type: "button", hidden: true, onclick: () => h.onInfo() }, "Info");
  let card = null;
  let mini = true; // การ์ดย่อ (มีผลเฉพาะมือถือ)
  const cardOpts = () => ({ onClose: () => h.onClose(), onReplay: (id) => h.onReplay(id), mini, onMini: (on) => { mini = on; } });
  let closing = 0; // ตัวจับเวลาตอนการ์ดกำลังเลื่อนออก

  // "1 day/s" → เลข 1 ซ่อนบนมือถือ (แถบเวลาเหลือแถวเดียว)
  const rateKids = (t) => (t.startsWith("1 ") ? [el("span", { class: "m-one" }, "1 "), t.slice(2)] : [t]);
  // แถบเวลา (เฉพาะชั้นสุริยะ: ชั้นอื่นซ่อนจริง ไม่อยู่ในลำดับ Tab)
  const dateOut = el("output", { class: "m-date" });
  const rateBtns = RATES.map((r, i) =>
    el("button", { type: "button", class: "m-rate", "aria-pressed": "false", onclick: () => h.onRate(r) }, rateKids(RATE_LABELS[i])),
  );
  const time = el(
    "div",
    { class: "m-time", role: "group", "aria-label": "Time control" },
    dateOut,
    el("div", { class: "m-rates" }, rateBtns),
    el("button", { type: "button", class: "m-now", onclick: () => h.onNow() }, "Now"),
  );
  const hud = el("div", { class: "m-hud" }, find, panel, info, slot, time, hint, where.node);
  root.replaceChildren(stage, hud);
  root.classList.add("m-live");

  const mq = globalThis.matchMedia?.("(max-width: 759px)");
  const narrow = () => !!mq?.matches;
  const mqFinger = globalThis.matchMedia?.("(pointer: coarse)");
  const finger = () => !!mqFinger?.matches;
  // แป้นพิมพ์บนจอบังด้านล่าง: แผงค้นหาหดให้พอดีส่วนที่เห็น (ไม่นับการซูมหน้า)
  const vv = globalThis.visualViewport;
  const onKb = () => hud.style.setProperty("--kb", `${vv.scale > 1.01 ? 0 : Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop))}px`);
  vv?.addEventListener("resize", onKb);
  vv?.addEventListener("scroll", onKb);
  setPanel(false); // เริ่มพับทุกชั้น ทุกขนาดจอ
  // ข้ามขนาดจอ (หมุนจอ/ย่อหน้าต่าง) → พับแผง
  const onMq = () => setPanel(false);
  mq?.addEventListener?.("change", onMq);

  // ปุ่มลัด: / เปิดค้นหา; Esc พับแผง (ก่อนกฎ Esc ของแอป) หรือพับรายการสเกล
  const onKey = (e) => {
    if (slashKey(e)) {
      e.preventDefault();
      setPanel(true, true);
      search.focus(); // มีคีย์บอร์ดจริง: พิมพ์ต่อได้เลย แม้เป็นจอสัมผัส
    } else if (e.key === "Escape" && !panel.hidden) {
      e.stopPropagation();
      setPanel(false, true);
    } else if (e.key === "Escape" && where.isOpen) where.open(false);
  };
  document.addEventListener("keydown", onKey);

  // ส่วนของจอที่ถูกบัง (px เทียบ stage) → ให้แอปเลื่อนภาพไปกลางพื้นที่ว่าง
  // ins = แผง/การ์ด (เลื่อนภาพ); boxes = กรอบห้ามวางสำหรับภาพรวม Milky Way (A = แถบบน/ล่าง, B = คอลัมน์ซ้าย)
  let ins = { l: 0, r: 0, t: 0, b: 0 };
  let boxes = [{ ...ins }];
  const R = (n) => {
    if (n.hidden) return null;
    const r = n.getBoundingClientRect();
    return r.width && r.height ? r : null;
  };
  const measureIns = () => {
    const S = stage.getBoundingClientRect();
    const p = R(panel), c = R(slot), t = R(time), w = R(where.node), f = R(find), i = R(info);
    const whereH = w ? w.height : 0;
    let topH = 0;
    for (const r of [f, i, t]) if (r && r.top - S.top < S.height / 2) topH = Math.max(topH, r.bottom - S.top);
    // ตัวแปร CSS: แผง/การ์ด/คำใบ้วางเทียบการ์ด where และแถวบน
    hud.style.setProperty("--where-h", `${Math.round(whereH)}px`);
    hud.style.setProperty("--top-h", `${Math.round(topH)}px`);
    hud.style.setProperty("--card-h", `${Math.round(c ? c.height + 8 : 0)}px`);
    if (narrow()) {
      ins = {
        l: 0, r: 0, t: topH,
        b: Math.max(w ? S.bottom - w.top : 0, c ? S.bottom - c.top : 0),
      };
    } else {
      ins = { l: p ? p.right - S.left : 0, r: c ? S.right - c.left : 0, t: 0, b: 0 };
    }
    // ปุ่ม/การ์ดเล็กตามมุม: แบบ A ทุกตัวเป็นแถบเต็มกว้าง; แบบ B ตัวที่อยู่ซ้ายล้วนเป็นคอลัมน์ซ้าย
    const items = [f, i, t, w].filter(Boolean);
    const band = (list) => {
      const o = { t: 0, b: 0 };
      for (const r of list) {
        if (r.top - S.top + r.height / 2 < S.height / 2) o.t = Math.max(o.t, r.bottom - S.top);
        else o.b = Math.max(o.b, S.bottom - r.top);
      }
      return o;
    };
    const A = band(items);
    boxes = [{ l: ins.l, r: ins.r, t: Math.max(ins.t, A.t), b: Math.max(ins.b, A.b) }];
    if (!narrow()) {
      const left = items.filter((r) => r.right - S.left < S.width / 2);
      const B = band(items.filter((r) => !left.includes(r)));
      const l = Math.max(ins.l, ...left.map((r) => r.right - S.left));
      boxes.push({ l, r: ins.r, t: B.t, b: B.b });
    }
  };
  measureIns();
  const ro = new ResizeObserver(measureIns);
  for (const n of [stage, panel, slot, time, where.node, find, info]) ro.observe(n);

  let lastDate = "", lastMain = null;
  let cur = "solar", onTrue = false, bhOn = false;
  const TITLES = { solar: "Solar System", stars: "Nearby stars", galaxy: "Milky Way", group: "Local Group", cosmos: "Nearby universe" };
  const NOTES = {
    stars: "Sizes and orbits not to scale. Coloured points are real stars from the HYG catalogue; the faintest specks are decorative.",
    galaxy: "Distances and directions are real; the arms are an illustration.",
    group: "Positions are real. Galaxies are drawn larger than their real size from far away. The faintest specks are decorative.",
    cosmos: "Points are real galaxies from the OpenNGC catalogue; the faintest specks are decorative. The flow lines are an illustration.",
  };
  const setNote = () => {
    note.textContent = NOTES[cur] ?? (onTrue ? "True scale: real sizes and distances" : "Sizes not to scale");
  };
  return {
    get insets() { return ins; },
    // กรอบที่ห้ามวางสำหรับภาพรวมที่ต้องเห็นทุกจุด (แบบแถบบน/ล่าง)
    get frameBox() { return boxes[0]; },
    // ทุกแบบที่ใช้ได้ → แอปเลือกแบบที่ภาพใหญ่สุด
    get frameBoxes() { return boxes; },
    // กรอบ (px เทียบ stage) ของแผง/ปุ่มบน HUD ที่เห็นอยู่ → ป้ายชื่อไม่วางทับ
    refilter() { if (search.value) list.filter(search.value); },
    hudRects() {
      const S = stage.getBoundingClientRect();
      const out = [];
      for (const n of [find, panel, where.node, time, slot, info, hint]) {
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
      if (narrow()) {
        const wb = R(where.node) ? S.bottom - where.node.getBoundingClientRect().top : 0;
        return { l: 0, r: 0, t: ins.t, b: wb + 8 + MINI_H }; // มือถือ: การ์ดย่ออยู่เหนือการ์ด where
      }
      return { l: ins.l, r: 14 + 320, t: 0, b: 0 };
    },
    canvas, canvas2, canvas3, canvas4, canvas5, canvas6, stage, labels, labels2, labels3, labels4, labels5, labels6,
    narrow,
    // ตัวบอกระยะในการ์ด where: main = ป้าย, sub = ค่า
    // quiet = ค่าที่อ่านอยู่กับที่ (ระยะถึงหลุมดำ/จากดวงอาทิตย์): ไม่มีปุ่มข้าม ไม่ประกาศ "Travelling to"
    setReadout(main, sub, quiet = false) {
      if (main == null) { where.setReadout(null); announce.textContent = ""; lastMain = null; return; }
      where.setReadout({ k: narrow() ? main.replace(/^Distance (from|to)/, (_, w) => (w === "to" ? "To" : "From")) : main, v: sub || "", skip: !quiet });
      if (main !== lastMain) announce.textContent = quiet ? "" : `Travelling to ${main.split(" · ")[0]}`;
      lastMain = main;
    },
    // บรรทัด View spans (null = ไม่แสดง)
    setSpan: where.setSpan,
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
      mini = true; // มือถือ: เปิดแบบย่อเสมอ ให้เห็นดาวก่อน
      card = renderCard(ci, cardOpts());
      card.node.classList.add("m-in"); // เลื่อนเข้าเฉพาะตอนเปิดใหม่ ไม่ใช่ตอนอัปเดต
      slot.replaceChildren(card.node);
      hud.classList.add("card-open");
      info.hidden = true;
      if (narrow()) setPanel(false);
      if (focusCard) {
        focusCard = false;
        card.node.querySelector(".m-name")?.focus({ preventScroll: true });
      }
    },
    // keepFocus = กำลังไปจุดหมายที่จะเปิดการ์ด (select); อื่น ๆ = ล้างธงโฟกัสของมือถือ ไม่ให้ค้างไปแย่งโฟกัสทีหลัง
    hideCard(showInfo = true, keepFocus = false) {
      if (!keepFocus) focusCard = false;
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
      card = renderCard(ci, cardOpts());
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
      time.hidden = layer !== "solar";
      labels.hidden = layer !== "solar";
      labels2.hidden = layer !== "stars";
      labels3.hidden = layer !== "galaxy" || bhOn;
      labels5.hidden = layer !== "group";
      labels6.hidden = layer !== "cosmos";
      where.set(layer);
      setNote();
      toGroup();
    },
    destroy() { clearTimeout(closing); ro.disconnect(); document.removeEventListener("keydown", onKey); mq?.removeEventListener?.("change", onMq); vv?.removeEventListener("resize", onKb); vv?.removeEventListener("scroll", onKb); root.replaceChildren(); root.classList.remove("m-live"); },
  };
}
