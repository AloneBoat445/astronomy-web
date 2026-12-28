// ต่อหน้าบทความหลุมดำเข้ากับการเลื่อน ปุ่ม และภาพ
import { mixLog } from "../scroll.js";
import { createStage, choices, fill, put, toTop } from "../stage.js";
import { createFallView } from "./view.js";
import { tideG } from "./physics.js";
import { HOLES, START_R, readout, storyText, signalText, bodyPull } from "./text.js";

export function initFall(root) {
  const $ = (name) => root.querySelector(`[data-el="${name}"]`);
  const body = $("body"), msg = $("msg"), torn = $("torn"), back = $("back");
  const radii = [...root.querySelectorAll("[data-stop]")].map((s) => Number(s.dataset.r));

  let hole = "sgr", target = START_R, r = START_R;
  let yaw = 0, pitch = 0, yawTo = 0, pitchTo = 0, drag = null;
  let msgTimer = 0, sentAt = 0;

  function show(dark) {
    const { mass } = HOLES[hole];
    for (const [k, v] of Object.entries(readout(r, mass))) put($(k), v);
    const pull = bodyPull(tideG(r, mass));
    body.style.opacity = pull * (1 - dark);
    body.style.transform = `scale(${1 - 0.45 * pull}, ${1 + 1.6 * pull * pull})`;
    // ตกต่อไปแล้ว ข้อความสัญญาณเก่าไม่จริง
    if (sentAt && (dark > 0.5 || Math.abs(Math.log(r / sentAt)) > 0.4)) { msg.hidden = true; sentAt = 0; }
    torn.hidden = !(hole === "star" && scrollY > innerHeight * 0.2 && dark < 0.5);
  }

  const stage = createStage({
    root, canvas: $("canvas"), makeView: createFallView, show,
    place({ i, f }) { target = mixLog(radii[i], radii[i + 1], f); },
    // ตามการเลื่อนแบบมีน้ำหนักเล็กน้อย
    step(still) {
      r = still || Math.abs(Math.log(target / r)) < 0.002 ? target : mixLog(r, target, 0.14);
      yaw += (yawTo - yaw) * (still ? 1 : 0.12);
      pitch += (pitchTo - pitch) * (still ? 1 : 0.12);
      return r !== target || Math.abs(yawTo - yaw) + Math.abs(pitchTo - pitch) > 0.002;
    },
    draw: (view, o) => view.draw({ r, yaw, pitch, ...o }),
  });

  const mark = choices(root, pick);
  function pick(id) {
    hole = id;
    fill(root, storyText(id));
    mark(id);
    stage.refresh();
  }

  back.addEventListener("click", () => {
    const on = back.getAttribute("aria-pressed") !== "true";
    back.setAttribute("aria-pressed", String(on));
    yawTo = on ? Math.PI : 0;
    pitchTo = 0;
    stage.refresh();
  });
  $("signal").addEventListener("click", () => {
    msg.textContent = signalText(r);
    msg.hidden = false;
    sentAt = r;
    clearTimeout(msgTimer);
    msgTimer = setTimeout(() => (msg.hidden = true), 5000);
  });
  $("again").addEventListener("click", toTop);

  // ลากเพื่อมองรอบ ๆ (นิ้ว: ซ้ายขวาเท่านั้น ขึ้นลงคือเลื่อนหน้า)
  root.addEventListener("pointerdown", (e) => { if (e.isPrimary && !e.target.closest(".box, button, a, .end")) { drag = [e.clientX, e.clientY]; root.classList.add("dragging"); } });
  addEventListener("pointermove", (e) => {
    if (!drag) return;
    yawTo -= (e.clientX - drag[0]) * 0.005;
    if (e.pointerType === "mouse") pitchTo = Math.max(-1.2, Math.min(1.2, pitchTo + (e.clientY - drag[1]) * 0.004));
    drag = [e.clientX, e.clientY];
    stage.refresh();
  });
  for (const t of ["pointerup", "pointercancel"]) addEventListener(t, () => { drag = null; root.classList.remove("dragging"); });

  pick(hole);
  stage.start();
  if (globalThis.__STORY_TEST__) globalThis.__story = { get at() { return r; }, get ok() { return stage.ok; } };
}
