// กาแล็กซีกังหันสามมิติแบบเบา: วาดลวดลายจาน (ดาวใหม่/แก๊สชมพู/ดาวเก่า/ฝุ่น) เก็บเป็นภาพครั้งเดียว
// แล้วทุกเฟรมเดินลำแสงผ่านแผ่นบางโดยหยิบจากภาพนั้น — ไม่คิดลายสุ่มซ้ำ จึงเบากว่าเดิมหลายเท่า
// พิกัดในตัว: จานอยู่ระนาบ xz รัศมี 1, แกน y = แกนหมุน
import * as THREE from "three";
import { screenPx } from "../nebula.js";
import { LOOK, growAt, spiralSteps } from "../spiral.js";

const MAX = 30; // ก้าวแสงสูงสุด
const BIG = 160; // px: ใหญ่กว่านี้วาดแยกที่ความละเอียดต่ำ (cloud-pass)
const SPAN = 1.03; // ครึ่งกว้างของภาพลาย

const f = (v) => (Number.isInteger(v) ? v.toFixed(1) : String(v)); // เลขทศนิยมแบบ GLSL
const FLAT = `varying vec2 q; void main(){ q = position.xy; gl_Position = vec4(position.xy, 0., 1.); }`;

// ลายของจาน: r = ดาวใหม่, g = แก๊สชมพู, b = ดาวเก่า, a = ฝุ่น
const bakeFrag = (k) => `varying vec2 q;
  float h3(vec3 p){ p = fract(p*.3183099+.1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float n3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
    return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
  float fbm(vec3 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*n3(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=.5; } return s; }
  void main(){
    vec2 p = q*${f(SPAN)}; float r = length(p);
    if (r > 1.) { gl_FragColor = vec4(0.); return; }
    float a = atan(p.y, p.x), ph = ${f(k.arms)}*a - ${f(k.pitch * k.arms)}*log(r+.04), ed = 1.-smoothstep(.62,1.,r);
    vec3 w = vec3(p.x, 0., p.y) + ${f(k.seed)};
    float n = fbm(w*5.), f = fbm(w*17.+n*2.);
    float arm = pow(max(.5+.5*cos(ph + (n-.47)*5.),0.), 2.2), rg = (r-${f(k.ringR)})/.085, ri = ${f(k.ring)}*exp(-rg*rg);
    float disk = exp(-r*3.1), inn = smoothstep(.06,.22,r);
    float young = (arm*.9 + ri*.9 + .06)*inn*ed*(.18+disk)*pow(f*1.75,3.);
    float hii = smoothstep(.70,.80,fbm(w*30.+7.))*(arm+ri)*inn*ed;
    float old = disk*ed*(.55+.5*n);
    float ln = pow(max(.5+.5*cos(ph + 1.15 + (n-.47)*6.),0.), 3.);
    float du = (ln*1.2 + ri*.7 + .15)*smoothstep(.04,.13,r)*(1.-smoothstep(.6,.95,r))*pow(f*1.8,2.6);
    gl_FragColor = vec4(young*${f(17 * k.blue)}, hii*${f(2.2 * k.blue)}, old*${f(2.6 * k.warm)}, du*${f(95 * k.dust)});
  }`;

// เดินลำแสง: ก้าวถี่ใกล้ระนาบจาน (ที่ดาวใหม่กับฝุ่นบางมาก) ห่างเมื่อไกลจาน
const drawFrag = (k) => `uniform vec3 cam; uniform sampler2D map; uniform float fade, texel; uniform int steps; varying vec3 vL;
  const float H = ${f(k.tall)}, B = .012;
  float h2(vec2 p){ vec3 v = fract(vec3(p.xyx)*.1031); v += dot(v, v.yzx+33.33); return fract((v.x+v.y)*v.z); }
  float as(float x){ return sign(x)*log(abs(x)+sqrt(x*x+1.)); }
  void main(){
    vec3 d = normalize(vL-cam); float b = dot(cam,d), h = b*b-dot(cam,cam)+1.; if (h < 0.) discard; h = sqrt(h);
    d.y = d.y < 0. ? min(d.y,-1e-3) : max(d.y,1e-3); // เกือบขนานจาน: กันหารศูนย์
    float t0 = max(-b-h,0.), t1 = -b+h, u = (-H-cam.y)/d.y, v = (H-cam.y)/d.y;
    t0 = max(t0,min(u,v)); t1 = min(t1,max(u,v)); if (t1 <= t0) discard;
    float s0 = as((cam.y+d.y*t0)/B), s1 = as((cam.y+d.y*t1)/B), ds = (s1-s0)/float(steps), j = h2(gl_FragCoord.xy);
    float T = 1., a = t0; vec3 c = vec3(0.);
    for (int i = 0; i < ${MAX}; i++) {
      if (i >= steps) break;
      float e1 = s0+ds*float(i+1), t2 = i == steps-1 ? t1 : clamp((B*sinh(e1)-cam.y)/d.y, a, t1), dt = t2-a, t = a+dt*j;
      vec3 p = cam+d*t; a = t2; float y = abs(p.y);
      vec4 m = textureLod(map, p.xz*${f(0.5 / SPAN)}+.5, log2(max(t*texel,1.)));
      float thin = exp(-y/.016), fat = exp(-y/.045), x = m.a*exp(-y/.009);
      float bl = exp(-length(vec3(p.x*${f(1 - k.bar * 0.45)}, p.y*${f(k.flat)}, p.z*${f(1 + k.bar * 0.5)}))*${f(k.round)})*(1.-smoothstep(.5,.98,length(p)));
      vec3 e = vec3(1.,.70,.42)*m.b*fat + vec3(.36,.55,1.)*m.r*thin + vec3(1.,.20,.36)*m.g*thin + vec3(1.,.66,.36)*bl*${f(3.4 * k.bulge)};
      float o = exp(-x*dt);
      c += T*e*(x*dt > .001 ? (1.-o)/x : dt); T *= o; if (T < .02) break;
    }
    gl_FragColor = vec4(c*${f(k.gain)}*fade, mix(1., T, fade));
    #include <colorspace_fragment>
  }`;

const VERT = `varying vec3 vL; void main(){ vL = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`;

// at = Vector3 ตำแหน่ง, r = รัศมีจริง, normal = Vector3 แกนหมุน (พิกัดโลก), look = ลวดลาย, big = ขยายกี่เท่าตอนมองไกล
export function createSpiral(at, r, normal, look = {}, { big = 1, size = 1024 } = {}) {
  const k = { ...LOOK, ...look };
  const root = new THREE.Group();
  root.position.copy(at);
  root.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal.clone().normalize());
  root.visible = false;
  const u = { cam: { value: new THREE.Vector3() }, map: { value: null }, fade: { value: 0 }, texel: { value: 1 }, steps: { value: MAX } };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, vertexShader: VERT, fragmentShader: drawFrag(k), side: THREE.BackSide,
    transparent: true, depthWrite: false, depthTest: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, // แสงบวกเพิ่ม + ฝุ่นบังฉากหลัง
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  });
  const geo = new THREE.SphereGeometry(1.03, 32, 16);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 3;
  mesh.frustumCulled = false;
  root.add(mesh);

  // วาดลายเก็บเป็นภาพ (ครั้งเดียว ตอนใหญ่พอจะเห็นครั้งแรก)
  let rt = null;
  function bake(renderer) {
    rt = new THREE.WebGLRenderTarget(size, size, {
      type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
    });
    const sc = new THREE.Scene(), g = new THREE.PlaneGeometry(2, 2);
    const m = new THREE.ShaderMaterial({ vertexShader: FLAT, fragmentShader: bakeFrag(k), depthTest: false, depthWrite: false, blending: THREE.NoBlending });
    const p = new THREE.Mesh(g, m);
    p.frustumCulled = false;
    sc.add(p);
    const old = renderer.getRenderTarget();
    renderer.setRenderTarget(rt);
    renderer.render(sc, new THREE.Camera());
    renderer.setRenderTarget(old);
    g.dispose(); m.dispose();
    u.map.value = rt.texture;
  }

  const inv = new THREE.Matrix4();
  let px = 0, scale = 1;
  // ต่อเฟรม: ขนาดบนจอ → ขยาย/จาง/จำนวนก้าว
  // canBake = เฟรมนี้วาดลายใหม่ได้ไหม (ทีละกาแล็กซีต่อเฟรม ไม่ให้ค้าง); คืน true = เพิ่งวาดลาย
  function update(camera, h, tier, renderer, canBake = true) {
    const d = camera.position.distanceTo(at);
    scale = growAt(d, r, big);
    px = screenPx(r * scale, d, camera.fov, h);
    const a = Math.min(1, Math.max(0, (px - 1.5) / 4));
    root.visible = a > 0;
    if (!root.visible) return false;
    const fresh = !rt;
    if (fresh && !canBake) return (root.visible = false);
    if (fresh) bake(renderer);
    root.scale.setScalar(r * scale);
    root.updateMatrixWorld(true);
    u.cam.value.copy(camera.position).applyMatrix4(inv.copy(root.matrixWorld).invert());
    u.fade.value = a;
    u.texel.value = ((2 * Math.tan((camera.fov * Math.PI) / 360)) / h) * (size / (2 * SPAN)); // กี่จุดภาพลายต่อ 1 px ที่ระยะ 1
    u.steps.value = spiralSteps(tier.nebSteps);
    return fresh;
  }
  return {
    root, mesh, update,
    move(p) { at.copy(p); root.position.copy(p); }, // ย้ายที่ (วิดีโอประกอบบทความ)
    reset() { rt?.dispose(); rt = null; }, // การ์ดจอเริ่มใหม่: ลายที่เก็บไว้หาย ต้องวาดใหม่
    dispose() { rt?.dispose(); mat.dispose(); geo.dispose(); },
    get big() { return px >= BIG; }, get px() { return px; }, get scale() { return scale; }, get radius() { return r * scale; },
  };
}
