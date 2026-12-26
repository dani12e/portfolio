import { Color, CylinderGeometry, MeshPhysicalMaterial, Object3D, OctahedronGeometry } from 'three';
import { patchMaterial } from '../materials';
import { clamp, wrap, type Random } from '../math';
import { crystalShader } from '../shaders/crystal';
import type { WorldKit } from '../worldKit';

const TINT = 0x2fb7bd;
const FIELD_WIDTH = 150;

interface Shard {
  x: number;
  z: number;
  height: number;
  radius: number;
  leanX: number;
  leanZ: number;
}

/** A horse cut from one crystal, through a field of them. */
export function createCrystal(kit: WorldKit) {
  const world = kit.createWorld(
    {
      background: 0xcfe3e6,
      environment: 'hall',
      framing: { yaw: -0.72, pitch: 0.1, scale: 0.95, x: 0.46 },
      sun: { strength: 2.6 },
      rim: { strength: 2 },
      glow: 1.05,
      dim: 0.8,
    },
    {
      material: 'crystal',
      detail: 'coarse',
      tint: TINT,
      reflections: 1.5,
      hair: { color: 0xbff4ee, strands: 260, width: 2.6, segments: 4, flow: 0.9 },
    },
  );
  kit.addGround(world, 'rock', 0x8ea4a6, {
    tile: 34,
    relief: 1.1,
    contrast: 1.1,
    roughness: 0.85,
  });

  const column = new CylinderGeometry(0.62, 1, 1, 6).toNonIndexed();
  column.translate(0, 0.5, 0);
  const point = new CylinderGeometry(0, 0.62, 0.5, 6).toNonIndexed();
  point.translate(0, 1.25, 0);
  const shards = growShards(kit.random);
  kit.addMany(world, column, createCrystalMaterial(), shards, placeShard);
  kit.addMany(world, point, createCrystalMaterial(), shards, placeShard);

  kit.addSpray(world, new OctahedronGeometry(1, 0), createCrystalMaterial(), {
    count: 150,
    up: 10,
    back: 20,
    wide: 10,
    size: 0.3,
  });
  kit.addDust(world, { color: 0xb4c4c6, opacity: 0.22, count: 90 });
  return world;
}

function createCrystalMaterial() {
  return patchMaterial(
    new MeshPhysicalMaterial({
      color: TINT,
      roughness: 0.06,
      flatShading: true,
      ior: 1.7,
      envMapIntensity: 1.5,
    }),
    {
      key: 'crystal',
      uniforms: { uTint: { value: new Color(0x49c4c6) }, uDeep: { value: 1.2 } },
      fragment: crystalShader({ openness: '1.' }),
    },
  );
}

/** Clusters of three: small ones in front of the horse, tall ones behind it. */
function growShards(random: Random): Shard[] {
  const shards: Shard[] = [];
  for (let cluster = 0; cluster < 46; cluster++) {
    const inFront = cluster % 4 === 0;
    const x = random() * FIELD_WIDTH;
    const z = inFront ? 9 + random() * 8 : -9 - random() * 26;
    for (let i = 0; i < 3; i++) {
      shards.push({
        x: x + (random() - 0.5) * 3,
        z: z + (random() - 0.5) * 2,
        height: (inFront ? 1.2 : 2.5) + (random() * (inFront ? 2 : 8)) / (i + 1),
        radius: 0.5 + random() * 0.9,
        leanX: (random() - 0.5) * 0.8,
        leanZ: (random() - 0.5) * 0.8,
      });
    }
  }
  return shards;
}

function placeShard(object: Object3D, shard: Shard, distance: number) {
  const x = wrap(shard.x - distance, FIELD_WIDTH);
  object.position.set(x, -0.2, shard.z);
  object.rotation.set(shard.leanX, shard.x, shard.leanZ);
  // Grow in on the right, and shrink away before they reach the text on the left.
  const grown =
    clamp((FIELD_WIDTH / 2 - Math.abs(x)) / 18, 0.001, 1) *
    clamp((x + 13 + shard.z * 0.5) / 9, 0.001, 1);
  object.scale.set(shard.radius, shard.height, shard.radius).multiplyScalar(grown);
  if (object.scale.x < 0.12) object.scale.setScalar(0);
}
