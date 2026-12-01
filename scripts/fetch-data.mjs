// ดึงข้อมูลจาก API วันละครั้ง แล้วเขียนเป็น src/data/*.json
// แต่ละงานแยกกัน: งานไหนพัง เก็บไฟล์เก่าไว้ ไม่กระทบงานอื่น
import { writeFile, mkdir } from "node:fs/promises";
import { apodUrls } from "../src/lib/apod.js";
import { parseApod, parseSbdb, parseExoplanets, parseNeo, parseLaunches } from "../src/lib/parse.js";

const KEY = process.env.NASA_API_KEY || "DEMO_KEY";
const OUT = new URL("../src/data/", import.meta.url);

// ช่วงวันที่ 7 วันนับจากวันนี้ (NeoWs ขอได้สูงสุด 7 วัน)
const day = (offset) => new Date(Date.now() + offset * 864e5).toISOString().slice(0, 10);

// ดาวเคราะห์นอกระบบที่ใกล้โลกที่สุด 12 ดวง
const exoQuery =
  "select top 12 pl_name,hostname,pl_rade,sy_dist from pscomppars where sy_dist is not null order by sy_dist asc";

export const jobs = [
  {
    file: "apod.json",
    urls: apodUrls(KEY),
    parse: parseApod,
  },
  {
    file: "sbdb.json",
    url: "https://ssd-api.jpl.nasa.gov/sbdb.api?sstr=1I&phys-par=1",
    parse: parseSbdb,
  },
  {
    file: "exoplanets.json",
    url: `https://exoplanetarchive.ipac.caltech.edu/TAP/sync?format=json&query=${encodeURIComponent(exoQuery)}`,
    parse: parseExoplanets,
  },
  {
    file: "neows.json",
    url: `https://api.nasa.gov/neo/rest/v1/feed?start_date=${day(0)}&end_date=${day(6)}&api_key=${KEY}`,
    parse: (j) => parseNeo(j).slice(0, 8),
  },
  {
    // Launch Library 2 ฟรี 15 ครั้ง/ชม. -> เรียกแค่วันละครั้งจากสคริปต์นี้
    file: "launches.json",
    url: "https://ll.thespacedevs.com/2.3.0/launches/upcoming/?limit=6",
    parse: parseLaunches,
  },
];

// ลองทีละลิงก์ (บางงานมีลิงก์สำรอง) ลิงก์แรกที่ได้ข้อมูลถูกต้องคือคำตอบ
async function runJob(job) {
  const urls = job.urls || [job.url];
  const errors = [];
  for (const url of urls) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(30000), ...(job.init || {}) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = job.parse(await res.json());
      await writeFile(new URL(job.file, OUT), JSON.stringify(data, null, 2) + "\n");
      console.log(`ok   ${job.file}${errors.length ? " (fallback)" : ""}`);
      return true;
    } catch (err) {
      errors.push(err.message);
    }
  }
  // ไม่เขียนทับไฟล์เดิม
  console.warn(`skip ${job.file}: ${errors.join(" | ")}`);
  return false;
}

await mkdir(OUT, { recursive: true });
const results = [];
for (const job of jobs) results.push(await runJob(job));
console.log(`${results.filter(Boolean).length}/${jobs.length} sources updated`);
