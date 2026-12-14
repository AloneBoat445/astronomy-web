// ฉากท้องฟ้า: ดาวพื้นหลังทั้งเว็บ + ภาพวัตถุในการเดินทางข้ามมาตราส่วน (วาดด้วยโค้ด)
import { rng } from "../map/rng.js";

// ---------- ข้อมูล (ทดสอบได้) ----------

// ดาวพื้นหลัง: จำนวนตามพื้นที่, เล็กและจาง (ไม่แย่งความสนใจ)
export function starfield(w, h, seed = "sky") {
  const r = rng(seed);
  const n = Math.round((w * h) / 2200);
  const out = [];
  for (let i = 0; i < n; i++) {
    const big = r() < 0.06;
    out.push({
      x: r() * w,
      y: r() * h,
      r: big ? 1.1 + r() * 0.5 : 0.4 + r() * 0.6,
      a: big ? 0.6 + r() * 0.3 : 0.15 + r() * 0.4,
      t: r(), // อุณหภูมิ: 0 แดงส้ม → 1 ฟ้าขาว
      z: 0.3 + r() * 0.7, // ความลึก (parallax)
    });
  }
  return out;
}

// แนวกลางแขนก้นหอย: มุม (เรเดียน) ที่ระยะ d จากใจกลาง (หน่วย: รัศมี 1)
export const armAngle = (d) => Math.log(d / 0.12) * 2.4;

// ดาราจักรกังหัน: แขนก้นหอยลอการิทึม 2 แขน + ใจกลางหนาแน่น (หน่วย: รัศมี 1)
// rotate = หมุนทุกจุดทวนเข็มนาฬิกา (เรเดียน); 0 = ผลเหมือนเดิมทุกบิต
export function galaxyPoints(n, seed = "mw", { rotate = 0 } = {}) {
  const r = rng(seed);
  const gauss = () => (r() + r() + r() - 1.5) / 1.5;
  const out = [];
  for (let i = 0; i < n; i++) {
    if (r() < 0.12) {
      // ดิสก์บาง ๆ ระหว่างแขน
      const d = Math.sqrt(r()) * 0.95, a = r() * Math.PI * 2;
      out.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, k: d });
      continue;
    }
    if (r() < 0.25) {
      // ใจกลาง (bulge)
      const d = Math.abs(gauss()) * 0.22;
      const a = r() * Math.PI * 2;
      out.push({ x: Math.cos(a) * d, y: Math.sin(a) * d * 0.8, k: 0 });
      continue;
    }
    const arm = r() < 0.5 ? 0 : Math.PI;
    const d = 0.12 + Math.pow(r(), 0.8) * 0.88;
    const a = arm + armAngle(d) + gauss() * 0.35;
    const rr = Math.min(1, Math.max(0, d + gauss() * (0.06 + d * 0.08))); // ไม่ให้หลุดขอบดิสก์
    out.push({ x: Math.cos(a) * rr, y: Math.sin(a) * rr, k: d });
  }
  if (!rotate) return out;
  const c = Math.cos(rotate), s = Math.sin(rotate);
  for (const p of out) {
    const { x, y } = p;
    p.x = x * c - y * s;
    p.y = x * s + y * c;
  }
  return out;
}

// เส้นการไหลของดาราจักรใน Laniakea: ทุกเส้นไหลเข้าหาจุดดึงดูดใหญ่ (Great Attractor)
export const ATTRACTOR = { x: 0.12, y: -0.05 };
export function flowLines(n, seed = "lk") {
  const r = rng(seed);
  const lines = [];
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2;
    let x = Math.cos(a) * (0.75 + r() * 0.25);
    let y = Math.sin(a) * (0.75 + r() * 0.25);
    const line = [{ x, y }];
    const curl = (r() < 0.5 ? -1 : 1) * (0.8 + r() * 1.2);
    for (let s = 0; s < 60; s++) {
      const dx = ATTRACTOR.x - x, dy = ATTRACTOR.y - y;
      const d = Math.hypot(dx, dy) || 1;
      const step = Math.min(0.045, d * 0.12);
      // ไหลเข้าหา + บิดเล็กน้อยให้เป็นเส้นโค้งแบบเส้นใย
      x += (dx / d) * step + (-dy / d) * step * curl * Math.min(1, d / 0.6);
      y += (dy / d) * step + (dx / d) * step * curl * Math.min(1, d / 0.6);
      line.push({ x, y });
    }
    lines.push(line);
  }
  return lines;
}

// สีดาวตามอุณหภูมิ (0 แดง → 1 ฟ้า): โทนหม่น ไม่สด
export function starTint(t) {
  if (t < 0.25) return [255, 196, 160];
  if (t < 0.7) return [255, 244, 228];
  return [206, 222, 255];
}

// ---------- วาด (ใช้ในเบราว์เซอร์) ----------

const TAU = Math.PI * 2;

// noise แบบง่ายสำหรับพื้นผิว
function noise2(seed) {
  const r = rng(seed);
  const g = Array.from({ length: 64 * 64 }, () => r());
  const at = (x, y) => g[((y & 63) << 6) | (x & 63)];
  const smooth = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    const fx = x - xi, fy = y - yi;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  return (x, y) => {
    let s = 0, amp = 0.5, f = 1;
    for (let i = 0; i < 5; i++) { s += amp * smooth(x * f, y * f); amp *= 0.5; f *= 2; }
    return s;
  };
}

// ทรงกลมที่มีแสงจากด้านซ้ายบน: วาดทีละพิกเซล
function sphere(ctx, cx, cy, R, colorAt, { light = [-0.55, -0.45, 0.7], rim = null } = {}) {
  const x0 = Math.floor(cx - R), y0 = Math.floor(cy - R), S = Math.ceil(R * 2);
  const img = ctx.createImageData(S, S);
  const L = Math.hypot(...light);
  const [lx, ly, lz] = light.map((v) => v / L);
  for (let j = 0; j < S; j++) {
    for (let i = 0; i < S; i++) {
      const nx = (i + x0 + 0.5 - cx) / R, ny = (j + y0 + 0.5 - cy) / R;
      const rr = nx * nx + ny * ny;
      if (rr > 1) continue;
      const nz = Math.sqrt(1 - rr);
      const lit = Math.max(0, nx * lx + ny * ly + nz * lz);
      const [cr, cg, cb] = colorAt(nx, ny, nz);
      let k = lit;
      let [ar, ag, ab] = [0, 0, 0];
      if (rim) { const f = Math.pow(1 - nz, 3) * lit; ar = rim[0] * f; ag = rim[1] * f; ab = rim[2] * f; }
      const edge = Math.min(1, (1 - Math.sqrt(rr)) * R); // ขอบเนียน
      const p = (j * S + i) * 4;
      img.data[p] = Math.min(255, cr * k + ar);
      img.data[p + 1] = Math.min(255, cg * k + ag);
      img.data[p + 2] = Math.min(255, cb * k + ab);
      img.data[p + 3] = 255 * edge;
    }
  }
  const tmp = new OffscreenCanvas(S, S);
  tmp.getContext("2d").putImageData(img, 0, 0);
  ctx.drawImage(tmp, x0, y0);
}

function glow(ctx, x, y, R, rgb, a = 1) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, R);
  g.addColorStop(0, `rgba(${rgb},${a})`);
  g.addColorStop(0.25, `rgba(${rgb},${a * 0.35})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill();
}

function label(ctx, x, y, text, color) {
  ctx.font = "500 13px 'IBM Plex Sans', system-ui, sans-serif";
  ctx.fillStyle = color;
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y);
}

function marker(ctx, x, y, text) {
  ctx.fillStyle = "#8fb0db";
  ctx.beginPath(); ctx.arc(x, y, 2.5, 0, TAU); ctx.fill();
  ctx.strokeStyle = "rgba(143,176,219,.6)"; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(x, y, 7, 0, TAU); ctx.stroke();
  if (text) label(ctx, x + 12, y, text, "#8fb0db");
}

// คน (ภาพเงา) สูงราว 1.7 m
function drawYou(ctx, s) {
  const c = s / 2;
  ctx.fillStyle = "#ece6da";
  ctx.beginPath(); ctx.arc(c, c - s * 0.2, s * 0.045, 0, TAU); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(c - s * 0.05, c - s * 0.14);
  ctx.lineTo(c + s * 0.05, c - s * 0.14);
  ctx.lineTo(c + s * 0.065, c + s * 0.06);
  ctx.lineTo(c + s * 0.035, c + s * 0.06);
  ctx.lineTo(c + s * 0.03, c + s * 0.26);
  ctx.lineTo(c - s * 0.03, c + s * 0.26);
  ctx.lineTo(c - s * 0.035, c + s * 0.06);
  ctx.lineTo(c - s * 0.065, c + s * 0.06);
  ctx.closePath(); ctx.fill();
  marker(ctx, c, c + s * 0.32, null);
}

// โลก: มหาสมุทร ทวีป เมฆ เส้นแบ่งกลางวันกลางคืน ขอบฟ้าบางสีฟ้า
function drawEarth(ctx, s) {
  const n = noise2("earth"), cl = noise2("clouds");
  const R = s * 0.36, c = s / 2;
  glow(ctx, c, c, R * 1.12, "120,170,255", 0.18);
  sphere(ctx, c, c, R, (x, y, z) => {
    const u = Math.atan2(x, z) * 3 + 10, v = y * 4 + 10;
    const land = n(u, v);
    const lat = Math.abs(y);
    let col = land > 0.52 ? (lat > 0.9 ? [230, 236, 240] : land > 0.62 ? [150, 128, 92] : [78, 104, 62]) : [22, 58, 110];
    const cloud = cl(u * 1.6 + 3, v * 1.6);
    if (cloud > 0.55) { const f = Math.min(1, (cloud - 0.55) * 4); col = col.map((cc) => cc + (245 - cc) * f * 0.85); }
    return col;
  }, { rim: [90, 150, 255] });
  marker(ctx, c + R * 0.18, c - R * 0.2, "you");
}

// ระบบสุริยะ: ดวงอาทิตย์ + วงโคจร 8 ดวง (ระยะแบบลอการิทึมให้เห็นครบ)
function drawSolar(ctx, s) {
  const c = s / 2, R = s * 0.45;
  glow(ctx, c, c, s * 0.08, "255,214,150", 0.9);
  ctx.fillStyle = "#fff2d8"; ctx.beginPath(); ctx.arc(c, c, 3.5, 0, TAU); ctx.fill();
  const planets = [
    { au: 0.39, col: "#b8aa98", r: 1.2 }, { au: 0.72, col: "#e8cf9a", r: 1.8 }, { au: 1, col: "#6f9fe0", r: 1.9, earth: true },
    { au: 1.52, col: "#d0794a", r: 1.5 }, { au: 5.2, col: "#d9b48a", r: 3.6 }, { au: 9.5, col: "#e6d29c", r: 3.1, ring: true },
    { au: 19.2, col: "#a9d8de", r: 2.4 }, { au: 30.1, col: "#6f8fd8", r: 2.4 },
  ];
  const rOf = (au) => R * (0.12 + 0.88 * Math.log(1 + au) / Math.log(31.1));
  planets.forEach((p, i) => {
    const r = rOf(p.au);
    ctx.strokeStyle = p.earth ? "rgba(143,176,219,.55)" : "rgba(154,148,136,.22)";
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(c, c, r, r * 0.42, 0, 0, TAU); ctx.stroke();
    const a = 0.6 + i * 1.7;
    const x = c + Math.cos(a) * r, y = c + Math.sin(a) * r * 0.42;
    ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(x, y, p.r, 0, TAU); ctx.fill();
    if (p.ring) { ctx.strokeStyle = "rgba(230,210,156,.7)"; ctx.beginPath(); ctx.ellipse(x, y, p.r * 2.2, p.r * 0.7, -0.3, 0, TAU); ctx.stroke(); }
    if (p.earth) marker(ctx, x, y, "Earth");
  });
}

// ดาวแคระแดง Proxima Centauri: ผิวเป็นเม็ด ขอบมืดลง + ดาวเคราะห์ b
function drawProxima(ctx, s) {
  const n = noise2("proxima");
  const c = s / 2, R = s * 0.26;
  glow(ctx, c, c, R * 2.1, "255,120,70", 0.35);
  // วงโคจรครึ่งหลัง (อยู่หลังดาว)
  ctx.strokeStyle = "rgba(154,148,136,.25)"; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.ellipse(c, c, R * 1.45, R * 0.38, -0.2, Math.PI, TAU); ctx.stroke();
  sphere(ctx, c, c, R, (x, y, z) => {
    const g = n(x * 9 + 20, y * 9 + 20);
    const limb = 0.55 + 0.45 * z; // ขอบมืดลง
    return [255 * limb, (96 + g * 70) * limb, (50 + g * 30) * limb];
  }, { light: [0, 0, 1] });
  // ดาวเคราะห์ Proxima b (ขนาดเกินจริงเพื่อให้เห็น)
  ctx.strokeStyle = "rgba(154,148,136,.25)";
  ctx.beginPath(); ctx.ellipse(c, c, R * 1.45, R * 0.38, -0.2, 0, Math.PI); ctx.stroke();
  const px = c - R * 0.55, py = c + R * 0.42;
  sphere(ctx, px, py, 5, () => [190, 150, 130], { light: [0, -0.3, 1] });
  label(ctx, px - 30, py + 18, "Proxima b", "#9a9488");
  // ดวงอาทิตย์อยู่ไกลออกไป 4.24 ปีแสง: จุดเล็ก ๆ
  marker(ctx, s * 0.12, s * 0.12, "the Sun");
}

// ทางช้างเผือก: ดาวหลายพันจุดเป็นแขนก้นหอย + ใจกลางเรืองเหลือง
function drawMilkyWay(ctx, s, tilt = 0) {
  const c = s / 2, R = s * 0.46;
  glow(ctx, c, c, R * 0.5, "255,220,170", 0.5);
  const pts = galaxyPoints(9000, "mw");
  const cs = Math.cos(tilt), sn = Math.sin(tilt);
  for (const p of pts) {
    const x = p.x * cs - p.y * sn, y = (p.x * sn + p.y * cs) * 0.62;
    const warm = p.k < 0.35;
    ctx.fillStyle = warm ? "rgba(255,226,186,.5)" : "rgba(196,212,255,.32)";
    ctx.fillRect(c + x * R, c + y * R, 1, 1);
  }
  // ดวงอาทิตย์อยู่บนแขน ห่างจากใจกลางราว 2/3
  const sx = 0.55 * cs - 0.32 * sn, sy = (0.55 * sn + 0.32 * cs) * 0.62;
  marker(ctx, c + sx * R, c + sy * R, "the Sun");
}

// Laniakea: เส้นใยของดาราจักรไหลเข้าหาจุดดึงดูดใหญ่
function drawLaniakea(ctx, s) {
  const c = s / 2, R = s * 0.46;
  const lines = flowLines(60, "lk");
  ctx.lineWidth = 0.8;
  const jr = rng("lk-dots");
  for (const line of lines) {
    // ดาราจักรเล็ก ๆ กระจายรอบเส้น
    ctx.fillStyle = "rgba(196,212,255,.35)";
    for (let i = 0; i < line.length; i++) {
      const p = line[i];
      for (let k = 0; k < 2; k++) ctx.fillRect(c + (p.x + (jr() - 0.5) * 0.06) * R, c + (p.y + (jr() - 0.5) * 0.06) * R, 1, 1);
    }
    ctx.strokeStyle = "rgba(196,212,255,.13)";
    ctx.beginPath();
    line.forEach((p, i) => (i ? ctx.lineTo(c + p.x * R, c + p.y * R) : ctx.moveTo(c + p.x * R, c + p.y * R)));
    ctx.stroke();
    // ดาราจักรเป็นจุดตามเส้น
    ctx.fillStyle = "rgba(236,230,218,.7)";
    for (let i = 0; i < line.length; i += 3) ctx.fillRect(c + line[i].x * R, c + line[i].y * R, 1.3, 1.3);
  }
  glow(ctx, c + ATTRACTOR.x * R, c + ATTRACTOR.y * R, R * 0.2, "227,161,92", 0.35);
  label(ctx, c + ATTRACTOR.x * R + 14, c + ATTRACTOR.y * R + 18, "Great Attractor", "#9a9488");
  marker(ctx, c - R * 0.5, c + R * 0.35, "the Milky Way");
}

// เอกภพที่สังเกตได้: ทรงกลมเต็มไปด้วยดาราจักร เราอยู่ตรงกลางเสมอ
function drawObservable(ctx, s) {
  const c = s / 2, R = s * 0.44, r = rng("obs");
  ctx.strokeStyle = "rgba(154,148,136,.35)"; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(c, c, R, 0, TAU); ctx.stroke();
  for (let i = 0; i < 2600; i++) {
    const d = Math.sqrt(r()) * R, a = r() * TAU;
    const [rr, g, b] = starTint(r());
    ctx.fillStyle = `rgba(${rr},${g},${b},${0.2 + r() * 0.5})`;
    ctx.fillRect(c + Math.cos(a) * d, c + Math.sin(a) * d, 1, 1);
  }
  // ขอบ = แสงแรกสุด (ไมโครเวฟพื้นหลัง) จาง ๆ อุ่น ๆ
  const g = ctx.createRadialGradient(c, c, R * 0.85, c, c, R);
  g.addColorStop(0, "rgba(227,161,92,0)"); g.addColorStop(1, "rgba(227,161,92,.18)");
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c, c, R, 0, TAU); ctx.fill();
  marker(ctx, c, c, "you");
}

// ใยจักรวาล: จุดรวมกระจุก (ปม) เชื่อมกันด้วยเส้นใย
function drawWeb(ctx, s) {
  const r = rng("web"), N = 26;
  const nodes = Array.from({ length: N }, () => ({ x: s * (0.08 + r() * 0.84), y: s * (0.08 + r() * 0.84) }));
  for (const a of nodes) {
    const near = nodes.map((b) => ({ b, d: Math.hypot(a.x - b.x, a.y - b.y) })).sort((p, q) => p.d - q.d).slice(1, 4);
    for (const { b } of near) {
      // ดาราจักรเรียงตามเส้นใย
      for (let k = 0; k < 40; k++) {
        const t = r();
        const x = a.x + (b.x - a.x) * t + (r() - 0.5) * 6, y = a.y + (b.y - a.y) * t + (r() - 0.5) * 6;
        ctx.fillStyle = "rgba(196,212,255,.4)"; ctx.fillRect(x, y, 1, 1);
      }
    }
  }
  for (const a of nodes) glow(ctx, a.x, a.y, 9 + r() * 8, "255,236,210", 0.55);
}

// ช่องว่างจักรวาล: ฟองว่าง ดาราจักรอยู่ตามผนังฟอง
function drawVoids(ctx, s) {
  const r = rng("voids");
  const bubbles = Array.from({ length: 7 }, () => ({ x: s * (0.15 + r() * 0.7), y: s * (0.15 + r() * 0.7), R: s * (0.12 + r() * 0.14) }));
  for (const b of bubbles) {
    for (let k = 0; k < 260; k++) {
      const a = r() * TAU, d = b.R * (0.92 + r() * 0.12);
      const x = b.x + Math.cos(a) * d, y = b.y + Math.sin(a) * d;
      const inside = bubbles.some((o) => o !== b && Math.hypot(x - o.x, y - o.y) < o.R * 0.9);
      if (inside) continue;
      ctx.fillStyle = "rgba(236,230,218,.55)"; ctx.fillRect(x, y, 1, 1);
    }
  }
}

// กระจุกดาราจักร: ดาราจักรรีหลายร้อยรอบดาราจักรยักษ์ตรงกลาง
function drawCluster(ctx, s) {
  const c = s / 2, r = rng("cluster");
  glow(ctx, c, c, s * 0.3, "255,226,190", 0.12);
  for (let i = 0; i < 160; i++) {
    const d = Math.abs((r() + r() + r() - 1.5) / 1.5) * s * 0.42, a = r() * TAU;
    const x = c + Math.cos(a) * d, y = c + Math.sin(a) * d * 0.8;
    const big = r() < 0.12;
    ctx.save(); ctx.translate(x, y); ctx.rotate(r() * Math.PI); ctx.scale(1, 0.5 + r() * 0.4);
    glow(ctx, 0, 0, big ? 7 : 3, r() < 0.7 ? "255,230,196" : "206,222,255", 0.8);
    ctx.restore();
  }
  glow(ctx, c, c, 16, "255,236,210", 0.9);
}

const DRAW = { observable: drawObservable, web: drawWeb, voids: drawVoids, cluster: drawCluster, you: drawYou, earth: drawEarth, solar: drawSolar, proxima: drawProxima, milkyway: drawMilkyWay, laniakea: drawLaniakea };

// วาดวัตถุลงภาพ offscreen ความละเอียดสูง (ครั้งเดียว) แล้วคืนภาพนั้น
export function renderOrb(kind, size, dpr = 1) {
  const S = Math.round(size * dpr);
  const can = new OffscreenCanvas(S, S);
  const ctx = can.getContext("2d");
  ctx.scale(dpr, dpr);
  DRAW[kind]?.(ctx, size);
  return can;
}

// ดาวพื้นหลังทั้งเว็บ: canvas ติดจอ ขยับตาม scroll/เมาส์เล็กน้อย (parallax)
export function initStarfield(canvas, { reduced = false } = {}) {
  const ctx = canvas.getContext("2d");
  let stars = [];
  let sx = 0, sy = 0, mx = 0, my = 0, tmx = 0, tmy = 0, raf = 0;
  const dpr = Math.min(2, globalThis.devicePixelRatio || 1);

  function size() {
    const w = innerWidth, h = innerHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    canvas.style.width = w + "px"; canvas.style.height = h + "px";
    stars = starfield(w, h * 1.5, "site");
    draw();
  }
  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    const H = innerHeight * 1.5;
    for (const st of stars) {
      // ดาวใกล้ (z มาก) เลื่อนมากกว่า
      const y = (((st.y - sy * 0.06 * st.z + my * 8 * st.z) % H) + H) % H;
      const x = st.x + mx * 8 * st.z;
      if (y > innerHeight + 2) continue;
      const [r, g, b] = starTint(st.t);
      ctx.fillStyle = `rgba(${r},${g},${b},${st.a})`;
      ctx.beginPath(); ctx.arc(x, y, st.r, 0, TAU); ctx.fill();
    }
  }
  function tick() {
    raf = 0;
    mx += (tmx - mx) * 0.08; my += (tmy - my) * 0.08;
    draw();
    if (Math.abs(tmx - mx) > 0.002 || Math.abs(tmy - my) > 0.002) raf = requestAnimationFrame(tick);
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };

  size();
  addEventListener("resize", size);
  if (reduced) return;
  addEventListener("scroll", () => { sy = scrollY; kick(); }, { passive: true });
  addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    tmx = e.clientX / innerWidth - 0.5; tmy = e.clientY / innerHeight - 0.5; kick();
  }, { passive: true });
}

// วาดทุก canvas[data-kind] ในหน้า (ขนาดตามกล่องที่ครอบ)
export function paintAll(root = document, zoom = 1) {
  if (!("OffscreenCanvas" in globalThis)) return;
  const dpr = Math.min(2, globalThis.devicePixelRatio || 1) * zoom;
  for (const c of root.querySelectorAll("canvas[data-kind]")) {
    const size = Math.min(c.parentElement.clientWidth, c.parentElement.clientHeight || Infinity);
    c.width = size * dpr; c.height = size * dpr;
    c.style.width = size + "px"; c.style.height = size + "px";
    c.getContext("2d").drawImage(renderOrb(c.dataset.kind, size, dpr), 0, 0);
  }
}
