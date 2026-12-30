// Light, sky and water. The palette moves through the day; every shader reads the same uniforms.
import * as THREE from 'three';
import { HERE, MID_GLSL, MAPX, MAPZ, shore, height, shoalAt, mid, half } from './river.js';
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
  U.uFog.value = (a[7] + (b[7] - a[7]) * k) * (HERE.peak ? .62 : 1); const e = a[8] + (b[8] - a[8]) * k, az = h < 13 ? .5 : 2.5;   // sun over the far bank, morning one way and evening the other
  U.uSunDir.value.set(Math.cos(az), e, -Math.sin(az)).normalize();
}

// The house look: light snaps to three flat tones.
const RAMP = new THREE.DataTexture(new Uint8Array([112, 184, 255]), 3, 1, THREE.RedFormat); RAMP.minFilter = RAMP.magFilter = THREE.NearestFilter; RAMP.needsUpdate = true;
export const toon = ({ shininess, specular, ...o }) => new THREE.MeshToonMaterial({ gradientMap: RAMP, ...o });

export const GLSL = `
uniform vec3 uTop,uMid,uLow,uSunCol,uSunDir,uAmb,uCloud; uniform float uFog,uTime;
float h2(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return ns(p)*.52+ns(p*2.07+3.1)*.28+ns(p*4.3+9.)*.2;}
vec3 skyCol(vec3 d){float e=max(d.y,0.);vec3 c=mix(uLow,uMid,smoothstep(0.,.2,e));c=mix(c,uTop,smoothstep(.12,.6,e));float s=max(dot(d,uSunDir),0.);return c+uSunCol*(pow(s,6.)*.12+pow(s,60.)*.16);}
vec3 fogged(vec3 c,vec3 w){vec3 v=w-cameraPosition;float l=length(v);vec3 d=v/l;d.y=.015;
  float a=1.-exp(-max(l-18.,0.)*.007);vec3 air=mix(uTop,uMid,.6);              // far things turn cooler and paler, but keep their shape
  c=mix(c,c*.6+air*.42,a*.62);
  return mix(c,mix(skyCol(normalize(d)),air,.4),1.-exp(-pow(l*uFog*.8,1.7)));}
`;

export function buildSky() {
  const m = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), new THREE.ShaderMaterial({ uniforms: U, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}',       // as far away as anything can be, and drawn after the land, so clouds are only painted where they show
    fragmentShader: GLSL + `varying vec3 vD;void main(){vec3 d=normalize(vD);vec3 c=skyCol(d);
      float e=max(d.y,0.),az=atan(d.x,-d.z);                              // clean bands of colour with long flat clouds between them
      float wv=sin(az*5.)*.014+sin(az*11.+2.)*.007;
      c=mix(uLow,uMid,smoothstep(.02,.17,e+wv));c=mix(c,uTop,smoothstep(.2,.56,e+wv));
      vec2 q=vec2(az*3.2+uTime*.004,e*15.);float a=fb(q)+fb(q*vec2(2.7,1.6)+5.)*.32,m=smoothstep(.03,.12,e)*smoothstep(.75,.4,e);
      float w=smoothstep(.80,.815,a)*m,under=smoothstep(.80,.815,fb(q+vec2(.05,.30))+fb((q+vec2(.05,.30))*vec2(2.7,1.6)+5.)*.32);
      c=mix(c,mix(mix(uMid,uTop,.42),uCloud,under),w*.85);                    // lit on top, lavender beneath
      float gl=max(dot(d,uSunDir),0.);c+=uSunCol*(smoothstep(.955,.96,gl)*.05+smoothstep(.985,.988,gl)*.07);
      float s=max(dot(d,uSunDir),0.);c+=uSunCol*smoothstep(.9988,.9990,s)*.8*(1.-w*.7);
      gl_FragColor=vec4(c,1.);}` }));
  m.frustumCulled = false; m.renderOrder = 5; return m;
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
  const target = new THREE.WebGLRenderTarget(512, 512, { samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), rings = Array.from({ length: RINGS }, () => new THREE.Vector4(0, 0, -99, 0)); let ri = 0;
  const u = { ...U, uRefl: { value: target.texture }, uM: { value: new THREE.Matrix4() }, uMap: { value: riverTexture() }, uN: { value: normalTile() }, uRing: { value: rings }, uCanoe: { value: new THREE.Vector4() } };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(MAPX * 2, MAPZ * 2, 1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: u,
    vertexShader: 'uniform mat4 uM;varying vec3 vW;varying vec4 vR;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vR=uM*w;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: GLSL + `uniform sampler2D uRefl,uMap,uN;uniform vec4 uRing[${RINGS}];uniform vec4 uCanoe;varying vec3 vW;varying vec4 vR;
      // edges as crisp as the pixels allow. Once a stroke is thinner than a pixel it fades to its average instead of breaking into dashes
      float cut(float e,float s,float v){float w=max(fwidth(v)*.75,s);return smoothstep(e-w,e+w,v);}
      float thin(vec2 g,vec2 f){vec2 r=g*f;return 1.-smoothstep(.35,1.1,max(r.x,r.y));}
      void main(){vec2 p=vW.xz;
      vec2 k=p-uCanoe.xy;k=vec2(k.x*uCanoe.w+k.y*uCanoe.z,-k.x*uCanoe.z+k.y*uCanoe.w);   // no water inside the canoe: k.x across, k.y along
      float al=abs(k.y)/2.55;if(al<1.&&abs(k.x)<.473*pow(1.-pow(al,2.3),.8))discard;
      vec4 m=texture2D(uMap,p/vec2(${(MAPX * 2).toFixed(1)},${(MAPZ * 2).toFixed(1)})+.5);float sd=(m.r-.502)*85.,rough=m.g,deep=m.b*7.5;
      vec2 q=vec2(p.x,p.y-${MID_GLSL});float t=uTime;vec2 g=fwidth(q);      // g: how much river one pixel covers
      vec3 V=cameraPosition-vW;float dist=length(V);V/=dist;
      vec2 n=(texture2D(uN,q*vec2(.021,.043)-t*vec2(.013,.002)).xy-.5)*.9+(texture2D(uN,q*vec2(.083,.13)-t*vec2(.05,-.008)).xy-.5)*.75+(texture2D(uN,q*vec2(.3,.41)-t*vec2(.12,.02)).xy-.5)*.12;
      n*=(.11+rough*.4)*mix(1.,.35,smoothstep(20.,220.,dist));
      float ringl=0.,near=min(dist,length(dFdx(p))*1640.);                // near: how close it looks, through a long lens too
      for(int i=0;i<${RINGS};i++){float a=t-uRing[i].z;if(a<0.||a>4.5)continue;vec2 dv=p-uRing[i].xy;float l=length(dv),e=l-a*1.05,w=exp(-abs(e)*2.6)*uRing[i].w*(1.-a/4.5);if(l>7.)continue;float s=sin(e*8.5)*w;n+=dv/(l+.05)*s*.25;float soft=.03+min(g.y*3.2,.22);float th=mix(.60,.30,smoothstep(4.,15.,near))*max(uRing[i].w*(1.-a/4.5),1.);ringl=max(ringl,smoothstep(th+.03-soft,th+.03+soft,s));}
      vec3 N=normalize(vec3(n.x,1.,n.y));
      vec2 uv=vR.xy/vR.w+vec2(n.x,-abs(n.y)*1.3+n.y*.3)*mix(.32,.13,smoothstep(3.,60.,dist));
      vec3 refl=texture2D(uRefl,clamp(uv,.002,.998)).rgb;
      float F=.05+.95*pow(max(1.-max(dot(V,N),0.),0.),3.6);F=clamp(F,0.,.93);
      float dp=deep+(fb(q*.11)-.5)*1.3;vec3 body=mix(vec3(.62,.56,.36),vec3(.36,.56,.52),smoothstep(.75,.85,dp));body=mix(body,vec3(.25,.47,.50),smoothstep(2.4,2.55,dp));body=mix(body,vec3(.19,.38,.45),smoothstep(4.4,4.6,dp));   // depth in flat steps, like the chart
      body*=(.62+.38*uAmb);
      vec3 c=mix(body,refl*.97,F);
      c*=mix(.84,1.,smoothstep(2.,34.,dist));                                 // you look down into dark water near the canoe, and across pale water far off
      float hx=abs(k.x)-.473*pow(max(1.-pow(min(al,1.),2.3),0.),.8),hz=max(abs(k.y)-2.55,0.);c*=1.-.42*exp(-(max(hx,0.)+hz)*4.2);   // the canoe's own shade
      float sp=pow(max(dot(reflect(-V,N),uSunDir),0.),260.);c+=uSunCol*cut(.43,.03,sp)*thin(g,vec2(.6,.9))*.38;
      float far=smoothstep(4.,16.,dist)*smoothstep(170.,50.,dist)*(1.-rough),br=0.,b2=0.;       // each pattern is only worked out where it can show
      if(far>0.){br=fb(vec2(q.x*.10+q.y*.02,q.y*1.15)+vec2(-t*.02,0.));b2=fb(vec2(q.x*.07+30.,q.y*.8)-vec2(t*.015,0.));      // long flat brush strokes across the water
        far*=smoothstep(.49,.53,fb(q*vec2(.13,.21)+7.));}                    // strokes lift off the paper, they don't run bank to bank
      c=mix(c,body*.72+c*.12,cut(.614,.004,br)*thin(g,vec2(.2,2.4))*far*.4);c=mix(c,mix(uMid,vec3(1.),.45),cut(.659,.004,b2)*thin(g,vec2(.2,1.7))*far*.6);
      float fo=.5,edge=fwidth(sd)*3.;if(rough>.11||sd>-3.-edge)fo=fb(q*vec2(.32,1.15)-t*vec2(.55,0.))*.6+fb(q*vec2(1.4,3.1)-t*vec2(1.7,0.))*.45;
      float wh=cut(.78-rough*.24,.012,fo)*mix(.3,1.,thin(g,vec2(1.4,3.1)))*smoothstep(.12,.5,rough);
      wh=max(wh,cut(-.59,.03,sd+sin(t*.9+p.x*.6)*.2+fo*.4-.3)*.6);
      wh+=ringl;
      c=mix(c,mix(uAmb,vec3(1.),.35)*1.02,clamp(wh,0.,1.)*.78);
      gl_FragColor=vec4(fogged(c,vW),1.);}` }));
  mesh.frustumCulled = false;
  // the mirror: the scene drawn again from below the surface
  const cam = new THREE.PerspectiveCamera(), plane = new THREE.Plane(), clip = new THREE.Vector4(), q = new THREE.Vector4(), p = V(), look = V(), Y = V(0, 1, 0);
  return { mesh, u,
    ring(x, z, w = 1) { rings[ri].set(x, z, U.uTime.value, w); ri = (ri + 1) % RINGS; },
    size(w, h) { target.setSize(Math.round(w * .6), Math.round(h * .6)); },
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
