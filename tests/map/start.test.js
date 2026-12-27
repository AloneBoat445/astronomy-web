// เปิดหน้าแผนที่ทั้งแบบไม่มีลิงก์และมีลิงก์ของทุกชั้น: ต้องวางกล้องได้ ไม่โยน error (เคยพลาดเพราะลืม import)
import { afterEach, describe, expect, it, vi } from "vitest";
import { createState, LS } from "../../src/map/view/app/state.js";
import { startAt } from "../../src/map/view/app/warp.js";

afterEach(() => vi.unstubAllGlobals());
function open(hash) {
  vi.stubGlobal("location", { hash, pathname: "/map/", search: "" });
  vi.stubGlobal("history", { replaceState() {} });
  vi.stubGlobal("fetch", () => new Promise(() => {}));
  const noop = () => {}, O = { x: 0, y: 0, z: 0 }, box = { l: 0, r: 0, t: 0, b: 0 };
  const ctx = createState({ reduced: false, clock: { date: new Date("2026-12-26"), rate: 1 }, scaleTo: 0 });
  const scene = () => ({ fov: 50, at: null, controls: {}, resize: noop, setVisible: noop, setOpacity: noop, setDate: noop, setSelected: noop, rest: noop, pos: () => O, extent: () => 1, place(t, d) { this.at = d; } });
  ctx.scs = Object.fromEntries(LS.map((L) => [L, scene()]));
  ctx.cvs = Object.fromEntries(LS.map((L) => [L, { style: {} }]));
  Object.assign(ctx, { solar: ctx.scs.solar, starsSc: ctx.scs.stars, galSc: ctx.scs.galaxy, sovR: 20, createBhView: () => null });
  ctx.ui = new Proxy({ stage: { clientWidth: 1200, clientHeight: 700 }, insets: box, cardInsets: box, frameBoxes: [box] }, { get: (t, k) => t[k] ?? noop });
  startAt(ctx);
  return ctx;
}

describe("opening the map", () => {
  for (const [hash, layer, cam] of [["", "solar", "sun"], ["#/map/nope", "solar", "sun"], ["#/map/earth", "solar", "earth"], ["#/map/stars-overview", "stars", "stars-overview"], ["#/map/galaxy-overview", "galaxy", "galaxy-overview"],
    ["#/map/andromeda-galaxy", "group", "andromeda-galaxy"], ["#/map/group-overview", "group", "group-overview"], ["#/map/laniakea", "cosmos", "laniakea"], ["#/map/cosmos-overview", "cosmos", "cosmos-overview"]]) {
    it(`${hash || "no link"} → ${layer}/${cam}`, () => {
      const c = open(hash);
      expect([c.layer, c.cam]).toEqual([layer, cam]);
      expect(c.scs[layer].at).toBeGreaterThan(0);
    });
  }
});
