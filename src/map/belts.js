// แถบดาวเคราะห์น้อย โทรจันของดาวพฤหัส และแถบไคเปอร์ — คณิตล้วน: ธาตุวงโคจรสุ่มตามการกระจายที่วัดได้
// จุดหนึ่งจุดแทนวัตถุจำนวนมาก (ภาพประกอบ); ฉากคิดตำแหน่งเองจากธาตุเหล่านี้ทุกเฟรม
import { rng } from "./rng.js";

const TAU = 2 * Math.PI, RAD = Math.PI / 180;
export const JUP_A = 5.2044; // กึ่งแกนเอกดาวพฤหัส (AU)
const JUP_L0 = 34.4; // ลองจิจูดเฉลี่ยดาวพฤหัสที่ J2000 (องศา, JPL approx_pos)
// ช่องว่างเคิร์กวูด: วงที่คาบเป็นสัดส่วนพอดีกับดาวพฤหัส (3:1, 5:2, 7:3, 2:1) [กึ่งกลาง, ครึ่งความกว้าง]
export const GAPS = [[2.502, 0.03], [2.825, 0.022], [2.958, 0.014], [3.279, 0.045]];
export const inGap = (a) => GAPS.some(([c, w]) => Math.abs(a - c) < w);

// คืนอาร์เรย์ [a, e, i, node, peri, M0] × n (มุมเรเดียน, M0 ที่ J2000) + สี/ขนาดต่อจุด
export function beltElements(kind, n, seed = kind) {
  const r = rng(seed), out = new Float32Array(n * 6), tone = new Float32Array(n);
  const ray = (s) => s * Math.sqrt(-2 * Math.log(1 - r() * 0.98)); // การกระจายเรย์ลี: ส่วนใหญ่น้อย มีหางยาว
  for (let k = 0; k < n; k++) {
    let a, e, i, node = r() * TAU, peri = r() * TAU, M = r() * TAU;
    if (kind === "main") {
      do a = 2.12 + 1.2 * Math.pow(r(), 0.8); while (inGap(a));
      e = Math.min(0.32, ray(0.1)); i = ray(6 + (a > 2.5 ? 2 : 0)) * RAD;
    } else if (kind === "trojan") {
      const side = r() < 0.6 ? 60 : -60; // กลุ่มนำหน้ามีมากกว่ากลุ่มตามหลัง
      a = JUP_A; e = Math.min(0.15, ray(0.05)); i = ray(9) * RAD;
      const g = (r() + r() + r() - 1.5) * 26;
      M = (((JUP_L0 + side + g) * RAD - node - peri) % TAU + TAU) % TAU; // คาบเท่าดาวพฤหัส → ไปด้วยกันเสมอ
    } else {
      const u = r();
      if (u < 0.24) { a = 39.45 + (r() - 0.5) * 0.4; e = 0.08 + r() * 0.2; i = ray(8) * RAD; } // พวกเดียวกับพลูโต (2:3)
      else if (u < 0.8) { a = 42.2 + r() * 5.4; e = Math.min(0.14, ray(0.045)); i = ray(r() < 0.55 ? 1.8 : 11) * RAD; } // วงดั้งเดิม
      else { a = 50 + 55 * r() * r(); e = 1 - (34 + 6 * r()) / a; i = ray(12) * RAD; } // ถูกเหวี่ยงกระจาย
    }
    out.set([a, e, i, node, peri, M], k * 6);
    tone[k] = r();
  }
  return { el: out, tone };
}
