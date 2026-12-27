// Light, sky and water. The palette moves through the day; every shader reads the same uniforms.
import * as THREE from 'three';
import { MAPX, MAPZ, shore, height, shoalAt, mid, half } from './river.js';
const C = h => new THREE.Color(h), V = (...a) => new THREE.Vector3(...a);
export const U = { uTime: { value: 0 }, uTop: { value: C(0) }, uMid: { value: C(0) }, uLow: { value: C(0) }, uSunCol: { value: C(0) }, uSunDir: { value: V(0, 1, 0) }, uAmb: { value: C(0) }, uFog: { value: .003 }, uCloud: { value: C(0) } };

// hour, top of sky, middle, horizon, sunlight, clouds, overall tint, haze, sun height
const DAY = [
  [6, '#7f88b4', '#d9b9b4', '#e8cf9c', '#ffd9a0', '#f1ddd2', '#c4b7b4', .0052, .1],
  [8.5, '#7ba0c0', '#c3d3d2', '#ecdfbd', '#ffe6b8', '#fbf3e4', '#e9dfcd', .0033, .42],
  [13, '#5f93bd', '#a9c8d3', '#dde3d2', '#fff2d6', '#ffffff', '#fbf6ea', .0023, .95],
  [17, '#7290b8', '#cfc6bd', '#ecd49a', '#ffdf9c', '#fbe9d2', '#f3e2c2', .0027, .4],
  [18.8, '#7078ae', '#d6aaa4', '#d9b771', '#ffc873', '#eec3b0', '#d9b89a', .0034, .14],
  [20, '#4b5183', '#9c7f95', '#c19a72', '#f0a868', '#a88a9c', '#8f8292', .0042, .03],
].map(r => r.map((x, i) => typeof x === 'string' ? C(x) : x));
export function setHour(h) {
  let i = 0; while (i < DAY.length - 2 && h > DAY[i + 1][0]) i++;
  const a = DAY[i], b = DAY[i + 1], k = Math.min(1, Math.max(0, (h - a[0]) / (b[0] - a[0]))), mix = (u, n) => u.value.copy(a[n]).lerp(b[n], k);
  mix(U.uTop, 1); mix(U.uMid, 2); mix(U.uLow, 3); mix(U.uSunCol, 4); mix(U.uCloud, 5); mix(U.uAmb, 6);
  U.uFog.value = a[7] + (b[7] - a[7]) * k; const e = a[8] + (b[8] - a[8]) * k, az = h < 13 ? .5 : 2.5;   // sun over the far bank, morning one way and evening the other
  U.uSunDir.value.set(Math.cos(az), e, -Math.sin(az)).normalize();
}

export const GLSL = `
uniform vec3 uTop,uMid,uLow,uSunCol,uSunDir,uAmb,uCloud; uniform float uFog,uTime;
float h2(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return ns(p)*.52+ns(p*2.07+3.1)*.28+ns(p*4.3+9.)*.2;}
vec3 skyCol(vec3 d){float e=max(d.y,0.);vec3 c=mix(uLow,uMid,smoothstep(0.,.2,e));c=mix(c,uTop,smoothstep(.12,.6,e));float s=max(dot(d,uSunDir),0.);return c+uSunCol*(pow(s,6.)*.12+pow(s,60.)*.16);}
vec3 fogged(vec3 c,vec3 w){vec3 v=w-cameraPosition;float l=length(v);vec3 d=v/l;d.y=.015;return mix(c,skyCol(normalize(d)),1.-exp(-pow(l*uFog,1.5)));}
`;

export function buildSky() {
  const m = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), new THREE.ShaderMaterial({ uniforms: U, side: THREE.BackSide, depthWrite: false, depthTest: false,
    vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p;}',
    fragmentShader: GLSL + `varying vec3 vD;void main(){vec3 d=normalize(vD);vec3 c=skyCol(d);
      float e=max(d.y,0.),az=atan(d.x,-d.z);                              // three washes laid one under the other, each with its own wet edge
      float w1=(fb(vec2(az*2.2,e*3.+uTime*.002))-.5),w2=(fb(vec2(az*5.+4.,e*9.-uTime*.003))-.5);
      float up=smoothstep(.27,.50,e+w1*.22+w2*.06),lo=smoothstep(.20,.05,e+w1*.10+w2*.05);
      c=mix(uMid,mix(uTop,uMid,.22),up);c=mix(c,uLow,lo);
      c=mix(c,uCloud,smoothstep(.02,.16,w1+w2*.35)*smoothstep(.1,.22,e)*(1.-up)*.6);
      c=mix(c,uTop*.9,smoothstep(.05,.13,w2)*up*.3);
      float gl=max(dot(d,uSunDir),0.);c+=uSunCol*(pow(gl,8.)*.10+pow(gl,70.)*.12);float w=0.;
      float s=max(dot(d,uSunDir),0.);c+=uSunCol*smoothstep(.99925,.99965,s)*.8*(1.-w*.6);
      gl_FragColor=vec4(c,1.);}` }));
  m.frustumCulled = false; m.renderOrder = -10; return m;
}

// depth, distance to shore and white water, baked once
export function riverTexture(W = 1024, H = 512) {
  const a = new Uint8Array(W * H * 4);
  for (let j = 0, n = 0; j < H; j++) for (let i = 0; i < W; i++, n += 4) {
    const x = ((i + .5) / W * 2 - 1) * MAPX, z = ((j + .5) / H * 2 - 1) * MAPZ, s = shore(x, z), y = height(x, z, s);
    a[n] = Math.max(0, Math.min(255, 128 + s * 3)); a[n + 1] = Math.abs(z - mid(x)) < half(x) + 5 ? shoalAt(x) * 255 : 0; a[n + 2] = Math.max(0, Math.min(255, -y * 34)); a[n + 3] = 255;
  }
  const t = new THREE.DataTexture(a, W, H); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

function normalTile(N = 256) {
  const h = new Float32Array(N * N), T = Math.PI * 2 / N; let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 46; k++) { const fx = Math.round((r() * 2 - 1) * 11), fy = Math.round((r() * 2 - 1) * 15), p = r() * 7, a = 1 / (1.5 + Math.hypot(fx, fy)); for (let j = 0, n = 0; j < N; j++) for (let i = 0; i < N; i++, n++) h[n] += a * Math.sin((i * fx + j * fy) * T + p); }
  const d = new Uint8Array(N * N * 4), at = (i, j) => h[((j + N) % N) * N + (i + N) % N];
  for (let j = 0, n = 0; j < N; j++) for (let i = 0; i < N; i++, n += 4) { const c = v => Math.max(0, Math.min(255, 128 + v * 260)); d[n] = c(at(i + 1, j) - at(i - 1, j)); d[n + 1] = c(at(i, j + 1) - at(i, j - 1)); d[n + 2] = c(at(i, j) * .3); d[n + 3] = 255; }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

const RINGS = 14;
export function buildWater() {
  const target = new THREE.WebGLRenderTarget(512, 512, { samples: 0 }), rings = Array.from({ length: RINGS }, () => new THREE.Vector4(0, 0, -99, 0)); let ri = 0;
  const u = { ...U, uRefl: { value: target.texture }, uM: { value: new THREE.Matrix4() }, uMap: { value: riverTexture() }, uN: { value: normalTile() }, uRing: { value: rings }, uCanoe: { value: new THREE.Vector4() } };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(MAPX * 2, MAPZ * 2, 1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: u,
    vertexShader: 'uniform mat4 uM;varying vec3 vW;varying vec4 vR;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vR=uM*w;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: GLSL + `uniform sampler2D uRefl,uMap,uN;uniform vec4 uRing[${RINGS}];uniform vec4 uCanoe;varying vec3 vW;varying vec4 vR;
      void main(){vec2 p=vW.xz;
      vec2 k=p-uCanoe.xy;k=vec2(k.x*uCanoe.w+k.y*uCanoe.z,-k.x*uCanoe.z+k.y*uCanoe.w);   // no water inside the canoe: k.x across, k.y along
      float al=abs(k.y)/2.55;if(al<1.&&abs(k.x)<.43*pow(1.-pow(al,2.3),.8))discard;
      vec4 m=texture2D(uMap,p/vec2(${(MAPX * 2).toFixed(1)},${(MAPZ * 2).toFixed(1)})+.5);float sd=(m.r-.502)*85.,rough=m.g,deep=m.b*7.5;
      vec2 q=vec2(p.x,p.y-58.*sin(p.x*.0058)-22.*sin(p.x*.0131+1.9));float t=uTime;
      vec3 V=cameraPosition-vW;float dist=length(V);V/=dist;
      vec2 n=(texture2D(uN,q*vec2(.021,.043)-t*vec2(.013,.002)).xy-.5)*.9+(texture2D(uN,q*vec2(.083,.13)-t*vec2(.05,-.008)).xy-.5)*.75+(texture2D(uN,q*vec2(.3,.41)-t*vec2(.12,.02)).xy-.5)*.3;
      n*=(.15+rough*.6)*mix(1.,.35,smoothstep(20.,220.,dist));
      float ringl=0.;
      for(int i=0;i<${RINGS};i++){float a=t-uRing[i].z;if(a<0.||a>4.5)continue;vec2 dv=p-uRing[i].xy;float l=length(dv),e=l-a*1.05,w=exp(-abs(e)*2.6)*uRing[i].w*(1.-a/4.5);if(l>7.)continue;float s=sin(e*8.5)*w;n+=dv/(l+.05)*s*.6;ringl+=max(s,0.)*.5;}
      vec3 N=normalize(vec3(n.x,1.,n.y));
      vec2 uv=vR.xy/vR.w+vec2(n.x,-abs(n.y)*1.3+n.y*.3)*mix(.32,.13,smoothstep(3.,60.,dist));
      vec3 refl=texture2D(uRefl,clamp(uv,.002,.998)).rgb;
      float F=.05+.95*pow(1.-max(dot(V,N),0.),3.6);F=clamp(F,0.,.93);
      vec3 body=mix(vec3(.50,.43,.25),vec3(.23,.35,.33),smoothstep(.1,2.2,deep));body=mix(body,vec3(.12,.22,.25),smoothstep(2.,6.5,deep));
      body*=(.62+.38*uAmb)*(.92+.2*fb(q*.09));
      vec3 c=mix(body,refl*.97,F);
      float sp=pow(max(dot(reflect(-V,N),uSunDir),0.),260.);c+=uSunCol*smoothstep(.25,.6,sp)*.4;
      float br=fb(vec2(q.x*.10+q.y*.02,q.y*1.15)+vec2(-t*.02,0.)),b2=fb(vec2(q.x*.07+30.,q.y*.8)-vec2(t*.015,0.));      // long flat brush strokes across the water
      float far=smoothstep(4.,16.,dist)*smoothstep(170.,50.,dist)*(1.-rough);
      c=mix(c,body*.72+c*.12,smoothstep(.61,.645,br)*far*.62);c=mix(c,mix(uMid,uTop,.35)*.95,smoothstep(.66,.69,b2)*far*.45);
      float fo=fb(q*vec2(.32,1.15)-t*vec2(.55,0.))*.6+fb(q*vec2(1.4,3.1)-t*vec2(1.7,0.))*.45;
      float wh=smoothstep(.72-rough*.28,.92-rough*.22,fo)*smoothstep(.12,.7,rough);
      wh=max(wh,smoothstep(-.9,-.1,sd+sin(t*.9+p.x*.6)*.22+fo*.5-.4)*.22);
      wh+=ringl;
      c=mix(c,mix(uAmb,vec3(1.),.35)*1.02,clamp(wh,0.,1.)*.72);
      gl_FragColor=vec4(fogged(c,vW),1.);}` }));
  mesh.frustumCulled = false;
  // the mirror: the scene drawn again from below the surface
  const cam = new THREE.PerspectiveCamera(), plane = new THREE.Plane(), clip = new THREE.Vector4(), q = new THREE.Vector4(), p = V(), look = V(), Y = V(0, 1, 0);
  return { mesh, u,
    ring(x, z, w = 1) { rings[ri].set(x, z, U.uTime.value, w); ri = (ri + 1) % RINGS; },
    size(w, h) { target.setSize(w >> 1, h >> 1); },
    mirror(renderer, scene, camera, hide) {
      camera.updateMatrixWorld(); p.setFromMatrixPosition(camera.matrixWorld); look.set(0, 0, -1).applyQuaternion(camera.quaternion).add(p); look.y *= -1;
      cam.position.set(p.x, -p.y, p.z); cam.up.set(0, 1, 0).applyQuaternion(camera.quaternion).reflect(Y); cam.lookAt(look); cam.near = camera.near; cam.far = camera.far; cam.updateMatrixWorld(); cam.projectionMatrix.copy(camera.projectionMatrix);
      u.uM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
      plane.setFromNormalAndCoplanarPoint(Y, look.set(0, 0, 0)).applyMatrix4(cam.matrixWorldInverse); clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
      const e = cam.projectionMatrix.elements; q.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); clip.multiplyScalar(2 / clip.dot(q)); e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + 1 - .002; e[14] = clip.w;
      mesh.visible = false; const was = hide.map(o => o.visible); hide.forEach(o => o.visible = false);
      renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(null);
      mesh.visible = true; hide.forEach((o, i) => o.visible = was[i]);
    } };
}
