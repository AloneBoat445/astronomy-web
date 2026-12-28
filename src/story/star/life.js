// ชีวิตของดาว 3 แบบ: เวลา ขนาด อุณหภูมิ — คณิตล้วน
// เวลา 20 เท่า: Heger & Woosley 2002, 25 เท่า: Phillips (ใน arXiv:1806.11179), ซิลิคอนของ 25 เท่า ~1 วัน: arXiv:1107.2234, ดวงอาทิตย์: NASA
const YEAR_S = 31557600;
export const LAST = 6; // ตอนสุดท้าย: 0 เมฆ 1 ก่อตัว 2 ลำดับหลัก 3 ยักษ์ 4 แกน 5 ตาย 6 สิ่งที่เหลือ
export const EARTH_ORBIT = 215; // รัศมีวงโคจรโลก (เท่าของรัศมีดวงอาทิตย์)

export const STARS = {
  sun: {
    label: "Like the Sun", kind: 0, hydrogen: 1e10, giant: 1e9, late: [], giantSize: 200, size: 0.13,
    hot: [1, 0.85, 0.6], cool: [1, 0.5, 0.2],
    wide: ["Light-years", "A few Suns", "1 Sun", "about 200 Suns", "about 200 Suns", "Light-years of gas", "1 Earth"],
    temp: ["10 K", "4,000 K", "5,800 K", "3,000 K", "3,000 K", "Rising", "100,000 K, then cooling"],
  },
  neutron: {
    label: "20 Suns", kind: 1, hydrogen: 8.1e6, giant: 1.2e6, giantSize: 900, size: 0.19,
    late: [["Carbon", 980], ["Neon", 0.6], ["Oxygen", 1.3], ["Silicon", 0.031]],
    hot: [0.68, 0.8, 1.05], cool: [1, 0.43, 0.17],
    wide: ["Light-years", "Tens of Suns", "about 9 Suns", "about 900 Suns", "about 900 Suns", "Growing", "20 km"],
    temp: ["10 K", "Rising", "33,000 K", "3,600 K", "3,600 K", "Billions of K inside", "About a million K"],
  },
  hole: {
    label: "25 Suns", kind: 2, hydrogen: 7e6, giant: 5e5, giantSize: 1000, size: 0.21,
    late: [["Carbon", 600], ["Neon", 1], ["Oxygen", 0.5], ["Silicon", 1 / 365]],
    hot: [0.64, 0.78, 1.08], cool: [1, 0.41, 0.16],
    wide: ["Light-years", "Tens of Suns", "about 10 Suns", "about 1,000 Suns", "about 1,000 Suns", "Growing", "Tens of km"],
    temp: ["10 K", "Rising", "36,000 K", "3,600 K", "3,600 K", "Billions of K inside", "No surface"],
  },
};

const lateYears = (k) => k.late.reduce((s, [, y]) => s + y, 0);
export const lifeYears = (k) => k.hydrogen + k.giant + lateYears(k);

const tidy = (v) => (v >= 10 ? String(Math.round(v)) : v.toFixed(1).replace(/\.0$/, ""));
const one = (n, unit) => `${n} ${unit}${n === "1" ? "" : "s"}`;

export function years(y) {
  if (y >= 1e9) return `${tidy(y / 1e9)} billion years`;
  if (y >= 1e6) return `${tidy(y / 1e6)} million years`;
  if (y >= 2) return `${Math.round(y).toLocaleString("en-US")} years`;
  if (y >= 0.1) return one(String(Math.round(y * 12)), "month");
  const d = y * 365.25;
  return d < 1.5 ? "about 1 day" : `${Math.round(d)} days`;
}

// ---------- ถ้าทั้งชีวิตดาวยาวเท่า 1 ปี ----------
const DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// สัดส่วนของชีวิต 0..1 → วันที่
export function dateAt(f) {
  let d = Math.min(364, Math.max(0, Math.floor(f * 365))), m = 0;
  while (d >= DAYS[m]) d -= DAYS[m++];
  return `${d + 1} ${MONTHS[m]}`;
}

// ช่วงเวลา y ปี ของชีวิตยาว all ปี ย่อเป็นชั่วโมง/นาที/วินาทีของปีนั้น
export function inOneYear(y, all) {
  const s = (y / all) * YEAR_S;
  if (s >= 5400) return one(tidy(s / 3600), "hour");
  if (s >= 90) return one(tidy(s / 60), "minute");
  if (s >= 0.06) return one(tidy(s), "second");
  return one(tidy(s * 1000), "millisecond");
}

// ค่าบนแผงตัวเลขของตอน i
export function readout(k, i) {
  const all = lifeYears(k), late = lateYears(k), turn = dateAt(k.hydrogen / all), massive = k.kind > 0;
  const [burn, lasts, date] = [
    ["Nothing yet", "Millions of years", "Not born yet"],
    ["Nothing yet", massive ? "about 100,000 years" : "about 50 million years", "The first moments"],
    ["Hydrogen", years(k.hydrogen), `1 Jan to ${turn}`],
    [massive ? "Helium" : "A hydrogen shell, then helium", years(k.giant), `${turn} to 31 Dec`],
    massive ? ["Carbon, then faster and faster", years(late), `The last ${inOneYear(late, all)}`] : ["Nothing more", "The end is near", "31 Dec"],
    massive ? ["Nothing. Iron gives no energy", "Under a second", "Midnight"] : ["Nothing", "Some 10,000 years", "Midnight"],
    ["Nothing", "Almost forever", "After the year"],
  ][i];
  return { burn, temp: k.temp[i], wide: k.wide[i], lasts, date };
}

// ตารางเชื้อเพลิงช่วงท้าย
export const fuels = (k) => k.late.map(([name, y]) => [name, years(y), inOneYear(y, lifeYears(k))]);

// ---------- รูปร่างบนจอ ----------
export function smooth(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
const BIG = 0.37; // รัศมีดาวยักษ์ (เทียบความสูงจอ)
const mix = (a, b, f) => a + (b - a) * f;

// รัศมีดาวบนจอที่จุด s ของเรื่อง
export function starSize(k, s) {
  if (s < 2) return mix(0.05, k.size, smooth(1.2, 2, s));
  if (s < 3) return mix(k.size, BIG, smooth(2.15, 2.95, s));
  if (k.kind === 0) return s > 5.05 ? 0 : mix(BIG, 0.01, smooth(4.45, 5.05, s)); // ค่อย ๆ หด
  if (s < 4.72) return BIG * (1 - 0.16 * smooth(4.5, 4.72, s)); // แกนยุบ
  return BIG * 0.84 * (1 - smooth(4.72, 4.8, s)); // ระเบิด
}

export function starColor(k, s) {
  const red = smooth(2.1, 2.9, s) * (k.kind ? 1 : 1 - smooth(4.5, 5, s));
  const white = k.kind ? 0 : smooth(4.6, 5.1, s);
  const ember = [0.8, 0.9, 1.1]; // ดาวแคระขาว
  return k.hot.map((v, i) => mix(mix(v, k.cool[i], red), ember[i], white));
}

// แสงวาบตอนระเบิด (ครั้งเดียว ไม่กะพริบ)
export const flash = (k, s) => (k.kind ? 0.8 * Math.exp(-(((s - 4.77) / 0.055) ** 2)) : 0);

// ชั้นในแกน: [ชื่อ, ระยะจากใจกลางเทียบรัศมีดาว]
export const layers = (k) => (k.kind
  ? [["Hydrogen", 0.88], ["Helium", 0.66], ["Carbon", 0.51], ["Neon", 0.4], ["Oxygen", 0.29], ["Silicon", 0.18], ["Iron", 0.05]]
  : [["Hydrogen", 0.78], ["Helium", 0.42], ["Carbon and oxygen", 0.12]]);
