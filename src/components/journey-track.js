// แถบ "ซูมออก" ของหน้าแรก ส่วนเบา (ไม่มี three.js): แถบเลื่อน, ตรวจ GPU, ภาพ 2D สำรอง
// three.js + ฉาก 3 มิติ (journey3d.js) โหลดทีหลัง เมื่อแถบเข้าใกล้จอเท่านั้น
import { entryZoom, follow } from "../lib/journey.js";
import { isSoftwareGpu } from "../lib/quality.js";

// ---------- ส่วนคณิตล้วน (มีเทสต์) ----------
// ใช้ 3 มิติได้เมื่อมี WebGL2 และไม่ใช่ GPU ซอฟต์แวร์
export function canUse3d({ webgl2, software }) {
  return Boolean(webgl2) && !software;
}

// จอแคบ (< 761) หรือ ≤ 4 แกน = ลดจำนวนจุด; ≤ 2 แกน = ปิดแสงฟุ้งด้วย
export function stripTier({ width = 0, cores = 4, dpr = globalThis.devicePixelRatio || 1 } = {}) {
  return { bloom: cores > 2, lite: width < 761 || cores <= 4, dpr: Math.min(dpr, 1.5) };
}

// เฟรมเฉลี่ยช้ากว่า 40 ms (เหมือนหลุมดำหน้าแรก; เครื่องที่ล็อก 30 fps ไม่นับว่าช้า): ปิดแสงฟุ้งก่อน แล้วลดจุดเป็นชุด lite; ไม่มีอะไรให้ลด = คืนอ็อบเจกต์เดิม
const STRIP_SLOW_MS = 40;
export function stepDownStrip(t, avgMs) {
  if (avgMs <= STRIP_SLOW_MS) return t;
  if (t.bloom) return { ...t, bloom: false };
  if (!t.lite) return { ...t, lite: true };
  return t;
}

// คีย์บอร์ดโฟกัสขั้นในแถบ (จอกว้าง): ตำแหน่งเลื่อนหน้า (y) ที่ทำให้ขั้นนั้นอยู่กลางจอ
// left/width = ตำแหน่งขั้นบนจอตอนแถบยังไม่เลื่อน, vw = ความกว้างจอ, dist = ระยะที่แถบเลื่อนได้, pinTop = y ของ .pin
export function focusScroll({ left, width, vw, dist, pinTop }) {
  if (!(dist > 0)) return pinTop;
  const p = Math.min(1, Math.max(0, (left + width / 2 - vw / 2) / dist));
  return pinTop + p * dist;
}

export const isWide = (reduced) => innerWidth > 760 && !reduced;

// ชื่อ GPU → ซอฟต์แวร์ไหม (ธงทดสอบ __HOME_TEST__ ตั้งจากสคริปต์เท่านั้น = ยอมรับซอฟต์แวร์)
export function gpuInfo(gl) {
  if (!gl) return { webgl2: false, software: false };
  const ext = gl.getExtension("WEBGL_debug_renderer_info");
  const name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  return { webgl2: true, software: isSoftwareGpu(name) && globalThis.__HOME_TEST__ !== true };
}

// ตรวจแบบถูก ๆ ก่อนโหลด three.js: ขอ WebGL2 ชั่วคราวแล้วคืนทันที
export function gpuOk() {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    const ok = canUse3d(gpuInfo(gl));
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return ok;
  } catch {
    return false;
  }
}

// ---------- แถบเลื่อน (ใช้ทั้งแบบ 3 มิติและแบบภาพ 2D สำรอง) ----------
// จอกว้าง: ส่วนนี้ค้างอยู่ (sticky) ระหว่างเลื่อนผ่าน .pin แล้วแถบไหลตามแบบหน่วง
export function startTrack(section, { reduced = false } = {}) {
  const pin = section.closest(".pin") || section.parentElement;
  const track = section.querySelector(".track");
  const fill = section.querySelector(".jbar .fill");
  const flats = [...section.querySelectorAll(".orb > canvas[data-kind]")];   // ผืน 2D (เก็บไว้ ไม่ค้นทุกเฟรม)
  let dist = 0, p = 0, prev = performance.now(), raf = 0, alive = true;

  const layout = () => {
    const wide = isWide(reduced);
    dist = wide ? Math.max(0, track.scrollWidth - document.documentElement.clientWidth) : 0;
    pin.style.height = wide ? innerHeight + dist + "px" : "";
    if (!wide) { track.style.transform = ""; if (fill) fill.style.transform = ""; }
  };
  const apply = () => {
    track.style.transform = `translate3d(${(-p * dist).toFixed(2)}px,0,0)`;
    if (fill) fill.style.transform = `scaleX(${p.toFixed(4)})`;
  };

  function frame(now) {
    if (!alive) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - prev) / 1000); prev = now;
    if (!isWide(reduced)) return;
    const r = pin.getBoundingClientRect();
    const goal = Math.min(1, Math.max(0, -r.top / Math.max(1, dist)));
    // พ้นจอ: กระโดดไปค่าเป้าครั้งเดียว แล้วไม่ทำอะไร
    if (r.bottom < 0 || r.top > innerHeight) { if (p !== goal) { p = goal; apply(); } return; }
    p = follow(p, goal, dt);
    apply();
    // ภาพ 2D สำรอง: กล้องถอยออกตอนเข้าจอ (ขยาย 2.4 → 1)
    if (!section.classList.contains("is-3d")) {
      for (const c of flats) {
        if (c.isConnected) c.style.transform = `scale(${entryZoom(c.parentElement.getBoundingClientRect().left, innerWidth).toFixed(3)})`;
      }
    }
  }

  // Tab ไปขั้นที่อยู่นอกจอ: เบราว์เซอร์เลื่อน .journey ไปด้านข้างเอง (แถบเหลื่อม) → คืนเป็น 0
  // แล้วเลื่อนหน้าแนวตั้งไปจุดที่แถบโชว์ขั้นนั้นแทน
  const unshift = () => { if (section.scrollLeft) section.scrollLeft = 0; };
  const onFocus = (e) => {
    unshift();
    // คลิกเมาส์ก็โฟกัสลิงก์ได้ → เลื่อนหน้าเฉพาะโฟกัสจากคีย์บอร์ด (ไม่งั้นลิงก์หนีเมาส์ คลิกไม่ติด)
    if (!e.target.matches?.(":focus-visible")) return;
    if (!isWide(reduced) || !dist) return;
    const step = e.target.closest?.(".step");
    if (!step) return;
    const vw = document.documentElement.clientWidth;
    // ตำแหน่งก่อนเลื่อนแถบ = ตำแหน่งบนจอ + ระยะที่แถบเลื่อนไปแล้ว (p × dist)
    const left = step.getBoundingClientRect().left + p * dist;
    const y = focusScroll({ left, width: step.offsetWidth, vw, dist, pinTop: pin.getBoundingClientRect().top + scrollY });
    if (Math.abs(y - scrollY) > 1) scrollTo({ top: y, behavior: "instant" });
  };

  layout();
  addEventListener("resize", layout);
  addEventListener("load", layout);
  track.addEventListener("focusin", onFocus);
  section.addEventListener("scroll", unshift, { passive: true });
  document.fonts?.ready.then(() => alive && layout());
  if (!reduced) raf = requestAnimationFrame(frame);
  return {
    stop() {
      alive = false; cancelAnimationFrame(raf);
      removeEventListener("resize", layout); removeEventListener("load", layout);
      track.removeEventListener("focusin", onFocus); section.removeEventListener("scroll", unshift);
    },
  };
}

// ---------- ทั้งแถบ: 2D ทันที, 3D เมื่อเข้าใกล้จอ ----------
// paint = วาดภาพ 2D (หน้าเว็บส่ง paintAll มา) — วาดก่อนเสมอ ช่องจะไม่ว่างระหว่างรอ three.js
export function startStrip(section, { reduced = false, paint }) {
  startTrack(section, { reduced });
  paint();
  if (!gpuOk()) return;
  const io = new IntersectionObserver(async (es) => {
    if (!es.some((e) => e.isIntersecting)) return;
    io.disconnect();
    try {
      const { startJourney } = await import("./journey3d.js");
      await new Promise((r) => setTimeout(r)); // แยกงาน: โหลดโมดูล three.js กับสร้างฉาก ไม่เป็นงานยาวก้อนเดียว
      await startJourney(section, { reduced, onLost: paint });    // null = ใช้ 3D ไม่ได้ → ภาพ 2D อยู่แล้ว
    } catch {
      // โหลดไม่สำเร็จ: คงภาพ 2D ไว้
    }
  }, { rootMargin: "100%" });
  io.observe(section);
}
