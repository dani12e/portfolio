import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  SphereGeometry,
  type IUniform,
} from 'three';
import type { SurfaceMaps } from '../assets';
import {
  castShapedShadow,
  patchMaterial,
  type FragmentInjection,
  type MaterialPatch,
  type SceneClock,
  type Uniforms,
  type VertexInjection,
} from '../materials';
import type { Random } from '../math';
import { eyeShader, furShader, metalShader, plateShader, wireShader } from '../shaders/coat';
import { crystalShader } from '../shaders/crystal';
import { hairShader, hairVertexBody, hairVertexHead } from '../shaders/hair';
import { poseShader } from '../shaders/pose';
import { coats, type CoatName } from './coats';
import { createBodyGeometry, type HorseLevel, type HorseLevels } from './geometry';

/** What the horse is made of. */
export type HorseMaterial = 'fur' | 'metal' | 'plate' | 'crystal';

export interface HorseOptions {
  material?: HorseMaterial;
  detail?: keyof HorseLevels;
  /** For fur. */
  coat?: CoatName;
  /** For metal and plate: lit and shaded colour. */
  colors?: [number, number];
  /** For crystal: the colour deep inside, and how strong it is. */
  tint?: number;
  tintDepth?: number;
  harness?: boolean;
  /** Where in the stride this horse is, 0 to 1. */
  offset?: number;
  /** Ripples like a reflection on water. */
  rippling?: boolean;
  /** Light coming back up from the ground, and how strong it is. */
  bounce?: number;
  bounceStrength?: number;
  /** Strength of the surroundings in the surface. */
  reflections?: number;
  hair: HairOptions;
}

export interface HairOptions {
  color: number;
  strands: number;
  width?: number;
  /** How far it streams back. */
  flow?: number;
  segments?: number;
  metalness?: number;
  roughness?: number;
}

export interface Horses {
  create(options: HorseOptions): Group;
  /** Only the lines of the mesh, for a drawing of the stride. */
  createWireframe(options: { color: number; opacity: number; offset: number }): Group;
}

const FACETED: ReadonlySet<HorseMaterial> = new Set(['plate', 'crystal']);
/** Points of the mesh under each eye. */
const EYE_POINTS = [110, 412];
const EYE_RADIUS = 1.95;

const bodyVertexHead = `attribute float vid;
varying vec3 vR, vRN;
varying float vA;
${poseShader}`;
const bodyVertexBody = `pose(vid, P, N);
vR = position;
vRN = normal;
vA = gA;
`;
const facetVertexHead = 'attribute vec3 bary;\nvarying vec3 vB;\n';
const facetVertexBody = 'vB = bary;\n';
const ripple = `P.x += sin(P.y*.09+uTime*2.1)*(1.+P.y*.03);
P.z += sin(P.y*.13-uTime*1.7)*(1.+P.y*.04);
`;

const bodyShaders: Record<HorseMaterial, FragmentInjection> = {
  fur: furShader,
  metal: metalShader,
  plate: plateShader,
  crystal: crystalShader({
    openness: 'vA',
    head: 'varying float vA;\nvarying vec3 vB;\n',
    edges: true,
  }),
};

const color = (value: number): IUniform<Color> => ({ value: new Color(value) });

export function createHorses(
  levels: HorseLevels,
  maps: SurfaceMaps,
  clock: SceneClock,
  random: Random,
): Horses {
  const geometries = new Map<string, BufferGeometry>();
  const roots = findHairRoots(levels.fine);
  const eyeGeometry = createEyeGeometry();

  function bodyGeometry(level: HorseLevel, faceted: boolean) {
    const key = `${level.pointCount}-${faceted}`;
    let geometry = geometries.get(key);
    if (!geometry) {
      geometry = createBodyGeometry(level, faceted);
      geometries.set(key, geometry);
    }
    return geometry;
  }

  function createBody(options: HorseOptions): Mesh {
    const { material: kind = 'fur', rippling = false, colors = [0xffffff, 0xffffff] } = options;
    const level = levels[options.detail ?? 'fine'];
    const faceted = FACETED.has(kind);
    const coat = options.coat ? coats[options.coat] : undefined;

    const uniforms: Uniforms = {
      ...level.uniforms,
      ...clock,
      uOff: { value: options.offset ?? 0 },
      tB: maps.body,
      tF: maps.fur,
      tM: maps.dapple,
      tK: maps.tack,
      c1: color(coat?.top ?? colors[0]),
      c2: color(coat?.underside ?? colors[1]),
      cP: color(coat?.points ?? 0),
      cH: color(coat?.hoof ?? 0),
      uDap: { value: coat?.dapple ?? 0 },
      uPts: { value: coat?.pointing ?? 0 },
      uFlea: { value: coat?.flecks ?? 0 },
      uTack: { value: options.harness ? 1 : 0 },
      uBo: bounceLight(options),
      cT: color(options.hair.color),
      uSc: { value: 0.1 },
      uTint: color(options.tint ?? 0xffffff),
      uDeep: { value: options.tintDepth ?? 1 },
    };
    const vertex: VertexInjection = {
      head: bodyVertexHead + (faceted ? facetVertexHead : ''),
      body: bodyVertexBody + (rippling ? ripple : '') + (faceted ? facetVertexBody : ''),
    };
    const patch: MaterialPatch = {
      key: `horse-${kind}${rippling ? '-rippling' : ''}`,
      uniforms,
      vertex,
      fragment: bodyShaders[kind],
    };

    const material = new MeshPhysicalMaterial({ envMapIntensity: options.reflections ?? 1 });
    if (kind === 'fur') {
      material.ior = 1.45;
    } else if (kind === 'crystal') {
      material.roughness = 0.05;
      material.flatShading = true;
      material.ior = 1.7;
      material.color.set(options.tint ?? 0xffffff);
    } else {
      material.metalness = 1;
    }

    const mesh = new Mesh(bodyGeometry(level, faceted), patchMaterial(material, patch));
    castShapedShadow(mesh, patch);
    return mesh;
  }

  function createHair(options: HorseOptions): Mesh {
    const { hair, rippling = false } = options;
    const isCrystal = options.material === 'crystal';
    const geometry = createRibbonGeometry(hair.segments ?? 12);

    const strands = {
      sid: [] as number[],
      slen: [] as number[],
      sr: [] as number[],
      skind: [] as number[],
    };
    const grow = (from: number[], count: number, length: number, kind: number) => {
      for (let i = 0; i < count; i++) {
        strands.sid.push(from[Math.floor(random() * from.length)]);
        strands.slen.push(length * (0.5 + random() * 0.7));
        strands.sr.push(random());
        strands.skind.push(kind);
      }
    };
    grow(roots.mane, hair.strands * 0.5, 40, 0);
    grow(roots.forelock, hair.strands * 0.07, 25, 2);
    grow(roots.tail, hair.strands * 0.44, 64, 1);
    for (const [name, values] of Object.entries(strands)) {
      geometry.setAttribute(name, new InstancedBufferAttribute(Float32Array.from(values), 1));
    }
    geometry.instanceCount = strands.sid.length;

    const patch: MaterialPatch = {
      key: `hair${rippling ? '-rippling' : ''}${isCrystal ? '-crystal' : ''}`,
      uniforms: {
        ...levels.fine.uniforms,
        ...clock,
        uOff: { value: options.offset ?? 0 },
        uW: { value: hair.width ?? 0.42 },
        uFlow: { value: hair.flow ?? 1 },
        uBo: color(options.bounce ?? 0),
        uTint: color(options.tint ?? 0xffffff),
        uDeep: { value: 1 },
      },
      vertex: { head: hairVertexHead, body: hairVertexBody + (rippling ? ripple : '') },
      fragment: isCrystal ? crystalShader({ openness: '1.' }) : hairShader,
    };
    const material = new MeshPhysicalMaterial({
      side: 2,
      roughness: isCrystal ? 0.08 : (hair.roughness ?? 0.4),
      metalness: hair.metalness ?? 0,
      color: hair.color,
      envMapIntensity: options.reflections ?? 1,
      flatShading: isCrystal,
    });
    const mesh = new Mesh(geometry, patchMaterial(material, patch));
    castShapedShadow(mesh, patch);
    return mesh;
  }

  function createEyes(offset: number): Mesh {
    const material = new MeshPhysicalMaterial({
      roughness: 0.04,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      envMapIntensity: 0.55,
    });
    const mesh = new Mesh(
      eyeGeometry,
      patchMaterial(material, {
        key: 'horse-eye',
        uniforms: { ...levels.fine.uniforms, ...clock, uOff: { value: offset } },
        vertex: {
          head: `varying vec3 vE;\n${bodyVertexHead}`,
          body: `pose(vid, P, N);
vE = position/${EYE_RADIUS};
P += position*vec3(.55, .8, 1.)-N*.75;
N = normalize(position);`,
        },
        fragment: eyeShader,
      }),
    );
    mesh.frustumCulled = false;
    return mesh;
  }

  /** The model is ten times life size and faces the camera. The scene has it galloping right. */
  function mount(...parts: Mesh[]): Group {
    const model = new Group();
    model.scale.setScalar(0.1);
    model.rotation.y = Math.PI / 2;
    model.add(...parts);
    return new Group().add(model);
  }

  return {
    create(options) {
      const parts = [createBody(options)];
      if (!options.material || options.material === 'fur')
        parts.push(createEyes(options.offset ?? 0));
      parts.push(createHair(options));
      return mount(...parts);
    },

    createWireframe({ color: lineColor, opacity, offset }) {
      const material = new MeshBasicMaterial({ color: lineColor, transparent: true, opacity });
      const mesh = new Mesh(
        bodyGeometry(levels.medium, true),
        patchMaterial(material, {
          key: 'horse-wire',
          uniforms: { ...levels.medium.uniforms, ...clock, uOff: { value: offset } },
          vertex: {
            head: facetVertexHead + bodyVertexHead,
            body: bodyVertexBody + facetVertexBody,
          },
          fragment: wireShader,
        }),
      );
      mesh.frustumCulled = false;
      return mount(mesh);
    },
  };
}

function bounceLight({ bounce = 0, bounceStrength = 1 }: HorseOptions): IUniform<Color> {
  return { value: new Color(bounce).multiplyScalar(bounceStrength) };
}

/** Points of the skin where the mane, forelock and tail grow. */
function findHairRoots(level: HorseLevel) {
  const [position, normal] = [level.positions[0], level.normals[0]];
  const mane: number[] = [];
  const forelock: number[] = [];
  const tail: number[] = [];
  for (let point = 0; point < level.pointCount; point++) {
    const [x, y, z] = position.subarray(point * 3, point * 3 + 3);
    const facingUp = normal[point * 3 + 1];
    if (z > 38 && z < 112 && Math.abs(x) < 3.4 && facingUp > 0.45 && y > 128) mane.push(point);
    else if (z >= 108 && z < 121 && Math.abs(x) < 4.5 && facingUp > 0.3 && y > 160)
      forelock.push(point);
    if (z < -92 && Math.abs(x) < 9 && y > 118) tail.push(point);
  }
  return { mane, forelock, tail };
}

/** A flat strip in `segments` steps. Also used for wheat. */
export function createRibbonGeometry(segments: number): InstancedBufferGeometry {
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= segments; i++) {
    for (const x of [-1, 1]) {
      position.push(x, i, 0);
      uv.push(x, i / segments);
    }
  }
  for (let i = 0; i < segments; i++) {
    const k = i * 2;
    index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
  }
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}

/** Both eyes in one geometry, each tied to a point of the head. */
function createEyeGeometry(): BufferGeometry {
  const sphere = new SphereGeometry(EYE_RADIUS, 24, 16).toNonIndexed().getAttribute('position');
  const position = new Float32Array(sphere.count * 3 * EYE_POINTS.length);
  const point = new Float32Array(sphere.count * EYE_POINTS.length);
  EYE_POINTS.forEach((id, eye) => {
    position.set(sphere.array, eye * sphere.count * 3);
    point.fill(id, eye * sphere.count, (eye + 1) * sphere.count);
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('normal', new BufferAttribute(position.slice(), 3));
  geometry.setAttribute('vid', new BufferAttribute(point, 1));
  return geometry;
}
