// ต่อหน้าบทความชีวิตของดาวเข้ากับการเลื่อน ปุ่ม ป้ายชี้ และภาพ
import { createStage, choices, fill, prefersStill, toTop } from "../stage.js";
import { createStarView, layout } from "./view.js";
import { EARTH_ORBIT, LAST, STARS, fuels, layers, readout, smooth } from "./life.js";
import { TEXT } from "./text.js";

const SVG = "http://www.w3.org/2000/svg";

export function initStar(root) {
  const $ = (name) => root.querySelector(`[data-el="${name}"]`);
  const canvas = $("canvas"), orbit = $("orbit"), labels = $("labels"), lines = $("lines"), table = $("fuels"), next = $("next");
  const calm = prefersStill();
  let id = "hole", s = 0, to = 0, shown = -1;

  // แถวตารางเชื้อเพลิงช่วงท้าย
  function showFuels(k) {
    table.hidden = !k.late.length;
    table.tBodies[0].replaceChildren(...fuels(k).map((row) => {
      const tr = document.createElement("tr");
      tr.append(...row.map((text) => { const td = document.createElement("td"); td.textContent = text; return td; }));
      return tr;
    }));
  }

  // ป้าย + เส้นชี้ของแต่ละชั้นในแกน
  function makeLabels(k) {
    labels.replaceChildren(...layers(k).map(([name]) => { const d = document.createElement("div"); d.textContent = name; return d; }));
    lines.replaceChildren(...layers(k).flatMap(() => [document.createElementNS(SVG, "line"), document.createElementNS(SVG, "circle")]));
  }

  function placeOverlay(k) {
    const W = canvas.clientWidth, H = canvas.clientHeight, at = layout(k, s, W, H);
    const cx = W / 2 + at.x * H, cy = H / 2 - at.y * H, R = at.radius * H;
    // วงโคจรโลก เทียบขนาดจริงกับดาวยักษ์
    const size = 2 * R * (EARTH_ORBIT / k.giantSize);
    orbit.style.opacity = smooth(2.7, 2.95, s) * (1 - smooth(3.15, 3.4, s));
    Object.assign(orbit.style, { left: `${cx}px`, top: `${cy}px`, width: `${size}px`, height: `${size}px` });

    const see = smooth(3.7, 3.95, s) * (1 - smooth(4.12, 4.35, s));
    labels.style.opacity = lines.style.opacity = see;
    if (!see) return;
    const list = layers(k), out = R * (W < 760 ? 0.7 : 1.14);
    [...labels.children].forEach((el, j) => {
      const y = ((j / (list.length - 1)) * 1.34 - 0.74) * R;
      const x = Math.min(cx + out, W - el.offsetWidth - 6);
      const a = Math.atan2(y, out) * 1.25, px = cx + list[j][1] * R * Math.cos(a), py = cy + list[j][1] * R * Math.sin(a);
      el.style.left = `${x}px`;
      el.style.top = `${cy + y}px`;
      const line = lines.children[2 * j], dot = lines.children[2 * j + 1];
      for (const [key, v] of Object.entries({ x1: px, y1: py, x2: x, y2: cy + y })) line.setAttribute(key, v);
      for (const [key, v] of Object.entries({ cx: px, cy: py, r: 3 })) dot.setAttribute(key, v);
    });
  }

  const stage = createStage({
    root, canvas, makeView: createStarView,
    place({ i, f }) { to = i + f; },
    step(still) {
      s = still || Math.abs(to - s) < 0.001 ? to : s + (to - s) * 0.13;
      return s !== to;
    },
    show() {
      const k = STARS[id], i = Math.min(LAST, Math.round(s));
      if (i !== shown) { shown = i; for (const [key, v] of Object.entries(readout(k, i))) $(key).textContent = v; }
      placeOverlay(k);
    },
    draw: (view, o) => view.draw({ star: STARS[id], s, calm, ...o }),
  });

  const mark = choices(root, pick);
  function pick(name) {
    id = name;
    shown = -1;
    fill(root, TEXT[id]);
    next.href = TEXT[id].href;
    showFuels(STARS[id]);
    makeLabels(STARS[id]);
    mark(id);
    stage.refresh();
  }
  $("again").addEventListener("click", toTop);

  pick(id);
  stage.start();
  if (globalThis.__STORY_TEST__) globalThis.__story = { get at() { return s; }, get ok() { return stage.ok; } };
}
