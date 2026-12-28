// ชั้นนอกทางช้างเผือก — คณิต/ข้อมูลล้วน (ไม่ใช้ Three)
// หน่วย: ล้านปีแสง, ดวงอาทิตย์ที่จุดกำเนิด, กรอบ ecliptic เดียวกับทุกชั้น
import { COSMOS, DWARFS, GROUP, MCC, OPENNGC, PULLS } from "./data/outer.js";
import { COSMOS_MORE, DWARFS_MORE } from "./data/outer-more.js";
import { azEl, toWorld } from "./frame.js";
import { CENTRE, galToXyz } from "./galaxy.js";
import { rng } from "./rng.js";
import { bestView, diskNormal } from "./spiral.js";

export const GROUP_OV = "group-overview"; // ภาพรวมกลุ่มท้องถิ่น
export const COSMOS_OV = "cosmos-overview"; // ภาพรวมลาเนียเคีย
export const MLY_PER_MPC = 3.26156;
// ปัดตามความแม่นของค่าจริง: การ์ดกับตัวบอกระยะตรงกัน (ต่ำกว่า 1 ล้านปีแสง = หลักพัน)
export function mly(mpc) {
  const v = mpc * MLY_PER_MPC, k = v < 1 ? 1000 : v < 10 ? 100 : v < 100 ? 10 : 1;
  return Math.round(v * k) / k;
}
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const len = (p) => Math.hypot(p.x, p.y, p.z);
const unit = (p) => { const l = len(p) || 1; return { x: p.x / l, y: p.y / l, z: p.z / l }; };

// แกนพิกัดซูเปอร์กาแล็กติก (de Vaucouleurs): ขั้วเหนือ l 47.37° b 6.32°, SGL 0 ที่ l 137.37°
// กาแล็กซีใกล้เราส่วนใหญ่เรียงเป็นแผ่นในระนาบนี้ → ใช้ขั้วนี้เป็นแกนขึ้นของสองชั้นนอก
export const SGZ = galToXyz(47.37, 6.32, 1);
export const SGX = galToXyz(137.37, 0, 1);
export const SGY = { x: SGZ.y * SGX.z - SGZ.z * SGX.y, y: SGZ.z * SGX.x - SGZ.x * SGX.z, z: SGZ.x * SGX.y - SGZ.y * SGX.x };
export const OUT_UP = unit(toWorld(SGZ));
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
// กรอบภาพซูเปอร์กาแล็กติก (x = SGX, y = ขึ้น = SGZ, z = −SGY) → / ← พิกัดโลกของ Three
const BX = toWorld(SGX), BY = toWorld(SGZ), BZ = toWorld({ x: -SGY.x, y: -SGY.y, z: -SGY.z });
export const SG_AXES = [BX, BY, BZ];
export const fromSg = (p) => ({ x: BX.x * p.x + BY.x * p.y + BZ.x * p.z, y: BX.y * p.x + BY.y * p.y + BZ.y * p.z, z: BX.z * p.x + BY.z * p.y + BZ.z * p.z });
export const toSg = (w) => ({ x: dot(w, BX), y: dot(w, BY), z: dot(w, BZ) });

// ทิศกล้องของแต่ละฉาก (ตามแบบที่อนุมัติ 2026-12-26) ในกรอบซูเปอร์กาแล็กติก
const VIEW = { group: [1.1, 1.5, 3.1], cosmos: [90, 520, 430], "nearby-galaxies": [-26, 40, 102] };
const dirOf = ([x, y, z]) => unit(fromSg({ x, y, z }));
export const elevation = (d) => (Math.asin(dot(d, OUT_UP)) * 180) / Math.PI; // องศาเหนือระนาบซูเปอร์กาแล็กติก

const TYPE = { i: "Irregular dwarf galaxy", s: "Spheroidal dwarf galaxy", t: "Dwarf galaxy (between irregular and spheroidal)", e: "Elliptical dwarf galaxy" };
const SHAPE = {
  i: "It has no regular shape, and it still holds gas that can form new stars.",
  s: "It is a faint, round cloud of mostly old stars with almost no gas left.",
  t: "It looks like something between an irregular dwarf and a round, gas-free one.",
  e: "It is a small, smooth, oval galaxy made of mostly old stars.",
};
const DWARF_NOTE = "The position is real. It is drawn larger than its real size so you can see it.";

const base = (g, layer, extra) => ({
  id: g.id, name: g.name, aliases: [...(g.aliases ?? [])], layer, kind: g.kind, type: g.type,
  facts: [...g.facts], sources: [...g.sources],
  ...(g.minor ? { minor: true } : {}), ...(g.label ? { label: g.label } : {}), ...(g.note ? { note: g.note } : {}), ...(g.rows ? { rows: g.rows } : {}), ...(g.span ? { span: g.span } : {}),
  ...extra,
});
function place(g, layer) {
  const d = mly(g.mpc), pos = galToXyz(g.l, g.b, d);
  const o = { pos, distanceLy: d * 1e6, mpc: g.mpc };
  if (g.disc) {
    const [ra, dec, pa, inc, arcmin] = g.disc;
    o.normal = toWorld(diskNormal(ra, dec, pa, inc));
    o.r = d * Math.tan((arcmin / 60) * (Math.PI / 180)); // รัศมีจริง (ล้านปีแสง)
    o.look = g.look;
    o.big = g.big ?? 1;
    for (const k of ["wind", "jet", "mates", "tails", "wide"]) if (g[k]) o[k] = g[k]; // ส่วนพิเศษ (cosmos-scene)
    o.viewDir = bestView(o.normal, OUT_UP, g.view ?? 17);
  } else o.r = g.r;
  return base(g, layer, o);
}

// มุมมองบริวาร: เฉียง 40° จากแนวที่กาแล็กซีแม่อยู่ข้างหลังพอดี เลือกด้านที่เห็นจานแม่เต็มที่สุด (ไม่ใช่สันจานที่จ้า)
function besideView(o, normal) {
  const a = unit({ x: o.y, y: -o.x, z: 0 }), b = { x: o.y * a.z - o.z * a.y, y: o.z * a.x - o.x * a.z, z: o.x * a.y - o.y * a.x };
  const c = Math.cos(0.7), s = Math.sin(0.7);
  let best = o, top = -1;
  for (let k = 0; k < 72; k++) {
    const t = (k * Math.PI) / 36, p = s * Math.cos(t), q = s * Math.sin(t);
    const v = { x: o.x * c + a.x * p + b.x * q, y: o.y * c + a.y * p + b.y * q, z: o.z * c + a.z * p + b.z * q };
    const f = Math.abs(dot(v, normal));
    if (f > top && Math.abs(dot(v, OUT_UP)) < 0.93) { top = f; best = v; }
  }
  return best;
}

const HOME = { x: CENTRE.x / 1e6, y: CENTRE.y / 1e6, z: CENTRE.z / 1e6 }; // ใจกลางทางช้างเผือก
export function groupDestinations() {
  const out = GROUP.map((g) => (g.kind === "region" ? base(g, "group", { pos: { x: 0, y: 0, z: 0 }, distanceLy: 0 }) : place(g, "group")));
  const by = Object.fromEntries(out.map((d) => [d.id, d]));
  // บริวาร: ทิศจริง แต่ความลึกวาดไว้ข้างกาแล็กซีแม่ (ระยะจริงคลาดเคลื่อนมากกว่าระยะห่างกัน)
  for (const g of GROUP) {
    if (!g.beside) continue;
    const m = by[g.beside], d = by[g.id];
    d.beside = g.beside;
    d.pos = galToXyz(g.l, g.b, len(m.pos) + 0.15 * m.r);
    d.off = sub(d.pos, m.pos);
    d.viewDir = besideView(unit(toWorld(d.off)), m.normal);
  }
  for (const [id, name, aliases, l, b, kpc, con, t, of, s] of [...DWARFS, ...DWARFS_MORE]) {
    out.push({
      id, name, aliases, layer: "group", kind: "dwarfgal", type: TYPE[t], pos: galToXyz(l, b, mly(kpc / 1000)), distanceLy: mly(kpc / 1000) * 1e6, mpc: kpc / 1000,
      size: s, blue: t === "i", r: 0.012 + s * 0.009, note: DWARF_NOTE,
      facts: [`${name} lies in the direction of the constellation ${con}${of ? ` and is a companion of ${of}` : ""}.`, SHAPE[t]], sources: [MCC, OPENNGC],
    });
  }
  const mid = by["andromeda-galaxy"].pos;
  by["local-group"].pos = { x: (mid.x + HOME.x) / 2, y: (mid.y + HOME.y) / 2, z: (mid.z + HOME.z) / 2 };
  return out;
}
export function cosmosDestinations() {
  const out = [...COSMOS, ...COSMOS_MORE].map((g) => {
    if (g.kind === "region") return base(g, "cosmos", { pos: { x: 0, y: 0, z: 0 }, distanceLy: 0 });
    return Object.assign(place(g, "cosmos"), { mass: g.mass ?? 0, home: !!g.home });
  });
  const ga = out.find((d) => d.id === "great-attractor").pos, k = 0.62;
  out.find((d) => d.id === "laniakea").pos = { x: ga.x * k, y: ga.y * k, z: ga.z * k }; // กลางบ้าน (ตามแบบ)
  return out;
}
export const HOME_MLY = HOME;
export const LANI_R = 262; // รัศมีลาเนียเคีย (ล้านปีแสง): เส้นผ่านศูนย์กลางราว 160 Mpc

// ทิศกล้อง {az, el} ตอนไปถึง
export function outerAe(id, layer, dest) {
  return azEl(dest?.viewDir ?? dirOf(VIEW[id] ?? VIEW[layer]));
}
// รัศมีที่ควรเห็นในกรอบเมื่อไปถึง (ล้านปีแสง)
export function outerExtent(id, dest) {
  if (id === GROUP_OV || id === "local-group") return 1.75;
  if (id === COSMOS_OV || id === "laniakea") return LANI_R * 1.12;
  if (id === "nearby-galaxies") return 48;
  if (!dest) return 0;
  if (dest.kind === "cluster") return dest.r * 1.6;
  if (dest.kind === "void") return dest.r * 1.25;
  return dest.r * (dest.wide ?? 1) * (dest.disc || dest.normal ? 1.15 : dest.kind === "dwarfgal" ? 1.5 : 3);
}
// ขอบซูม [ใกล้สุด, ไกลสุด]; a = ระยะตอนไปถึง
export function outerLimits(id, a, dest) {
  if (id === GROUP_OV || id === "local-group") return [0.12 * a, 2.6 * a];
  if (id === COSMOS_OV || id === "laniakea") return [0.15 * a, 2.2 * a];
  if (id === "nearby-galaxies") return [6, 260];
  if (dest?.kind === "cluster" || dest?.kind === "void") return [0.3 * a, 5 * a];
  return [dest?.normal ? 0.55 * dest.r : 0.4 * a, 5 * a];
}

// วงบอกระยะรอบเราในระนาบซูเปอร์กาแล็กติก (ล้านปีแสง) + ที่วางป้าย
const ringsOf = (layer, list) => list.map((r) => ({
  id: `ring-${layer}-${r}`, name: `${r} million ly`, kind: "ring", layer, r,
  pos: { x: (SGX.x - SGY.x) * r * Math.SQRT1_2, y: (SGX.y - SGY.y) * r * Math.SQRT1_2, z: (SGX.z - SGY.z) * r * Math.SQRT1_2 },
}));
export const OUTER_RINGS = { group: ringsOf("group", [1, 2, 3]), cosmos: ringsOf("cosmos", [25, 50, 75]) };
export const ringXyz = (r, deg) => {
  const a = (deg * Math.PI) / 180, c = Math.cos(a) * r, s = Math.sin(a) * r;
  return { x: SGX.x * c + SGY.x * s, y: SGX.y * c + SGY.y * s, z: SGX.z * c + SGY.z * s };
};

// 0 = ย่านกาแล็กซีใกล้เรา, 1 = เห็นทั้งลาเนียเคีย (ตามระยะกล้องถึงเป้า)
export function wideAt(dist) {
  const u = Math.min(1, Math.max(0, Math.log(dist / 150) / Math.log(480 / 150)));
  return u * u * (3 - 2 * u);
}

// ---------- เส้นไหลของลาเนียเคีย (ภาพประกอบ) ----------
// ผลรวมแรงดึงของกระจุกที่ตำแหน่งจริง + คลื่นความหนาแน่น 16 ลูก → ปล่อยเส้นจากจุดสุ่ม ดูว่าไหลไปจบที่ไหน
// จบที่ Great Attractor = อยู่ในบ้านเดียวกับเรา; ทุกค่าอยู่ในกรอบซูเปอร์กาแล็กติก
const STEP = 3.4, MAX = 190;
export function createFlow(dests, seed = "laniakea-108") {
  const rnd = rng(seed);
  const A = [...dests.filter((d) => d.mass).map((d) => ({ ...toSg(toWorld(d.pos)), m: d.mass, s: d.home ? 1300 : 900 })),
    ...PULLS.map(([l, b, d, m, home]) => ({ ...toSg(toWorld(galToXyz(l, b, d))), m, s: home ? 1300 : 900 }))];
  const GA = toSg(toWorld(dests.find((d) => d.id === "great-attractor").pos)), c = { x: GA.x * 0.62, y: GA.y * 0.62, z: GA.z * 0.62 };
  const W = Array.from({ length: 16 }, () => {
    const u = rnd() * 2 - 1, a = rnd() * 2 * Math.PI, z = Math.sqrt(1 - u * u), k = (2 * Math.PI) / (85 + rnd() * 130);
    return { x: z * Math.cos(a) * k, y: u * k, z: z * Math.sin(a) * k, f: rnd() * 2 * Math.PI };
  });
  const d3 = (p, q) => Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z);
  // ทิศไหลหนึ่งหน่วยที่ (x, y, z) → เขียนลง o
  function flow(x, y, z, o) {
    let fx = 0, fy = 0, fz = 0;
    for (const a of A) {
      const X = a.x - x, Y = a.y - y, Z = a.z - z, d = X * X + Y * Y + Z * Z + a.s, k = (a.m / (d * Math.sqrt(d))) * 1e4;
      fx += X * k; fy += Y * k; fz += Z * k;
    }
    const l = Math.hypot(fx, fy, fz) || 1;
    let qx = 0, qy = 0, qz = 0;
    for (const w of W) { const k = Math.cos(w.x * x + w.y * y + w.z * z + w.f); qx += w.x * k; qy += w.y * k; qz += w.z * k; }
    const g = 10 * Math.min(1, (Math.hypot(GA.x - x, GA.y - y, GA.z - z) / 170) ** 2); // ใกล้ใจกลางแอ่ง: คลื่นสงบลง
    fx = fx / l + qx * g; fy = fy / l + qy * g; fz = fz / l + qz * g;
    const m = Math.hypot(fx, fy, fz) || 1;
    o.x = fx / m; o.y = fy / m; o.z = fz / m;
  }
  const o = { x: 0, y: 0, z: 0 };
  // เดินตามกระแสจาก p: คืน { pts: [{x,y,z}], home }
  function trace(p) {
    let { x, y, z } = p;
    const pts = [{ x, y, z }];
    for (let k = 0; k < MAX; k++) {
      flow(x, y, z, o);
      flow(x + (o.x * STEP) / 2, y + (o.y * STEP) / 2, z + (o.z * STEP) / 2, o);
      x += o.x * STEP; y += o.y * STEP; z += o.z * STEP;
      pts.push({ x, y, z });
      if (k > 14 && d3(pts[pts.length - 1], pts[pts.length - 13]) < 16) { pts.length -= 11; break; } // วนอยู่กับที่
      if (A.some((a) => a.m > 3 && (a.x - x) ** 2 + (a.y - y) ** 2 + (a.z - z) ** 2 < 90)) break; // ถึงใจกลางแอ่ง
    }
    return { pts, home: d3(pts[pts.length - 1], GA) < 75 };
  }
  const edge = (p) => d3(p, c) + 34 * Math.sin(p.x * 0.017 + 1) * Math.sin(p.z * 0.015) + 22 * Math.sin(p.y * 0.03); // ขอบบ้านไม่กลมเป๊ะ
  // เส้นถัดไป (null = เส้นนี้ไม่ใช้): เส้นแรกคือทางของทางช้างเผือก
  let i = 0;
  function next() {
    const first = i++ === 0;
    const u = rnd() * 2 - 1, a = rnd() * 2 * Math.PI, s = Math.sqrt(1 - u * u), r = Math.cbrt(rnd()) * 430, skip = rnd(), off = rnd() * 9;
    const p = first ? { x: 0, y: 0, z: 0 } : { x: c.x + s * Math.cos(a) * r, y: c.y + u * r * 0.75, z: c.z + s * Math.sin(a) * r };
    const e = edge(p), t = trace(p);
    if (first) return { ...t, off, first };
    if (t.pts.length < 6 || (!t.home && skip > 0.42)) return null;
    if (t.home ? e > LANI_R : e < 250 && d3(p, c) < 200) return null;
    return { ...t, off, first };
  }
  return { GA, c, trace, next };
}
