import { describe, it, expect, beforeEach } from "vitest";
import { handleScores, network } from "../../worker/scores.js";
import worker from "../../worker/index.js";
import { maxScore } from "../../src/games/meteor/limits.js";
import { replay } from "../../src/games/sling/rules.js";
import solutions from "../games/sling-solutions.json";
import { fakeD1 } from "./d1.js";

const SITE = "https://site.test", T0 = 1_800_000_000_000, MIN = 60_000;
const has = Boolean(fakeD1());
let db;
beforeEach(() => { db = fakeD1(); });

const post = (path, body, { now = T0, ip = "1.1.1.1", origin = SITE } = {}) =>
  handleScores(new Request(`${SITE}/api/scores${path}`, { method: "POST", headers: { origin, "cf-connecting-ip": ip }, body: typeof body === "string" ? body : JSON.stringify(body) }), db, now);
const top = async () => (await (await handleScores(new Request(`${SITE}/api/scores?game=meteor`), db, T0)).json()).top;
const begin = async (o) => (await (await post("/start", { game: "meteor" }, o)).json()).play;
const send = (play, score, o = {}) => post("", { game: "meteor", play, score, name: o.name ?? "Ann" }, { now: T0 + MIN, ...o });

it.runIf(process.env.CI)("CI has SQLite, so the board tests really run", () => expect(has).toBe(true));

describe.skipIf(!has)("online scores", () => {
  it("saves a possible score and shows it", async () => {
    const res = await send(await begin(), 900);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ name: "Ann", top: [{ name: "Ann", score: 900 }] });
    expect(await top()).toEqual([{ name: "Ann", score: 900 }]);
  });
  it("one play counts once, even when sent twice at the same moment", async () => {
    const play = await begin();
    const codes = (await Promise.all([send(play, 900), send(play, 900)])).map((r) => r.status).sort();
    expect(codes).toEqual([200, 409]);
    expect(await top()).toHaveLength(1);
  });
  it("refuses a score that needs more time than was played", async () => {
    expect((await send(await begin(), maxScore(MIN) * 3)).status).toBe(422);
    expect((await send(await begin(), 5000, { now: T0 + 1000 })).status).toBe(422);
    expect(await top()).toEqual([]);
  });
  it("refuses made-up plays, old plays and bad numbers", async () => {
    expect((await send("nope", 100)).status).toBe(409);
    expect((await send(await begin(), 100, { now: T0 + 25 * 60 * MIN })).status).toBe(422);
    for (const bad of [0, -5, 1.5, "100", null]) expect((await send(await begin(), bad)).status).toBe(400);
  });
  it("refuses other sites, unknown games, broken or huge bodies", async () => {
    expect((await post("/start", { game: "meteor" }, { origin: "https://evil.test" })).status).toBe(403);
    expect((await post("/start", { game: "toString" })).status).toBe(404);
    expect((await post("/start", "{")).status).toBe(400);
    expect((await post("/start", "null")).status).toBe(400);
    expect((await post("/start", JSON.stringify({ game: "meteor", x: "a".repeat(3000) }))).status).toBe(400);
    expect((await handleScores(new Request(`${SITE}/api/scores`, { method: "DELETE" }), db, T0)).status).toBe(405);
  });
  it("slingshot: replays the shots and takes only the score they really give", async () => {
    const proof = solutions.map((s) => ({ ...s, n: 1 })), { score, ms } = replay(proof);
    const game = "slingshot", play = async () => (await (await post("/start", { game })).json()).play;
    const go = async (body, now = T0 + ms) => (await post("", { game, play: await play(), name: "Ann", score, proof, ...body }, { now })).status;
    expect(await go({ score: score + 100 })).toBe(422);
    expect(await go({ proof: undefined })).toBe(422);
    expect(await go({}, T0 + ms - 5000)).toBe(422); // เร็วกว่าเวลาบินจริง
    expect(await go({})).toBe(200);
    // รอบของเกมอื่นใช้ไม่ได้
    expect((await post("", { game, play: await begin(), name: "Ann", score, proof }, { now: T0 + ms })).status).toBe(409);
  });
  it("limits how many plays one person starts, not other people", async () => {
    // ส่งคะแนนแล้วก็ยังนับเป็นหนึ่งรอบ
    for (let i = 0; i < 200; i++) { const play = await begin(); expect(play).toBeTruthy(); if (i % 2) expect((await send(play, 100)).status).toBe(200); }
    expect((await post("/start", { game: "meteor" })).status).toBe(429);
    expect((await post("/start", { game: "meteor" }, { ip: "2.2.2.2" })).status).toBe(200);
    expect((await post("/start", { game: "meteor" }, { now: T0 + 11 * MIN })).status).toBe(200);
  });
  it("shows ten, keeps a hundred, first come first on a tie", async () => {
    for (let i = 0; i < 105; i++) await send(await begin({ ip: `9.9.${i}.1` }), 100 + (i % 7), { name: `p${i}` });
    const list = await top();
    expect(list).toHaveLength(10);
    expect(list[0]).toEqual({ name: "p6", score: 106 });
    expect(db.raw.prepare("SELECT COUNT(*) AS n FROM scores").get().n).toBe(100);
  });
  it("treats one IPv6 home as one person", async () => {
    for (let i = 0; i < 200; i++) await begin({ ip: `2001:db8:1:2::${i.toString(16)}` });
    expect((await post("/start", { game: "meteor" }, { ip: "2001:db8:1:2:ffff::9" })).status).toBe(429);
    expect((await post("/start", { game: "meteor" }, { ip: "2001:db8:1:3::9" })).status).toBe(200);
    expect([network("2001:db8::1"), network("1.2.3.4"), network("::1")]).toEqual(["2001:db8:0:0", "1.2.3.4", "0:0:0:0"]);
  });
  it("does not write scores that miss the top hundred", async () => {
    for (let i = 0; i < 100; i++) await send(await begin({ ip: `8.8.${i}.1` }), 500);
    const lastId = () => db.raw.prepare("SELECT MAX(id) AS id FROM scores").get().id;
    const before = lastId();
    expect((await send(await begin(), 400)).status).toBe(200);
    expect(lastId()).toBe(before);
    await send(await begin(), 600);
    expect((await top())[0].score).toBe(600);
  });
  it("uses a new secret every day and deletes the old one", async () => {
    await begin();
    const day1 = db.raw.prepare("SELECT * FROM salts").all();
    await begin({ now: T0 + 24 * 60 * MIN });
    const day2 = db.raw.prepare("SELECT * FROM salts").all();
    expect([day1.length, day2.length]).toEqual([1, 1]);
    expect(day2[0].salt).not.toBe(day1[0].salt);
  });
  it("cleans names and never stores the address", async () => {
    const res = await send(await begin(), 100, { name: "<b>F.u-c k</b>" });
    expect((await res.json()).name).toBe("Anon");
    await begin();
    expect(JSON.stringify(db.raw.prepare("SELECT * FROM plays").all())).not.toContain("1.1.1.1");
  });
});

describe("worker without a database", () => {
  const env = { ASSETS: { fetch: async () => new Response("page") } };
  it("says the board is off", async () => expect((await worker.fetch(new Request(`${SITE}/api/scores?game=meteor`), env)).status).toBe(503));
  it("still serves the site", async () => expect(await (await worker.fetch(new Request(`${SITE}/map/`), env)).text()).toBe("page"));
  it("answers unknown api paths itself", async () => expect((await worker.fetch(new Request(`${SITE}/api/x`), env)).status).toBe(404));
  it("hides database errors", async () => {
    const broken = { ...env, DB: { prepare: () => ({}), batch: async () => { throw new Error("secret detail"); } } };
    const res = await worker.fetch(new Request(`${SITE}/api/scores?game=meteor`), broken);
    expect([res.status, await res.text()]).toEqual([500, '{"error":"server"}']);
  });
});
