import type { FragmentInjection } from '../materials';
import { bumpShader } from './common';

/** Grain and tone from a tile, laid on small objects by position. */
export const grainShader: FragmentInjection = {
  head:
    bumpShader +
    /* glsl */ `
uniform sampler2D tG;
uniform vec3 uG;
varying vec3 vO, vON;
vec2 lay(vec3 p) {
  vec3 a = abs(vON);
  return a.y>.6?p.zx:a.x>.6?p.yz:p.yx;
}
`,
  color_fragment: /* glsl */ `
float tn = texture2D(tG, lay(vO)/uG.x).b;
diffuseColor.rgb *= 1.+(tn-.5)*uG.z;
`,
  roughnessmap_fragment: /* glsl */ `
roughnessFactor = clamp(roughnessFactor+(.5-tn)*.5, .05, 1.);
`,
  normal_fragment_maps: /* glsl */ `
normal = bump(normal, (vec2(texture2D(tG, lay(vO+dFdx(vO))/uG.x).b, texture2D(tG, lay(vO+dFdy(vO))/uG.x).b)-tn)*uG.y, faceDirection);
`,
};

/** The backdrop: one colour, brighter behind the horse, with a little noise against banding. */
export const backdropShader = /* glsl */ `
uniform vec3 c, p;
uniform vec2 k;
varying vec2 u;
void main() {
  vec2 d = (u-p.xy-vec2(0., .12))*vec2(p.z, 1.)*vec2(.62, .8);
  float v = mix(k.x, k.y, smoothstep(.1, 1.75, length(d)));
  float g = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))-.5;
  gl_FragColor = vec4(c*v+g/200., 1.);
}
`;
