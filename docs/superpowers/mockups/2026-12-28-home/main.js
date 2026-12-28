import { LEVELS } from "/home/claude/aw/src/games/sling/levels.js";
import { DT, advance, launch } from "/home/claude/aw/src/games/sling/sim.js";
import { speedOf } from "/home/claude/aw/src/games/sling/rules.js";
import { createView } from "/home/claude/aw/src/games/sling/view.js";
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (x) => Math.min(1, Math.max(0, x));

// ---------- ภาพที่เดินเรื่องตามเมาส์ (หรือตามการเลื่อนหน้าเมื่อไม่ได้ชี้) ----------
const FRAMES = 12, FW = 800, FH = 450;
for (const card of document.querySelectorAll(".story")) {
  const cv = card.querySelector("canvas"), g = cv.getContext("2d"), out = card.querySelector(".now"), bar = card.querySelector(".bar i");
  const names = card.dataset.names.split("|"), sheet = new Image();
  let at = 0, to = 0, over = false, on = false;
  const paint = () => {
    const x = at * (FRAMES - 1), i = Math.min(FRAMES - 2, Math.floor(x)), f = clamp((x - i - 0.2) / 0.6);
    g.globalAlpha = 1; g.drawImage(sheet, 0, i * FH, FW, FH, 0, 0, FW, FH);
    g.globalAlpha = f * f * (3 - 2 * f); g.drawImage(sheet, 0, (i + 1) * FH, FW, FH, 0, 0, FW, FH);
    bar.style.transform = `scaleX(${at})`;
    const r = 26 ** (1 - at); // ระยะของเฟรมหลุมดำ (เท่าของขอบฟ้าเหตุการณ์)
    const t = card.dataset.fall ? (r < 1.03 ? "The horizon" : `${r.toFixed(r < 10 ? 1 : 0)} × horizon`) : names[Math.min(names.length - 1, Math.round(at * (names.length - 1)))]; if (out.textContent !== t) out.textContent = t;
  };
  const byScroll = () => { const b = card.getBoundingClientRect(); to = clamp((innerHeight * 0.86 - b.top) / (innerHeight * 0.86 + b.height * 0.1)); };
  const run = () => { if (!on) return; const d = to - at; if (Math.abs(d) > 0.0005) { at += calm ? d : d * 0.13; paint(); requestAnimationFrame(run); } else { at = to; paint(); on = false; } };
  const go = () => { if (sheet.complete && !on) { on = true; requestAnimationFrame(run); } };
  sheet.onload = () => { byScroll(); at = to; paint(); };
  sheet.src = card.dataset.sheet;
  card.addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; over = true; const b = cv.getBoundingClientRect(); to = clamp((e.clientX - b.left) / b.width * 1.08 - 0.04); go(); });
  card.addEventListener("pointerleave", () => { over = false; byScroll(); go(); });
  addEventListener("scroll", () => { if (!over) { byScroll(); go(); } }, { passive: true });
}

// ---------- ลองยิงหนึ่งนัด ----------
const cv = document.getElementById("try"), say = document.getElementById("say"), view = createView(cv, calm), level = LEVELS[0];
const s = { level, mode: "aim", step: 0, aim: { a: 0, p: 0.5 }, pulling: false, probe: null, got: [false, false, false], trail: [], ghost: [], bits: [], pulse: 0 };
const MISS = { crash: "Too close. You hit it. Try again.", lost: "Lost in deep space. Try again.", late: "Out of time. Try again." };
let drag = null, finger = 0, last = 0, spare = 0, seen = false, reset = 0;
const fire = () => { if (s.mode !== "aim") return; s.probe = launch(level, s.aim.a, speedOf(level, s.aim.p), s.step); s.got = [false, false, false]; s.trail = [[s.probe.x, s.probe.y]]; s.mode = "fly"; s.pulling = false; drag = null; say.textContent = "Gravity has it now."; };
const land = () => {
  s.ghost = s.trail.filter((_, i) => i % 2 === 0);
  if (s.probe.end === "home") { s.mode = "won"; s.pulse = 1; const n = s.got.filter(Boolean).length; say.textContent = `Home, with ${n} of 3 stars. Seven harder levels are waiting.`; clearTimeout(reset); reset = setTimeout(() => { s.mode = "aim"; s.trail = []; s.got = [false, false, false]; }, 2600); }
  else { say.textContent = MISS[s.probe.end]; s.mode = "aim"; s.trail = []; s.got = [false, false, false]; }
};
const tick = () => { if (s.mode !== "fly") { s.step++; return; } advance(level, s.probe); s.step = s.probe.step; s.got = [...s.probe.got]; if (s.step % 2 === 0) s.trail.push([s.probe.x, s.probe.y]); if (s.probe.end) land(); };
const frame = (now) => { if (!seen) return; requestAnimationFrame(frame); const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now; for (spare += dt; spare >= DT; spare -= DT) tick(); s.pulse = Math.max(0, s.pulse - dt * 0.9); view.draw(s, now); };
new IntersectionObserver(([e]) => { const was = seen; seen = e.isIntersecting; if (seen && !was) { view.resize(); last = performance.now(); requestAnimationFrame(frame); } }).observe(cv);
addEventListener("resize", view.resize);
const at = (e) => { const b = cv.getBoundingClientRect(); return view.toWorld(e.clientX - b.left, e.clientY - b.top); };
cv.addEventListener("pointerdown", (e) => { if (drag || s.mode !== "aim" || e.button !== 0) return; drag = at(e); finger = e.pointerId; cv.setPointerCapture?.(e.pointerId); });
cv.addEventListener("pointermove", (e) => { if (!drag || e.pointerId !== finger) return; const [x, y] = at(e), dx = drag[0] - x, dy = drag[1] - y, d = Math.hypot(dx, dy); s.pulling = d > 12; if (s.pulling) s.aim = { a: Math.atan2(dy, dx), p: clamp((d - 12) / 300) }; });
cv.addEventListener("pointerup", (e) => { if (e.pointerId !== finger) return; const ok = drag && s.pulling; drag = null; s.pulling = false; if (ok) fire(); });
cv.addEventListener("pointercancel", () => { drag = null; s.pulling = false; });
cv.addEventListener("keydown", (e) => { const k = { ArrowLeft: () => (s.aim.a -= 0.02), ArrowRight: () => (s.aim.a += 0.02), ArrowUp: () => (s.aim.p = clamp(s.aim.p + 0.02)), ArrowDown: () => (s.aim.p = clamp(s.aim.p - 0.02)), " ": fire, Enter: fire }[e.key]; if (!k) return; e.preventDefault(); if (s.mode === "aim" && !(e.repeat && k === fire)) k(); });
window.__try = { shoot(a, p) { s.step = 0; s.aim = { a, p }; fire(); }, get mode() { return s.mode; } };
