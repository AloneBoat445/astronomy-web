// ผิวดวงจันทร์ ดาวเคราะห์แคระ ดาวเคราะห์น้อย และดวงอาทิตย์: ทรงเรียบ + shader (สี/รูปทรงจาก rocks.js)
// คิดแสงในพิกัดกล้อง (sun อัปเดตก่อนวาดแต่ละครั้งด้วย lit): ใช้ได้ทั้งระบบสุริยะและระบบดาวที่อยู่ไกลหลายสิบปีแสง
import * as THREE from "three";
import { isLumpy, lookOf, shapeRadius } from "../rocks.js";

const NOISE = `
  float h3(vec3 p){ p = fract(p*0.3183099+.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float n3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
    return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
  float fbm(vec3 p){ float s=0., a=.5; for(int i=0;i<4;i++){ s+=a*n3(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=.5; } return s; }
  float ss(float a, float b, float x){ float k = clamp((x-a)/(b-a), 0., 1.); return k*k*(3.-2.*k); }
`;

const VERT = `varying vec3 vP; varying vec3 vN; varying vec3 vW;
  void main(){ vP = position; vN = normalize(normalMatrix*normal); vec4 w = modelViewMatrix*vec4(position,1.); vW = w.xyz; // พิกัดกล้อง
    gl_Position = projectionMatrix*w; }`;

// พิกัดผิว p: y = ขั้วเหนือ (ทรงกลมของ Three); หลุม = แอ่ง + ขอบนูน กระจายสามขนาด
const FRAG = NOISE + `
  uniform vec3 A, B; uniform float cr, sc, seed; uniform int mode; uniform vec3 sun; varying vec3 vP; varying vec3 vN; varying vec3 vW;
  float pits(vec3 p, float s){
    vec3 q = p*s + seed, c = floor(q - .5); float h = 0.;
    for (int i=0;i<8;i++){ vec3 g = c + vec3(float(i&1), float((i>>1)&1), float((i>>2)&1));
      vec3 o = g + .5 + (vec3(h3(g), h3(g+7.1), h3(g+13.7)) - .5)*.7; float R = .12 + .34*h3(g+3.3)*h3(g+3.3), d = length(q-o)/R;
      h += d < 1. ? (d*d - 1.)*R*1.5 + .28*R*d*d*d : .28*R*exp(-(d-1.)*5.); }
    return h; }
  float bowl(vec3 p, vec3 o, float R){ float d = length(p-o)/R; return d < 1. ? (d*d-1.)*.22 + .06*d*d*d + .07*exp(-d*d*40.) : .06*exp(-(d-1.)*7.); }
  float rough(vec3 p){
    float h = fbm(p*sc*1.3 + seed)*(mode == 6 ? 0. : mode == 3 ? .02 : mode == 7 || mode == 8 ? .045 : .10);
    if (cr > 0.) h += cr*(pits(p, sc)*.16 + pits(p + 3.7, sc*2.3)*.07);
    if (mode == 13) h += bowl(p, normalize(vec3(.75,.0,.66)), .42)*1.1;                     // Herschel บนมิมัส
    if (mode == 11) h += .05*exp(-p.y*p.y*900.);                                          // สันกลางไออะพีตัส
    if (mode == 3) { float n = fbm(p*3.+seed); h += .012*pow(1.-abs(2.*n3(p*7.+n*3.)-1.), 14.); }
    if (mode == 4 || mode == 14) h += .015*sin(dot(p, vec3(40.,22.,31.)) + 6.*fbm(p*3.)) * ss(.45,.6,fbm(p*2.+seed));
    if (mode == 8) h += .02*pits(p*1.7, 9.);
    return h; }
  void main(){
    vec3 p = normalize(vP), Ng = normalize(vN), L = normalize(sun - vW), V = normalize(-vW);
    // นูนต่ำจากความสูง: ลาดเอียงคิดในพิกัดผิว แล้วเอียงเวกเตอร์ตั้งฉาก
    float e = .006, h0 = rough(p); vec3 T = normalize(cross(p, abs(p.y) > .9 ? vec3(1.,0.,0.) : vec3(0.,1.,0.))), Q = cross(p, T);
    float gx = (rough(normalize(p + T*e)) - h0)/e, gy = (rough(normalize(p + Q*e)) - h0)/e;
    vec3 Tw = normalize(dFdx(vW)), Bw; { // แกนผิวบนฉาก: จากอนุพันธ์จอ (ดาวหมุน/เอียงแบบไหนก็ได้)
      vec3 dpx = dFdx(p), dpy = dFdy(p), wx = dFdx(vW), wy = dFdy(vW); float a = dot(dpx,T), b = dot(dpx,Q), c = dot(dpy,T), d = dot(dpy,Q), k = a*d - b*c;
      k = abs(k) < 1e-14 ? 1e-14 : k; Tw = (wx*d - wy*b)/k; Bw = (wy*a - wx*c)/k; float l = max(length(Tw), 1e-20); Tw /= l; Bw /= l; }
    vec3 N = normalize(Ng - Tw*gx - Bw*gy);

    float n = fbm(p*sc*.7 + seed), f = fbm(p*sc*3. + seed); vec3 c = mix(B, A, ss(.28, .68, n*.75 + f*.25)); float haze = 0.;
    c *= .92 + .25*(h0*4. + .2);
    if (mode == 1) { float m = ss(.50,.60, fbm(p*1.9 + vec3(3.2,1.1,7.4)) + .10*p.z); c = mix(c, vec3(.13,.125,.125), m*.62);      // ทะเลลาวาแห้ง
      vec3 o = normalize(vec3(.12,-.68,.72)); float d = length(p-o), an = atan(dot(p-o, cross(o,vec3(0.,1.,0.))), dot(p-o, vec3(0.,1.,0.)));
      c += vec3(.16)*exp(-d*2.6)*pow(n3(vec3(cos(an)*5., sin(an)*5., 2.)), 2.)*2.; }                                                // รอยสาดรอบไทโค
    if (mode == 2) { c = mix(c, vec3(.93,.90,.74), ss(.55,.7,f)); c = mix(c, vec3(.62,.24,.08), ss(.62,.72,fbm(p*3.4+9.))*.7);
      for (int i=0;i<14;i++){ float k = float(i); vec3 o = normalize(vec3(h3(vec3(k,1.,2.)), h3(vec3(k,5.,3.)), h3(vec3(k,8.,4.)))-.5); float d = length(p-o)/(.05+.05*h3(vec3(k,3.,9.)));
        c = mix(c, vec3(.55,.13,.05), exp(-pow(d-2.2, 2.)*1.4)*step(.6,h3(vec3(k,7.,7.)))*.7); c = mix(c, vec3(.03,.02,.02), ss(1.1,.7,d)); } }
    if (mode == 3) { float w = fbm(p*2.6+seed), l1 = pow(1.-abs(2.*n3(p*4.+w*2.6)-1.), 26.), l2 = pow(1.-abs(2.*n3(p*7.+w*3.+5.)-1.), 34.), l3 = pow(1.-abs(2.*n3(p.zxy*11.+w*4.)-1.), 40.);
      c = mix(c, vec3(.36,.19,.10), clamp(l1*.9 + l2*.7 + l3*.5, 0., .85)); c = mix(c, vec3(.52,.38,.27), ss(.55,.72,w)*.5); }
    if (mode == 4) { c = mix(vec3(.17,.145,.125), c*1.15, ss(.42,.52,fbm(p*2.+seed))); c = mix(c, vec3(.85,.87,.88), ss(.72,.95,abs(p.y))*.5); }
    if (mode == 4 || mode == 5) c += vec3(.55,.55,.53)*ss(.70,.80,n3(p*sc*2.2+31.))*(mode == 5 ? .55 : .3);                          // หลุมใหม่ เห็นน้ำแข็งสว่าง
    if (mode == 6) { c = mix(B, A, .55 + .25*p.y + .1*n); haze = 1.; }
    if (mode == 7) { float st = 0.; for (int i=0;i<4;i++) st += exp(-pow((p.x*.9 + p.z*.25 - .24 + float(i)*.16 + .03*n)*55., 2.)); c = mix(c, vec3(.35,.62,.78), clamp(st,0.,1.)*ss(-.72,-.88,p.y)*.9); }
    if (mode == 8) { float cap = ss(.25,-.25,p.y + (n-.5)*.5); c = mix(vec3(.60,.52,.48)*(.75+.5*f), vec3(.95,.82,.78), cap); c = mix(c, vec3(.18,.14,.13), ss(.66,.74,n3(p*13.))*cap*.6); }
    if (mode == 9) { c = mix(c, vec3(.17,.07,.04), ss(.34,.10,abs(p.y+.12+(n-.5)*.3))*ss(-.2,.35,-p.x + .3*n)*.95);                 // แถบมืดเส้นศูนย์สูตร
      vec3 o = normalize(vec3(.08,.16,.98)), q = p-o; float u = dot(q, normalize(cross(vec3(0.,1.,0.),o))), v = q.y;                 // หัวใจสว่าง
      u /= .37; v = (v+.04)/.37; float k = u*u + v*v - 1., d = k*k*k - u*u*v*v*v + (n-.5)*.25; c = mix(c, vec3(.93,.88,.80)*(.90+.18*f), ss(.16,-.16,d)*step(0.,dot(p,o))); }
    if (mode == 10) { c = mix(c, vec3(.36,.17,.12), ss(.72,.92,p.y+(n-.5)*.14)*.8); c *= 1. - .45*exp(-pow((p.y-.05-.12*sin(atan(p.z,p.x)*2.)-(n-.5)*.2)*26.,2.)); }
    if (mode == 11) { float k = ss(-.12,.12, p.x + (n-.5)*.55 - .25*abs(p.y)); c = mix(A*(.75+.45*f), vec3(.055,.038,.026)*(.8+.7*f), k); }
    if (mode == 12) for (int i=0;i<4;i++){ vec3 o = normalize(i==0 ? vec3(.55,.33,.77) : i==1 ? vec3(.61,.30,.73) : i==2 ? vec3(-.7,.2,.5) : vec3(.1,-.5,-.8)); c = mix(c, vec3(.95,.97,1.), exp(-pow(length(p-o)/(i==0?.045:.022),2.))); }
    if (mode == 14) { vec3 o = normalize(vec3(.35,-.2,.9)); float d = max(abs(dot(p-o,vec3(.8,.6,0.))), abs(dot(p-o,vec3(-.6,.8,0.)))); c *= 1. + .45*sin(d*70.)*ss(.42,.36,d); c *= 1. - .4*exp(-pow((d-.4)*30.,2.)); }
    if (mode == 15) { float d = length(p - normalize(vec3(.3,.78,.55))); c = mix(c, vec3(.85), exp(-pow((d-.10)/.028,2.))*.85); }

    float diff = max(dot(N,L),0.) * ss(-.02,.12,dot(Ng,L)), mu = max(dot(Ng,V),0.);
    vec3 col = c * (.02 + 1.02*diff) * (haze > 0. ? .5+.5*pow(mu,.4) : 1.);
    if (haze > 0.) col += vec3(.45,.42,.62) * pow(1.-mu,4.) * ss(-.25,.4,dot(Ng,L)) * .55;                                         // หมอกสีน้ำเงินที่ขอบไททัน
    gl_FragColor = vec4(col, 1.);
    #include <colorspace_fragment>
  }`;

// ให้ mesh รับแสงจากจุด at (พิกัดโลก; ไม่ส่ง = จุดกำเนิด)
const O = new THREE.Vector3();
export function lit(mesh, at = O) {
  mesh.onBeforeRender = (r, s, cam) => mesh.material.uniforms.sun.value.copy(at).applyMatrix4(cam.matrixWorldInverse);
  return mesh;
}

const seedOf = (id) => [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 997, 7) / 9.97; // 0..100

// look = [สว่าง, มืด, หลุม, ความถี่] กำหนดเองได้ (ดาวเคราะห์นอกระบบ)
export function rockMat(id, look) {
  const k = look ? { a: look[0], b: look[1], craters: look[2], scale: look[3], mode: 0 } : lookOf(id);
  return new THREE.ShaderMaterial({
    uniforms: {
      A: { value: new THREE.Color(k.a) }, B: { value: new THREE.Color(k.b) }, cr: { value: k.craters }, sc: { value: k.scale },
      seed: { value: seedOf(id) }, mode: { value: k.mode }, sun: { value: new THREE.Vector3() },
    },
    vertexShader: VERT, fragmentShader: FRAG,
  });
}

// ทรงกลม หรือก้อนตามรูปทรงจริงโดยประมาณ (พิกัด Three: y = ขั้วเหนือ)
export function rockGeo(id, r, w, h) {
  const g = new THREE.SphereGeometry(r, w, h);
  if (!isLumpy(id)) return g;
  const pos = g.attributes.position, nor = g.attributes.normal;
  const at = (v) => { const l = v.length() || 1, x = v.x / l, y = v.y / l, z = v.z / l; return v.set(x, y, z).multiplyScalar(r * shapeRadius(id, x, -z, y)); };
  const p = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), t = new THREE.Vector3(), d = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    d.fromBufferAttribute(pos, i).normalize();
    t.set(0, 1, 0).cross(d);
    if (t.lengthSq() < 1e-6) t.set(1, 0, 0);
    t.normalize();
    // ตั้งฉากจากผิวจริงรอบจุด (ไม่มีรอยต่อที่เส้นลองจิจูด 0)
    at(p.copy(d));
    at(a.copy(d).addScaledVector(t, 0.02)).sub(p);
    at(b.copy(d).addScaledVector(t.cross(d), 0.02)).sub(p);
    const n = a.cross(b).normalize();
    if (n.dot(d) < 0) n.negate();
    pos.setXYZ(i, p.x, p.y, p.z);
    nor.setXYZ(i, n.x, n.y, n.z);
  }
  g.computeBoundingSphere();
  return g;
}

// สามระดับ: ใกล้ละเอียด ไกลหยาบ (ระยะกล้องเทียบรัศมี r)
const LEVELS = [[72, 48, 0], [28, 18, 30], [12, 8, 120]];
export function rockLod(id, r, keep, mat = keep(rockMat(id)), at) {
  const lod = new THREE.LOD();
  for (const [w, h, k] of LEVELS) {
    const m = lit(new THREE.Mesh(keep(rockGeo(id, r, w, h)), mat), at);
    m.userData.id = id;
    lod.addLevel(m, k * r);
  }
  return lod;
}

// ผิวดาวฤกษ์: เม็ดแก๊สเดือด จุดมืด ขอบมืดลง (ใช้ทั้งดวงอาทิตย์และดาวอื่น)
const STAR_F = NOISE + `
  uniform vec3 A; uniform float t, spots, grain, gain; varying vec3 vP; varying vec3 vN; varying vec3 vW;
  void main(){
    vec3 p = normalize(vP); float mu = max(dot(normalize(vN), normalize(-vW)), 0.);
    float g = fbm(p*grain + vec3(0.,t*.05,0.) + fbm(p*grain*.4 - t*.03)*1.6), m = fbm(p*grain*.22 + t*.012);
    float lat = abs(p.y), s = ss(.80,.87, n3(p*9.+4.)*.86 + .16*n3(p*34.)) * ss(.60,.42,lat) * ss(.03,.12,lat) * spots;
    vec3 c = A * (.72 + .70*g + .30*(m-.5)) * (1. - .75*s);
    c *= mix(vec3(.70,.40,.20), vec3(1.05,1.08,1.18), pow(mu,.6));                          // ขอบดาวเย็นกว่า จึงมืดและแดงกว่า
    c += A * pow(1.-mu,5.) * .35;
    gl_FragColor = vec4(c*gain, 1.);
    #include <colorspace_fragment>
  }`;
export function starMat(hex, time, { spots = 1, grain = 16, gain = 1.25 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { A: { value: new THREE.Color(hex) }, t: time, spots: { value: spots }, grain: { value: grain }, gain: { value: gain } },
    vertexShader: VERT, fragmentShader: STAR_F,
  });
}

// ดาวเคราะห์แก๊ส/มีเมฆหนา (นอกระบบ): แถบตามละติจูด กระแสบิด หมอกที่ขอบ
const GAS_F = NOISE + `
  uniform vec3 A, B; uniform float bands, t, seed; uniform vec3 sun; varying vec3 vP; varying vec3 vN; varying vec3 vW;
  void main(){
    vec3 p = normalize(vP), N = normalize(vN), L = normalize(sun - vW), V = normalize(-vW);
    float w = fbm(vec3(p.x*3., p.y*9., p.z*3.) + seed + t*.02), y = p.y + (w-.5)*.16, b = .5 + .5*sin(y*bands*3.14 + seed), f = fbm(vec3(p.x*7., p.y*26., p.z*7.) + seed);
    vec3 c = mix(B, A, clamp(b*.75 + f*.5 - .12, 0., 1.)); c = mix(c, A*1.1, ss(.6,.95,abs(p.y))*.4);
    float mu = max(dot(N,V),0.), d = max(dot(N,L),0.);
    vec3 col = c*(.02 + 1.0*d)*(.5 + .5*pow(mu,.4)) + A*pow(1.-mu,3.5)*ss(-.2,.5,dot(N,L))*.45;
    gl_FragColor = vec4(col, 1.);
    #include <colorspace_fragment>
  }`;
export function gasMat(id, a, b, bands, time) {
  return new THREE.ShaderMaterial({
    uniforms: { A: { value: new THREE.Color(a) }, B: { value: new THREE.Color(b) }, bands: { value: bands }, t: time, seed: { value: seedOf(id) }, sun: { value: new THREE.Vector3() } },
    vertexShader: VERT, fragmentShader: GAS_F,
  });
}
