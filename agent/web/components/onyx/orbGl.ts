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
};

const VS = "attribute vec2 a;varying vec2 v;void main(){v=a;gl_Position=vec4(a,0.,1.);}";
const FS = `precision highp float;
varying vec2 v;
uniform float uKind,uDetail,uTurn,uSeed,uTime,uSpan,uPx;
uniform vec3 uA,uB,uL;
float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
void main(){
 vec2 p=v*uSpan;float r=length(p);float edge=uSpan/uPx*2.;
 float disc=1.-smoothstep(1.-edge,1.,r);
 vec3 N=vec3(p,sqrt(max(0.,1.-r*r)));
 float c=cos(uTurn),s=sin(uTurn);
 vec3 S=vec3(N.x*c-N.z*s,N.y,N.x*s+N.z*c)+uSeed;
 vec3 col;float al=disc;
 if(uKind<.5){
  float t=uTime*.05;
  float g=fbm(S*9.+vec3(0.,0.,t*2.))-.5;
  float big=fbm(S*2.4+vec3(t*.4,0.,0.))-.5;
  float cell=abs(n(S*26.+t*3.)-.5)*2.;
  float limb=1.-.62*(1.-N.z);
  float spot=smoothstep(.62,.72,fbm(S*3.1+3.7))*uDetail*smoothstep(.95,.35,abs(N.y));
  float bright=limb*(1.12+g*.62+big*.35+cell*.12)*(1.-.75*spot);
  float fac=smoothstep(.56,.75,fbm(S*7.-t))*(1.-N.z)*.6;
  col=mix(uA*vec3(1.,.72,.5),uA,clamp(limb*1.1,0.,1.))*(bright+fac);
  col=mix(col,vec3(1.),clamp((bright-1.)*.8,0.,.55));
  // the glowing air around it, with streams and arches at the edge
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
  float y=N.y+wob*.09;
  float band=sin(y*22.+wob*3.)*.5+.5;
  float fine=fbm(S*vec3(4.,26.,4.));
  tex=mix(.5,band*.7+fine*.5,uDetail);
  base=mix(uB,uA,clamp(tex,0.,1.));
 }else if(uKind<2.5){
  float land=fbm(S*2.6);float grit=fbm(S*13.);
  float pits=smoothstep(.30,.12,abs(n(S*8.)-.5))*smoothstep(.35,.6,n(S*5.+9.));
  tex=clamp((land-.3)*2.2,0.,1.);
  base=mix(uB,uA,tex)*(.78+.42*grit-.22*pits*uDetail);
 }else{
  float swirl=fbm(S*vec3(1.6,4.2,1.6)+fbm(S*2.1)*1.4);
  base=mix(uB,uA,clamp(swirl*1.5-.2,0.,1.));
 }
 float limb=.55+.45*N.z;
 col=base*(day*1.35*limb+.012);
 if(uKind!=2.){float rim=pow(1.-N.z,3.);col+=uA*rim*smoothstep(-.25,.5,lam)*.35;}
 // the night side is truly dark; the faintest edge keeps its shape findable
 col+=vec3(.035,.04,.06)*pow(1.-N.z,4.);
 gl_FragColor=vec4(min(col,1.)*al,al);
}`;

export type OrbGl = { canvas: HTMLCanvasElement; /** Half the picture's width, in radii of the world. */ span: (k: OrbKind) => number; draw: (look: OrbLook, radiusPx: number) => void; dispose: () => void };

export function createOrbGl(): OrbGl | null {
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
  const at = { kind: u("uKind"), detail: u("uDetail"), turn: u("uTurn"), seed: u("uSeed"), time: u("uTime"), span: u("uSpan"), px: u("uPx"), a: u("uA"), b: u("uB"), l: u("uL") };
  const KIND: Record<OrbKind, number> = { star: 0, gas: 1, rock: 2, cloud: 3 };
  const span = (k: OrbKind) => (k === "star" ? 2.1 : 1.02);
  return {
    canvas,
    span,
    draw(look, radiusPx) {
      const want = radiusPx * span(look.kind) * 2;
      const size = want < 200 ? 192 : want < 420 ? 384 : want < 760 ? 640 : 896;
      if (canvas.width !== size) canvas.width = canvas.height = size;
      gl.viewport(0, 0, size, size);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(at.kind, KIND[look.kind]);
      gl.uniform1f(at.detail, look.detail);
      gl.uniform1f(at.turn, look.turn);
      gl.uniform1f(at.seed, look.seed);
      gl.uniform1f(at.time, look.timeS % 4000);
      gl.uniform1f(at.span, span(look.kind));
      gl.uniform1f(at.px, size);
      gl.uniform3f(at.a, look.color[0], look.color[1], look.color[2]);
      gl.uniform3f(at.b, look.color2[0], look.color2[1], look.color2[2]);
      const l = Math.hypot(...look.light) || 1;
      gl.uniform3f(at.l, look.light[0] / l, look.light[1] / l, look.light[2] / l);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    dispose: () => gl.getExtension("WEBGL_lose_context")?.loseContext(),
  };
}

const LOOKS: Record<string, Partial<Pick<OrbLook, "kind" | "color" | "color2" | "detail">>> = {
  venus: { kind: "cloud", color: [0.95, 0.87, 0.66], color2: [0.8, 0.66, 0.42] },
  mars: { kind: "rock", color: [0.88, 0.5, 0.32], color2: [0.5, 0.26, 0.18], detail: 0.4 },
  jupiter: { kind: "gas", color: [0.93, 0.85, 0.72], color2: [0.67, 0.45, 0.31], detail: 1 },
  saturn: { kind: "gas", color: [0.93, 0.85, 0.65], color2: [0.77, 0.66, 0.45], detail: 0.6 },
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
export function lookOf(id: string, hex: string): Pick<OrbLook, "kind" | "color" | "color2" | "detail" | "seed"> {
  const c = /^#[0-9a-f]{6}$/i.test(hex) ? hexRgb(hex) : ([0.7, 0.7, 0.7] as [number, number, number]);
  let seed = 0;
  for (const ch of id) seed = (seed * 31 + ch.charCodeAt(0)) % 97;
  return { kind: "rock", color: c, color2: [c[0] * 0.55, c[1] * 0.55, c[2] * 0.58], detail: 0.9, seed, ...LOOKS[id] };
}
