export const dustVertexShader = /* glsl */ `
attribute vec4 r;
uniform float uRun, px;
uniform vec3 z;
varying float l;
varying vec4 vr;
void main() {
  float q = uRun/74.+r.x;
  l = fract(q);
  vr = r;
  float k = fract(r.y+floor(q)*.618);
  vec3 p = vec3(k<.5?-9.+r.z*6.:7.+r.z*7., .1, (r.w-.5)*z.y);
  p.x -= l*(16.+r.z*26.);
  p.y += (r.y*4.+.8)*(1.-exp(-l*3.))*1.2;
  p.z += (r.w-.5)*l*12.;
  vec4 v = modelViewMatrix*vec4(p, 1.);
  gl_Position = projectionMatrix*v;
  gl_PointSize = px*z.x*(1.5+l*11.*r.z+l*4.)/-v.z;
}
`;

export const dustFragmentShader = /* glsl */ `
uniform sampler2D tF;
uniform vec3 c;
uniform float a;
varying float l;
varying vec4 vr;
void main() {
  vec2 p = gl_PointCoord-.5;
  float d = length(p)*2., t = vr.w*6.3+l;
  vec2 q = mat2(cos(t), sin(t), -sin(t), cos(t))*p*.32+vr.xy;
  float n = texture2D(tF, q, 1.5).g*.75+texture2D(tF, q*2.3, 1.5).g*.35;
  float m = smoothstep(1., .0, d+(.55-n)*1.5);
  gl_FragColor = vec4(c*(1.08-.42*gl_PointCoord.y+(n-.5)*.35), a*m*pow(1.-l, 1.6)*smoothstep(0., .05, l));
}
`;
