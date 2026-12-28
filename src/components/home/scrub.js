// ภาพที่เดินเรื่องตามเมาส์ (ไม่ได้ชี้ = เดินตามการเลื่อนหน้า)
// แต่ละเรื่องเป็นภาพยาวแผ่นเดียว มี 12 เฟรมเรียงลงล่าง (วาดโดย tools/share/story-frames.mjs)
export const FRAMES = 12, FRAME_W = 800, FRAME_H = 450;
export const FALL_FROM = 26; // เฟรมแรกของหลุมดำอยู่ห่างกี่เท่าของขอบฟ้าเหตุการณ์ (เฟรมสุดท้าย = 1)
const STAR = ["A cold cloud", "A young star", "Burning hydrogen", "A red supergiant", "An onion of fire", "Supernova", "A black hole is left"];
const clamp01 = (x) => Math.min(1, Math.max(0, x));

// ตำแหน่งในเรื่อง 0..1 → เฟรมล่าง และความจางของเฟรมถัดไป
export function frameAt(at) {
  const x = clamp01(at) * (FRAMES - 1), i = Math.min(FRAMES - 2, Math.floor(x)), f = clamp01((x - i - 0.2) / 0.6);
  return { i, mix: f * f * (3 - 2 * f) };
}

export function labelAt(story, at) {
  if (story === "star") return STAR[Math.round(clamp01(at) * (STAR.length - 1))];
  const r = FALL_FROM ** (1 - clamp01(at));
  return r < 1.03 ? "The horizon" : `${r.toFixed(r < 10 ? 1 : 0)} × horizon`;
}

export function startScrub(card, { calm }) {
  const canvas = card.querySelector("canvas"), sheet = card.querySelector("img"), label = card.querySelector(".now"), bar = card.querySelector(".bar i");
  const g = canvas.getContext("2d");
  let at = 0, to = 0, over = false, busy = false, ready = false;

  function paint() {
    const { i, mix } = frameAt(at);
    g.globalAlpha = 1;
    g.drawImage(sheet, 0, i * FRAME_H, FRAME_W, FRAME_H, 0, 0, FRAME_W, FRAME_H);
    g.globalAlpha = mix;
    if (mix) g.drawImage(sheet, 0, (i + 1) * FRAME_H, FRAME_W, FRAME_H, 0, 0, FRAME_W, FRAME_H);
    bar.style.transform = `scaleX(${at})`;
    const text = labelAt(card.dataset.story, at);
    if (label.textContent !== text) label.textContent = text;
  }
  function run() {
    const d = to - at;
    busy = Math.abs(d) > 0.0005;
    at = busy && !calm ? at + d * 0.13 : to;
    paint();
    if (busy) requestAnimationFrame(run);
  }
  function go() { if (ready && !busy) { busy = true; requestAnimationFrame(run); } }
  function byScroll() {
    if (over) return;
    const b = card.getBoundingClientRect(), h = innerHeight * 0.86;
    to = clamp01((h - b.top) / (h + b.height * 0.1));
    go();
  }

  card.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    over = true;
    const b = canvas.getBoundingClientRect();
    to = clamp01(((e.clientX - b.left) / b.width) * 1.08 - 0.04); // เผื่อขอบ ให้ถึงต้นและจบเรื่องได้ง่าย
    go();
  });
  card.addEventListener("pointerleave", () => { over = false; byScroll(); });
  addEventListener("scroll", byScroll, { passive: true });
  addEventListener("resize", byScroll);
  // ภาพโหลดเองเมื่อเข้าใกล้จอ (loading="lazy")
  sheet.decode().then(() => { ready = true; canvas.classList.add("on"); byScroll(); at = to; paint(); }).catch(() => { /* โหลดไม่ได้: เหลือชื่อเรื่องกับลิงก์ */ });
}
