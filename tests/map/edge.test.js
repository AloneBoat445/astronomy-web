import { describe, it, expect } from "vitest";
import { createEdge, nextLayer, atLimit, hintText, wheelStep, pinchStep, OV_OF, isOverview, crossTo, sameStop, climbTo, trailStep } from "../../src/map/edge.js";
import { GALAXY_OV } from "../../src/map/galaxy.js";

describe("createEdge (brief)", () => {
  it("one flick only hints", () => { const e = createEdge(); expect(e.push("out", 0)).toBe("hint"); });
  it("three steps in a row go", () => { const e = createEdge(); e.push("out", 0); e.push("out", 100); expect(e.push("out", 200)).toBe("go"); });
  it("a pause resets the count", () => { const e = createEdge(); e.push("out", 0); e.push("out", 100); expect(e.push("out", 900)).toBe("hint"); });
  it("a long inertial scroll crosses once", () => {
    const e = createEdge(); const r = [];
    for (let t = 0; t < 1000; t += 50) r.push(e.push("out", t));
    expect(r.filter((x) => x === "go")).toHaveLength(1);
  });
  it("changing direction starts over", () => { const e = createEdge(); e.push("out", 0); e.push("out", 50); expect(e.push("in", 100)).toBe("hint"); });
});

describe("createEdge (one crossing per gesture)", () => {
  it("the second step returns null (still counting)", () => {
    const e = createEdge();
    e.push("out", 0);
    expect(e.push("out", 100)).toBe(null);
  });
  it("respects need", () => {
    const e = createEdge({ need: 2 });
    e.push("in", 0);
    expect(e.push("in", 10)).toBe("go");
  });
  it("respects resetMs", () => {
    const e = createEdge({ resetMs: 100 });
    e.push("out", 0); e.push("out", 50);
    expect(e.push("out", 200)).toBe("hint");
  });
  it("a scroll that keeps going for 5 s (past a warp) still crosses once", () => {
    const e = createEdge(); const r = [];
    for (let t = 0; t < 5000; t += 50) r.push(e.push("out", t));
    expect(r.filter((x) => x === "go")).toHaveLength(1);
  });
  it("ignores input for 1.2 s after go even after a pause", () => {
    const e = createEdge();
    e.push("out", 0); e.push("out", 50); e.push("out", 100); // go
    expect(e.push("out", 800)).toBe(null); // 700 ms quiet แต่ยังไม่ครบ 1.2 วิ
    expect(e.push("out", 850)).toBe(null);
  });
  it("a new gesture after a pause can cross again", () => {
    const e = createEdge();
    e.push("out", 0); e.push("out", 50); expect(e.push("out", 100)).toBe("go");
    expect(e.push("out", 2000)).toBe("hint");
    e.push("out", 2100);
    expect(e.push("out", 2200)).toBe("go");
  });
  it("hold (input away from the edge or during a warp) resets the count", () => {
    const e = createEdge();
    e.push("out", 0); e.push("out", 50); e.hold(100);
    expect(e.push("out", 150)).toBe("hint");
  });
  it("hold keeps the gesture alive while a warp runs", () => {
    const e = createEdge();
    e.push("out", 0); e.push("out", 50); e.push("out", 100); // go
    for (let t = 150; t < 4000; t += 50) e.hold(t);
    expect(e.push("out", 4050)).toBe(null);
  });
  it("seen keeps time without counting or resetting", () => {
    const e = createEdge();
    e.push("out", 0);
    for (let t = 100; t <= 1000; t += 100) e.seen(t); // ทัชแพด Δ เล็ก ๆ ระหว่างก้าว
    expect(e.push("out", 1100)).toBe(null); // ยังเป็นก้าวที่ 2 ของท่าเดิม
    expect(e.push("out", 1200)).toBe("go");
  });
  it("reset clears the count", () => {
    const e = createEdge();
    e.push("out", 0); e.push("out", 50); e.reset();
    expect(e.push("out", 100)).toBe("hint");
  });
});

describe("nextLayer", () => {
  it("out goes to the outer layer, in to the inner one", () => {
    expect(nextLayer("solar", "out")).toBe("stars");
    expect(nextLayer("stars", "out")).toBe("galaxy");
    expect(nextLayer("galaxy", "in")).toBe("stars");
    expect(nextLayer("stars", "in")).toBe("solar");
    expect(nextLayer("galaxy", "out")).toBe("group");
    expect(nextLayer("group", "out")).toBe("cosmos");
    expect(nextLayer("cosmos", "in")).toBe("group");
  });
  it("has nothing past the ends", () => {
    expect(nextLayer("cosmos", "out")).toBe(null);
    expect(nextLayer("solar", "in")).toBe(null);
    expect(nextLayer("nope", "out")).toBe(null);
  });
});

describe("atLimit", () => {
  it("out: at maxDistance within 1%", () => {
    expect(atLimit(100, 1, 100, "out")).toBe(true);
    expect(atLimit(99.5, 1, 100, "out")).toBe(true);
    expect(atLimit(98, 1, 100, "out")).toBe(false);
  });
  it("in: at minDistance within 1%", () => {
    expect(atLimit(1, 1, 100, "in")).toBe(true);
    expect(atLimit(1.005, 1, 100, "in")).toBe(true);
    expect(atLimit(1.5, 1, 100, "in")).toBe(false);
    expect(atLimit(100, 1, 100, "in")).toBe(false);
  });
});

describe("hintText", () => {
  it("uses the brief's wording", () => {
    expect(hintText("solar", "out")).toBe("Keep zooming to leave the Solar System");
    expect(hintText("stars", "out")).toBe("Keep zooming to leave the nearby stars");
    expect(hintText("galaxy", "in")).toBe("Keep zooming in to return to the nearby stars");
    expect(hintText("stars", "in")).toBe("Keep zooming in to return to the Solar System");
  });
  it("is null where there is no layer to go to", () => {
    expect(hintText("cosmos", "out")).toBe(null);
    expect(hintText("solar", "in")).toBe(null);
  });
});

describe("wheelStep", () => {
  it("a mouse notch (100 px) is one step; sign gives the direction", () => {
    expect(wheelStep(0, 100)).toEqual({ acc: 0, dir: "out" });
    expect(wheelStep(0, -100)).toEqual({ acc: 0, dir: "in" });
  });
  it("line and page modes count as notches", () => {
    expect(wheelStep(0, 3, 1).dir).toBe("out");
    expect(wheelStep(0, -1, 2).dir).toBe("in");
  });
  it("small trackpad deltas add up to a step", () => {
    let s = { acc: 0, dir: null };
    const dirs = [];
    for (let i = 0; i < 10; i++) { s = wheelStep(s.acc, 12); dirs.push(s.dir); }
    expect(dirs.filter(Boolean)).toEqual(["out"]); // 120 px = ก้าวเดียว
  });
  it("a direction change drops what was gathered", () => {
    const a = wheelStep(0, 40);
    expect(a).toEqual({ acc: 40, dir: null });
    expect(wheelStep(a.acc, -30)).toEqual({ acc: -30, dir: null });
  });
  it("zero delta does nothing", () => expect(wheelStep(5, 0)).toEqual({ acc: 5, dir: null }));
});

describe("pinchStep", () => {
  it("spreading fingers 15% is one step in; pinching 15% is one step out", () => {
    expect(pinchStep(0, 1.16).dir).toBe("in");
    expect(pinchStep(0, 1 / 1.16).dir).toBe("out");
  });
  it("a small pinch is no step", () => {
    let s = { acc: 0, dir: null };
    for (let i = 0; i < 5; i++) s = pinchStep(s.acc, 0.98); // ~10%
    expect(s.dir).toBe(null);
  });
  it("many small moves add up, then start again from zero", () => {
    let s = { acc: 0, dir: null };
    const dirs = [];
    for (let i = 0; i < 20; i++) { s = pinchStep(s.acc, 1.02); dirs.push(s.dir); }
    expect(dirs.filter(Boolean)).toEqual(["in", "in"]); // 1.02^20 ≈ 1.49 = สองก้าว
  });
});

// ซูมทะลุได้เฉพาะจากภาพรวมของชั้น (ทั้งออกและเข้า)
describe("crossTo (zoom-through only from a layer's overview)", () => {
  it("knows each layer's overview; solar accepts sun and solar-system", () => {
    expect(OV_OF).toEqual({ solar: "sun", stars: "stars-overview", galaxy: "galaxy-overview", group: "group-overview", cosmos: "cosmos-overview" });
    expect(isOverview("solar", "sun")).toBe(true);
    expect(isOverview("solar", "solar-system")).toBe(true);
    expect(isOverview("solar", "mars")).toBe(false);
    expect(isOverview("stars", "stars-overview")).toBe(true);
    expect(isOverview("stars", "solar-system")).toBe(false);
    expect(isOverview("stars", "proxima-cen-b")).toBe(false);
    expect(isOverview("galaxy", "galaxy-overview")).toBe(true);
    expect(isOverview("galaxy", "lmc")).toBe(false);
  });
  it("wheel at Mars max does not cross (no hint, no count)", () => {
    expect(crossTo("solar", "mars", "out", 40, 1, 40)).toBe(null);
    expect(crossTo("solar", "earth", "out", 4, 0.1, 4)).toBe(null);
  });
  it("a star or galaxy destination at its own max does not cross", () => {
    expect(crossTo("stars", "proxima-cen-b", "out", 8, 1, 8)).toBe(null);
    expect(crossTo("galaxy", "lmc", "in", 1, 1, 8)).toBe(null);
  });
  it("crosses out from an overview at its max, in only at its min", () => {
    expect(crossTo("solar", "sun", "out", 100, 1, 100)).toBe("stars");
    expect(crossTo("solar", "solar-system", "out", 100, 1, 100)).toBe("stars");
    expect(crossTo("solar", "sun", "out", 50, 1, 100)).toBe(null);
    expect(crossTo("stars", "stars-overview", "out", 100, 1, 100)).toBe("galaxy");
    expect(crossTo("stars", "stars-overview", "in", 1, 1, 100)).toBe("solar");
    expect(crossTo("galaxy", "galaxy-overview", "in", 1, 1, 100)).toBe("stars");
  });
  it("nothing past the ends", () => {
    expect(crossTo("cosmos", "cosmos-overview", "out", 100, 1, 100)).toBe(null);
    expect(crossTo("solar", "sun", "in", 1, 1, 100)).toBe(null);
  });
});

// เป้า warp เดียวกัน: "sun" กับ "solar-system" = ภาพรวมระบบสุริยะเดียวกัน
describe("sameStop", () => {
  it("treats sun and solar-system as one target", () => {
    expect(sameStop("solar-system", "sun")).toBe(true);
    expect(sameStop("sun", "solar-system")).toBe(true);
    expect(sameStop("sun", "sun")).toBe(true);
    expect(sameStop("stars-overview", "stars-overview")).toBe(true);
    expect(sameStop("mars", "sun")).toBe(false);
    expect(sameStop("solar-system", "stars-overview")).toBe(false);
  });
});

// ปีนออกทีละขั้น: วัตถุ → ภาพรวมของชั้น → ชั้นนอก; ซูมเข้า Sagittarius A* = หลุมดำ
describe("climbTo (one rung at a time)", () => {
  it("an object at its max climbs to its own layer's overview", () => {
    expect(climbTo("solar", "earth", "out", 10, 1, 10)).toEqual({ kind: "overview", to: "solar" });
    expect(climbTo("stars", "proxima", "out", 4, 0.5, 4)).toEqual({ kind: "overview", to: "stars" });
    expect(climbTo("galaxy", "lmc", "out", 4, 0.5, 4)).toEqual({ kind: "overview", to: "galaxy" });
  });
  it("not at the limit = null", () => {
    expect(climbTo("solar", "earth", "out", 5, 1, 10)).toBe(null);
    expect(climbTo("solar", "sun", "out", 5, 1, 10)).toBe(null);
    expect(climbTo("galaxy", "sgr-a-star", "in", 2, 0.5, 4)).toBe(null);
  });
  it("an overview at its max crosses to the outer layer", () => {
    expect(climbTo("solar", "sun", "out", 10, 1, 10)).toEqual({ kind: "layer", to: "stars" });
    expect(climbTo("solar", "solar-system", "out", 10, 1, 10)).toEqual({ kind: "layer", to: "stars" });
    expect(climbTo("stars", "stars-overview", "out", 4, 0.5, 4)).toEqual({ kind: "layer", to: "galaxy" });
  });
  it("the Milky Way leads out to the Local Group; Laniakea is outermost", () => {
    expect(climbTo("galaxy", GALAXY_OV, "out", 4, 0.5, 4)).toEqual({ kind: "layer", to: "group" });
    expect(climbTo("cosmos", "cosmos-overview", "out", 4, 0.5, 4)).toBe(null);
  });
  it("zoom-in crossing stays overview-only", () => {
    expect(climbTo("galaxy", GALAXY_OV, "in", 0.5, 0.5, 4)).toEqual({ kind: "layer", to: "stars" });
    expect(climbTo("stars", "stars-overview", "in", 0.5, 0.5, 4)).toEqual({ kind: "layer", to: "solar" });
    expect(climbTo("solar", "sun", "in", 1, 1, 10)).toBe(null);
    expect(climbTo("solar", "earth", "in", 1, 1, 10)).toBe(null);
    expect(climbTo("stars", "proxima", "in", 0.5, 0.5, 4)).toBe(null);
  });
  it("Sagittarius A* at its min falls into the black hole; other galaxy objects do not", () => {
    expect(climbTo("galaxy", "sgr-a-star", "in", 0.5, 0.5, 4)).toEqual({ kind: "bh" });
    expect(climbTo("galaxy", "lmc", "in", 0.5, 0.5, 4)).toBe(null);
    expect(climbTo("stars", "sgr-a-star", "in", 0.5, 0.5, 4)).toBe(null); // ต้องอยู่ชั้น galaxy
  });
  it("Sagittarius A* at its max climbs to the Milky Way overview", () => {
    expect(climbTo("galaxy", "sgr-a-star", "out", 4, 0.5, 4)).toEqual({ kind: "overview", to: "galaxy" });
  });
  it("crossTo is unchanged for existing callers", () => {
    expect(crossTo("solar", "earth", "out", 10, 1, 10)).toBe(null);
    expect(crossTo("solar", "sun", "out", 10, 1, 10)).toBe("stars");
  });
});

describe("hintText (kinds)", () => {
  it("overview kind says where the climb goes", () => {
    expect(hintText("solar", "out", "overview")).toBe("Keep zooming to see the whole Solar System");
    expect(hintText("stars", "out", "overview")).toBe("Keep zooming to see all the nearby stars");
    expect(hintText("galaxy", "out", "overview")).toBe("Keep zooming to see the whole Milky Way");
  });
  it("bh kind says the black hole is next", () => {
    expect(hintText("galaxy", "in", "bh")).toBe("Keep zooming in to fall into the black hole");
  });
  it("layer kind and two-arg calls keep the old wording", () => {
    expect(hintText("solar", "out", "layer")).toBe("Keep zooming to leave the Solar System");
    expect(hintText("stars", "in")).toBe("Keep zooming in to return to the Solar System");
    expect(hintText("galaxy", "out")).toBe("Keep zooming to leave the Milky Way");
  });
});

// Review Focus 3: ท่าซูมระหว่าง warp / หลังข้าม ต้องไม่ข้ามซ้ำ
describe("createEdge lock after a climb", () => {
  it("every push within 1,200 ms of go returns null, even after a quiet pause", () => {
    const e = createEdge();
    e.push("out", 0); e.push("out", 50);
    expect(e.push("out", 100)).toBe("go");
    for (const t of [150, 300, 750, 1000, 1250]) expect(e.push("out", t)).toBe(null);
  });
  it("a fresh gesture after 1.2 s and a pause can climb again", () => {
    const e = createEdge();
    e.push("in", 0); e.push("in", 50); e.push("in", 100); // go
    expect(e.push("in", 1400)).toBe("hint");
  });
});

// ซูมกลับทางเดิม: back = ขั้นบนสุดของรอยที่ปีนออกมา
describe("climbTo (back the way you came)", () => {
  const sgr = { id: "sgr-a-star", layer: "galaxy" };
  const earth = { id: "earth", layer: "solar" };
  it("the Milky Way overview zooms back in to Sagittarius A*", () => {
    expect(climbTo("galaxy", GALAXY_OV, "in", 0.5, 0.5, 4, sgr)).toEqual({ kind: "back", to: "sgr-a-star" });
  });
  it("the Solar System overview zooms back in to Earth", () => {
    expect(climbTo("solar", "sun", "in", 1, 1, 10, earth)).toEqual({ kind: "back", to: "earth" });
    expect(climbTo("solar", "solar-system", "in", 1, 1, 10, earth)).toEqual({ kind: "back", to: "earth" });
  });
  it("not at the limit = null even with a trail", () => {
    expect(climbTo("galaxy", GALAXY_OV, "in", 2, 0.5, 4, sgr)).toBe(null);
  });
  it("a trail from the inner layer keeps the layer crossing", () => {
    expect(climbTo("galaxy", GALAXY_OV, "in", 0.5, 0.5, 4, { id: "stars-overview", layer: "stars" })).toEqual({ kind: "layer", to: "stars" });
  });
  it("a trail from another layer's object is ignored", () => {
    expect(climbTo("galaxy", GALAXY_OV, "in", 0.5, 0.5, 4, earth)).toEqual({ kind: "layer", to: "stars" });
  });
  it("zooming out and non-overviews ignore the trail", () => {
    expect(climbTo("galaxy", GALAXY_OV, "out", 4, 0.5, 4, sgr)).toEqual({ kind: "layer", to: "group" });
    expect(climbTo("galaxy", "sgr-a-star", "in", 0.5, 0.5, 4, { id: "bh", layer: "galaxy" })).toEqual({ kind: "bh" });
    expect(climbTo("galaxy", "lmc", "in", 0.5, 0.5, 4, sgr)).toBe(null);
  });
  it("no trail = today's behaviour", () => {
    expect(climbTo("galaxy", GALAXY_OV, "in", 0.5, 0.5, 4)).toEqual({ kind: "layer", to: "stars" });
    expect(climbTo("solar", "sun", "in", 1, 1, 10, null)).toBe(null);
  });
});

describe("trailStep", () => {
  const sgr = { id: "sgr-a-star", layer: "galaxy" };
  const bh = { id: "bh", layer: "galaxy" };
  it("climbing out pushes where you were", () => {
    expect(trailStep([bh], "galaxy", "sgr-a-star", "out", { kind: "overview", to: "galaxy" })).toEqual([bh, sgr]);
    expect(trailStep([{ id: "earth", layer: "solar" }], "solar", "sun", "out", { kind: "layer", to: "stars" }))
      .toEqual([{ id: "earth", layer: "solar" }, { id: "sun", layer: "solar" }]);
  });
  it("going back pops the rung", () => {
    expect(trailStep([bh, sgr], "galaxy", GALAXY_OV, "in", { kind: "back", to: "sgr-a-star" })).toEqual([bh]);
    expect(trailStep([bh], "galaxy", "sgr-a-star", "in", { kind: "bh" })).toEqual([]);
    const sov = { id: "stars-overview", layer: "stars" };
    expect(trailStep([sgr, sov], "galaxy", GALAXY_OV, "in", { kind: "layer", to: "stars" })).toEqual([sgr]);
    expect(trailStep([{ id: "solar-system", layer: "solar" }], "stars", "stars-overview", "in", { kind: "layer", to: "solar" })).toEqual([]);
  });
  it("an in-crossing that does not retrace clears the trail", () => {
    expect(trailStep([sgr], "galaxy", GALAXY_OV, "in", { kind: "layer", to: "stars" })).toEqual([]);
    expect(trailStep([], "galaxy", "sgr-a-star", "in", { kind: "bh" })).toEqual([]);
  });
  it("does not change the old array", () => {
    const t = [bh];
    trailStep(t, "galaxy", "sgr-a-star", "out", { kind: "overview", to: "galaxy" });
    expect(t).toEqual([bh]);
  });
});

describe("hintText (back)", () => {
  it("names where zooming in goes back to", () => {
    expect(hintText("galaxy", "in", "back", "Sagittarius A*")).toBe("Keep zooming to go back to Sagittarius A*");
  });
});

describe("climbTo (trail guards)", () => {
  it("a black-hole entry is never a back target", () => {
    expect(climbTo("galaxy", GALAXY_OV, "in", 0.5, 0.5, 4, { id: "bh", layer: "galaxy" })).toEqual({ kind: "layer", to: "stars" });
  });
  it("an unknown back target is ignored (known = false) → today's behaviour", () => {
    const known = (id) => id !== "gone";
    expect(climbTo("galaxy", GALAXY_OV, "in", 0.5, 0.5, 4, { id: "gone", layer: "galaxy" }, known)).toEqual({ kind: "layer", to: "stars" });
    expect(climbTo("solar", "sun", "in", 1, 1, 10, { id: "gone", layer: "solar" }, known)).toBe(null);
    expect(climbTo("galaxy", GALAXY_OV, "in", 0.5, 0.5, 4, { id: "lmc", layer: "galaxy" }, known)).toEqual({ kind: "back", to: "lmc" });
  });
});

// ลำดับเต็ม: ออก, ออก, เข้า, เข้า → กลับที่เดิม (climbTo + trailStep)
describe("trail round trips", () => {
  const LIM = { min: 1, max: 10 };
  // ย้ายสถานะตามผลของ climbTo (ที่ขอบเสมอ)
  function step(s, dir) {
    if (s.bh) { // ในหลุมดำ: ออก = ไปกรอบ Sagittarius A*
      expect(dir).toBe("out");
      return { ...s, bh: false, trail: trailStep(s.trail, "galaxy", "bh", "out") };
    }
    const d = dir === "out" ? LIM.max : LIM.min;
    const to = climbTo(s.layer, s.cam, dir, d, LIM.min, LIM.max, s.trail[s.trail.length - 1], () => true);
    expect(to).not.toBe(null);
    const trail = trailStep(s.trail, s.layer, s.cam, dir, to);
    if (to.kind === "bh") return { ...s, bh: true, trail };
    if (to.kind === "back") return { ...s, cam: to.to, trail };
    if (to.kind === "overview") return { ...s, cam: OV_OF[s.layer], trail };
    return { layer: to.to, cam: OV_OF[to.to], bh: false, trail };
  }
  const run = (s, dirs) => dirs.reduce((a, d) => { const n = step(a.s, d); return { s: n, seen: [...a.seen, n.bh ? "bh" : n.cam] }; }, { s, seen: [] });
  it("Earth: out, out, in, in → Earth", () => {
    const r = run({ layer: "solar", cam: "earth", bh: false, trail: [] }, ["out", "out", "in", "in"]);
    expect(r.seen).toEqual(["sun", "stars-overview", "sun", "earth"]);
    expect(r.s.trail).toEqual([]);
  });
  it("Sagittarius A*: out of the black hole, out, in, in → black hole", () => {
    const r = run({ layer: "galaxy", cam: "sgr-a-star", bh: true, trail: [] }, ["out", "out", "in", "in"]);
    expect(r.seen).toEqual(["sgr-a-star", GALAXY_OV, "sgr-a-star", "bh"]);
    expect(r.s.trail).toEqual([]);
  });
});
