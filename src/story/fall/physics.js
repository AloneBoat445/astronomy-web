// ฟิสิกส์หลุมดำไม่หมุน — หน่วยระยะ: รัศมีชวาร์ซชิลด์ = 1
// ผู้ตกเริ่มนิ่งจากที่ไกลมาก แล้วตกตรงเข้าหาใจกลาง
export const B_CRIT = (3 * Math.sqrt(3)) / 2; // แสงเล็งใกล้กว่านี้จะตกลงไป
export const PHI_MAX = 3 * Math.PI;
const C_KM = 299792.458;
const GM_SUN = 1.32712e20; // m³/s²
const G0 = 9.80665;
const BODY = 2; // ความสูงคน (m)

export const radiusKm = (mass) => 2.953 * mass; // mass = จำนวนเท่าดวงอาทิตย์

// ความเร็วเทียบกับผู้ลอยนิ่ง ณ จุดนั้น (หน่วย c)
export const speed = (r) => Math.sqrt(1 / r);

// เวลาบนนาฬิกาผู้ตกจนถึงใจกลาง (วินาที)
export const timeLeft = (r, mass) => (2 / 3) * r ** 1.5 * (radiusKm(mass) / C_KM);

// เพื่อนที่อยู่ไกลเห็นนาฬิกาเราเดินเร็วกี่เท่า (0 = ไม่มีสัญญาณ)
export const clockRate = (r) => Math.max(0, 1 - speed(r));

// แรงยืดหัวถึงเท้า (เท่าของแรงโน้มถ่วงโลก)
export function tideG(r, mass) {
  const m = r * radiusKm(mass) * 1000;
  return (2 * GM_SUN * mass * BODY) / m ** 3 / G0;
}

// มุมจากทิศชี้ออก ที่ยังเห็นท้องฟ้า (เกินนี้คือเงาดำ)
export function shadowEdge(r) {
  const v = speed(r);
  const seesSky = (psi) => {
    const c = Math.cos(psi);
    const e = 1 + v * c;
    if (e <= 0) return false;
    const b = (r * Math.sin(psi)) / e;
    return c + v > 0 ? r > 1.5 || b < B_CRIT : r > 1.5 && b > B_CRIT;
  };
  let lo = 0, hi = Math.PI;
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2;
    if (seesSky(mid)) lo = mid;
    else hi = mid;
  }
  return lo;
}

// แถวของตาราง 0..1 → มุมมอง: ขอบเงาอยู่กลางตารางพอดี และแถวถี่ขึ้นใกล้ขอบ
export function rowPsi(s, edge) {
  if (s < 0.5) { const k = 1 - s * 2; return edge * (1 - k * k); }
  const k = s * 2 - 1;
  return edge + (Math.PI - edge) * k * k;
}

const U_FAR = 60; // ใกล้ใจกลางเกินนี้ถือว่าตกไปแล้ว
const bend = (u) => -u + 1.5 * u * u; // สมการวงโคจรของแสง: u'' = -u + 1.5u²

// ยิงแสงย้อนหลังจากกล้อง: เขียน u = 1/r ทุกมุม phi ลง out แล้วคืนมุมปลายบนฟ้า
export function trace(r0, psi, out, off, n) {
  const step = PHI_MAX / (n - 1);
  let u = 1 / r0;
  let w = (-u * (Math.cos(psi) + speed(r0))) / Math.max(1e-4, Math.sin(psi));
  let phi = 0, end = -1, done = false;
  out[off] = u;
  for (let i = 1; i < n; i++) {
    let left = step;
    for (let k = 0; k < 40 && left > 1e-9 && !done; k++) {
      // ก้าวสั้นลงเมื่อระยะเปลี่ยนเร็ว
      const h = Math.min(left, step / 3, (0.08 * (u + 0.05)) / (Math.abs(w) + 1e-9) + 2e-5);
      const a1 = w, b1 = bend(u);
      const a2 = w + 0.5 * h * b1, b2 = bend(u + 0.5 * h * a1);
      const a3 = w + 0.5 * h * b2, b3 = bend(u + 0.5 * h * a2);
      const a4 = w + h * b3, b4 = bend(u + h * a3);
      const next = u + (h * (a1 + 2 * a2 + 2 * a3 + a4)) / 6;
      w += (h * (b1 + 2 * b2 + 2 * b3 + b4)) / 6;
      if (next <= 0) { end = phi + (h * u) / (u - next); u = 0; done = true; } // หลุดไปถึงท้องฟ้า
      else if (next > U_FAR) { u = U_FAR; done = true; }
      else u = next;
      phi += h;
      left -= h;
    }
    out[off + i] = u;
  }
  return end >= 0 ? end : phi;
}

// ตารางทั้งแผ่นสำหรับการ์ดจอ (n มุม × m แถว)
export function buildTables(r, n, m, path = new Float32Array(n * m), ends = new Float32Array(m)) {
  const edge = shadowEdge(r);
  for (let j = 0; j < m; j++) ends[j] = trace(r, rowPsi((j + 0.5) / m, edge), path, j * n, n);
  return { edge, path, ends };
}
