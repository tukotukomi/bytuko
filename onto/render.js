// Draws light. Every lit thing is one rectangle whose distance field says where its edges are.
import { mul, bounds, field, homography } from './geom.js';

export const LOOKS = ['Flow', 'Trace', 'Ripple', 'Fractal', 'Awaken', 'Relief', 'Caustics', 'Sparks', 'Scan', 'Glow'];
export const MEDIA = 10;

const VS = `#version 300 es
in vec2 c; uniform vec4 box; uniform mat3 M; out vec2 p; out vec2 t;
void main(){ t=c; p=mix(box.xy,box.zw,c); vec3 q=M*vec3(p,1.); gl_Position=vec4(q.xy,0.,q.z); }`;

const FS = `#version 300 es
precision highp float;
in vec2 p; in vec2 t; out vec4 o;
uniform sampler2D F, photo, media;
uniform mat3 face; uniform vec3 A,B,C; uniform vec4 box;
uniform float T, beat, level, aspect, deep, grow, sim, px, seed, mediaAspect, faceAspect;
uniform int look; uniform bool raw, wall;
float h1(vec2 q){ q=fract(q*vec2(123.34,456.21)); q+=dot(q,q+45.32); return fract(q.x*q.y); }
float ns(vec2 q){ vec2 i=floor(q),f=fract(q); f=f*f*(3.-2.*f);
  return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 q){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*ns(q); q=mat2(1.6,1.2,-1.2,1.6)*q; a*=.5; } return s; }
vec3 ramp(float x){ x=clamp(x,0.,1.); return x<.5?mix(A,B,x*2.):mix(B,C,x*2.-1.); }
vec3 pic(vec2 q){ return texture(photo,vec2(q.x/aspect,q.y)).rgb; }
void main(){
  if(raw){ o=vec4(pic(p)*sim,1.); return; }
  vec4 f=texture(F,t);
  float d=f.x+grow;
  float aa=max(fwidth(d),1e-5);
  float mask=smoothstep(-aa,aa,d);
  if(mask<=0.) discard;
  vec3 q3=face*vec3(p,1.); vec2 uv=q3.xy/q3.z;
  vec2 u=(uv-.5)*vec2(faceAspect,1.);
  float e=clamp(d/max(deep+grow,1e-4),0.,1.);
  float along=atan(f.z,f.y)/6.2831853+.5;
  float s=T+seed*7.; vec3 col=vec3(0);
  if(look==0){ vec2 w=vec2(fb(u*2.2+s*.12),fb(u*2.2-s*.1+4.)); float n=fb(u*2.6+w*2.4+s*.05);
    col=ramp(smoothstep(.2,.8,n))*(.35+1.1*smoothstep(.25,.75,w.y+beat*.2)); }
  else if(look==1){ float k=max(deep*.09,.004)*(1.+beat*.9); float line=exp(-d/k);
    float run=fract(along*2.-s*.22); float comet=pow(run,5.)*smoothstep(1.,.95,run);
    col=ramp(fract(along+s*.05))*line*(.45+2.2*comet)+C*line*line*comet; }
  else if(look==2){ float r=e*5.-s*.55-beat*.35; float b=abs(fract(r)-.5)*2.; 
    col=ramp(fract(floor(r)*.37+.1))*smoothstep(.25,.95,b)*(.5+.7*(1.-e)); }
  else if(look==3){ vec2 z=u*2.3; float an=atan(z.y,z.x)+s*.05, rr=length(z); float sg=1.0471976;
    an=abs(mod(an,sg)-sg*.5); z=rr*vec2(cos(an),sin(an))*(1.1+.25*sin(s*.17));
    vec2 k=vec2(-.74+.07*sin(s*.13),.18+.07*cos(s*.11)+beat*.03); float m=0., tr=9.;
    for(int i=0;i<36;i++){ z=vec2(z.x*z.x-z.y*z.y,2.*z.x*z.y)+k; tr=min(tr,abs(z.x*z.y)); if(dot(z,z)>16.) break; m+=1.; }
    float v=(m-log2(max(log2(max(dot(z,z),1.0001)),1e-3)))/36.;
    col=m>35.?ramp(sqrt(tr)*3.)*.8:ramp(fract(v*3.+s*.04))*(.25+1.3*sqrt(clamp(v,0.,1.))); }
  else if(look==4){ vec2 w=vec2(fb(p*7.+s*.25),fb(p*7.-s*.22+9.))-.5; vec3 a=pic(p+w*.05*(.6+beat)*smoothstep(0.,.25,e));
    float g=dot(a,vec3(.3,.59,.11)); a=mix(vec3(g),a,1.9); 
    col=max(a,0.)*(.75+.5*sin(s*.8+e*6.))+ramp(w.x+.5)*pow(1.-e,4.)*.7; }
  else if(look==5){ vec2 st=vec2(1./160.,0.); float hx=texture(F,t+st.xy).x-texture(F,t-st.xy).x, hy=texture(F,t+st.yx).x-texture(F,t-st.yx).x;
    vec2 g=vec2(hx/(box.z-box.x),hy/(box.w-box.y))*80.; float bev=sqrt(max(0.,1.-pow(e,1.2)));
    vec3 N=normalize(vec3(-g*bev*1.5,.35+e)); vec3 L=normalize(vec3(cos(s*.5),sin(s*.5),.55));
    float li=max(dot(N,L),0.); float sp=pow(max(dot(reflect(-L,N),vec3(0,0,1)),0.),18.);
    col=mix(A*.25,B,li)*(.35+li)+C*sp*(1.+beat); }
  else if(look==6){ vec2 w=u*5.; float c=0.; for(int i=0;i<4;i++){ float k=float(i)*1.7+s*.6; w+=vec2(cos(k-w.x)+sin(k+w.y),sin(k-w.y)+cos(k+w.x))*.45; c+=.035/abs(sin(w.x+k)*cos(w.y)+.06); }
    col=A*.3+ramp(.35+c*.25)*c*(.9+beat*.6); }
  else if(look==7){ vec2 g=u*11.; vec2 id=floor(g+vec2(0,s*.35)), fr=fract(g+vec2(0,s*.35))-.5; float r=h1(id+seed);
    vec2 off=(vec2(r,h1(id+7.))-.5)*.6; float tw=pow(.5+.5*sin(s*(1.+r*3.)+r*40.),4.);
    col=ramp(r)*(.014/(dot(fr-off,fr-off)+.006))*tw*(.7+beat*1.5)+A*.12; }
  else if(look==8){ float y=fract(uv.y*1.0-s*.16); float bar=pow(y,9.)*1.5; float gl=smoothstep(.42,.5,abs(fract(uv.y*14.)-.5));
    col=ramp(uv.x)*bar+B*gl*(.12+.5*pow(y,2.))+A*.06; }
  else if(look==9){ col=mix(A,B,.5+.5*sin(s*.3))*(.55+.35*level+.3*beat)+C*pow(1.-e,3.)*.6; }
  else { vec2 m=uv-.5; float k=mediaAspect/faceAspect; if(k>1.) m.x/=k; else m.y*=k; col=texture(media,m+.5).rgb; }
  if(wall) col*=.75*smoothstep(0.,.05,d);
  if(sim>0.){ vec3 a=pic(p); col=a*sim+(a*.8+.2)*col; }
  o=vec4(col*mask,mask);
}`;

const hex = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 1.15);
const col3 = m => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
const SIZE = 160;

export class Light {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: true, preserveDrawingBuffer: true });
    if (!gl) throw new Error('This browser has no WebGL 2.');
    this.setup();
    canvas.addEventListener('webglcontextlost', e => e.preventDefault());
    canvas.addEventListener('webglcontextrestored', () => { this.setup(); this.onrestore?.(); });
  }
  setup() {
    const gl = this.gl, pr = this.pr = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
      const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(sh));
      gl.attachShader(pr, sh);
    }
    gl.linkProgram(pr); gl.useProgram(pr);
    this.loc = new Proxy({}, { get: (o, k) => (k in o ? o[k] : (o[k] = gl.getUniformLocation(pr, k))) });
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    const c = gl.getAttribLocation(pr, 'c'); gl.enableVertexAttribArray(c); gl.vertexAttribPointer(c, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1i(this.loc.F, 0); gl.uniform1i(this.loc.photo, 1); gl.uniform1i(this.loc.media, 2);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.blank = this.texture(); this.photo = null;
  }
  texture() {
    const gl = this.gl, t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, t);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    return t;
  }
  upload(t, src) {
    const gl = this.gl; gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
  }
  setPhoto(canvas) {
    this.photo ??= this.texture(); this.upload(this.photo, canvas); this.aspect = canvas.width / canvas.height;
  }
  // Prepares an outline for drawing; call again when it changes.
  shape(polys, { wall = null, kind = 'free', old = null } = {}) {
    const gl = this.gl;
    const b = wall || bounds(polys.flat()), pad = wall ? 0 : .03;
    const box = [b[0] - pad, b[1] - pad, b[2] + pad, b[3] + pad];
    const f = field(polys, box, SIZE);
    if (wall) { f.max = 0; for (let i = 0; i < f.data.length; i += 4) { f.data[i] = polys.length ? -f.data[i] : 1; f.max = Math.max(f.max, f.data[i]); } }
    const tex = old?.tex || this.texture();
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, SIZE, SIZE, 0, gl.RGBA, gl.FLOAT, f.data);
    let face = [1 / (b[2] - b[0]), 0, -b[0] / (b[2] - b[0]), 0, 1 / (b[3] - b[1]), -b[1] / (b[3] - b[1]), 0, 0, 1];
    let ratio = (b[2] - b[0]) / (b[3] - b[1]);
    if (kind === 'quad') {
      const c = polys[0].reduce((a, q) => [a[0] + q[0] / 4, a[1] + q[1] / 4], [0, 0]);
      const q = [...polys[0]].sort((m, n) => Math.atan2(m[1] - c[1], m[0] - c[0]) - Math.atan2(n[1] - c[1], n[0] - c[0]));
      // start at the top left corner
      const s = q.reduce((m, v, i) => (v[0] + v[1] < q[m][0] + q[m][1] ? i : m), 0);
      const r = [0, 1, 2, 3].map(i => q[(s + i) % 4]), L = (m, n) => Math.hypot(m[0] - n[0], m[1] - n[1]);
      face = homography(r, [[0, 0], [1, 0], [1, 1], [0, 1]]) || face;
      ratio = (L(r[0], r[1]) + L(r[3], r[2])) / (L(r[0], r[3]) + L(r[1], r[2]));
    }
    return { tex, box, face, ratio, deep: f.max };
  }
  drop(s) { if (s) this.gl.deleteTexture(s.tex); }

  // view: scene units -> stage units. sim: 0 for real projection, otherwise the brightness of the room in the preview.
  frame({ items, view, sim, time, beat = 0, level = 0, size }) {
    const gl = this.gl, L = this.loc;
    const [w, h] = size || [this.canvas.width, this.canvas.height];
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.photo || this.blank);
    gl.uniform1f(L.aspect, this.aspect || 1); gl.uniform1f(L.T, time); gl.uniform1f(L.beat, beat); gl.uniform1f(L.level, level); gl.uniform1f(L.sim, sim);
    const clip = mul([2, 0, -1, 0, -2, 1, 0, 0, 1], view);
    const place = (box, warp) => {
      let m = warp ? mul(mul([2, 0, -1, 0, -2, 1, 0, 0, 1], warp), view) : clip;
      const z = m[6] * (box[0] + box[2]) / 2 + m[7] * (box[1] + box[3]) / 2 + m[8];
      if (z < 0) m = m.map(v => -v);
      gl.uniformMatrix3fv(L.M, false, col3(m)); gl.uniform4fv(L.box, box);
    };
    if (sim > 0 && this.photo) { gl.uniform1i(L.raw, 1); place([0, 0, this.aspect, 1]); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    gl.uniform1i(L.raw, 0);
    for (const it of items) {
      const s = it.shape;
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, s.tex);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, it.media?.tex || this.blank);
      gl.uniform1f(L.mediaAspect, it.media?.aspect || 1); gl.uniform1f(L.faceAspect, s.ratio);
      gl.uniformMatrix3fv(L.face, false, col3(s.face));
      gl.uniform1f(L.deep, s.deep); gl.uniform1f(L.grow, it.grow || 0); gl.uniform1f(L.seed, it.seed || 0);
      gl.uniform1i(L.look, it.look); gl.uniform1i(L.wall, it.wall ? 1 : 0);
      it.colors.forEach((c, i) => gl.uniform3fv(L['ABC'[i]], hex(c)));
      place(s.box, it.warp); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  }
}
