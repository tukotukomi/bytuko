// The last step of every frame: plum ink around every shape, the way Farm Hop draws it. Nothing is blurred.
// A line goes wherever one thing stands clearly in front of another, so near things get bold outlines and the far bank only a fine edge.
import * as THREE from 'three';
export const LOOK = { width: 1, ink: 0x2b1d33, strength: .88, colour: 1.03 };  // line width, line colour, how dark the line is, richness of colour
export function buildInk(camera) {
  const target = new THREE.WebGLRenderTarget(4, 4, { samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
  const u = { uT: { value: target.texture }, uD: { value: target.depthTexture }, uPx: { value: new THREE.Vector2() }, uNF: { value: new THREE.Vector2() }, uInk: { value: new THREE.Color(LOOK.ink) }, uK: { value: new THREE.Vector2(LOOK.strength, LOOK.colour) } };
  const scene = new THREE.Scene(), cam = new THREE.Camera(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `uniform sampler2D uT;uniform highp sampler2D uD;uniform vec2 uPx,uNF,uK;uniform vec3 uInk;varying vec2 vU;
    float W(vec2 p){float d=texture2D(uD,p).r;return (uNF.y-d*(uNF.y-uNF.x))/(uNF.x*uNF.y);}   // 1 / distance: flat ground, however steeply seen, cancels out below
    float edge(vec2 p,vec2 t){float c=W(p);vec2 x=vec2(t.x,0.),y=vec2(0.,t.y);return max(abs(W(p-x)+W(p+x)-2.*c),abs(W(p-y)+W(p+y)-2.*c))/c;}
    void main(){vec3 c=texture2D(uT,vU).rgb;float d=1./W(vU);
      float wide=mix(1.,.55,smoothstep(12.,110.,d));vec2 t=uPx*wide,h=t*.35;
      float e=0.;e+=smoothstep(.07,.15,edge(vU+h,t));e+=smoothstep(.07,.15,edge(vU-h,t));e+=smoothstep(.07,.15,edge(vU+vec2(h.x,-h.y),t));e+=smoothstep(.07,.15,edge(vU-vec2(h.x,-h.y),t));e*=.25;
      c=max(mix(vec3(dot(c,vec3(.3,.59,.11))),c,uK.y),0.);
      vec3 ink=mix(uInk,c*.55+uInk*.25,smoothstep(25.,170.,d));               // far ink is thinned with the colour of the air
      gl_FragColor=vec4(mix(c,ink,e*uK.x),1.);}` })); quad.frustumCulled = false; scene.add(quad);
  // through the camera: the same ink, then real depth of field, exposure, film and a little fall-off in the corners
  const lens = { ...u, uFocus: { value: 30 }, uBlur: { value: 0 }, uGain: { value: 1 }, uFilm: { value: 0 }, uAsp: { value: 1 }, uTaps: { value: 16 }, uFrame: { value: new THREE.Vector4(.5, .5, .5, .5) } };
  const glass = new THREE.ShaderMaterial({ uniforms: lens, depthTest: false, depthWrite: false, vertexShader: quad.material.vertexShader, fragmentShader: quad.material.fragmentShader
    .replace('varying vec2 vU;', 'uniform float uFocus,uBlur,uGain,uFilm,uAsp,uTaps;uniform vec4 uFrame;varying vec2 vU;')
    .replace('mix(1.,.55,smoothstep(12.,110.,d))', 'mix(1.,.7,smoothstep(20.,160.,d))')
    .replace(/gl_FragColor=.*$/m, `vec3 o=mix(c,ink,e*uK.x*.9);
      float R=min(uBlur*abs(1./d-1./uFocus),.028);                       // how far this point smears
      vec2 v=(vU-uFrame.xy)/uFrame.zw;if(max(abs(v.x),abs(v.y))>1.02)R=0.;      // no need to blur what the mask covers
      vec3 s=vec3(0.);float w=0.,reach=max(R,min(uBlur*.25/uFocus,.012));if(reach>.0009&&max(abs(v.x),abs(v.y))<1.02){for(int i=0;i<40;i++){if(float(i)>=uTaps)break;float f=(float(i)+.5)/uTaps,a=float(i)*2.39996,r=sqrt(f)*reach;vec2 q=vU+vec2(cos(a)/uAsp,sin(a))*r;float D=1./W(q),C=min(uBlur*abs(1./D-1./uFocus),.028);
        float k=D>d*.985?smoothstep(r*.55,r,max(C,min(R,C+.0006)))+.0001:smoothstep(r*.7,r,C)+.0001;vec3 t=texture2D(uT,q).rgb;k*=1.+2.2*pow(max(t.r,max(t.g,t.b)),6.);s+=t*k;w+=k;}
        s=mix(vec3(dot(s,vec3(.3,.59,.11))),s,uK.y)/w;o=mix(o,s,smoothstep(.0008,.0026,R));}
      o=o*uGain;o=mix(o,1.-exp(-o*1.35)*.9,smoothstep(.86,1.6,max(o.r,max(o.g,o.b)))*.5);      // highlights roll off before they burn out
      float g=dot(o,vec3(.3,.59,.11));if(uFilm>1.5)o=vec3(smoothstep(-.04,1.03,g))*vec3(1.01,1.,.975);else if(uFilm>.5)o=mix(vec3(g),o,.9)*vec3(1.09,1.,.86)+vec3(.025,.012,.0);
      o*=1.-.26*smoothstep(.75,1.75,dot(v,v));gl_FragColor=vec4(o,1.);}`) }), plain = quad.material;
  return { lens(on, o) { quad.material = on ? glass : plain; if (on) { lens.uFocus.value = o.focus; lens.uBlur.value = o.blur; lens.uGain.value = o.gain; lens.uFilm.value = o.film; lens.uTaps.value = o.taps; lens.uAsp.value = target.width / target.height; lens.uFrame.value.set(...o.frame); } }, size(w, h) { target.setSize(w, h); const k = h * .00125 * LOOK.width; u.uPx.value.set(k / w, k / h); }, target,
    show(renderer) { u.uNF.value.set(camera.near, camera.far); renderer.setRenderTarget(null); renderer.render(scene, cam); } };
}
