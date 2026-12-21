// อบชั้นเมฆของโลก (แถบหน้าแรก) เป็นภาพครั้งเดียว → public/textures/clouds.png
// ลายเดียวกับตอนสร้างในหน้าเว็บ: เมล็ดสุ่ม + สัญญาณรบกวนชุดเดียวกัน (src/lib/journey-scenes.js)
// ใช้: node tools/renders/bake-clouds.mjs  (ไม่มี dependency: zlib ของ Node)
import { writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { cloudMask, noiseOf, seeded, CLOUD_W } from "../../src/lib/journey-scenes.js";

// CRC-32 ของ PNG
const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => {
  const t = Buffer.from(type, "ascii"), len = Buffer.alloc(4), sum = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  sum.writeUInt32BE(crc(Buffer.concat([t, data])));
  return Buffer.concat([len, t, data, sum]);
};

// PNG เทา 8 บิต; ตัวกรอง Up ทุกแถว (แถวแรก = None) → บีบอัดได้ดีกับลายนุ่ม ๆ
export function grayPng(px, w, h) {
  const raw = Buffer.alloc(h * (w + 1));
  for (let y = 0; y < h; y++) {
    raw[y * (w + 1)] = y ? 2 : 0;
    for (let x = 0; x < w; x++) raw[y * (w + 1) + 1 + x] = (px[y * w + x] - (y ? px[(y - 1) * w + x] : 0)) & 255;
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 0; // 8 บิต, เทา
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}

const out = new URL("../../public/textures/clouds.png", import.meta.url);
const png = grayPng(cloudMask(noiseOf(seeded()), CLOUD_W), CLOUD_W, CLOUD_W / 2);
writeFileSync(out, png);
console.log(`clouds.png ${CLOUD_W}×${CLOUD_W / 2}, ${(png.length / 1024).toFixed(0)} KB`);
