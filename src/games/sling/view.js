// วาดเกมเหวี่ยงยานบน canvas 2D
import { H, W, advance, bodyAt, launch } from "./sim.js";
import { speedOf } from "./rules.js";
import { hash, sprite } from "./sprites.js";

const INK = "#ece6da", DUST = "#9a9488", DISC = "#e3a15c", VOID = "#07080b"; // สีเดียวกับธีม
const TAU = Math.PI * 2;
const PREVIEW = 1.05; // วินาทีของเส้นบอกทาง

export function createView(canvas, calm) {
  const g = canvas.getContext("2d");
  let v = null, still = null, stillFor = null; // still = ฉากหลังที่เก็บไว้ (ด่านที่ดาวไม่ขยับ)

  // จอแนวตั้ง: หมุนฉาก 90 องศา ยิงจากล่างขึ้นบน
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight, d = Math.min(devicePixelRatio || 1, 2), tall = h > w;
    canvas.width = Math.max(1, Math.round(w * d));
    canvas.height = Math.max(1, Math.round(h * d));
    const s = tall ? Math.min(w / H, h / W) : Math.min(w / W, h / H);
    v = { d, tall, s, ox: (w - (tall ? H : W) * s) / 2, oy: (h - (tall ? W : H) * s) / 2 };
    still = null;
  }
  function useWorld(c) {
    const { d, tall, s, ox, oy } = v;
    if (tall) c.setTransform(0, -s * d, s * d, 0, ox * d, (oy + W * s) * d);
    else c.setTransform(s * d, 0, 0, s * d, ox * d, oy * d);
  }
  // จุดบนจอ (px ใน canvas) → จุดในฉาก
  function toWorld(px, py) {
    const x = (px - v.ox) / v.s, y = (py - v.oy) / v.s;
    return v.tall ? [W - y, x] : [x, y];
  }

  const disc = (c, x, y, r, style) => { c.fillStyle = style; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
  const ring = (x, y, r, style, width) => { g.strokeStyle = style; g.lineWidth = width; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); };
  function glow(x, y, from, to, rgb, stops) {
    const h = g.createRadialGradient(x, y, from, x, y, to);
    for (const [at, alpha] of stops) h.addColorStop(at, `rgba(${rgb},${alpha})`);
    disc(g, x, y, to, h);
  }

  // ตารางอวกาศที่บุ๋มเข้าหามวล
  function grid(c, bodies) {
    const bend = (x, y) => {
      let X = x, Y = y;
      for (const b of bodies) {
        const dx = b.x - x, dy = b.y - y, k = Math.min(0.82, ((b.mu / 1e7) * 7600) / (dx * dx + dy * dy + 5200));
        X += dx * k;
        Y += dy * k;
      }
      return [X, Y];
    };
    const OUT = 200, GAP = 50, FINE = 25;
    c.strokeStyle = "rgba(143,176,219,.24)";
    c.lineWidth = 1.2;
    c.beginPath();
    for (let x = -OUT; x <= W + OUT; x += GAP) for (let y = -OUT; y <= H + OUT; y += FINE) c[y === -OUT ? "moveTo" : "lineTo"](...bend(x, y));
    for (let y = -OUT; y <= H + OUT; y += GAP) for (let x = -OUT; x <= W + OUT; x += FINE) c[x === -OUT ? "moveTo" : "lineTo"](...bend(x, y));
    c.stroke();
  }
  function backdrop(level, bodies) {
    const paint = (c) => {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.fillStyle = VOID;
      c.fillRect(0, 0, canvas.width, canvas.height);
      useWorld(c);
      const seed = level.name.length;
      for (let i = 0; i < 260; i++) {
        const m = hash(i, 7);
        disc(c, hash(i, seed) * 2000 - 200, hash(i + 0.5, seed) * 1300 - 200, 0.7 + m * m * 1.5, m > 0.8 ? "rgba(200,214,240,.75)" : "rgba(236,226,206,.38)");
      }
      grid(c, bodies);
    };
    if (level.bodies.some((b) => b.orbit)) return paint(g);
    if (!still || stillFor !== level) {
      still = Object.assign(document.createElement("canvas"), { width: canvas.width, height: canvas.height });
      stillFor = level;
      paint(still.getContext("2d"));
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(still, 0, 0);
    useWorld(g);
  }

  function hole({ x, y, r }) {
    glow(x, y, r * 0.9, r * 3.6, "214,120,64", [[0, 0.55], [0.25, 0.22], [1, 0]]);
    const loops = (from, to, count, gap, alpha, width) => {
      for (let i = 0; i < count; i++) {
        const q = 1.35 + i * gap;
        g.strokeStyle = `rgba(255,${220 - i * 6},${168 - i * 7},${alpha * (1 - i / (count + 1))})`;
        g.lineWidth = r * width;
        g.beginPath();
        g.ellipse(0, 0, r * q * 1.35, r * q * 0.36, 0, from, to);
        g.stroke();
      }
    };
    g.save();
    g.translate(x, y);
    g.rotate(-0.3);
    loops(0, TAU, 22, 0.08, 0.34, 0.08); // จานด้านหลัง
    disc(g, 0, 0, r, "rgb(0,0,0)");
    ring(0, 0, r * 1.06, "rgba(255,226,184,.95)", 2.4);
    loops(0.06, Math.PI - 0.06, 14, 0.09, 0.5, 0.09); // จานด้านหน้า
    g.restore();
  }
  function body(b) {
    if (b.kind === "hole") return hole(b);
    if (b.kind === "sun" || b.kind === "blue") glow(b.x, b.y, b.r * 0.8, b.r * 3, b.kind === "sun" ? "255,186,110" : "160,192,240", [[0, 0.5], [0.3, 0.14], [1, 0]]);
    g.save();
    g.translate(b.x, b.y);
    if (v.tall) g.rotate(Math.PI / 2); // แสงมาจากซ้ายบนของจอเสมอ
    g.drawImage(sprite(b.kind), -b.r, -b.r, 2 * b.r, 2 * b.r);
    g.restore();
  }
  function station({ to: [x, y], toR: r }, t, pulse) {
    glow(x, y, 0, r * 1.5, "227,161,92", [[0, 0.2], [1, 0]]);
    g.save();
    g.translate(x, y);
    ring(0, 0, r, DISC, 2.5);
    g.rotate(calm ? 0 : t * 0.25);
    for (let i = 0; i < 4; i++) {
      g.rotate(Math.PI / 2);
      g.strokeStyle = INK; g.lineWidth = 7; g.beginPath(); g.arc(0, 0, r * 0.62, 0.22, Math.PI / 2 - 0.22); g.stroke();
      g.strokeStyle = DUST; g.lineWidth = 3; g.beginPath(); g.moveTo(r * 0.16, 0); g.lineTo(r * 0.56, 0); g.stroke();
    }
    disc(g, 0, 0, r * 0.17, INK);
    g.restore();
    if (pulse > 0) ring(x, y, r + (1 - pulse) * 150, `rgba(227,161,92,${pulse})`, 4);
  }
  function dust([x, y], i, t) {
    const R = 17 * (calm ? 1 : 1 + 0.12 * Math.sin(t * 2.4 + i * 2));
    glow(x, y, 0, 34, "236,230,218", [[0, 0.35], [1, 0]]);
    g.fillStyle = INK;
    g.beginPath();
    for (let j = 0; j < 8; j++) { const a = (j * Math.PI) / 4, q = j % 2 ? R * 0.24 : R; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
    g.closePath();
    g.fill();
  }
  function probe(x, y, a) {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.fillStyle = INK;
    g.beginPath(); g.moveTo(17, 0); g.lineTo(-10, 9); g.lineTo(-5, 0); g.lineTo(-10, -9); g.closePath(); g.fill();
    disc(g, -8, 0, 3.4, DISC);
    g.restore();
  }
  function dashed(pts, style, width, dash) {
    if (pts.length < 2) return;
    g.strokeStyle = style; g.lineWidth = width; g.setLineDash(dash);
    g.beginPath();
    pts.forEach((p, i) => g[i ? "lineTo" : "moveTo"](p[0], p[1]));
    g.stroke();
    g.setLineDash([]);
  }
  // เล็ง: เส้นจุดบอกทางช่วงแรก + วงกำลัง
  function aiming({ level, step, aim, pulling }) {
    const p = launch(level, aim.a, speedOf(level, aim.p), step), dots = [];
    const steps = Math.round((level.preview ?? PREVIEW) * 120);
    for (let i = 1; i <= steps && !p.end; i++) { advance(level, p); if (i % 9 === 0) dots.push([p.x, p.y]); }
    dots.forEach(([x, y], i) => disc(g, x, y, 3.2, `rgba(236,230,218,${0.85 * (1 - i / (dots.length + 1))})`));
    const [x, y] = level.from, back = 40 + 180 * aim.p;
    ring(x, y, 30, "rgba(154,148,136,.5)", 2);
    g.strokeStyle = DISC; g.lineWidth = 5; g.beginPath(); g.arc(x, y, 30, aim.a - aim.p * Math.PI, aim.a + aim.p * Math.PI); g.stroke();
    if (pulling) dashed([[x, y], [x - Math.cos(aim.a) * back, y - Math.sin(aim.a) * back]], "rgba(227,161,92,.55)", 2, [6, 7]);
    probe(x, y, aim.a);
  }

  // s = สถานะทั้งหมดของเกม (ดู game.js)
  function draw(s, now) {
    const t = now / 1000, { level } = s, bodies = level.bodies.map((b) => bodyAt(b, s.step));
    backdrop(level, bodies);
    g.lineCap = g.lineJoin = "round";
    for (const { orbit: o } of level.bodies) if (o) { g.setLineDash([4, 10]); ring(o.x, o.y, o.r, "rgba(154,148,136,.22)", 1.5); g.setLineDash([]); }
    dashed(s.ghost, "rgba(154,148,136,.4)", 2, [3, 9]); // ทางของครั้งก่อน
    bodies.forEach(body);
    station(level, t, s.pulse);
    level.stars.forEach((p, i) => { if (!s.got[i]) dust(p, i, t); });
    for (let i = 1; i < s.trail.length; i++) {
      const k = i / s.trail.length;
      g.strokeStyle = `rgba(227,161,92,${k * k * 0.95})`; g.lineWidth = 1 + 3.4 * k;
      g.beginPath(); g.moveTo(...s.trail[i - 1]); g.lineTo(...s.trail[i]); g.stroke();
    }
    if (s.mode === "aim") aiming(s);
    else if (s.probe && !s.probe.end) probe(s.probe.x, s.probe.y, Math.atan2(s.probe.vy, s.probe.vx));
    for (const b of s.bits) disc(g, b.x, b.y, b.r * b.life, `rgba(${b.rgb},${b.life})`);
  }
  return { draw, resize, toWorld };
}
