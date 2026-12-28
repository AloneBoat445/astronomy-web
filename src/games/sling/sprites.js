// ภาพดาวของเกมเหวี่ยงยาน: วาดจากสัญญาณรบกวนครั้งเดียวต่อชนิด แล้วเก็บไว้ใช้ซ้ำ
export const hash = (x, y) => { let v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, e = y - j, u = f * f * (3 - 2 * f), v = e * e * (3 - 2 * e); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
const fbm = (x, y) => { let a = 0.5, s = 0; for (let i = 0; i < 5; i++) { s += a * noise(x, y); x = x * 2.03 + 3.1; y = y * 2.03 + 1.7; a *= 0.5; } return s; };
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const LOOK = {
  rock: (u, v) => { const f = fbm(u * 2.6 + 4, v * 2.6), c = fbm(u * 7, v * 7 + 9); return mix([78, 58, 48], [186, 142, 108], Math.min(1, Math.max(0, f * 1.7 - 0.35 + c * 0.25))); },
  gas: (u, v) => { const w = fbm(u * 2.4, v * 5) * 0.5, b = 0.5 + 0.5 * Math.sin((v + w * 0.34) * 17), k = fbm(u * 3 + w * 3, v * 16); return mix(mix([148, 98, 62], [226, 196, 154], b), [246, 232, 208], k * 0.45); },
  ice: (u, v) => { const f = fbm(u * 2.2 + 8, v * 3.4 + fbm(u * 4, v * 4)); return mix([66, 92, 118], [206, 222, 232], Math.min(1, Math.max(0, f * 2 - 0.55))); },
  moon: (u, v) => { const f = fbm(u * 3 + 2, v * 3), c = Math.abs(fbm(u * 9, v * 9) - 0.5); return mix([84, 82, 80], [188, 184, 176], Math.min(1, f * 1.3 - c)); },
};
const sprites = {};
export function sprite(kind) {
  if (sprites[kind]) return sprites[kind];
  const S = 256, c = document.createElement("canvas"); c.width = c.height = S; const x = c.getContext("2d"), im = x.createImageData(S, S);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const a = (i + 0.5) / S * 2 - 1, b = (j + 0.5) / S * 2 - 1, r2 = a * a + b * b; if (r2 > 1) continue;
    const z = Math.sqrt(1 - r2), u = Math.atan2(a, z), v = Math.asin(b), sun = kind === "sun" || kind === "blue"; let col;
    if (sun) { const f = fbm(u * 6 + 3, v * 6), k = fbm(u * 14, v * 14); col = mix(kind === "sun" ? [226, 132, 58] : [120, 156, 214], kind === "sun" ? [255, 238, 204] : [240, 247, 255], Math.min(1, f * 0.9 + k * 0.5)).map((q) => q * (0.62 + 0.42 * z)); }
    else { const li = Math.max(0, -0.56 * a - 0.46 * b + 0.69 * z), rim = Math.pow(1 - z, 3) * 0.16; col = LOOK[kind](u, v).map((q, t) => q * (0.05 + 1.08 * Math.pow(li, 0.85)) + rim * [120, 140, 170][t] * (li + 0.15)); }
    const o = (j * S + i) * 4; im.data[o] = col[0]; im.data[o + 1] = col[1]; im.data[o + 2] = col[2]; im.data[o + 3] = 255 * Math.min(1, (1 - Math.sqrt(r2)) * S * 0.5);
  }
  x.putImageData(im, 0, 0); return (sprites[kind] = c);
}
