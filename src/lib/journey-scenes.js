// ตัวสร้างวัตถุ 3 มิติของแถบเลื่อนหน้าแรก (พอร์ตจาก mockup ที่อนุมัติแล้ว)
// ไม่แตะ DOM / WebGL → รันใน node ได้ (ตัววาดและเท็กซ์เจอร์ภาพมาจาก Task 3)
import { latLonToUnit } from "./home-geo.js";

// ---------- เงาร่างคน: หน้ากากคณิตศาสตร์ในพิกัดวาด 200×400 ----------
const inEll = (x, y, cx, cy, rx, ry, rot = 0) => {
  const c = Math.cos(rot), s = Math.sin(rot), dx = x - cx, dy = y - cy;
  const u = dx * c + dy * s, v = -dx * s + dy * c;
  return (u * u) / (rx * rx) + (v * v) / (ry * ry) <= 1;
};
const inCap = (x, y, [ax, ay], [bx, by], w) => {
  const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - (ax + dx * t), y - (ay + dy * t)) <= w / 2;
};
const quad = (p0, c, p1, n = 12) => Array.from({ length: n }, (_, i) => { const t = (i + 1) / n, u = 1 - t; return [u * u * p0[0] + 2 * u * t * c[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * c[1] + t * t * p1[1]]; });
// ลำตัว: เส้นโค้งชุดเดียวกับที่ mockup วาด
const TORSO = [[64, 84], ...quad([64, 84], [100, 72], [136, 84]), ...quad([136, 84], [142, 120], [130, 150]), ...quad([130, 150], [126, 175], [131, 212]),
  [69, 212], ...quad([69, 212], [74, 175], [70, 150]), ...quad([70, 150], [58, 120], [64, 84])];
const inPoly = (x, y, P) => {
  let r = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [xi, yi] = P[i], [xj, yj] = P[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) r = !r;
  }
  return r;
};
const LIMBS = [[[66, 92], [57, 150], 19], [[57, 150], [52, 206], 15], [[134, 92], [143, 150], 19], [[143, 150], [149, 206], 15],
  [[86, 205], [84, 296], 30], [[84, 296], [84, 378], 21], [[114, 205], [116, 296], 30], [[116, 296], [117, 378], 21]];
// กรอบสี่เหลี่ยมรอบแต่ละชิ้น: นอกกรอบ = นอกชิ้นแน่นอน (ข้ามการคำนวณแพง ผลเหมือนเดิมทุกจุด)
const box = (P, r = 0) => [Math.min(...P.map((q) => q[0])) - r, Math.max(...P.map((q) => q[0])) + r, Math.min(...P.map((q) => q[1])) - r, Math.max(...P.map((q) => q[1])) + r];
const inBox = (x, y, b) => x >= b[0] && x <= b[1] && y >= b[2] && y <= b[3];
const TORSO_BOX = box(TORSO);
const LIMB_BOX = LIMBS.map(([a, b, w]) => box([a, b], w / 2));
export function figureInside(x, y) {
  return inEll(x, y, 100, 36, 21, 26) || (x >= 92 && x <= 108 && y >= 56 && y <= 80) || (inBox(x, y, TORSO_BOX) && inPoly(x, y, TORSO))
    || LIMBS.some(([a, b, w], i) => inBox(x, y, LIMB_BOX[i]) && inCap(x, y, a, b, w))
    || inEll(x, y, 51, 216, 7, 12, 0.1) || inEll(x, y, 150, 216, 7, 12, -0.1)
    || inEll(x, y, 80, 386, 15, 7) || inEll(x, y, 121, 386, 15, 7);
}

// ---------- ตัวช่วย ----------
// สุ่มแบบมีเมล็ด (Park–Miller): หน้าเว็บกับสคริปต์อบเมฆใช้ตัวเดียวกัน → ลายเดียวกัน
export const SEED = 11;
export const seeded = (s = SEED) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;

export function noiseOf(rnd) {
  const p = new Uint8Array(512), b = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [b[i], b[j]] = [b[j], b[i]]; }
  for (let i = 0; i < 512; i++) p[i] = b[i & 255];
  const f = (t) => t * t * (3 - 2 * t), h = (x, y, z) => p[p[p[x & 255] + (y & 255)] + (z & 255)] / 255;
  const l = (a, b2, t) => a + (b2 - a) * t;
  return (x, y, z) => {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = f(x - X), v = f(y - Y), w = f(z - Z);
    return l(l(l(h(X, Y, Z), h(X + 1, Y, Z), u), l(h(X, Y + 1, Z), h(X + 1, Y + 1, Z), u), v),
      l(l(h(X, Y, Z + 1), h(X + 1, Y, Z + 1), u), l(h(X, Y + 1, Z + 1), h(X + 1, Y + 1, Z + 1), u), v), w);
  };
}
const fbmOf = (n3) => (x, y, z, o = 5) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * n3(x * f, y * f, z * f); a *= 0.5; f *= 2; } return s; };

// เมฆ: ลายยืดตามแนวตะวันออก-ตะวันตก บิดเป็นวง → ความทึบ 0–205 ต่อพิกเซล (W × W/2, แถวแรก = ขั้วเหนือ เหมือนภาพ PNG)
export const CLOUD_W = 1024; // ขนาดของ public/textures/clouds.png (อบด้วย tools/renders/bake-clouds.mjs)
export function cloudMask(n3, W) {
  const fbm = fbmOf(n3), H = W / 2, a = new Uint8Array(W * H);
  for (let j = 0; j < H; j++) {
    const lat = Math.PI * (0.5 - j / H);
    for (let i = 0; i < W; i++) {
      const lon = 2 * Math.PI * i / W;
      const x = Math.cos(lat) * Math.cos(lon), y = Math.sin(lat), z = Math.cos(lat) * Math.sin(lon);
      const w = fbm(x * 1.5, y * 1.5, z * 1.5, 3) * 2.2;                       // บิดพิกัดก่อน → ลายหมุนวน
      const c = fbm(x * 3 + w, y * 7 + w, z * 3 - w, 6);
      const band = 0.75 + 0.25 * Math.cos(lat * 6);                           // เมฆหนาแน่นตามแถบละติจูด
      a[j * W + i] = 205 * Math.max(0, Math.min(1, (c * band - 0.46) * 3.2));
    }
  }
  return a;
}
const CLOUD_TINY = 128; // ไม่มีภาพอบ (เทสต์ / ก่อนโหลด): ลายเดียวกันแต่หยาบ ถูกกว่า 1024 ราว 64 เท่า

// สร้างทั้งหกขั้นในครั้งเดียว (เทสต์ / ที่ไม่ต้องแบ่งงาน)
export function buildScenes(opts) {
  const it = sceneParts(opts);
  let r;
  while (!(r = it.next()).done);
  return r.value;
}

// ทีละขั้น: หยุด (yield) หลังสร้างแต่ละขั้น → หน้าเว็บแบ่งเป็นงานสั้น ๆ ได้ (ไม่สะดุดตอนโหลด); จบ = คืนทั้งหกขั้น
export function* sceneParts({ THREE, dot, halo, sun, rnd, home, textures = {}, lite = false }) {
  const gauss = () => { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const C = (h) => new THREE.Color(h);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const n3 = noiseOf(rnd); // ใช้ rnd ก่อนทุกอย่างเสมอ (ลำดับสุ่มของวัตถุอื่นคงเดิม)
  const glowSprite = (color, size, opacity = 1) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.scale.setScalar(size); return s;
  };
  const points = (pos, col, size) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    return new THREE.Points(g, new THREE.PointsMaterial({ size, map: dot, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: false }));
  };
  const out = {};

  // ---------- 1. คน: ละอองดาวเป็นรูปร่างคน ----------
  {
    const g = new THREE.Group();
    const P = [], K = [], SD = [], DR = [];
    // พิกัดวาด → โลก (สูงราว 2 หน่วย ตรงกลางช่อง)
    const toW = (x, y) => [(x - 100) / 200, (196 - y) / 200];
    const warm = C("#fff1dc"), cool = C("#b9ccff"), amber = C("#e3a15c");
    const total = lite ? 1200 : 2400;
    let n = 0;
    while (n < total) {
      const x = rnd() * 200, y = rnd() * 400; if (!figureInside(x, y)) continue;
      const edge = !figureInside(x + 3, y) || !figureInside(x - 3, y) || !figureInside(x, y + 3) || !figureInside(x, y - 3);
      if (!edge && rnd() < 0.8) continue;                         // ขอบหนาแน่นกว่า → เห็นรูปร่างชัด
      const [wx, wy] = toW(x, y); P.push(wx, wy, gauss() * 0.04);
      const c = warm.clone().lerp(rnd() < 0.7 ? cool : amber, rnd() * 0.6), b = edge ? 0.3 + rnd() * 0.2 : 0.08 + rnd() * 0.14;
      K.push(c.r * b, c.g * b, c.b * b); SD.push(rnd()); DR.push(rnd() < 0.08 ? 1 : 0); n++;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(K, 3));
    geo.setAttribute("sd", new THREE.Float32BufferAttribute(SD, 1));
    geo.setAttribute("dr", new THREE.Float32BufferAttribute(DR, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { t: { value: 0 }, px: { value: 1 }, map: { value: dot } },
      vertexShader: `attribute float sd; attribute float dr; attribute vec3 color; uniform float t; uniform float px; varying vec3 vC; varying float vA;
      void main(){
        vec3 p = position;
        // ละอองบางส่วนลอยขึ้นจากร่างแล้วจางหาย
        float k = fract(t * (.05 + .05 * sd) + sd);
        p += dr * vec3(sin(sd * 40. + t) * .05 * k, k * .35, 0.);
        vA = mix(1., 1. - k, dr) * (.65 + .35 * sin(t * (1.5 + sd * 3.) + sd * 60.)); // วิบวับ
        vC = color;
        gl_PointSize = px * (1.2 + 1.3 * sd);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
      }`,
      fragmentShader: `uniform sampler2D map; varying vec3 vC; varying float vA; void main(){ gl_FragColor = vec4(vC * vA * texture2D(map, gl_PointCoord).a, 1.); }`,
    });
    const body = new THREE.Points(geo, mat);
    // แสงนุ่มรอบร่าง + วงบอกตำแหน่งที่เท้า
    const aura = glowSprite(0x8fb0db, 1.6, 0.06); aura.scale.set(1.0, 2.2, 1);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.215, 64), new THREE.MeshBasicMaterial({ color: 0x8fb0db, transparent: true, opacity: 0.7, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = -0.99;
    g.add(aura, body, ring);
    // ลดเป็นจุดชุด lite ตอนเฟรมช้า (ครึ่งแรกของจุดที่สุ่มได้ = สุ่มย่อยเท่า ๆ กัน)
    out.you = { g, base: 0.92, thin() { geo.setDrawRange(0, Math.min(n, 1200)); }, tick(t, px = 1) { mat.uniforms.t.value = t; mat.uniforms.px.value = px; ring.scale.setScalar(1 + 0.12 * Math.sin(t * 2)); }, labels: [] };
  }

  yield;

  // ---------- 2. โลก ----------
  {
    const g = new THREE.Group(), spin = new THREE.Group(); g.add(spin); spin.rotation.z = 0.41;
    // ก่อนมีเท็กซ์เจอร์: ทรงกลมสีน้ำเงินเข้ม (แสงฟุ้งกับบรรยากาศยังเห็น)
    const emat = new THREE.MeshPhongMaterial({ color: 0x14284a, specular: new THREE.Color(0x4a5a70), shininess: 22 });
    const earth = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 96), emat);
    // เมฆ: ภาพอบไว้ (textures.clouds / setTextures) เป็นความทึบ (alphaMap ช่องเขียว) บนสีขาว
    // ไม่มีภาพ = ลายเดียวกันขนาดจิ๋ว (DataTexture แถวแรก = ล่างสุด → กลับแถว)
    const tiny = () => {
      const W = CLOUD_TINY, H = W / 2, m = cloudMask(n3, W), d = new Uint8Array(W * H * 4);
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = 4 * ((H - 1 - j) * W + i); d[k] = d[k + 1] = d[k + 2] = m[j * W + i]; d[k + 3] = 255; }
      return new THREE.DataTexture(d, W, H, THREE.RGBAFormat);
    };
    const prep = (t) => { t.wrapS = THREE.RepeatWrapping; t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; };
    const cmat = new THREE.MeshLambertMaterial({ color: 0xffffff, alphaMap: prep(textures.clouds || tiny()), transparent: true, depthWrite: false });
    const clouds = new THREE.Mesh(new THREE.SphereGeometry(1.008, 128, 96), cmat);
    const Ld = { value: sun.clone().normalize() };
    // บรรยากาศชั้นนอก: สว่างสุดที่ขอบโลก แล้วจางเป็นศูนย์ที่ขอบนอก (ไม่มีเส้นตัด)
    const atmo = new THREE.Mesh(new THREE.SphereGeometry(1.06, 96, 64), new THREE.ShaderMaterial({
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide, uniforms: { L: Ld },
      vertexShader: `varying vec3 vN; void main(){ vN = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform vec3 L; varying vec3 vN; void main(){
      float limb = sqrt(1. - 1./(1.06*1.06));               // |n.z| ตรงขอบโลก
      float k = smoothstep(0., limb, abs(vN.z)); k = pow(k, 3.);
      float day = smoothstep(-0.25, 0.5, dot(vN, L));
      gl_FragColor = vec4(vec3(0.30,0.55,1.0) * k * day * 0.9, 1.); }`,
    }));
    // หมอกฟ้าบาง ๆ บนผิวโลกใกล้ขอบ (ฝั่งกลางวัน)
    const haze = new THREE.Mesh(new THREE.SphereGeometry(1.012, 96, 64), new THREE.ShaderMaterial({
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, uniforms: { L: Ld },
      vertexShader: `varying vec3 vN; void main(){ vN = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform vec3 L; varying vec3 vN; void main(){ float f = pow(1. - max(vN.z, 0.), 3.); float day = smoothstep(-0.2, 0.6, dot(vN, L));
      gl_FragColor = vec4(vec3(0.35,0.6,1.0) * f * day * 0.55, 1.); }`,
    }));
    spin.add(earth, clouds); g.add(haze, atmo);
    const u = latLonToUnit(home[0], home[1]);
    const you = new THREE.Object3D(); you.position.set(u.x, u.y, u.z).multiplyScalar(1.01); earth.add(you);
    const face = -Math.atan2(you.position.x, you.position.z);
    const wp = new THREE.Vector3();
    const setTextures = ({ earth: map, water, clouds: ct } = {}) => {
      if (map) { map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; emat.map = map; emat.color.set(0xffffff); }
      if (water) emat.specularMap = water;
      if (ct && ct !== cmat.alphaMap) { cmat.alphaMap.dispose(); cmat.alphaMap = prep(ct); cmat.needsUpdate = true; }
      emat.needsUpdate = true;
    };
    if (textures.earth || textures.water) setTextures({ earth: textures.earth, water: textures.water });
    out.earth = { g, base: 1.12, setTextures,
      tick(t) { earth.rotation.y = face + 0.35 + Math.sin(t * 0.12) * 0.55; clouds.rotation.y = earth.rotation.y + t * 0.008; },
      labels: [{ text: "you", at: () => { you.getWorldPosition(wp); return wp.z > g.position.z + 0.2 * g.scale.x ? wp : null; } }] };
  }

  yield;

  // ---------- 3. ระบบสุริยะ ----------
  {
    const g = new THREE.Group(), disc = new THREE.Group(); g.add(disc); disc.rotation.x = 1.12;
    disc.add(new THREE.Mesh(new THREE.SphereGeometry(0.06, 32, 24), new THREE.MeshBasicMaterial({ color: 0xffe6b8 })), glowSprite(0xffc27a, 0.55, 0.9));
    const P = [[0.16, 0xb9b2a6, 0.012], [0.24, 0xe8cfa0, 0.018], [0.32, 0x8fb0db, 0.02], [0.4, 0xd97a55, 0.015], [0.6, 0xd9b48a, 0.045], [0.75, 0xe3cc96, 0.038], [0.88, 0x9fd0db, 0.028], [1.0, 0x6f8fe0, 0.027]];
    const planets = [];
    P.forEach(([r, col, s], i) => {
      const pts = []; for (let k = 0; k <= 128; k++) { const a = k / 128 * Math.PI * 2; pts.push(V(Math.cos(a) * r, Math.sin(a) * r, 0)); }
      disc.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x3a4150 })));
      const m = new THREE.Mesh(new THREE.SphereGeometry(s, 16, 12), new THREE.MeshStandardMaterial({ color: col, roughness: 0.8, emissive: col, emissiveIntensity: 0.25 }));
      if (i === 5) { const ring = new THREE.Mesh(new THREE.RingGeometry(s * 1.4, s * 2.2, 32), new THREE.MeshBasicMaterial({ color: 0xcdb98c, transparent: true, opacity: 0.6, side: THREE.DoubleSide })); ring.rotation.x = 0.4; m.add(ring); }
      disc.add(m); planets.push({ m, r, w: 0.9 / Math.pow(r, 1.5), a0: rnd() * 6.28 });
    });
    { const pos = [], col = []; for (let i = 0; i < 1500; i++) { const a = rnd() * 6.28, r = 0.48 + gauss() * 0.025; pos.push(Math.cos(a) * r, Math.sin(a) * r, gauss() * 0.01); const b = 0.25 + rnd() * 0.3; col.push(b, b * 0.92, b * 0.8); } disc.add(points(pos, col, 1.6)); }
    const wp = new THREE.Vector3();
    out.solar = { g, base: 1.05, tick(t) { planets.forEach((p) => { const a = p.a0 + t * p.w * 0.25; p.m.position.set(Math.cos(a) * p.r, Math.sin(a) * p.r, 0); }); disc.rotation.z = t * 0.01; },
      labels: [{ text: "Earth", at: () => planets[2].m.getWorldPosition(wp) }] };
  }

  yield;

  // ---------- 4. Proxima Centauri ----------
  {
    const g = new THREE.Group();
    const star = new THREE.Mesh(new THREE.SphereGeometry(0.62, 96, 64), new THREE.ShaderMaterial({
      uniforms: { t: { value: 0 } },
      vertexShader: `varying vec3 vP; varying vec3 vN; void main(){ vP = position; vN = normalize(normalMatrix*normal); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `
      uniform float t; varying vec3 vP; varying vec3 vN;
      float h(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5453); }
      float n(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
      float fbm(vec3 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*n(p); p*=2.03; a*=.5; } return s; }
      void main(){
        vec3 p = normalize(vP);
        float g = fbm(p*7. + vec3(0., t*.05, t*.03));
        float spot = smoothstep(.62,.72, fbm(p*2.2 + 9.));
        float limb = pow(max(vN.z, 0.), .45);
        vec3 c = mix(vec3(.55,.12,.03), vec3(1.,.42,.14), g);
        c = mix(c, vec3(.32,.06,.02), spot*.7);
        c = pow(c * (.35 + .9*limb), vec3(2.2)) * 1.6; gl_FragColor = vec4(c, 1.);
      }`,
    }));
    g.add(glowSprite(0xff5a20, 2.0, 0.35), star);
    const orbit = new THREE.Group(); orbit.rotation.x = 1.25; orbit.rotation.y = -0.25; g.add(orbit);
    { const pts = []; for (let k = 0; k <= 160; k++) { const a = k / 160 * 6.28; pts.push(V(Math.cos(a), Math.sin(a), 0)); }
      orbit.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x8a8276, transparent: true, opacity: 0.5 }))); }
    const pb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 24, 16), new THREE.MeshStandardMaterial({ color: 0xa89f92, roughness: 0.9 }));
    orbit.add(pb);
    const wp = new THREE.Vector3();
    out.proxima = { g, base: 1.15, tick(t) {
        star.material.uniforms.t.value = t; star.rotation.y = t * 0.05; const a = t * 0.35 + 2.2; pb.position.set(Math.cos(a), Math.sin(a), 0);
        pb.getWorldPosition(wp); pb.visible = !(wp.z < g.position.z && Math.hypot(wp.x - g.position.x, wp.y - g.position.y) < 0.62 * g.scale.x); },
      labels: [{ text: "Proxima b", cls: "dim", at: () => pb.visible ? pb.getWorldPosition(wp) : null }] };
  }

  yield;

  // ---------- 5. ทางช้างเผือก ----------
  {
    const g = new THREE.Group(), disc = new THREE.Group(); g.add(disc); disc.rotation.x = 1.0; disc.rotation.z = 0.3;
    const ARMS = [0, Math.PI, Math.PI / 2, Math.PI * 1.5];
    const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const fade = (r) => 1 - sstep(0.5, 1.35, r), inner = (r) => 0.18 + 0.82 * sstep(0.06, 0.4, r);
    const warm = C("#ffdcae"), cool = C("#b9ccff"), white = C("#f4f1ff"), pink = C("#ff7fa6");
    const pos = [], col = [], cpos = [], ccol = [];
    const nArm = lite ? 13000 : 26000, nCore = lite ? 1500 : 3000;
    for (let i = 0; i < nArm; i++) {
      const major = rnd() < 0.72, arm = major ? ARMS[(rnd() * 2) | 0] : ARMS[2 + ((rnd() * 2) | 0)];
      let r; do r = 0.08 + -Math.log(1 - rnd()) * 0.42; while (r > 1.5);
      const th = arm + Math.log(r / 0.06) / 0.24 + gauss() * (0.035 + r * 0.03) / r, rr = r + gauss() * 0.02;
      pos.push(Math.cos(th) * rr, Math.sin(th) * rr, gauss() * 0.012);
      const c = warm.clone().lerp(rnd() < 0.5 ? cool : white, Math.min(1, r * 1.6)); if (rnd() < 0.025 && r > 0.25) c.copy(pink);
      const b = 0.2 * (0.35 + rnd() * 0.65) * fade(r) * inner(r); col.push(c.r * b, c.g * b, c.b * b);
    }
    for (let i = 0; i < nCore; i++) { const r = Math.abs(gauss()) * 0.12, a = rnd() * 6.28; cpos.push(Math.cos(a) * r, Math.sin(a) * r * 0.8, gauss() * 0.04); const b = 0.07 + rnd() * 0.08; ccol.push(b, b * 0.85, b * 0.66); }
    // แขนกับใจกลางแยกกัน (บวกแสงสลับลำดับได้ ภาพเท่าเดิม) → ลดครึ่งได้ทั้งคู่
    const arms = points(pos, col, 1.6), core = points(cpos, ccol, 1.6);
    disc.add(arms, core, glowSprite(0xffd9a8, 0.4, 0.14));
    out.milky = { g, base: 0.95, thin() { arms.geometry.setDrawRange(0, Math.min(nArm, 13000)); core.geometry.setDrawRange(0, Math.min(nCore, 1500)); }, tick(t) { disc.rotation.z = 0.3 + t * 0.02; }, labels: [] };
  }

  yield;

  // ---------- 6. Laniakea: เส้นสายการไหลของดาราจักรเข้าหาจุดดึงดูดใหญ่ ----------
  {
    const g = new THREE.Group(), A = V(0.12, -0.06, 0);
    // สนามการไหล: ดึงเข้าหาจุดดึงดูด + วนเล็กน้อย + คลื่นให้เส้นคดเคี้ยวรวมเป็นลำ
    const field = (p) => {
      const d = A.clone().sub(p), r = d.length(); d.normalize();
      const sw = V(-d.y, d.x, 0).multiplyScalar(0.45 * Math.sin(3 * Math.atan2(p.y - A.y, p.x - A.x)));
      const wob = V(Math.sin(p.y * 7 + 1.3), Math.sin(p.x * 6 - 0.7), Math.sin((p.x + p.y) * 5) * 0.6).multiplyScalar(0.25 * Math.min(1, r));
      return d.add(sw).add(wob).normalize();
    };
    const edgeR = (a) => 1.0 * (1 + 0.13 * Math.sin(3 * a + 0.4) + 0.07 * Math.cos(5 * a - 1) + 0.05 * Math.sin(7 * a + 2));
    const LP = [], LU = [], LS = [], DP = [], DC = [];
    const lines = lite ? 85 : 170;
    let cutL = 0, cutD = 0; // จำนวนจุดยอดของเส้น / ดาราจักร ของ 85 เส้นแรก (ชุด lite)
    for (let k = 0; k < lines; k++) {
      if (k === 85) { cutL = LP.length / 3; cutD = DP.length / 3; }
      const a = rnd() * 6.28, rr = edgeR(a) * (0.55 + 0.45 * Math.sqrt(rnd()));
      let p = V(Math.cos(a) * rr + A.x * 0.5, Math.sin(a) * rr * 0.78 + A.y * 0.5, gauss() * 0.15);
      const path = [p.clone()], sd = rnd();
      for (let s = 0; s < 140; s++) { const v = field(p); p = p.clone().add(v.multiplyScalar(0.018)); p.z *= 0.97; path.push(p); if (p.distanceTo(A) < 0.07) break; }
      const n = path.length - 1;
      for (let s = 0; s < n; s++) { LP.push(path[s].x, path[s].y, path[s].z, path[s + 1].x, path[s + 1].y, path[s + 1].z); LU.push(s / n, (s + 1) / n); LS.push(sd, sd); }
      // ดาราจักรตามเส้น
      for (let s = 0; s < n; s += 3) { if (rnd() < 0.6) { const q = path[s]; DP.push(q.x + gauss() * 0.01, q.y + gauss() * 0.01, q.z); const c = C("#b8c8f0").lerp(C("#ffe4c0"), rnd() * 0.5), b = 0.25 + rnd() * 0.45; DC.push(c.r * b, c.g * b, c.b * b); } }
    }
    const lg = new THREE.BufferGeometry();
    lg.setAttribute("position", new THREE.Float32BufferAttribute(LP, 3));
    lg.setAttribute("u", new THREE.Float32BufferAttribute(LU, 1));
    lg.setAttribute("sd", new THREE.Float32BufferAttribute(LS, 1));
    const lmat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 } },
      vertexShader: `attribute float u; attribute float sd; varying float vU; varying float vS; void main(){ vU = u; vS = sd; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform float t; varying float vU; varying float vS;
      void main(){
        float base = .05 + .13 * vU;                                   // ยิ่งใกล้ใจกลาง ยิ่งเส้นหนาแน่นสว่าง
        float pulse = smoothstep(.86, 1., fract(vU * 2.5 - t * .18 + vS)); // แสงวิ่งไปตามเส้น = ทิศการไหล
        float a = (base + pulse * .32) * smoothstep(0., .12, vU) * (1. - .75 * smoothstep(.7, 1., vU));
        vec3 c = mix(vec3(.55,.68,.95), vec3(1.,.93,.82), vU);
        c = pow(c, vec3(2.2));
        gl_FragColor = vec4(c * a, 1.);
      }`,
    });
    const dots = points(DP, DC, 1.7);
    g.add(new THREE.LineSegments(lg, lmat), dots);
    // ขอบเขตของ Laniakea: จุดเส้นประสีส้ม
    { const pos = [], col = []; const c = C("#e3a15c");
      for (let i = 0; i < 260; i++) { const a = i / 260 * 6.28, r = edgeR(a) * 1.03; pos.push(Math.cos(a) * r + A.x * 0.5, Math.sin(a) * r * 0.78 + A.y * 0.5, 0); col.push(c.r * 0.35, c.g * 0.35, c.b * 0.35); }
      g.add(points(pos, col, 2.2)); }
    { const s1 = glowSprite(0xffd2a0, 0.3, 0.35); s1.position.copy(A); g.add(s1); }
    const mw = V(-0.62, 0.38, 0);
    { const s2 = glowSprite(0x8fb0db, 0.07, 1); s2.position.copy(mw); g.add(s2); }
    g.rotation.x = 0.25;
    const wp = new THREE.Vector3();
    out.lani = { g, base: 0.95, thin() { if (cutL) { lg.setDrawRange(0, cutL); dots.geometry.setDrawRange(0, cutD); } }, tick(t) { lmat.uniforms.t.value = t; g.rotation.z = Math.sin(t * 0.05) * 0.05; },
      labels: [{ text: "Milky Way", at: () => wp.copy(mw).applyMatrix4(g.matrixWorld) }, { text: "Great Attractor", cls: "dim", at: () => wp.copy(A).applyMatrix4(g.matrixWorld) }] };
  }

  return out;
}
