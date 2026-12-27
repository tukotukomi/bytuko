// The last step of every frame: the scene goes through here and comes out as watercolour.
// Detail gathers into brush-sized patches, tones settle into a few washes, pigment pools at the edges, and paper shows through.
import * as THREE from 'three';
export const LOOK = { brush: .85, washes: .55, pool: .5, paper: .85 };          // turn these up for more paint, down for more detail

function paperTile(N = 512) {                                               // r: tooth of the paper, g: uneven wash, b: wobble
  const d = new Uint8Array(N * N * 4); let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const layer = n => { const g = Float32Array.from({ length: n * n }, r); return (x, y) => { x *= n / N; y *= n / N; const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = (p, q) => g[((j + q) % n) * n + (i + p) % n]; return (a(0, 0) * (1 - u) + a(1, 0) * u) * (1 - v) + (a(0, 1) * (1 - u) + a(1, 1) * u) * v; }; };
  const a = layer(170), b = layer(85), c = layer(256), e = layer(5), f = layer(14), h = layer(40), k = layer(22);
  for (let y = 0, n = 0; y < N; y++) for (let x = 0; x < N; x++, n += 4) { d[n] = 255 * (a(x, y) * .45 + b(x, y) * .3 + c(x, y) * .25); d[n + 1] = 255 * (e(x, y) * .5 + f(x, y) * .3 + h(x, y) * .2); d[n + 2] = 255 * (k(x, y) * .6 + h(y, x) * .4); d[n + 3] = 255; }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
export function buildPaint() {
  const target = new THREE.WebGLRenderTarget(4, 4, { samples: 4 }), u = { uT: { value: target.texture }, uP: { value: paperTile() }, uPx: { value: new THREE.Vector2() }, uLook: { value: new THREE.Vector4() }, uH: { value: 1 } };
  const scene = new THREE.Scene(), cam = new THREE.Camera(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `uniform sampler2D uT,uP;uniform vec2 uPx;uniform vec4 uLook;uniform float uH;varying vec2 vU;
    float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}
    void main(){vec2 pg=gl_FragCoord.xy/uH;                                   // screen heights, so every screen gets the same brush
      vec4 pap=texture2D(uP,pg*2.1);vec3 wash=texture2D(uP,pg*.8).rgb;
      vec2 st=uPx*uH*.00155*uLook.x,uv=vU+(vec2(pap.b,texture2D(uP,pg*2.1+.37).b)-.5)*st*2.6;
      vec3 all=vec3(0.),sum=vec3(0.);float W=0.;
      for(int s=0;s<4;s++){vec2 q=vec2(s==0||s==2?-1.:1.,s<2?-1.:1.);vec3 m=vec3(0.);float m2=0.;
        for(int i=0;i<3;i++)for(int j=0;j<3;j++){vec3 c=texture2D(uT,uv+q*vec2(float(i),float(j))*st).rgb;m+=c;float l=lum(c);m2+=l*l;}
        m/=9.;all+=m*.25;float l=lum(m),v=max(m2/9.-l*l,0.),w=1./(1e-5+v*v*400.+v*.02);sum+=m*w;W+=w;}
      vec3 c=sum/W;float L=lum(c);
      c+=clamp((c-all)*uLook.z*1.6,-.14,.07);                                 // pigment pools along the edge of a shape
      L=max(lum(c),.02);float n=L*9.+(wash.g-.5)*1.2+(pap.r-.5)*.15,f=fract(n),k=(floor(n)+smoothstep(.36,.64,f))/9.-((wash.g-.5)*1.2+(pap.r-.5)*.15)/9.;
      c*=mix(1.,clamp(k/L,.72,1.35),uLook.y);
      float g=lum(c);c=mix(vec3(g),c,1.1);                                    // clean colour
      c*=1.+(wash.g-.5)*.16*uLook.w;
      c*=1.+(pap.r-.5)*mix(.34,.13,smoothstep(.15,.8,g))*uLook.w;             // paint settles into the tooth, most where it's thick
      c+=smoothstep(.70,.80,pap.r)*.045*uLook.w*smoothstep(.12,.4,g);          // and skips over the high spots
      c=mix(vec3(.105,.11,.14),vec3(1.,.985,.95),clamp(c,0.,1.));             // indigo darks, never black; paper whites
      gl_FragColor=vec4(c,1.);}` })); quad.frustumCulled = false; scene.add(quad);
  return { size(w, h) { target.setSize(w, h); u.uPx.value.set(1 / w, 1 / h); u.uH.value = h; }, target,
    show(renderer) { u.uLook.value.set(LOOK.brush, LOOK.washes, LOOK.pool, LOOK.paper); renderer.setRenderTarget(null); renderer.render(scene, cam); } };
}
