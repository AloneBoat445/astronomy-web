// สถานะร่วมของแผนที่: ค่าคงที่ + ctx (ออบเจกต์เดียวที่ทุกโมดูลใน app/ รับไป) + ตัวช่วยเล็ก ๆ ที่ไม่มีสถานะ
import { findDestination, ALL, GALAXY_DESTS, CAT } from "../../search.js";
import { isCatId } from "../../catalog.js";
import { OVERVIEW } from "../../stars.js";
import { GALAXY_OV } from "../../galaxy.js";
import { galView, ovPoints, galBasis, GAL_SIDE, GAL_TILT } from "../../galaxy-geom.js";
import { azEl, toWorld } from "../../frame.js";
import { BH_START } from "../../bh.js";
import { COSMOS_OV, GROUP_OV } from "../../outer.js";
import { routeId, layerOf } from "../../route.js";
import { ORDER } from "../../layers.js";

export const EL = (25 * Math.PI) / 180; // มุมกล้องเหนือระนาบ ecliptic
export const AZ0 = 0.6; // มุมเริ่มต้นรอบแกน
export const LIT_KINDS = new Set(["planet", "dwarf", "asteroid", "comet", "craft"]); // ถึงแล้วมองจากฝั่งกลางวัน
export const SYS_R = 31; // AU: วงโคจรเนปจูน + เผื่อ (ภาพรวม)
export const REPLAY_DIST = 4; // AU: ระยะกล้องจากดวงอาทิตย์ตอนรีเพลย์
// ชั้น Milky Way: มองเอียง 30° จากขั้วดาราจักร (= 60° เหนือระนาบดิสก์) ทุกจุดหมายในชั้น
export const GAL_AE = azEl(galView(GAL_TILT, GAL_SIDE));
export const GAL_SIDE_AE = azEl(galView(84, GAL_SIDE)); // มองจากด้านข้างดิสก์ (ฟองแฟร์มีเหนือ/ใต้ระนาบ)
export const GAL_EL = 90 - GAL_TILT; // องศาเหนือระนาบดิสก์ สำหรับจัดกรอบ
export const OVS = new Set([OVERVIEW, GALAXY_OV, GROUP_OV, COSMOS_OV]);
export const OUTER = new Set(["group", "cosmos"]); // ชั้นนอกทางช้างเผือก // id ภาพรวมของชั้น (ไม่มีการ์ด)
// ภาพรวม Milky Way จัดกรอบแค่ขอบดิสก์; ซูมออกสุดต้องเห็นเมฆแมเจลแลนด้วย (พิกัดโลกเทียบใจกลาง)
export const OV_PTS = ovPoints([]).map(toWorld);
export const OV_ALL = ovPoints(GALAXY_DESTS).map(toWorld);
export const OV_PAD = 24; // px เผื่อป้ายชื่อรอบกรอบ
// แกนขึ้นของกล้อง: ชั้น galaxy = ขั้วเหนือดาราจักร (ขอบจอบน), ชั้นอื่น = ขั้วเหนือ ecliptic
export const GAL_UP = toWorld(galBasis()[2]);
export const WORLD_UP = { x: 0, y: 1, z: 0 };
export const LS = ORDER; // ลำดับชั้น: solar → stars → galaxy → group → cosmos
export const SGR = "sgr-a-star"; // ถึงที่นี่ (ชั้น galaxy) = เฟดเข้าหลุมดำ

// ธงทดสอบ: ตั้งได้จากสคริปต์ก่อนโหลดเท่านั้น (ไม่ใช่ URL) = เปิด window.__map และยอมรับ GPU ซอฟต์แวร์
export const DEBUG = globalThis.__MAP_TEST__ === true;

// จุดหมายจาก id (รวมดาวแคตตาล็อก), ชั้นของ id, id จากลิงก์
export const find = (id) => findDestination(id, ALL) ?? CAT.get(id) ?? null;
export const lay = (id) => (isCatId(id) ? CAT.get(id)?.layer ?? "stars" : layerOf(id, ALL));
export const route = (h) => (isCatId(h) ? h : routeId(h, ALL));
// id ในฉาก: solar-system ในชั้นสุริยะ = ดวงอาทิตย์
export const sid = (L, id) => (L === "solar" && id === "solar-system" ? "sun" : id);

// ค่าเริ่มต้นของสถานะที่เปลี่ยนได้ทั้งหมด (run เติมฉาก/UI/ป้ายเข้า ctx ทีหลัง)
export function createState({ reduced, clock, scaleTo }) {
  return {
    reduced,
    clock,
    tier: null, // ระดับคุณภาพของแผนที่ (ดาราจักร + หลุมดำ) ลดเองเมื่อเฟรมช้า
    layer: "solar", // ชั้นที่ใช้งาน (กล้อง/คลิก/ป้าย)
    // สเกล: S = ค่าปัจจุบัน (0..1), scaleTo = เป้า; ?scale=true = เริ่มที่สเกลจริง (เฉพาะชั้นสุริยะ)
    scaleTo,
    S: scaleTo,
    glide: null, // { id, d0, s0 } เลื่อนกล้องไประยะถึงใหม่ตอนสลับสเกล
    sel: "sun", // วัตถุของการ์ด
    catWant: null, // id ดาวแคตตาล็อกที่รอโหลด (จากลิงก์)
    cam: "sun", // วัตถุที่กล้องเล็ง ("sun"/"solar-system" ระยะภาพรวม, OVERVIEW = ภาพรวมชั้นดาว)
    warp: null, // { cross, t, fromId, srcId, src, toId, from, to, fit, d0, d1, up0, up1 }
    wantCard: false, // เปิดการ์ดเมื่อถึง
    // รอยที่ปีนออกมา [{id, layer}] (ล่าสุดท้ายสุด): ซูมเข้าที่ภาพรวม = ย้อนทางเดิม; เลือก/ค้นหา/แถบสเกล = ล้าง
    trail: [],
    hintOn: false,
    hintT: 0,
    shift: { x: 0, y: 0 },
    dead: false,
    // ---- หลุมดำ Sagittarius A* (canvas ที่สี่) ----
    // a = ความทึบตอนนี้, to = เป้า (1 = เปิด), dist = ระยะเป้า (AU); view สร้างครั้งเดียวเมื่อต้องใช้ ไม่ทิ้งจนปิดหน้า
    bh: { a: 0, to: 0, dist: BH_START },
    bhv: null,
    bhDead: false,
    bhShown: false,
    bhUiOn: false,
    bhLbl: new Map(), // id → { n, w, h }
    lastWhere: 0,
    cats: {}, // แคตตาล็อกต่อชั้น: { state: idle/loading/ok, next = เวลาที่ลองใหม่ได้ }
    // ---- แสดง/ซ่อนชั้น ----
    vis: { solar: true, stars: true, galaxy: true, group: false, cosmos: false }, // ชั้นนอกเริ่มแบบซ่อน
    base: { solar: 1, stars: 0, galaxy: 0, group: 0, cosmos: 0 }, // ค่าล่าสุดก่อนคูณหลุมดำ
    // ขนาด stage: อ่านครั้งเดียวต่อ resize (ไม่อ่าน layout ทุกเฟรม)
    sz: null,
    ovFit: null,
    ovKey: "",
    still: false, // ธงทดสอบ: หยุดหมุนเอง (ตั้งผ่าน __map.still เท่านั้น)
    // ---- ลูปวาด ----
    raf: 0,
    last: 0,
    lastRow: 0,
    onScreen: true,
    // วัดเฟรม: buf = เวลาเฟรมล่าสุด, since = เวลาที่ชั้น/หลุมดำเปลี่ยนล่าสุด, chk = เช็กล่าสุด
    mBuf: [],
    mKey: "",
    mSince: 0,
    mChk: 0,
    mSteps: 0,
    // ---- อินพุต ----
    down: null,
    wAcc: 0,
    wLast: 0,
    touch: new Map(), // pointerId → { x, y, lbl }
    multi: false,
    pinchT: 0, // เวลาที่การแตะ (ป้าย/ฉาก) ยังไม่นับ หลังยกนิ้วจากการบีบ
    fingers: new Map(),
    pd: 0,
    pAcc: 0,
    drag: null,
    idle: 0,
    lostT: 0,
    ovDist: 0, // ระยะภาพรวมล่าสุด
    sovDist: 0,
    govDist: 0,
    outDist: 0,
  };
}

// ฉากของชั้นที่ใช้งาน
export const act = (ctx) => ctx.scs[ctx.layer];
// ตำแหน่ง id ในฉากของชั้น L
export const posIn = (ctx, L, id) => ctx.scs[L].pos(sid(L, id));
// ขนาด stage (จำไว้จนกว่าจะ resize)
export const size = (ctx) => ctx.sz ?? (ctx.sz = { w: ctx.ui.stage.clientWidth || 1, h: ctx.ui.stage.clientHeight || 1 });
// หมุนเองได้ไหม
export const spinOn = (ctx) => !ctx.reduced && !ctx.warp && !ctx.still;
