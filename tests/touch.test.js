// การแตะและลากด้วยนิ้ว: การ์ดบนแผนที่, ป้ายชื่อ, แป้นในเกม
import { describe, expect, it, vi } from "vitest";
import { swipeCard } from "../src/map/view/ui.js";
import { pickDot } from "../src/map/frame.js";
import { nearestLabel } from "../src/map/view/labels.js";
import { ROWS } from "../src/games/meteor/keys.js";
import { onDown, onTDown, onTMove, onTUp, onUp, pickLbl } from "../src/map/view/app/input.js";

describe("swiping the map card", () => {
  it("up opens a short card, down shortens a full one, down again closes", () => {
    expect(swipeCard(-60, true)).toBe("open");
    expect(swipeCard(60, false)).toBe("mini");
    expect(swipeCard(60, true)).toBe("close");
  });
  it("small moves and useless swipes do nothing", () => {
    expect(swipeCard(-12, true)).toBeNull();
    expect(swipeCard(-60, false)).toBeNull();
  });
});

describe("tapping a dot", () => {
  const dots = [{ id: "mars", x: 100, y: 100, r: 2, front: true }];
  it("a finger reaches a little further than a mouse", () => {
    expect(pickDot(dots, 120, 100, 14)).toBeNull();
    expect(pickDot(dots, 120, 100, 14 + 10)).toBe("mars");
  });
});

describe("labels whose tap areas overlap", () => {
  const boxes = [{ id: "milky-way", x: 0, y: 0, w: 80, h: 19 }, { id: "andromeda", x: 0, y: 21, w: 120, h: 19 }];
  it("picks the one whose text is under or closest to the finger", () => {
    expect(nearestLabel(boxes, 40, 15)).toBe("milky-way");
    expect(nearestLabel(boxes, 40, 26)).toBe("andromeda");
    expect(nearestLabel(boxes, 40, -6)).toBe("milky-way");
    expect(nearestLabel([], 0, 0)).toBeNull();
  });
});

// แผนที่จำลอง: ป้ายหนึ่งอันทับ canvas
function map() {
  vi.stubGlobal("Node", Object);
  vi.stubGlobal("PointerEvent", class { constructor(type, o) { Object.assign(this, { type }, o); } });
  const label = {}, sent = [], picked = [];
  const canvas = { getBoundingClientRect: () => ({ left: 0, top: 0 }), dispatchEvent: (e) => sent.push(e) };
  const scene = { pick: (...a) => { picked.push(a); return null; } };
  const ctx = { layer: "solar", scs: { solar: scene }, cvs: { solar: canvas }, LBLS: [{ contains: (n) => n === label }], touch: new Map(), fingers: new Map(), pinchT: 0, multi: false, bh: {}, ui: {} };
  const ev = (x, y, target = label) => ({ pointerId: 7, pointerType: "touch", clientX: x, clientY: y, target, currentTarget: canvas, timeStamp: 1 });
  return { ctx, sent, picked, canvas, ev };
}

describe("one finger on a label", () => {
  it("dragging hands the finger to the map, and lifting does not select the label", () => {
    const { ctx, sent, ev } = map();
    onTDown(ctx, ev(50, 50));
    onTMove(ctx, ev(58, 50));
    expect(sent).toHaveLength(0); // ยังสั่นอยู่ = ยังเป็นการแตะ
    onTMove(ctx, ev(70, 50));
    expect(sent.map((e) => [e.type, e.clientX])).toEqual([["pointerdown", 50]]);
    onTMove(ctx, ev(90, 50));
    expect(sent).toHaveLength(1); // ส่งครั้งเดียว
    onTUp(ctx, ev(90, 50));
    expect(ctx.pinchT).toBeGreaterThan(performance.now()); // pickLbl ไม่เลือก
    expect(() => pickLbl(ctx, "mars")).not.toThrow();
  });
});

describe("tapping the map with a finger", () => {
  it("allows a shaky tap and a wider reach", () => {
    const { ctx, picked, canvas, ev } = map();
    onDown(ctx, ev(10, 10, canvas));
    onUp(ctx, ev(19, 10, canvas));
    expect(picked).toEqual([[19, 10, 10]]);
  });
  it("a mouse keeps the strict rule", () => {
    const { ctx, picked, canvas, ev } = map();
    onDown(ctx, ev(10, 10, canvas));
    onUp(ctx, { ...ev(19, 10, canvas), pointerType: "mouse" });
    expect(picked).toHaveLength(0);
  });
});

describe("in-game letters", () => {
  it("has every letter once", () => expect([...ROWS.join("")].sort().join("")).toBe("abcdefghijklmnopqrstuvwxyz"));
});
