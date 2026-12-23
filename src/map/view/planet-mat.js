// shader ดาวเคราะห์สีตามภาพถ่าย (จาก mockup 2026-12-21) — โปรแกรมเดียว แยกดาวด้วย uniform kind
// แสงมาจากดวงอาทิตย์ที่จุดกำเนิด: ทิศแสงคิดต่อพิกเซล (sun − ตำแหน่ง) ไม่ต้องอัปเดตทุกเฟรม
import * as THREE from "three";
import { RING } from "../surface.js";

// รหัสดาว → kind ใน shader (โลก = 7 ใช้ภาพ Blue Marble)
export const KINDS = { mercury: 0, venus: 1, mars: 2, jupiter: 3, saturn: 4, uranus: 5, neptune: 6, earth: 7 };
export const SEGS = [64, 48];

const NOISE = `
  float h3(vec3 p){ p = fract(p*0.3183099+.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float n3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
    return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
  float fbm(vec3 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*n3(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=.5; } return s; }
`;

const vert = `varying vec3 vP; varying vec3 vN; varying vec3 vW; varying vec2 vUv;
  void main(){ vP = position; vUv = uv; vN = normalize(mat3(modelMatrix)*normal);
    vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`;

const frag = NOISE + `
  uniform int kind; uniform vec3 sun; uniform float t; uniform sampler2D map; uniform sampler2D cloud; uniform float has;
  varying vec3 vP; varying vec3 vN; varying vec3 vW; varying vec2 vUv;
  vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
  void main(){
    vec3 p = normalize(vP); float lat = p.y; vec3 c; vec3 L = normalize(sun - vW);
    if (kind == 0) {        // พุธ: เทาน้ำตาล หลุมอุกกาบาต
      float n = fbm(p*6.), cr = smoothstep(.62,.7, fbm(p*14.+3.));
      c = mix(vec3(.42,.39,.36), vec3(.62,.58,.53), n) - cr*.12;
    } else if (kind == 1) { // ศุกร์: เมฆหนาครีมเหลือง
      float n = fbm(vec3(p.x*2., p.y*6. + fbm(p*3.)*1.5, p.z*2.) + t*.01);
      c = mix(vec3(.86,.74,.5), vec3(.97,.9,.72), n);
    } else if (kind == 2) { // อังคาร: สนิม พื้นมืด ขั้วน้ำแข็ง
      float n = fbm(p*4.), dark = smoothstep(.5,.65, fbm(p*2.2+5.));
      c = mix(vec3(.74,.36,.2), vec3(.85,.52,.3), n); c = mix(c, vec3(.36,.2,.14), dark*.75);
      c = mix(c, vec3(.95,.94,.92), smoothstep(.86,.92, abs(lat) + n*.05));
    } else if (kind == 3) { // พฤหัส: แถบครีม-น้ำตาล กระแสบิด + จุดแดงใหญ่
      float warp = fbm(vec3(p.x*3., lat*10., p.z*3.) + t*.02) * .35;
      float y = lat + warp*.22; float b = sin(y*19.) * .6 + sin(y*41. + 1.3) * .4;
      c = mix(vec3(.94,.88,.78), vec3(.68,.47,.33), smoothstep(-.1,.7,b));
      c = mix(c, vec3(.84,.7,.55), smoothstep(.5,1., abs(lat))*.6);
      float g = length((p - normalize(vec3(.2,-.38,.9))) * vec3(1., 2.2, 1.));
      c = mix(c, vec3(.76,.36,.22), smoothstep(.2,.1, g));
    } else if (kind == 4) { // เสาร์: แถบทองอ่อน
      float b = sin(lat*18. + fbm(p*4.)*.8);
      c = mix(vec3(.9,.8,.58), vec3(.78,.64,.42), smoothstep(-.3,.7,b));
      c = mix(c, vec3(.72,.66,.55), smoothstep(.7,1., abs(lat)));
    } else if (kind == 5) { // ยูเรนัส: ฟ้าอมเขียวซีด
      c = mix(vec3(.6,.84,.88), vec3(.7,.9,.92), smoothstep(.3,1.,lat)*.6 + fbm(p*3.)*.1);
    } else if (kind == 6) { // เนปจูน: น้ำเงินเข้ม จุดมืด ริ้วขาว
      float n = fbm(vec3(p.x*2., lat*8., p.z*2.));
      c = mix(vec3(.18,.32,.78), vec3(.3,.46,.9), n);
      float spot = length((p - normalize(vec3(.4,-.3,.85))) * vec3(1.,1.8,1.)); c = mix(c, vec3(.1,.16,.42), smoothstep(.17,.1,spot));
      c += vec3(.9) * smoothstep(.72,.8, fbm(vec3(p.x*6., lat*30., p.z*6.))) * .5;
    } else {                // โลก: ภาพ Blue Marble + เมฆเลื่อนช้า ๆ (ยังไม่โหลด = น้ำเงิน)
      vec3 day = has > .5 ? pow(texture2D(map, vUv).rgb, vec3(2.2)) : vec3(.1,.25,.55);
      float cl = has > .5 ? texture2D(cloud, vUv + vec2(t*.002, 0.)).r : 0.;
      c = mix(day, vec3(1.), cl * .85);
      c = pow(c, vec3(1./2.2)); // กลับเป็น sRGB ให้ lin() ด้านล่างใช้ร่วม
    }
    vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vW); float diff = max(dot(N, L), 0.);
    float limb = pow(max(dot(N, V), 0.), .35);
    vec3 col = lin(c) * (0.03 + 0.85 * diff) * (.55 + .45*limb);
    // บรรยากาศเรืองที่ขอบ (ศุกร์ ยูเรนัส เนปจูน โลก)
    float rim = pow(1. - max(dot(N, V), 0.), 3.) * smoothstep(-.2,.5,dot(N,L));
    if (kind == 1) col += lin(vec3(.95,.85,.6)) * rim * .25;
    if (kind >= 5) col += lin(vec3(.55,.8,1.)) * rim * .3;
    gl_FragColor = vec4(col, 1.);
    #include <colorspace_fragment>
  }`;

const ringVert = `varying vec3 vL; varying vec3 vW; varying vec3 vC; varying float vS;
  void main(){ vL = position; vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz;
    vC = (modelMatrix*vec4(0.,0.,0.,1.)).xyz; vS = length(modelMatrix[0].xyz);
    gl_Position = projectionMatrix*viewMatrix*w; }`;

const ringFrag = NOISE + `uniform float r0, r1, R, g0, g1; uniform vec3 sun; varying vec3 vL; varying vec3 vW; varying vec3 vC; varying float vS;
  void main(){ float k = (length(vL.xy) - r0) / (r1 - r0);
    float a = .35 + .5*n3(vec3(k*90.,0.,0.)); a *= smoothstep(0.,.05,k) * smoothstep(1.,.92,k);
    a *= 1. - smoothstep(g0-.02,g0,k) * smoothstep(g1+.02,g1,k) * .92; // ช่องแคสสินี
    vec3 c = mix(vec3(.78,.7,.55), vec3(.95,.88,.72), n3(vec3(k*40.,1.,0.)));
    vec3 L = normalize(sun - vC); vec3 d = vW - vC; float s = dot(d, -L); float perp = length(d + L*s);
    float sh = (s > 0. && perp < R*vS) ? .15 : 1.; // เงาดาวบนวงแหวน
    gl_FragColor = vec4(pow(c, vec3(2.2)) * sh, a);
    #include <colorspace_fragment>
  }`;

// วัสดุดาวเคราะห์: โปรแกรมเดียวกันทุกดวง (three แชร์ program เมื่อซอร์สเหมือนกัน)
export function planetMat(id, time) {
  return new THREE.ShaderMaterial({
    uniforms: {
      kind: { value: KINDS[id] }, sun: { value: new THREE.Vector3() }, t: time,
      map: { value: null }, cloud: { value: null }, has: { value: 0 },
    },
    vertexShader: vert, fragmentShader: frag,
  });
}

// วงแหวนเสาร์ชิ้นเดียว (รัศมีตาม RING หน่วยรัศมีดาว r)
export function ringMesh(r) {
  const w = RING.outer - RING.inner;
  const geo = new THREE.RingGeometry(r * RING.inner, r * RING.outer, 160, 1);
  const mat = new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, depthWrite: false,
    uniforms: {
      r0: { value: r * RING.inner }, r1: { value: r * RING.outer }, R: { value: r },
      g0: { value: (RING.gapIn - RING.inner) / w }, g1: { value: (RING.gapOut - RING.inner) / w },
      sun: { value: new THREE.Vector3() },
    },
    vertexShader: ringVert, fragmentShader: ringFrag,
  });
  return new THREE.Mesh(geo, mat);
}

// โหลดภาพโลก (ภาพเดียวกับแถบหน้าแรก) ใส่วัสดุโลก
export function loadEarth(mat, done) {
  const ld = new THREE.TextureLoader();
  const got = (k) => (tex) => {
    if (k === "map") tex.colorSpace = THREE.NoColorSpace; // แปลง sRGB → linear เองใน shader
    tex.wrapS = THREE.RepeatWrapping;
    mat.uniforms[k].value = tex;
    if (k === "map") mat.uniforms.has.value = 1; // เมฆโหลดไม่ได้ก็ยังเห็นทวีป (ไม่มีภาพ = อ่านได้ 0)
    done?.([tex]);
  };
  ld.load("/textures/earth.jpg", got("map"));
  ld.load("/textures/clouds.png", got("cloud"));
}
