// สร้าง public/data/hyg-stars.json จาก HYG v4.2 (CC BY-SA 4.0, astronexus)
// และ public/data/hyg-bright.json (ดาวสว่างไกลกว่านั้น สำหรับชั้น Milky Way)
// ใช้: node tools/catalog/build-stars.mjs <hygdata_v42.csv.gz> [out.json] [bright.json]
// เลือกดาวในรัศมีชั้น Nearby stars (EDGE_LY) ตัด Sol กับ dist ≥ 100000 (parallax เสีย)
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { dirname } from "node:path";
import { pickRows, pickFar, packCatalog, FAR_LY, FAR_MAG } from "../../src/map/catalog.js";

// แยก CSV หนึ่งบรรทัด (รองรับ "..." และ "")
export function splitCsv(line) {
  const out = [];
  let cur = "", q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) {
      if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === ",") { out.push(cur); cur = ""; }
    else cur += c;
  }
  out.push(cur);
  return out;
}

export function parseCsv(text) {
  const lines = text.split(/\r?\n/).filter(Boolean);
  const head = splitCsv(lines[0]);
  return lines.slice(1).map((l) => {
    const v = splitCsv(l);
    const r = {};
    head.forEach((h, i) => { r[h] = v[i] ?? ""; });
    return r;
  });
}

const [src = "hygdata_v42.csv.gz", out = "public/data/hyg-stars.json", far = "public/data/hyg-bright.json"] = process.argv.slice(2);
if (process.argv[1]?.endsWith("build-stars.mjs")) {
  const rows = parseCsv(gunzipSync(readFileSync(src)).toString("utf8"));
  const save = (pack, file) => {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify(pack));
    console.log(`${pack.stars.length} stars, ${pack.names.length} names → ${file}`);
  };
  save(packCatalog(pickRows(rows)), out);
  save(packCatalog(pickFar(rows), `subset 100 to ${FAR_LY} ly, magnitude ${FAR_MAG} or brighter`), far);
}
