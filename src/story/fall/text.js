// ข้อความและตัวเลขที่เปลี่ยนตามขนาดหลุมดำ
import { clockRate, radiusKm, speed, tideG, timeLeft } from "./physics.js";

export const START_R = 30;

export const HOLES = {
  star: {
    label: "10 Suns", mass: 10, massText: "10",
    who: "a black hole left behind by a dead star",
    endTitle: "Long gone",
    endText: "A hole this small stretches you far harder. The pull passed 10 times Earth gravity while you were still thousands of kilometres out, long before the horizon.",
  },
  sgr: {
    label: "Milky Way", mass: 4.3e6, massText: "4.3 million",
    who: "Sagittarius A*, the black hole at the centre of our galaxy",
    endTitle: "The last tenth of a second",
    endText: "Gravity pulls your feet harder than your head. Only now does the difference reach 10 times the gravity you feel on Earth, and it keeps climbing.",
  },
  m87: {
    label: "M87*", mass: 6.5e9, massText: "6.5 billion",
    who: "M87*, the giant black hole in the first ever black hole picture",
    endTitle: "Still in one piece",
    endText: "This far in, you feel nothing at all. A giant black hole stretches so gently that you cross the horizon and keep falling for hours, unharmed until almost the very end.",
  },
};

const short = (v) => (v >= 10 ? Math.round(v).toLocaleString("en-US") : v >= 1 ? v.toFixed(1) : v.toFixed(2));

export function duration(s) {
  if (s >= 172800) return `${short(s / 86400)} days`;
  if (s >= 5400) return `${short(s / 3600)} hours`;
  if (s > 90) return `${Math.round(s / 60)} min`;
  if (s >= 0.05) return `${short(s)} s`;
  if (s >= 1e-3) return `${short(s * 1e3)} ms`;
  return `${short(s * 1e6)} µs`;
}

export function kilometres(km) {
  if (km >= 1e9) return `${short(km / 1e9)} billion`;
  if (km >= 1e6) return `${(km / 1e6).toFixed(1)} million`;
  if (km >= 1000) { const step = km >= 1e4 ? 1000 : 10; return (Math.round(km / step) * step).toLocaleString("en-US"); }
  return short(km);
}

export const stretch = (g) =>
  `${g < 0.01 ? "under 0.01" : g < 1 ? g.toFixed(2) : g < 1e6 ? Math.round(g).toLocaleString("en-US") : "over 1 million"} g`;

export const outside = (r) => r > 1.001; // ยังส่งสัญญาณออกได้

// ค่าบนแผงตัวเลข
export function readout(r, mass) {
  return {
    dist: `${r >= 2 ? r.toFixed(1) : r >= 0.1 ? r.toFixed(2) : r.toFixed(3)} × horizon`,
    km: kilometres(r * radiusKm(mass)),
    left: duration(timeLeft(r, mass)),
    clock: outside(r) ? `${Math.round(clockRate(r) * 100)}% speed` : "no signal",
    tide: stretch(tideG(r, mass)),
  };
}

// ข้อความในเนื้อเรื่อง (ช่อง data-v ในหน้า)
export function storyText(id) {
  const h = HOLES[id];
  return {
    who: h.who, mass: h.massText, endTitle: h.endTitle, endText: h.endText,
    horizonLeft: duration(timeLeft(1, h.mass)), whole: duration(timeLeft(START_R, h.mass)),
  };
}

export function signalText(r) {
  return outside(r)
    ? `Your signal gets out. Your friend receives it stretched ${short(1 / (1 - speed(r)))} times longer, and redder.`
    : "You aim a signal outward. It never arrives: from the horizon inward, no light gets away.";
}

// ร่างกายยืดแค่ไหน 0..1 (เริ่มที่ 0.3 g เต็มที่ 10 g)
export const bodyPull = (g) => Math.min(1, Math.max(0, Math.log10(g / 0.3) / Math.log10(10 / 0.3)));
