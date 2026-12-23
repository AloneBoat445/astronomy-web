// Cygnus X-1 — รูปทรงล้วน (ไม่มี Three): ดาวยักษ์ที่ยืดเป็นธารแก๊สวนเข้าหลุมดำ
// หน่วยแบบ: รัศมีดาว 1.05, ดาวอยู่ x = −1.9, หลุมดำ x = 0.75 (ดาว/ระยะห่างใกล้สัดส่วนจริง: 22.3 R☉ ต่อ 0.244 AU)
// ส่วนยืด/หลุมดำ/จาน วาดเกินจริง (หมายเหตุบนการ์ด)
export const STAR = { x: -1.9, r: 1.05 };
export const HOLE = { x: 0.75, r: 0.082, disc: 0.84 };
export const CYGNUS = { r: 2, look: [1.2, 1.5, 4.4], frame: 2.7, mid: -0.3 }; // r = ปีแสงต่อหน่วยแบบ, frame = รัศมีกรอบตอนไปถึง, mid = จุดที่กล้องเล็ง
const X1 = 0.35, X2 = 1.62; // ช่วงกรวย วัดจากกลางดาว
const NECK = 0.15; // รัศมีคอธาร
const N1 = 90, N2 = 210;

// เส้นกลางของผิว: [{ x, z, r, f }] r = รัศมีหน้าตัด, f = ความแบนแนวตั้ง
export function streamLine() {
  const R = STAR.r, line = [];
  const y1 = Math.sqrt(R * R - X1 * X1), w = X2 - X1;
  const funnel = (u) => { // Hermite: ต่อจากผิวทรงกลมลงไปถึงคอ
    const a = u * u, b = a * u;
    return (2 * b - 3 * a + 1) * y1 + (b - 2 * a + u) * (-X1 / y1) * w + (3 * a - 2 * b) * NECK + (b - a) * -0.06 * w;
  };
  for (let i = 0; i <= N1; i++) {
    const k = i / N1, ball = k < 0.5;
    const x = ball ? -R * Math.cos(k * 2 * Math.acos(-X1 / R)) : X1 + w * (k - 0.5) * 2;
    line.push({ x: STAR.x + x, z: 0, r: ball ? Math.sqrt(Math.max(0, R * R - x * x)) : funnel((k - 0.5) * 2), f: 1 });
  }
  const far = HOLE.x - STAR.x - X2;
  for (let i = 1; i <= N2; i++) { // วนเข้า: เริ่มฝั่งดาว รัศมีหดลงจนถึงขอบในของจาน
    const k = i / N2, turn = 8.6 * k ** 1.35, a = Math.PI + turn;
    const ro = far * Math.exp(-2.35 * k) * (1 - 0.12 * Math.sin(Math.min(turn, Math.PI)));
    line.push({ x: HOLE.x + Math.cos(a) * ro, z: -Math.sin(a) * ro, r: NECK * (1 - k) ** 0.7, f: 1 - 0.72 * Math.min(1, k * 2.4) });
  }
  // เกลี่ยให้โค้งต่อเนื่อง ไม่มีข้อพับที่คอดาว
  for (let pass = 0; pass < 4; pass++) {
    const o = line.map((p) => ({ ...p }));
    for (let i = 60; i < line.length - 1; i++) {
      const n = Math.min(15, i - 59, line.length - 1 - i);
      let x = 0, z = 0, r = 0;
      for (let d = -n; d <= n; d++) { x += o[i + d].x; z += o[i + d].z; r += o[i + d].r; }
      const m = 2 * n + 1;
      Object.assign(line[i], { x: x / m, z: z / m, r: r / m });
    }
  }
  return line;
}

// เส้นกลาง → ผิวรอบเส้น (M จุดต่อหน้าตัด): pos, s = ระยะตามเส้น, t = 0 ที่ดาว → 1 ที่หลุมดำ, a = มุมหน้าตัด
export function skinMesh(line, M = 72) {
  const pos = [], s = [], a = [], idx = [];
  let len = 0;
  line.forEach((p, i) => {
    if (i) len += Math.hypot(p.x - line[i - 1].x, p.z - line[i - 1].z);
    const n = line[Math.min(i + 1, line.length - 1)], b = line[Math.max(i - 1, 0)];
    const dx = n.x - b.x, dz = n.z - b.z, l = Math.hypot(dx, dz) || 1;
    for (let m = 0; m < M; m++) {
      const g = (m / M) * 2 * Math.PI, q = Math.cos(g) * p.r;
      pos.push(p.x - (dz / l) * q, Math.sin(g) * p.r * p.f, p.z + (dx / l) * q);
      s.push(len); a.push(Math.cos(g), Math.sin(g));
      if (i) { const u = (i - 1) * M, v = i * M, e = (m + 1) % M; idx.push(u + m, v + m, u + e, v + m, v + e, u + e); }
    }
  });
  const s0 = STAR.r + 0.62; // ธารเริ่มที่ปากกรวย
  return { pos, s, a, idx, t: s.map((v) => Math.max(0, (v - s0) / (len - s0))) };
}
