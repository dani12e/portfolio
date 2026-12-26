import {
  Material,
  MeshDepthMaterial,
  RGBADepthPacking,
  ShaderChunk,
  type IUniform,
  type Mesh,
} from 'three';
import { softShadow } from './shaders/softShadow';

export type Uniforms = Record<string, IUniform>;

/** Uniforms every moving material shares. The stage updates them once per frame. */
export interface SceneClock extends Uniforms {
  /** Place in the stride, 0 to 1. */
  uPh: IUniform<number>;
  /** Seconds since the start. */
  uTime: IUniform<number>;
  /** Distance galloped. */
  uRun: IUniform<number>;
  /** Extra hair width on small screens. */
  uThick: IUniform<number>;
}

/**
 * GLSL to add to a three.js material, by the name of the chunk it follows. `color_fragment` and
 * `aomap_fragment` replace their chunk instead. `head` goes before `main`.
 */
export interface FragmentInjection {
  head?: string;
  color_fragment?: string;
  roughnessmap_fragment?: string;
  metalnessmap_fragment?: string;
  normal_fragment_maps?: string;
  aomap_fragment?: string;
}

export interface VertexInjection {
  head: string;
  /** Must set `P`, the position, and `N`, the normal. */
  body: string;
}

export interface MaterialPatch {
  /** Materials with the same key share one compiled program. */
  key: string;
  uniforms: Uniforms;
  vertex?: VertexInjection;
  fragment?: FragmentInjection;
}

const REPLACED_CHUNKS = new Set(['color_fragment', 'aomap_fragment']);

function injectFragment(shader: string, { head = '', ...chunks }: FragmentInjection): string {
  let result = shader.replace('void main() {', () => `${head}\nvoid main() {`);
  for (const [name, code] of Object.entries(chunks)) {
    const include = `#include <${name}>`;
    result = result.replace(include, () =>
      REPLACED_CHUNKS.has(name) ? code : `${include}\n${code}`,
    );
  }
  return result;
}

function injectVertex(shader: string, { head, body }: VertexInjection): string {
  return (
    head +
    shader
      .replace('void main() {', () => `void main() {\nvec3 P, N;\n${body}`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = N;')
      .replace('#include <begin_vertex>', 'vec3 transformed = P;')
  );
}

/** Adds GLSL to a built-in material, so it keeps the lights, shadows and tone mapping of three.js. */
export function patchMaterial<M extends Material>(material: M, patch: MaterialPatch): M {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, patch.uniforms);
    if (patch.vertex) shader.vertexShader = injectVertex(shader.vertexShader, patch.vertex);
    if (patch.fragment) {
      shader.fragmentShader = injectFragment(shader.fragmentShader, patch.fragment);
    }
  };
  material.customProgramCacheKey = () => patch.key;
  return material;
}

/** Makes a mesh that is shaped in its vertex shader cast a shadow of that same shape. */
export function castShapedShadow(mesh: Mesh, patch: MaterialPatch) {
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.customDepthMaterial = patchMaterial(
    new MeshDepthMaterial({ depthPacking: RGBADepthPacking }),
    { key: `${patch.key}-depth`, uniforms: patch.uniforms, vertex: patch.vertex },
  );
}

/** Swaps the shadow lookup in three.js for a softer one. Safe to call more than once. */
export function installSoftShadows() {
  if (ShaderChunk.shadowmap_pars_fragment.includes('softShadow')) return;
  ShaderChunk.shadowmap_pars_fragment = ShaderChunk.shadowmap_pars_fragment
    .replace('#ifdef USE_SHADOWMAP', () => `#ifdef USE_SHADOWMAP\n${softShadow}`)
    .replace(
      '#if defined( SHADOWMAP_TYPE_PCF )',
      'return softShadow(shadowMap, shadowCoord.xyz, shadowRadius);\n#if defined( SHADOWMAP_TYPE_PCF )',
    );
}
