// วิดีโอประกอบข่าว/บทความจากแบบจำลองสามมิติของแผนที่ (งานของเราเอง) — window.drawAt(วินาที)
// ใช้: node tools/renders/stage.mjs <ฉาก|all> (สร้าง public/media/<ฉาก>.mp4 + .jpg)
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { NEBULA } from "../../src/map/nebula.js";
import { ODDS } from "../../src/map/models.js";
import { rng } from "../../src/map/rng.js";
import { GLOW_STOPS, createNebula, softDot } from "../../src/map/view/nebula-view.js";
import { createOdd } from "../../src/map/view/odd-view.js";
import { planetMat, loadEarth, ringMesh } from "../../src/map/view/planet-mat.js";
import { lit, rockMat } from "../../src/map/view/rock-mat.js";
import { createSpiral } from "../../src/map/view/spiral-view.js";

const q = new URLSearchParams(location.search), W = +(q.get("w") || 960), H = Math.round((W * 9) / 16), T = +(q.get("t") || 6);
const c = document.getElementById("c");
const renderer = new THREE.WebGLRenderer({ canvas: c, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 16 / 9, 0.01, 4000);
scene.background = new THREE.Color(0x05060f);
const view = { dir: { x: 0, y: 0, z: 1 }, up: { x: 0, y: 1, z: 0 } }, O = new THREE.Vector3();
const tier = { nebSteps: 72 }, TAU = Math.PI * 2;
let bloom = [0.35, 0.5, 0.5];

// ท้องฟ้าหลังฉาก
function sky(n = 1600, seed = "stage") {
  const r = rng(seed), P = [], C = [];
  for (let i = 0; i < n; i++) {
    const z = r() * 2 - 1, a = r() * TAU, s = Math.sqrt(1 - z * z), b = 0.12 + r() ** 4 * 0.9, w = r();
    P.push(s * Math.cos(a) * 900, z * 900, s * Math.sin(a) * 900);
    C.push(b * (0.8 + w * 0.3), b * 0.9, b * (1.15 - w * 0.35));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3));
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 2.4, sizeAttenuation: false, vertexColors: true, map: softDot([[0, 1], [0.3, 0.6], [1, 0]]), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
}
// กล้องส่ายช้า ๆ แล้วกลับมาที่เดิม (วิดีโอวนได้ไม่กระตุก)
const sway = (t, k = 1) => Math.sin((t / T) * TAU) * k;
const look = (x, y, z, at = O) => { cam.position.set(x, y, z); cam.lookAt(at); cam.updateMatrixWorld(true); };
// แบบจำลองจาก odd-view: ปรับค่าเฉพาะวิดีโอได้
function odd(id, over = {}) {
  if (over) ODDS[id] = { ...ODDS[id], ...over, r: 1 };
  const m = createOdd(id, O, view);
  scene.add(m.root);
  let last = 0;
  return (t) => { m.update(cam, H); m.tick(t - last); last = t; m.update(cam, H); };
}

const SC = {
  // ข่าว: อาร์ทิมิส 2 อ้อมด้านไกลของดวงจันทร์ เห็นโลกอยู่ลิบ ๆ
  async artemis() {
    const sun = new THREE.Vector3(260, 60, 190);
    const moon = lit(new THREE.Mesh(new THREE.SphereGeometry(1, 160, 110), rockMat("moon-stage", [0x9a958d, 0x5d5952, 1, 4.2])), sun);
    scene.add(moon);
    const em = planetMat("earth", { value: 0 }); em.uniforms.sun.value.copy(sun);
    await new Promise((ok) => { let n = 0; loadEarth(em, () => ++n === 2 && ok()); setTimeout(ok, 4000); });
    const earth = new THREE.Mesh(new THREE.SphereGeometry(0.34, 96, 64), em);
    earth.position.set(3.1, 3.1, -13);
    scene.add(earth, new THREE.AmbientLight(0x334466, 0.5));
    const d = new THREE.DirectionalLight(0xfff3e0, 3.2); d.position.copy(sun); scene.add(d);
    // โอไรออนอย่างง่าย: แคปซูลทรงกรวย + ส่วนบริการ + แผงโซลาร์สี่แผง
    const M = (c, m = 0.3, r = 0.5) => new THREE.MeshStandardMaterial({ color: c, metalness: m, roughness: r }), ship = new THREE.Group();
    const put = (g, m, y, f) => { const o = new THREE.Mesh(g, m); o.position.y = y; f?.(o); ship.add(o); };
    put(new THREE.CylinderGeometry(0.22, 0.5, 0.62, 48), M(0xc9ccd2), 0.66);
    put(new THREE.CylinderGeometry(0.48, 0.48, 0.1, 48), M(0x55585e), 0.3);
    put(new THREE.CylinderGeometry(0.4, 0.4, 0.75, 48), M(0xe8e6e0, 0.1, 0.8), -0.12);
    put(new THREE.CylinderGeometry(0.1, 0.22, 0.3, 32, 1, true), M(0x4a4d55, 0.8, 0.3), -0.64, (o) => (o.material.side = THREE.DoubleSide));
    for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2 + 0.78; put(new THREE.BoxGeometry(1.7, 0.015, 0.42), M(0x24407a, 0.5, 0.35), -0.3, (o) => { o.position.x = Math.cos(a) * 1.28; o.position.z = Math.sin(a) * 1.28; o.rotation.y = -a; o.rotateX(0.5); }); }
    ship.scale.setScalar(0.125);
    scene.add(ship);
    sky();
    return (t) => { const k = t / T; moon.rotation.y = 0.4 + k * 0.05; earth.rotation.y = 2 + k * 0.1; ship.position.set(1.12 + k * 0.3, -0.22 + k * 0.16, 1.3 - k * 0.3); ship.rotation.set(0.55, 0.5 + k * 0.15, -0.9); look(0.62 + k * 0.05, 0.12, 3.25, new THREE.Vector3(0.62, 0.12, 0)); };
  },
  // ข่าว: LHS 1140 b มีแก๊สรั่วออกจริงหรือไม่
  helium() {
    const go = odd("hd-209458-b", { star: { tempK: 3131, s: 0.2 }, me: { s: 0.25, rock: [0x8fb4c4, 0x5a6f7c, 0.08, 2.8] }, tail: 0x8f7dff });
    sky();
    return (t) => { look(sway(t, 0.16), 0.12, 2.3); go(t); };
  },
  // ข่าว: คลื่นสิบเหลี่ยมที่ขั้วใต้ดาวเสาร์
  decagon() {
    const u = { t: { value: 0 }, asp: { value: 16 / 9 } };
    const F = `uniform float t, asp; varying vec2 q;
      float h(vec2 p){ vec3 v = fract(vec3(p.xyx)*.1031); v += dot(v, v.yzx+33.33); return fract((v.x+v.y)*v.z); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++){ s += a*n(p); p = p*2.03+vec2(1.7,9.2); a *= .5; } return s; }
      void main(){ vec2 p = vec2(q.x*asp, q.y)*1.12; p.y = p.y*1.03; float r = length(p), a = atan(p.y,p.x);
        float w = 6.28318/10., k = a+t*.05, side = cos(w*.5)/cos(mod(k,w)-w*.5), d = r/mix(1., side, .85*smoothstep(.18,.42,r)*smoothstep(.95,.6,r)); // รูปสิบเหลี่ยมชัดสุดที่กลางทาง
        float sw = a + .35/(d+.15) + t*(.16-.10*d), st = fbm(vec2(d*26., sw*2.)) , cl = fbm(vec2(cos(sw),sin(sw))*d*9.+7.);
        float b = .5+.5*sin(d*46.+st*2.4); b = mix(b, .5+.5*sin(d*19.+1.), .5);
        vec3 c = mix(vec3(.50,.36,.20), vec3(.93,.78,.53), b*.7+cl*.35);
        c = mix(c, vec3(.35,.42,.42), smoothstep(.42,.10,d)*.55);
        float jet = exp(-pow((d-.56)/.018,2.)), jet2 = exp(-pow((d-.60)/.030,2.));
        c *= 1.-.55*jet; c += vec3(.30,.24,.15)*jet2*(.6+.8*st);
        float eye = exp(-pow(d/.075,2.)); c = mix(c, vec3(.16,.12,.09), eye*.85); c += .16*exp(-pow((d-.10)/.02,2.));
        float R = 1.02, mu = sqrt(max(0.,1.-r*r/(R*R))); vec3 N = vec3(p/R, mu), L = normalize(vec3(-.32,.28,.9));
        c *= .18+1.0*pow(max(dot(N,L),0.),.8); c *= smoothstep(R,R-.012,r);
        gl_FragColor = vec4(pow(c,vec3(1.5)),1.);
        #include <colorspace_fragment>
      }`;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: u, vertexShader: "varying vec2 q; void main(){ q = position.xy; gl_Position = vec4(position.xy, 0.5, 1.); }", fragmentShader: F, depthTest: false }));
    m.frustumCulled = false;
    scene.add(m);
    bloom = [0.12, 0.4, 0.8];
    return (t) => { u.t.value = t; look(0, 0, 1); };
  },
  // ข่าว: ดาวที่ส่ายเพราะมีหลุมดำมืดอยู่ข้าง ๆ (Gaia)
  gaia() {
    const go = odd("gaia-bh1", { hole: 0.085, star: { tempK: 5850, s: 0.15, a: 0.66 } });
    sky(2600);
    return (t) => { look(sway(t, 0.12), 0.35, 2.15); go(t * (52.36 / T) ); }; // ครบหนึ่งรอบพอดี
  },
  // ข่าว: กล้องโรมันเห็นท้องฟ้ากว้างกว่าฮับเบิลมาก
  roman() {
    const k = NEBULA["carina-nebula"], n = createNebula("carina-nebula", O, { ...k, r: 1 }, view);
    scene.add(n.root);
    sky(2600);
    // กรอบภาพ: โรมัน (18 ช่องเรียงโค้ง) กับฮับเบิล (ช่องเล็กช่องเดียว)
    const box = (x, y, w, h, hex, a) => { const l = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([[0, 0], [1, 0], [1, 1], [0, 1]].map(([i, j]) => new THREE.Vector3(x + i * w, y + j * h, 0.75))), new THREE.LineBasicMaterial({ color: hex, transparent: true, opacity: a, depthTest: false })); l.renderOrder = 9; return l; };
    const roman = new THREE.Group(), s = 0.145;
    for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) roman.add(box(-0.47 + i * (s + 0.012), -0.24 + j * (s + 0.014) + 0.05 * Math.cos(((i - 2.5) / 2.5) * 1.3) - 0.03, s, s, 0x9fc4ff, 0.85));
    const hub = new THREE.Group(); hub.add(box(0.6, -0.34, 0.04, 0.04, 0xffc48a, 1));
    scene.add(roman, hub);
    return (t) => { look(sway(t, 0.18), sway(t, 0.05), 2.05); n.update(cam, H, tier); roman.position.x = sway(t, -0.12); hub.position.copy(roman.position); };
  },
  // บทความ: ดาวนิวตรอน
  neutron() {
    const go = odd("vela-pulsar", { size: 1.25, spin: TAU / 3 });
    sky(2200);
    return (t) => { look(sway(t, 0.12), 0.1, 2.1); go(t); };
  },
  // บทความ: สสารมืดรอบกาแล็กซี
  darkmatter() {
    const n = new THREE.Vector3(0.12, 0.82, 0.56).normalize();
    const s = createSpiral(O, 0.62, n, { pitch: 3.4, bar: 0.5, bulge: 0.7, blue: 1.2, dust: 0.9, seed: 5 }, { size: 2048 });
    const h = createNebula("dark-matter-halo", O, { ...NEBULA["dark-matter-halo"], r: 1.45 }, view);
    scene.add(s.root, h.root);
    sky(1400);
    const base = s.root.quaternion.clone(), spin = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
    return (t) => { s.root.quaternion.copy(base).multiply(spin.setFromAxisAngle(Y, (-t / T) * Math.PI)); look(0, 0, 2.4); s.update(cam, H, tier, renderer); h.update(cam, H, tier); }; // หมุนครึ่งรอบ: กังหันสองแขนกลับมาซ้อนตัวเอง
  },
  // บทความ: ดาวเคราะห์ประหลาด (ดาวรูปไข่ที่ถูกดาวแม่ดูด)
  exoplanets() {
    const go = odd("wasp-12-b", { star: { tempK: 6360, s: 0.25 } });
    sky(1800);
    return (t) => { look(0.08 + sway(t, 0.12), 0.14, 2.05); go(t); };
  },
  // บทความ: เอกภพขยายจนกาแล็กซีหายไปจากกัน
  ending() {
    const r = rng("ending"), G = [];
    for (let i = 0; i < 34; i++) {
      const at = new THREE.Vector3((r() - 0.5) * 4.6, (r() - 0.5) * 2.6, 0.5 - r() * 4);
      const g = createSpiral(at.clone(), 0.13 + r() * 0.1, new THREE.Vector3(r() - 0.5, r() - 0.2, r() - 0.5).normalize(), { arms: 1 + Math.floor(r() * 4), pitch: 2 + r() * 3, bulge: 0.4 + r() * 0.8, blue: 0.7 + r() * 0.8, seed: i * 7 + 3 }, { size: 256 });
      const p = new THREE.Vector3(); // createSpiral เก็บอ้างอิง at เอง: ขยับกล้องแทนการขยับกาแล็กซีไม่ได้ จึงขยับ root และใช้ระยะของมัน
      G.push({ g, at, p });
      scene.add(g.root);
    }
    const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { a: { value: 0 } }, vertexShader: "void main(){ gl_Position = vec4(position.xy, 0., 1.); }", fragmentShader: "uniform float a; void main(){ gl_FragColor = vec4(.008,.006,.012,a); }", transparent: true, depthTest: false, depthWrite: false }));
    veil.frustumCulled = false; veil.renderOrder = 50;
    scene.add(veil);
    return (t) => {
      const k = t / T, a = Math.exp(k * 2.3); // ระยะห่างโตแบบเร่ง
      look(0, 0.15, 2.6 + 0.2 * k);
      for (const o of G) { o.g.move(o.p.copy(o.at).multiplyScalar(a)); o.g.update(cam, H, tier, renderer); }
      veil.material.uniforms.a.value = Math.min(0.96, Math.max(0, k - 0.45) * 1.7) + Math.max(0, 0.12 - k) * 7; // เริ่มจากมืด จบด้วยมืด: วนได้
    };
  },
};

(async () => {
  const step = await SC[q.get("m")]();
  const comp = new EffectComposer(renderer);
  comp.addPass(new RenderPass(scene, cam));
  comp.addPass(new UnrealBloomPass(new THREE.Vector2(W, H), ...bloom));
  comp.addPass(new OutputPass());
  window.drawAt = (t) => { step(t); comp.render(); return c.toDataURL("image/jpeg", 0.94); };
  window.drawAt(0);
  document.title = "ready";
})();
