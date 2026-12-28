// วาดเฟรมของสองเรื่องบนหน้าแรกจาก shader จริงของเว็บ (12 เฟรมต่อเรื่อง) เป็น PNG ลงโฟลเดอร์ที่ระบุ
// ใช้: PLAYWRIGHT=<ที่อยู่ playwright/index.mjs> CHROME=<ที่อยู่ chrome> node tools/share/story-frames.mjs <โฟลเดอร์>
// แล้วต่อเฟรมลงล่างเป็น 800x5400 บันทึกเป็น public/media/{star,fall}-frames.webp
import fs from "node:fs";
const { chromium } = await import(process.env.PLAYWRIGHT ?? "playwright");
const OUT = process.argv[2];
const R=new URL("../../src/",import.meta.url).pathname, rd=(f)=>fs.readFileSync(R+"shaders/"+f,"utf8"); const P=await import(R+"story/fall/physics.js"), L=await import(R+"story/star/life.js");
const b = await chromium.launch({ executablePath:process.env.CHROME, args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist","--no-sandbox"] });
const p = await b.newPage(); await p.goto("about:blank");
const shot=async(frag,sets,tab,out)=>{ const url=await p.evaluate(({frag,sets,tab})=>{const c=document.createElement("canvas");c.width=1600;c.height=900;const gl=c.getContext("webgl2",{preserveDrawingBuffer:true});const sh=(t,s)=>{const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(x));return x};const pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,"#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}"));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,frag));gl.linkProgram(pr);gl.useProgram(pr);gl.viewport(0,0,1600,900);
 if(tab){const T=(u,d,w,h,f,i)=>{gl.activeTexture(gl.TEXTURE0+u);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,f);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);gl.texImage2D(gl.TEXTURE_2D,0,i,w,h,0,gl.RED,gl.FLOAT,new Float32Array(d))};T(0,tab.path,256,256,gl.LINEAR,gl.R16F);T(1,tab.ends,256,1,gl.NEAREST,gl.R32F);}
 for(const [k,t,v] of sets){const l=gl.getUniformLocation(pr,k);t==="i"?gl.uniform1i(l,v):gl["uniform"+v.length+"fv"](l,v)} gl.drawArrays(gl.TRIANGLES,0,3); const u=c.toDataURL("image/png"); gl.getExtension("WEBGL_lose_context").loseContext(); return u;},{frag,sets,tab}); fs.writeFileSync(out,Buffer.from(url.split(",")[1],"base64")); };
const N=12, res=["uRes","f",[1600,900]], e=.17;
for(let i=0;i<N;i++){ const r=Math.exp(Math.log(26)*(1-i/(N-1))), t=P.buildTables(r,256,256), near=Math.min(1,Math.max(0,Math.log(30/r)/Math.log(30)));
 await shot(rd("fall.frag.glsl"),[res,["uTime","f",[40]],["uR","f",[r]],["uEdge","f",[t.edge]],["uTan","f",[Math.tan((58+42*near)*Math.PI/360)]],["uShift","f",[0,0]],["uEr","f",[0,Math.sin(e),Math.cos(e)]],["uF","f",[0,-Math.sin(e),-Math.cos(e)]],["uRt","f",[1,0,0]],["uUp","f",[0,Math.cos(e),-Math.sin(e)]],["uPath","i",0],["uEnd","i",1]],{path:[...t.path],ends:[...t.ends]},`${OUT}/fall-${i}.png`);
 const s=[0,.45,1,1.5,2,2.55,3,3.6,4,4.85,5.3,6][i], k=L.STARS.hole; await shot(rd("star-life.frag.glsl"),[res,["uTime","f",[40]],["uShift","f",[0,0]],["uS","f",[s]],["uRad","f",[L.starSize(k,s)]],["uFlash","f",[0]],["uCol","f",L.starColor(k,s)],["uKind","i",2]],null,`${OUT}/star-${i}.png`); }
await b.close();
