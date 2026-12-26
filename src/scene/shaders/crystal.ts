import type { FragmentInjection } from '../materials';

/** Cut stone: look through it, bend the light, split it a little, bounce it off the far side. */
const refraction = /* glsl */ `
uniform vec3 uTint;
uniform float uDeep;
vec3 inside(vec3 I, vec3 n, float e) {
  vec3 r = refract(I, n, 1./e), q = normalize(floor(r*2.7+n*1.3)+.37);
  vec3 a = reflect(r, q), b = refract(r, -q, 1.02);
  return textureCubeUV(envMap, a, .05).rgb*.8+textureCubeUV(envMap, b, .12).rgb*.6;
}
`;

const facetEdges = /* glsl */ `
{
  vec3 e = vB/fwidth(vB);
  float m = min(min(e.x, e.y), e.z);
  reflectedLight.indirectDiffuse += vec3(.55, .8, .8)*(1.-smoothstep(.1, 1.1, m))*.2*vA;
}
`;

interface CrystalOptions {
  /** GLSL for how open each point is to the light. */
  openness: string;
  head?: string;
  /** Draws a thin light line along each facet. */
  edges?: boolean;
}

export function crystalShader({
  openness,
  head = '',
  edges = false,
}: CrystalOptions): FragmentInjection {
  return {
    head: head + refraction,
    aomap_fragment:
      /* glsl */ `
{
  vec3 nw = inverseTransformDirection(normal, viewMatrix), I = inverseTransformDirection(-geometryViewDir, viewMatrix);
  float nv = saturate(dot(normal, geometryViewDir)), A = ${openness};
  vec3 g = vec3(inside(I, nw, 1.46).r, inside(I, nw, 1.5).g, inside(I, nw, 1.55).b);
  vec3 absb = pow(uTint, vec3(uDeep*(.25+.9*nv)));
  g = min(g, vec3(3.))*envMapIntensity+vec3(.13, .17, .18);
  reflectedLight.indirectDiffuse = g*absb*(.3+.8*A);
  reflectedLight.directDiffuse *= .22;
  reflectedLight.indirectSpecular *= .35+.65*A;
}
` + (edges ? facetEdges : ''),
  };
}
