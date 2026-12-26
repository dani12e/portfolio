import { BufferAttribute, BufferGeometry, DataTexture, FloatType, RGBAFormat } from 'three';
import type { HorseData } from '../assets';
import type { Uniforms } from '../materials';
import { POSE_COUNT, POSE_TEXTURE_WIDTH } from '../shaders/pose';

/** The horse at one level of detail, in every pose. Arrays hold x, y, z per point. */
interface PosedMesh {
  positions: Float32Array[];
  /** How open to the light each point is. Kept as three equal values so it smooths the same way. */
  openness: Float32Array[];
  triangles: number[];
}

export interface HorseLevel extends PosedMesh {
  normals: Float32Array[];
  pointCount: number;
  /** Textures the vertex shader reads the poses from. */
  uniforms: Uniforms;
}

export interface HorseLevels {
  coarse: HorseLevel;
  medium: HorseLevel;
  fine: HorseLevel;
}

export function buildHorseLevels({ cage, raw, triangles, shade }: HorseData): HorseLevels {
  const coarseTriangles = [...triangles];
  const rawPoses = readPoses(raw);
  const blank = rawPoses.map((pose) => new Float32Array(pose.length));

  const smooth = subdivide({
    positions: readPoses(cage),
    openness: blank,
    triangles: coarseTriangles,
  });
  const shadePoints = shade.length / POSE_COUNT;
  smooth.openness = smooth.positions.map((_, pose) =>
    Float32Array.from(
      { length: shadePoints * 3 },
      (_, i) => shade[pose * shadePoints + Math.floor(i / 3)] / 255,
    ),
  );

  return {
    coarse: packLevel({
      positions: rawPoses,
      openness: smooth.openness,
      triangles: coarseTriangles,
    }),
    medium: packLevel(smooth),
    fine: packLevel(subdivide(smooth)),
  };
}

function readPoses(source: Int16Array): Float32Array[] {
  const size = source.length / POSE_COUNT;
  return Array.from({ length: POSE_COUNT }, (_, pose) =>
    Float32Array.from(source.subarray(pose * size, (pose + 1) * size), (value) => value / 100),
  );
}

/** One step of Loop subdivision, on all poses at once. */
function subdivide(mesh: PosedMesh): PosedMesh {
  const pointCount = mesh.positions[0].length / 3;
  const neighbours = Array.from({ length: pointCount }, () => new Set<number>());
  /** Two ends of each edge, then the corners across from it on either side. */
  const edges: [number, number, number, number][] = [];
  const edgeIds = new Map<number, number>();

  const midpoint = (a: number, b: number, across: number) => {
    const key = a < b ? a * 65536 + b : b * 65536 + a;
    let edge = edgeIds.get(key);
    if (edge === undefined) {
      edge = edges.length;
      edgeIds.set(key, edge);
      edges.push([a, b, across, across]);
      neighbours[a].add(b);
      neighbours[b].add(a);
    } else {
      edges[edge][3] = across;
    }
    return pointCount + edge;
  };

  const triangles: number[] = [];
  for (let i = 0; i < mesh.triangles.length; i += 3) {
    const [a, b, c] = mesh.triangles.slice(i, i + 3);
    const ab = midpoint(a, b, c);
    const bc = midpoint(b, c, a);
    const ca = midpoint(c, a, b);
    triangles.push(a, ab, ca, b, bc, ab, c, ca, bc, ab, bc, ca);
  }

  const rings = neighbours.map((set) => [...set]);
  const refine = (source: Float32Array) => {
    const result = new Float32Array((pointCount + edges.length) * 3);
    for (let axis = 0; axis < 3; axis++) {
      rings.forEach((ring, point) => {
        const weight = ring.length === 3 ? 3 / 16 : 3 / (8 * ring.length);
        let sum = 0;
        for (const other of ring) sum += source[other * 3 + axis];
        result[point * 3 + axis] =
          source[point * 3 + axis] * (1 - ring.length * weight) + sum * weight;
      });
      edges.forEach(([a, b, c, d], edge) => {
        result[(pointCount + edge) * 3 + axis] =
          0.375 * (source[a * 3 + axis] + source[b * 3 + axis]) +
          0.125 * (source[c * 3 + axis] + source[d * 3 + axis]);
      });
    }
    return result;
  };

  return {
    positions: mesh.positions.map(refine),
    openness: mesh.openness.map(refine),
    triangles,
  };
}

/** Stores the position, normal and shade of every pose in textures. */
function packLevel(mesh: PosedMesh): HorseLevel {
  const pointCount = mesh.positions[0].length / 3;
  const rows = Math.ceil(pointCount / POSE_TEXTURE_WIDTH);
  const texels = POSE_TEXTURE_WIDTH * rows * POSE_COUNT * 4;
  const positionData = new Float32Array(texels);
  const normalData = new Float32Array(texels);
  const normals = mesh.positions.map((pose) => computeNormals(pose, mesh.triangles));

  mesh.positions.forEach((pose, index) => {
    for (let point = 0; point < pointCount; point++) {
      const texel = (index * rows * POSE_TEXTURE_WIDTH + point) * 4;
      for (let axis = 0; axis < 3; axis++) {
        positionData[texel + axis] = pose[point * 3 + axis];
        normalData[texel + axis] = normals[index][point * 3 + axis];
      }
      positionData[texel + 3] = mesh.openness[index][point * 3];
    }
  });

  const toTexture = (data: Float32Array<ArrayBuffer>) => {
    const texture = new DataTexture(
      data,
      POSE_TEXTURE_WIDTH,
      rows * POSE_COUNT,
      RGBAFormat,
      FloatType,
    );
    texture.needsUpdate = true;
    return texture;
  };

  return {
    ...mesh,
    normals,
    pointCount,
    uniforms: {
      tP: { value: toTexture(positionData) },
      tN: { value: toTexture(normalData) },
      uRows: { value: rows },
    },
  };
}

function computeNormals(pose: Float32Array, triangles: number[]): Float32Array {
  const normals = new Float32Array(pose.length);
  for (let i = 0; i < triangles.length; i += 3) {
    const [a, b, c] = [triangles[i] * 3, triangles[i + 1] * 3, triangles[i + 2] * 3];
    const [ux, uy, uz] = [pose[b] - pose[a], pose[b + 1] - pose[a + 1], pose[b + 2] - pose[a + 2]];
    const [vx, vy, vz] = [pose[c] - pose[a], pose[c + 1] - pose[a + 1], pose[c + 2] - pose[a + 2]];
    for (const corner of [a, b, c]) {
      normals[corner] += uy * vz - uz * vy;
      normals[corner + 1] += uz * vx - ux * vz;
      normals[corner + 2] += ux * vy - uy * vx;
    }
  }
  for (let i = 0; i < normals.length; i += 3) {
    const length = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1;
    for (let axis = 0; axis < 3; axis++) normals[i + axis] /= length;
  }
  return normals;
}

/** `faceted` gives every triangle its own corners, for cut stone and steel plates. */
export function createBodyGeometry(level: HorseLevel, faceted: boolean): BufferGeometry {
  const points = faceted
    ? level.triangles
    : Array.from({ length: level.pointCount }, (_, point) => point);
  const pick = (source: Float32Array) =>
    new BufferAttribute(
      Float32Array.from(
        { length: points.length * 3 },
        (_, i) => source[points[Math.floor(i / 3)] * 3 + (i % 3)],
      ),
      3,
    );

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', pick(level.positions[0]));
  geometry.setAttribute('normal', pick(level.normals[0]));
  geometry.setAttribute('vid', new BufferAttribute(Float32Array.from(points), 1));
  if (faceted) {
    // Tells the shader how far a pixel is from each edge of its triangle.
    const corners = new Float32Array(points.length * 3);
    points.forEach((_, i) => {
      corners[i * 3 + (i % 3)] = 1;
    });
    geometry.setAttribute('bary', new BufferAttribute(corners, 3));
  } else {
    geometry.setIndex(level.triangles);
  }
  return geometry;
}
