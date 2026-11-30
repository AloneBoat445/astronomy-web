// ดึงข้อมูลจาก API วันละครั้ง แล้วเขียนเป็น src/data/*.json
// แต่ละงานแยกกัน: งานไหนพัง เก็บไฟล์เก่าไว้ ไม่กระทบงานอื่น
import { writeFile, mkdir } from "node:fs/promises";
import { parseApod } from "../src/lib/parse.js";

const KEY = process.env.NASA_API_KEY || "DEMO_KEY";
const OUT = new URL("../src/data/", import.meta.url);

export const jobs = [
  {
    file: "apod.json",
    url: `https://api.nasa.gov/planetary/apod?api_key=${KEY}`,
    parse: parseApod,
  },
];

async function runJob(job) {
  try {
    const res = await fetch(job.url, { signal: AbortSignal.timeout(30000), ...(job.init || {}) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = job.parse(await res.json());
    await writeFile(new URL(job.file, OUT), JSON.stringify(data, null, 2) + "\n");
    console.log(`ok   ${job.file}`);
    return true;
  } catch (err) {
    // ไม่เขียนทับไฟล์เดิม
    console.warn(`skip ${job.file}: ${err.message}`);
    return false;
  }
}

await mkdir(OUT, { recursive: true });
const results = [];
for (const job of jobs) results.push(await runJob(job));
console.log(`${results.filter(Boolean).length}/${jobs.length} sources updated`);
