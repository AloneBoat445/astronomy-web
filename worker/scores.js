// ตารางคะแนนออนไลน์ (Cloudflare D1)
// กันโกง: 1) ต้องเริ่มรอบเล่นก่อน server จับเวลาเอง 2) คะแนนต้องเป็นไปได้ในเวลานั้น
//         3) หนึ่งรอบส่งได้ครั้งเดียว 4) จำกัดจำนวนรอบต่อหนึ่งที่อยู่เน็ต
// ไม่เก็บที่อยู่ IP: เก็บรหัสย่อที่ผสมค่าลับสุ่มใหม่ทุกวัน ค่าลับวันเก่าถูกลบ จึงย้อนกลับไม่ได้
import { maxScore } from "../src/games/meteor/limits.js";
import { replay } from "../src/games/sling/rules.js";
import { publicName } from "../src/lib/names.js";

// ตรวจว่าคะแนนเป็นไปได้: ms = เวลาที่เล่นจริง (server จับเอง)
const GAMES = {
  meteor: (body, ms) => body.score <= maxScore(ms),
  // เหวี่ยงยาน: ยิงซ้ำทุกด่านแล้วคะแนนต้องตรง และเล่นนานพอกับเวลาบิน
  slingshot(body, ms) {
    const run = replay(body.proof);
    return run !== null && run.score === body.score && run.ms <= ms;
  },
};
const TOP = 10; // แสดง
const KEEP = 100; // เก็บต่อเกม
const PLAY_MS = 24 * 60 * 60 * 1000; // รอบเล่นหมดอายุใน 1 วัน (เกมที่ไม่จับเวลาเปิดค้างไว้ได้)
const GRACE_MS = 2000; // เผื่อเวลาเน็ต
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PLAYS = 200; // รอบต่อที่อยู่เน็ตต่อ 10 นาที (โรงเรียน/หอพักใช้ร่วมกันหลายคน)
const MAX_BODY = 2048;

const TABLES = [
  "CREATE TABLE IF NOT EXISTS plays (id TEXT PRIMARY KEY, game TEXT NOT NULL, who TEXT NOT NULL, started INTEGER NOT NULL, used INTEGER NOT NULL DEFAULT 0)",
  "CREATE INDEX IF NOT EXISTS plays_who ON plays (who, started)",
  "CREATE INDEX IF NOT EXISTS plays_started ON plays (started)",
  "CREATE TABLE IF NOT EXISTS salts (day INTEGER PRIMARY KEY, salt TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS scores (id INTEGER PRIMARY KEY, game TEXT NOT NULL, name TEXT NOT NULL, score INTEGER NOT NULL, at INTEGER NOT NULL)",
  "CREATE INDEX IF NOT EXISTS scores_top ON scores (game, score DESC, id)",
];
const ready = new WeakSet(); // สร้างตารางครั้งเดียวต่อ worker

async function prepare(db) {
  if (ready.has(db)) return;
  await db.batch(TABLES.map((sql) => db.prepare(sql)));
  ready.add(db);
}

const reply = (body, status = 200, cache = "no-store") => Response.json(body, { status, headers: { "cache-control": cache } });
const fail = (error, status) => reply({ error }, status);

// ค่าลับสุ่มประจำวัน (วันใหม่ = ค่าใหม่ และลบของเก่า)
async function saltOf(db, now) {
  const day = Math.floor(now / 86400000);
  const read = () => db.prepare("SELECT salt FROM salts WHERE day = ?").bind(day).first();
  const old = await read();
  if (old) return old.salt;
  await db.batch([
    db.prepare("DELETE FROM salts WHERE day < ?").bind(day),
    db.prepare("INSERT OR IGNORE INTO salts (day, salt) VALUES (?, ?)").bind(day, crypto.randomUUID()),
  ]);
  return (await read()).salt; // อ่านซ้ำ เผื่อคนอื่นสร้างพร้อมกัน
}

// IPv6 หนึ่งบ้านมีที่อยู่มหาศาล → นับรวมทั้งวง /64
export function network(ip) {
  if (!ip.includes(":")) return ip;
  const [head, tail] = ip.split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const gap = tail === undefined ? 0 : Math.max(0, 8 - left.length - right.length);
  return [...left, ...Array(gap).fill("0"), ...right].slice(0, 4).map((x) => x.replace(/^0+(?=.)/, "")).join(":");
}

// รหัสย่อของผู้เล่น
async function whoIs(request, db, now) {
  const ip = network(request.headers.get("cf-connecting-ip") ?? "local");
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${await saltOf(db, now)}|${ip}`));
  return [...new Uint8Array(hash).slice(0, 12)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function topOf(db, game) {
  const { results } = await db.prepare("SELECT name, score FROM scores WHERE game = ? ORDER BY score DESC, id LIMIT ?").bind(game, TOP).all();
  return results;
}

async function readBody(request) {
  const text = await request.text();
  if (text.length > MAX_BODY) return null;
  try {
    const body = JSON.parse(text);
    return body && typeof body === "object" ? body : null;
  } catch {
    return null;
  }
}

async function start(request, db, body, now) {
  const who = await whoIs(request, db, now);
  await db.prepare("DELETE FROM plays WHERE started < ?").bind(now - PLAY_MS).run();
  const { n } = await db.prepare("SELECT COUNT(*) AS n FROM plays WHERE who = ? AND started > ?").bind(who, now - WINDOW_MS).first();
  if (n >= MAX_PLAYS) return fail("slow down", 429);
  const play = crypto.randomUUID();
  await db.prepare("INSERT INTO plays (id, game, who, started) VALUES (?, ?, ?, ?)").bind(play, body.game, who, now).run();
  return reply({ play });
}

async function submit(db, body, now) {
  const { game, play, score } = body;
  if (!Number.isInteger(score) || score <= 0) return fail("bad score", 400);
  if (typeof play !== "string" || play.length > 64) return fail("bad play", 400);
  // จองแล้วอ่านในคำสั่งเดียว: ส่งซ้ำพร้อมกันก็ผ่านได้ครั้งเดียว (ไม่ลบแถว เพราะยังต้องนับจำนวนรอบ)
  const row = await db.prepare("UPDATE plays SET used = 1 WHERE id = ? AND game = ? AND used = 0 RETURNING started").bind(play, game).first();
  if (!row) return fail("play not found", 409);
  const ms = now - row.started;
  if (ms > PLAY_MS || !GAMES[game](body, ms + GRACE_MS)) return fail("score not possible", 422);
  const name = publicName(body.name);
  // ไม่ติดอันดับที่เก็บ → ไม่ต้องเขียนฐานข้อมูล
  const last = await db.prepare("SELECT score FROM scores WHERE game = ? ORDER BY score DESC, id LIMIT 1 OFFSET ?").bind(game, KEEP - 1).first();
  if (last && score <= last.score) return reply({ top: await topOf(db, game), name });
  await db.batch([
    db.prepare("INSERT INTO scores (game, name, score, at) VALUES (?, ?, ?, ?)").bind(game, name, score, now),
    db.prepare("DELETE FROM scores WHERE game = ?1 AND id NOT IN (SELECT id FROM scores WHERE game = ?1 ORDER BY score DESC, id LIMIT ?2)").bind(game, KEEP),
  ]);
  return reply({ top: await topOf(db, game), name });
}

export async function handleScores(request, db, now = Date.now()) {
  if (!db) return fail("off", 503); // ยังไม่ตั้งฐานข้อมูล → เว็บใช้คะแนนในเครื่อง
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/$/, "");

  if (request.method === "GET" && path === "/api/scores") {
    const game = url.searchParams.get("game");
    if (!Object.hasOwn(GAMES, game)) return fail("unknown game", 404);
    await prepare(db);
    return reply({ top: await topOf(db, game) }, 200, "public, max-age=10");
  }
  if (request.method !== "POST") return fail("method", 405);
  // รับเฉพาะคำขอจากเว็บนี้เอง
  if (request.headers.get("origin") !== url.origin) return fail("origin", 403);
  const body = await readBody(request);
  if (!body) return fail("bad body", 400);
  if (typeof body.game !== "string" || !Object.hasOwn(GAMES, body.game)) return fail("unknown game", 404);
  await prepare(db);
  if (path === "/api/scores/start") return start(request, db, body, now);
  if (path === "/api/scores") return submit(db, body, now);
  return fail("not found", 404);
}
