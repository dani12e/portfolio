import type { FragmentInjection } from '../materials';
import { bumpShader } from './common';

/** Shared by every horse: where a point sits on the body, and the hair texture at that point. */
const skin = /* glsl */ `
uniform sampler2D tB, tF, tM, tK;
uniform vec3 c1, c2, cP, cH, uBo;
uniform float uDap, uTack, uPts, uSc, uFlea;
uniform vec3 cT;
varying vec3 vR, vRN;
varying float vA;
float rg, mt, strap;
vec2 side(vec3 r) {
  return vec2((r.z+190.)/330., 1.-r.y/190.);
}
vec3 coat(vec3 r, float leg) {
  vec3 w = pow(abs(vRN), vec3(3.));
  w /= w.x+w.y+w.z;
  vec3 q = r/38.;
  vec3 s = mix(texture2D(tF, vec2(q.y+q.z*.35, q.z)).xyz, texture2D(tF, vec2(q.z, q.y*.7)).xyz, leg);
  return s*w.x+texture2D(tF, q.xz).xyz*w.y+texture2D(tF, vec2(q.x, q.y)).xyz*w.z;
}
`;

export const furShader: FragmentInjection = {
  head:
    skin +
    bumpShader +
    /* glsl */ `
float high(vec3 r, float leg) {
  vec2 u = side(r);
  vec4 k = texture2D(tK, u);
  float t = k.r*uTack;
  return texture2D(tB, u).r*3.4+coat(r, leg).r*mix(.26, .08, t)+t*(.5+k.b*1.5);
}
`,
  color_fragment: /* glsl */ `
vec2 su = side(vR);
vec4 b = texture2D(tB, su);
vec4 tk = texture2D(tK, su)*uTack;
float leg = smoothstep(.2, .8, b.g), hoof = smoothstep(.75, .95, b.b), skin = smoothstep(.12, .4, b.b)*(1.-hoof);
vec3 fu = coat(vR, leg);
vec3 col = mix(c2, c1, smoothstep(-.75, .75, vRN.y+(fu.g-.5)*1.1));
float body = 1.-max(b.g, smoothstep(95., 110., vR.z)*.6);
float dp = texture2D(tM, vR.zy/104.).r*smoothstep(82., 104., vR.y)*body;
col = mix(col, col*1.25+uDap*.16, dp*uDap);
col *= .66+.68*fu.r;
col *= .86+.28*fu.b;
col = mix(col, cP*(.6+.8*fu.r), clamp(b.g*uPts+uFlea*step(.71, fu.b)*.5, 0., 1.));
col *= mix(.55, 1.08, smoothstep(.28, .6, b.r));
{
  float tl = smoothstep(-95., -108., vR.z)*smoothstep(108., 116., vR.y);
  col = mix(col, cT*(.4+.9*fu.r), tl);
}
col = mix(col, cP*.8+vec3(.018, .012, .011), skin*.75);
float ring = texture2D(tF, vec2(vR.z*.02+vR.x*.02, vR.y*.004)).r;
col = mix(col, cH*(.55+.9*ring), hoof);
strap = smoothstep(.35, .6, tk.r);
mt = smoothstep(.4, .7, tk.g);
vec3 lea = mix(vec3(.036, .014, .007), vec3(.16, .06, .025), tk.b*.55)*(.7+.6*fu.g);
col = mix(col, lea, strap);
col = mix(col, vec3(.86, .62, .3), mt);
rg = mix(.5+.07*smoothstep(.01, .09, col.r)-.2*fu.r, .4, skin);
rg = mix(rg, .34, hoof);
rg = mix(rg, .38+.2*fu.g, strap);
rg = mix(rg, .22, mt);
diffuseColor.rgb = col;
`,
  roughnessmap_fragment: 'roughnessFactor = rg;',
  metalnessmap_fragment: 'metalnessFactor = mt;',
  normal_fragment_maps: /* glsl */ `
{
  float h0 = high(vR, leg);
  normal = bump(normal, vec2(high(vR+dFdx(vR), leg)-h0, high(vR+dFdy(vR), leg)-h0)*uSc, faceDirection);
}
`,
  aomap_fragment: /* glsl */ `
{
  vec3 nw = inverseTransformDirection(normal, viewMatrix);
  float ao = vA*vA*.35+vA*.65, nv = saturate(dot(normal, geometryViewDir));
  reflectedLight.indirectDiffuse *= ao;
  reflectedLight.indirectDiffuse += diffuseColor.rgb*uBo*(.2+.8*ao)*pow(.5-.5*nw.y, 1.6);
  reflectedLight.indirectSpecular *= ao*ao*mix(vec3(1.), .3+.3*(1.-smoothstep(.01, .09, col.r))+col*1.5, (1.-hoof)*(1.-strap)*.8);
  reflectedLight.directSpecular *= mix(vec3(1.), .34+.4*(1.-smoothstep(.01, .09, col.r))+col*1.6, (1.-hoof)*(1.-strap)*.7);
  reflectedLight.indirectDiffuse += (col*.5+.02)*pow(1.-nv, 3.)*ao*(1.-strap)*(.4+.6*fu.r)*1.1;
  reflectedLight.directDiffuse *= mix(.6, 1., ao);
}
`,
};

/** Cast metal: the same anatomy, polished. */
export const metalShader: FragmentInjection = {
  head:
    skin +
    bumpShader +
    /* glsl */ `
float high(vec3 r) {
  return texture2D(tB, side(r)).r*4.6+texture2D(tF, r.zy/40.+r.x*.01).b*.09;
}
`,
  color_fragment: /* glsl */ `
float cr = texture2D(tB, side(vR)).r;
vec3 fu = coat(vR, 0.);
diffuseColor.rgb = mix(c2, c1, smoothstep(.2, .58, cr)*(.55+.45*vA)*(.75+.4*fu.g));
rg = mix(.4, .17, smoothstep(.25, .6, cr))+.16*(fu.g-.3)*fu.b;
`,
  roughnessmap_fragment: /* glsl */ `
roughnessFactor = clamp(rg, .1, 1.);
`,
  normal_fragment_maps: /* glsl */ `
{
  float h0 = high(vR);
  normal = bump(normal, vec2(high(vR+dFdx(vR))-h0, high(vR+dFdy(vR))-h0)*uSc, faceDirection);
}
`,
  aomap_fragment: /* glsl */ `
{
  vec3 nw = inverseTransformDirection(normal, viewMatrix);
  reflectedLight.indirectSpecular *= mix(.12, 1., vA*vA);
  reflectedLight.indirectSpecular += diffuseColor.rgb*uBo*pow(.5-.5*nw.y, 2.)*(.25+.75*vA);
  reflectedLight.directSpecular *= .3+.7*vA;
}
`,
};

/** Machined steel plates with engraved seams. */
export const plateShader: FragmentInjection = {
  head: skin + bumpShader + 'varying vec3 vB;\n',
  color_fragment: /* glsl */ `
vec3 fu = coat(vR, 1.);
vec3 e = vB/fwidth(vB);
float m = min(min(e.x, e.y), e.z), fin = clamp(.05/max(fwidth(vB.x), max(fwidth(vB.y), fwidth(vB.z))), 0., 1.), seam = (1.-smoothstep(.2+.3*fin, .9+1.*fin, m))*mix(.35, 1., fin), lip = smoothstep(1.4, 2.4, m)*(1.-smoothstep(2.6, 4.2, m))*fin;
diffuseColor.rgb = mix(c2, c1, .45+.55*fu.r)*(.8+.4*fu.g);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.012, .016, .03), seam);
diffuseColor.rgb += lip*.22;
rg = mix(.24+.26*fu.r, .8, seam);
mt = mix(1., .2, seam);
`,
  roughnessmap_fragment: 'roughnessFactor = rg;',
  metalnessmap_fragment: 'metalnessFactor = mt;',
  normal_fragment_maps: /* glsl */ `
{
  vec3 fn = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
  normal = normalize(mix(normal, fn*sign(dot(fn, normal)), .4));
  float h0 = fu.r;
  normal = bump(normal, (vec2(coat(vR+dFdx(vR), 1.).r, coat(vR+dFdy(vR), 1.).r)-h0)*uSc*.4, faceDirection);
}
`,
  aomap_fragment: /* glsl */ `
{
  vec3 nw = inverseTransformDirection(normal, viewMatrix);
  reflectedLight.indirectSpecular *= mix(.1, 1., vA*vA)*(1.-seam*.8);
  reflectedLight.indirectSpecular += c1*uBo*pow(.5-.5*nw.y, 2.)*vA*(1.-seam);
}
`,
};

/** Only the edges of the triangles, for the steel horse's echoes. */
export const wireShader: FragmentInjection = {
  head: 'varying vec3 vB;',
  color_fragment: /* glsl */ `
vec3 e = vB/(fwidth(vB)*1.1);
float line = 1.-smoothstep(.3, 1.3, min(min(e.x, e.y), e.z));
diffuseColor.rgb = mix(vec3(.006, .008, .03), diffuseColor.rgb, line);
diffuseColor.a *= mix(.94, 1., line);
`,
};

export const eyeShader: FragmentInjection = {
  head: 'varying vec3 vE;',
  color_fragment: /* glsl */ `
float ir = length(vE.yz*vec2(1.5, .95));
diffuseColor.rgb = mix(vec3(.006), vec3(.085, .03, .01), smoothstep(.34, .5, ir))*(1.-smoothstep(.7, .85, ir)*.85);
`,
};
