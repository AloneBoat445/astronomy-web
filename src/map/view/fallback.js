// โหมดไม่มี 3D (ไม่มี WebGL2 หรือ GPU แบบซอฟต์แวร์): รายการจุดหมาย + การ์ดเดียวกัน
import sbdb from "../../data/sbdb.json";
import { findDestination, ALL } from "../search.js";
import { cardInfo } from "../card.js";
import { parseHash, hashFor, routeId } from "../route.js";
import { el, destList, renderCard } from "./ui.js";

// ข้อความหัวหน้า: GPU ไม่พอ vs เบราว์เซอร์หยุด WebGL ชั่วคราว
export function fallbackNote(lost) {
  return lost
    ? "The 3D view was paused by the browser. Reload to restore it. Meanwhile, here is the list version."
    : "This device can't show the 3D map smoothly, so here is the list version. Distances are for today.";
}

// id ในลิงก์ → การ์ดที่จะโชว์ (ภาพรวม/ไม่รู้จัก → ดวงอาทิตย์)
export function fallbackId(hid) {
  const r = routeId(hid, ALL);
  return r && findDestination(r, ALL) ? r : "sun";
}

export function renderFallback(root, now = new Date(), lost = false) {
  const slot = el("div", { class: "m-fslot" });
  const list = destList((id) => show(id, true));
  const node = el(
    "div",
    { class: "m-fb" },
    el(
      "div",
      { class: "m-fhead" },
      el("h1", {}, "Space map"),
      el("p", { class: "muted" }, fallbackNote(lost)),
      lost ? el("button", { type: "button", class: "m-reload", onclick: () => location.reload() }, "Reload") : null,
    ),
    el("div", { class: "m-fgrid" }, el("nav", { class: "m-flist", "aria-label": "Destinations" }, list.node), slot),
  );
  root.replaceChildren(node);
  root.classList.remove("m-live");
  root.classList.add("m-fallback");

  function show(id, push) {
    const d = findDestination(id, ALL) ?? findDestination("sun");
    list.setSelected(d.id);
    slot.replaceChildren(renderCard(cardInfo(d, now, sbdb)).node);
    if (push) {
      history.replaceState(null, "", hashFor(d.id));
      if (matchMedia("(max-width: 759px)").matches) slot.scrollIntoView({ block: "start" });
    }
  }
  show(fallbackId(parseHash(location.hash)), false);

  const onHash = () => show(fallbackId(parseHash(location.hash)), false);
  addEventListener("hashchange", onHash);
  return {
    destroy() {
      removeEventListener("hashchange", onHash);
      root.replaceChildren();
      root.classList.remove("m-fallback");
    },
  };
}
