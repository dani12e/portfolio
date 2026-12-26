import type { FragmentInjection } from '../materials';

export const wheatVertexHead = /* glsl */ `
attribute vec4 r;
uniform float uTime, uRun;
varying vec3 vW;
`;

/** One stalk: it sways in the wind, and bends as the horse comes through. */
export const wheatVertexBody = /* glsl */ `
float s = uv.y, x = mod(r.x-uRun, 130.)-65., edge = smoothstep(65., 48., abs(x))*smoothstep(-27., -9., x+r.y*.45+sin(r.w*50.)*4.), leaf = step(.82, r.w), h = (3.4+r.z*2.6)*(r.y>0.?.72:1.)*edge*(1.-.35*leaf);
float push = exp(-pow((x-1.)/13., 2.))*exp(-abs(r.y)*.16), wind = sin(uTime*1.6+x*.12+r.y*.3)*.5+.7;
float ear = smoothstep(.58, .64, s)*(1.-smoothstep(.78, .86, s))*(1.-leaf);
vW = vec3(uv.x, s, r.w);
float wd = (.05+.17*ear+leaf*.12*s*(1.-s)*4.)*(1.-s*s*.75)*smoothstep(.12, .4, edge), ph = r.w*40., cs = cos(ph)*.6;
float dr = s*s*s*h*.22;
P = vec3(x-s*s*h*(.22*wind+.5*push+leaf*.4)+uv.x*wd, s*h*(1.-.18*push*s)-dr*.6-leaf*s*s*h*.3, r.y+sin(ph+uTime)*s*s*.4+uv.x*wd*cs);
N = normalize(vec3(uv.x*.8, .45, .8));
`;

export const wheatShader: FragmentInjection = {
  head: 'varying vec3 vW;',
  color_fragment: /* glsl */ `
float s = vW.y, lf = step(.82, vW.z), kn = abs(fract(s*42.+abs(vW.x)*.8)-.5)*2., er = smoothstep(.58, .64, s)*(1.-smoothstep(.8, .86, s))*(1.-lf);
vec3 st = mix(vec3(.10, .12, .03), vec3(.50, .33, .09), smoothstep(.05, .6, s));
st = mix(st, mix(vec3(.30, .15, .03), vec3(.86, .55, .17), kn)*(.7+.3*(1.-abs(vW.x))), er);
st = mix(st, vec3(.75, .55, .25), step(.86, s)*(1.-lf));
st = mix(st, vec3(.24, .22, .05), lf*.7);
diffuseColor.rgb = st*(.65+.7*fract(vW.z*17.));
`,
  aomap_fragment: /* glsl */ `
float sh = smoothstep(0., .62, vW.y);
reflectedLight.indirectDiffuse *= .12+.88*sh;
reflectedLight.directDiffuse *= .3+.7*sh;
reflectedLight.indirectSpecular *= sh*.6;
reflectedLight.directDiffuse += diffuseColor.rgb*vec3(1., .72, .3)*.35*sh;
`,
};
