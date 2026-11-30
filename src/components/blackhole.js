// วาดหลุมดำแบบ real-time ด้วย WebGL2
import frag from "../shaders/blackhole.frag.glsl?raw";
import { chooseQuality } from "../lib/quality.js";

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
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false });
  if (!gl) return null;

  const q = opts.quality || detectQuality();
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
  };
  gl.uniform1i(u.steps, q.steps);

  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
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
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function loop(now) {
    if (!alive) return;
    draw(now);
    raf = requestAnimationFrame(loop);
  }

  function play() {
    cancelAnimationFrame(raf);
    if (q.animate && !document.hidden) raf = requestAnimationFrame(loop);
    else draw(performance.now());
  }

  const onMove = (e) => {
    mouse.tx = (e.clientX / innerWidth) * 2 - 1;
    mouse.ty = -((e.clientY / innerHeight) * 2 - 1);
  };
  const onVis = () => (document.hidden ? cancelAnimationFrame(raf) : play());
  const onResize = () => { resize(); play(); };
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
  document.addEventListener("visibilitychange", onVis);
  canvas.addEventListener("webglcontextlost", onLost);

  return {
    destroy() {
      alive = false;
      cancelAnimationFrame(raf);
      removeEventListener("resize", onResize);
      removeEventListener("pointermove", onMove);
      document.removeEventListener("visibilitychange", onVis);
      canvas.removeEventListener("webglcontextlost", onLost);
    },
  };
}
