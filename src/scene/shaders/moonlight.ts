export const haloVertexShader = /* glsl */ `
varying vec2 u;
void main() {
  u = uv*2.-1.;
  gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.);
}
`;

export const haloFragmentShader = /* glsl */ `
varying vec2 u;
void main() {
  float d = length(u)*3.87;
  gl_FragColor = vec4(vec3(.95, .86, .68)*(.34*exp(-max(d-1., 0.)*1.7)*smoothstep(3.87, 2.6, d))*step(1., d), 1.);
}
`;

export const waterVertexShader = /* glsl */ `
varying vec3 q, e;
void main() {
  q = vec3(position.x, 0., -position.y);
  vec3 k = (inverse(modelMatrix)*vec4(cameraPosition, 1.)).xyz;
  e = vec3(k.x, k.z, -k.y);
  gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.);
}
`;

/** Still water: small waves, a ring from each hoof, and the path of the moon. */
export const waterFragmentShader = /* glsl */ `
uniform sampler2D tW;
uniform vec3 c, far;
uniform float uPh, uTime, uRun;
varying vec3 q, e;
vec2 ring(vec2 p, float ph) {
  float l = fract(uPh+ph);
  vec2 v = q.xz-p-vec2(-l*14., 0.);
  float d = length(v), r = .6+l*13.;
  return v/max(d, .01)*sin((d-r)*3.2)*exp(-pow((d-r)*.62, 2.))*(1.-l)*(1.-l);
}
void main() {
  vec2 g = q.xz+vec2(uRun, 0.);
  vec3 a = texture2D(tW, g/34.+uTime*vec2(.008, .013)).xyz, b = texture2D(tW, g.yx/13.-uTime*vec2(.017, .01)).xyz;
  vec2 n = ((a.xy-.5)+(b.xy-.5)*.7);
  n += (ring(vec2(11., -1.), 0.)+ring(vec2(9., 1.), .18)+ring(vec2(-8., -1.), .5)+ring(vec2(-10., 1.), .66))*.55;
  float near = smoothstep(170., 20., length(q.xz));
  vec3 N = normalize(vec3(n.x*.42*near, 1., n.y*.42*near)), I = normalize(q-e), R = reflect(I, N), L = normalize(vec3(-9., 13., -42.)-q);
  float fr = pow(1.-max(dot(-I, N), 0.), 4.), m = max(dot(R, L), 0.), gl1 = smoothstep(.93, .985, m)*.75+pow(m, 900.)*1.6;
  float slope = clamp(n.x*1.6-n.y*1.4, -1., 1.);
  vec3 col = mix(c, far, clamp(fr*1.1, 0., 1.))*(1.+slope*.75*near)+vec3(.98, .9, .72)*gl1*smoothstep(-4., -16., q.z+n.y*9.)*.8+vec3(.7, .78, 1.)*pow(max(slope, 0.), 3.)*.35*near;
  float alpha = mix(.52, .97, smoothstep(-4., 26., q.z))+abs(slope)*.25;
  gl_FragColor = vec4(col, clamp(alpha, 0., 1.));
}
`;
