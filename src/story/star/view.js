// วาดชีวิตของดาว
import frag from "../../shaders/star-life.frag.glsl?raw";
import { fullscreen, fit } from "../gl.js";
import { flash, smooth, starColor, starSize } from "./life.js";

// ตำแหน่งดาวบนจอ: จอกว้างอยู่ขวา จอแนวตั้งอยู่บน และดาวยักษ์เล็กลงให้พอดีจอแคบ
export function layout(k, s, w, h) {
  const wide = w / h > 1.15;
  const squeeze = wide ? 1 : 1 - (1 - Math.min(1, (w / h) * 1.25)) * smooth(2.3, 3, s);
  return { x: wide ? 0.27 : 0, y: wide ? 0 : 0.16, radius: starSize(k, s) * squeeze };
}

export function createStarView(canvas) {
  const made = fullscreen(canvas, frag, ["uRes", "uShift", "uTime", "uS", "uRad", "uFlash", "uCol", "uKind"]);
  if (!made) return null;
  const { gl, u, slow } = made;
  function draw({ star, s, time, scale, calm }) {
    const [w, h] = fit(gl, canvas, scale);
    const at = layout(star, s, w, h);
    gl.uniform2f(u.uRes, w, h);
    gl.uniform2f(u.uShift, at.x, at.y);
    gl.uniform1f(u.uTime, time);
    gl.uniform1f(u.uS, s);
    gl.uniform1f(u.uRad, at.radius);
    gl.uniform1f(u.uFlash, calm ? 0 : flash(star, s));
    gl.uniform3fv(u.uCol, starColor(star, s));
    gl.uniform1i(u.uKind, star.kind);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  return { draw, slow };
}
