// แถบ "ซูมออก" ของหน้าแรก: เลื่อนลง = แถบเลื่อนไปด้านข้าง + วัตถุ 3 มิติในแต่ละขั้น
// ตัววาด 3 มิติตัวเดียว (ไม่อยู่บนหน้า) วาดทีละขั้นแล้วคัดลอกลงผืน 2D ในขั้นนั้น → ภาพเลื่อนไปพร้อมตัวหนังสือ ไม่สั่น
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { buildScenes } from "../lib/journey-scenes.js";
import { entryZoom, follow } from "../lib/journey.js";
import { guessHome } from "../lib/home-geo.js";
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

// ---------- แถบเลื่อน (ใช้ทั้งแบบ 3 มิติและแบบภาพ 2D สำรอง) ----------
const isWide = (reduced) => innerWidth > 760 && !reduced;

// จอกว้าง: ส่วนนี้ค้างอยู่ (sticky) ระหว่างเลื่อนผ่าน .pin แล้วแถบไหลตามแบบหน่วง
export function startTrack(section, { reduced = false } = {}) {
  const pin = section.closest(".pin") || section.parentElement;
  const track = section.querySelector(".track");
  const fill = section.querySelector(".jbar .fill");
  let dist = 0, p = 0, prev = performance.now(), raf = 0, alive = true;

  const layout = () => {
    const wide = isWide(reduced);
    dist = wide ? Math.max(0, track.scrollWidth - document.documentElement.clientWidth) : 0;
    pin.style.height = wide ? innerHeight + dist + "px" : "";
    if (!wide) { track.style.transform = ""; if (fill) fill.style.transform = ""; }
  };

  function frame(now) {
    if (!alive) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - prev) / 1000); prev = now;
    if (!isWide(reduced)) return;
    const top = pin.getBoundingClientRect().top;
    const goal = Math.min(1, Math.max(0, -top / Math.max(1, dist)));
    p = follow(p, goal, dt);
    track.style.transform = `translate3d(${(-p * dist).toFixed(2)}px,0,0)`;
    if (fill) fill.style.transform = `scaleX(${p.toFixed(4)})`;
    // ภาพ 2D สำรอง: กล้องถอยออกตอนเข้าจอ (ขยาย 2.4 → 1)
    if (!section.classList.contains("is-3d")) {
      for (const c of section.querySelectorAll(".orb > canvas[data-kind]")) {
        c.style.transform = `scale(${entryZoom(c.parentElement.getBoundingClientRect().left, innerWidth).toFixed(3)})`;
      }
    }
  }

  layout();
  addEventListener("resize", layout);
  addEventListener("load", layout);
  document.fonts?.ready.then(() => alive && layout());
  if (!reduced) raf = requestAnimationFrame(frame);
  return {
    stop() {
      alive = false; cancelAnimationFrame(raf);
      removeEventListener("resize", layout); removeEventListener("load", layout);
    },
  };
}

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

// ขอ WebGL2 แล้วดูว่าเป็น GPU ซอฟต์แวร์ไหม (ธงทดสอบ __HOME_TEST__ ตั้งจากสคริปต์เท่านั้น = ยอมรับซอฟต์แวร์)
function getGl(canvas) {
  let gl = null;
  try { gl = canvas.getContext("webgl2", { antialias: true, alpha: false, depth: true, stencil: false, preserveDrawingBuffer: true }); } catch { gl = null; }
  let software = false;
  if (gl) {
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    software = isSoftwareGpu(name) && globalThis.__HOME_TEST__ !== true;
  }
  return { gl, software };
}

// คืน null เมื่อใช้ 3 มิติไม่ได้ (ผู้เรียกวาดภาพ 2D แทน); onLost = GPU หลุดกลางทาง
export function startJourney(section, { reduced = false, onLost } = {}) {
  const canvas = document.createElement("canvas");
  const { gl, software } = getGl(canvas);
  if (!canUse3d({ webgl2: !!gl, software })) { gl?.getExtension("WEBGL_lose_context")?.loseContext(); return null; }

  const tier = stripTier({ width: innerWidth, cores: navigator.hardwareConcurrency || 4 });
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
    let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    let tz = ""; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch { tz = ""; }
    const home = guessHome(tz, new Date().getTimezoneOffset());
    objs = buildScenes({ THREE, dot, halo, sun: SUN.clone().normalize(), rnd, home, lite: tier.lite });
  } catch {
    renderer?.dispose();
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
  if (!steps.length) { renderer.dispose(); return null; }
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
  function frame(now) {
    if (!alive) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - prev) / 1000); prev = now;
    if (document.hidden) return;
    const W = innerWidth, H = innerHeight, sr = section.getBoundingClientRect();
    if (sr.bottom < 0 || sr.top > H) return;                           // ส่วนนี้พ้นจอ = ไม่ทำอะไร
    mx = follow(mx, tx, dt, 3.6); my = follow(my, ty, dt, 3.6);
    const t = now / 1000;
    for (const s of steps) {
      const r = s.orb.getBoundingClientRect();
      const m = r.width * 0.4;
      const vis = r.right > -m && r.left < W + m && r.bottom > -m && r.top < H + m;
      if (!vis) { for (const x of s.lbs) x.el.style.opacity = 0; continue; }
      draw(s, t, wide() ? entryZoom(r.left, W) : entryZoom(r.top, H), mx, my);
    }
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
  }, { rootMargin: "100%" });
  io.observe(section);

  function stop() {
    alive = false; cancelAnimationFrame(raf); io.disconnect();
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

  layout();
  addEventListener("resize", onResize);
  canvas.addEventListener("webglcontextlost", onCtxLost);
  if (reduced) still();
  else { addEventListener("pointermove", onMove); raf = requestAnimationFrame(frame); }

  return { stop() { stop(); renderer.dispose(); } };
}
