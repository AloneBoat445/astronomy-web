// ตำแหน่งดาวเคราะห์จากธาตุวงโคจร (สูตรประมาณของ JPL)
const RAD = Math.PI / 180;
const J2000_MS = Date.UTC(2000, 0, 1, 12, 0, 0);

// ศตวรรษจูเลียนนับจาก J2000.0
export function julianCenturies(date) {
  return (date.getTime() - J2000_MS) / 86400000 / 36525;
}

// แก้สมการเคปเลอร์ M = E - e sin E ด้วย Newton (เรเดียน)
// M < 0: สมมาตร (E ติดลบ) — เริ่มที่ π จะไม่ลู่เข้าเมื่อ e สูง (ดาวหางแฮลลีย์)
export function solveKepler(M, e) {
  if (M < 0) return -solveKepler(-M, e);
  let E = e < 0.8 ? M : Math.PI;
  for (let i = 0; i < 30; i++) {
    const d = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    E -= d;
    if (Math.abs(d) < 1e-10) break;
  }
  return E;
}

// พิกัด heliocentric J2000 ecliptic (AU)
export function planetPosition(el, date) {
  const T = julianCenturies(date);
  const a = el.a + el.da * T;
  const e = el.e + el.de * T;
  const I = (el.I + el.dI * T) * RAD;
  const L = el.L + el.dL * T;
  const wbar = el.wbar + el.dwbar * T;
  const node = (el.node + el.dnode * T) * RAD;
  const w = (wbar - (el.node + el.dnode * T)) * RAD;
  // M = L - wbar ปรับให้อยู่ใน ±180°
  let M = (L - wbar) % 360;
  if (M > 180) M -= 360;
  else if (M < -180) M += 360;
  const E = solveKepler(M * RAD, e);
  // พิกัดบนระนาบวงโคจร
  const xp = a * (Math.cos(E) - e);
  const yp = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const cw = Math.cos(w), sw = Math.sin(w);
  const cn = Math.cos(node), sn = Math.sin(node);
  const ci = Math.cos(I), si = Math.sin(I);
  return {
    x: (cw * cn - sw * sn * ci) * xp + (-sw * cn - cw * sn * ci) * yp,
    y: (cw * sn + sw * cn * ci) * xp + (-sw * sn + cw * cn * ci) * yp,
    z: sw * si * xp + cw * si * yp,
  };
}

const GAUSS = 0.01720209895; // rad/วัน ที่ a = 1 AU
const JD_UNIX = 2440587.5; // JD ของ 1970-01-01T00:00Z

// ตำแหน่งจากธาตุ (a, e, i, node, peri เป็นองศา) + มุมกลาง M (เรเดียน) → heliocentric J2000 ecliptic (AU)
export function keplerPosition(o, M) {
  const e = o.e, a = o.a;
  const E = solveKepler(Math.atan2(Math.sin(M), Math.cos(M)), e); // M ใน ±π
  const xp = a * (Math.cos(E) - e);
  const yp = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const w = o.peri * RAD, node = o.node * RAD, I = o.i * RAD;
  const cw = Math.cos(w), sw = Math.sin(w), cn = Math.cos(node), sn = Math.sin(node);
  const ci = Math.cos(I), si = Math.sin(I);
  return {
    x: (cw * cn - sw * sn * ci) * xp + (-sw * cn - cw * sn * ci) * yp,
    y: (cw * sn + sw * cn * ci) * xp + (-sw * sn + cw * cn * ci) * yp,
    z: sw * si * xp + cw * si * yp,
  };
}

// mean motion (เรเดียน/วัน): จากคาบ P ถ้ามี ไม่งั้นจาก a (กฎของเคปเลอร์)
const motion = (o) => (o.P > 0 ? (2 * Math.PI) / o.P : GAUSS / Math.pow(o.a, 1.5));

// ตำแหน่งวัตถุเล็ก ณ วันที่: M = M0 + n (t − epoch) หรือ n (t − tp) สำหรับดาวหาง
export function smallPosition(o, date) {
  const jd = date.getTime() / 864e5 + JD_UNIX;
  const M = o.tp != null ? motion(o) * (jd - o.tp) : o.M * RAD + motion(o) * (jd - o.epoch);
  return keplerPosition(o, M);
}

// จุดบนวงโคจรหนึ่งรอบ n จุด
export function smallOrbit(o, n = 256) {
  const out = [];
  for (let k = 0; k < n; k++) {
    const E = (2 * Math.PI * k) / n; // เว้นเท่ากันตาม E (จุดใกล้ดวงอาทิตย์ถี่พอ แม้ e สูง)
    out.push(keplerPosition(o, E - o.e * Math.sin(E)));
  }
  return out;
}
