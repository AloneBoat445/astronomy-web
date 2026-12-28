// วาดหลุมดำแบบ real-time ด้วย WebGL2
import frag from "../shaders/blackhole.frag.glsl?raw";
import { chooseQuality, isSoftwareGpu, adjustQuality, shouldAnimate, nextAction } from "../lib/quality.js";

const VERT = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

function compile(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(s);
    gl.deleteShader(s);
    throw new Error(log || "shader compile failed");
  }
  return s;
}

function detectQuality() {
  const reduced = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  return chooseQuality({
    width: globalThis.innerWidth || 0,
    dpr: globalThis.devicePixelRatio || 1,
    cores: globalThis.navigator?.hardwareConcurrency || 4,
    reducedMotion: reduced,
  });
}

// คืน { destroy } หรือ null ถ้าเครื่องไม่รองรับ WebGL2
// opts.onLost: เรียกเมื่อ GPU context หลุด (ให้หน้าเว็บโชว์ภาพสำรอง)
export function initBlackHole(canvas, opts = {}) {
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
  if (!gl) return null;

  // GPU แบบซอฟต์แวร์จะทำให้หน้าเว็บค้าง -> ไม่เริ่ม (ใช้ภาพนิ่งแทน)
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const gpu = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  if (!opts.quality && isSoftwareGpu(gpu)) return null;

  let q = opts.quality || detectQuality();
  let prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, frag));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error("link failed");
  } catch (err) {
    console.warn("black hole disabled:", err.message);
    return null;
  }

  // สามเหลี่ยมใหญ่ 1 ชิ้นคลุมทั้งจอ
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "aPos");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  gl.useProgram(prog);

  const u = {
    res: gl.getUniformLocation(prog, "uRes"),
    time: gl.getUniformLocation(prog, "uTime"),
    steps: gl.getUniformLocation(prog, "uSteps"),
    mouse: gl.getUniformLocation(prog, "uMouse"),
    shift: gl.getUniformLocation(prog, "uShift"),
    lens: gl.getUniformLocation(prog, "uLens"),
  };
  gl.uniform1i(u.steps, q.steps);

  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  // เลนส์ที่เมาส์ (พิกเซล canvas) + ความแรงที่ค่อย ๆ ขึ้น/ลง
  const lens = { x: 0, y: 0, k: 0, tk: 0 };
  let raf = 0;
  let alive = true;
  const start = performance.now() - (opts.startTime ?? 40) * 1000;

  function resize() {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    canvas.width = Math.max(1, Math.round(w * q.scale));
    canvas.height = Math.max(1, Math.round(h * q.scale));
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(u.res, canvas.width, canvas.height);
    // จอกว้าง: เลื่อนหลุมดำไปขวา / จอแนวตั้ง: เลื่อนขึ้นบน ให้มีที่ว่างสำหรับข้อความ
    const ratio = w / h;
    gl.uniform2f(u.shift, ratio > 1.3 ? 0.32 : 0.0, ratio < 0.8 ? 0.5 : 0.0);
  }

  function draw(now) {
    mouse.x += (mouse.tx - mouse.x) * 0.04;
    mouse.y += (mouse.ty - mouse.y) * 0.04;
    gl.uniform1f(u.time, (now - start) / 1000);
    gl.uniform2f(u.mouse, mouse.x, mouse.y);
    lens.k += (lens.tk - lens.k) * 0.08;
    gl.uniform3f(u.lens, lens.x, lens.y, lens.k);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // วัดเวลาต่อเฟรม 30 เฟรม ถ้าช้าให้ลดคุณภาพ
  let lastNow = 0, sum = 0, count = 0;
  function monitor(now) {
    if (lastNow) { sum += now - lastNow; count++; }
    lastNow = now;
    if (count < 30) return;
    const next = adjustQuality(q, sum / count);
    sum = 0; count = 0; lastNow = 0;
    const action = nextAction(q, next);
    if (action === "keep") return;
    if (action === "fallback") {
      // เครื่องช้าเกินไป: หยุดและกลับไปใช้ภาพนิ่ง (ไม่ปล่อยจอดำหรือภาพแตก)
      alive = false;
      cancelAnimationFrame(raf);
      opts.onLost?.();
      return;
    }
    q = next;
    gl.uniform1i(u.steps, q.steps);
    resize();
  }

  let onScreen = true; // hero อยู่บนจอหรือไม่
  const running = () => shouldAnimate({ animate: q.animate, tabHidden: document.hidden, onScreen });

  function loop(now) {
    if (!alive) return;
    draw(now);
    monitor(now);
    if (!alive || !running()) return;
    raf = requestAnimationFrame(loop);
  }

  function play() {
    cancelAnimationFrame(raf);
    if (!alive) return;
    lastNow = 0; sum = 0; count = 0;
    if (running()) raf = requestAnimationFrame(loop);
    else draw(performance.now());
  }

  // เลื่อนจอผ่าน hero ไปแล้ว = หยุดวาด (ประหยัดแบตมือถือ)
  const io = "IntersectionObserver" in globalThis
    ? new IntersectionObserver(([e]) => {
        const was = onScreen;
        onScreen = e.isIntersecting;
        if (onScreen && !was) play();
        if (!onScreen) cancelAnimationFrame(raf);
      })
    : null;
  io?.observe(canvas);

  const onMove = (e) => {
    mouse.tx = (e.clientX / innerWidth) * 2 - 1;
    mouse.ty = -((e.clientY / innerHeight) * 2 - 1);
    // เมาส์อยู่บน canvas ไหม → เปิดเลนส์ (นิ้ว: เฉพาะตอนลากอยู่)
    const b = canvas.getBoundingClientRect();
    const inside = e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom;
    lens.tk = inside && q.animate ? 1 : 0;
    if (inside) {
      lens.x = ((e.clientX - b.left) / b.width) * canvas.width;
      lens.y = (1 - (e.clientY - b.top) / b.height) * canvas.height;
    }
  };
  const onLift = (e) => { if (e.pointerType !== "mouse") lens.tk = 0; }; // ยกนิ้ว = ปิดเลนส์
  const onVis = () => (document.hidden ? cancelAnimationFrame(raf) : play());
  const onResize = () => { if (alive) { resize(); play(); } };
  const onLost = (e) => {
    e.preventDefault();
    alive = false;
    cancelAnimationFrame(raf);
    opts.onLost?.();
  };

  resize();
  play();
  addEventListener("resize", onResize);
  addEventListener("pointermove", onMove);
  addEventListener("pointerup", onLift);
  addEventListener("pointercancel", onLift);
  document.addEventListener("visibilitychange", onVis);
  canvas.addEventListener("webglcontextlost", onLost);

  return {
    destroy() {
      alive = false;
      cancelAnimationFrame(raf);
      io?.disconnect();
      removeEventListener("resize", onResize);
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerup", onLift);
      removeEventListener("pointercancel", onLift);
      document.removeEventListener("visibilitychange", onVis);
      canvas.removeEventListener("webglcontextlost", onLost);
    },
  };
}
