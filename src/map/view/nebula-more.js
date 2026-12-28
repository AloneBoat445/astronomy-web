// แบบเมฆเพิ่ม (2026-12-28): samp(p, e, x) เหมือน nebula-view.js — พิกัดเมฆ รัศมี 1, y = ขึ้น
// ค่าที่ต่างกันต่อเมฆส่งเป็น uniform (P = พารามิเตอร์, cA/cB/cC = สี linear)
const PAR = `uniform vec4 P; uniform vec3 cA, cB, cC, seed;
    float ridge(vec3 p){ return 1.-abs(2.*n3(p)-1.); }`;

export const MORE = {
  // ซากซูเปอร์โนวา: เปลือกเส้นใย (P = รัศมีเปลือก, ความหนา, ขาดช่วง, ขอบคลื่นกระแทก)
  shell: PAR + `void samp(vec3 p, out vec3 e, out float x){ float n = fbm(p*2.1+seed), r = length(p)+(n-.47)*.34; e = vec3(0.); x = 0.; if (length(p) > 1.) return;
      vec3 w = p*mix(1.9,3.1,step(.3,P.w)) + 1.9*vec3(n, fbm(p*2.1+2.+seed), fbm(p*1.9+13.));
      float f1 = ridge(w*1.5), f2 = ridge(w*3.1+5.), f3 = ridge(w*6.3+9.);
      float f = pow(f1,18.)*1.3 + pow(f1*f2,8.)*3. + pow(f2*f3,10.)*2.2;
      f *= gs((r-P.x)/P.y)*smoothstep(P.z, P.z+.16, fbm(p*1.25+seed+5.))*smoothstep(1.,.93,length(p));
      vec3 c = mix(cA, cB, smoothstep(.40,.60,fbm(p*2.3+9.+seed)));
      float rim = gs((length(p)+(n-.47)*.08-.93)/.018)*(.3+1.4*ridge(p*9.))*P.w;
      e = c*f*3.2*(1.-.45*step(.3,P.w)) + cC*rim*.9; x = f*1.4; }`,
  // เนบิวลาดาวเคราะห์มองเกือบตรงแกน (P = รัศมีวง, ความหนา, แฉก/ปม, ยืดแกนตั้ง) cA ใน cB วง cC นอก
  pn: PAR + `void samp(vec3 p, out vec3 e, out float x){ float n = fbm(p*4.+seed), a = atan(p.y,p.x); e = vec3(0.); x = 0.;
      float d = length(vec3(p.x, p.y*P.w, p.z*.7)) + (n-.47)*.16, z = abs(p.z), tall = 1.-smoothstep(.12,.55,z);
      vec3 dir = vec3(cos(a), sin(a), 0.);
      float knot = pow(ridge(dir*9.+vec3(0.,0.,p.z*6.)+n), 3.)*ridge(dir*23.+seed), str = mix(1., .25+2.1*knot, P.z*smoothstep(P.x-.12,P.x,d));
      float w = gs((d-P.x)/P.y)*tall, w2 = gs((d-P.x-.17)/(P.y*.6))*tall*ridge(vec3(dir.xy*2.2,p.z*2.)+seed), in_ = gs(d/(P.x*.85))*(1.-.6*smoothstep(.1,.6,z)), hal = gs((d-.86)/.09)*pow(ridge(dir*4.+seed),3.)*tall;
      vec3 c = mix(cA, cB, smoothstep(P.x-.14,P.x,d)); c = mix(c, cC, smoothstep(P.x+.02,P.x+.15,d));
      e = c*(w*(.5+1.1*ridge(p*8.+n*3.))*str + w2*.7*str)*.85 + cA*in_*(.35+.9*n)*.62 + cC*hal*.12; x = w*.9; }`,
  // ดัมเบลล์: ก้อนรี สว่างเป็นรูปแกนแอปเปิล
  dumbbell: PAR + `void samp(vec3 p, out vec3 e, out float x){ float n = fbm(p*3.4+seed), r = length(p*vec3(1.05,1.2,1.2))+(n-.47)*.2; e = vec3(0.); x = 0.; if (r > 1.) return;
      float s = abs(p.y)/(length(p)+1e-3), core = smoothstep(.45,.85,s+(n-.47)*.5)*smoothstep(.86,.62,r), edge = gs((r-.68)/.09)*smoothstep(.4,.75,s);
      float k = .4+1.3*pow(ridge(p*6.+n*2.),3.);
      e = cA*core*k*.62 + cB*edge*k*.72 + cC*smoothstep(1.,.5,r)*(.3+n)*.16; x = (core+edge)*.7; }`,
  // ตาแมว: เปลือกรีซ้อนกัน + วงบาง ๆ รอบนอก
  cat: PAR + `float el(vec3 p, vec3 s, float r, float t){ return gs((length(p*s)-r)/t); }
    void samp(vec3 p, out vec3 e, out float x){ float n = fbm(p*5.+seed), r = length(p); e = vec3(0.); x = 0.; vec3 q = p + (n-.47)*.07;
      vec3 a = vec3(q.x*.80+q.y*.6, -q.x*.6+q.y*.80, q.z), b = vec3(q.x*.70-q.y*.714, q.x*.714+q.y*.70, q.z);
      float s1 = el(a, vec3(1.,2.,1.9), .34, .030), s2 = el(b, vec3(1.,1.75,1.8), .30, .034), s3 = el(q, vec3(1.5,1.5,1.5), .20, .03), in_ = gs(r/.24);
      float cap = gs((abs(a.x)-.36)/.05)*gs(length(a.yz)/.10), k = .5+1.*ridge(p*13.+n*3.);
      float halo = pow(.5+.5*cos(r*68.),6.)*smoothstep(.40,.46,r)*smoothstep(1.,.5,r);
      e = (cA*s1 + cB*s2 + cA*s3*.8)*k*1.25 + cA*in_*.25*(.4+n) + cC*cap*2.4*k + cB*halo*.13*(.5+n); x = (s1+s2+s3)*2.; }`,
  // ปีกผีเสื้อ: กรวยสองข้างตามแกน x + จานฝุ่นกลาง
  wings: PAR + `void samp(vec3 p, out vec3 e, out float x){ e = vec3(0.); x = 0.; if (length(p) > 1.) return;
      float a = abs(p.x), n = fbm(p*3.+seed), hw = .05+.60*pow(a,.75)*(1.+(n-.47)*.9), r = length(p.yz*vec2(1.,1.25)), q = r/hw;
      float st = fbm(vec3(p.x*2.4, p.yz/hw*2.6)+seed), fil = pow(ridge(vec3(p.x*3.5, p.yz/hw*3.)+n*1.5),5.);
      float in_ = smoothstep(1.12,.7,q), wall = gs((q-.88)/.17), end = smoothstep(1.,.45,a+(st-.47)*.5);
      vec3 c = mix(cA, cB, smoothstep(.08,.42,a+(n-.47)*.4)); c = mix(c, cC, smoothstep(.5,.95,a+(st-.47)*.5));
      e = c*end*(wall*(.35+2.2*fil+st*.6)+in_*(.06+.5*fil*st))*1.7*(.35+.65*smoothstep(0.,.12,a)) + cA*gs(length(p)/.10)*2.;
      float tor = gs((length(p.yz)-.13)/.06)*gs(p.x/.045); x = wall*.8 + tor*30.; }`,
  // โฮมุนคูลัส (อีตาคารินี): สองพูฝุ่นทึบ + แผ่นรอบเอว
  homunculus: PAR + `float lobe(vec3 p){ vec3 q = vec3(p.x, abs(p.y)-.44, p.z); return length(q*vec3(1.,.95,1.)); }
    void samp(vec3 p, out vec3 e, out float x){ float n = fbm(p*5.+seed), m = fbm(p*13.+n*2.); e = vec3(0.); x = 0.; float d = lobe(p)+(n-.47)*.13+(m-.47)*.07;
      float sh = gs((d-.38)/.045), in_ = smoothstep(.38,.3,d), lit = .35+.9*gs(length(p)/.75), dark = smoothstep(.40,.62,m);
      vec3 c = mix(cA, cB, smoothstep(.1,.9,abs(p.y)+(n-.47)*.6));
      float r = length(p.xz), a = atan(p.z,p.x), sk = gs(p.y/.045)*smoothstep(.98,.35,r)*smoothstep(.08,.2,r)*pow(ridge(vec3(cos(a),sin(a),0.)*5.+vec3(0.,0.,r*2.)),3.);
      e = c*sh*lit*(1.25-1.1*dark)*2.3 + cC*sk*1.5 + cA*gs(length(p)/.10)*1.5; x = sh*8.+in_*.8+sk*1.2; }`,
  // หัวม้า: เงาฝุ่นหน้าม่านไฮโดรเจนแดง
  horse: PAR + `float cap(vec3 p, vec3 a, vec3 b, float ra, float rb){ vec3 ab=b-a; float k=clamp(dot(p-a,ab)/dot(ab,ab),0.,1.); return length(p-a-ab*k)-mix(ra,rb,k); }
    float smin(float a, float b, float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
    float body(vec3 p){ float s = cap(p, vec3(.24,-.80,0.), vec3(.13,.02,0.), .36,.21);
      s = smin(s, cap(p, vec3(.10,.14,0.), vec3(-.14,.16,.02), .21,.13), .12);
      s = smin(s, cap(p, vec3(-.14,.15,.02), vec3(-.30,-.02,.02), .12,.075), .06);
      s = smin(s, cap(p, vec3(.04,.28,0.), vec3(.02,.40,0.), .07,.025), .05);
      s = smin(s, p.y+.60+.10*sin(p.x*4.+1.), .16); return s; }
    void samp(vec3 p, out vec3 e, out float x){ float r = length(p), sh = smoothstep(1.,.45,r+(fbm(p*2.+4.)-.47)*.5)*smoothstep(1.,.9,r); e = vec3(0.); x = 0.; if (sh <= 0.) return;
      float n = fbm(p*3.+seed), st = fbm(vec3(p.x*7.+n, p.y*1.1, p.z*3.));
      e = cA*gs((p.z+.45)/.26)*(.25+1.5*st*st+.5*n)*sh*1.5;
      float s = body(p); if (s > .3) return; s += (n-.47)*.20 + (fbm(p*9.)-.47)*.09;
      float in_ = smoothstep(.02,-.03,s), rim = gs((s-.01)/.022)*smoothstep(-.2,.5,p.y+.2);
      e = mix(e, cC*(.3+n)*.6*sh, in_) + cB*rim*.8*sh; x = in_*40.*sh; }`,
  // SN 1987A: วงในเป็นลูกปัด + วงนอกสองวง + เศษดาวตรงกลาง
  rings: PAR + `void samp(vec3 p, out vec3 e, out float x){ float a = atan(p.z,p.x), r = length(p.xz); x = 0.;
      float bead = .35+2.4*pow(.5+.5*cos(a*26.+3.*n3(vec3(cos(a),sin(a),0.)*3.)),4.);
      float t1 = gs(length(vec2(r-.30,p.y))/.022), g1 = gs(length(vec2(r-.30,p.y))/.07);
      float o = length(vec2(r-.62-.05*n3(p*3.), abs(p.y)-.50)), t2 = gs(o/.018), n = fbm(p*9.+seed);
      float ej = gs(length(p*vec3(1.7,.95,1.7))/.13)*(.3+1.6*n);
      e = cA*(t1*bead*6. + g1*.5) + cB*t2*1.5*(.5+n) + cC*ej*3.; }`,
  // ฟองแฟร์มี: สองพูเหนือ/ใต้ใจกลาง ขอบสว่างกว่าเนื้อ
  fermi: PAR + `void samp(vec3 p, out vec3 e, out float x){ float n = fbm(p*3.+seed), y = abs(p.y); x = 0.;
      float d = length(vec3(p.x, (y-.49)*.86, p.z)/.42)+(n-.47)*.14, neck = smoothstep(0.,.12,y);
      e = mix(cA, cB, smoothstep(0.,.9,y))*(smoothstep(1.02,.8,d)*(.12+.35*n)+gs((d-.93)/.06)*.8)*neck*smoothstep(0.,.35,y+.12)*.5; }`,
  // ฮาโลสสารมืด: หนาแน่นใกล้ใจกลาง จางออก + ก้อนย่อย
  halo: PAR + `void samp(vec3 p, out vec3 e, out float x){ float r = length(p); x = 0.; float n = fbm(p*2.6+seed);
      float lump = pow(ridge(p*4.3+n), 14.)*.5;
      e = mix(cA, cB, smoothstep(0.,.8,r))*(.050/(.10+r*r)+lump*.22)*smoothstep(1.,.35,r)*(.45+1.*n)*.55; }`,
};
