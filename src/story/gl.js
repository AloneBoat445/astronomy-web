// ตัวช่วย WebGL2 ของบทความแบบเลื่อน: วาด shader เต็มจอ 1 แผ่น
import { isSoftwareGpu } from "../lib/quality.js";

const VERT = `#version 300 es
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;

function compile(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || "shader compile failed");
  return s;
}

// คืน { gl, u, slow } หรือ null ถ้าเครื่องวาดไม่ได้ (slow = ไม่มีการ์ดจอจริง)
export function fullscreen(canvas, frag, names) {
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
  if (!gl) return null;
  try {
    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, frag));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error("link failed");
    gl.useProgram(prog);
    const u = Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(prog, n)]));
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const slow = isSoftwareGpu(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    return { gl, u, slow };
  } catch (err) {
    console.warn("story view disabled:", err.message);
    return null;
  }
}

// ปรับขนาด canvas ตามจอ คืน [กว้าง, สูง] (px)
export function fit(gl, canvas, scale) {
  const w = Math.max(1, Math.round(canvas.clientWidth * scale));
  const h = Math.max(1, Math.round(canvas.clientHeight * scale));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
    gl.viewport(0, 0, w, h);
  }
  return [w, h];
}
