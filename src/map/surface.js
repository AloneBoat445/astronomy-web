// พื้นผิวดาวแบบ procedural (สุ่มแบบกำหนด seed → ได้ผลเดิมทุกครั้ง) — ฟังก์ชันล้วน ไม่พึ่ง three
// p = เวกเตอร์หนึ่งหน่วยบนผิวดาว, z = ทิศเหนือ (ระนาบสุริยวิถี)

// รัศมีวงแหวนดาวเสาร์ (หน่วย = รัศมีดาวเสาร์), มีช่องว่าง (Cassini)
export const RING = { inner: 1.24, gapIn: 1.92, gapOut: 2.03, outer: 2.27 };

// เมฆโลก: สี + ความทึบสูงสุด (คูณกับ cloudAlpha)
export const CLOUD = { tint: 0xffffff, alpha: 0.7 };

// สีวงแหวนที่ระยะ r (รัศมีดาวเสาร์); seed ต่างกัน = สีต่างกันเล็กน้อยต่อหน้า (ดู low-poly)
export function ringColor(r, seed = 1) {
  let k = r < RING.gapIn ? 1 : r < RING.gapOut ? 0.25 : 0.93; // ใน / ช่องว่าง / นอก (นอกมืดกว่า)
  k *= 1 + (noise3(r * 9, seed, 0, 7) * 2 - 1) * 0.04;
  return pack(shade(rgb(0xc9b68a), k));
}

// hash จุดกริด → [0,1)
function hash(x, y, z, seed) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647) ^ Math.imul(seed, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

const fade = (t) => t * t * (3 - 2 * t);
const mix = (a, b, t) => a + (b - a) * t;

// value noise 3 มิติ ค่า [0,1]
export function noise3(x, y, z, seed = 1) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = fade(x - ix), fy = fade(y - iy), fz = fade(z - iz);
  const h = (a, b, c) => hash(ix + a, iy + b, iz + c, seed);
  const x0 = mix(mix(h(0, 0, 0), h(1, 0, 0), fx), mix(h(0, 1, 0), h(1, 1, 0), fx), fy);
  const x1 = mix(mix(h(0, 0, 1), h(1, 0, 1), fx), mix(h(0, 1, 1), h(1, 1, 1), fx), fy);
  return mix(x0, x1, fz);
}

// fbm: รวมหลายความถี่ (ค่า ~[0,1])
function fbm(p, f, oct, seed) {
  let s = 0, a = 0.5, n = 0;
  for (let i = 0; i < oct; i++) {
    s += a * noise3(p.x * f + 17.3, p.y * f + 5.1, p.z * f + 9.7, seed + i * 101);
    n += a; a *= 0.5; f *= 2;
  }
  return s / n;
}

const clamp = (v) => Math.max(0, Math.min(1, v));
const smooth = (a, b, v) => fade(clamp((v - a) / (b - a)));
const rgb = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
const pack = (c) => (Math.round(clamp(c[0] / 255) * 255) << 16) | (Math.round(clamp(c[1] / 255) * 255) << 8) | Math.round(clamp(c[2] / 255) * 255);
const lerp = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

const C = {
  sea: rgb(0x2463b8), deep: rgb(0x18458f), shore: rgb(0x3a86c8),
  green: rgb(0x3f8f3a), forest: rgb(0x2a6a2e), brown: rgb(0x9a7a46), sand: rgb(0xc2a463),
  ice: rgb(0xf2f6fa),
};

// ความสูงพื้นโลก (ใช้ทั้ง isLand และสี)
const height = (p, seed) => {
  // บิดพิกัดเล็กน้อยให้ทวีปไม่กลม
  const w = fbm(p, 1.3, 2, seed + 900) - 0.5;
  return fbm({ x: p.x + w, y: p.y - w, z: p.z + w * 0.5 }, 1.6, 4, seed);
};
const SEA = 0.545; // เกณฑ์ระดับน้ำทะเล (ปรับให้มีแผ่นดิน ~30%)

// แผ่นดินโลก?
export function isLand(p, seed = 1) {
  return height(p, seed) > SEA;
}

// เมฆโลก [0,1] หมุนช้า ๆ ตามเวลา t (วินาที)
export function cloudAlpha(p, t = 0, seed = 1) {
  const a = t * 0.01; // ~10 นาทีต่อรอบ
  const c = Math.cos(a), s = Math.sin(a);
  const q = { x: p.x * c - p.y * s, y: p.x * s + p.y * c, z: p.z * 2.2 }; // ยืดตามละติจูด = แถบเมฆ
  return smooth(0.62, 0.67, fbm(q, 2, 2, seed + 500));
}

// ละติจูด (เรเดียน) และลองจิจูด
const lat = (p) => Math.asin(Math.max(-1, Math.min(1, p.z)));
const lon = (p) => Math.atan2(p.y, p.x);

function earth(p, seed) {
  const h = height(p, seed);
  const az = Math.abs(p.z);
  let c;
  if (h > SEA) {
    // ส่วนใหญ่เขียว, ที่สูงเป็นน้ำตาล, ทะเลทรายเป็นหย่อมแถบกึ่งเขตร้อน
    c = lerp(C.green, C.forest, noise3(p.x * 6, p.y * 6, p.z * 6, seed + 33));
    const dry = noise3(p.x * 3, p.y * 3, p.z * 3, seed + 77) * smooth(0.05, 0.25, az) * smooth(0.6, 0.4, az);
    c = lerp(c, C.sand, smooth(0.45, 0.55, dry) * 0.6);
    c = lerp(c, C.brown, smooth(SEA + 0.07, SEA + 0.14, h) * 0.8);
  } else {
    c = lerp(C.deep, C.sea, smooth(SEA - 0.15, SEA - 0.02, h));
    c = lerp(c, C.shore, smooth(SEA - 0.02, SEA, h) * 0.7);
  }
  // ขั้วโลกเป็นน้ำแข็ง (ขอบขรุขระ)
  const ice = smooth(0.9, 0.93, az + (noise3(p.x * 5, p.y * 5, p.z * 5, seed + 11) - 0.5) * 0.06);
  return lerp(c, C.ice, ice);
}

function mars(p, seed) {
  let c = lerp(rgb(0xc1562f), rgb(0xd77a45), fbm(p, 3, 3, seed));
  const dark = smooth(0.55, 0.62, fbm(p, 1.8, 3, seed + 40)); // ที่ราบมืด
  c = lerp(c, rgb(0x6e3a26), dark * 0.75);
  return lerp(c, rgb(0xf1ece4), smooth(0.92, 0.935, Math.abs(p.z))); // ขั้วน้ำแข็ง
}

// สีเทา + หลุมอุกกาบาต (จุดมืดจาก noise ความถี่สูง) + มาเรีย (เฉพาะดวงจันทร์)
function rocky(p, seed, base, maria) {
  let c = shade(base, 0.85 + 0.3 * fbm(p, 3, 3, seed));
  if (maria) c = lerp(c, shade(base, 0.55), smooth(0.56, 0.6, fbm(p, 1.5, 3, seed + 60)) * 0.9);
  const cr = noise3(p.x * 7, p.y * 7, p.z * 7, seed + 7);
  if (cr > 0.72) c = shade(c, 0.62);
  else if (cr > 0.68) c = shade(c, 1.12); // ขอบหลุมสว่าง
  return c;
}

function jupiter(p, seed) {
  const L = lat(p);
  const wob = (noise3(p.x * 4, p.y * 4, p.z * 4, seed) - 0.5) * 0.08; // แถบโย้เล็กน้อย
  const b = Math.cos((L + wob) * 9); // แถบสลับ (เส้นศูนย์สูตรสว่าง)
  let c = lerp(rgb(0xb07a4e), rgb(0xeadbc0), smooth(-0.35, 0.35, b));
  c = lerp(c, rgb(0xd9c3a0), smooth(0.85, 1.2, Math.abs(p.z)) * 0.5);
  // จุดแดงใหญ่ ที่ละติจูด -22°
  // (ขยายให้ใหญ่กว่าจริงเล็กน้อย ให้เห็นบนหน้า low-poly) มีขอบสีอ่อนรอบจุด
  const dLat = (L + (22 * Math.PI) / 180) / 0.13;
  const dLon = (lon(p) - 0.6) / 0.3;
  const e = dLat * dLat + dLon * dLon;
  c = lerp(c, rgb(0xf0e2c8), smooth(2.6, 1.8, e));
  return lerp(c, rgb(0xc0462a), smooth(1, 0.6, e));
}

function saturn(p, seed) {
  const L = lat(p);
  const wob = (noise3(p.x * 3, p.y * 3, p.z * 3, seed) - 0.5) * 0.05;
  const b = Math.sin((L + wob) * 7);
  return lerp(rgb(0xc9ad7a), rgb(0xeedfb8), smooth(-0.6, 0.6, b));
}

// วัตถุเล็ก/บริวาร: [สีฐาน, ชนิด] — rocky = เทาน้ำตาลมีหลุม, icy = ฟ้าขาวเรียบ (ภาพประกอบ ไม่ใช่ภาพจริง)
const MINOR = {
  ceres: [0x8c8378, "rocky"], vesta: [0x9a9188, "rocky"], bennu: [0x6f6a66, "rocky"],
  pluto: [0xb79f86, "rocky"], makemake: [0xc9a586, "rocky"],
  eris: [0xd6e3ee, "icy"], haumea: [0xe4ecf2, "icy"], halley: [0xcfe8ff, "icy"], "67p": [0xcfe8ff, "icy"],
  charon: [0x9d9a98, "rocky"], phobos: [0x7d746c, "rocky"], deimos: [0x8a8178, "rocky"],
  io: [0xd9c46a, "rocky"], europa: [0xe2ddd0, "icy"], ganymede: [0x8f867c, "rocky"], callisto: [0x6e655d, "rocky"],
  titan: [0xd8a65a, "rocky"], enceladus: [0xf3f8fc, "icy"], triton: [0xeadfd8, "icy"],
};

// น้ำแข็ง: ฟ้าขาว มีลายจาง ๆ ไม่มีหลุมเข้ม
function icy(p, seed, base) {
  const c = shade(base, 0.92 + 0.16 * fbm(p, 4, 3, seed));
  const crack = noise3(p.x * 9, p.y * 9, p.z * 9, seed + 5);
  return crack > 0.7 ? lerp(c, rgb(0xa9c4dc), 0.35) : c;
}

// สีหลักต่อดาว (ไม่ใช่ภาพจริง → ไม่ติดลิขสิทธิ์)
export function surfaceColor(id, p, seed = 1) {
  const n = fbm(p, 3, 2, seed + 3); // ความต่างเล็กน้อยทั่วผิว
  let c;
  switch (id) {
    case "earth": c = earth(p, seed); break;
    case "mars": c = mars(p, seed); break;
    case "jupiter": c = jupiter(p, seed); break;
    case "saturn": c = saturn(p, seed); break;
    case "mercury": c = rocky(p, seed, rgb(0x9a918a), false); break;
    case "moon": c = rocky(p, seed, rgb(0xb4b4b0), true); break;
    case "venus": c = lerp(rgb(0xd8bf86), rgb(0xf2e3bb), fbm({ x: p.x, y: p.y, z: p.z * 2.5 }, 2, 3, seed)); break;
    case "uranus": c = shade(rgb(0x93d4dc), 0.95 + 0.1 * n); break;
    case "neptune": c = lerp(rgb(0x2f4fb0), rgb(0x4a6fd0), smooth(-0.5, 0.5, Math.sin(lat(p) * 6 + n))); break;
    case "sun": c = lerp(rgb(0xffb24a), rgb(0xffd98a), n); break;
    default: {
      const m = MINOR[id];
      if (m) c = m[1] === "icy" ? icy(p, seed, rgb(m[0])) : rocky(p, seed, rgb(m[0]), false);
      else c = shade(rgb(0x9aa0a6), 0.9 + 0.2 * n);
    }
  }
  return pack(c);
}
