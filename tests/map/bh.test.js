import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import {
  RS_AU, BH_MIN, BH_MAX, BH_START, BH_EL, auToRs, zoomBh, atBhEdge, withMode, S_STARS, sStarPos,
  bhAz, bhEl, bhBasis, bhProject, bhLens, bhEsc, EL_MIN, EL_MAX, BH_AIM, bhShadowPx,
} from "../../src/map/bh.js";

describe("constants", () => {
  it("match the brief", () => {
    expect([RS_AU, BH_MIN, BH_MAX, BH_START, BH_EL]).toEqual([0.082, 1.2, 6, 2.4, 0.42]);
  });
  it("auToRs(2.4) is about 29.3", () => {
    expect(auToRs(2.4)).toBeCloseTo(29.27, 1);
  });
});

describe("zoomBh", () => {
  it("clamps to [1.2, 6]", () => {
    expect(zoomBh(6, "out")).toBe(6);
    expect(zoomBh(1.2, "in")).toBe(1.2);
    expect(zoomBh(5.9, "out", 10)).toBe(6);
    expect(zoomBh(1.3, "in", 10)).toBe(1.2);
  });
  it("moves the right way by k", () => {
    expect(zoomBh(2.4, "in")).toBeLessThan(2.4);
    expect(zoomBh(2.4, "out")).toBeGreaterThan(2.4);
    expect(zoomBh(2.4, "in")).toBeCloseTo(2.4 / 1.15, 10);
    expect(zoomBh(2.4, "out", 2)).toBeCloseTo(4.8, 10);
  });
});

describe("atBhEdge", () => {
  it("is true only for out at the far limit", () => {
    expect(atBhEdge(6, "out")).toBe(true);
    expect(atBhEdge(6 - 1e-9, "out")).toBe(true);
    expect(atBhEdge(5.9, "out")).toBe(false);
    expect(atBhEdge(6, "in")).toBe(false);
    expect(atBhEdge(1.2, "in")).toBe(false);
    expect(atBhEdge(1.2, "out")).toBe(false);
  });
});

describe("withMode", () => {
  const src = "#version 300 es\nprecision highp float;\nvoid main(){}\n";
  it("home leaves the source unchanged", () => {
    expect(withMode(src, "home")).toBe(src);
    expect(withMode(src)).toBe(src);
  });
  it("sgr inserts one define on line 2", () => {
    const out = withMode(src, "sgr").split("\n");
    expect(out[0]).toBe("#version 300 es");
    expect(out[1]).toBe("#define SGR 1");
    expect(out.slice(2)).toEqual(src.split("\n").slice(1));
  });
  it("handles CRLF and a missing #version", () => {
    expect(withMode("#version 300 es\r\nx\r\n", "sgr").split("\n")[1]).toBe("#define SGR 1\r");
    expect(withMode("x\n", "sgr")).toBe("#define SGR 1\nx\n");
  });
});

describe("S stars", () => {
  it("lists S2, S14, S29, S62", () => {
    expect(S_STARS.map((s) => s.n)).toEqual(["S2", "S14", "S29", "S62"]);
  });
  it("sStarPos fills out, is finite, stays within a*(1±e) and moves with t", () => {
    for (const o of S_STARS) {
      const out = { x: 0, y: 0, z: 0 };
      expect(sStarPos(o, 0, out)).toBe(out);
      const r = Math.hypot(out.x, out.y, out.z);
      expect(r).toBeGreaterThanOrEqual(o.a * (1 - o.e) - 1e-9);
      expect(r).toBeLessThanOrEqual(o.a * (1 + o.e) + 1e-9);
      const p = { ...out };
      sStarPos(o, 10, out);
      expect(out.x !== p.x || out.z !== p.z).toBe(true);
    }
  });
});

// ---------- Task 3: shader SGR + การฉายป้ายชื่อ ----------
const FILE = readFileSync(new URL("../../src/shaders/blackhole.frag.glsl", import.meta.url), "utf8");
// sha256 ของไฟล์ shader ก่อนเพิ่มโหมด SGR (หน้าแรกต้องได้โค้ดเดิมทุกไบต์)
const HOME_SHA = "b39c4c6d8ecc91604b392f7e924f6c675b349cd83a8f39581c2fcc9315d1557a";

// ตัด #ifdef SGR (ไม่ define SGR): เก็บกิ่ง #else, ทิ้งบรรทัด #ifdef/#else/#endif ของ SGR
function homePath(src) {
  const out = [];
  let st = 0; // 0 = นอกบล็อก, 1 = กิ่ง SGR, 2 = กิ่ง #else
  for (const ln of src.split("\n")) {
    const t = ln.trim();
    if (st === 0 && t === "#ifdef SGR") { st = 1; continue; }
    if (st === 1 && t.startsWith("#if")) throw new Error("nested #if in SGR block");
    if (st && t === "#else") { st = 2; continue; }
    if (st && t === "#endif") { st = 0; continue; }
    if (st !== 1) out.push(ln);
  }
  if (st) throw new Error("unclosed #ifdef SGR");
  return out.join("\n");
}
const sha = (s) => createHash("sha256").update(s).digest("hex");

describe("shader SGR mode", () => {
  it("has #ifdef SGR blocks and keeps the #version line", () => {
    expect(FILE).toContain("#ifdef SGR");
    expect(FILE.split("\n")[0]).toBe("#version 300 es");
    expect(FILE.match(/#version/g)).toHaveLength(1);
  });
  it("home path is byte-for-byte the old shader", () => {
    expect(sha(homePath(FILE))).toBe(HOME_SHA);
  });
  it("withMode home returns the file unchanged", () => {
    expect(withMode(FILE, "home")).toBe(FILE);
  });
  it("SGR path declares uCam and uS[4] and drops the gamma pow", () => {
    const sgr = FILE.split("#ifdef SGR").slice(1).map((b) => b.split("#else")[0].split("#endif")[0]).join("\n");
    expect(sgr).toMatch(/uniform vec3 uCam;/);
    expect(sgr).toMatch(/uniform vec3 uS\[4\];/);
    expect(sgr).not.toMatch(/0\.4545/);
  });
});

describe("bhAz / bhEl", () => {
  it("azimuth = 0.55 + 0.01·t + offset", () => {
    expect(bhAz(0, 0)).toBeCloseTo(0.55, 12);
    expect(bhAz(10, 0.2)).toBeCloseTo(0.85, 12);
  });
  it("elevation = BH_EL + dy, clamped to [−1.3, 1.3] (from below the disc too)", () => {
    expect(bhEl(0)).toBe(BH_EL);
    expect(bhEl(-5)).toBe(-1.3);
    expect(bhEl(5)).toBe(1.3);
    expect(bhEl(-1.62)).toBeCloseTo(-1.2, 12);
    expect(EL_MIN).toBe(-1.3);
    expect(EL_MAX).toBe(1.3);
  });
  it("the drag range (BH_AIM) reaches the whole elevation range", () => {
    expect(bhEl(BH_AIM[0])).toBeCloseTo(EL_MIN, 12);
    expect(bhEl(BH_AIM[1])).toBeCloseTo(EL_MAX, 12);
    expect(BH_AIM[0]).toBeLessThan(-1.2 - BH_EL);
  });
});

describe("bhProject", () => {
  const W = 1280, H = 800;
  const cam = bhBasis(0.55, BH_EL, 30);
  it("basis: camera at dist on (el, az), f looks at the origin", () => {
    expect(Math.hypot(cam.ro.x, cam.ro.y, cam.ro.z)).toBeCloseTo(30, 9);
    expect(cam.ro.y).toBeCloseTo(30 * Math.sin(BH_EL), 9);
    expect(cam.f.x * cam.ro.x + cam.f.y * cam.ro.y + cam.f.z * cam.ro.z).toBeCloseTo(-30, 9);
    expect(cam.r.y).toBeCloseTo(0, 12); // r ตั้งฉากกับแกน y เหมือน lookAt ใน shader
  });
  it("centre direction lands at screen centre plus the shift", () => {
    const c = { x: -cam.ro.x, y: -cam.ro.y, z: -cam.ro.z };
    const o = bhProject(c, cam, W, H, { x: 0, y: 0 });
    expect(o.x).toBeCloseTo(W / 2, 9);
    expect(o.y).toBeCloseTo(H / 2, 9);
    const base = Math.min(H, W * 0.5625); // 720
    const p = bhProject(c, cam, W, H, { x: -0.12, y: 0.1 });
    expect(p.x).toBeCloseTo(W / 2 - 0.12 * base, 9);
    expect(p.y).toBeCloseTo(H / 2 - 0.1 * base, 9); // y ขึ้นในshader = ลงน้อยลงบนจอ
  });
  it("portrait uses 0.85·W as the base size", () => {
    const c = { x: -cam.ro.x, y: -cam.ro.y, z: -cam.ro.z };
    const p = bhProject(c, cam, 390, 800, { x: 0.1, y: 0 });
    expect(p.x).toBeCloseTo(195 + 0.1 * 390 * 0.85, 9);
  });
  it("right and up move with focal 2.2", () => {
    const f = cam.f, r = cam.r, u = cam.u;
    const d = { x: f.x + 0.1 * r.x, y: f.y + 0.1 * r.y, z: f.z + 0.1 * r.z };
    const p = bhProject(d, cam, W, H, { x: 0, y: 0 });
    expect(p.x).toBeCloseTo(W / 2 + 0.1 * 2.2 * 720, 6);
    expect(p.y).toBeCloseTo(H / 2, 6);
    const q = bhProject({ x: f.x + 0.1 * u.x, y: f.y + 0.1 * u.y, z: f.z + 0.1 * u.z }, cam, W, H, { x: 0, y: 0 });
    expect(q.y).toBeCloseTo(H / 2 - 0.22 * 720, 6);
  });
  it("returns null behind the camera or side-on", () => {
    expect(bhProject(cam.ro, cam, W, H, { x: 0, y: 0 })).toBeNull();
    expect(bhProject(cam.r, cam, W, H, { x: 0, y: 0 })).toBeNull();
  });
});

describe("below the disc (el = −1.2)", () => {
  const W = 1280, H = 800, D = 30;
  const cam = bhBasis(0.55, -1.2, D);
  const fin = (v) => [v.x, v.y, v.z].every(Number.isFinite);
  it("basis is finite, orthonormal and below the disc", () => {
    for (const v of [cam.ro, cam.f, cam.r, cam.u]) expect(fin(v)).toBe(true);
    expect(cam.ro.y).toBeLessThan(0);
    expect(Math.hypot(cam.r.x, cam.r.y, cam.r.z)).toBeCloseTo(1, 12);
    expect(cam.r.x * cam.f.x + cam.r.y * cam.f.y + cam.r.z * cam.f.z).toBeCloseTo(0, 12);
    expect(cam.u.y).toBeGreaterThan(0); // ขอบจอบนยังชี้ขึ้น (ไม่กลับหัว)
  });
  it("bhProject puts the centre at screen centre and stays finite", () => {
    const c = { x: -cam.ro.x, y: -cam.ro.y, z: -cam.ro.z };
    const p = bhProject(c, cam, W, H, { x: 0, y: 0 });
    expect(p.x).toBeCloseTo(W / 2, 9);
    expect(p.y).toBeCloseTo(H / 2, 9);
    const q = bhProject({ x: cam.f.x + 0.1 * cam.u.x, y: cam.f.y + 0.1 * cam.u.y, z: cam.f.z + 0.1 * cam.u.z }, cam, W, H, { x: 0, y: 0 });
    expect(Number.isFinite(q.x) && Number.isFinite(q.y)).toBe(true);
    expect(q.y).toBeLessThan(H / 2);
  });
  it("bhLens is finite (or the documented null) for every S star direction", () => {
    const out = { x: 0, y: 0, z: 0 };
    for (const o of S_STARS) for (const t of [0, 5, 20, 60]) {
      sStarPos(o, t, out);
      const d = { x: out.x - cam.ro.x, y: out.y - cam.ro.y, z: out.z - cam.ro.z };
      const l = bhLens(d, cam, D);
      if (l === null) continue;
      expect(fin(l)).toBe(true);
      const p = bhProject(l, cam, W, H, { x: 0, y: 0 });
      if (p) expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true);
    }
    const side = { x: cam.f.x + 0.3 * cam.r.x, y: cam.f.y + 0.3 * cam.r.y, z: cam.f.z + 0.3 * cam.r.z };
    expect(fin(bhLens(side, cam, D))).toBe(true);
  });
  it("bhShadowPx does not depend on el", () => {
    expect(Number.isFinite(bhShadowPx(2.4, W, H))).toBe(true);
  });
});

describe("bhLens (where a lensed star appears)", () => {
  const D = 73;
  const cam = bhBasis(0.55, BH_EL, D);
  const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
  const len = (a) => Math.hypot(a.x, a.y, a.z);
  // ทิศที่ทำมุม beta กับแกนกล้อง ไปทาง r
  const at = (beta) => ({
    x: cam.f.x * Math.cos(beta) + cam.r.x * Math.sin(beta),
    y: cam.f.y * Math.cos(beta) + cam.r.y * Math.sin(beta),
    z: cam.f.z * Math.cos(beta) + cam.r.z * Math.sin(beta),
  });
  it("escape radius matches the shader: max(45, 1.6·dist)", () => {
    expect(bhEsc(30)).toBe(48);
    expect(bhEsc(10)).toBe(45);
    expect(bhEsc(73)).toBeCloseTo(116.8, 9);
  });
  it("pushes the image away from the hole, in the same plane", () => {
    const d = at(0.25);
    const l = bhLens(d, cam, D);
    expect(len(l)).toBeCloseTo(1, 9);
    const th = Math.acos(dot(l, cam.f));
    expect(th).toBeGreaterThan(0.25);
    expect(Math.abs(dot(l, cam.u))).toBeLessThan(1e-9); // ไม่หลุดออกจากระนาบ f–r
    expect(dot(l, cam.r)).toBeGreaterThan(0);
  });
  it("shift is about the weak-field deflection 2/b, smaller far from the hole", () => {
    const sh = (beta) => Math.acos(dot(bhLens(at(beta), cam, D), cam.f)) - beta;
    const s1 = sh(0.25), s2 = sh(0.6);
    expect(s1).toBeGreaterThan(s2);
    const b = D * Math.sin(0.25 + s1);
    expect(s1).toBeGreaterThan(0.5 / b); // ไม่ใช่ 0
    expect(s1).toBeLessThan(2.2 / b);
  });
  it("returns null straight behind the hole (a ring, not one point)", () => {
    expect(bhLens(cam.f, cam, D)).toBeNull(); // ตรงหลังหลุมดำ = วงแหวน ไม่มีจุดเดียว
  });
});

// ---------- Fix round 1: ขนาด canvas ----------
import { bhSize } from "../../src/map/view/bh-view.js";

describe("bhSize (canvas CSS size)", () => {
  const parent = { clientWidth: 1280, clientHeight: 800 };
  const cv = (o) => ({ width: 300, height: 150, style: {}, parentElement: parent, ...o });
  it("uses the CSS size when the canvas is styled", () => {
    expect(bhSize(cv({ clientWidth: 1000, clientHeight: 600, style: { width: "100%" } }))).toEqual({ w: 1000, h: 600, fill: false });
    // ขนาด CSS จาก stylesheet (ต่างจากขนาดบัฟเฟอร์) ก็นับว่ามีขนาด
    expect(bhSize(cv({ clientWidth: 1000, clientHeight: 600 }))).toEqual({ w: 1000, h: 600, fill: false });
  });
  it("falls back to the parent when the canvas has no size", () => {
    expect(bhSize(cv({ clientWidth: 0, clientHeight: 0 }))).toEqual({ w: 1280, h: 800, fill: true });
  });
  it("does not shrink: an unstyled canvas whose CSS size is its buffer size uses the parent", () => {
    // ไม่มี CSS: clientWidth = width (บัฟเฟอร์ที่ pr 0.75) → ถ้าใช้ค่านี้จะหดทุกครั้ง
    expect(bhSize(cv({ width: 960, height: 600, clientWidth: 960, clientHeight: 600 }))).toEqual({ w: 1280, h: 800, fill: true });
  });
  it("never returns 0", () => {
    const s = bhSize({ width: 0, height: 0, clientWidth: 0, clientHeight: 0, style: {}, parentElement: null });
    expect(s.w).toBeGreaterThan(0);
    expect(s.h).toBeGreaterThan(0);
  });
});

// ---------- Task 4: เฟด / อินพุตของหลุมดำในแอป ----------
import { bhPhase, bhStep, BH_FADE_S, bhOwns, bhZoom, bhKOf, bhShadowPx, BH_HINT, bhEnter, bhUi, BH_START as START } from "../../src/map/bh.js";

describe("bhPhase", () => {
  it("off, in, on, out", () => {
    expect(bhPhase(0, 0)).toBe("off");
    expect(bhPhase(0, 1)).toBe("in");
    expect(bhPhase(0.5, 1)).toBe("in");
    expect(bhPhase(1, 1)).toBe("on");
    expect(bhPhase(1, 0)).toBe("out");
    expect(bhPhase(0.3, 0)).toBe("out");
  });
});

describe("bhStep (fade)", () => {
  it("moves toward the target at 1/BH_FADE_S per second and stops there", () => {
    expect(bhStep(0, 1, BH_FADE_S / 2, false)).toBeCloseTo(0.5, 10);
    expect(bhStep(0.9, 1, 1, false)).toBe(1);
    expect(bhStep(1, 0, BH_FADE_S / 4, false)).toBeCloseTo(0.75, 10);
    expect(bhStep(0.1, 0, 1, false)).toBe(0);
    expect(bhStep(1, 1, 0.1, false)).toBe(1);
  });
  it("jumps under reduced motion", () => {
    expect(bhStep(0, 1, 0.001, true)).toBe(1);
    expect(bhStep(0.6, 0, 0, true)).toBe(0);
  });
  it("dt 0 keeps a", () => {
    expect(bhStep(0.4, 1, 0, false)).toBe(0.4);
  });
});

describe("bhOwns (input routing)", () => {
  it("the black hole owns wheel/pinch/drag only while it is the target", () => {
    expect(bhOwns({ a: 0, to: 1 })).toBe(true);
    expect(bhOwns({ a: 1, to: 1 })).toBe(true);
    expect(bhOwns({ a: 1, to: 0 })).toBe(false); // กำลังออก: คืนให้ดาราจักร
    expect(bhOwns({ a: 0, to: 0 })).toBe(false);
    expect(bhOwns({ a: 0.5, to: 0 })).toBe(false); // กลางเฟดออก: ดาราจักรได้อินพุตทันที
  });
});

// ---------- Task 6: เข้าใหม่ระหว่างเฟดออก + ส่งคืน UI ทันที ----------
describe("bhEnter (every way in)", () => {
  it("re-entering mid fade-out aims at 2.4 AU and keeps the current fade", () => {
    const bh = { a: 0.6, to: 0, dist: 6 };
    expect(bhEnter(bh)).toEqual({ a: 0.6, to: 1, dist: START });
    expect(bh).toEqual({ a: 0.6, to: 0, dist: 6 }); // ไม่แก้ของเดิม
  });
  it("after a full fade-out also starts at 2.4 AU", () => {
    expect(bhEnter({ a: 0, to: 0, dist: 6 })).toEqual({ a: 0, to: 1, dist: START });
  });
  it("now = fully on at once (deep link)", () => {
    expect(bhEnter({ a: 0, to: 0, dist: 3 }, true)).toEqual({ a: 1, to: 1, dist: START });
  });
});

describe("bhUi (black-hole canvas input + labels)", () => {
  it("on only while the black hole is the target and visible", () => {
    expect(bhUi({ a: 0.5, to: 1 })).toBe(true);
    expect(bhUi({ a: 1, to: 1 })).toBe(true);
    expect(bhUi({ a: 0, to: 1 })).toBe(false); // ยังไม่เริ่มเฟดเข้า
    expect(bhUi({ a: 1, to: 0 })).toBe(false); // ออกแล้ว: canvas ที่สี่ไม่จับล้อ/นิ้ว
    expect(bhUi({ a: 0.01, to: 0 })).toBe(false);
  });
});

describe("bhZoom (one input)", () => {
  it("zooms by k when not at the edge", () => {
    expect(bhZoom(2.4, "in", 1.15)).toEqual({ dist: 2.4 / 1.15, edge: false });
    expect(bhZoom(5.9, "out", 1.15)).toEqual({ dist: 6, edge: false }); // ก้าวที่ถึงขอบยังไม่นับ
  });
  it("reports the edge only for out at 6 AU and does not move", () => {
    expect(bhZoom(6, "out", 1.15)).toEqual({ dist: 6, edge: true });
    expect(bhZoom(6, "in", 1.15).edge).toBe(false);
  });
  it("never goes below BH_MIN", () => {
    let d = 2.4;
    for (let i = 0; i < 20; i++) d = bhZoom(d, "in", 1.15).dist;
    expect(d).toBe(1.2);
    expect(bhZoom(1.2, "in", 1.15)).toEqual({ dist: 1.2, edge: false });
  });
});

describe("bhKOf (wheel delta to zoom factor)", () => {
  it("a mouse notch (100 px) is one 1.15 step; small trackpad deltas are small", () => {
    expect(bhKOf(100, 0)).toBeCloseTo(1.15, 10);
    expect(bhKOf(-100, 0)).toBeCloseTo(1.15, 10);
    expect(bhKOf(3, 1)).toBeCloseTo(1.15 ** 0.99, 10); // บรรทัด = 33 px
    expect(bhKOf(1, 0)).toBeGreaterThan(1);
    expect(bhKOf(1, 0)).toBeLessThan(1.01);
  });
  it("caps a huge delta at 3 steps", () => {
    expect(bhKOf(5000, 0)).toBeCloseTo(1.15 ** 3, 10);
  });
});

describe("bhShadowPx", () => {
  it("shrinks with distance and matches bhProject's scale", () => {
    const r = bhShadowPx(2.4, 1280, 720);
    // 2.6 Rs / 29.27 Rs × focal 2.2 × base 720
    expect(r).toBeCloseTo((2.6 / auToRs(2.4)) * 2.2 * 720, 6);
    expect(bhShadowPx(6, 1280, 720)).toBeLessThan(r);
    expect(bhShadowPx(1.2, 1280, 720)).toBeCloseTo(2 * r, 6);
  });
});

describe("hint text", () => {
  it("says how to leave", () => expect(BH_HINT).toBe("Keep zooming to leave the black hole"));
});
