// แถบ "ซูมออก" ของหน้าแรก ส่วนหนัก: วัตถุ 3 มิติในแต่ละขั้น (โหลดแบบ dynamic import จาก journey-track.js)
// ตัววาด 3 มิติตัวเดียว (ไม่อยู่บนหน้า) วาดทีละขั้นแล้วคัดลอกลงผืน 2D ในขั้นนั้น → ภาพเลื่อนไปพร้อมตัวหนังสือ ไม่สั่น
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { sceneParts, seeded } from "../lib/journey-scenes.js";
import { entryZoom, follow } from "../lib/journey.js";
import { guessHome } from "../lib/home-geo.js";
import { canUse3d, stripTier, stepDownStrip, isWide, gpuInfo } from "./journey-track.js";
import { frameAvg, canMeasure } from "../lib/quality.js";

export { canUse3d, stripTier };

// ---------- ตัววาด 3 มิติ ----------
const KEY = { you: "you", earth: "earth", solar: "solar", proxima: "proxima", milkyway: "milky", laniakea: "lani" };
const SUN = new THREE.Vector3(-0.6, 0.45, 0.7);

// จุดเรืองแสงนุ่ม (ไล่สีวงกลมบนผืน 2D)
function softTex(stops, n = 128) {
  const c = document.createElement("canvas"); c.width = c.height = n;
  const g = c.getContext("2d"), r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  stops.forEach(([o, s]) => r.addColorStop(o, s)); g.fillStyle = r; g.fillRect(0, 0, n, n);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ขอ WebGL2 (ค่าที่ตัววาดต้องใช้) แล้วดูว่าเป็น GPU ซอฟต์แวร์ไหม
function getGl(canvas) {
  let gl = null;
  try { gl = canvas.getContext("webgl2", { antialias: true, alpha: false, depth: true, stencil: false, preserveDrawingBuffer: true }); } catch { gl = null; }
  return { gl, ...gpuInfo(gl) };
}

// คืน (Promise) null เมื่อใช้ 3 มิติไม่ได้ (ผู้เรียกวาดภาพ 2D แทน); onLost = GPU หลุดกลางทาง
// สร้างฉากทีละขั้น คั่นด้วยงานใหม่ (setTimeout) → ไม่มีงานยาวก้อนเดียวตอนโหลด (หลุมดำด้านบนไม่สะดุด)
export async function startJourney(section, { reduced = false, onLost } = {}) {
  const canvas = document.createElement("canvas");
  const { gl, webgl2, software } = getGl(canvas);
  const lose = () => gl?.getExtension("WEBGL_lose_context")?.loseContext();
  if (!canUse3d({ webgl2, software })) { lose(); return null; }

  let tier = stripTier({ width: innerWidth, cores: navigator.hardwareConcurrency || 4 });
  let renderer, composer = null, scene, cam, objs, dot, halo;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(tier.dpr);
    scene = new THREE.Scene();
    cam = new THREE.OrthographicCamera(-1, 1, 1, -1, -2000, 2000);
    if (tier.bloom) {
      // สีพื้นผ่านชุดแสงฟุ้งแล้วถูกแปลงสีซ้ำ → ใส่ค่าที่ชดเชยไว้ให้ออกมาเป็น --void พอดี
      renderer.setClearColor(new THREE.Color().setRGB(0.00016, 0.00021, 0.00042, THREE.LinearSRGBColorSpace), 1);
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, cam));
      composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.7, 0.16, 0.45));
      composer.addPass(new OutputPass());
    } else {
      renderer.setClearColor(new THREE.Color("#07080b"), 1);
    }
    // แสง: รอบตัวจาง ๆ + ดวงอาทิตย์อุ่น + ขอบฟ้าด้านหลัง
    scene.add(new THREE.AmbientLight(0xffffff, 0.1));
    const sunLight = new THREE.DirectionalLight(0xfff1dc, 1.9); sunLight.position.copy(SUN); scene.add(sunLight);
    const rim = new THREE.DirectionalLight(0x8fb0db, 0.6); rim.position.set(0.8, 0.2, -0.6); scene.add(rim);

    dot = softTex([[0, "rgba(255,255,255,1)"], [0.25, "rgba(255,255,255,.7)"], [1, "rgba(255,255,255,0)"]], 64);
    halo = softTex([[0, "rgba(255,255,255,.9)"], [0.2, "rgba(255,255,255,.35)"], [0.55, "rgba(255,255,255,.08)"], [1, "rgba(255,255,255,0)"]]);
    const rnd = seeded();
    let tz = ""; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch { tz = ""; }
    const home = guessHome(tz, new Date().getTimezoneOffset());
    const it = sceneParts({ THREE, dot, halo, sun: SUN.clone().normalize(), rnd, home, lite: tier.lite });
    let r;
    do { await new Promise((ok) => setTimeout(ok)); r = it.next(); } while (!r.done); // ขั้นละหนึ่งงาน
    objs = r.value;
    // GPU หลุดระหว่างสร้างฉาก (ตัวฟังยังไม่ผูก) → เลิก ให้หน้าใช้ภาพ 2 มิติต่อ
    if (renderer.getContext().isContextLost()) throw new Error("lost");
  } catch {
    renderer?.dispose(); lose();
    return null;
  }

  // ผูกแต่ละช่อง: เก็บผืน 2D เดิมไว้ (ใช้ตอน GPU หลุด) แล้วใส่ผืนใหม่ + ป้าย
  const steps = [];
  for (const orb of section.querySelectorAll(".orb")) {
    const old = orb.querySelector("canvas[data-kind]");
    const o = old && objs[KEY[old.dataset.kind]];
    if (!o) continue;
    const cv = document.createElement("canvas"); cv.className = "gl";
    const lbs = o.labels.map((L) => {
      const el = document.createElement("span"); el.className = "mk" + (L.cls ? " " + L.cls : ""); el.textContent = L.text;
      return { L, el };
    });
    steps.push({ orb, o, old, cv, ctx: cv.getContext("2d"), lbs, rx: o.g.rotation.x });
    scene.add(o.g);
  }
  if (!steps.length) { renderer.dispose(); lose(); return null; }
  for (const s of steps) { s.old.remove(); s.orb.append(s.cv, ...s.lbs.map((x) => x.el)); }
  section.classList.add("is-3d");

  const wide = () => isWide(reduced);
  let B = 1;
  function layout() {
    B = Math.max(1, Math.round(steps[0].orb.offsetWidth * 1.8));      // ขนาดผืนภาพ (px หน้าจอ)
    renderer.setSize(B, B, false); composer?.setSize(B, B);
    cam.left = -B / 2; cam.right = B / 2; cam.top = B / 2; cam.bottom = -B / 2; cam.updateProjectionMatrix();
    for (const s of steps) s.cv.width = s.cv.height = Math.round(B * tier.dpr);
  }

  // วาดหนึ่งขั้น: z = ซูมตอนเข้าจอ, mx/my = เอียงตามเมาส์
  function draw(s, t, z, mx, my) {
    const w = s.orb.offsetWidth;
    for (const q of steps) q.o.g.visible = q === s;
    const g = s.o.g;
    g.position.set(0, 0, 0);
    g.scale.setScalar((w / 2) * s.o.base * z * 0.82);
    g.rotation.y = mx * (s.o === objs.you ? 0.25 : 0.5);
    g.rotation.x = s.rx + my * 0.35;
    s.o.tick(t, tier.dpr);
    scene.updateMatrixWorld();
    if (composer) composer.render(); else renderer.render(scene, cam);
    s.ctx.clearRect(0, 0, s.cv.width, s.cv.height);
    s.ctx.drawImage(canvas, 0, 0, s.cv.width, s.cv.height);
    // ป้าย: พิกัดกล้องตั้งฉาก (px) → ตำแหน่งในช่อง
    for (const { L, el } of s.lbs) {
      const p = L.at();
      const inBox = p && Math.abs(p.x) < w * 0.75 && Math.abs(p.y) < w * 0.75;
      el.style.opacity = inBox ? 1 : 0;
      if (inBox) el.style.transform = `translate(${(w / 2 + p.x + 8).toFixed(1)}px,${(w / 2 - p.y - 9).toFixed(1)}px)`;
    }
  }

  // ลดการเคลื่อนไหว: ภาพนิ่ง วาดครั้งเดียว (ตอนเริ่ม, ย่อขยายจอ, เท็กซ์เจอร์มาถึง)
  const still = () => { for (const s of steps) draw(s, 8, 1, 0, 0); };

  let mx = 0, my = 0, tx = 0, ty = 0, prev = performance.now(), raf = 0, alive = true;
  const onMove = (e) => { tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5; };
  // วาดทุกขั้นที่เห็น (หรือเกือบเห็น) ที่เวลา now
  function paint(now) {
    const W = innerWidth, H = innerHeight, t = now / 1000;
    for (const s of steps) {
      const r = s.orb.getBoundingClientRect();
      const m = r.width * 0.4;
      const vis = r.right > -m && r.left < W + m && r.bottom > -m && r.top < H + m;
      if (!vis) { for (const x of s.lbs) x.el.style.opacity = 0; continue; }
      draw(s, t, wide() ? entryZoom(r.left, W) : entryZoom(r.top, H), mx, my);
    }
  }

  // เฟรมช้า (เฉลี่ย ~60 เฟรม > 33 ms): ปิดแสงฟุ้งก่อน แล้วลดจุดเป็นชุด lite (เหมือนแผนที่)
  let fBuf = [], fOn = false, fSince = 0, fChk = 0, fSteps = 0;
  function measure(now, ms, on) {
    if (on !== fOn) { fOn = on; fSince = now; fBuf = []; }
    // เฟรมยาวผิดปกติ (> 250 ms: แท็บกลับมา/สะดุดครั้งเดียว) = ไม่นับ
    if (!canMeasure({ hidden: document.hidden, paused: !ms || ms > 250, active: on, sinceMs: now - fSince })) { fBuf = []; return; }
    const r = frameAvg(fBuf, ms);
    fBuf = r.buf;
    if (fBuf.length < 60 || now - fChk < 2000) return;
    fChk = now;
    const next = stepDownStrip(tier, r.avg);
    if (next === tier) return;
    if (tier.bloom && !next.bloom) dropBloom();
    if (!tier.lite && next.lite) for (const s of steps) s.o.thin?.();
    tier = next;
    fSteps++;
    fBuf = [];
    fSince = now; // นิ่ง 1 วินาทีก่อนวัดใหม่
  }
  function dropBloom() {
    for (const p of composer?.passes ?? []) p.dispose?.();
    composer?.dispose();
    composer = null;
    renderer.setClearColor(new THREE.Color("#07080b"), 1);
  }

  function frame(now) {
    if (!alive) return;
    raf = requestAnimationFrame(frame);
    const ms = now - prev, dt = Math.min(0.1, ms / 1000); prev = now;
    if (document.hidden) return;
    const sr = section.getBoundingClientRect();
    const on = !(sr.bottom < 0 || sr.top > innerHeight);
    measure(now, ms, on);
    if (!on) return;                                                    // ส่วนนี้พ้นจอ = ไม่ทำอะไร
    mx = follow(mx, tx, dt, 3.6); my = follow(my, ty, dt, 3.6);
    paint(now);
  }

  const onResize = () => { layout(); if (reduced) still(); };

  // เท็กซ์เจอร์โลก: โหลดเมื่อส่วนนี้เข้าใกล้จอราวหนึ่งจอ
  const io = new IntersectionObserver((es) => {
    if (!es.some((e) => e.isIntersecting)) return;
    io.disconnect();
    const ld = new THREE.TextureLoader();
    const got = (k) => (tex) => { if (!alive) return; objs.earth.setTextures({ [k]: tex }); if (reduced) still(); };
    ld.load("/textures/earth.jpg", got("earth"));
    ld.load("/textures/water.png", got("water"));
    ld.load("/textures/clouds.png", got("clouds")); // เมฆอบไว้แล้ว (tools/renders/bake-clouds.mjs)
  }, { rootMargin: "100%" });
  io.observe(section);

  function stop() {
    alive = false; cancelAnimationFrame(raf); io.disconnect(); wio.disconnect();
    removeEventListener("resize", onResize); removeEventListener("pointermove", onMove);
    canvas.removeEventListener("webglcontextlost", onCtxLost);
  }
  // GPU หลุด: หยุด คืนผืน 2D เดิม แล้วให้หน้าเว็บวาดภาพสำรอง
  function onCtxLost() {
    stop();
    for (const s of steps) { s.cv.remove(); s.lbs.forEach((x) => x.el.remove()); s.orb.prepend(s.old); }
    section.classList.remove("is-3d");
    onLost?.();
  }

  // อุ่นเครื่อง shader: ไม่ทำตอนโหลด แต่เริ่มเมื่อแถบเข้าจอจริง แล้วทีละขั้น ขั้นละหนึ่งช่วงว่าง (ไม่เป็นงานยาวก้อนเดียว)
  // แสงฟุ้งเปิด = วาดลงเป้าของ composer (สีเชิงเส้น) → คอมไพล์กับเป้านั้น ไม่งั้นได้ shader คนละตัว
  // เฟรมหนักจนไม่มีช่วงว่าง: รอไม่เกิน 1 วินาทีต่อขั้น
  const idle = globalThis.requestIdleCallback ? (f) => requestIdleCallback(f, { timeout: 1000 }) : (f) => setTimeout(f, 200);
  let wi = 0, warmed = 0;
  const warmOne = () => {
    if (!alive || wi >= steps.length) return;
    const s = steps[wi++];
    const was = steps.map((q) => q.o.g.visible);
    for (const q of steps) q.o.g.visible = q === s;
    try {
      renderer.setRenderTarget(composer ? composer.readBuffer : null);
      renderer.compile(scene, cam);
      warmed++;
    } catch { /* ไม่เป็นไร: คอมไพล์ตอนวาดจริงแทน */ }
    renderer.setRenderTarget(null);
    steps.forEach((q, i) => (q.o.g.visible = was[i]));
    idle(warmOne);
  };
  const wio = new IntersectionObserver((es) => {
    if (!es.some((e) => e.isIntersecting)) return;
    wio.disconnect();
    idle(warmOne);
  });
  wio.observe(section);

  layout();
  addEventListener("resize", onResize);
  canvas.addEventListener("webglcontextlost", onCtxLost);
  if (reduced) still();
  else {
    addEventListener("pointermove", onMove);
    paint(performance.now()); // วาดทันทีหลังสลับผืน: ไม่มีเฟรมว่างระหว่าง 2D → 3D
    raf = requestAnimationFrame(frame);
  }

  // ธงทดสอบ (__HOME_TEST__ ตั้งจากสคริปต์เท่านั้น): อ่านอย่างเดียว
  if (globalThis.__HOME_TEST__ === true) window.__strip = {
    get tier() { return { ...tier }; }, get steps() { return fSteps; }, get warmed() { return warmed; },
    get programs() { return renderer.info.programs?.length ?? 0; }, get bloom() { return !!composer; },
  };

  return { stop() { stop(); renderer.dispose(); } };
}
