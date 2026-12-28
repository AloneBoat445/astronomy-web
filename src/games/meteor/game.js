// ส่วนควบคุมเกม: รับแป้นพิมพ์, เดินเวลา, สั่งวาด (render.js), ตารางคะแนน (../board.js)
import { createState, step, typeChar, cancelTarget } from "./logic.js";
import { isInteractive, newChars } from "./view.js";
import { createRenderer, createFx, updateFx, explode, fireBeam } from "./render.js";
import { createBoard } from "../board.js";
import { createKeys } from "./keys.js";

const GAME = "meteor";

export function startMeteorGame(root) {
  const canvas = root.querySelector("canvas");
  const gfx = createRenderer(canvas);
  const input = root.querySelector(".type-input");
  const ui = {
    score: root.querySelector("[data-score]"),
    lives: root.querySelector("[data-lives]"),
    level: root.querySelector("[data-level]"),
    start: root.querySelector(".ov-start"),
    over: root.querySelector(".ov-over"),
    final: root.querySelector("[data-final]"),
    name: root.querySelector(".save-form input"),
    hint: root.querySelector(".hint"),
    stage: root.querySelector(".stage"),
  };

  const finger = matchMedia("(pointer: coarse)").matches; // เล่นด้วยนิ้ว = ใช้แป้นในเกม
  if (finger) input.inputMode = "none"; // ไม่เปิดแป้นของเครื่อง (คีย์บอร์ดจริงยังพิมพ์ได้)
  let state = createState();
  let playing = false;
  let last = 0;
  let raf = 0;
  let clock = 0;          // เวลาเกม (วินาที) ใช้กับอนิเมชัน
  let fx = createFx();    // อนุภาคและเอฟเฟกต์ทั้งหมด
  let muzzle = { x: 0, y: 0 }; // จุดยิงเลเซอร์บนดาวเคราะห์
  const board = createBoard(root, GAME);

  function draw() {
    muzzle = gfx.draw(state, fx, clock) || muzzle;
  }

  function resize() {
    gfx.resize();
    draw();
  }

  function hud() {
    ui.score.textContent = state.score;
    ui.lives.textContent = "♥".repeat(state.lives) + "♡".repeat(Math.max(0, 3 - state.lives));
    ui.level.textContent = state.level;
  }

  // ตำแหน่งจริงบนจอของอุกกาบาต
  function at(m) {
    const { W, H } = gfx.size();
    return { x: m.x * W, y: m.y * H, r: 12 + m.word.length * 1.8 };
  }

  function frame(now) {
    const dt = Math.min(now - last, 100);
    last = now;
    clock += dt / 1000;
    const before = state;
    state = step(state, dt);
    if (state.lives < before.lives) { fx.hit = 1; fx.shake = 1; }
    if (state.level > before.level) fx.banner = { text: `LEVEL ${state.level}`, life: 1.4 };
    const { W, H } = gfx.size();
    updateFx(fx, dt, state.meteors, W, H);
    draw(); hud();
    if (state.over) return gameOver();
    raf = requestAnimationFrame(frame);
  }

  let over = -1e4; // เวลาที่จบเกม: นิ้วที่ยังพิมพ์รัวอยู่ต้องไม่ไปกดเริ่มใหม่
  function play() {
    if (performance.now() - over < 900) return;
    state = createState(); fx = createFx(); clock = 0;
    board.begin();
    playing = true;
    ui.start.hidden = true; ui.over.hidden = true;
    root.classList.add("play");
    resize();
    if (finger) root.scrollIntoView({ block: "start", behavior: "instant" }); // สนามกับแป้นอยู่ในจอพอดี
    input.value = ""; input.focus({ preventScroll: true });
    last = performance.now(); hud();
    cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
  }

  function gameOver() {
    playing = false;
    over = performance.now();
    root.classList.remove("play");
    resize();
    ui.final.textContent = state.score;
    ui.over.hidden = false;
    if (board.end(state.score) && !finger) ui.name.focus({ preventScroll: true }); // นิ้ว: แป้นไม่เด้งบังคะแนน
  }

  function handleText(text) {
    if (!playing) return;
    for (const ch of text) {
      if (/^[a-z]$/i.test(ch)) {
        const before = state;
        state = typeChar(state, ch);
        if (state === before) continue;
        if (state.destroyed > before.destroyed) {
          // พิมพ์ครบคำ: ยิงแล้วระเบิด
          const gone = before.meteors.find((m) => !state.meteors.includes(m) && m.typed === m.word.length - 1);
          if (gone) {
            const p = at(gone);
            fireBeam(fx, muzzle, p.x, p.y);
            explode(fx, p.x, p.y, p.r, state.score - before.score);
          }
        } else {
          // พิมพ์ถูก 1 ตัว: ยิงเลเซอร์ใส่ลูกที่เล็งอยู่
          const m = state.meteors.find((x) => x.typed > 0);
          if (m) { const p = at(m); fireBeam(fx, muzzle, p.x, p.y); }
        }
        ui.hint.hidden = true;
      } else if (/\p{L}/u.test(ch)) {
        ui.hint.hidden = false; // แป้นภาษาอื่น เช่น ไทย
      }
    }
    hud();
  }

  // รับตัวอักษรจากช่อง input ที่ซ่อนไว้ (ใช้ได้ทั้งคอมและมือถือ)
  // มือถือบางเครื่องส่งข้อความสะสมระหว่าง composition -> อ่านเฉพาะตัวที่เพิ่มมา
  let seen = "";
  input.addEventListener("input", (e) => {
    const v = input.value;
    handleText(newChars(seen, v));
    if (e.isComposing) seen = v;
    else { input.value = ""; seen = ""; }
  });
  input.addEventListener("compositionend", () => { input.value = ""; seen = ""; });
  createKeys(root.querySelector(".keys"), handleText, () => { if (playing) state = cancelTarget(state); });
  // Backspace / Escape = เลิกเล็งอุกกาบาตลูกนี้
  input.addEventListener("keydown", (e) => {
    if (playing && (e.key === "Backspace" || e.key === "Escape")) {
      e.preventDefault();
      state = cancelTarget(state);
    }
  });
  ui.stage.addEventListener("pointerdown", () => playing && input.focus({ preventScroll: true }));
  root.querySelectorAll("[data-play]").forEach((b) => b.addEventListener("click", play));
  addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !playing && !ui.start.hidden && !isInteractive(e.target)) { e.preventDefault(); play(); }
  });
  document.addEventListener("visibilitychange", () => {
    if (!playing) return;
    if (document.hidden) cancelAnimationFrame(raf);
    else { last = performance.now(); raf = requestAnimationFrame(frame); }
  });
  addEventListener("resize", () => {
    resize();
    if (playing && finger) root.scrollIntoView({ block: "start", behavior: "instant" }); // หมุนจอระหว่างเล่น
  });

  resize(); hud();
}
