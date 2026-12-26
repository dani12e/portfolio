/** Bends a normal by any height, measured in the units of the model. */
export const bumpShader = /* glsl */ `
vec3 bump(vec3 n, vec2 d, float fd) {
  vec3 a = dFdx(-vViewPosition), b = dFdy(-vViewPosition), p = cross(b, n), q = cross(n, a);
  float k = dot(a, p)*fd;
  return normalize(abs(k)*n-sign(k)*(d.x*p+d.y*q));
}
`;

/** A plane that fills the screen. */
export const screenVertexShader = /* glsl */ `
varying vec2 u;
void main() {
  u = position.xy;
  gl_Position = vec4(position.xy, 1., 1.);
}
`;
