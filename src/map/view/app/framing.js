// จัดกรอบ: ระยะภาพรวม/ระยะถึง, ขอบเขตซูม, มุมกล้องตอนถึง
import { arrivalDist, zoomLimits } from "../../bodies.js";
import { dirFrom, fitPoints, litAz, moonAz, moonSideAz, overviewDist, sideAz } from "../../frame.js";
import { ovLimits } from "../../galaxy-geom.js";
import { GALAXY_OV } from "../../galaxy.js";
import { CYGNUS } from "../../cygnus.js";
import { isCatId } from "../../catalog.js";
import { OV_OF } from "../../edge.js";
import { modelLimits, modelR } from "../../models.js";
import { NEBULA, nebulaLimits } from "../../nebula.js";
import { OUT_UP, elevation, outerAe, outerExtent, outerLimits } from "../../outer.js";
import { EDGE_LY, OVERVIEW } from "../../stars.js";
import { EL, GAL_AE, GAL_EL, GAL_SIDE_AE, GAL_UP, LIT_KINDS, OUTER, OVS, OV_ALL, OV_PAD, OV_PTS, SYS_R, WORLD_UP, act, find, lay, sid, size } from "./state.js";

// ---- จัดกรอบ ----
// ภาพรวมทั้งระบบ พอดีกับพื้นที่ที่แผงไม่บัง
export function overview(ctx) {
  const { w, h } = size(ctx);
  return overviewDist(SYS_R, ctx.solar.fov, w, h, ctx.ui.insets);
}
// ภาพรวมชั้นดาว (ly) + ระยะถอยสุด (เห็นดาวที่ขอบชั้น)
export function starsOv(ctx) {
  const { w, h } = size(ctx);
  return overviewDist(ctx.sovR, ctx.starsSc.fov, w, h, ctx.ui.insets);
}
export function starsEdge(ctx) {
  const { w, h } = size(ctx);
  return overviewDist(EDGE_LY * 1.1, ctx.starsSc.fov, w, h, ctx.ui.insets);
}
// ชั้น Milky Way: จุดหมายพอดีพื้นที่ที่การ์ดไม่บัง
export function galFit(ctx, id, ins) {
  const { w, h } = size(ctx);
  return overviewDist(ctx.galSc.extent(id), ctx.galSc.fov, w, h, ins, GAL_EL);
}
// ภาพรวม Milky Way (เป้า = ใจกลาง): ดิสก์อยู่ในกรอบที่แผง/แถบสเกล/แถบเวลาไม่บัง
// ใจกลางอยู่กลางจอเสมอ (centre): HUD บังด้านไหน = ถอยกล้องแทนการเลื่อนภาพ → x = y = 0; จำค่าตามขนาดจอ
// all = ระยะที่เห็นเมฆแมเจลแลนด้วย (ขอบซูมออก)
export function galOvFit(ctx) {
  const { w, h } = size(ctx);
  const { galSc } = ctx;
  const bs = ctx.ui.frameBoxes;
  const key = [w, h, galSc.fov, ...bs.flatMap((b) => [b.l, b.r, b.t, b.b])].join();
  if (key !== ctx.ovKey) {
    ctx.ovKey = key;
    // ลองทุกกรอบที่ HUD ให้มา เลือกที่ภาพใหญ่สุด (ระยะกล้องน้อยสุด)
    for (const b of bs) {
      const box = { l: b.l + OV_PAD, r: b.r + OV_PAD, t: b.t + OV_PAD, b: b.b + OV_PAD };
      const fit = (pts) => fitPoints(pts, dirFrom(GAL_AE.az, GAL_AE.el), galSc.fov, w, h, box, GAL_UP, true);
      const f = { ...fit(OV_PTS), all: fit(OV_ALL).dist };
      if (b === bs[0] || f.dist < ctx.ovFit.dist) ctx.ovFit = f;
    }
  }
  return ctx.ovFit;
}
export function galOv(ctx) { return galOvFit(ctx).dist; }
// ชั้นนอกทางช้างเผือก (group/cosmos): ภาพรวมกับจุดหมายใช้กฎเดียวกัน
export function outFit(ctx, id, ins) {
  const { w, h } = size(ctx), L = lay(id), d = find(id), ae = outerAe(id, L, d);
  const el = d?.viewDir ? 17 : elevation(dirFrom(ae.az, ae.el));
  return overviewDist(outerExtent(id, d), ctx.scs[L].fov, w, h, ins, el);
}
export const outOv = (ctx, L) => outFit(ctx, OV_OF[L], ctx.ui.insets);
// ระยะถึง (หน่วยของชั้นของ id); ชั้นดาว: ทั้งระบบ / ดาวเคราะห์ + ดาวแม่ พอดีพื้นที่ที่การ์ดไม่บัง
export function arriveDist(ctx, id) {
  if (id === "solar-system") return overview(ctx);
  if (id === OVERVIEW) return starsOv(ctx);
  if (id === GALAXY_OV) return galOv(ctx);
  if (lay(id) === "galaxy") return galFit(ctx, id, ctx.ui.cardInsets);
  if (OUTER.has(lay(id))) return outFit(ctx, id, OVS.has(id) ? ctx.ui.insets : ctx.ui.cardInsets);
  const d = find(id);
  if (d?.layer !== "stars") return arrivalDist(d, ctx.S);
  const { w, h } = size(ctx);
  return overviewDist(ctx.starsSc.extent(id), ctx.starsSc.fov, w, h, ctx.ui.cardInsets);
}
// ขอบเขตซูม (กฎชั้นสุริยะอยู่ใน bodies.js)
export function limits(ctx, id) {
  if (id === GALAXY_OV) return ovLimits(galOv(ctx), galOvFit(ctx).all); // ซูมออกสุด = เห็นเมฆแมเจลแลนนอกดิสก์
  if (OUTER.has(lay(id))) return outerLimits(id, arriveDist(ctx, id), find(id));
  if (lay(id) === "stars" || lay(id) === "galaxy") {
    if (id === OVERVIEW) return [0.02 * starsOv(ctx), starsEdge(ctx)];
    const a = arriveDist(ctx, id);
    if (NEBULA[id]) return nebulaLimits(NEBULA[id].r, a); // เนบิวลา: ซูมเข้าไปในเมฆได้
    if (modelR(id)) return modelLimits(id, a);
    if (id === "cygnus-x-1") return [2.7 * CYGNUS.r, 4 * a]; // ใกล้กว่านี้กล้องทะลุเข้าไปในดาว
    if (id === "bright-stars") return [60, 14000]; // จากดาวใกล้สุด ถึงเห็นวัตถุไกลรอบ ๆ
    if (lay(id) === "galaxy" && isCatId(id)) return [0.2 * a, 14000];
    return [0.5 * a, 4 * a];
  }
  return zoomLimits(find(sid("solar", id)), ctx.S, overview(ctx));
}
export function setLimits(ctx) {
  const [mn, mx] = limits(ctx, ctx.cam);
  act(ctx).controls.minDistance = mn;
  act(ctx).controls.maxDistance = mx;
}
// ภาพรวม Milky Way ใช้การเลื่อนภาพของตัวเอง (จัดกรอบกลางจอ = 0) แทนค่าจากแผง
export const galOvShift = (ctx) => ctx.layer === "galaxy" && ctx.cam === GALAXY_OV;
// กล้องพักที่ภาพรวมระบบสุริยะ (ระยะ dOv) หรือไม่
export const atSolarOv = (ctx, dOv) =>
  !ctx.warp && ctx.layer === "solar" && (ctx.cam === "sun" || ctx.cam === "solar-system") && Math.abs(ctx.solar.pose().dist / dOv - 1) < 0.01;

// ---- มุมตอนถึง ----
// มุม az ที่ถึงโลก/พลูโตแล้วเห็นบริวาร (ดวงจันทร์/ชารอน) อยู่ข้าง ๆ
export function hostAz(ctx, hostId, satId) {
  const { solar } = ctx;
  const e = solar.pos(hostId), m = solar.pos(satId);
  const { w, h } = size(ctx);
  const off = { x: m.x - e.x, y: m.y - e.y, z: m.z - e.z };
  const el = Math.hypot(e.x, e.z) || 1;
  const sun = { x: -e.x / el, z: -e.z / el }; // ทิศโฮสต์→ดวงอาทิตย์
  return moonSideAz(off, arrivalDist(find(hostId), ctx.S), w / h, solar.fov, EL, sun);
}
// บริวารของดาวเคราะห์: ผิวด้านสว่างเต็มตา ดาวแม่ลอยอยู่ข้างหลัง
export function satAz(ctx, id, az) {
  const p = ctx.solar.pos(id), c = ctx.solar.pos(find(id).parent);
  return moonAz({ x: c.x - p.x, z: c.z - p.z }, { x: -p.x, z: -p.z }, az);
}
// ดาวเคราะห์นอกระบบ: ดาวแม่อยู่ด้านข้างในกรอบ ค่อนมาฝั่งที่ถูกแสง (กรอบ extent = วงโคจร + ดาว)
// ระบบดาว: วงโคจรขนานระนาบ ecliptic → มุมเงยปกติเห็นระนาบวงทุก az (คง az เดิม ไม่หมุนเปล่า ๆ)
export function starAz(ctx, id, az) {
  const d = find(id);
  if (d?.kind !== "exoplanet") return az;
  const p = ctx.starsSc.pos(id), s = ctx.starsSc.pos(d.hostId);
  return sideAz({ x: s.x - p.x, y: s.y - p.y, z: s.z - p.z }, az);
}
// มุม az ตอนถึง: โลก = เห็นดวงจันทร์, ดาวเคราะห์อื่น = ฝั่งกลางวัน
export function arriveAz(ctx, id, az) {
  if (lay(id) === "stars") return starAz(ctx, id, az);
  if (id === "earth") return hostAz(ctx, "earth", "moon");
  if (id === "pluto") return hostAz(ctx, "pluto", "charon");
  const d = find(id);
  if (d?.kind === "moon" && d.parent && id !== "moon") return satAz(ctx, id, az);
  return LIT_KINDS.has(d?.kind) ? litAz(ctx.solar.pos(id), az) : az;
}
// มุมกล้องตอนถึง {az, el}: ชั้น galaxy = มุมคงที่จากขั้วดาราจักร; ชั้นอื่น = el ปกติ, az ตามกฎของวัตถุ (fit) หรือคงเดิม
export function endAe(ctx, id, az, fit) {
  if (lay(id) === "galaxy") return id === "fermi-bubbles" ? GAL_SIDE_AE : GAL_AE;
  if (OUTER.has(lay(id))) return outerAe(id, lay(id), find(id));
  const d = find(id);
  if (fit && lay(id) === "solar" && LIT_KINDS.has(d?.kind)) { // วัตถุที่ลอยเหนือ/ใต้ระนาบมาก: กล้องเอียงไปหาแสงอาทิตย์
    const p = ctx.solar.pos(id), r = Math.hypot(p.x, p.y, p.z) || 1;
    return { az: arriveAz(ctx, id, az), el: EL + 0.8 * Math.asin(-p.y / r) };
  }
  return { az: fit ? arriveAz(ctx, id, az) : az, el: EL };
}
// แกนขึ้นของชั้น: galaxy = ขั้วเหนือดาราจักร, ชั้นอื่น = ขั้วเหนือ ecliptic
// ระหว่าง warp ทิศกล้อง + แกนขึ้นมาจาก warpView: ไล่มุมรอบแกนขึ้นที่หมุนตาม → ไม่ข้ามขั้ว (ภาพไม่หมุนพลิก)
export const upOf = (L) => (L === "galaxy" ? GAL_UP : OUTER.has(L) ? OUT_UP : WORLD_UP);
