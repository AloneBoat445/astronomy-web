// เนบิวลาสามมิติ: ทรงกลมในพิกัดโลก + ShaderMaterial ray march ในพิกัดของเมฆ (mockup 2026-12-21 nebMat)
// วาดด้านหลัง (BackSide) → ใช้ได้ทั้งนอกและในเมฆ; รังสี = cameraPosition → จุดบนผิว
// ไกล/เล็กกว่าไม่กี่ px = ไม่วาด (เหลือจุดเรืองเดิมของจุดหมาย)
import * as THREE from "three";
import { screenPx, fadeFor, stepsFor, MAX_STEPS } from "../nebula.js";
import { rng } from "../rng.js";

const NOISE = `
  float h3(vec3 p){ p = fract(p*0.3183099+.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float n3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
    return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
  float fbm(vec3 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*n3(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=.5; } return s; }
`;

const VERT = `varying vec3 vW;
  void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

const FRAG = NOISE + `
  uniform vec3 ctr, seed, sq, s0; uniform float rad, fade, o3k, dustK, coreR; uniform int steps; varying vec3 vW;
  float dens(vec3 p){
    float r = length(p * sq);
    if (r >= 1.) return 0.;                                 // นอกเมฆ: ไม่ต้องคิด noise
    float shell = smoothstep(1.0, 0.25, r);                 // ขอบนอกจางเป็นศูนย์
    float cav = smoothstep(0.05, 0.38, length(p - s0));     // โพรงรอบดาวที่ให้แสง
    float n = fbm(p * 2.4 + seed);
    float wisps = pow(fbm(p * 5.5 + n * 1.6 + seed), 2.0);
    return max(0., (n * 1.1 + wisps * .9 - .62)) * shell * (0.25 + .75*cav) * 3.2;
  }
  float dust(vec3 p){ float d = fbm(p * 3.2 + vec3(4.1, 2.2, 7.7) + seed); return smoothstep(.55, .72, d) * smoothstep(1., .3, length(p)); }
  vec2 hitSphere(vec3 o, vec3 d){ float b = dot(o, d), c = dot(o, o) - 1.0, h = b*b - c; if (h < 0.) return vec2(-1.); h = sqrt(h); return vec2(-b - h, -b + h); }
  void main(){
    vec3 o = (cameraPosition - ctr) / rad;                  // กล้องในพิกัดเมฆ (รัศมี 1)
    vec3 dir = normalize(vW - cameraPosition);
    vec2 hit = hitSphere(o, dir);
    vec3 col = vec3(0.); float trans = 1.;
    if (hit.y > 0.) {
      float t0 = max(hit.x, 0.), t1 = hit.y, dt = (t1 - t0) / float(steps);
      float j = h3(vec3(gl_FragCoord.xy * .731, 3.17)) * dt;         // สุ่มจุดเริ่ม ลดลายแถบ
      for (int i = 0; i < ${MAX_STEPS}; i++) {
        if (i >= steps) break;
        vec3 p = o + dir * (t0 + j + float(i) * dt);
        float d = dens(p), du = dust(p) * dustK;
        if (d <= 0.) { trans *= exp(-du * 9. * dt); continue; } // ไม่มีแก๊ส: ข้ามสี
        float lit = min(2.2, 0.9 / (0.12 + 5.0 * dot(p - s0, p - s0)));       // ใกล้ดาวยิ่งสว่าง
        float o3 = smoothstep(.4, .6, fbm(p * 1.8 + 11. + seed) + o3k - .5) * smoothstep(coreR, .15, length(p - s0));
        vec3 em = mix(vec3(1.0, .16, .26), vec3(.12, .78, .74), o3);           // H-alpha แดง / O-III เขียวฟ้า
        em = mix(em, vec3(1., .72, .55), smoothstep(1.2, 2.2, lit) * .35); em = pow(em, vec3(2.2)); // ใกล้ดาว = ขาวอุ่น
        col += trans * em * d * lit * dt * 1.5;
        trans *= exp(-(du * 9. + d * .6) * dt);
        if (trans < .02) break;
      }
    }
    // สีบวกเพิ่ม + ฉากหลังถูกบังตาม trans (ฝุ่นมืดบังดาวข้างหลัง)
    gl_FragColor = vec4(col * fade, mix(1., trans, fade));
    #include <colorspace_fragment>
  }`;

// เท็กซ์เจอร์จุดนุ่มของดาวข้างใน
function dotTex() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d"), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.25, "rgba(255,255,255,.6)"); r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// id = ชื่อเมฆ (seed สุ่มดาว), at = Vector3 ตำแหน่งโลก, k = ค่าจาก NEBULA, pr = pixel ratio
export function createNebula(id, at, k, pr = 1) {
  const S0 = new THREE.Vector3(0.05, 0.02, 0);
  const u = {
    ctr: { value: at.clone() }, rad: { value: k.r }, seed: { value: new THREE.Vector3(...k.seed) },
    sq: { value: new THREE.Vector3(...k.squash) }, s0: { value: S0 }, fade: { value: 0 },
    o3k: { value: k.o3 }, dustK: { value: k.dust }, coreR: { value: k.core ? 0.8 : 1.4 }, steps: { value: MAX_STEPS },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, vertexShader: VERT, fragmentShader: FRAG, side: THREE.BackSide,
    transparent: true, depthWrite: false, depthTest: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, blendEquation: THREE.AddEquation,
  });
  const geo = new THREE.SphereGeometry(1.03, 32, 16); // ใหญ่กว่าทรงกลม ray นิดหน่อย (ผิวหลายเหลี่ยมไม่ตัดขอบ)
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(at);
  mesh.scale.setScalar(k.r);
  mesh.renderOrder = 3;
  mesh.frustumCulled = false;
  mesh.visible = false;

  // ดาวข้างใน: กลุ่มดาวร้อนที่ใจกลาง + ดาวกระจายในเมฆ (ตำแหน่งโลก)
  const rnd = rng(`neb-${id}`);
  const pos = [], col = [];
  const put = (x, y, z, b) => { pos.push(at.x + x * k.r, at.y + y * k.r, at.z + z * k.r); col.push(b, b * 0.97, b * 1.05); };
  for (let i = 0; i < 5; i++) put(S0.x + (rnd() - 0.5) * 0.06, S0.y + (rnd() - 0.5) * 0.06, (rnd() - 0.5) * 0.06, 1);
  for (let i = 0; i < 140; i++) {
    const r = Math.pow(rnd(), 0.5) * 0.9, z = rnd() * 2 - 1, a = rnd() * Math.PI * 2, s = Math.sqrt(1 - z * z);
    put(s * Math.cos(a) * r, z * r * 0.8, s * Math.sin(a) * r, 0.35 + rnd() * 0.6);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  sg.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  const tex = dotTex();
  const sm = new THREE.PointsMaterial({
    size: 3, // three คูณ pixel ratio ให้แล้ว
    map: tex, vertexColors: true, transparent: true, depthWrite: false, depthTest: false,
    blending: THREE.AdditiveBlending, sizeAttenuation: false, opacity: 0,
  });
  const stars = new THREE.Points(sg, sm);
  stars.renderOrder = 3;
  stars.frustumCulled = false;
  stars.visible = false;

  // ต่อเฟรม: ขนาดบนจอ → จาง/ก้าว; เล็กกว่าไม่กี่ px = ปิดการวาด
  let px = 0;
  function update(camera, h, tier) {
    px = screenPx(k.r, camera.position.distanceTo(at), camera.fov, h);
    const f = fadeFor(px);
    const on = f > 0;
    mesh.visible = stars.visible = on;
    if (!on) return;
    u.fade.value = f;
    u.steps.value = stepsFor(px, tier);
    sm.opacity = f;
  }

  function dispose() {
    geo.dispose(); mat.dispose(); sg.dispose(); sm.dispose(); tex.dispose();
  }
  return { mesh, stars, update, dispose, get px() { return px; } };
}
