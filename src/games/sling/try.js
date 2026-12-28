// ลองยิงด่านแรกได้ไม่จำกัด ไม่มีคะแนน (ช่องบนหน้าแรก และหน้าที่หาไม่เจอ)
import { DT, advance, launch } from "./sim.js";
import { LEVELS } from "./levels.js";
import { speedOf } from "./rules.js";
import { createView } from "./view.js";
import { bindAim } from "./aim.js";

const REST = 2600; // ms ค้างไว้ดูหลังถึงสถานี
const MISS = { crash: "Too close. You hit it. Try again.", lost: "Lost in deep space. Try again.", late: "Out of time. Try again." };

// say(text) = แสดงข้อความ, home(stars) = ข้อความตอนถึงสถานี
export function startTry(canvas, { say, home }) {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const view = createView(canvas, calm), level = LEVELS[0];
  const clean = () => ({ mode: "aim", probe: null, got: [false, false, false], trail: [] });
  const s = { level, step: 0, aim: { a: 0, p: 0.5 }, pulling: false, ghost: [], bits: [], pulse: 0, ...clean() };
  let seen = false, last = 0, spare = 0;
  const aiming = bindAim(canvas, view.toWorld, s, fire);

  function fire() {
    if (s.mode !== "aim") return;
    aiming.cancel();
    const probe = launch(level, s.aim.a, speedOf(level, s.aim.p), s.step);
    Object.assign(s, clean(), { mode: "fly", probe, trail: [[probe.x, probe.y]] });
    say("Gravity has it now.");
  }
  function land() {
    s.ghost = s.trail.filter((_, i) => i % 2 === 0);
    if (s.probe.end !== "home") { say(MISS[s.probe.end]); Object.assign(s, clean()); return; }
    s.mode = "won";
    s.pulse = 1;
    say(home(s.got.filter(Boolean).length));
    setTimeout(() => Object.assign(s, clean()), REST);
  }
  function tick() {
    if (s.mode !== "fly") { s.step++; return; }
    advance(level, s.probe);
    s.step = s.probe.step;
    s.got = [...s.probe.got];
    if (s.step % 2 === 0) s.trail.push([s.probe.x, s.probe.y]);
    if (s.probe.end) land();
  }
  function frame(now) {
    if (!seen) return; // ไม่อยู่บนจอ = ไม่วาด
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    for (spare += dt; spare >= DT; spare -= DT) tick();
    s.pulse = Math.max(0, s.pulse - dt * 0.9);
    view.draw(s, now);
  }
  new IntersectionObserver((list) => {
    const was = seen;
    seen = list.at(-1).isIntersecting;
    if (!seen || was) return;
    view.resize();
    last = performance.now();
    requestAnimationFrame(frame);
  }).observe(canvas);
  addEventListener("resize", view.resize);
  if (globalThis.__GAME_TEST__) globalThis.__try = { shoot(a, p) { s.step = 0; s.aim = { a, p }; fire(); }, get mode() { return s.mode; } };
}
