/**
 * One world seen close: a star with its boiling surface, dark spots and glowing air, or a planet lit only by its sun.
 * A small off-screen WebGL picture (one shader, one square) that the Orrery lays over its own canvas, so nothing is
 * drawn or paid for until you come near something. Surfaces are drawn from what each world is like, not photographs.
 */
export type OrbKind = "star" | "gas" | "rock" | "cloud";
export type OrbLook = {
  kind: OrbKind;
  color: [number, number, number];
  color2: [number, number, number];
  /** Bands for a gas world, spots for a star, roughness for rock: 0 to 1. */
  detail: number;
  /** Toward the light, in the viewer's frame: x right, y up, z at the viewer. */
  light: [number, number, number];
  /** Turn of the surface, radians. */
  turn: number;
  seed: number;
  timeS: number;
  /** The viewer's height above its equator, radians. */
  tilt?: number;
  /** Its own turning on top of `turn`, radians a second. */
  rate?: number;
  /** A star's boiling cells: how many fit in its radius, and how strongly they show (0 to 1). */
  grain?: number;
  /** Saturn's rings. */
  ring?: boolean;
  boil?: number;
};

const VS = "attribute vec2 a;varying vec2 v;void main(){v=a;gl_Position=vec4(a,0.,1.);}";
/* Every texture here adds finer and finer grain until one step is a dot on the glass (uE), so nothing goes soft as you come down. */
const FS = `precision highp float;
varying vec2 v;
uniform float uRing,uKind,uDetail,uTurn,uTilt,uSeed,uTime,uSpan,uE,uG,uK;
uniform vec2 uC,uH;
uniform vec3 uA,uB,uL;
float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
vec3 h3(vec3 p){p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6)));return fract(sin(p)*43758.5453);}
float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
float soft(vec3 p){return n(p)*.57+n(p*2.03+7.1)*.29+n(p*4.12+21.5)*.14;}
/* detail from frequency f down to the glass, centred on zero */
float fine(vec3 S,float f){float s=0.,a=.5;for(int i=0;i<9;i++){float w=clamp(1.5-f*uE*3.,0.,1.);if(w<=0.)break;s+=a*w*(n(S*f+uSeed+float(i)*3.7)-.5);f*=2.07;a*=.62;}return s;}
/* boiling cells: x nearest centre, y next nearest, z a number for the cell */
vec3 cells(vec3 x){vec3 i=floor(x),f=x-i;float a=9.,b=9.,id=0.;
 for(int k=-1;k<=1;k++)for(int j=-1;j<=1;j++)for(int l=-1;l<=1;l++){vec3 g=vec3(float(l),float(j),float(k));vec3 o=h3(i+g);
  vec3 r=g+.5+.38*sin(uTime*.22+6.2831*o)-f;float d=dot(r,r);if(d<a){b=a;a=d;id=o.x;}else if(d<b)b=d;}
 return vec3(sqrt(a),sqrt(b),id);}
void main(){
 vec2 p=uC+v*uH;float r=length(p);
 float disc=1.-smoothstep(1.-uE*2.,1.,r);
 vec3 N=vec3(p,sqrt(max(0.,1.-r*r)));
 float cp=cos(uTilt),sp=sin(uTilt);
 vec3 M=vec3(N.x,N.y*cp+N.z*sp,N.z*cp-N.y*sp);
 float c=cos(uTurn),s=sin(uTurn);
 vec3 U=vec3(M.x*c-M.z*s,M.y,M.x*s+M.z*c);
 vec3 S=U+uSeed;
 vec3 col;float al=disc;
 if(uKind<.5){
  float t=uTime*.05;float bright=0.;float limb=1.-.62*(1.-N.z);float faint=0.;
  if(disc>0.){
   float big=fbm(S*2.4+vec3(t*.12,0.,0.))-.5;
   float g=fbm(S*9.+vec3(0.,0.,t*.5))-.5;
   float net=abs(n(S*26.+t*.6)-.5)*2.;
   // sunspots: a dark heart, a ragged ring of threads drawn out from it
   vec3 q=S*3.1+3.7;float f=fbm(q);
   float cool=uDetail*smoothstep(.95,.35,abs(U.y));
   float pen=smoothstep(.615,.635,f)*cool,umb=smoothstep(.675,.7,f)*cool;
   float seen=clamp(1.6-uG*uE*2.2,0.,1.);
   float gran=0.;
   if(seen>0.){
    // hot matter rises in the middle of each cell and sinks in the dark lanes between
    vec3 w=U*uG+uSeed;w+=(vec3(n(w*1.7),n(w*1.7+9.),n(w*1.7+19.))-.5)*.55;
    vec3 k=cells(w);float gap=k.y-k.x;float lane=smoothstep(.0,.3,gap);
    // each cell is a little hotter or cooler than the next, brightest just inside its rim, mottled and streaming within
    float puff=fine(U,uG*2.4);
    float flow=n(w*vec3(3.1)+vec3(0.,0.,uTime*.1)+puff*2.4)-.5;
    float rim=smoothstep(.1,.3,gap)*smoothstep(.75,.3,gap);
    gran=(lane-.86)*.62+lane*((k.z-.5)*.26+rim*.1+puff*.62+flow*.26);
    gran+=(1.-lane)*smoothstep(.72,.86,n(U*uG*3.1+uSeed+4.))*smoothstep(.45,.6,f)*uDetail*.8; // bright points in the lanes near spots
    gran*=seen*uK;
   }
   bright=1.+big*.35+(g*.5+net*.1)*(1.-.55*seen*uK)+gran;
   bright+=fine(U,30.)*.22*(1.-uK*.7);
   if(pen>0.){
    vec3 e=vec3(.004,0.,0.);
    vec3 G=vec3(soft(q+e.xyy*8.),soft(q+e.yxy*8.),soft(q+e.yyx*8.))-soft(q);
    G-=U*dot(G,U);G=G/max(length(G),1e-6);
    float F=max(uG*1.1,60.),th=0.;
    for(int i=-3;i<=3;i++)th+=n((U+G*float(i)*.9/F)*F*1.5+uSeed);
    th=clamp((th/7.-.5)*3.2,-1.,1.);
    float ring=.58+.34*th*clamp(1.6-F*uE,0.,1.);
    float dark=.15+.1*fine(U,uG*.7)+.22*smoothstep(.72,.85,n(U*uG*1.4+uSeed+t))*clamp(1.6-uG*uE*2.,0.,1.);
    bright=mix(mix(bright,ring,pen),dark,umb);
   }
   faint=smoothstep(.56,.75,fbm(S*7.-t*.3))*(1.-N.z)*.6;
   bright*=limb;
  }
  vec3 deep=pow(uA,vec3(1.,1.35,1.8));
  col=mix(deep*vec3(1.,.74,.5),uA,clamp(bright*1.1-.12,0.,1.))*(bright*.97+faint);
  col=mix(col,vec3(1.),clamp((bright-1.04)*.8,0.,.5));
  float ang=atan(p.y,p.x);float o=max(r-1.,0.);
  vec3 ring=vec3(cos(ang)*2.2,sin(ang)*2.2,uSeed);
  float ray=.55+.9*fbm(ring*1.6+vec3(0.,0.,t*.6));
  float corona=exp(-o*5.5)*.55*ray+exp(-o*1.9)*.13*ray*ray;
  float arch=smoothstep(.58,.8,fbm(ring*3.4+vec3(0.,0.,o*7.-t*2.)))*exp(-o*20.)*uDetail;
  float air=(1.-disc)*(corona+arch)*smoothstep(uSpan,uSpan*.72,r);
  col=col*disc+uA*air+vec3(1.,.45,.3)*arch*(1.-disc)*.5;
  al=clamp(disc+air,0.,1.);
  gl_FragColor=vec4(min(col,1.),al);return;
 }
 float lam=dot(N,uL);
 float day=smoothstep(-.03,.1,lam)*max(lam,0.);
 vec3 base;float tex;
 if(uKind<1.5){
  float wob=fbm(S*vec3(2.2,7.,2.2))-.5;
  float curl=fine(U*vec3(1.,3.2,1.),14.);
  float y=U.y+wob*.09+curl*.055;
  float band=sin(y*22.+wob*3.)*.5+.5;
  float thin=fbm(S*vec3(4.,26.,4.))+curl*1.5;
  tex=mix(.5,band*.7+thin*.5,uDetail);
  base=mix(uB,uA,clamp(tex,0.,1.));
 }else if(uKind<2.5){
  float grain=fine(U,28.);
  float land=fbm(S*2.6)+grain*.12;float grit=fbm(S*13.)+grain*.6;
  float pits=smoothstep(.30,.12,abs(n(S*8.)-.5))*smoothstep(.35,.6,n(S*5.+9.));
  tex=clamp((land-.3)*2.2,0.,1.);
  vec3 LM=vec3(uL.x,uL.y*cp+uL.z*sp,uL.z*cp-uL.y*sp);vec3 Lu=vec3(LM.x*c-LM.z*s,LM.y,LM.x*s+LM.z*c);
  // craters, ring after smaller ring, their near walls in shade
  float cr=0.;float f=9.;
  for(int i=0;i<4;i++){float w=clamp(1.5-f*uE*3.,0.,1.);if(w<=0.)break;
   vec3 x=U*f+uSeed+float(i)*5.;vec3 b=floor(x);vec3 o=h3(b)*.4+.3;vec3 d=x-b-o;d-=U*dot(d,U);float R=.1+.18*h(b+3.);float q=length(d)/R+grain*.35;
   if(h(b+7.)>.4){float side=dot(normalize(d+1e-5),Lu);float wall=smoothstep(.45,.85,q)*smoothstep(1.05,.9,q);float lip=smoothstep(.9,1.05,q)*smoothstep(1.7,1.05,q);
    cr+=w*(wall*-side*.95+lip*side*.4-smoothstep(1.,.6,q)*.1);}f*=2.3;}
  base=mix(uB,uA,tex)*(.78+.42*grit-.22*pits*uDetail+cr*uDetail*.8);
 }else{
  float swirl=fbm(S*vec3(1.6,4.2,1.6)+fbm(S*2.1)*1.4)+fine(U*vec3(1.,2.4,1.),16.)*.3;
  base=mix(uB,uA,clamp(swirl*1.5-.2,0.,1.));
 }
 float limb=.55+.45*N.z;
 col=base*(day*1.35*limb+.012);
 if(uKind!=2.){float rim=pow(1.-N.z,3.);col+=uA*rim*smoothstep(-.25,.5,lam)*.35;}
 // the night side is truly dark; the faintest edge keeps its shape findable
 col+=vec3(.035,.04,.06)*pow(1.-N.z,4.);
 if(uRing>.5&&abs(sp)>.004){
  // the rings lie in its equator: where this line of sight crosses that plane, and what is there
  vec3 Q=vec3(p,-p.y*cp/sp);float R=length(Q);
  if(R>1.2&&R<2.3&&(Q.z>0.||r>1.)){
   float px=uE*max(1.,R/max(abs(p.x)*1.+abs(sp)*R,.15));
   float a=smoothstep(1.235,1.26,R)*.22+smoothstep(1.52,1.55,R)*.66-smoothstep(1.945,1.95,R)*.84+smoothstep(2.025,2.03,R)*.62;
   a*=1.-smoothstep(2.265,2.272,R);a*=1.-.9*smoothstep(.006,.003,abs(R-2.214));
   float f=60.,g=0.,w=.5;for(int i=0;i<5;i++){float k=clamp(1.5-f*px*2.5,0.,1.);g+=w*k*(n(vec3(R*f,1.7,uSeed))-.5);f*=2.6;w*=.7;}
   a=clamp(a*(1.+g*1.1),0.,.97);
   float lit=.3+.7*smoothstep(0.,.25,abs(dot(vec3(0.,cp,sp),uL)));
   float b=dot(Q,uL);if(b<0.&&length(Q-b*uL)<1.)lit*=.06;   // the planet's own shadow across them
   vec3 rc=mix(vec3(.62,.54,.44),vec3(.98,.91,.78),smoothstep(1.4,1.75,R)-.35*smoothstep(1.95,2.05,R))*(.8+g*.9)*lit;
   col=mix(col*al,rc,a);al=al+(1.-al)*a;gl_FragColor=vec4(min(col,1.),al);return;
  }
 }
 gl_FragColor=vec4(min(col,1.)*al,al);
}`;

export type OrbGl = {
  /** Draws the world of radius r (dots) centred at x, y, only as much of it as the canvas shows. */
  paint: (ctx: CanvasRenderingContext2D, look: OrbLook, x: number, y: number, r: number) => void;
  dispose: () => void;
};

export function createOrbGl(most = 1000): OrbGl | null {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true });
  if (!gl) return null;
  const shader = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(prog, "a");
  gl.enableVertexAttribArray(a);
  gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const u = (name: string) => gl.getUniformLocation(prog, name);
  const at = { ring: u("uRing"), kind: u("uKind"), detail: u("uDetail"), turn: u("uTurn"), tilt: u("uTilt"), seed: u("uSeed"), time: u("uTime"), span: u("uSpan"), e: u("uE"), g: u("uG"), k: u("uK"), c: u("uC"), h: u("uH"), a: u("uA"), b: u("uB"), l: u("uL") };
  const KIND: Record<OrbKind, number> = { star: 0, gas: 1, rock: 2, cloud: 3 };
  let cap = most;
  let last = 0;
  let pace = 16;
  let spun = 0;
  let was = 0;
  return {
    paint(ctx, look, x, y, r) {
      const span = look.kind === "star" ? 2.1 : look.ring ? 2.3 : 1.02;
      const W = ctx.canvas.width;
      const H = ctx.canvas.height;
      const x0 = Math.max(0, x - r * span);
      const x1 = Math.min(W, x + r * span);
      const y0 = Math.max(0, y - r * span);
      const y1 = Math.min(H, y + r * span);
      if (x1 - x0 < 1 || y1 - y0 < 1) return;
      const now = performance.now();
      const dt = last ? Math.min(100, now - last) : 16;
      last = now;
      // A phone that falls behind gets a slightly softer picture instead of a jerky one.
      // (Counted only while you move: at rest it is drawn less often on purpose.)
      const pose = r * 7 + look.turn * 1e4 + (look.tilt ?? 0) * 1e4;
      if (pose !== was) pace += (dt - pace) * 0.05;
      was = pose;
      if (pace > 36 && cap > most * 0.45) {
        cap *= 0.85;
        pace = 22;
      }
      // Its own slow turn eases off as you come down, so the ground doesn't race past.
      spun += ((look.rate ?? 0) * dt) / 1000 / Math.max(1, (r / Math.min(W, H)) * 2.4) ** 1.5;
      const k = Math.min(1, cap / Math.max(x1 - x0, y1 - y0));
      const cw = Math.min(2048, Math.ceil(((x1 - x0) * k) / 64) * 64);
      const ch = Math.min(2048, Math.ceil(((y1 - y0) * k) / 64) * 64);
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }
      gl.viewport(0, 0, cw, ch);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(at.ring, look.ring ? 1 : 0);
      gl.uniform1f(at.kind, KIND[look.kind]);
      gl.uniform1f(at.detail, look.detail);
      gl.uniform1f(at.turn, (look.turn + spun) % (Math.PI * 2));
      gl.uniform1f(at.tilt, look.tilt ?? 0);
      gl.uniform1f(at.seed, look.seed);
      gl.uniform1f(at.time, look.timeS % 4000);
      gl.uniform1f(at.span, span);
      gl.uniform1f(at.g, look.grain ?? 0);
      gl.uniform1f(at.k, look.boil ?? 0);
      gl.uniform2f(at.c, ((x0 + x1) / 2 - x) / r, (y - (y0 + y1) / 2) / r);
      gl.uniform2f(at.h, (x1 - x0) / 2 / r, (y1 - y0) / 2 / r);
      gl.uniform1f(at.e, Math.max((x1 - x0) / cw, (y1 - y0) / ch) / r);
      gl.uniform3f(at.a, look.color[0], look.color[1], look.color[2]);
      gl.uniform3f(at.b, look.color2[0], look.color2[1], look.color2[2]);
      const l = Math.hypot(...look.light) || 1;
      gl.uniform3f(at.l, look.light[0] / l, look.light[1] / l, look.light[2] / l);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      ctx.drawImage(canvas, x0, y0, x1 - x0, y1 - y0);
    },
    dispose: () => gl.getExtension("WEBGL_lose_context")?.loseContext(),
  };
}

const LOOKS: Record<string, Partial<Pick<OrbLook, "kind" | "color" | "color2" | "detail" | "ring">>> = {
  venus: { kind: "cloud", color: [0.95, 0.87, 0.66], color2: [0.8, 0.66, 0.42] },
  mars: { kind: "rock", color: [0.88, 0.5, 0.32], color2: [0.5, 0.26, 0.18], detail: 0.4 },
  jupiter: { kind: "gas", color: [0.93, 0.85, 0.72], color2: [0.67, 0.45, 0.31], detail: 1 },
  saturn: { kind: "gas", color: [0.93, 0.85, 0.65], color2: [0.77, 0.66, 0.45], detail: 0.6, ring: true },
  uranus: { kind: "gas", color: [0.68, 0.88, 0.92], color2: [0.6, 0.82, 0.88], detail: 0.15 },
  neptune: { kind: "gas", color: [0.42, 0.62, 0.92], color2: [0.24, 0.42, 0.78], detail: 0.35 },
  titan: { kind: "cloud", color: [0.88, 0.66, 0.3], color2: [0.74, 0.5, 0.2] },
  io: { kind: "rock", color: [0.92, 0.84, 0.45], color2: [0.76, 0.5, 0.22], detail: 0.5 },
  europa: { kind: "rock", color: [0.93, 0.89, 0.82], color2: [0.72, 0.58, 0.45], detail: 0.1 },
  earth: { kind: "cloud", color: [0.86, 0.93, 1], color2: [0.12, 0.3, 0.6] },
};
export const hexRgb = (hex: string): [number, number, number] => {
  const n = parseInt(hex.replace("#", ""), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
export function lookOf(id: string, hex: string): Pick<OrbLook, "kind" | "color" | "color2" | "detail" | "seed" | "ring"> {
  const c = /^#[0-9a-f]{6}$/i.test(hex) ? hexRgb(hex) : ([0.7, 0.7, 0.7] as [number, number, number]);
  let seed = 0;
  for (const ch of id) seed = (seed * 31 + ch.charCodeAt(0)) % 97;
  return { kind: "rock", color: c, color2: [c[0] * 0.55, c[1] * 0.55, c[2] * 0.58], detail: 0.9, seed, ...LOOKS[id] };
}
