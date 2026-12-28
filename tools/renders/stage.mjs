// ถ่ายวิดีโอฉากของ stage.js: node tools/renders/stage.mjs <ฉาก,ฉาก|all> [--still วินาที] [--w 960] [--fps 20]
// ต้องมี playwright, esbuild (มากับ Astro) และ ffmpeg; Chrome ตัวที่ใช้ตั้งได้ด้วย CHROME=…
import { createServer } from "node:http";
import { mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const here = fileURLToPath(new URL(".", import.meta.url)), root = `${here}../../`, args = process.argv.slice(2);
const opt = (k, d) => (args.includes(k) ? Number(args[args.indexOf(k) + 1]) : d);
const ALL = { artemis: 7, helium: 6, decagon: 8, gaia: 8, roman: 7, neutron: 6, darkmatter: 8, exoplanets: 6, ending: 8 }; // วินาที
const COVER = { ending: 2.2, artemis: 2, gaia: 1.6 }; // วินาทีของภาพปก
const list = !args[0] || args[0] === "all" ? Object.keys(ALL) : args[0].split(","), W = opt("--w", 960), fps = opt("--fps", 20), still = opt("--still", null);
const { chromium } = await import(process.env.PLAYWRIGHT ?? "playwright");
const js = (await build({ entryPoints: [`${here}stage.js`], bundle: true, write: false, format: "iife" })).outputFiles[0].text;
const server = createServer((q, r) => {
  const p = new URL(q.url, "http://x").pathname;
  if (p === "/") return r.end(readFileSync(`${here}stage.html`));
  if (p === "/stage.out.js") return r.end(js);
  const f = `${root}public${p}`;
  return existsSync(f) ? r.end(readFileSync(f)) : (r.writeHead(404), r.end());
}).listen(0);
const port = server.address().port;
const b = await chromium.launch({ executablePath: process.env.CHROME, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
for (const m of list) {
  const T = ALL[m], pg = await b.newPage({ viewport: { width: W, height: Math.round((W * 9) / 16) } });
  pg.on("pageerror", (e) => console.log(m, String(e)));
  pg.on("console", (e) => e.type() === "error" && console.log(m, e.text().slice(0, 300)));
  await pg.goto(`http://localhost:${port}/?m=${m}&w=${W}&t=${T}`);
  await pg.waitForFunction("document.title==='ready'", null, { timeout: 120000 });
  const shot = async (t) => Buffer.from((await pg.evaluate(`drawAt(${t})`)).split(",")[1], "base64");
  if (still != null) { writeFileSync(`${here}still-${m}.jpg`, await shot(still)); await pg.close(); continue; }
  const dir = `${here}frames/${m}`; rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
  const t0 = Date.now();
  for (let i = 0; i < T * fps; i++) writeFileSync(`${dir}/${String(i).padStart(4, "0")}.jpg`, await shot(i / fps));
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(fps), "-i", `${dir}/%04d.jpg`, "-c:v", "libx264", "-preset", "slow", "-crf", "25", "-pix_fmt", "yuv420p", "-movflags", "+faststart", `${root}public/media/${m}.mp4`]);
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", `${dir}/${String(Math.round((COVER[m] ?? 1) * fps)).padStart(4, "0")}.jpg`, "-q:v", "4", `${root}public/media/${m}.jpg`]);
  console.log(m, `${Math.round((Date.now() - t0) / 1000)} s`);
  await pg.close();
}
await b.close(); server.close();
