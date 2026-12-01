// ตำแหน่งดาวเคราะห์จากธาตุวงโคจร (สูตรประมาณของ JPL)
const RAD = Math.PI / 180;
const J2000_MS = Date.UTC(2000, 0, 1, 12, 0, 0);

// ศตวรรษจูเลียนนับจาก J2000.0
export function julianCenturies(date) {
  return (date.getTime() - J2000_MS) / 86400000 / 36525;
}

// แก้สมการเคปเลอร์ M = E - e sin E ด้วย Newton (เรเดียน)
export function solveKepler(M, e) {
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
