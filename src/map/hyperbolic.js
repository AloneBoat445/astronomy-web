// ตำแหน่งวัตถุวงโคจรไฮเพอร์โบลา (e > 1) — พิกัด heliocentric J2000 ecliptic (AU)
const RAD = Math.PI / 180;
const K = 0.01720209895; // ค่าคงที่ของเกาส์ (AU^1.5/วัน)
const DAY_MS = 86400000;

// แก้ M = e sinh H - H ด้วย Newton
export function solveHyperbolic(M, e) {
  let H = Math.asinh(M / e);
  for (let i = 0; i < 50; i++) {
    const d = (e * Math.sinh(H) - H - M) / (e * Math.cosh(H) - 1);
    H -= d;
    if (Math.abs(d) < 1e-12) break;
  }
  return H;
}

export function visitorPosition(o, date) {
  const { q, e } = o;
  const a = q / (1 - e); // ลบ
  const n = K / Math.pow(-a, 1.5); // rad/วัน
  const M = (n * (date.getTime() - Date.parse(o.tp))) / DAY_MS;
  const H = solveHyperbolic(M, e);
  // พิกัดบนระนาบวงโคจร
  const xp = a * (Math.cosh(H) - e);
  const yp = -a * Math.sqrt(e * e - 1) * Math.sinh(H);
  const w = o.peri * RAD, node = o.node * RAD, I = o.i * RAD;
  const cw = Math.cos(w), sw = Math.sin(w);
  const cn = Math.cos(node), sn = Math.sin(node);
  const ci = Math.cos(I), si = Math.sin(I);
  return {
    x: (cw * cn - sw * sn * ci) * xp + (-sw * cn - cw * sn * ci) * yp,
    y: (cw * sn + sw * cn * ci) * xp + (-sw * sn + cw * cn * ci) * yp,
    z: sw * si * xp + cw * si * yp,
  };
}

// สุ่มจุดตามเส้นทาง n จุด (รวมต้น-ปลาย)
export function visitorPath(o, from, to, n) {
  const t0 = from.getTime(), t1 = to.getTime();
  const out = [];
  for (let k = 0; k < n; k++) {
    const f = n > 1 ? k / (n - 1) : 0;
    out.push(visitorPosition(o, new Date(t0 + (t1 - t0) * f)));
  }
  return out;
}
