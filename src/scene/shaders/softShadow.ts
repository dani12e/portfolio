/**
 * Percentage-closer soft shadows: sharp where a hoof lands, softer with distance.
 * Replaces the shadow lookup in three.js, which is why the three version is pinned.
 */
export const softShadow = /* glsl */ `
vec2 spot(int i, float n, float a) {
  float r = sqrt((float(i)+.5)/n), t = float(i)*2.39996+a;
  return r*vec2(cos(t), sin(t));
}
float softShadow(sampler2D m, vec3 c, float size) {
  float a = 6.2832*fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), b = 0., n = 0.;
  for (int i = 0; i<10; i++) {
    float d = unpackRGBAToDepth(texture2D(m, c.xy+spot(i, 10., a)*size*.011));
    if (d<c.z) {
      b += d;
      n++;
    }
  }
  if (n<.5)return 1.;
  float r = clamp((c.z-b/n)*size*.42, .0007, .02), s = 0.;
  for (int i = 0; i<18; i++)s += step(c.z, unpackRGBAToDepth(texture2D(m, c.xy+spot(i, 18., a)*r)));
  return s/18.;
}
`;
