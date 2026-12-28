// วาดภาพที่คนกำลังตกเห็น
import frag from "../../shaders/fall.frag.glsl?raw";
import { fullscreen, fit } from "../gl.js";
import { buildTables } from "./physics.js";

const N = 256, M = 256; // ตรงกับขนาดตารางใน shader
const TILT = 0.17; // กล้องอยู่เหนือระนาบจานเล็กน้อย (rad)
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const mix2 = (a, p, b, q) => a.map((v, i) => v * p + b[i] * q);

function texture(gl, unit, filter) {
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}

export function createFallView(canvas) {
  const names = ["uRes", "uTime", "uR", "uEdge", "uTan", "uShift", "uEr", "uF", "uRt", "uUp", "uPath", "uEnd"];
  const made = fullscreen(canvas, frag, names);
  if (!made) return null;
  const { gl, u, slow } = made;
  texture(gl, 0, gl.LINEAR);
  texture(gl, 1, gl.NEAREST);
  gl.uniform1i(u.uPath, 0);
  gl.uniform1i(u.uEnd, 1);

  const path = new Float32Array(N * M), ends = new Float32Array(M);
  let tableR = 0, edge = 0;
  // คำนวณเส้นทางแสงใหม่เมื่อระยะเปลี่ยนเท่านั้น
  function refresh(r) {
    if (tableR && Math.abs(Math.log(r / tableR)) < 0.002) return;
    tableR = r;
    edge = buildTables(r, N, M, path, ends).edge;
    gl.activeTexture(gl.TEXTURE0);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, N, M, 0, gl.RED, gl.FLOAT, path);
    gl.activeTexture(gl.TEXTURE1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, M, 1, 0, gl.RED, gl.FLOAT, ends);
  }

  // yaw/pitch = มุมที่ผู้ใช้หัน (rad), time = วินาที, scale = ความละเอียด
  function draw({ r, yaw, pitch, time, scale }) {
    const [w, h] = fit(gl, canvas, scale);
    refresh(r);
    const out = [0, Math.sin(TILT), Math.cos(TILT)]; // ทิศชี้ออกจากหลุมดำ
    const ahead = out.map((v) => -v), right = [1, 0, 0];
    const top = [0, Math.cos(TILT), -Math.sin(TILT)];
    // ในหลุมดำข้างหน้ามืดสนิท → สายตาหันไปข้าง ๆ เอง
    const facing = Math.max(0, Math.cos(yaw));
    const turn = clamp01(Math.log(1 / r) / Math.log(8));
    const look = yaw + turn * 1.45 * facing;
    const flat = mix2(ahead, Math.cos(look), right, Math.sin(look));
    const side = mix2(right, Math.cos(look), ahead, -Math.sin(look));
    const fwd = mix2(flat, Math.cos(pitch), top, Math.sin(pitch));
    const up = mix2(top, Math.cos(pitch), flat, -Math.sin(pitch));
    // มุมภาพกว้างขึ้นเมื่อเข้าใกล้
    const near = clamp01(Math.log(30 / r) / Math.log(30));
    const fov = ((58 + 42 * near) * Math.PI) / 180;
    const wide = w / h > 1.15; // จอกว้าง: หลุมดำอยู่ขวา / จอแนวตั้ง: อยู่บน
    gl.uniform2f(u.uRes, w, h);
    gl.uniform1f(u.uTime, time);
    gl.uniform1f(u.uR, r);
    gl.uniform1f(u.uEdge, edge);
    gl.uniform1f(u.uTan, Math.tan(fov / 2) * Math.max(1, (0.85 * h) / w));
    gl.uniform2f(u.uShift, wide ? 0.2 * facing * (1 - turn) : 0, wide ? 0 : 0.17);
    gl.uniform3fv(u.uEr, out);
    gl.uniform3fv(u.uF, fwd);
    gl.uniform3fv(u.uRt, side);
    gl.uniform3fv(u.uUp, up);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  return { draw, slow };
}
