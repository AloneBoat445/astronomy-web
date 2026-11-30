// ส่วนแสดงผลของเกม: วาด canvas, รับแป้นพิมพ์, จัดการ leaderboard
import { createState, step, typeChar, cancelTarget } from "./logic.js";
import { labelY, isInteractive, newChars } from "./view.js";
import { getTop, submitScore } from "../../lib/scores.js";

const GAME = "meteor";

export function startMeteorGame(root) {
  const canvas = root.querySelector("canvas");
  const ctx = canvas.getContext("2d");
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
    hint: root.querySelector(".hint"),
    stage: root.querySelector(".stage"),
  };

  let state = createState();
  let playing = false;
  let last = 0;
  let raf = 0;
  let flash = 0;
  let sparks = [];
  const stars = Array.from({ length: 140 }, () => [Math.random(), Math.random(), Math.random()]);
  let W = 0, H = 0;

  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }

  // แสดงตาราง Top 10 (ใช้ textContent กันโค้ดแปลกในชื่อ)
  function renderBoard() {
    const top = getTop(GAME);
    ui.board.forEach((ol) => {
      ol.replaceChildren();
      if (!top.length) {
        const li = document.createElement("li");
        li.className = "empty"; li.textContent = "No scores yet. Be the first!";
        ol.append(li);
      }
      top.forEach((e) => {
        const li = document.createElement("li");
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

  function boom(m) {
    const x = m.x * W, y = m.y * H;
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2, v = 60 + Math.random() * 180;
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1 });
    }
  }

  function draw() {
    if (!W) return;
    ctx.fillStyle = "#04050d"; ctx.fillRect(0, 0, W, H);
    for (const [sx, sy, b] of stars) {
      ctx.fillStyle = `rgba(220,225,255,${0.2 + b * 0.6})`;
      ctx.fillRect(sx * W, sy * H, b > 0.85 ? 2 : 1, b > 0.85 ? 2 : 1);
    }
    // ดาวเคราะห์ที่ต้องปกป้อง
    const g = ctx.createRadialGradient(W / 2, H * 1.9, H * 0.2, W / 2, H * 1.9, H);
    g.addColorStop(0, "#1b3a7a"); g.addColorStop(0.92, "#2b6fd6"); g.addColorStop(1, "rgba(80,180,255,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(W / 2, H * 1.9, H, 0, Math.PI * 2); ctx.fill();

    const target = state.meteors.findIndex((m) => m.typed > 0);
    state.meteors.forEach((m, i) => {
      const x = m.x * W, y = m.y * H, r = 9 + m.word.length * 1.4;
      // หางไฟ
      const tg = ctx.createLinearGradient(x, y, x, y - r * 5);
      tg.addColorStop(0, "rgba(255,150,70,.55)"); tg.addColorStop(1, "rgba(255,150,70,0)");
      ctx.fillStyle = tg; ctx.beginPath();
      ctx.moveTo(x - r * 0.8, y); ctx.lineTo(x + r * 0.8, y); ctx.lineTo(x, y - r * 5); ctx.fill();
      // ก้อนหิน
      const rg = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, 1, x, y, r);
      rg.addColorStop(0, "#c9a07a"); rg.addColorStop(1, "#3a2a22");
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      // คำ
      ctx.font = "600 16px 'Space Grotesk', system-ui, sans-serif";
      const done = m.word.slice(0, m.typed), rest = m.word.slice(m.typed);
      const tw = ctx.measureText(m.word).width;
      let lx = Math.min(Math.max(x - tw / 2, 6), W - tw - 6);
      const ly = labelY(y, r, H);
      ctx.fillStyle = i === target ? "rgba(124,108,255,.35)" : "rgba(5,6,15,.6)";
      ctx.fillRect(lx - 6, ly - 15, tw + 12, 21);
      ctx.fillStyle = "#38bdf8"; ctx.fillText(done, lx, ly);
      ctx.fillStyle = "#f4f5ff"; ctx.fillText(rest, lx + ctx.measureText(done).width, ly);
    });

    for (const s of sparks) {
      ctx.fillStyle = `rgba(255,${180 + s.life * 60},120,${s.life})`;
      ctx.fillRect(s.x, s.y, 3, 3);
    }
    if (flash > 0) { ctx.fillStyle = `rgba(255,60,60,${flash * 0.35})`; ctx.fillRect(0, 0, W, H); }
  }

  function frame(now) {
    const dt = Math.min(now - last, 100);
    last = now;
    const before = state;
    state = step(state, dt);
    if (state.lives < before.lives) flash = 1;
    flash = Math.max(0, flash - dt / 400);
    sparks = sparks
      .map((s) => ({ ...s, x: s.x + (s.vx * dt) / 1000, y: s.y + (s.vy * dt) / 1000, life: s.life - dt / 700 }))
      .filter((s) => s.life > 0);
    draw(); hud();
    if (state.over) return gameOver();
    raf = requestAnimationFrame(frame);
  }

  function play() {
    state = createState(); sparks = []; flash = 0;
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
        if (state.destroyed > before.destroyed) {
          const gone = before.meteors.find((m) => !state.meteors.includes(m) && m.typed === m.word.length - 1);
          if (gone) boom(gone);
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
    submitScore(GAME, ui.name.value, state.score);
    ui.form.hidden = true;
    renderBoard();
  });
  document.addEventListener("visibilitychange", () => {
    if (!playing) return;
    if (document.hidden) cancelAnimationFrame(raf);
    else { last = performance.now(); raf = requestAnimationFrame(frame); }
  });
  addEventListener("resize", resize);

  resize(); hud(); renderBoard();
}
