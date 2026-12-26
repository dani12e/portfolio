import type { FragmentInjection } from '../materials';

/** Soft contact shade of a distant horse. */
const herdContact = /* glsl */ `
return .75*exp(-dot(g*vec2(.075, .19), g*vec2(.075, .19)));
`;

/** Contact shade read from a map of the stride. */
const strideContact = /* glsl */ `
vec2 u = vec2((g.x*10.+215.)/400., (80.-g.y*10.)/160.);
if (u.x<0. || u.x>1. || u.y<0. || u.y>1.)return 0.;
float x = fract(uPh+h.z)*15., f = floor(x), v = clamp(u.y, .01, .99);
return mix(texture2D(tA, vec2(u.x, (f+v)/15.)).r, texture2D(tA, vec2(u.x, (mod(f+1., 15.)+v)/15.)).r, x-f);
`;

/** Ground with real relief that moves under the horses and fades into the backdrop. */
export function groundShader(horseCount: number, isHerd: boolean): FragmentInjection {
  return {
    head:
      /* glsl */ `
uniform sampler2D tG, tA;
uniform vec3 uC, uH[${horseCount}];
uniform vec4 uT, uZ;
uniform float uRun, uPh;
varying vec2 vG;
varying mat3 vM;
vec3 gt;
vec2 gn;
float occ, edge;
` +
      `float under(vec2 g, vec3 h) {
  g -= h.xy;
  ${isHerd ? herdContact : strideContact}
}`,
    color_fragment: /* glsl */ `
vec2 g = vG+vec2(uRun, 0.);
vec3 a = texture2D(tG, g/uT.x).xyz, b = texture2D(tG, mat2(.8, .6, -.6, .8)*g/(uT.x*2.7)).xyz;
gn = ((a.xy-.5)*1.5+(b.xy-.5)*.9)*uT.y;
float tn = (a.z-.5)*.75+(b.z-.5)*.75;
diffuseColor.rgb = uC*max(.05, 1.+tn*1.5*uT.z);
occ = 1.;
for (int i = 0; i<${horseCount}; i++)occ *= 1.-under(vG, uH[i]);
float d = length((vG-vec2(uZ.z, 0.))*vec2(1., 1.25))/uT.w+tn*.16;
edge = 1.-smoothstep(.42, 1., d);
float z1 = vG.y+tn*2.4;
edge *= smoothstep(uZ.x-.7, uZ.x+.7, z1)*(1.-smoothstep(uZ.y-.7, uZ.y+.7, z1));
diffuseColor.a = edge;
`,
    normal_fragment_maps: /* glsl */ `
normal = normalize(vM*vec3(gn.x, gn.y, 1.));
`,
    aomap_fragment: /* glsl */ `
reflectedLight.indirectDiffuse *= occ*occ;
reflectedLight.indirectSpecular *= occ*occ;
reflectedLight.directDiffuse = max(vec3(0.), reflectedLight.directDiffuse-BRDF_Lambert(diffuseColor.rgb)*saturate(dot(normal, directionalLights[1].direction))*directionalLights[1].color*.85);
reflectedLight.directDiffuse *= .4+.6*occ;
`,
  };
}
