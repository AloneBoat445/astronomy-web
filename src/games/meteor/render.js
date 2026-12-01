// วาดฉากเกม Meteor Typing: พื้นหลัง, ดาวเคราะห์, อุกกาบาต, เอฟเฟกต์
import { labelY, hashWord, meteorShape } from "./view.js";

const TAU = Math.PI * 2;
const FONT = "600 16px 'Space Grotesk', system-ui, sans-serif";

// ---------- พื้นหลัง (วาดครั้งเดียวต่อขนาดจอ แล้วใช้ซ้ำ) ----------
function buildBackdrop(W, H, dpr) {
  const c = document.createElement("canvas");
  c.width = W * dpr; c.height = H * dpr;
  const g = c.getContext("2d");
  g.scale(dpr, dpr);
  g.fillStyle = "#03040b"; g.fillRect(0, 0, W, H);
  // เนบิวลา: ก้อนสีจาง ๆ หลายก้อน
  const blobs = [
    [0.2, 0.25, 0.55, "rgba(124,108,255,0.16)"],
    [0.78, 0.18, 0.45, "rgba(56,189,248,0.10)"],
    [0.62, 0.55, 0.5, "rgba(200,80,180,0.08)"],
    [0.1, 0.7, 0.4, "rgba(56,120,248,0.08)"],
  ];
  for (const [x, y, r, col] of blobs) {
    const rg = g.createRadialGradient(x * W, y * H, 0, x * W, y * H, r * Math.max(W, H));
    rg.addColorStop(0, col); rg.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = rg; g.fillRect(0, 0, W, H);
  }
  // ดาวไกลมาก (ไม่ขยับ)
  for (let i = 0; i < (W * H) / 1800; i++) {
    const b = Math.random();
    g.fillStyle = `rgba(210,215,255,${0.15 + b * 0.35})`;
    g.fillRect(Math.random() * W, Math.random() * H, 1, 1);
  }
  return c;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext("2d");
  let W = 0, H = 0, dpr = 1, backdrop = null;
  // ดาว 2 ชั้นที่เลื่อนลง (parallax) + กะพริบ
  const layers = [
    { speed: 6, size: 1.2, stars: Array.from({ length: 90 }, () => [Math.random(), Math.random(), Math.random() * TAU]) },
    { speed: 16, size: 2, stars: Array.from({ length: 35 }, () => [Math.random(), Math.random(), Math.random() * TAU]) },
  ];
  const cities = Array.from({ length: 70 }, () => [Math.random() * 0.8 + 0.1, Math.random()]);
  const shapes = new Map();

  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    backdrop = W && H ? buildBackdrop(W, H, dpr) : null;
  }

  const size = () => ({ W, H });

  function planet(t, hit) {
    const R = Math.max(W * 1.1, 520);
    const cx = W / 2, cy = H * 0.93 + R; // ยอดดาวอยู่ที่ 93% ของความสูงจอ
    // ชั้นบรรยากาศเรืองแสง
    const atm = ctx.createRadialGradient(cx, cy, R * 0.99, cx, cy, R * 1.06);
    atm.addColorStop(0, "rgba(90,190,255,0.55)"); atm.addColorStop(1, "rgba(90,190,255,0)");
    ctx.fillStyle = atm; ctx.beginPath(); ctx.arc(cx, cy, R * 1.06, 0, TAU); ctx.fill();
    // ผิวดาว
    const surf = ctx.createRadialGradient(cx, cy - R * 0.9, R * 0.1, cx, cy, R);
    surf.addColorStop(0, "#2f86e8"); surf.addColorStop(0.6, "#1a4a9e"); surf.addColorStop(1, "#0b1f4d");
    ctx.fillStyle = surf; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill();
    // ไฟเมืองบนขอบดาว
    for (const [u, b] of cities) {
      const a = -Math.PI / 2 + (u - 0.5) * 0.9;
      const x = cx + Math.cos(a) * (R - 4 - b * 10), y = cy + Math.sin(a) * (R - 4 - b * 10);
      const tw = 0.5 + 0.5 * Math.sin(t * 2 + u * 40);
      ctx.fillStyle = `rgba(255,214,140,${0.25 + 0.5 * tw * b})`;
      ctx.fillRect(x, y, 1.6, 1.6);
    }
    // เกราะสีแดงตอนโดนชน
    if (hit > 0) {
      ctx.strokeStyle = `rgba(255,70,90,${hit * 0.9})`;
      ctx.lineWidth = 3 + hit * 6;
      ctx.beginPath(); ctx.arc(cx, cy, R * 1.02, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    }
    return { x: cx, y: cy - R }; // จุดยิงเลเซอร์ (ยอดดาว)
  }

  function rock(m, x, y, r, t) {
    const seed = hashWord(m.word);
    if (!shapes.has(m.word)) shapes.set(m.word, meteorShape(seed, 13));
    const shape = shapes.get(m.word);
    const rot = t * (0.6 + (seed % 7) * 0.12) * (seed % 2 ? 1 : -1);
    // แสงรอบตัว
    const halo = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 2.4);
    halo.addColorStop(0, "rgba(255,140,60,0.35)"); halo.addColorStop(1, "rgba(255,90,40,0)");
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(x, y, r * 2.4, 0, TAU); ctx.fill();
    // ตัวหิน
    ctx.save();
    ctx.translate(x, y); ctx.rotate(rot);
    ctx.beginPath();
    shape.forEach((k, i) => {
      const a = (i / shape.length) * TAU;
      i ? ctx.lineTo(Math.cos(a) * r * k, Math.sin(a) * r * k) : ctx.moveTo(Math.cos(a) * r * k, Math.sin(a) * r * k);
    });
    ctx.closePath();
    const body = ctx.createRadialGradient(-r * 0.4, -r * 0.5, r * 0.1, 0, 0, r * 1.1);
    body.addColorStop(0, "#d8b08a"); body.addColorStop(0.5, "#7a5a44"); body.addColorStop(1, "#261a14");
    ctx.fillStyle = body; ctx.fill();
    ctx.save(); ctx.clip();
    // หลุมบนหิน
    for (let i = 0; i < 3; i++) {
      const a = ((seed >> (i * 3)) % 628) / 100, d = r * (0.25 + i * 0.18);
      ctx.fillStyle = "rgba(20,12,8,0.45)";
      ctx.beginPath(); ctx.arc(Math.cos(a) * d, Math.sin(a) * d, r * (0.14 + i * 0.04), 0, TAU); ctx.fill();
    }
    ctx.restore();
    // ขอบร้อนด้านล่าง (ด้านที่พุ่งลง)
    ctx.strokeStyle = "rgba(255,170,90,0.55)"; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.restore();
  }

  function reticle(x, y, r, t) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(t * 2);
    ctx.strokeStyle = "rgba(56,189,248,0.9)"; ctx.lineWidth = 2;
    const R = r * 1.9;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath(); ctx.arc(0, 0, R, i * (Math.PI / 2) + 0.2, i * (Math.PI / 2) + 1.1); ctx.stroke();
    }
    ctx.restore();
  }

  function label(m, x, y, r, isTarget) {
    ctx.font = FONT;
    const done = m.word.slice(0, m.typed), rest = m.word.slice(m.typed);
    const tw = ctx.measureText(m.word).width;
    const lx = Math.min(Math.max(x - tw / 2, 8), W - tw - 8);
    const ly = labelY(y, r, H);
    ctx.fillStyle = isTarget ? "rgba(40,30,110,0.85)" : "rgba(4,6,16,0.7)";
    ctx.strokeStyle = isTarget ? "rgba(56,189,248,0.8)" : "rgba(140,150,255,0.25)";
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(lx - 8, ly - 16, tw + 16, 23, 11); ctx.fill(); ctx.stroke();
    if (done) {
      ctx.save(); ctx.shadowColor = "#38bdf8"; ctx.shadowBlur = 10;
      ctx.fillStyle = "#7fe0ff"; ctx.fillText(done, lx, ly); ctx.restore();
    }
    ctx.fillStyle = "#f4f5ff"; ctx.fillText(rest, lx + ctx.measureText(done).width, ly);
  }

  // วาดทั้งฉาก
  function draw(state, fx, t) {
    if (!W || !H) return null;
    ctx.save();
    if (fx.shake > 0) {
      const s = fx.shake * 9;
      ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    }
    ctx.drawImage(backdrop, 0, 0, W, H);
    for (const L of layers) {
      for (const st of L.stars) {
        const y = ((st[1] * H + t * L.speed) % H + H) % H;
        const tw = 0.55 + 0.45 * Math.sin(t * 2.2 + st[2]);
        ctx.fillStyle = `rgba(230,235,255,${0.35 * tw + 0.15})`;
        ctx.fillRect(st[0] * W, y, L.size, L.size);
      }
    }

    // อนุภาคหางไฟ (ใต้หิน)
    ctx.globalCompositeOperation = "lighter";
    for (const p of fx.trail) {
      const a = p.life;
      ctx.fillStyle = `rgba(255,${Math.round(120 + 100 * a)},${Math.round(40 + 60 * a)},${a * 0.55})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.4 + a * 0.6), 0, TAU); ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";

    const muzzle = planet(t, fx.hit);

    const target = state.meteors.findIndex((m) => m.typed > 0);
    const pos = state.meteors.map((m) => ({ m, x: m.x * W, y: m.y * H, r: 12 + m.word.length * 1.8 }));
    pos.forEach(({ m, x, y, r }) => rock(m, x, y, r, t));
    if (target >= 0) reticle(pos[target].x, pos[target].y, pos[target].r, t);

    // เลเซอร์
    ctx.globalCompositeOperation = "lighter";
    for (const b of fx.beams) {
      ctx.strokeStyle = `rgba(80,200,255,${b.life * 0.35})`; ctx.lineWidth = 7 * b.life;
      ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();
      ctx.strokeStyle = `rgba(220,250,255,${b.life})`; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();
    }
    // วงคลื่นระเบิด
    for (const w of fx.waves) {
      ctx.strokeStyle = `rgba(255,200,140,${w.life * 0.8})`; ctx.lineWidth = 3 * w.life + 1;
      ctx.beginPath(); ctx.arc(w.x, w.y, w.r, 0, TAU); ctx.stroke();
      const core = ctx.createRadialGradient(w.x, w.y, 0, w.x, w.y, w.r * 0.8);
      core.addColorStop(0, `rgba(255,240,200,${w.life * 0.6})`); core.addColorStop(1, "rgba(255,120,40,0)");
      ctx.fillStyle = core; ctx.beginPath(); ctx.arc(w.x, w.y, w.r * 0.8, 0, TAU); ctx.fill();
    }
    // ประกายไฟ
    for (const s of fx.sparks) {
      ctx.fillStyle = `rgba(255,${Math.round(180 + 70 * s.life)},${Math.round(120 * s.life)},${s.life})`;
      ctx.fillRect(s.x - 1.5, s.y - 1.5, 3, 3);
    }
    ctx.globalCompositeOperation = "source-over";
    // เศษหิน
    for (const d of fx.debris) {
      ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.rot);
      ctx.fillStyle = `rgba(150,110,80,${d.life})`;
      ctx.fillRect(-d.size / 2, -d.size / 2, d.size, d.size * 0.7);
      ctx.restore();
    }

    pos.forEach(({ m, x, y, r }, i) => label(m, x, y, r, i === target));

    // คะแนนลอย
    ctx.font = "700 18px 'Space Grotesk', system-ui, sans-serif";
    ctx.textAlign = "center";
    for (const p of fx.popups) {
      ctx.fillStyle = `rgba(255,230,140,${p.life})`;
      ctx.fillText(p.text, p.x, p.y);
    }
    // ป้ายเลเวล
    if (fx.banner) {
      const a = Math.min(1, fx.banner.life * 2);
      ctx.font = "700 46px 'Space Grotesk', system-ui, sans-serif";
      ctx.save(); ctx.shadowColor = "#7c6cff"; ctx.shadowBlur = 24;
      ctx.fillStyle = `rgba(235,235,255,${a})`;
      ctx.fillText(fx.banner.text, W / 2, H * 0.42);
      ctx.restore();
    }
    ctx.textAlign = "start";
    // จอแดงตอนเสียชีวิต
    if (fx.hit > 0) {
      const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
      v.addColorStop(0, "rgba(255,40,60,0)"); v.addColorStop(1, `rgba(255,40,60,${fx.hit * 0.45})`);
      ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
    return muzzle;
  }

  return { resize, draw, size };
}

// ---------- ระบบเอฟเฟกต์ (อนุภาค) ----------
export function createFx() {
  return { trail: [], sparks: [], debris: [], waves: [], beams: [], popups: [], banner: null, shake: 0, hit: 0 };
}

const MAX_PARTICLES = 900;

export function updateFx(fx, dtMs, meteors, W, H) {
  const dt = dtMs / 1000;
  // ปล่อยหางไฟจากอุกกาบาตทุกลูก
  for (const m of meteors) {
    const r = 12 + m.word.length * 1.8;
    for (let i = 0; i < 3; i++) {
      fx.trail.push({
        x: m.x * W + (Math.random() - 0.5) * r * 0.8,
        y: m.y * H - r * 0.3,
        vx: (Math.random() - 0.5) * 8,
        vy: -4 - Math.random() * 8, // แทบอยู่กับที่ -> อุกกาบาตทิ้งไว้เป็นทางยาว
        size: r * (0.3 + Math.random() * 0.3),
        life: 1,
      });
    }
  }
  const age = (list, rate) => {
    for (const p of list) {
      p.x += (p.vx || 0) * dt; p.y += (p.vy || 0) * dt; p.life -= dt * rate;
    }
    return list.filter((p) => p.life > 0);
  };
  fx.trail = age(fx.trail, 0.9).slice(-MAX_PARTICLES);
  fx.sparks = age(fx.sparks, 1.4);
  for (const d of fx.debris) { d.vy += 260 * dt; d.rot += d.spin * dt; }
  fx.debris = age(fx.debris, 0.9);
  for (const w of fx.waves) w.r += 260 * dt;
  fx.waves = fx.waves.map((w) => ({ ...w, life: w.life - dt * 2 })).filter((w) => w.life > 0);
  fx.beams = fx.beams.map((b) => ({ ...b, life: b.life - dt * 6 })).filter((b) => b.life > 0);
  for (const p of fx.popups) p.y -= 40 * dt;
  fx.popups = fx.popups.map((p) => ({ ...p, life: p.life - dt * 0.9 })).filter((p) => p.life > 0);
  if (fx.banner) { fx.banner.life -= dt * 0.7; if (fx.banner.life <= 0) fx.banner = null; }
  fx.shake = Math.max(0, fx.shake - dt * 3);
  fx.hit = Math.max(0, fx.hit - dt * 2);
}

export function explode(fx, x, y, r, points) {
  fx.waves.push({ x, y, r: r, life: 1 });
  for (let i = 0; i < 40; i++) {
    const a = Math.random() * TAU, v = 80 + Math.random() * 260;
    fx.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1 });
  }
  for (let i = 0; i < 10; i++) {
    const a = Math.random() * TAU, v = 60 + Math.random() * 140;
    fx.debris.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, rot: 0, spin: (Math.random() - 0.5) * 10, size: 3 + Math.random() * r * 0.35, life: 1 });
  }
  fx.popups.push({ x, y: y - r - 10, text: `+${points}`, life: 1 });
  fx.shake = Math.max(fx.shake, 0.5);
}

export function fireBeam(fx, from, x, y) {
  fx.beams.push({ x1: from.x, y1: from.y, x2: x, y2: y, life: 1 });
}
