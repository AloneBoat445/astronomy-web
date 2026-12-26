// กาแล็กซีกังหัน (ชั้นนอกดาราจักร) — คณิต/ค่าคงที่ล้วน ไม่มี Three
// ขนาดและการเอียงของจานเป็นค่าจริง; ลวดลายแขน/ฝุ่นเป็นภาพประกอบ
import { raDecToXyz } from "./stars.js";

const RAD = Math.PI / 180;

// ลวดลาย: arms = จำนวนแขน, pitch = ความขดของแขน, ring = วงแหวนดาวเกิดใหม่, bulge = ความสว่างใจกลาง,
// round = ความแคบของใจกลาง (น้อย = ป่องใหญ่), warm = ดาวเก่า, blue = ดาวใหม่, gain = สว่างรวม, bar = คาน, dust = เลนฝุ่น,
// tall = ครึ่งความหนาที่คิดแสง (กาแล็กซีรีต้องสูง), flat = ความแบนของใจกลาง
export const LOOK = { arms: 2, pitch: 4.2, ring: 0, ringR: 0.52, bulge: 1, round: 17, warm: 1, blue: 1, gain: 1, bar: 0, dust: 1, seed: 0, tall: 0.17, flat: 1.45 };

// แกนหมุนของจาน (เวกเตอร์หนึ่งหน่วย กรอบ ecliptic เดียวกับแผนที่)
// ra/dec = ตำแหน่งบนฟ้า, pa = มุมแกนยาวจากเหนือไปตะวันออก, inc = เอียงจากแนวมองของเรา (0 = เห็นเต็มหน้า), องศา
// มุมบวก = ขอบใกล้เราอยู่ด้าน pa + 90°, มุมลบ = อยู่ด้านตรงข้าม
export function diskNormal(ra, dec, pa, inc) {
  const n = raDecToXyz(ra, dec, 1), p = raDecToXyz(0, 90, 1);
  const cross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
  const unit = (v) => { const l = Math.hypot(v.x, v.y, v.z) || 1; return { x: v.x / l, y: v.y / l, z: v.z / l }; };
  const mix = (a, i, b, j) => ({ x: a.x * i + b.x * j, y: a.y * i + b.y * j, z: a.z * i + b.z * j });
  const E = unit(cross(p, n)), N = cross(n, E); // ตะวันออก/เหนือ บนท้องฟ้าที่จุดนั้น
  const minor = mix(E, Math.cos(pa * RAD), N, -Math.sin(pa * RAD)); // แกนสั้น (ตั้งฉากแกนยาวบนฟ้า)
  return unit(mix(n, Math.cos(inc * RAD), minor, Math.sin(inc * RAD)));
}

// วาดใหญ่กว่าจริงเมื่อมองไกล (ไม่งั้นเล็กจนมองไม่เห็น) แล้วค่อย ๆ กลับเป็นขนาดจริงตอนเข้าใกล้
// d = ระยะกล้อง, r = รัศมีจริง, big = ตัวคูณตอนมองไกล
export function growAt(d, r, big) {
  const u = Math.min(1, Math.max(0, (Math.log(d / r) - Math.log(7)) / (Math.log(34) - Math.log(7))));
  return 1 + (big - 1) * u * u * (3 - 2 * u);
}

// จำนวนก้าวแสงตามระดับคุณภาพของเนบิวลา (ลวดลายอ่านจากภาพที่วาดเก็บไว้ ก้าวจึงน้อยกว่าเดิมมาก)
export const spiralSteps = (nebSteps) => Math.min(30, Math.max(12, Math.round(nebSteps * 0.45)));

// ทิศกล้องที่เห็นจานสวยสุด: เงย el° เหนือจาน เลือกมุมรอบจานที่แกนหมุนชี้ขึ้นบนจอมากสุด
// normal, up = เวกเตอร์หนึ่งหน่วย (พิกัดโลก); คืนทิศจากกาแล็กซีไปกล้อง
export function bestView(normal, up, el = 17) {
  const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
  const cross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
  const unit = (v) => { const l = Math.hypot(v.x, v.y, v.z) || 1; return { x: v.x / l, y: v.y / l, z: v.z / l }; };
  const n = dot(normal, up) < 0 ? { x: -normal.x, y: -normal.y, z: -normal.z } : normal; // ด้านที่หันขึ้น
  const a = unit(cross(n, Math.abs(n.x) < 0.9 ? { x: 1, y: 0, z: 0 } : { x: 0, y: 1, z: 0 })), b = cross(n, a);
  const s = Math.sin(el * RAD), c = Math.cos(el * RAD);
  let best = null, top = -Infinity;
  for (let k = 0; k < 72; k++) {
    const t = k * 5 * RAD, ca = Math.cos(t) * c, sa = Math.sin(t) * c;
    const d = { x: n.x * s + a.x * ca + b.x * sa, y: n.y * s + a.y * ca + b.y * sa, z: n.z * s + a.z * ca + b.z * sa };
    if (Math.abs(dot(d, up)) > 0.95) continue; // ใกล้ขั้วของกล้องเกินไป
    const flat = (v) => unit({ x: v.x - d.x * dot(v, d), y: v.y - d.y * dot(v, d), z: v.z - d.z * dot(v, d) }); // เงาบนจอ
    const q = dot(flat(n), flat(up));
    if (q > top + 1e-9) { top = q; best = d; }
  }
  return best;
}
