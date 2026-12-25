/**
 * Two things only a graphics chip can draw well: glowing gas you can fly into, and a black hole bending the light
 * behind it. The gas is marched through step by step; the light round the hole follows its real curved paths
 * (Schwarzschild), so the ring, the shadow and the far side of the disc lifted over the top come out by themselves.
 */
import type { Vec3 } from "../../lib/skyOrrery";

const VS = "attribute vec2 a;varying vec2 v;void main(){v=a;gl_Position=vec4(a,0.,1.);}";
const NOISE = `
float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
const GAS = `precision highp float;varying vec2 v;
uniform vec2 uC,uH;uniform vec3 uR,uU,uFw,uO,uA,uB,uD;uniform float uKind,uSeed,uTime,uE;
${NOISE}
/* octaves run on until they are finer than a dot at this distance */
float fb(vec3 p,float px){float s=0.,a=.5,f=1.;for(int i=0;i<8;i++){float w=clamp(1.6-f*px*2.5,0.,1.);if(w<=0.)break;s+=a*(w*n(p*f+float(i)*3.1)+(1.-w)*.5);f*=2.07;a*=.5;}return s;}
void main(){
 vec2 q=uC+v*uH;vec3 rd=normalize(uFw+uR*q.x+uU*q.y);
 float b=dot(uO,rd),c=dot(uO,uO)-1.5625,d=b*b-c;
 if(d<=0.){gl_FragColor=vec4(0.);return;}
 float s=sqrt(d),t0=max(0.,-b-s),t1=-b+s;
 if(t1<=t0){gl_FragColor=vec4(0.);return;}
 float dt=(t1-t0)/34.;float t=t0+dt*fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
 vec3 L=vec3(0.);float T=1.;float gain=mix(1.5,2.3,smoothstep(.2,2.2,length(uO)));
 for(int i=0;i<34;i++){
  vec3 p=uO+rd*t;float r=length(p);
  if(r<1.25&&T>.02){
   float px=uE*max(t,.02);float den=0.,dust=0.;vec3 col;
   if(uKind<.5){
    vec3 w=p*2.1+uSeed;w+=(vec3(n(w*1.3),n(w*1.3+7.),n(w*1.3+13.))-.5)*1.1;
    float f=fb(w,px*2.1);float ridge=1.-abs(fb(w*1.7+4.,px*3.6)*2.-1.);
    float edge=smoothstep(1.2,.35,r+(f-.5)*1.1);float hollow=smoothstep(.05,.34,r+(f-.5)*.35);
    den=pow(max(0.,f*1.9-.62),2.4)*3.6*edge*hollow+pow(ridge,11.)*1.5*edge*hollow*smoothstep(.3,.6,f);
    dust=smoothstep(.52,.64,fb(w*1.25+19.,px*2.6))*edge*smoothstep(.12,.45,r)*4.;
    col=mix(uA,uB,smoothstep(.1,.6,r+(f-.5)*.6));col=mix(col,uD,smoothstep(.55,1.05,r));
   }else if(uKind<1.5){
    vec3 e=p*vec3(1.,1.,.78);float R=length(e);vec3 dir=e/max(R,1e-3);
    float f=fb(p*4.+uSeed,px*4.);float ray=fb(dir*13.+uSeed,px*13./max(R,.1));
    float wall=exp(-pow((R-.62-(f-.5)*.2)/.13,2.));float cap=.25+.75*smoothstep(.95,.25,abs(dir.z));
    float outer=exp(-pow((R-.95)/.16,2.))*pow(ray,3.)*2.;
    float thr=1.-abs(fb(p*7.+uSeed,px*7.)*2.-1.);den=wall*cap*(.1+2.6*pow(f,3.)+1.1*pow(thr,10.))*1.5+exp(-R*R*7.)*.1+outer*.42;
    // knots like comets, their tails blown outward
    den+=smoothstep(.62,.74,ray)*smoothstep(.45,.6,R)*smoothstep(.95,.7,R)*.9;
    col=mix(uA,uB,smoothstep(.3,.62,R));col=mix(col,uD,smoothstep(.6,.86,R));
   }else{
    vec3 e=p*vec3(1.,1.3,1.3);float R=length(e);vec3 w=p*3.4+uSeed;w+=(vec3(n(w),n(w+7.),n(w+13.))-.5)*1.3;
    float web=1.-abs(fb(w,px*3.4)*2.-1.);float web2=1.-abs(fb(w*1.9+5.,px*6.5)*2.-1.);
    float shell=smoothstep(.35,.7,R)*smoothstep(1.08,.86,R);
    float fil=(pow(web,22.)*1.9+pow(web2,26.)*1.1)*shell;float haze=smoothstep(.95,.1,R)*(.3+.5*fb(p*2.6+9.,px*2.6));
    den=fil*1.7+haze*.13;col=mix(uA,mix(uB,uD,smoothstep(.45,.62,n(w*.6+3.))),clamp(fil*5./(fil*5.+haze*.16+1e-3),0.,1.));
   }
   float near=smoothstep(0.,.12,t);
   L+=T*col*den*dt*gain*near*(.4+.55/(.35+r));
   T*=exp(-(den*.75+dust*3.2)*dt*near);
  }
  t+=dt;
 }
 L=1.-exp(-L*1.35);
 gl_FragColor=vec4(L,clamp(max(1.-T,max(L.r,max(L.g,L.b))*.8),0.,1.));
}`;
const HOLE = `precision highp float;varying vec2 v;
uniform vec2 uC,uH;uniform vec3 uR,uU,uFw,uO,uA,uB,uD;uniform float uKind,uSeed,uTime,uE;
${NOISE}
vec3 sky(vec3 d){vec3 c=vec3(0.);for(int k=0;k<2;k++){float f=k==0?46.:90.;vec3 g=d*f;vec3 i=floor(g);float q=h(i+uSeed);
  if(q>.955){vec3 o=vec3(h(i+3.),h(i+5.),h(i+9.))*.6+.2;float z=length(g-i-o);c+=mix(vec3(1.,.8,.6),vec3(.7,.82,1.),h(i+2.))*smoothstep(.17,.02,z)*(q-.955)*(k==0?24.:14.);}}
 return c+vec3(.05,.035,.06)*pow(n(d*3.+uSeed),2.);}
void main(){
 vec2 q=uC+v*uH;float far=length(q);
 // straight in from far away: sizes on the glass are in hole radii
 vec3 p=uR*q.x+uU*q.y-uFw*(26.+1.6*fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453));vec3 d=uFw;vec3 hv=cross(p,d);float h2=dot(hv,hv);
 vec3 col=vec3(0.);float T=1.;bool gone=false;
 for(int i=0;i<190;i++){
  float r=length(p);if(r<1.02){gone=true;break;}if(r>30.&&dot(p,d)>0.)break;
  float dt=clamp((r-.9)*.13,.025,1.5);vec3 a=-1.5*h2*p/pow(r,5.);
  vec3 e=p+d*dt+a*dt*dt*.5;d+=a*dt;
  if(p.z*e.z<0.){
   vec3 x=mix(p,e,p.z/(p.z-e.z));float R=length(x);
   if(R>2.6&&R<13.){
    float w=pow(R,-1.5);float th=atan(x.y,x.x)-uTime*w*2.2;
    float st=n(vec3(cos(th)*R*1.1,sin(th)*R*1.1,R*2.3))*.6+n(vec3(R*9.,th*1.2,2.))*.25+n(vec3(cos(th)*R*3.,sin(th)*R*3.,R*5.))*.25;
    float edge=smoothstep(2.6,3.3,R)*smoothstep(13.,7.,R);
    vec3 vel=normalize(vec3(-x.y,x.x,0.))*sqrt(.5/max(R-1.,.6));
    float g=sqrt(max(.02,1.-1.5/R))/(1.+dot(vel,normalize(d)));   // light from the side coming at you is brighter and bluer
    float heat=pow(3./R,.85)*g;
    vec3 hot=mix(vec3(1.,.32,.08),vec3(1.,.72,.38),smoothstep(.25,.7,heat));hot=mix(hot,vec3(.92,.95,1.),smoothstep(.75,1.4,heat));
    float den=edge*(.25+1.15*st*st);
    col+=T*hot*den*pow(g,3.)*pow(3.2/R,1.3)*3.;T*=1.-clamp(den*.85,0.,.92);
   }
  }
  p=e;
 }
 if(!gone)col+=T*sky(normalize(d));
 col=1.-exp(-col*1.25);
 float veil=smoothstep(uKind,uKind*.62,far);
 gl_FragColor=vec4(col*veil,veil);
}`;

export type Eye = { right: Vec3; up: Vec3; fwd: Vec3 };
/** The viewer's own axes for a swing and a height, the same as the Orrery's camera. */
export function eyeOf(yaw: number, pitch: number): Eye {
  const [cy, sy, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
  return { right: { x: cy, y: sy, z: 0 }, up: { x: -sy * sp, y: cy * sp, z: cp }, fwd: { x: -sy * cp, y: cy * cp, z: -sp } };
}

export type DeepGl = {
  /** A cloud of radius 1 around (x, y), seen from `dist` radii away; F is the picture's focal length in dots. */
  gas: (ctx: CanvasRenderingContext2D, o: { look: "gas" | "ring" | "crab"; tint: [number, number, number][]; seed: number; eye: Eye; dist: number; F: number; x: number; y: number }) => void;
  /** A black hole of horizon radius r dots. */
  hole: (ctx: CanvasRenderingContext2D, o: { eye: Eye; x: number; y: number; r: number; seed: number }) => void;
  dispose: () => void;
};

export function createDeepGl(most = 620): DeepGl | null {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true });
  if (!gl) return null;
  const make = (fs: string) => {
    const prog = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(prog, s);
    }
    gl.bindAttribLocation(prog, 0, "a");
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    const at: Record<string, WebGLUniformLocation | null> = {};
    for (const k of ["uC", "uH", "uR", "uU", "uFw", "uO", "uA", "uB", "uD", "uKind", "uSeed", "uTime", "uE"]) at[k] = gl.getUniformLocation(prog, k);
    return { prog, at };
  };
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const made: Record<string, ReturnType<typeof make>> = {};
  let cap = most;
  let last = 0;
  let pace = 16;
  let was = 0;
  /** Draws one program over the part of the screen it covers; unit = dots per shader unit. */
  const run = (ctx: CanvasRenderingContext2D, fs: string, eye: Eye, x: number, y: number, unit: number, reach: number, pose: number, set: (at: Record<string, WebGLUniformLocation | null>) => void) => {
    const p = (made[fs] ??= make(fs));
    if (!p) return;
    const x0 = Math.max(0, x - reach);
    const x1 = Math.min(ctx.canvas.width, x + reach);
    const y0 = Math.max(0, y - reach);
    const y1 = Math.min(ctx.canvas.height, y + reach);
    if (x1 - x0 < 1 || y1 - y0 < 1) return;
    const now = performance.now();
    if (pose !== was && now - last < 250) pace += (now - last - pace) * 0.06;
    was = pose;
    last = now;
    if (pace > 38 && cap > most * 0.4) {
      cap *= 0.82;
      pace = 22;
    }
    const k = Math.min(1, cap / Math.max(x1 - x0, y1 - y0));
    const cw = Math.ceil(((x1 - x0) * k) / 32) * 32;
    const ch = Math.ceil(((y1 - y0) * k) / 32) * 32;
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    gl.viewport(0, 0, cw, ch);
    gl.useProgram(p.prog);
    const v3 = (n: string, v: Vec3) => gl.uniform3f(p.at[n]!, v.x, v.y, v.z);
    v3("uR", eye.right);
    v3("uU", eye.up);
    v3("uFw", eye.fwd);
    gl.uniform2f(p.at.uC!, ((x0 + x1) / 2 - x) / unit, (y - (y0 + y1) / 2) / unit);
    gl.uniform2f(p.at.uH!, (x1 - x0) / 2 / unit, (y1 - y0) / 2 / unit);
    gl.uniform1f(p.at.uE!, (x1 - x0) / cw / unit);
    gl.uniform1f(p.at.uTime!, (now / 1000) % 4000);
    set(p.at);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    ctx.drawImage(canvas, x0, y0, x1 - x0, y1 - y0);
  };
  return {
    gas(ctx, o) {
      const reach = o.dist > 1.3 ? (o.F * 1.25) / Math.sqrt(o.dist * o.dist - 1.5625) : 1e6;
      run(ctx, GAS, o.eye, o.x, o.y, o.F, reach, o.dist + o.eye.right.x + o.eye.up.z, at => {
        gl.uniform1f(at.uKind!, o.look === "gas" ? 0 : o.look === "ring" ? 1 : 2);
        gl.uniform1f(at.uSeed!, o.seed);
        gl.uniform3f(at.uO!, -o.eye.fwd.x * o.dist, -o.eye.fwd.y * o.dist, -o.eye.fwd.z * o.dist);
        (["uA", "uB", "uD"] as const).forEach((n, i) => gl.uniform3f(at[n]!, ...o.tint[i]!));
      });
    },
    hole(ctx, o) {
      run(ctx, HOLE, o.eye, o.x, o.y, o.r, o.r * 24, o.r + o.eye.right.x + o.eye.up.z, at => {
        gl.uniform1f(at.uKind!, 24);
        gl.uniform1f(at.uSeed!, o.seed);
      });
    },
    dispose: () => gl.getExtension("WEBGL_lose_context")?.loseContext(),
  };
}
