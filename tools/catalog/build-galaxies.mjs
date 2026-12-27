// สร้าง public/data/ngc-galaxies.json จาก OpenNGC (CC BY-SA 4.0, Mattia Verga)
// ใช้: node tools/catalog/build-galaxies.mjs <OpenNGC/database_files/NGC.csv> [out.json]
import { readFileSync, writeFileSync } from "node:fs";
import { packGalaxies, pickGalaxies } from "../../src/map/ngc.js";

const [src = "NGC.csv", out = "public/data/ngc-galaxies.json"] = process.argv.slice(2);
const [head, ...lines] = readFileSync(src, "utf8").split(/\r?\n/).filter(Boolean).map((l) => l.split(";"));
const rows = lines.map((v) => Object.fromEntries(head.map((h, i) => [h, v[i] ?? ""])));
const list = pickGalaxies(rows);
writeFileSync(out, JSON.stringify(packGalaxies(list)));
console.log(`${list.length} galaxies → ${out}`);
