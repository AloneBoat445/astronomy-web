#version 300 es
// ภาพที่คนกำลังตกเห็น: เปิดตารางเส้นทางแสงที่คำนวณไว้แล้ว (src/story/fall/physics.js)
// หน่วย: รัศมีชวาร์ซชิลด์ = 1, จานก๊าซอยู่ระนาบ y = 0
precision highp float;
uniform vec2 uRes; uniform float uTime, uR, uEdge, uTan; uniform vec2 uShift;
uniform vec3 uEr, uF, uRt, uUp; uniform highp sampler2D uPath, uEnd;
out vec4 o;
const float PI=3.14159265, PHIMAX=9.42477796;
float sq(float x){return x*x;} // pow() ของเลขติดลบไม่มีนิยามใน GLSL
float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*noise(p);p=p*2.03+1.7;a*=.5;}return s;}
vec3 stars(vec3 d,float px){
 vec3 c=vec3(0.);
 for(int l=0;l<3;l++){
  float sc=34.+float(l)*46.; vec3 cell=floor(d*sc); float k=h(cell+float(l)*13.1);
  if(k>.9){vec3 s=normalize(cell+.5+(vec3(h(cell+1.3),h(cell+2.9),h(cell+5.1))-.5)*.5);
   if(floor(s*sc)!=cell) continue; // จุดดาวหลุดออกนอกช่อง = ภาพดาวแหว่ง
   float w=max(.0022,px*.8); vec3 dv=d-s; float b=exp(-dot(dv,dv)/(w*w))*pow((k-.9)/.1,2.);
   c+=b*mix(vec3(1.,.82,.62),vec3(.75,.83,1.),h(cell+3.7))*(1.5-float(l)*.3);}
 }
 vec3 pole=normalize(vec3(.25,.92,-.3)); float band=exp(-sq(dot(d,pole)*3.2));
 float n=fbm(d*4.+3.), lane=smoothstep(.42,.7,fbm(d*7.+11.));
 c+=vec3(.075,.05,.036)*band*n*n*1.6*(1.-.85*lane)+vec3(.004,.005,.010)*fbm(d*2.);
 return c;
}
vec3 tint(float g){ return g>1. ? mix(vec3(1.),vec3(.72,.85,1.25),clamp((g-1.)*.9,0.,1.))
                               : mix(vec3(1.),vec3(1.2,.55,.32),clamp((1.-g)*1.6,0.,1.)); }
const float LOOP=26.; // วินาทีต่อรอบของลายก๊าซ
float gas(float ang,float r){
 vec3 q=vec3(cos(ang)*r,sin(ang)*r,r*.9);
 return .35+1.1*fbm(q*.6)*(.5+fbm(vec3(q.xy*.35,r*1.4)+7.));
}
void main(){
 vec2 uv=(gl_FragCoord.xy-.5*uRes)/uRes.y - uShift;
 vec3 n=normalize(uF+(uRt*uv.x+uUp*uv.y)*2.*uTan);
 float c=clamp(dot(n,uEr),-1.,1.), psi=acos(c);
 vec3 tv=n-c*uEr; float tl=length(tv); vec3 t=tl>1e-5?tv/tl:uUp;
 float v=sqrt(1./uR), e=1.+v*c;
 float row = psi<uEdge ? (1.-sqrt(max(0.,1.-psi/uEdge)))*.5 : .5+.5*sqrt((psi-uEdge)/(PI-uEdge));
 bool sky = psi<uEdge;
 float rr = sky ? min(row,.5-.5/256.) : max(row,.5+.5/256.);
 vec3 col=vec3(0.); float a=0.;
 float phi0=atan(-uEr.y,t.y); phi0=mod(phi0,PI);
 float b = e>0. ? uR*sin(psi)/e : 0.;
 vec3 nrm=cross(uEr,t);
 for(int i=0;i<3;i++){
  float phi=phi0+float(i)*PI; if(phi>PHIMAX||e<=0.) break;
  float u=texture(uPath,vec2((phi/PHIMAX*255.+.5)/256.,rr)).r;
  if(u<=0.) continue; float r=1./u; if(r<3.||r>12.) continue;
  vec3 p=r*(cos(phi)*uEr+sin(phi)*t);
  float om=sqrt(.5/(r*r*r)), ly=-b*nrm.y;
  float g=(1./e)/((1.-om*ly)/sqrt(1.-1.5/r));
  // วงในหมุนเร็วกว่าวงนอก ลายจึงถูกม้วนละเอียดขึ้นเรื่อย ๆ จนเป็นเม็ดทราย
  // → ใช้ลายสองชุดสลับกันเด่น ชุดที่ม้วนมากแล้วจางหายก่อนเริ่มใหม่
  float at=atan(p.z,p.x), c1=fract(uTime/LOOP), c2=fract(c1+.5);
  float s=mix(gas(at+(c2-.5)*LOOP*om*5.,r),gas(at+(c1-.5)*LOOP*om*5.,r),1.-abs(2.*c1-1.));
  float x=3./r, I=pow(x,1.7)*s*2.3*smoothstep(3.,3.35,r)*(1.-smoothstep(7.5,12.,r));
  I*=clamp(pow(g,2.4),.06,2.2)*.62;
  vec3 dc=mix(vec3(.85,.26,.05),vec3(1.,.62,.26),smoothstep(0.,.55,I));
  dc=mix(dc,vec3(1.,.93,.84),smoothstep(.55,1.5,I)); dc*=tint(g);
  float al=clamp(I*1.2,0.,.95);
  col+=(1.-a)*dc*I; a+=(1.-a)*al; if(a>.97) break;
 }
 if(sky&&e>0.){
  float fx=clamp(row,0.,.5-.5/256.)*256.-.5; int j=int(max(0.,floor(fx))); float k=clamp(fx-float(j),0.,1.);
  float end=mix(texelFetch(uEnd,ivec2(j,0),0).r,texelFetch(uEnd,ivec2(min(j+1,127),0),0).r,k);
  vec3 d=cos(end)*uEr+sin(end)*t;
  float px=min(length(fwidth(n)),.02), g=1./e;
  col+=(1.-a)*stars(normalize(d),px)*clamp(pow(g,2.),.05,2.4)*tint(g);
 }
 col=1.-exp(-col*1.25);
 o=vec4(pow(col,vec3(.4545)),1.);
}
