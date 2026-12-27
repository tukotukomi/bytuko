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
  return { size(w, h) { target.setSize(w, h); const k = h * .00125 * LOOK.width; u.uPx.value.set(k / w, k / h); }, target,
    show(renderer) { u.uNF.value.set(camera.near, camera.far); renderer.setRenderTarget(null); renderer.render(scene, cam); } };
}
