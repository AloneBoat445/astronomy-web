#version 300 es
// หลุมดำแบบ Schwarzschild (ประมาณ) : แสงโค้งรอบหลุมดำ + จานพอกพูนมวล
// หน่วย: รัศมีชวาร์ซชิลด์ = 1
precision highp float;

uniform vec2 uRes;      // ขนาด canvas (px)
uniform float uTime;    // เวลา (วินาที)
uniform int uSteps;     // จำนวนก้าวสูงสุดของแสง
uniform vec2 uMouse;    // ตำแหน่งเมาส์ -1..1
uniform vec2 uShift;    // เลื่อนตำแหน่งหลุมดำบนจอ (x ขวา, y ขึ้น)
uniform vec3 uLens;     // เลนส์ที่เมาส์: x,y = พิกเซลบน canvas, z = ความแรง 0..1
#ifdef SGR
uniform vec3 uCam;      // กล้อง: x = มุมราบที่ลากเพิ่ม, y = มุมเงย, z = ระยะ (Rs)
uniform vec3 uS[4];     // ทิศดาว S จากกล้อง (โคจรรอบหลุมดำ)
float gPix = 0.001;     // มุมต่อ 1 พิกเซล (ตั้งใน main)
vec3 gDx, gDy;          // ทิศบนฟ้าเปลี่ยนเท่าไรต่อ 1 px (หลังแสงโค้ง) — ทำให้ดาวกลมบนจอ
#endif

out vec4 outColor;

const int MAX_STEPS = 400;
const float R_IN = 1.95;   // ขอบในของจาน
const float R_OUT = 12.0; // ขอบนอกของจาน

// ---------- noise ----------
float hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float noise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x),
        mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x),
        mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}

float fbm(vec3 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 5; i++) {
    s += a * noise(p);
    p = p * 2.03 + 1.7;
    a *= 0.5;
  }
  return s;
}

#ifdef SGR
// ---------- ฉากหลัง: ใจกลางทางช้างเผือก ----------
// ช่องดาวบนหน้าลูกบาศก์ (2D) + ตรวจช่องข้างเคียง → ดาวไม่ถูกตัดเป็นเส้น
// ดาววัดระยะเป็น "พิกเซลบนจอ" (ผ่าน gDx/gDy) → กลมเสมอ แม้แสงโค้งยืดฟ้ารอบหลุมดำ
// ออฟเซ็ตบนฟ้า dv → ออฟเซ็ตบนจอ (px) แบบเชิงเส้น
vec2 skyToPx(vec3 dv) {
  float a = dot(gDx, gDx), b = dot(gDx, gDy), c = dot(gDy, gDy);
  float det = max(a * c - b * b, 1e-30);
  vec2 r = vec2(dot(gDx, dv), dot(gDy, dv));
  return vec2(c * r.x - b * r.y, a * r.y - b * r.x) / det;
}

vec3 faceDir(float f, vec2 p) {
  if (f < 1.5) return vec3(f < 0.5 ? 1.0 : -1.0, p.x, p.y);
  if (f < 3.5) return vec3(p.x, f < 2.5 ? 1.0 : -1.0, p.y);
  return vec3(p.x, p.y, f < 4.5 ? 1.0 : -1.0);
}

vec3 stars(vec3 d) {
  vec3 a = abs(d);
  float face;
  vec2 fp;
  if (a.x >= a.y && a.x >= a.z) { face = d.x > 0.0 ? 0.0 : 1.0; fp = d.yz / a.x; }
  else if (a.y >= a.z) { face = d.y > 0.0 ? 2.0 : 3.0; fp = d.xz / a.y; }
  else { face = d.z > 0.0 ? 4.0 : 5.0; fp = d.xy / a.z; }

  // ฟ้าถูกบีบ/ขยายโดยเลนส์: ความสว่างดาวตามกำลังขยาย (ใกล้วงแหวนฟ้าถูกบีบ → ดาวจางลง)
  float ar = length(cross(gDx, gDy));
  float mu = clamp(gPix * gPix / max(ar, 1e-30), 0.0, 1.0);
  vec3 col = vec3(0.0);
  for (int l = 0; l < 4; l++) {
    float sc = 38.0 + float(l) * 48.0;
    vec2 c0 = floor(fp * sc);
    float w0 = 0.0426 / sc / gPix;             // รัศมีดาวจริง (px)
    float w = max(0.75, w0);                   // วาดไม่เล็กกว่า ~1 px
    float k = (w0 * w0) / (w * w);             // ดาวเล็กกว่า 1 px: หรี่ลง (แสงรวมเท่าเดิม)
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec3 id = vec3(c0 + vec2(i, j), face * 97.0 + float(l) * 13.1);
        float h = hash(id);
        if (h <= 0.90) continue;
        vec2 sp = (id.xy + 0.2 + 0.6 * vec2(hash(id + 1.3), hash(id + 2.9))) / sc;
        vec2 px = skyToPx(d - normalize(faceDir(face, sp)));
        float b = exp(-dot(px, px) / (w * w)) * pow((h - 0.90) / 0.10, 2.0);
        vec3 tint = mix(vec3(1.0, 0.62, 0.32), vec3(1.0, 0.86, 0.68), hash(id + 3.7));
        tint = mix(tint, vec3(0.75, 0.82, 1.0), step(0.93, hash(id + 8.1)));
        col += b * mu * k * tint * (1.25 - float(l) * 0.22);
      }
    }
  }
  // หมอกฝุ่นสีน้ำตาลส้ม + เลนฝุ่นมืด
  float f = fbm(d * 2.2 + 3.0);
  float lane = smoothstep(0.35, 0.75, fbm(d * 3.4 + 11.0));
  col += vec3(0.05, 0.016, 0.005) * pow(f, 1.6) * (1.0 - 0.75 * lane);
  col *= 1.0 - 0.55 * lane;
  // ดาว S: สว่างฟ้าขาว (แกนกลมบนจอ + แสงนวลรอบ)
  float ws = 0.0047 / gPix;
  for (int i = 0; i < 4; i++) {
    vec3 dv = d - normalize(uS[i]);
    vec2 px = skyToPx(dv);
    col += vec3(0.8, 0.88, 1.0) * (exp(-dot(px, px) / (ws * ws)) * 6.0 * min(mu, 1.0) + exp(-0.5 * dot(dv, dv) * 2.5e3) * 0.25);
  }
  return col;
}

#else
// ---------- ฉากหลัง: ดาว ----------
vec3 stars(vec3 d) {
  vec3 col = vec3(0.0);
  for (int l = 0; l < 3; l++) {
    float sc = 40.0 + float(l) * 55.0;
    vec3 id = floor(d * sc);
    float h = hash(id + float(l) * 13.1);
    if (h > 0.93) {
      // ตำแหน่งดาวในช่อง แล้ววัดมุมกับทิศที่มอง -> ดาวกลม
      vec3 s = normalize(id + 0.5 + (vec3(hash(id + 1.3), hash(id + 2.9), hash(id + 5.1)) - 0.5) * 0.6);
      float ang = (1.0 - dot(d, s)) * sc * sc;
      float b = exp(-ang * 900.0) * (h - 0.93) / 0.07;
      vec3 tint = mix(vec3(0.7, 0.8, 1.0), vec3(1.0, 0.84, 0.66), hash(id + 3.7));
      col += b * tint * (1.3 - float(l) * 0.35);
    }
  }
  col += vec3(0.045, 0.04, 0.075) * pow(fbm(d * 2.5), 3.0);
  return col;
}

#endif
// ---------- จานพอกพูนมวล ----------
vec4 disk(vec3 p, float r, vec3 rayDir) {
  float ang = atan(p.z, p.x);
  float omega = 0.9 * pow(r, -1.5);          // หมุนแบบเคปเลอร์ วงในเร็วกว่า
  float a2 = ang - uTime * omega * 6.0;
  // ลายก๊าซ: ยืดตามแนวการหมุน + ก้อนเมฆ
  vec3 q = vec3(cos(a2) * r, sin(a2) * r, r * 0.9);
  float n = fbm(q * 0.55);
  float clump = fbm(vec3(cos(a2) * r * 0.35, sin(a2) * r * 0.35, r * 0.9) + 7.0);
  float streak = 0.45 + 0.95 * n * (0.6 + 0.8 * clump);

  // ความสว่างตามรัศมี + ขอบนุ่ม
  float x = R_IN / r;
  float prof = pow(x, 1.6) * (1.0 - 0.5 * sqrt(x));
  float edge = smoothstep(R_IN, R_IN + 0.5, r) * (1.0 - smoothstep(R_OUT - 4.5, R_OUT, r));
#ifdef SGR
  float I = prof * edge * streak * 2.1;
#else
  float I = prof * edge * streak * 4.5;
#endif

  // Doppler beaming: ฝั่งที่วิ่งเข้าหากล้องสว่างกว่า
  vec3 vdir = normalize(vec3(-p.z, 0.0, p.x));
  float v = clamp(sqrt(0.5 / r), 0.0, 0.7);
  float g = 1.0 / ((1.0 / sqrt(1.0 - v * v)) * (1.0 - v * dot(vdir, -rayDir)));
  I *= mix(1.0, pow(g, 3.0), 0.45);

  // สี: ส้มแดง (เย็น) -> ส้มทอง -> ขาวร้อน
  float heat = clamp(I * 0.32, 0.0, 1.4);
#ifdef SGR
  vec3 col = mix(vec3(0.7, 0.07, 0.01), vec3(1.0, 0.3, 0.05), smoothstep(0.0, 0.5, heat)); // แดงเข้ม
  col = mix(col, vec3(1.0, 0.78, 0.5), smoothstep(0.5, 1.2, heat));
#else
  vec3 col = mix(vec3(0.85, 0.28, 0.06), vec3(1.0, 0.62, 0.25), smoothstep(0.0, 0.5, heat));
  col = mix(col, vec3(1.0, 0.93, 0.82), smoothstep(0.45, 1.1, heat));
#endif

  float alpha = clamp(I * 1.1, 0.0, 1.0) * 0.95;
  return vec4(col * I, alpha);
}

// ---------- กล้อง ----------
mat3 lookAt(vec3 ro, vec3 ta) {
  vec3 f = normalize(ta - ro);
  vec3 r = normalize(cross(f, vec3(0.0, 1.0, 0.0)));
  vec3 u = cross(r, f);
  return mat3(r, u, f);
}

void main() {
  // ขนาดหลุมดำอิงความกว้าง: จอแนวตั้งซูมออก, จอสูงเกิน 16:9 ไม่ขยาย
  float base = uRes.x < uRes.y ? uRes.x * 0.85 : min(uRes.y, uRes.x * 0.5625);
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / base;
  uv -= uShift;

  // เมาส์เป็นมวลเล็ก ๆ: ดัดแสงรอบตัว (เลนส์ความโน้มถ่วงแบบย่อ)
  vec2 lp = (uLens.xy - 0.5 * uRes) / base - uShift;
  vec2 dp = uv - lp;
  float d2 = dot(dp, dp);
  uv -= uLens.z * 0.0016 * dp / (d2 + 0.0009);

#ifdef SGR
  // กล้องจาก uCam: มองเฉียงลง, ซูมได้ 6–73 Rs (ตรงกับ bhBasis ใน bh.js)
  float az = 0.55 + uTime * 0.01 + uCam.x;
  float el = uCam.y;
  float dist = uCam.z;
  gPix = 1.0 / (base * 2.2);
#else
  float az = 0.55 + uTime * 0.015 + uMouse.x * 0.12;
  float el = 0.075 + uMouse.y * 0.04;           // มองเกือบขนานกับจาน แบบ Interstellar
  float dist = 30.0;
#endif
  vec3 ro = dist * vec3(cos(el) * cos(az), sin(el), cos(el) * sin(az));
  vec3 rd = lookAt(ro, vec3(0.0)) * normalize(vec3(uv, 2.2));

  vec3 pos = ro;
  vec3 vel = rd;
  float h2 = dot(cross(pos, vel), cross(pos, vel));
  vec3 col = vec3(0.0);
  float alpha = 0.0;
  float rmin = 1e9;
  bool captured = false;

  for (int i = 0; i < MAX_STEPS; i++) {
    if (i >= uSteps) break;
    float r = length(pos);
    if (r < 1.0) { captured = true; break; }
    rmin = min(rmin, r);
#ifdef SGR
    float dt = clamp(0.08 * (r - 0.9), 0.015, max(1.2, 0.1 * r)); // กล้องไกล ~73 Rs: ก้าวยาวตามระยะ
#else
    float dt = clamp(0.08 * (r - 0.9), 0.015, 1.2);
#endif
    vec3 prev = pos;
    vel += -1.5 * h2 * pos / pow(r, 5.0) * dt;  // สมการโค้งของแสง
    pos += vel * dt;

    // แสงตัดผ่านระนาบจาน (y = 0)
    if (prev.y * pos.y < 0.0) {
      vec3 hit = mix(prev, pos, prev.y / (prev.y - pos.y));
      float hr = length(hit.xz);
      if (hr > R_IN && hr < R_OUT) {
        vec4 d = disk(hit, hr, normalize(vel));
        col += (1.0 - alpha) * d.rgb;
        alpha += (1.0 - alpha) * d.a;
        if (alpha > 0.98) break;
      }
    }
#ifdef SGR
    if (r > max(45.0, 1.6 * uCam.z) && dot(pos, vel) > 0.0) break;   // หลุดออกไปแล้ว (กล้องไกลได้ถึง ~73 Rs)
#else
    if (r > 45.0 && dot(pos, vel) > 0.0) break;   // หลุดออกไปแล้ว
#endif
  }

#ifdef SGR
  vec3 fd = normalize(vel);
  gDx = dFdx(fd);   // นอก if: อนุพันธ์ต้องคำนวณทุกพิกเซลพร้อมกัน
  gDy = dFdy(fd);
  if (!captured) col += (1.0 - alpha) * stars(fd);
#else
  if (!captured) col += (1.0 - alpha) * stars(normalize(vel));
#endif

  // วงแหวนโฟตอนเรืองแสงบาง ๆ
  float ring = exp(-pow((rmin - 1.5) * 9.0, 2.0));
#ifdef SGR
  col += vec3(1.0, 0.6, 0.3) * ring * 0.5 * (1.0 - alpha);
#else
  col += vec3(1.0, 0.88, 0.7) * ring * 0.5 * (1.0 - alpha);
#endif

  // tone map + vignette
#ifdef SGR
  col = 1.0 - exp(-col * 1.45);
#else
  col = 1.0 - exp(-col * 1.6);
#endif
  col *= 1.0 - 0.35 * dot(uv * 0.9, uv * 0.9);
#ifdef SGR
  // เอาต์พุต linear (OutputPass แปลง sRGB ให้)
#else
  col = pow(col, vec3(0.4545));
#endif
  outColor = vec4(col, 1.0);
}
