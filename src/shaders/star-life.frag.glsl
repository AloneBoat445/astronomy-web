#version 300 es
// ชีวิตของดาวฤกษ์ในภาพเดียว: uS เดินจาก 0 (เมฆก๊าซ) ถึง 6 (สิ่งที่เหลือ)
precision highp float;
uniform vec2 uRes, uShift; uniform float uTime, uS, uRad, uFlash; uniform vec3 uCol; uniform int uKind; // 0 = ดวงอาทิตย์, 1 = ดาวนิวตรอน, 2 = หลุมดำ
out vec4 o;
float sq(float x){return x*x;} // pow() ของเลขติดลบไม่มีนิยามใน GLSL
float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13+p.y);}
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n2(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float f2(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n2(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
float f3(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n3(p);p=p*2.03+1.7;a*=.5;}return s;}
float ridge(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){float n=1.-abs(2.*n3(p)-1.);s+=a*n*n*n;p=p*2.1+2.3;a*=.55;}return s;}
float sat(float x){return clamp(x,0.,1.);}
vec3 bg(vec2 uv,float px){
 vec3 c=vec3(0.);
 for(int l=0;l<3;l++){float sc=9.+float(l)*9.;vec2 q=uv*sc+float(l)*7.7,id=floor(q);float k=h2(id+float(l)*31.);
  if(k>.55){vec2 s=.25+.5*vec2(h2(id+1.7),h2(id+4.3));vec2 d=(fract(q)-s)/sc;float w=max(.0011,px*.75);
   c+=exp(-dot(d,d)/(w*w))*pow((k-.55)/.45,3.)*mix(vec3(1.,.8,.6),vec3(.75,.84,1.),h2(id+9.))*(1.2-float(l)*.25);}}
 return c;
}
// เมฆก๊าซ: ความหนาแน่น + แสงจากดาวที่กำลังเกิดข้างใน
vec3 cloud(vec2 uv,float zoom,float lit,out float dens){
 vec2 q=uv*zoom+vec2(3.7,1.9); float t=uTime*.006;
 vec2 w=vec2(f2(q*1.1+t),f2(q*1.1+vec2(5.2,1.3)-t));
 float a=f2(q*1.3+2.1*w), b=f2(q*2.6+w*1.4+7.);
 dens=smoothstep(.34,.78,a+.18*b);
 float dust=smoothstep(.42,.72,f2(q*1.7+w*2.4+13.));
 float near=exp(-dot(uv,uv)*2.6);
 vec3 c=mix(vec3(.055,.030,.034),vec3(.50,.19,.13),smoothstep(.2,.95,dens));
 c=mix(c,vec3(.92,.56,.32),pow(dens*b*1.5,2.2)*.8);
 c+=vec3(.05,.09,.15)*(1.-dens)*smoothstep(.35,.7,b)*.7;
 c*=.10+1.25*near*lit+.42*dens*dens; c*=1.-.93*dust; c=mix(vec3(dot(c,vec3(.33))),c,1.35);
 return c;
}
vec3 surface(vec2 p,float R,float big){ // p = ตำแหน่งบนดาว, big = 0 ดาวปกติ .. 1 ดาวยักษ์
 float r2=dot(p,p)/(R*R); float z=sqrt(max(0.,1.-r2)); vec3 n=vec3(p/R,z);
 float a=uTime*mix(.05,.012,big); n.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*n.xz;
 float g=f3(n*mix(9.,2.6,big)+uTime*.03), g2=f3(n*mix(22.,7.,big)-uTime*.02);
 float sp=smoothstep(.36,.62,g); float v=mix(.62+.62*g*g2*2.+.12*sp,.34+.62*smoothstep(.22,.78,.62*g+.38*g2)+.42*pow(g2,2.)*g,big);
 float limb=mix(.42,.16,big)+(1.-mix(.42,.16,big))*pow(z,.62);
 vec3 c=uCol*v*limb; c=mix(c,c*mix(vec3(.92,.42,.28),vec3(1.18,1.05,1.0),smoothstep(.35,1.05,v)),big); return c*mix(1.5,1.45,big);
}
vec3 onion(float x,float ang,vec2 p){
 float wob=.012*(f2(vec2(cos(ang),sin(ang))*2.6+x*5.+uTime*.02)-.5);x+=wob*2.;
 vec3 c; float e=1.;
 if(uKind==0){ c=x<.26?vec3(.80,.88,1.)*1.25:x<.33?vec3(1.,.80,.50):x<.52?vec3(.86,.46,.20)*.85:vec3(.52,.17,.08)*.8;
  e=min(abs(x-.26),min(abs(x-.33),abs(x-.52)));
 } else { c=x<.13?vec3(.90,.95,1.)*1.45:x<.23?vec3(1.,.93,.76)*1.15:x<.35?vec3(1.,.79,.46):x<.45?vec3(.98,.62,.30)*.9:x<.57?vec3(.86,.44,.20)*.82:x<.75?vec3(.66,.27,.13)*.75:vec3(.42,.12,.07)*.72;
  e=min(min(min(abs(x-.13),abs(x-.23)),min(abs(x-.35),abs(x-.45))),min(abs(x-.57),abs(x-.75)));}
 c*=.78+.5*f2(p*16.+uTime*.05); c*=.55+.45*smoothstep(.0,.012,e); return c;
}
void main(){
 vec2 uv=(gl_FragCoord.xy-.5*uRes)/uRes.y-uShift; float px=1./uRes.y, r=length(uv), ang=atan(uv.y,uv.x);
 float s=uS; vec3 col=vec3(0.);
 // ดาวพื้นหลัง (หลุมดำดัดแสงรอบตัว)
 float bh=uKind==2?smoothstep(5.2,5.8,s):0.; vec2 suv=uv;
 if(bh>0.) suv=uv*(1.-bh*.0195/max(r*r,1e-4));
 col+=bg(suv+uShift,px);
 // 0-2: เมฆก่อเกิดดาว ค่อย ๆ ถูกเป่าหาย
 float wc=1.-smoothstep(1.35,2.,s);
 if(wc>.01){float d;vec3 c=cloud(uv,mix(1.35,.62,smoothstep(0.,1.,s)),.5+.9*smoothstep(.2,1.,s),d);
  float hole=smoothstep(1.2,2.,s)*1.6; float keep=smoothstep(hole*.55,hole*.55+.35,r+1e-3); keep=mix(1.,keep,step(1.2,s));
  col=mix(col*(1.-.85*d*wc),col*(1.-.6*d)+c*1.25,wc*keep);}
 // 1: ดาวเกิดใหม่ + จานฝุ่น + ลำก๊าซ
 float wp=smoothstep(.35,.95,s)*(1.-smoothstep(1.25,1.75,s));
 if(wp>.01){float ca=cos(.42),sa=sin(.42);vec2 p=mat2(ca,-sa,sa,ca)*uv; float dr=length(vec2(p.x,p.y*4.6));
  float sw=f2(vec2(dr*26.,3.+.6*sin(ang+6.*dr-uTime*.1))); float dk=(1.-smoothstep(.10,.36,dr))*smoothstep(.015,.05,dr);
  vec3 dc=mix(vec3(.72,.30,.13),vec3(1.,.80,.55),exp(-dr*13.))*(.35+1.1*sw)*(.35+2.2*exp(-dr*9.));
  float cone=abs(p.x)/(.012+.10*abs(p.y)); float kn=.35+1.2*f2(vec2(p.x*9.,abs(p.y)*9.-uTime*.25));
  float jet=exp(-cone*cone*1.6)*exp(-abs(p.y)*4.2)*smoothstep(.01,.05,abs(p.y))*kn;
  col+=wp*vec3(.55,.62,.78)*jet*.95; col=mix(col,dc,wp*dk*.92);
  col+=wp*vec3(1.,.76,.48)*(.0012/(r*r+.0009)+.22*exp(-r*9.));}
 // ตัวดาว
 if(uRad>.0035){float big=smoothstep(2.2,2.9,s)*(1.-smoothstep(4.5,5.,s)); float R=uRad*(1.+big*.022*(f2(vec2(cos(ang),sin(ang))*1.6+4.+uTime*.02)-.5)*2.);
  float cut=smoothstep(3.35,3.9,s)*(1.-smoothstep(4.42,4.6,s));
  float m=1.-smoothstep(R-px,R+px,r); vec3 c=vec3(0.);
  if(m>0.){c=surface(uv,R,big); if(cut>0.){float x=r/R; c=mix(c,onion(x,ang,uv),cut*(1.-smoothstep(.955,.985,x)));}}
  float d=max(0.,r-R); vec3 halo=uCol*(.42*exp(-d/(.012+.10*uRad))*(.6+.8*f2(vec2(cos(ang),sin(ang))*(5.-d*4.)+uTime*.03))+.075*exp(-d*5.5));
  float show=smoothstep(1.2,1.8,s); col=mix(col+halo*show*(1.-.35*cut),c,m*show);}
 // 5-6: เปลือกก๊าซที่ระเบิดออก / ที่ดาวค่อย ๆ ปล่อย
 float st=uKind==0?4.5:4.72; float ex=sat((s-st)/(6.-st));
 if(ex>0.){float R=(uKind==0?.62:.95)*pow(ex,.62)+.02; vec2 p=uv/R; float q=dot(p,p); float fade=(1.-.42*ex)*smoothstep(0.,.05,ex);
  if(q<1.){float z=sqrt(1.-q); vec3 a=vec3(p,z),b=vec3(p,-z);
   if(uKind==0){ vec2 e=mat2(.82,-.57,.57,.82)*p; e.x*=1.16; float th=atan(e.y,e.x); vec2 cs=vec2(cos(th),sin(th));
     float rr=length(e)*(1.+.16*(f3(vec3(cs*1.6,2.))-.47)); float ray=ridge(vec3(cs*7.,rr*1.1)), knot=f3(vec3(cs*3.2,rr*4.)+3.), veil=f3(vec3(e*2.6,ex*2.));
     float inner=smoothstep(.02,.40,rr)*(1.-smoothstep(.46,.72,rr)), rim=exp(-sq((rr-.70)/.10)), haze=(1.-smoothstep(.62,1.,rr))*smoothstep(.55,.75,rr);
     col+=fade*(vec3(.13,.30,.33)*inner*(.35+1.1*veil)*(.7+.6*ray)+vec3(.62,.66,.42)*exp(-sq((rr-.56)/.09))*.30*(.5+veil)
       +vec3(.88,.33,.17)*rim*(.25+1.25*knot)*(.65+.9*ray)+vec3(.45,.13,.09)*haze*(.3+1.1*ray)*.7); }
   }
  if(uKind!=0){ vec3 hot=mix(vec3(1.,.90,.74),vec3(.95,.38,.15),smoothstep(.12,.6,ex)); float th=ang;
   for(int k=0;k<4;k++){ float fk=float(k), Rk=1.-.19*fk; vec2 pd=p/Rk;
    float lump=f3(vec3(cos(th),sin(th),fk*3.1)*1.7+fk)-.47, fing=ridge(vec3(cos(th),sin(th),fk)*4.5+2.*fk);
    float edge=1.+.30*lump+.13*(fing-.35); float qq=dot(pd,pd)/(edge*edge); if(qq>=1.) continue;
    float z=sqrt(1.-qq); vec3 n=vec3(pd/edge,z), w=n*1.9+fk*4.7; w+=1.1*vec3(f3(w+3.),f3(w+9.),f3(w+15.));
    float fil=ridge(w*1.55), blob=smoothstep(.30,.72,f3(w*1.1+20.));
    float lk=min(1./max(z,.30),2.6)*.36; vec3 tone=k==0?vec3(.92,.30,.16):k==1?hot:k==2?mix(hot,vec3(.62,.70,.62),.45*ex):vec3(.50,.62,.80);
    col+=fade*tone*(pow(fil,1.5)*2.1*blob+.16*blob)*lk*mix(2.0,.95,ex)*(uKind==2?.55:1.); }
   col+=fade*mix(vec3(1.,.86,.66),vec3(.26,.34,.48),ex)*exp(-q*3.2)*(.25+.55*(1.-ex))*(uKind==1?1.:.45);
  }
 }
 // 6: สิ่งที่เหลือ
 float wr=smoothstep(uKind==0?4.9:5.15,5.7,s);
 if(wr>0.){
  if(uKind==0) col+=wr*vec3(.80,.89,1.)*(.00016/(r*r+.00003)+.05*exp(-r*30.));
  if(uKind==1){ float a=uTime*.55; vec2 d=normalize(vec2(cos(a),.42*sin(a)+.35)); float al=dot(uv,d),pr=abs(uv.x*d.y-uv.y*d.x);
   float beam=exp(-pow(pr/(.004+.055*abs(al)),2.))*exp(-abs(al)*3.4); col+=wr*vec3(.62,.76,1.)*beam*.75; col+=wr*vec3(.84,.91,1.)*(.00012/(r*r+.00002)+.10*exp(-r*22.)); }
  if(uKind==2){ float R=.088; col*=1.-bh*(1.-smoothstep(R-px*1.5,R+px*1.5,r)); col+=bh*vec3(1.,.80,.56)*(exp(-sq((r-R*1.03)/.0022))*.85+.10*exp(-abs(r-R*1.1)*42.)*step(R,r)); }
 }
 col=mix(col,vec3(1.35,1.25,1.1),uFlash);
 col=1.-exp(-col*1.35); o=vec4(pow(col,vec3(.4545))+(h2(gl_FragCoord.xy)-.5)/255.,1.);
}
