// ตารางคะแนนออนไลน์: ทุกคำสั่งคืน null เมื่อใช้ไม่ได้ (ยังไม่ตั้งฐานข้อมูล, ออฟไลน์, server ช้า)
// เกมจึงเล่นและเก็บคะแนนในเครื่องได้ตามปกติเสมอ
const API = "/api/scores";
const WAIT = 6000; // ms

async function call(path, options = {}, get = globalThis.fetch) {
  try {
    const res = await get(API + path, { ...options, signal: AbortSignal.timeout(WAIT) });
    if (!(res.headers.get("content-type") ?? "").includes("application/json")) return null;
    const body = await res.json();
    return res.ok ? body : { error: body?.error ?? "failed" };
  } catch {
    return null;
  }
}

const post = (path, data, get) => call(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data) }, get);
const listOf = (r) => (Array.isArray(r?.top) ? r.top.filter((e) => typeof e?.name === "string" && Number.isFinite(e.score)) : null);

// Top 10 ของโลก
export const worldTop = async (game, get) => listOf(await call(`?game=${encodeURIComponent(game)}`, {}, get));

// เริ่มเล่น: ขอรหัสรอบ (server จับเวลาเอง)
export const beginPlay = async (game, get) => (await post("/start", { game }, get))?.play ?? null;

// ส่งคะแนน คืน { top, name } หรือ { error } หรือ null
export async function sendScore({ game, play, name, score, proof }, get) {
  if (!play) return null;
  const r = await post("", { game, play, name, score, proof }, get);
  const top = listOf(r);
  return top ? { top, name: r.name } : r?.error ? { error: r.error } : null;
}
