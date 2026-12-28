// พิสูจน์ว่าทุกด่านของเกมเหวี่ยงยานผ่านได้ และหาที่วางละอองดาวบนเส้นทางที่ผ่านจริง
// ใช้: node tools/games/solve-sling.mjs          → รายงานความยากและพิกัดดาว (คัดลอกไปใส่ levels.js เอง)
//      node tools/games/solve-sling.mjs --save   → บันทึกวิธีผ่านลง tests/games/sling-solutions.json
import { writeFileSync } from "node:fs";
import { DT, H, W, advance, fly, launch } from "../../src/games/sling/sim.js";
import { LEVELS } from "../../src/games/sling/levels.js";
import { speedOf } from "../../src/games/sling/rules.js";

const ANGLES = 240, POWERS = 24, EDGE = 40, TAU = 2 * Math.PI;
const save = process.argv.includes("--save");
const found = [];

function trace(L, s) {
  const p = launch(L, s.a, speedOf(L, s.p), s.s), pts = [];
  let turn = 0, len = 0, last = Math.atan2(p.vy, p.vx), inside = true;
  while (!p.end) {
    const { x, y } = p;
    advance(L, p);
    len += Math.hypot(p.x - x, p.y - y);
    const h = Math.atan2(p.vy, p.vx);
    turn += Math.abs(h - last - TAU * Math.round((h - last) / TAU));
    last = h;
    pts.push([p.x, p.y, len]);
    if (p.x < EDGE || p.x > W - EDGE || p.y < EDGE || p.y > H - EDGE) inside = false;
  }
  return { pts, turn, len, inside, sec: (p.step - p.start) * DT };
}

for (const [n, level] of LEVELS.entries()) {
  // --save ใช้ดาวที่วางไว้แล้ว: เลือกวิธีที่เก็บครบ
  const L = save ? level : { ...level, stars: [] };
  const period = Math.max(0, ...L.bodies.map((b) => b.orbit?.period ?? 0));
  const starts = period ? [...Array(8).keys()].map((k) => Math.round((k * period) / 8 / DT)) : [0];
  const wins = new Map();
  for (const s of starts) for (let i = 0; i < ANGLES; i++) for (let j = 0; j < POWERS; j++) {
    const shot = { a: (i / ANGLES) * TAU, p: j / (POWERS - 1), s };
    const p = fly(L, shot.a, speedOf(L, shot.p), s);
    if (p.end === "home") wins.set(`${s}:${i}:${j}`, { ...shot, got: p.got.filter(Boolean).length });
  }
  let best = null;
  for (const [key, shot] of wins) {
    const [s, i, j] = key.split(":").map(Number);
    const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => wins.has(`${s}:${(i + a + ANGLES) % ANGLES}:${j + b}`)).length;
    const t = trace(L, shot);
    if (!t.inside) continue;
    // อยากได้: พลาดนิดหน่อยก็ยังผ่าน เส้นทางโค้งสวย และไม่นานเกินไป
    const rank = near + Math.min(t.turn, 3.2) * 0.9 - t.sec * 0.12 + (save ? shot.got * 100 : 0);
    if (!best || rank > best.rank) best = { rank, near, shot, ...t };
  }
  if (!best) { console.log(n + 1, level.name, "NO SOLUTION"); process.exitCode = 1; continue; }
  const stars = [0.3, 0.56, 0.8].map((f) => best.pts.find((q) => q[2] >= best.len * f).slice(0, 2).map(Math.round));
  const { a, p, s, got } = best.shot;
  found.push({ a, p, s });
  console.log(n + 1, level.name, `${((100 * wins.size) / (starts.length * ANGLES * POWERS)).toFixed(2)}% of shots win`, save ? `stars ${got}` : JSON.stringify(stars));
}
if (save) writeFileSync(new URL("../../tests/games/sling-solutions.json", import.meta.url), `${JSON.stringify(found, null, 1)}\n`);
