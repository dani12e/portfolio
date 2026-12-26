import type { FragmentInjection } from '../materials';
import { poseShader } from './pose';

/** Ribbons that start on the skin and stream back: mane, forelock and tail. */
export const hairVertexHead =
  /* glsl */ `
attribute float sid, slen, sr, skind;
uniform float uW, uFlow, uThick;
varying vec2 vH;
varying float vA;
` +
  poseShader +
  /* glsl */ `
vec3 strand(float s, vec3 R, vec3 Nr) {
  float g = 6.2832*(uPh+uOff), L = slen, c = floor(sr*23.), a = fract(c*.618+sr*.17)*6.2832, b = fract(c*.37+sr*.35)*2.-1.;
  vec3 q = R;
  float up = skind<.5?.34:.05, dn = skind<.5?.66:.44;
  if (skind>1.5) {
    float k = .75+.25*b;
    q += Nr*(1.8+L*.10*sin(s*2.6));
    q.y -= L*(s*.72+.1*s*s)*k;
    q.z += L*(s*.30-.1*s*s)*k;
    q.x += L*(b*.34*s+.05*sin(uTime*3.+a)*s*s);
    q.y += s*s*1.6*sin(g+a*.3);
    return q;
  }
  q += Nr*L*up*s*(1.-.55*s);
  q.z -= L*(.86*s*s+.22*s)*uFlow;
  q.y -= L*dn*s*s*(1.25-.5*uFlow);
  q.x += L*b*(skind<.5?.36:.2)*s;
  float w = s*s*L*.15;
  q.y += w*sin(g-s*3.4+b*.9);
  q.x += w*.9*sin(uTime*3.1-s*4.+a);
  q.z += w*.5*cos(uTime*2.3-s*3.+a);
  q.y += L*.018*sin(s*19.+a*3.)*s;
  return q;
}
`;

export const hairVertexBody = /* glsl */ `
vec3 R, Nr;
pose(sid, R, Nr);
vA = gA;
R.x += (fract(sr*13.7)-.5)*2.6;
R.z += (fract(sr*29.1)-.5)*6.;
R -= Nr*1.2;
float s = uv.y;
vH = vec2(s, fract(sr*51.3));
vec3 c = strand(s, R, Nr), T = normalize(strand(s+.04, R, Nr)-c);
vec3 eye = (inverse(modelMatrix)*vec4(cameraPosition, 1.)).xyz-c;
vec3 sd = normalize(cross(T, eye));
float w = uW*uThick*(.35+fract(sr*3.7))*pow(1.-s, .6)*(.75+.5*s);
P = c+sd*uv.x*w;
N = normalize(normalize(cross(sd, T))+sd*uv.x*.7+Nr*.55);
`;

export const hairShader: FragmentInjection = {
  head: /* glsl */ `
uniform vec3 uBo;
varying vec2 vH;
varying float vA;
`,
  color_fragment: /* glsl */ `
diffuseColor.rgb *= (.45+.95*vH.y)*mix(.5, 1.12, smoothstep(0., .5, vH.x));
`,
  aomap_fragment: /* glsl */ `
{
  float a = mix(.35, 1., smoothstep(0., .45, vH.x))*mix(.6, 1., vA);
  reflectedLight.indirectDiffuse *= a;
  reflectedLight.indirectSpecular *= a*(.45+vH.y*.8);
  reflectedLight.directSpecular *= .5+vH.y;
  reflectedLight.indirectDiffuse += diffuseColor.rgb*uBo*.25;
}
`,
};
