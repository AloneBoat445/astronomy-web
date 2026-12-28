// เนบิวลาสามมิติ: ทรงกลมในพิกัดโลก + ShaderMaterial ray march ในพิกัดของเมฆ (mockup 2026-12-21 nebMat)
// วาดด้านหลัง (BackSide) → ใช้ได้ทั้งนอกและในเมฆ; รังสี = กล้อง → จุดบนผิว
// ไกล/เล็กกว่าไม่กี่ px = ไม่วาด (เหลือจุดเรืองเดิมของจุดหมาย)
import * as THREE from "three";
import { screenPx, fadeFor, stepsFor, pleiadesStars, MAX_STEPS, NEB_BIG } from "../nebula.js";
import { rng } from "../rng.js";
import { MORE } from "./nebula-more.js";

// oct = จำนวนชั้นของ noise (เมฆใหม่ใช้ 4 ตาม mockup)
export const NOISE = (oct = 5) => `
  float h3(vec3 p){ p = fract(p*0.3183099+.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float n3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
    return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
  float fbm(vec3 p){ float s=0., a=.5; for(int i=0;i<${oct};i++){ s+=a*n3(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=.5; } return s; }
`;

// smoothstep แบบกลับขอบได้ (GLSL ไม่รับรองผลเมื่อขอบแรก > ขอบหลัง) + ตัวช่วยร่วม
const UTIL = `
  float ss(float a, float b, float x){ float k = clamp((x-a)/(b-a), 0., 1.); return k*k*(3.-2.*k); }
  float gs(float x){ return exp(-x*x); }
`;

// ทุกอย่างคิดในพิกัดของเมฆ (รัศมี 1): ความละเอียดไม่ตกแม้เมฆเล็กและอยู่ไกลหลายพันปีแสง
const VERT = `varying vec3 vL; void main(){ vL = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;

// samp(p, e, x): แสงที่ปล่อย e และความทึบ x ต่อหน่วยระยะ ที่จุด p — หนึ่งแบบต่อหนึ่งชนิดเมฆ
const SAMP = {
  // เมฆก๊าซเรืองแสง (โอไรออน/คารินา)
  gas: `
  uniform vec3 seed, sq, s0; uniform float o3k, dustK, coreR; uniform vec4 G, refl; // G = โพรง (ใน, นอก), ร่องฝุ่นสามแฉก, ใยแมงมุม
  float dens(vec3 p){
    float r = length(p * sq);
    if (r >= 1.) return 0.;                                 // นอกเมฆ: ไม่ต้องคิด noise
    float shell = smoothstep(1.0, 0.25, r);                 // ขอบนอกจางเป็นศูนย์
    float cav = smoothstep(G.x, G.y, length(p - s0));     // โพรงรอบดาวที่ให้แสง
    float n = fbm(p * 2.4 + seed);
    float wisps = pow(fbm(p * 5.5 + n * 1.6 + seed), 2.0);
    if (G.w > 0.) wisps = mix(wisps, pow(1. - abs(2. * n3(p * 6. + n * 3. + seed) - 1.), 7.) * 1.1, G.w);
    return max(0., (n * 1.1 + wisps * .9 - .62)) * shell * mix(cav, 1., G.y > .4 ? .03 : .25) * 3.2;
  }
  float dust(vec3 p){ float d = fbm(p * 3.2 + vec3(4.1, 2.2, 7.7) + seed);
    if (G.z > 0.) { float a = atan(p.y, p.x) + (d - .47) * 1.1; d += G.z * gs(sin(a * 1.5 + .4) * length(p.xy) / .10) * step(.03, length(p.xy)); }
    return smoothstep(.55, .72, d) * smoothstep(1., .3, length(p)); }
  void samp(vec3 p, out vec3 e, out float x){
    float d = dens(p), du = dust(p) * dustK; e = vec3(0.); x = du * 9.;
    if (d <= 0.) return;                     // ไม่มีแก๊ส: ข้ามสี
    float lit = min(2.2, 0.9 / (0.12 + (G.y > .4 ? 1.7 : 5.0) * dot(p - s0, p - s0)));       // ใกล้ดาวยิ่งสว่าง
    float o3 = smoothstep(.4, .6, fbm(p * 1.8 + 11. + seed) + o3k - .5) * smoothstep(coreR, .15, length(p - s0));
    vec3 em = mix(vec3(1.0, .16, .26), vec3(.12, .78, .74), o3);       // H-alpha แดง / O-III เขียวฟ้า
    em = mix(em, vec3(1., .72, .55), smoothstep(1.2, 2.2, lit) * .35); em = pow(em, vec3(2.2)); // ใกล้ดาว = ขาวอุ่น
    if (refl.w > 0.) em = mix(em, vec3(.10, .24, .85), smoothstep(refl.w, refl.w * .4, length(p - refl.xyz))); // ฝุ่นสะท้อนแสงดาว
    e = em * d * lit * 1.5; x += d * .6;
  }`,
  // เสาแห่งการก่อกำเนิด: เสาฝุ่นทึบสามต้น ขอบด้านที่หันหาดาวสว่าง
  pillars: `const vec3 L0 = vec3(.35,.95,.45);
    float cone(vec3 p, vec3 a, vec3 b, float ra, float rb){ vec3 ab=b-a; float k=clamp(dot(p-a,ab)/dot(ab,ab),0.,1.); return length(p-a-ab*k)-mix(ra,rb,k); }
    float smin(float a, float b, float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
    float body(vec3 p){ float s = cone(p, vec3(-.40,-.95,0.), vec3(-.25,.46,.03), .17,.085);
      s = min(s, cone(p, vec3(-.25,.46,.03), vec3(-.13,.55,.05), .075,.03));
      s = smin(s, cone(p, vec3(.02,-.95,.1), vec3(.07,.13,.12), .15,.055), .07);
      s = smin(s, cone(p, vec3(.36,-.95,-.05), vec3(.33,-.13,0.), .13,.045), .07); return s; }
    float sd(vec3 p){ float s = body(p); if (s > .22) return s; return s + (fbm(p*vec3(5.,3.6,5.))-.47)*.3 + (fbm(p*13.)-.47)*.09; }
    void samp(vec3 p, out vec3 e, out float x){ float r = length(p) + (fbm(p*2.6+9.)-.47)*.55, sh = smoothstep(.95,.4,r)*smoothstep(1.,.85,length(p));
      e = vec3(0.); x = 0.; if (sh <= 0.) return;                // นอกเมฆ: ไม่ต้องคิดเสา
      float s = sd(p);
      float g = fbm(p*2.2+4.), w = fbm(p*5.+g*2.);
      vec3 hz = mix(vec3(.75,.20,.07), vec3(.05,.36,.42), smoothstep(-.55,.45,p.y+(g-.5)*.8));
      e = hz * sh * (.15 + 1.5*pow(max(g*1.1+w*.6-.45,0.),1.6)); x = .25*sh;
      if (s < .09) { vec3 l = normalize(L0-p); float lit = clamp((sd(p+l*.07)-s)/.07*.8+.25,0.,1.);
        float rim = gs((s-.012)/.026); e += rim*(vec3(1.,.50,.20)*lit*lit*7. + vec3(.10,.45,.5)*lit*.9)*sh;
        float in_ = smoothstep(.012,-.02,s)*sh; x += in_*42.; e = mix(e, vec3(.30,.11,.04)*(.10+lit*1.5)*9.*(.5+w), in_); } }`,
  // เนบิวลาปู: เส้นใยแก๊สรอบนอก + แสงน้ำเงินนวลจากพัลซาร์
  crab: `void samp(vec3 p, out vec3 e, out float x){ vec3 q = p*vec3(1.08,1.45,1.3); float n0 = fbm(p*2.3+7.), r = length(q) + (n0-.47)*.45;
      e = vec3(0.); x = 0.; if (r > 1.) return;
      vec3 w = p*3.4 + 1.5*vec3(n0, fbm(p*2.9+2.), fbm(p*2.6+13.));
      float f1 = 1.-abs(2.*n3(w*1.35)-1.), f2 = 1.-abs(2.*n3(w*2.7+5.)-1.), f = pow(f1,26.)*1.5 + pow(f2,22.)*.8 + pow(f1*f2,9.)*3.2;
      f *= smoothstep(.30,.72,r)*smoothstep(1.,.86,r);
      vec3 c = mix(vec3(1.,.20,.05), vec3(1.,.48,.13), smoothstep(.35,.6,fbm(p*3.+3.))); c = mix(c, vec3(.16,.62,.40), smoothstep(.52,.68,fbm(p*2.1+21.))*.7);
      float syn = exp(-r*r*4.2)*(.55+.9*fbm(p*vec3(9.,4.,7.)+n0*3.));
      e = c*c*f*3.1 + vec3(.09,.20,.50)*syn*1.05; x = f*1.6; }`,
  // เนบิวลาวงแหวน: ปลอกแก๊สทรงถัง ใน = ออกซิเจนฟ้า นอก = ไนโตรเจนแดง
  ring: `void samp(vec3 p, out vec3 e, out float x){ float n = fbm(p*4.5+3.), m = fbm(p*11.+n*2.), a = atan(p.y,p.x);
      float d = length(vec3(p.x, p.y*1.22, p.z*.62)) + (n-.47)*.13, z = abs(p.z);
      float w = gs((d-.50)/.085)*(1.-.88*smoothstep(.05,.5,z)), in_ = gs(d/.40)*(1.-.5*smoothstep(.1,.6,z));
      vec3 c = mix(vec3(.10,.42,.80), vec3(.16,.72,.50), smoothstep(.30,.43,d)); c = mix(c, vec3(1.,.62,.20), smoothstep(.43,.51,d)); c = mix(c, vec3(.95,.13,.10), smoothstep(.51,.60,d));
      float k = pow(1.-abs(2.*n3(p*9.+n*3.)-1.),4.);
      float pet = pow(1.-abs(2.*n3(vec3(cos(a),sin(a),p.z)*5.)-1.),3.), hal = gs((d-.80)/.10)*pet*(1.-smoothstep(.1,.6,z));
      e = c*c*(w*(.35+1.5*k+m)*1.15) + vec3(.012,.085,.20)*in_*(.35+m*.9)*.75 + vec3(.55,.03,.03)*hal*.16; x = w*1.1; }`,
  // ดาวลูกไก่: ฝุ่นสะท้อนแสงดาวสีน้ำเงิน
  pleiades: `uniform vec4 S[9];
    void samp(vec3 p, out vec3 e, out float x){ float sh = smoothstep(1.,.35,length(p)), n = fbm(p*2.4+3.);
      vec3 q = vec3(dot(p,vec3(.82,.57,0.)), dot(p,vec3(-.57,.82,0.)), p.z);
      float st = fbm(vec3(q.x*1.6, q.y*11., q.z*5.)+n*1.6), de = max(0., n*.9+st*1.0-.70)*sh, l = 0.;
      for (int i=0;i<9;i++){ vec3 v = p-S[i].xyz; l += S[i].w/(.012+dot(v,v)*2.6); }
      e = mix(vec3(.10,.26,.80), vec3(.34,.58,1.), smoothstep(2.,14.,l))*de*min(l,16.)*.62; x = de*.5; }`,
};

const DARK = new Set(["pillars", "horse"]); // ฝุ่นทึบบังดาวข้างหลัง
const frag = (kind) => (NOISE(kind === "gas" ? 5 : 4) + UTIL + `uniform vec3 cam; uniform float fade; uniform int steps; varying vec3 vL;
` + (SAMP[kind] ?? MORE[kind]) + `
  void main(){
    vec3 d = normalize(vL - cam); float b = dot(cam, d), h = b*b - dot(cam, cam) + 1.;
    if (h < 0.) discard;
    h = sqrt(h); float t0 = max(-b - h, 0.), t1 = -b + h;
    if (t1 < 0.) discard;
    float dt = (t1 - t0) / float(steps), j = h3(vec3(gl_FragCoord.xy * .731, 3.17)), T = 1.; vec3 col = vec3(0.); // j: สุ่มจุดเริ่ม ลดลายแถบ
    for (int i = 0; i < ${MAX_STEPS}; i++) {
      if (i >= steps) break;
      vec3 e; float x; samp(cam + d * (t0 + (float(i) + j) * dt), e, x);
      col += T * e * dt; T *= exp(-x * dt);
      if (T < .02) break;
    }
    // สีบวกเพิ่ม + ฉากหลังถูกบังตาม T (ฝุ่นมืดบังดาวข้างหลัง)
    gl_FragColor = vec4(col * fade, mix(1., T, fade));
    #include <colorspace_fragment>
  }`).replace(/smoothstep\(/g, "ss(");

// จุดนุ่ม (ไล่สีวงกลม) stops = [ตำแหน่ง, ความทึบ]
export function softDot(stops) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d"), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [o, a] of stops) r.addColorStop(o, `rgba(255,255,255,${a})`);
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
export const GLOW_STOPS = [[0, 1], [0.08, 0.75], [0.2, 0.2], [0.4, 0.06], [0.65, 0.015], [1, 0]];

// หมุนแบบจำลองให้ตอนไปถึงเห็นมุมเดียวกับ look: (look, y ขึ้น) ในพิกัดแบบ → (ทิศกล้อง, แกนขึ้น) ในฉาก
export function aim(look, dir, up) {
  const base = (z, y) => { const a = new THREE.Vector3(...z).normalize(), x = new THREE.Vector3(...y).cross(a).normalize(); return new THREE.Matrix4().makeBasis(x, a.clone().cross(x), a); };
  const m = base([dir.x, dir.y, dir.z], [up.x, up.y, up.z]).multiply(base(look, [0, 1, 0]).transpose());
  return new THREE.Quaternion().setFromRotationMatrix(m);
}

// id = ชื่อเมฆ (seed สุ่มดาว), at = Vector3 ตำแหน่งโลก, k = ค่าจาก NEBULA, view = { dir, up } ท่ากล้องตอนไปถึง
export function createNebula(id, at, k, view) {
  const root = new THREE.Group(); // พิกัดเมฆ: รัศมี 1
  root.position.copy(at);
  root.scale.setScalar(k.r);
  if (k.axes) root.quaternion.setFromRotationMatrix(k.axes); // แกนตายตัว (ฟองแฟร์มีตั้งฉากกับดิสก์)
  else if (k.look && view) root.quaternion.copy(aim(k.look, view.dir, view.up));
  root.visible = false;
  const u = { cam: { value: new THREE.Vector3() }, fade: { value: 0 }, steps: { value: MAX_STEPS } };
  if (k.kind === "gas") Object.assign(u, {
    seed: { value: new THREE.Vector3(...k.seed) }, sq: { value: new THREE.Vector3(...k.squash) }, s0: { value: new THREE.Vector3(0.05, 0.02, 0) },
    o3k: { value: k.o3 }, dustK: { value: k.dust }, coreR: { value: k.core ? 0.8 : 1.4 },
  });
  if (k.kind === "gas") Object.assign(u, { G: { value: new THREE.Vector4(...(k.cav ?? [0.05, 0.38]), k.lane ?? 0, k.web ?? 0) }, refl: { value: new THREE.Vector4(...(k.refl ?? [0, 0, 0, 0])) } });
  if (MORE[k.kind]) Object.assign(u, {
    P: { value: new THREE.Vector4(...(k.par ?? [0, 0, 0, 0])) }, seed: { value: new THREE.Vector3(...(k.seed ?? [0, 0, 0])) },
    ...Object.fromEntries(["cA", "cB", "cC"].map((c, i) => [c, { value: new THREE.Color(k.col[i]) }])),
  });
  const sis = k.kind === "pleiades" ? pleiadesStars() : [];
  if (sis.length) u.S = { value: sis.map((s) => new THREE.Vector4(s.x, s.y, s.z, 0.05 + s.lum * 0.16)) };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, vertexShader: VERT, fragmentShader: frag(k.kind), side: THREE.BackSide,
    transparent: true, depthWrite: false, depthTest: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, // ไม่แตะความทึบของ canvas
  });
  const geo = new THREE.SphereGeometry(1.03, 32, 16); // ใหญ่กว่าทรงกลม ray นิดหน่อย (ผิวหลายเหลี่ยมไม่ตัดขอบ)
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 3;
  mesh.frustumCulled = false;
  root.add(mesh);

  // ดาวข้างใน (พิกัดเมฆ)
  const rnd = rng(`neb-${id}`);
  const pos = [], col = [];
  const put = (x, y, z, r, g = r, b = r) => { pos.push(x, y, z); col.push(r, g, b); };
  const ball = (r, squash = 1) => { const z = rnd() * 2 - 1, a = rnd() * Math.PI * 2, s = Math.sqrt(1 - z * z); return [s * Math.cos(a) * r, z * r * squash, s * Math.sin(a) * r]; };
  if (k.kind === "gas") { // กลุ่มดาวร้อนที่ใจกลาง + ดาวกระจายในเมฆ
    for (let i = 0; i < 5; i++) put(0.05 + (rnd() - 0.5) * 0.06, 0.02 + (rnd() - 0.5) * 0.06, (rnd() - 0.5) * 0.06, 1, 0.97, 1.05);
    for (let i = 0; i < 140; i++) { const p = ball(Math.sqrt(rnd()) * 0.9, 0.8), b = 0.35 + rnd() * 0.6; put(...p, b, b * 0.97, b * 1.05); }
  } else if (DARK.has(k.kind)) { // ดาวหลังฝุ่นทึบ
    for (let i = 0; i < k.bg; i++) { const b = 0.3 + rnd() ** 2 * 0.9; put((rnd() - 0.5) * 1.7, (rnd() - 0.4) * 1.4, -0.2 - rnd() * 0.7, b, b * 0.85, b * 0.75); }
  } else for (let i = 0; i < (k.bg ?? 0); i++) { // สมาชิกจาง ๆ ของกระจุก
    const p = ball(rnd() ** 0.7 * 0.95), b = 0.15 + rnd() ** 2 * 0.7, w = rnd(); put(...p, b * (0.75 + w * 0.3), b * 0.9, b * (1.1 - w * 0.4));
  }
  const tex = softDot([[0, 1], [0.25, 0.6], [1, 0]]), halo = softDot(GLOW_STOPS);
  const sg = new THREE.BufferGeometry();
  sg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  sg.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  const lit = { transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, opacity: 0 };
  const sm = new THREE.PointsMaterial({ size: 3, map: tex, vertexColors: true, sizeAttenuation: false, ...lit }); // three คูณ pixel ratio ให้แล้ว
  const mats = [sm];
  if (pos.length) {
    const stars = new THREE.Points(sg, sm);
    stars.renderOrder = DARK.has(k.kind) ? 2 : 3; // เสาบังดาวข้างหลัง
    stars.frustumCulled = false;
    root.add(stars);
  }
  for (const [x, y, z, size, hex] of [...(k.glow ?? []), ...sis.map((s) => [s.x, s.y, s.z, 0.13 + 0.27 * Math.sqrt(s.lum), 0xa9c6ff])]) {
    const m = new THREE.SpriteMaterial({ map: halo, color: hex, ...lit });
    const s = new THREE.Sprite(m);
    s.position.set(x, y, z);
    s.scale.setScalar(size);
    s.renderOrder = 4;
    mats.push(m);
    root.add(s);
  }
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(); // เมฆไม่ขยับ: คิดครั้งเดียว

  // ต่อเฟรม: ขนาดบนจอ → จาง/ก้าว; เล็กกว่าไม่กี่ px = ปิดการวาด
  let px = 0;
  function update(camera, h, tier) {
    px = screenPx(k.r, camera.position.distanceTo(at), camera.fov, h);
    const f = fadeFor(px);
    root.visible = f > 0;
    if (!root.visible) return;
    u.cam.value.copy(camera.position).applyMatrix4(inv);
    u.fade.value = f;
    u.steps.value = Math.min(MAX_STEPS, Math.round(stepsFor(px, tier) * (k.boost ?? 1))); // ผิวเสาคม ต้องการก้าวถี่กว่าเมฆนุ่ม
    for (const m of mats) m.opacity = f;
  }

  function dispose() {
    geo.dispose(); mat.dispose(); sg.dispose(); tex.dispose(); halo.dispose();
    for (const m of mats) m.dispose();
  }
  return { root, mesh, update, dispose, get big() { return px >= NEB_BIG; }, get px() { return px; } };
}
