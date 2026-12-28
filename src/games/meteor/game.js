// ส่วนควบคุมเกม: รับแป้นพิมพ์, เดินเวลา, สั่งวาด (render.js), จัดการ leaderboard
import { createState, step, typeChar, cancelTarget } from "./logic.js";
import { isInteractive, newChars } from "./view.js";
import { createRenderer, createFx, updateFx, explode, fireBeam } from "./render.js";
import { cleanName, getTop, submitScore } from "../../lib/scores.js";
import { beginPlay, sendScore, worldTop } from "../../lib/online.js";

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
    form: root.querySelector(".save-form"),
    name: root.querySelector(".save-form input"),
    board: root.querySelectorAll("[data-board]"),
    boardTitle: root.querySelector("[data-board-title]"),
    boardNote: root.querySelector("[data-board-note]"),
    saved: root.querySelector("[data-saved]"),
    publicNote: root.querySelector("[data-public]"),
    hint: root.querySelector(".hint"),
    stage: root.querySelector(".stage"),
  };

  let state = createState();
  let playing = false;
  let last = 0;
  let raf = 0;
  let clock = 0;          // เวลาเกม (วินาที) ใช้กับอนิเมชัน
  let fx = createFx();    // อนุภาคและเอฟเฟกต์ทั้งหมด
  let muzzle = { x: 0, y: 0 }; // จุดยิงเลเซอร์บนดาวเคราะห์
  let world = null;       // Top 10 ออนไลน์ (null = ใช้ไม่ได้ → แสดงของเครื่องนี้)
  let kept = null;        // รอบที่เก็บในเครื่องไปแล้ว
  let round = null;       // รหัสรอบเล่นจาก server (Promise)

  function draw() {
    muzzle = gfx.draw(state, fx, clock) || muzzle;
  }

  function resize() {
    gfx.resize();
    draw();
  }

  async function loadWorld() {
    world = await worldTop(GAME);
    renderBoard();
  }

  // เก็บในเครื่องก่อนเสมอ แล้วค่อยส่งขึ้นตารางออนไลน์
  async function save(rawName, score, play) {
    const name = cleanName(rawName);
    if (kept !== play) submitScore(GAME, name, score); // กดส่งซ้ำไม่เก็บซ้ำ
    kept = play;
    ui.form.hidden = true;
    renderBoard({ name, score });
    const ticket = await play; // server ให้รหัสรอบมา = ตารางออนไลน์เปิดอยู่ แม้โหลดตารางไม่ทันตอนแรก
    if (!ticket && !world) return;
    const same = () => round === play && !playing; // ยังอยู่หน้าจบเกมรอบเดิม
    if (same()) ui.saved.textContent = "Sending your score...";
    const res = await sendScore({ game: GAME, play: ticket, name, score });
    if (res?.top) world = res.top;
    if (!same()) return renderBoard();
    if (!res && ticket) ui.form.hidden = false; // เน็ตหลุด: ให้กดส่งใหม่ได้
    ui.saved.textContent = !res?.top ? "Saved on this device. The world board did not take it this time."
      : res.top.some((e) => e.name === res.name && e.score === score) ? "You are on the world board!" : "Sent. Not in the top 10 yet.";
    renderBoard({ name: res?.name ?? name, score });
  }

  // แสดงตาราง Top 10 (ใช้ textContent กันโค้ดแปลกในชื่อ)
  // me = แถวของเราที่เพิ่งบันทึก
  function renderBoard(me) {
    const top = world ?? getTop(GAME);
    const mine = me ? top.findIndex((e) => e.name === me.name && e.score === me.score) : -1;
    ui.publicNote.hidden = !world;
    ui.boardTitle.textContent = world ? "World top 10" : "Top 10 on this device";
    const best = getTop(GAME)[0]?.score;
    ui.boardNote.textContent = !world ? "Scores are saved in this browser."
      : best ? `Your best on this device: ${best}.` : "Finish a game to join the board.";
    ui.board.forEach((ol) => {
      ol.replaceChildren();
      if (!top.length) {
        const li = document.createElement("li");
        li.className = "empty"; li.textContent = "No scores yet. Be the first!";
        ol.append(li);
      }
      top.forEach((e, i) => {
        const li = document.createElement("li");
        if (i === mine) li.className = "me";
        const n = document.createElement("span"); n.textContent = e.name;
        const s = document.createElement("b"); s.textContent = e.score;
        li.append(n, s); ol.append(li);
      });
    });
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

  function play() {
    state = createState(); fx = createFx(); clock = 0;
    round = beginPlay(GAME);
    playing = true;
    ui.start.hidden = true; ui.over.hidden = true;
    input.value = ""; input.focus({ preventScroll: true });
    last = performance.now(); hud();
    cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
  }

  function gameOver() {
    playing = false;
    ui.final.textContent = state.score;
    ui.form.hidden = state.score <= 0;
    ui.saved.textContent = "";
    ui.over.hidden = false;
    renderBoard();
    if (!ui.form.hidden) ui.name.focus({ preventScroll: true });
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
  ui.form.addEventListener("submit", (e) => {
    e.preventDefault();
    save(ui.name.value, state.score, round);
  });
  document.addEventListener("visibilitychange", () => {
    if (!playing) return;
    if (document.hidden) cancelAnimationFrame(raf);
    else { last = performance.now(); raf = requestAnimationFrame(frame); }
  });
  addEventListener("resize", resize);

  resize(); hud(); renderBoard(); loadWorld();
}
