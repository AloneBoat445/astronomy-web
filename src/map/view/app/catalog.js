// ดาวแคตตาล็อก HYG: โหลดครั้งเดียว แล้วใส่ในการค้นหา + ชั้นดาว
import { CAT_URL, FAR_URL, asCurated, brightest, catDest, dedup, named, unpack } from "../../catalog.js";
import { GAL_URL } from "../../ngc.js";
import { CAT, SYSTEMS, addCatalog } from "../../search.js";
import { DEBUG } from "./state.js";
import { hashFor } from "../../route.js";
import { OVERVIEW } from "../../stars.js";
import { goOv, select } from "./warp.js";

const LABELS = 40; // จำนวนดาวแคตตาล็อกที่มีป้ายประจำ (ที่เหลือมีป้ายเมื่อเลือก)

const FILES = { stars: CAT_URL, galaxy: FAR_URL }; // ใกล้ (ชั้นดาว) + สว่างไกล (ชั้น Milky Way)
const RETRY_MS = 10000; // โหลดพลาด: รอก่อนลองใหม่ (ถูกเรียกทุกเฟรมระหว่าง warp)

// ---- ดาวแคตตาล็อก HYG: โหลดครั้งเดียวตอนออกจากชั้นสุริยะครั้งแรก (หรือเปิดช่องค้นหา) ----
// สองไฟล์แยกกัน: ไฟล์หนึ่งพลาด อีกไฟล์ยังใช้ได้
export function loadCat(ctx) {
  for (const L of Object.keys(FILES)) {
    const c = (ctx.cats[L] ??= { state: "idle", next: 0 });
    if (c.state !== "idle" || performance.now() < c.next) continue;
    c.state = "loading";
    fetch(FILES[L])
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HYG ${res.status}`))))
      .then((pack) => {
        if (ctx.dead) return;
        const dests = asCurated(dedup(unpack(pack), SYSTEMS), SYSTEMS).map(catDest); // ไม่ซ้ำกับดาวรวมมา
        const nm = named(dests, pack);
        addCatalog(dests, nm);
        ctx.scs[L].setCatalog(dests);
        ctx.lbls[L].add(brightest(nm, LABELS)); // ดาวสว่างที่มีชื่อ = มีป้ายประจำ
        c.state = "ok";
        ctx.ui.refilter(); // กำลังพิมพ์ค้นหาอยู่ → เติมผลจากแคตตาล็อก
        catLink(ctx);
      })
      .catch((err) => { c.state = "idle"; c.next = performance.now() + RETRY_MS; if (DEBUG) console.warn("catalogue", err); });
  }
}

// กาแล็กซีจริง (OpenNGC): โหลดเมื่อเห็นชั้นลาเนียเคียครั้งแรก; พลาด = ลองใหม่ทีหลัง
export function loadGalaxies(ctx) {
  const c = (ctx.cats.ngc ??= { state: "idle", next: 0 });
  if (c.state !== "idle" || performance.now() < c.next) return;
  c.state = "loading";
  fetch(GAL_URL)
    .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`OpenNGC ${res.status}`))))
    .then((pack) => { if (ctx.dead) return; ctx.scs.cosmos.setGalaxies(pack); c.state = "ok"; })
    .catch((err) => { c.state = "idle"; c.next = performance.now() + RETRY_MS; if (DEBUG) console.warn("galaxies", err); });
}

// ลิงก์ #/map/hyg-N ที่รออยู่: มีดาว = บินไป; โหลดครบสองไฟล์แล้วไม่มี (เลขผิด/ซ้ำกับดาวที่รวมมา) = ภาพรวมชั้นดาว
function catLink(ctx) {
  const id = ctx.catWant;
  if (!id) return;
  const all = Object.keys(FILES).every((L) => ctx.cats[L]?.state === "ok");
  if (!CAT.has(id) && !all) return; // อาจอยู่ในไฟล์ที่ยังไม่มา
  ctx.catWant = null;
  if (CAT.has(id)) return select(ctx, id);
  history.replaceState(null, "", hashFor(OVERVIEW));
  goOv(ctx, OVERVIEW);
}
// เปิดลิงก์ดาวแคตตาล็อก (โหลดก่อนถ้ายังไม่มี)
export function openCat(ctx, id) {
  ctx.catWant = id;
  loadCat(ctx);
  catLink(ctx);
}
