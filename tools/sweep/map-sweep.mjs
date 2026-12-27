// กวาดทั้งแผนที่: ทุกจุดหมายในทุกชั้น — ลิงก์ตรง → ถึง → ซูมเข้าสุด → ซูมออกสุด → ลากรอบ 360°
// → ท่าปีน (ซูมที่ขอบ 3 ก้าว) → เลือกใหม่ (การ์ดต้องเป็นของวัตถุนั้น) / ภาพรวม: กลับเข้าทางแถบสเกล แล้วเช็กว่าถึงอีกครั้ง
// ใช้: node tools/sweep/map-sweep.mjs [baseUrl] [--only id,id] [--size 640x400] [--headed]
// ไม่มี npm dependency: Playwright มาจาก env PLAYWRIGHT (ค่าเริ่มต้น = path ของ global install ในเครื่องพัฒนา)
import { existsSync } from "node:fs";
import { join } from "node:path";
import { execSync } from "node:child_process";
import { pathToFileURL } from "node:url";

// หา Playwright: env PLAYWRIGHT > path ในเครื่องพัฒนา > global install ของ npm (npm install -g playwright)
function findPw() {
  if (process.env.PLAYWRIGHT) return process.env.PLAYWRIGHT;
  const dev = "/home/claude/.npm-global/lib/node_modules/playwright/index.mjs";
  if (existsSync(dev)) return dev;
  try { return join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright", "index.mjs"); } catch { return null; }
}
const PW = findPw();
if (!PW || !existsSync(PW)) {
  console.error(`FAIL Playwright not found${PW ? ` at ${PW}` : ""}. Install it once: npm install -g playwright, then npx playwright install chromium (or set PLAYWRIGHT to its index.mjs).`);
  process.exit(2);
}
const { chromium } = await import(pathToFileURL(PW).href);

// ---- อาร์กิวเมนต์ ----
const argv = process.argv.slice(2);
const opt = (k) => { const i = argv.indexOf(k); return i < 0 ? null : argv.splice(i, 2)[1]; };
const flag = (k) => { const i = argv.indexOf(k); if (i >= 0) argv.splice(i, 1); return i >= 0; };
const only = opt("--only")?.split(",").filter(Boolean) ?? null;
const [VW, VH] = (opt("--size") ?? "640x400").split("x").map(Number);
const headed = flag("--headed");
const verbose = flag("--verbose");
const T0 = Date.now();
const log = verbose ? (...a) => console.error(`  ${((Date.now() - T0) / 1000).toFixed(1)}s`, ...a) : () => {};
const BASE = (argv[0] ?? "http://localhost:4321").replace(/\/$/, "");
// ข้อความ error ของหน้าที่ไม่นับ: ฟอนต์ Google / เครือข่าย (เครื่องทดสอบอาจไม่มีเน็ต)
const NOISE = /fonts\.(googleapis|gstatic)\.com|net::ERR_|Failed to load resource/i;

// Chrome: env CHROME > /usr/bin/google-chrome (ถ้ามี) > Chromium ของ Playwright (npx playwright install chromium)
const CHROME = process.env.CHROME || (existsSync("/usr/bin/google-chrome") ? "/usr/bin/google-chrome" : undefined);
// GPU ซอฟต์แวร์ (SwiftShader) เสมอ: เหมือนกันทุกเครื่อง headless; GPU=1 = ใช้ GPU จริง
const ARGS = process.env.GPU === "1"
  ? ["--ignore-gpu-blocklist", "--no-sandbox"]
  : ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--no-sandbox"];

const T_LOAD = 90_000, T_WARP = 60_000, T_SETTLE = 40_000;
const RESET_MS = 700; // > 600 ms ของ edge.js: ท่าซูมเดิมจบแล้ว
const TOL = 0.05;
const WHEEL = 600; // px ต่อรอยตอนซูมหาขอบ (OrbitControls: ×0.95^6 ≈ 0.74 ต่อรอย) // rad: ลากครบรอบต้องกลับมาที่มุมเดิม

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)); // → (−π, π]
class Fail extends Error {}
const must = (ok, msg) => { if (!ok) throw new Fail(msg); };

// ---- สคริปต์ในหน้า (ก่อนโหลด): ธงทดสอบ + จดเวลาล้อจริง + จดคำใบ้ที่ขึ้น ----
function init() {
  globalThis.__MAP_TEST__ = true;
  window.__wheelT = [];
  window.__hints = [];
  addEventListener("wheel", (e) => { if (e.isTrusted) window.__wheelT.push(e.timeStamp); }, { capture: true, passive: true });
  // document ยังว่างตอนนี้: ผูกตอน DOM พร้อม
  addEventListener("DOMContentLoaded", () => {
    new MutationObserver(() => {
      const h = document.querySelector(".m-hint.on");
      if (h) window.__hints.push(h.textContent.trim());
    }).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["class"] });
  });
}

// สถานะจาก window.__map
const state = (page) => page.evaluate(() => {
  const m = window.__map;
  if (!m) return null;
  const { dist, min, max } = m.zoom;
  return { layer: m.layer, cam: m.cam, warp: m.warp, bh: m.bh, hint: m.hint, dist, min, max, pose: m.pose, yaw: m.bhYaw, turnPx: m.turnPx };
});
const waitFor = (page, fn, arg, timeout, what) =>
  page.waitForFunction(fn, arg, { timeout, polling: 100 }).catch(() => { throw new Fail(`timeout: ${what}`); });
// พัก = ไม่ warp และหลุมดำไม่อยู่กลางเฟด
const idle = (page, what = "rest", timeout = T_WARP) => waitFor(page, () => {
  const m = window.__map;
  if (!m || m.warp) return false;
  const b = m.bh;
  return b.a === b.to;
}, null, timeout, what);
const inBh = (s) => s.bh.to === 1;

// มุมราบของกล้องรอบเป้า (รอบแกนขึ้นของชั้น) หรือมุมที่ลากในหลุมดำ
function azOf(s) {
  if (inBh(s)) return s.yaw;
  const { dir: d, up: u } = s.pose;
  const r = Math.abs(u.x) < 0.9 ? { x: 1, y: 0, z: 0 } : { x: 0, y: 0, z: 1 };
  const k = r.x * u.x + r.y * u.y + r.z * u.z;
  let e1 = { x: r.x - k * u.x, y: r.y - k * u.y, z: r.z - k * u.z };
  const n = Math.hypot(e1.x, e1.y, e1.z);
  e1 = { x: e1.x / n, y: e1.y / n, z: e1.z / n };
  const e2 = { x: u.y * e1.z - u.z * e1.y, y: u.z * e1.x - u.x * e1.z, z: u.x * e1.y - u.y * e1.x };
  return Math.atan2(d.x * e2.x + d.y * e2.y + d.z * e2.z, d.x * e1.x + d.y * e1.y + d.z * e1.z);
}

// จุดบนจอที่อยู่บน canvas ที่รับอินพุต (ไม่ทับแผง/การ์ด/ป้าย): ใกล้กลางจอ + มีที่ลากแนวนอนมากสุด
const spot = (page) => page.evaluate(() => {
  const W = innerWidth, H = innerHeight;
  let best = null;
  for (let y = 20; y < H - 20; y += 16) {
    for (let x = 20; x < W - 20; x += 16) {
      const e = document.elementFromPoint(x, y);
      if (e?.tagName !== "CANVAS") continue;
      const room = Math.max(W - 10 - x, x - 10);
      const score = room - Math.abs(y - H / 2) * 0.5;
      if (!best || score > best.score) best = { x, y, score, dir: W - 10 - x >= x - 10 ? 1 : -1, room };
    }
  }
  return best;
});

// ระยะ (ชั้น) หรือระยะหลุมดำ + ขอบของทิศนั้นถึงแล้วหรือยัง (เผื่อ 1% เหมือน edge.js)
function atEdge(s, dir) {
  if (inBh(s)) return dir === "out" ? s.bh.dist >= 6 - 1e-6 : s.bh.dist <= 1.2 + 1e-6;
  return dir === "out" ? s.dist >= s.max * 0.99 : s.dist <= s.min * 1.01;
}
const where = (s) => (inBh(s) ? `bh ${s.bh.dist.toFixed(2)} AU` : `${s.layer}/${s.cam} dist ${s.dist.toPrecision(4)} [${s.min.toPrecision(4)}, ${s.max.toPrecision(4)}]`);

// ซูมด้วยล้อจริงทีละรอยจนถึงขอบ (หยุดก่อนรอยที่จะนับเป็นก้าวที่ขอบ) แล้วรอให้ท่าซูมจบ
async function zoomTo(page, dir) {
  const s0 = await state(page);
  let p = null;
  for (let i = 0; i < 120; i++) {
    const s = await state(page);
    must(s.layer === s0.layer && s.cam === s0.cam && s.bh.to === s0.bh.to && !s.warp, `zoom ${dir} left the view (${where(s)})`);
    if (atEdge(s, dir)) { log(`zoom ${dir} done after ${i} steps`, where(s)); await sleep(RESET_MS); return s; }
    // จุดเดิมยังเป็น canvas อยู่ไหม (ป้ายเลื่อนตามกล้อง) ไม่งั้นหาใหม่
    if (!p || !(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.tagName === "CANVAS", p))) {
      p = await spot(page);
      must(p, "no free spot on the map to zoom over");
    }
    await page.mouse.move(p.x, p.y);
    await page.mouse.wheel(0, dir === "in" ? -WHEEL : WHEEL);
    // รอให้เฟรมถัดไปขยับกล้อง (OrbitControls ซูมตอน update)
    const key = inBh(s) ? s.bh.dist : s.dist;
    await page.waitForFunction(([k, bh]) => {
      const m = window.__map;
      return (bh ? m.bh.dist : m.zoom.dist) !== k;
    }, [key, inBh(s)], { timeout: 5000, polling: 50 }).catch(() => {});
  }
  throw new Fail(`zoom ${dir}: limit not reached (${where(await state(page))})`);
}

// ลากแนวนอนรวม px (หลายช่วง เริ่มบน canvas ทุกช่วง) แล้วรอให้นิ่ง (damping)
async function dragBy(page, px) {
  let left = px;
  while (left > 0.5) {
    const p = await spot(page);
    must(p, "no free spot on the map to drag");
    const seg = Math.min(left, Math.max(60, p.room - 10), 400);
    await page.mouse.move(p.x, p.y);
    await page.mouse.down();
    await page.mouse.move(p.x + p.dir * seg, p.y, { steps: 12 });
    await page.mouse.up();
    left -= seg;
    await sleep(60);
  }
  // นิ่ง = มุมไม่เปลี่ยนเกิน 1e-4 สองครั้งติดกัน
  const t0 = Date.now();
  let prev = null, calm = 0;
  while (Date.now() - t0 < T_SETTLE) {
    await sleep(250);
    const a = azOf(await state(page));
    if (prev !== null && Math.abs(wrap(a - prev)) < 1e-4) { if (++calm >= 2) return a; } else calm = 0;
    prev = a;
  }
  throw new Fail("orbit never settled after drag");
}

// ลากรอบ 360°: ครึ่งรอบต้องไปอีกฝั่ง (≈ π) และครบรอบต้องกลับมาภายใน 0.05 rad
async function orbit360(page) {
  const s = await state(page);
  const a0 = azOf(s);
  log("orbit start", where(s), "turnPx", s.turnPx.toFixed(0));
  const half = s.turnPx / 2;
  const a1 = await dragBy(page, half);
  log("half turn", wrap(a1 - a0).toFixed(3));
  const d1 = Math.abs(wrap(a1 - a0));
  must(Math.abs(d1 - Math.PI) < 0.15, `half-turn drag moved ${d1.toFixed(3)} rad, not π (orbit clamped?)`);
  const a2 = await dragBy(page, half);
  const d2 = Math.abs(wrap(a2 - a0));
  must(d2 < TOL, `360° drag came back ${d2.toFixed(3)} rad off (limit ${TOL})`);
  const s2 = await state(page);
  must(s2.layer === s.layer && s2.cam === s.cam && s2.bh.to === s.bh.to && !s2.warp, "drag changed the view");
  return d2;
}

// ท่าปีน: 3 รอยล้อที่ขอบ. ลองล้อจริงก่อน; ถ้าเฟรมช้าจนสามรอยไม่อยู่ใน 600 ms → ส่ง WheelEvent เข้า handler จริงของ canvas
// expect(s) = สถานะหลังปีนถูกไหม; none = ต้องไม่เกิดอะไร
async function climb(page, dir, { none = false } = {}) {
  const s0 = await state(page);
  must(atEdge(s0, dir), `climb ${dir}: not at the limit (${where(s0)})`);
  const moved = () => page.evaluate((b) => {
    const m = window.__map;
    return m.warp || m.layer !== b.layer || m.cam !== b.cam || m.bh.to !== b.to;
  }, { layer: s0.layer, cam: s0.cam, to: s0.bh.to });
  const dy = dir === "in" ? -120 : 120;
  log(`climb ${dir}`, where(s0));
  await page.evaluate(() => { window.__wheelT = []; window.__hints = []; });
  const p = await spot(page);
  must(p, "no free spot on the map for the climb gesture");
  await page.mouse.move(p.x, p.y);
  for (let i = 0; i < 3; i++) await page.mouse.wheel(0, dy);
  let how = "real";
  const t0 = Date.now();
  while (Date.now() - t0 < 2500 && !(await moved())) await sleep(100);
  const ts = await page.evaluate(() => window.__wheelT);
  const span = ts.length >= 3 ? ts[ts.length - 1] - ts[ts.length - 3] : Infinity;
  // none + สามรอยจริงเข้าไปในเวลาที่นับได้ = ทดสอบได้ผลแล้ว ไม่ต้องส่งเอง
  if (!(await moved()) && !(none && span < 600)) {
    if (!none && span < 600) {
      throw new Fail(`climb ${dir}: 3 real wheel steps in ${span.toFixed(0)} ms did nothing (${where(await state(page))})`);
    }
    // ล้อจริงช้าเกินไป (เฟรมหนัก): ส่งสามเหตุการณ์ติดกันที่ canvas ที่รับอินพุต (ผ่าน capture ที่ stage + OrbitControls เหมือนจริง)
    await sleep(RESET_MS);
    await page.evaluate(() => { window.__hints = []; });
    // แยก task ทีละเหตุการณ์ (เหมือนล้อจริง): คำใบ้จากก้าวแรกได้ขึ้นจอก่อนก้าวที่สาม
    const took = await page.evaluate(async ({ x, y, dy }) => {
      const c = document.elementFromPoint(x, y);
      const t = performance.now();
      for (let i = 0; i < 3; i++) {
        if (i) { await null; await null; } // ให้ MutationObserver (microtask) ทำงานก่อน — ไม่รอเฟรม
        c.dispatchEvent(new WheelEvent("wheel", { deltaY: dy, clientX: x, clientY: y, bubbles: true, cancelable: true }));
      }
      return performance.now() - t;
    }, { x: p.x, y: p.y, dy });
    how = `dispatched (real wheel: 3 steps over ${Number.isFinite(span) ? span.toFixed(0) : "?"} ms; dispatched over ${took.toFixed(0)} ms)`;
    const t1 = Date.now();
    while (Date.now() - t1 < 2500 && !(await moved())) await sleep(100);
  }
  if (none) {
    must(!(await moved()), `climb ${dir} should do nothing here but did (${where(await state(page))})`);
    // ไม่มีคำใบ้ "Keep zooming…" และกล้องไม่ขยับ: ระยะอยู่ระหว่างระยะเดิมกับขอบ (ล้อที่ขอบดันได้แค่ถึงขอบ) ±1e-6
    const hints = await page.evaluate(() => window.__hints);
    must(!hints.length, `climb ${dir} should do nothing here but showed the hint "${hints[0]}"`);
    const s1 = await state(page);
    const d0 = inBh(s0) ? s0.bh.dist : s0.pose.dist, d1 = inBh(s1) ? s1.bh.dist : s1.pose.dist;
    const lim = inBh(s0) ? (dir === "in" ? 1.2 : 6) : dir === "in" ? s0.min : s0.max;
    const lo = Math.min(d0, lim) * (1 - 1e-6), hi = Math.max(d0, lim) * (1 + 1e-6);
    must(d1 >= lo && d1 <= hi, `climb ${dir} should do nothing here but the distance moved ${d0.toPrecision(7)} → ${d1.toPrecision(7)}`);
    return how;
  }
  must(await moved(), `climb ${dir}: 3 steps at the limit did nothing (${where(await state(page))})`);
  const hints = await page.evaluate(() => window.__hints);
  must(hints.some((h) => /^Keep zooming/.test(h)), `climb ${dir}: no "Keep zooming…" hint shown`);
  await idle(page, `climb ${dir} to finish`);
  return how;
}

// เลือกใหม่: ป้ายชื่อบนจอ (ถ้าเห็นในชั้นที่ใช้งาน) ไม่งั้นรายการจุดหมาย
async function repick(page, id) {
  const lbl = page.locator(`.m-labels:not([hidden]) .m-label[data-id="${id}"]:not(.off)`);
  if (await lbl.count()) {
    const box = await lbl.first().boundingBox({ timeout: 1000 }).catch(() => null); // ป้ายหลบไประหว่างวัด → ใช้รายการแทน
    const top = box && await page.evaluate(({ x, y, id }) => document.elementFromPoint(x, y)?.closest(".m-label")?.dataset.id === id,
      { x: box.x + box.width / 2, y: box.y + box.height / 2, id });
    if (top) { await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2); return "label"; }
  }
  const find = page.locator(".m-find");
  if (await find.isVisible()) await find.click();
  const item = page.locator(`.m-item[data-id="${id}"]`);
  await item.scrollIntoViewIfNeeded();
  await item.click();
  return "list";
}

// ภาพรวมของชั้น: กลับเข้าทางแถบสเกล ("Change scale" → ชั้น) ในหน้าเดิม ไม่โหลดใหม่
async function reEnter(page, d) {
  const sc = page.locator(".m-wsc");
  if ((await sc.getAttribute("aria-expanded")) !== "true") await sc.click();
  await page.locator(`.m-lv[data-layer="${d.layer}"]`).click();
  await waitFor(page, () => window.__map.warp, null, 5000, "scale bar to start travelling");
  await idle(page, "scale-bar arrival");
  const s = await state(page);
  must(s.layer === d.layer && s.cam === d.cam && s.bh.to === 0, `scale bar re-entered ${s.layer}/${s.cam}, expected ${d.layer}/${d.cam}`);
  must(s.dist >= s.min * 0.99 && s.dist <= s.max * 1.01, `scale-bar arrival distance outside zoom range (${where(s)})`);
  return "scale-bar";
}

// ไปลิงก์ตรง (โหลดหน้าใหม่ทุกครั้ง) แล้วรอให้พักที่จุดหมาย
async function open(page, id) {
  await page.goto("about:blank");
  await page.goto(`${BASE}/map/${id ? `#/map/${id}` : ""}`);
  await waitFor(page, () => !!window.__map, null, T_LOAD, "map to load (no window.__map — WebGL fallback?)");
  await idle(page, "arrival", T_LOAD);
  log("open", id || "(solar overview)");
  await page.evaluate(() => window.__map.still(true));
}

// ปลายทางของการปีน (สเปกจาก Task 4): null = ไม่มีที่ให้ไป
function climbGoal(stops, layer, cam, dir) {
  const order = Object.keys(stops); // เรียงจากในไปนอก
  const ov = cam === stops[layer] || (layer === "solar" && cam === "solar-system"); // solar-system = ภาพรวมระบบสุริยะ
  if (ov) {
    const to = order[order.indexOf(layer) + (dir === "out" ? 1 : -1)];
    return to ? { layer: to, cam: stops[to] } : null;
  }
  if (dir === "out") return { layer, cam: stops[layer] };
  return layer === "galaxy" && cam === "sgr-a-star" ? { bh: true } : null;
}
const isGoal = (s, g) => (g.bh ? s.bh.to === 1 : s.layer === g.layer && s.cam === g.cam && s.bh.to === 0);

// ---- หนึ่งจุดหมาย ----
async function sweepRig(page, d, stops, notes) {
  // ถึงแล้ว: ชั้นถูก, เป้าถูก, ระยะอยู่ในช่วงซูม
  let s = await state(page);
  must(s.layer === d.layer && s.cam === d.cam, `arrived at ${s.layer}/${s.cam}, expected ${d.layer}/${d.cam}`);
  must(s.dist >= s.min * 0.99 && s.dist <= s.max * 1.01, `arrival distance outside zoom range (${where(s)})`);
  await zoomTo(page, "in");
  // ซูมเข้าที่ขอบ: Sgr A* = เข้าหลุมดำ, ภาพรวม = ชั้นใน, อื่น ๆ = ไม่มีอะไรเกิด
  const gin = climbGoal(stops, d.layer, d.cam, "in");
  if (!gin) notes.push(`in:${await climb(page, "in", { none: true })}`);
  await zoomTo(page, "out");
  notes.push(`360 ${(await orbit360(page)).toFixed(3)}`);
  const gout = climbGoal(stops, d.layer, d.cam, "out");
  if (!gout) notes.push(`out:${await climb(page, "out", { none: true })}`);
  else {
    notes.push(`out:${await climb(page, "out")}`);
    s = await state(page);
    must(isGoal(s, gout), `climb out landed at ${s.layer}/${s.cam}, expected ${gout.layer}/${gout.cam}`);
    if (d.ov) must(s.layer !== d.layer, `climb out of the ${d.layer} overview left ${s.layer} active`);
  }
  return gin;
}

async function sweepOne(page, d, stops, notes) {
  await open(page, d.link);
  if (d.cam === "sgr-a-star") {
    // ลิงก์ตรง = หลุมดำเปิดเลย: ซูม 1.2–6 AU, ลากรอบ, แล้วปีนออกที่ 6 AU
    let s = await state(page);
    must(inBh(s) && s.bh.a === 1, "deep link to Sagittarius A* did not open the black hole");
    await zoomTo(page, "in");
    await zoomTo(page, "out");
    notes.push(`bh360 ${(await orbit360(page)).toFixed(3)}`);
    notes.push(`bh-out:${await climb(page, "out")}`);
    s = await state(page);
    must(s.bh.to === 0 && s.layer === "galaxy" && s.cam === "sgr-a-star", `left the black hole to ${where(s)}`);
    // ในดาราจักรที่ Sgr A*: ซูมเข้าสุด + ปีน = กลับเข้าหลุมดำ แล้วออกอีกครั้ง
    await zoomTo(page, "in");
    notes.push(`bh-in:${await climb(page, "in")}`);
    must(inBh(await state(page)), "zooming in at Sagittarius A* did not reopen the black hole");
    await zoomTo(page, "out");
    notes.push(`bh-out:${await climb(page, "out")}`);
  }
  const gin = await sweepRig(page, d, stops, notes);
  // ภาพรวม: ปีนเข้าจากลิงก์ใหม่ (ทางเข้าชั้นใน)
  if (gin && !gin.bh) {
    await open(page, d.link);
    await zoomTo(page, "in");
    notes.push(`in:${await climb(page, "in")}`);
    const s = await state(page);
    must(isGoal(s, gin), `climb in landed at ${s.layer}/${s.cam}, expected ${gin.layer}/${gin.cam}`);
  }
  // ภาพรวม: ปีนออกจากชั้นไปแล้ว (ชั้นเดิมต้องไม่ใช้งาน) → กลับเข้าทางแถบสเกล ในหน้าเดิม
  if (d.ov) {
    const s = await state(page);
    must(s.layer !== d.layer && !s.warp, `still in the ${d.layer} layer after climbing away (${where(s)})`);
    notes.push(`re-enter:${await reEnter(page, d)}`);
  }
  // ออกไปแล้ว → เลือกใหม่ แล้วต้องถึงอีกครั้ง พร้อมการ์ดของวัตถุนั้น
  if (d.pick) {
    notes.push(`re-pick:${await repick(page, d.cam)}`);
    await waitFor(page, () => window.__map.warp, null, 5000, "re-pick to start travelling").catch(async (e) => {
      const s = await state(page);
      if (!(s.cam === d.cam && !s.warp)) throw e; // อยู่ที่นั่นอยู่แล้ว = ไม่ต้อง warp
    });
    await idle(page, "re-pick arrival");
    const s = await state(page);
    must(s.layer === d.layer && s.cam === d.cam, `re-pick arrived at ${s.layer}/${s.cam}`);
    must(s.dist >= s.min * 0.99 && s.dist <= s.max * 1.01, `re-pick distance outside zoom range (${where(s)})`);
    if (d.cam === "sgr-a-star") must(inBh(s), "re-pick of Sagittarius A* did not reopen the black hole");
    const nm = await page.locator(".m-card .m-name").first().textContent({ timeout: 5000 }).catch(() => null);
    must(nm !== null, "re-pick did not open the card");
    must(nm.trim() === d.name, `re-pick opened the card "${nm.trim()}", expected "${d.name}"`);
  }
}

// ---- main ----
let browser;
try {
  browser = await chromium.launch({ headless: !headed, executablePath: CHROME, args: ARGS });
} catch (e) {
  console.error(`FAIL could not start Chrome${CHROME ? ` (${CHROME})` : " (Playwright's Chromium)"}: ${e.message.split("\n")[0]}`);
  console.error("Install Playwright's browser once with: npx playwright install chromium (or set CHROME to a Chrome/Chromium executable).");
  process.exit(2);
}
const ctx = await browser.newContext({ viewport: { width: VW, height: VH } });
await ctx.addInitScript(init);
const page = await ctx.newPage();
// error ของหน้าทุกแบบ: exception + console.error (ยกเว้นฟอนต์/เครือข่าย)
const errs = [];
page.on("pageerror", (e) => errs.push(e.message));
page.on("console", (m) => { if (m.type() === "error" && !NOISE.test(m.text())) errs.push(`console.error: ${m.text()}`); });

let list;
try {
  await open(page, "");
  const m = await page.evaluate(() => ({ dests: window.__map.dests, stops: window.__map.stops }));
  // ทุกจุดหมาย + ภาพรวมของชั้นดาว/ดาราจักร (ไม่มีการ์ด); ov = ภาพรวมของชั้น (กลับเข้าทางแถบสเกล)
  // ภาพรวมระบบสุริยะ = จุดหมาย sun (กล้องเดียวกัน): กวาดครั้งเดียว ทั้งแถบสเกลและการ์ด
  list = [
    // solar-system (ป้ายในชั้นดาว) ลิงก์ตรงไปภาพรวมระบบสุริยะ (route.js layerOf)
    ...m.dests.map((d) => ({ id: d.id, name: d.name, layer: d.id === "solar-system" ? "solar" : d.layer, cam: d.id, link: d.id, pick: true, ov: d.id === m.stops.solar })),
    { id: m.stops.stars, layer: "stars", cam: m.stops.stars, link: m.stops.stars, pick: false, ov: true },
    ...["galaxy", "group", "cosmos"].map((L) => ({ id: m.stops[L], layer: L, cam: m.stops[L], link: m.stops[L], pick: false, ov: true })),
  ];
  if (only) list = list.filter((d) => only.includes(d.id));
  list.stops = m.stops;
} catch (e) {
  console.log(`FAIL map did not start: ${e.message}`);
  await browser.close();
  process.exit(1);
}

console.log(`map sweep: ${list.length} stops at ${BASE} (${VW}×${VH}${process.env.GPU === "1" ? "" : ", SwiftShader"})`);
let bad = 0, dispatched = 0;
const t0 = Date.now();
for (const d of list) {
  errs.length = 0;
  const t = Date.now();
  const notes = [];
  try {
    await sweepOne(page, d, list.stops, notes);
    must(!errs.length, `page error: ${errs[0]}${errs.length > 1 ? ` (+${errs.length - 1} more)` : ""}`);
    dispatched += notes.filter((n) => n.includes("dispatched")).length;
    console.log(`ok    ${d.layer.padEnd(6)} ${d.id.padEnd(26)} ${((Date.now() - t) / 1000).toFixed(0).padStart(3)}s  ${notes.join(", ")}`);
  } catch (e) {
    bad++;
    const msg = e instanceof Fail ? e.message : `error: ${e.message.split("\n")[0]}`;
    const err = errs.length && !msg.startsWith("page error") ? `; page error: ${errs[0]}` : "";
    console.log(`FAIL  ${d.layer.padEnd(6)} ${d.id.padEnd(26)} ${msg}${err}${notes.length ? `  [done: ${notes.join(", ")}]` : ""}`);
  }
}
console.log(`\n${list.length - bad}/${list.length} ok in ${((Date.now() - t0) / 60000).toFixed(1)} min` +
  (dispatched ? `; ${dispatched} climb gesture(s) used dispatched WheelEvents on the map canvas (real wheel too slow under this GPU)` : "; all climb gestures used real wheel input"));
await browser.close();
process.exit(bad ? 1 : 0);
