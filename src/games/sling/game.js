// ส่วนควบคุมเกมเหวี่ยงยาน: เล็ง ยิง เดินเวลา เปลี่ยนด่าน (กติกาอยู่ใน sim.js / rules.js, ภาพอยู่ใน view.js)
import { DT, advance, launch } from "./sim.js";
import { LEVELS } from "./levels.js";
import { levelScore, speedOf } from "./rules.js";
import { createView } from "./view.js";
import { createBoard } from "../board.js";

const PULL = 300; // ลากไกลเท่านี้ = กำลังเต็ม (หน่วยของฉาก)
const DEAD = 12; // ลากสั้นกว่านี้ยังไม่นับ
const TRAIL = 420; // จุดของหางยาน
const SKIP_AFTER = 6; // พลาดกี่ครั้งถึงให้ข้ามด่าน
const SAY = { crash: "Too close. You hit it.", swallowed: "The black hole kept you.", lost: "Lost in deep space.", late: "Out of time." };
const count = (got) => got.filter(Boolean).length;
const clamp01 = (x) => Math.min(1, Math.max(0, x));

export function startSlingshot(root) {
  const $ = (name) => root.querySelector(`[data-el="${name}"]`);
  const canvas = $("canvas"), card = $("card"), next = $("next"), skip = $("skip"), say = $("say");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const view = createView(canvas, calm);
  const board = createBoard(root, "slingshot");

  let n = 0, total = 0, tries = 0, shots = [], shot = null, begun = false, drag = null, finger = 0, last = 0, spare = 0, cardTimer = 0;
  // สิ่งที่ view ต้องรู้: mode = aim (เล็ง) / fly (บิน) / won (ผ่านด่าน)
  const s = { level: LEVELS[0], mode: "aim", step: 0, aim: { a: 0, p: 0.6 }, pulling: false, probe: null, got: [], trail: [], ghost: [], bits: [], pulse: 0 };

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
    drag = null;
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
    drag = null;
    s.pulling = false;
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
      (ask ? root.querySelector(".save-form input") : next).focus();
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

  // ---------- เมาส์และนิ้ว: ดึงกลับแล้วปล่อย ----------
  const at = (e) => { const b = canvas.getBoundingClientRect(); return view.toWorld(e.clientX - b.left, e.clientY - b.top); };
  const pull = (e) => { const [x, y] = at(e); return [drag[0] - x, drag[1] - y]; };
  canvas.addEventListener("pointerdown", (e) => {
    if (drag || s.mode !== "aim" || e.button !== 0) return;
    drag = at(e);
    finger = e.pointerId; // นิ้วที่สองไม่เกี่ยว
    try { canvas.setPointerCapture(e.pointerId); } catch { /* นิ้วยกไปแล้ว */ }
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== finger) return;
    const [dx, dy] = pull(e), d = Math.hypot(dx, dy);
    s.pulling = d > DEAD;
    if (s.pulling) s.aim = { a: Math.atan2(dy, dx), p: clamp01((d - DEAD) / PULL) };
  });
  canvas.addEventListener("pointerup", (e) => {
    if (e.pointerId !== finger) return;
    const go = drag && s.pulling;
    drag = null;
    s.pulling = false;
    if (go) fire();
  });
  canvas.addEventListener("pointercancel", (e) => { if (e.pointerId === finger) { drag = null; s.pulling = false; } });

  // ---------- แป้นพิมพ์ ----------
  const KEYS = {
    ArrowLeft: (k) => { s.aim.a -= 0.0175 * k; },
    ArrowRight: (k) => { s.aim.a += 0.0175 * k; },
    ArrowUp: (k) => { s.aim.p = clamp01(s.aim.p + 0.02 * k); },
    ArrowDown: (k) => { s.aim.p = clamp01(s.aim.p - 0.02 * k); },
    " ": fire,
    Enter: fire,
  };
  canvas.addEventListener("keydown", (e) => {
    if (!Object.hasOwn(KEYS, e.key)) return;
    e.preventDefault();
    if (e.repeat && KEYS[e.key] === fire) return; // กดค้างไม่ยิงซ้ำ
    if (s.mode === "aim") KEYS[e.key](e.shiftKey ? 0.2 : 1);
  });

  next.addEventListener("click", goOn);
  skip.addEventListener("click", skipLevel);
  addEventListener("resize", view.resize);
  view.resize();
  load(0);
  requestAnimationFrame(frame);
  // ใช้ทดสอบเท่านั้น
  if (globalThis.__GAME_TEST__) globalThis.__sling = { shoot({ a, p, s: step }) { s.step = step; s.aim = { a, p }; fire(); }, get mode() { return s.mode; } };
}
