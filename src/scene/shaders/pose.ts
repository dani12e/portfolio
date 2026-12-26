/** Width of the textures that hold every pose. */
export const POSE_TEXTURE_WIDTH = 1024;
/** Poses in one stride. */
export const POSE_COUNT = 15;

/** Reads a point of the horse at this moment of the stride, eased between four poses. */
export const poseShader = /* glsl */ `
uniform sampler2D tP, tN;
uniform int uRows;
uniform float uPh, uOff, uTime;
float gA;
ivec2 cell(int v, int f) {
  return ivec2(v%${POSE_TEXTURE_WIDTH}, v/${POSE_TEXTURE_WIDTH}+f*uRows);
}
void pose(float id, out vec3 p, out vec3 n) {
  int v = int(id+.5);
  float x = fract(uPh+uOff)*${POSE_COUNT}., t = fract(x);
  int f = int(x);
  int a = (f+${POSE_COUNT - 1})%${POSE_COUNT}, b = f%${POSE_COUNT}, c = (f+1)%${POSE_COUNT}, d = (f+2)%${POSE_COUNT};
  float t2 = t*t, t3 = t2*t;
  vec4 w = .5*vec4(-t+2.*t2-t3, 2.-5.*t2+3.*t3, t+4.*t2-3.*t3, t3-t2), B = texelFetch(tP, cell(v, b), 0), C = texelFetch(tP, cell(v, c), 0);
  p = texelFetch(tP, cell(v, a), 0).xyz*w.x+B.xyz*w.y+C.xyz*w.z+texelFetch(tP, cell(v, d), 0).xyz*w.w;
  gA = mix(B.w, C.w, t);
  n = normalize(mix(texelFetch(tN, cell(v, b), 0).xyz, texelFetch(tN, cell(v, c), 0).xyz, t));
}
`;
