// Media renderer for Astronomy Web illustrations (own work).
// Each mode exposes drawAt(t) so frames can be captured deterministically.
import frag from "../../src/shaders/blackhole.frag.glsl";

const W = +(new URLSearchParams(location.search).get('w') || 640), H = Math.round(W * 9 / 16);
const mode = new URLSearchParams(location.search).get("m");
const c = document.getElementById("c");
c.width = W; c.height = H;

// deterministic random
function rng(seed) { return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296); }

function starfield(ctx, seed, n, drift = 0, t = 0) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const x = (r() * W + drift * t * (0.3 + r())) % W;
    const y = r() * H;
    const b = r();
    ctx.fillStyle = `rgba(${200 + b * 55},${210 + b * 45},255,${0.25 + b * 0.75})`;
    ctx.fillRect(x, y, b > 0.92 ? 2 : 1, b > 0.92 ? 2 : 1);
  }
}

const modes = {};

// 1) black hole: same shader as the hero
modes.blackhole = () => {
  const gl = c.getContext("webgl2");
  const vs = gl.createShader(gl.VERTEX_SHADER);
  gl.shaderSource(vs, "#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0,1);}");
  gl.compileShader(vs);
  const fs = gl.createShader(gl.FRAGMENT_SHADER);
  gl.shaderSource(fs, frag); gl.compileShader(fs);
  const pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr); gl.useProgram(pr);
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.viewport(0, 0, W, H);
  gl.uniform2f(gl.getUniformLocation(pr, "uRes"), W, H);
  gl.uniform1i(gl.getUniformLocation(pr, "uSteps"), 300);
  gl.uniform2f(gl.getUniformLocation(pr, "uShift"), 0, 0);
  gl.uniform2f(gl.getUniformLocation(pr, "uMouse"), 0, 0);
  const ut = gl.getUniformLocation(pr, "uTime");
  return (t) => { gl.uniform1f(ut, 60 + t); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish(); };
};

// 2) 'Oumuamua: elongated tumbling body lit by a distant Sun
modes.oumuamua = () => {
  const ctx = c.getContext("2d");
  const r = rng(7);
  const bumps = Array.from({ length: 48 }, () => 0.82 + r() * 0.3);
  return (t) => {
    ctx.fillStyle = "#03040a"; ctx.fillRect(0, 0, W, H);
    starfield(ctx, 11, 260, -12, t);
    const sun = ctx.createRadialGradient(-40, -40, 0, -40, -40, 320);
    sun.addColorStop(0, "rgba(255,214,150,.55)"); sun.addColorStop(1, "rgba(255,214,150,0)");
    ctx.fillStyle = sun; ctx.fillRect(0, 0, W, H);
    // tumbling: rotation + apparent length change (spin around a non-principal axis)
    const ang = t * 0.9 + 0.4;
    const foreshort = 0.55 + 0.45 * Math.abs(Math.cos(t * 0.55));
    ctx.save();
    ctx.translate(W / 2 + Math.sin(t * 0.3) * 20, H / 2);
    ctx.rotate(ang);
    const L = 210 * foreshort, Wd = 34;
    ctx.beginPath();
    bumps.forEach((k, i) => {
      const a = (i / bumps.length) * Math.PI * 2;
      const x = Math.cos(a) * L * (0.9 + 0.1 * k);
      const y = Math.sin(a) * Wd * k;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    });
    ctx.closePath();
    const lx = Math.cos(-ang - 2.3), ly = Math.sin(-ang - 2.3);
    const g = ctx.createLinearGradient(lx * L, ly * Wd * 2, -lx * L, -ly * Wd * 2);
    g.addColorStop(0, "#c9a98c"); g.addColorStop(0.45, "#5b4638"); g.addColorStop(1, "#120d0b");
    ctx.fillStyle = g; ctx.fill();
    ctx.restore();
    ctx.fillStyle = "rgba(232,234,246,.8)"; ctx.font = "13px sans-serif";
    ctx.fillText("Illustration · shape and colour are estimates", 16, H - 16);
  };
};

// 3) interstellar comet on a hyperbolic path past the Sun (3I/ATLAS story)
modes.comet = () => {
  const ctx = c.getContext("2d");
  const cx = W * 0.42, cy = H * 0.5;
  // hyperbola r = p / (1 + e cos f)
  const e = 6.1, p = 120;
  const fmax = Math.acos(-1 / e) * 0.93;
  const pos = (f) => { const rr = p / (1 + e * Math.cos(f)); return [cx + rr * Math.cos(f) * 1.0, cy - rr * Math.sin(f)]; };
  return (t) => {
    ctx.fillStyle = "#03040a"; ctx.fillRect(0, 0, W, H);
    starfield(ctx, 21, 220);
    // planet orbits
    ctx.strokeStyle = "rgba(140,150,255,.25)"; ctx.lineWidth = 1;
    [26, 40, 55, 84].forEach((R) => { ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.stroke(); });
    // path
    ctx.strokeStyle = "rgba(56,189,248,.5)"; ctx.setLineDash([4, 5]); ctx.beginPath();
    for (let f = -fmax; f <= fmax; f += 0.01) { const [x, y] = pos(f); f === -fmax ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
    ctx.stroke(); ctx.setLineDash([]);
    // sun
    const sg = ctx.createRadialGradient(cx, cy, 0, cx, cy, 30);
    sg.addColorStop(0, "#fff7e0"); sg.addColorStop(0.3, "#ffc15e"); sg.addColorStop(1, "rgba(255,150,40,0)");
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(cx, cy, 30, 0, 7); ctx.fill();
    // comet: speed up near the Sun
    const u = (t % 6) / 6; const s = Math.sinh((u - 0.5) * 3) / Math.sinh(1.5);
    const f = s * fmax;
    const [x, y] = pos(f);
    const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy);
    const tail = Math.min(90, 4000 / d);
    const tg = ctx.createLinearGradient(x, y, x + dx / d * tail, y + dy / d * tail);
    tg.addColorStop(0, "rgba(160,220,255,.8)"); tg.addColorStop(1, "rgba(160,220,255,0)");
    ctx.strokeStyle = tg; ctx.lineWidth = 5; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + dx / d * tail, y + dy / d * tail); ctx.stroke();
    const cg = ctx.createRadialGradient(x, y, 0, x, y, 9);
    cg.addColorStop(0, "#ffffff"); cg.addColorStop(1, "rgba(150,210,255,0)");
    ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.fill();
    ctx.fillStyle = "rgba(232,234,246,.85)"; ctx.font = "13px sans-serif";
    ctx.fillText("Sun", cx - 11, cy + 46);
    ctx.fillText("Unbound (hyperbolic) path · not to scale", 16, H - 16);
  };
};

// 4) Laniakea: river-like network of golden flow lines draining into one basin
modes.laniakea = () => {
  const ctx = c.getContext("2d");
  const r = rng(2014);
  const root = { x: W * 0.42, y: H * 0.52 };

  // build a branching tree outward from the basin (like a river delta seen backwards)
  function grow(from, ang, len, depth, out) {
    const bend = (r() - 0.35) * 0.9; // curl mostly one way, like a vortex
    const mid = { x: from.x + Math.cos(ang + bend * 0.5) * len * 0.5, y: from.y + Math.sin(ang + bend * 0.5) * len * 0.5 };
    const end = { x: from.x + Math.cos(ang + bend) * len, y: from.y + Math.sin(ang + bend) * len };
    const node = { pts: [mid, end], kids: [] };
    out.push(node);
    if (depth > 0) {
      const n = 2 + (r() < 0.45 ? 1 : 0);
      for (let i = 0; i < n; i++) {
        const a = ang + bend + (i - (n - 1) / 2) * (0.55 + r() * 0.3);
        node.kids.push(grow(end, a, len * (0.58 + r() * 0.18), depth - 1, []));
      }
    }
    return node;
  }
  // main arms fan out (mostly to the right/up/down, like the famous map)
  const armSpec = [[-2.75, 1.25], [-2.2, 0.8], [-1.45, 1.1], [-0.6, 0.7], [0.25, 0.95], [1.05, 1.3], [1.75, 0.75], [2.45, 1.05]];
  const arms = armSpec.map(([a, k]) => grow(root, a + (r() - 0.5) * 0.25, W * 0.12 * k, k > 1 ? 3 : 2, []));

  // collect leaf→root paths
  const paths = [];
  function walk(node, trail) {
    const t = trail.concat(node.pts);
    if (!node.kids.length) paths.push([root, ...t].reverse());
    node.kids.forEach((k) => walk(k, t));
  }
  arms.forEach((a) => walk(a, []));

  // smooth a polyline with Catmull-Rom
  function smooth(pts, per = 14) {
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      for (let k = 0; k < per; k++) {
        const t = k / per, t2 = t * t, t3 = t2 * t;
        out.push({
          x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
          y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
        });
      }
    }
    out.push(pts[pts.length - 1]);
    return out;
  }

  // many fine strands per path: spread wide at the tips, bundled tight near the basin
  const strands = [];
  for (const p of paths) {
    const base = smooth(p);
    for (let s = 0; s < 34; s++) {
      const amp = 3 + r() * 26, ph = r() * 6.28, fr = 0.3 + r() * 0.9;
      const pts = base.map((q, i) => {
        const u = i / (base.length - 1); // 0 = tip, 1 = basin
        const spread = Math.pow(1 - u, 1.6) * amp;
        const prev = base[Math.max(0, i - 1)], next = base[Math.min(base.length - 1, i + 1)];
        let nx = -(next.y - prev.y), ny = next.x - prev.x; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
        const off = spread * Math.sin(ph + u * fr * 6);
        return { x: q.x + nx * off, y: q.y + ny * off };
      });
      strands.push({ pts, a: 0.018 + r() * 0.04, pulse: r() });
    }
  }
  // a smaller blue basin on the right: neighbours flowing elsewhere
  const blue = [];
  const broot = { x: W * 1.08, y: H * 0.18 };
  for (let i = 0; i < 160; i++) {
    const sy = r() * H, sx = W * (0.62 + r() * 0.38);
    const pts = [];
    for (let k = 0; k <= 40; k++) {
      const u = k / 40;
      pts.push({ x: sx + (broot.x - sx) * u + Math.sin(u * 3 + i) * 14 * (1 - u), y: sy + (broot.y - sy) * u * u });
    }
    blue.push(pts);
  }
  // galaxies sprinkled along the strands
  const gal = [];
  for (let i = 0; i < 1400; i++) {
    const st = strands[Math.floor(r() * strands.length)].pts;
    const q = st[Math.floor(r() * st.length)];
    gal.push({ x: q.x + (r() - 0.5) * 18, y: q.y + (r() - 0.5) * 18, b: r() });
  }
  const you = strands[Math.floor(strands.length * 0.37)].pts;
  const youPt = you[Math.floor(you.length * 0.55)];

  return (t) => {
    ctx.globalCompositeOperation = "source-over";
    const bg = ctx.createRadialGradient(root.x, root.y, 0, root.x, root.y, W * 0.75);
    bg.addColorStop(0, "#2a1a08"); bg.addColorStop(0.5, "#0b0816"); bg.addColorStop(1, "#04040c");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    starfield(ctx, 99, 600);

    // gentle camera drift around the basin
    ctx.save();
    const rot = Math.sin(t * 0.35) * 0.03, z = 1.0 + 0.015 * Math.sin(t * 0.25);
    ctx.translate(root.x, root.y); ctx.rotate(rot); ctx.scale(z, z); ctx.translate(-root.x, -root.y);

    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";
    ctx.lineWidth = 1;
    for (const pts of blue) {
      ctx.strokeStyle = "rgba(90,150,255,0.11)";
      ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke();
    }
    // soft golden haze under the strands
    ctx.lineWidth = 7;
    for (let i = 0; i < strands.length; i += 2) {
      const s = strands[i];
      ctx.strokeStyle = "rgba(255,150,50,0.006)";
      ctx.beginPath(); s.pts.forEach((p, j) => (j ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke();
    }
    ctx.lineWidth = 1;
    for (const s of strands) {
      ctx.strokeStyle = `rgba(255,172,70,${s.a})`;
      ctx.beginPath(); s.pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke();
    }
    // pulses of light travelling down the streams toward the basin
    ctx.lineWidth = 1.6;
    for (let i = 0; i < strands.length; i += 3) {
      const s = strands[i], n = s.pts.length;
      const u = ((t / 8) + s.pulse) % 1;
      const k = Math.floor(u * (n - 8));
      ctx.strokeStyle = "rgba(255,225,170,0.35)";
      ctx.beginPath(); ctx.moveTo(s.pts[k].x, s.pts[k].y);
      for (let j = 1; j < 8; j++) ctx.lineTo(s.pts[k + j].x, s.pts[k + j].y);
      ctx.stroke();
    }
    for (const g of gal) {
      ctx.fillStyle = `rgba(255,${225 + g.b * 30},${200 + g.b * 55},${0.15 + g.b * 0.5})`;
      ctx.fillRect(g.x, g.y, g.b > 0.9 ? 2 : 1.2, g.b > 0.9 ? 2 : 1.2);
    }
    const core = ctx.createRadialGradient(root.x, root.y, 0, root.x, root.y, 90);
    core.addColorStop(0, "rgba(255,240,210,.9)"); core.addColorStop(0.25, "rgba(255,190,90,.35)"); core.addColorStop(1, "rgba(255,160,60,0)");
    ctx.fillStyle = core; ctx.beginPath(); ctx.arc(root.x, root.y, 90, 0, 7); ctx.fill();
    ctx.restore();

    ctx.globalCompositeOperation = "source-over";
    // you are here
    ctx.save();
    ctx.translate(root.x, root.y); ctx.rotate(rot); ctx.scale(z, z); ctx.translate(-root.x, -root.y);
    ctx.fillStyle = "#ff3b3b"; ctx.beginPath(); ctx.arc(youPt.x, youPt.y, 5, 0, 7); ctx.fill();
    ctx.strokeStyle = "rgba(255,80,80,.6)"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(youPt.x, youPt.y, 9 + 3 * Math.sin(t * 3), 0, 7); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = "rgba(232,234,246,.9)"; ctx.font = "15px sans-serif";
    ctx.fillText("● Milky Way (you are here)", 20, 30);
    ctx.fillStyle = "rgba(232,234,246,.7)"; ctx.font = "13px sans-serif";
    ctx.fillText("Galaxy motions draining into one basin · artist's illustration", 20, H - 20);
  };
};

// 5) wormhole embedding diagram (rotating wireframe throat)
modes.wormhole = () => {
  const ctx = c.getContext("2d");
  return (t) => {
    ctx.fillStyle = "#04050d"; ctx.fillRect(0, 0, W, H);
    starfield(ctx, 31, 200);
    const rot = t * 0.5, tilt = 0.42;
    const proj = (x, y, z) => {
      const X = x * Math.cos(rot) - z * Math.sin(rot);
      const Z = x * Math.sin(rot) + z * Math.cos(rot);
      const Y = y * Math.cos(tilt) - Z * Math.sin(tilt);
      return [W / 2 + X * 1.0, H / 2 + Y * 1.0];
    };
    const b = 26; // throat radius
    // surface of revolution: radius rho(z) = b*cosh(z/b) (catenoid), z in [-1.6b*.., ..]
    ctx.lineWidth = 1;
    for (let i = 0; i < 26; i++) {
      const z = -110 + (220 * i) / 25;
      const rho = Math.min(240, b * Math.cosh(z / (b * 1.1)));
      ctx.strokeStyle = `rgba(${z < 0 ? "124,108,255" : "56,189,248"},${0.35 + 0.4 * (1 - Math.abs(z) / 110)})`;
      ctx.beginPath();
      for (let a = 0; a <= 64; a++) {
        const th = (a / 64) * Math.PI * 2;
        const [x, y] = proj(rho * Math.cos(th), z, rho * Math.sin(th));
        a ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
    for (let a = 0; a < 24; a++) {
      const th = (a / 24) * Math.PI * 2;
      ctx.strokeStyle = "rgba(200,205,255,.22)"; ctx.beginPath();
      for (let i = 0; i <= 50; i++) {
        const z = -110 + (220 * i) / 50;
        const rho = Math.min(240, b * Math.cosh(z / (b * 1.1)));
        const [x, y] = proj(rho * Math.cos(th), z, rho * Math.sin(th));
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(232,234,246,.85)"; ctx.font = "13px sans-serif";
    ctx.fillText("Embedding diagram of a wormhole throat · hypothetical", 16, H - 16);
  };
};

// 6) survey telescope finds moving asteroids among fixed stars
modes.survey = () => {
  const ctx = c.getContext("2d");
  const r = rng(9);
  const ast = Array.from({ length: 70 }, () => ({ x: r() * W, y: r() * H, vx: 4 + r() * 10, vy: -2 + r() * 4, neo: r() > 0.94 }));
  return (t) => {
    ctx.fillStyle = "#030409"; ctx.fillRect(0, 0, W, H);
    starfield(ctx, 41, 520);
    for (const a of ast) {
      const x = (a.x + a.vx * t) % W, y = (a.y + a.vy * t + H) % H;
      ctx.strokeStyle = a.neo ? "rgba(255,120,90,.95)" : "rgba(124,220,255,.85)";
      ctx.lineWidth = a.neo ? 2 : 1.4;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - a.vx * 0.9, y - a.vy * 0.9); ctx.stroke();
    }
    // scan line sweep
    const sx = ((t / 6) * (W + 200)) % (W + 200) - 100;
    const g = ctx.createLinearGradient(sx - 80, 0, sx, 0);
    g.addColorStop(0, "rgba(124,108,255,0)"); g.addColorStop(1, "rgba(124,108,255,.22)");
    ctx.fillStyle = g; ctx.fillRect(sx - 80, 0, 80, H);
    ctx.fillStyle = "rgba(232,234,246,.85)"; ctx.font = "13px sans-serif";
    ctx.fillText("Moving dots = asteroids · red = near-Earth · illustration", 16, H - 16);
  };
};


// ---- stills for the Scale of the Universe page ----
function glowDot(ctx, x, y, r, col) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, col); g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
}
function webNodes(seed, n) {
  const r = rng(seed);
  return Array.from({ length: n }, () => ({ x: r() * W, y: r() * H, m: r() }));
}
modes.observable = () => {
  const ctx = c.getContext("2d");
  return () => {
    ctx.fillStyle = "#020309"; ctx.fillRect(0, 0, W, H);
    const r = rng(77);
    for (let i = 0; i < 1600; i++) {
      const a = r() * 6.283, d = Math.sqrt(r()) * 165;
      const x = W / 2 + Math.cos(a) * d * 1.0, y = H / 2 + Math.sin(a) * d;
      const b = r();
      ctx.fillStyle = `rgba(${170 + b * 85},${160 + b * 70},${220 + b * 35},${0.25 + b * 0.6})`;
      ctx.fillRect(x, y, b > 0.95 ? 2 : 1, b > 0.95 ? 2 : 1);
    }
    ctx.strokeStyle = "rgba(124,108,255,.55)"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(W / 2, H / 2, 168, 0, 7); ctx.stroke();
    glowDot(ctx, W / 2, H / 2, 8, "rgba(56,189,248,1)");
  };
};
modes.web = () => {
  const ctx = c.getContext("2d");
  return () => {
    ctx.fillStyle = "#03020b"; ctx.fillRect(0, 0, W, H);
    const nodes = webNodes(3, 46);
    ctx.lineCap = "round";
    for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i], b = nodes[j], d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d < 120) {
        ctx.strokeStyle = `rgba(170,110,255,${0.5 * (1 - d / 120)})`; ctx.lineWidth = 1 + 2 * (1 - d / 120);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
    }
    nodes.forEach((n) => glowDot(ctx, n.x, n.y, 6 + n.m * 14, "rgba(255,200,240,.9)"));
  };
};
modes.voids = () => {
  const ctx = c.getContext("2d");
  return () => {
    ctx.fillStyle = "#03020b"; ctx.fillRect(0, 0, W, H);
    const r = rng(12); const holes = [[200, 170, 110], [470, 150, 90], [380, 300, 60]];
    for (let i = 0; i < 2600; i++) {
      const x = r() * W, y = r() * H;
      const inside = holes.some(([hx, hy, hr]) => Math.hypot(x - hx, y - hy) < hr * (0.8 + r() * 0.3));
      if (inside && r() > 0.03) continue;
      ctx.fillStyle = `rgba(190,150,255,${0.2 + r() * 0.6})`; ctx.fillRect(x, y, 1.5, 1.5);
    }
    ctx.strokeStyle = "rgba(56,189,248,.4)"; ctx.setLineDash([4, 6]);
    holes.forEach(([hx, hy, hr]) => { ctx.beginPath(); ctx.arc(hx, hy, hr * 0.85, 0, 7); ctx.stroke(); });
  };
};
modes.cluster = () => {
  const ctx = c.getContext("2d");
  return () => {
    ctx.fillStyle = "#03040a"; ctx.fillRect(0, 0, W, H);
    starfield(ctx, 8, 200);
    glowDot(ctx, W * 0.45, H * 0.5, 170, "rgba(255,210,150,.18)");
    const r = rng(19);
    for (let i = 0; i < 160; i++) {
      const a = r() * 6.283, d = Math.pow(r(), 1.8) * 190;
      const x = W * 0.45 + Math.cos(a) * d * 1.3, y = H * 0.5 + Math.sin(a) * d * 0.8;
      const s = 1.5 + r() * 4;
      ctx.save(); ctx.translate(x, y); ctx.rotate(r() * 3); ctx.scale(1, 0.4 + r() * 0.6);
      glowDot(ctx, 0, 0, s * 2.2, r() > 0.5 ? "rgba(255,230,190,.95)" : "rgba(200,215,255,.9)");
      ctx.restore();
    }
    glowDot(ctx, W * 0.45, H * 0.5, 16, "rgba(255,240,210,1)");
  };
};
modes.milkyway = () => {
  const ctx = c.getContext("2d");
  return () => {
    ctx.fillStyle = "#03040a"; ctx.fillRect(0, 0, W, H);
    const r = rng(23); const cx = W / 2, cy = H / 2;
    for (let i = 0; i < 9000; i++) {
      const arm = Math.floor(r() * 2), t = r() * 5.5;
      const a = t + arm * Math.PI + (r() - 0.5) * 0.55;
      const d = 14 + t * 26 + (r() - 0.5) * 18;
      const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * 0.55;
      const b = r();
      ctx.fillStyle = b > 0.7 ? `rgba(160,190,255,${0.5 * b})` : `rgba(255,210,170,${0.4 * b})`;
      ctx.fillRect(x, y, 1, 1);
    }
    glowDot(ctx, cx, cy, 46, "rgba(255,220,170,.9)");
    // you are here
    const sx = cx + Math.cos(2.2) * 100, sy = cy + Math.sin(2.2) * 100 * 0.55;
    ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(sx, sy, 7, 0, 7); ctx.stroke();
    ctx.fillStyle = "#e8eaf6"; ctx.font = "13px sans-serif"; ctx.fillText("Sun", sx + 11, sy + 4);
  };
};

window.drawAt = modes[mode]();
window.drawAt(0);
document.title = "ready";
