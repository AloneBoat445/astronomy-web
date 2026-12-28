// ส่วนควบคุมเกมเหวี่ยงยาน: เล็ง ยิง เดินเวลา เปลี่ยนด่าน (กติกาอยู่ใน sim.js / rules.js, ภาพอยู่ใน view.js)
import { DT, advance, launch } from "./sim.js";
import { LEVELS } from "./levels.js";
import { levelScore, speedOf } from "./rules.js";
import { createView } from "./view.js";
import { bindAim } from "./aim.js";
import { createBoard } from "../board.js";

const TRAIL = 420; // จุดของหางยาน
const SKIP_AFTER = 6; // พลาดกี่ครั้งถึงให้ข้ามด่าน
export const SAY = { crash: "Too close. You hit it.", swallowed: "The black hole kept you.", lost: "Lost in deep space.", late: "Out of time." };
const count = (got) => got.filter(Boolean).length;

export function startSlingshot(root) {
  const $ = (name) => root.querySelector(`[data-el="${name}"]`);
  const canvas = $("canvas"), card = $("card"), next = $("next"), skip = $("skip"), say = $("say");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const view = createView(canvas, calm);
  const board = createBoard(root, "slingshot");

  let n = 0, total = 0, tries = 0, shots = [], shot = null, begun = false, last = 0, spare = 0, cardTimer = 0;
  // สิ่งที่ view ต้องรู้: mode = aim (เล็ง) / fly (บิน) / won (ผ่านด่าน)
  const s = { level: LEVELS[0], mode: "aim", step: 0, aim: { a: 0, p: 0.6 }, pulling: false, probe: null, got: [], trail: [], ghost: [], bits: [], pulse: 0 };
  const aiming = bindAim(canvas, view.toWorld, s, fire);

  function hud() {
    $("level").textContent = `${n + 1} of ${LEVELS.length}`;
    $("score").textContent = total;
    $("tries").textContent = tries;
    $("stars").textContent = `${count(s.got)} of 3`;
    skip.hidden = tries < SKIP_AFTER || s.mode === "won";
  }

  function load(i) {
    n = i;
    tries = 0;
    aiming.cancel();
    const level = LEVELS[i], a = Math.atan2(level.to[1] - level.from[1], level.to[0] - level.from[0]);
    Object.assign(s, { level, mode: "aim", step: 0, aim: { a, p: 0.6 }, pulling: false, probe: null, got: [false, false, false], trail: [], ghost: [], bits: [], pulse: 0 });
    $("name").textContent = level.name;
    $("hint").textContent = level.hint;
    say.textContent = "";
    clearTimeout(cardTimer);
    card.hidden = true;
    hud();
  }
  function restart() { total = 0; shots = []; begun = false; load(0); }

  function spray(x, y, rgb, many, speed) {
    if (calm) return;
    for (let i = 0; i < many; i++) {
      const a = Math.random() * Math.PI * 2, v = speed * (0.2 + Math.random());
      s.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 2 + Math.random() * 4, rgb, life: 1 });
    }
  }

  function fire() {
    if (s.mode !== "aim") return;
    if (!begun) { begun = true; board.begin(); }
    tries++;
    aiming.cancel();
    shot = { a: s.aim.a, p: s.aim.p, s: s.step }; // จำค่าที่ยิงจริงไว้ส่งให้ server ตรวจ
    s.probe = launch(s.level, shot.a, speedOf(s.level, shot.p), shot.s);
    s.got = [false, false, false];
    s.trail = [[s.probe.x, s.probe.y]];
    s.mode = "fly";
    say.textContent = "";
    hud();
  }

  function home() {
    const stars = count(s.got), points = levelScore(tries, stars, s.probe.step - s.probe.start);
    s.mode = "won";
    s.pulse = 1;
    total += points;
    shots.push({ ...shot, n: tries });
    spray(...s.level.to, "227,161,92", 40, 160);
    showCard(n === LEVELS.length - 1 ? "You made it through" : "Home", `${tries} ${tries === 1 ? "try" : "tries"}, ${stars} of 3 stars: ${points} points.`);
  }
  function miss() {
    if (s.probe.end === "crash") spray(s.probe.x, s.probe.y, "236,200,160", 46, 220);
    say.textContent = SAY[s.probe.end];
    Object.assign(s, { mode: "aim", trail: [], got: [false, false, false] });
  }
  function land() {
    s.ghost = s.trail.filter((_, i) => i % 2 === 0);
    if (s.probe.end === "home") home();
    else miss();
    hud();
  }

  function showCard(title, text) {
    const over = n === LEVELS.length - 1;
    $("title").textContent = title;
    $("text").textContent = over ? `${text} Final score: ${total}.` : text;
    $("fact").textContent = s.level.fact ?? "";
    next.textContent = over ? "Play again" : "Next level";
    $("final").hidden = !over;
    const ask = over && board.end(total, shots); // จบเกม: ส่งการยิงทั้งหมดให้ server ตรวจ
    cardTimer = setTimeout(() => {
      card.hidden = false;
      const byFinger = matchMedia("(pointer: coarse)").matches; // นิ้ว: แป้นพิมพ์ไม่เด้งบังคะแนน
      (ask && !byFinger ? root.querySelector(".save-form input") : next).focus({ preventScroll: true });
    }, calm ? 0 : 700);
  }
  function goOn() {
    if (n === LEVELS.length - 1) restart();
    else load(n + 1);
    canvas.focus({ preventScroll: true });
  }
  // ข้ามด่าน: ได้ 0 คะแนน (ด่านสุดท้าย = จบเกม)
  function skipLevel() {
    if (s.mode === "won") return;
    shots.push(null);
    if (n < LEVELS.length - 1) return goOn();
    s.mode = "won";
    showCard("The end", "You skipped the last level.");
    hud();
  }

  function fixedStep() {
    if (s.mode !== "fly") { s.step++; return; } // ดาวเคลื่อนที่ต่อแม้ยังเล็งอยู่
    const before = count(s.got);
    advance(s.level, s.probe);
    s.step = s.probe.step;
    if (count(s.probe.got) > before) { s.got = [...s.probe.got]; spray(s.probe.x, s.probe.y, "236,230,218", 14, 90); hud(); }
    if (s.step % 2 === 0) { s.trail.push([s.probe.x, s.probe.y]); if (s.trail.length > TRAIL) s.trail.shift(); }
    if (s.probe.end) land();
  }
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); // สลับแท็บนาน ๆ ไม่กระโดด
    last = now;
    for (spare += dt; spare >= DT; spare -= DT) fixedStep();
    for (const b of s.bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt * 1.1; }
    s.bits = s.bits.filter((b) => b.life > 0);
    s.pulse = Math.max(0, s.pulse - dt * 0.9);
    view.draw(s, now);
  }

  next.addEventListener("click", goOn);
  skip.addEventListener("click", skipLevel);
  addEventListener("resize", view.resize);
  view.resize();
  load(0);
  requestAnimationFrame(frame);
  // ใช้ทดสอบเท่านั้น
  if (globalThis.__GAME_TEST__) globalThis.__sling = { shoot({ a, p, s: step }) { s.step = step; s.aim = { a, p }; fire(); }, get mode() { return s.mode; } };
}
