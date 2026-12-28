// ตารางคะแนนออนไลน์ (Cloudflare D1)
// กันโกง: 1) ต้องเริ่มรอบเล่นก่อน server จับเวลาเอง 2) คะแนนต้องเป็นไปได้ในเวลานั้น
//         3) หนึ่งรอบส่งได้ครั้งเดียว 4) จำกัดจำนวนรอบต่อคน
// ไม่เก็บที่อยู่ IP ตรง ๆ: เก็บรหัสย่อที่เปลี่ยนทุกวันไว้นับรอบ แล้วลบเมื่อส่งคะแนนหรือรอบหมดอายุ
import { maxScore } from "../src/games/meteor/limits.js";
import { publicName } from "../src/lib/names.js";

const GAMES = { meteor: { limit: maxScore } };
const TOP = 10; // แสดง
const KEEP = 100; // เก็บต่อเกม
const PLAY_MS = 2 * 60 * 60 * 1000; // รอบเล่นหมดอายุใน 2 ชั่วโมง
const GRACE_MS = 2000; // เผื่อเวลาเน็ต
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PLAYS = 40; // รอบต่อคนต่อ 10 นาที
const MAX_BODY = 1024;

const TABLES = [
  "CREATE TABLE IF NOT EXISTS plays (id TEXT PRIMARY KEY, game TEXT NOT NULL, who TEXT NOT NULL, started INTEGER NOT NULL)",
  "CREATE INDEX IF NOT EXISTS plays_who ON plays (who, started)",
  "CREATE INDEX IF NOT EXISTS plays_started ON plays (started)",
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

// รหัสย่อของผู้เล่น (เปลี่ยนทุกวัน)
async function whoIs(request, now) {
  const ip = request.headers.get("cf-connecting-ip") ?? "local";
  const day = Math.floor(now / 86400000);
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${day}|${ip}`));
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
  const who = await whoIs(request, now);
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
  // ลบแล้วอ่านในคำสั่งเดียว: ส่งซ้ำพร้อมกันก็ผ่านได้ครั้งเดียว
  const row = await db.prepare("DELETE FROM plays WHERE id = ? AND game = ? RETURNING started").bind(play, game).first();
  if (!row) return fail("play not found", 409);
  const ms = now - row.started;
  if (ms > PLAY_MS || score > GAMES[game].limit(ms + GRACE_MS)) return fail("score not possible", 422);
  const name = publicName(body.name);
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
