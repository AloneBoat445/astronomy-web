// แบบจำลองวัตถุในชั้น Milky Way ที่ไม่ใช่เมฆ — ข้อมูลล้วน (ไม่มี Three)
// r = รัศมีภาพ (ly), หน่วยข้างในแบบ = รัศมี 1; กระจุกดาวใช้ขนาดจริง ส่วนดาว/ดาวเคราะห์วาดใหญ่เกินจริง (หมายเหตุบนการ์ด)
// กระจุก: n = จำนวนจุด, core = รัศมีแกนกลางเทียบ r, blue = สัดส่วนดาวฟ้า, big = ดาวเด่น
export const CLUSTERS = {
  "omega-centauri": { r: 75, n: 14000, core: 0.2, blue: 0.08 },
  "47-tucanae": { r: 60, n: 12000, core: 0.12, blue: 0.03 },
  m13: { r: 72, n: 9000, core: 0.16, blue: 0.1 },
  m4: { r: 35, n: 5000, core: 0.2, blue: 0.08 },
  m22: { r: 50, n: 7000, core: 0.2, blue: 0.1 },
  m15: { r: 88, n: 9000, core: 0.06, blue: 0.12 },
  m3: { r: 90, n: 9000, core: 0.13, blue: 0.1 },
  m5: { r: 80, n: 9000, core: 0.13, blue: 0.1 },
  m54: { r: 150, n: 9000, core: 0.1, blue: 0.05 },
  hyades: { r: 9, n: 320, core: 0.45, open: true, blue: 0.45, big: 14 },
  "beehive-cluster": { r: 9, n: 700, core: 0.4, open: true, blue: 0.55, big: 20 },
  "double-cluster": { r: 330, n: 1500, core: 0.16, open: true, blue: 0.93, big: 60, twin: 0.48 },
  "westerlund-1": { r: 6, n: 2600, core: 0.22, open: true, blue: 0.72, big: 40 },
};

// ดาวเคราะห์ในแบบ: a = รัศมีวง, s = รัศมีดาวเคราะห์, w = ความเร็วเชิงมุม, p = มุมเริ่ม (องศา)
// cls: gas [สีสว่าง, มืด, แถบ], rock [สว่าง, มืด, หลุม, ความถี่]
export const ODDS = {
  "vela-pulsar": { kind: "pulsar", r: 2, spin: 2.2, tilt: 40, col: 0x9fc4ff },
  "first-pulsar": { kind: "pulsar", r: 2, spin: 1.1, tilt: 28, col: 0xb8c8ff },
  "j0740-6620": { kind: "pulsar", r: 2, spin: 3.2, tilt: 55, col: 0xcfe0ff, mate: { a: 0.86, s: 0.045, col: 0xdfe8ff } },
  "lich-pulsar": { kind: "pulsar", r: 2, spin: 2.6, tilt: 48, col: 0xa8d0ff, size: 0.5, planets: [{ a: 0.36, s: 0.012, w: 0.5, p: 40 }, { a: 0.62, s: 0.026, w: 0.2, p: 200 }, { a: 0.82, s: 0.024, w: 0.13, p: 320 }] },
  "sgr-1806-20": { kind: "magnetar", r: 2, spin: 0.5, tilt: 25, col: 0xc89cff },
  "gaia-bh1": { kind: "bh", r: 1.5, hole: 0.1, star: { tempK: 5850, s: 0.17, a: 0.62 } },
  "gaia-bh3": { kind: "bh", r: 1.5, hole: 0.15, star: { tempK: 5200, s: 0.25, a: 0.66 } },
  "vy-canis-majoris": { kind: "hyper", r: 2 },
  "wr-140": { kind: "shells", r: 2, n: 17 },
  "toi-700-d": { kind: "system", r: 1, star: { tempK: 3480, s: 0.15 }, planets: [
    { a: 0.27, s: 0.018, w: 0.5, p: 210, rock: [0xb59c84, 0x6f5a49, 0.6, 5] }, { a: 0.38, s: 0.04, w: 0.31, p: 100, gas: [0xb9dccf, 0x5b9a94, 2.5] },
    { a: 0.56, s: 0.026, w: 0.18, p: 345, rock: [0x7f9db0, 0x4a5a50, 0.1, 3] }, { a: 0.72, s: 0.03, w: 0.13, p: 60, rock: [0x7fa8c8, 0x5a6a48, 0.1, 3], me: true }] },
  "k2-18-b": { kind: "planet", r: 1, star: { tempK: 3457, s: 0.2 }, me: { s: 0.36, gas: [0xa9d6e6, 0x4f8fb5, 2.5] } },
  "hr-8799": { kind: "system", r: 1, star: { tempK: 7193, s: 0.085 }, planets: [
    { a: 0.24, s: 0.034, w: 0.3, p: 30, gas: [0xd88a5c, 0x7a3a28, 6] }, { a: 0.4, s: 0.036, w: 0.14, p: 250, gas: [0xe09a68, 0x8a4630, 7] },
    { a: 0.64, s: 0.038, w: 0.07, p: 150, gas: [0xc87c58, 0x6e3426, 6] }, { a: 0.94, s: 0.034, w: 0.04, p: 335, gas: [0xb86a50, 0x5c2a22, 8] }] },
  "hd-209458-b": { kind: "planet", r: 1, star: { tempK: 6092, s: 0.29 }, me: { s: 0.24, gas: [0x9fb8d8, 0x4a5f8a, 5] }, tail: 0x7fa8ff },
  "kepler-16-b": { kind: "planet", r: 1, star: { tempK: 4450, s: 0.17 }, star2: { tempK: 3311, s: 0.07, a: 0.32 }, me: { s: 0.3, gas: [0xd9c7a0, 0x9a7a58, 7] } },
  "kepler-186-f": { kind: "planet", r: 1, star: { tempK: 3755, s: 0.12 }, me: { s: 0.34, rock: [0x8fa0a8, 0x5c4a40, 0.15, 3] } },
  "wasp-12-b": { kind: "planet", r: 1, star: { tempK: 6360, s: 0.31 }, me: { s: 0.17, egg: 1.35, gas: [0x7a5a4c, 0x2c1a1a, 6] }, stream: 0xffa060 },
  "kepler-452-b": { kind: "planet", r: 1, star: { tempK: 5757, s: 0.16 }, me: { s: 0.34, rock: [0x9ab0a8, 0x7a5c44, 0.12, 2.6] } },
};

// รัศมีภาพ (ly) ของแบบจำลอง; ไม่มีแบบ = 0
export const modelR = (id) => CLUSTERS[id]?.r ?? ODDS[id]?.r ?? 0;
// กรอบเมื่อไปถึงเทียบ r
export const MODEL_FRAME = (id) => (CLUSTERS[id] ? 0.8 : 1.15);
// ขอบซูม [ใกล้สุด, ไกลสุด]: กระจุกเข้าไปข้างในได้ ดาวไม่ทะลุผิว
export const modelLimits = (id, a) => (CLUSTERS[id] ? [0.06 * a, 4 * a] : [(ODDS[id]?.kind === "planet" ? 0.55 : 0.35) * a, 4 * a]); // ดาวเคราะห์เด่น: ดาวแม่อยู่ข้าง ๆ ต้องไม่หลุดเข้าไปข้างใน
