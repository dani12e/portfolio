import { InstancedBufferAttribute, Mesh, MeshStandardMaterial } from 'three';
import { createRibbonGeometry } from '../horse/createHorses';
import { castShapedShadow, patchMaterial, type MaterialPatch } from '../materials';
import type { Random } from '../math';
import { wheatShader, wheatVertexBody, wheatVertexHead } from '../shaders/wheat';
import { clodGeometry, type WorldKit } from '../worldKit';

const STALKS = 9000;

/** A bay horse through standing wheat, in low sun. */
export function createFarm(kit: WorldKit) {
  const world = kit.createWorld(
    {
      background: 0x0d3b2a,
      environment: 'sunset',
      framing: { yaw: -0.6, pitch: 0.12, scale: 0.96, x: 0.46 },
      sun: { color: 0xffd49a, strength: 4.6, from: [-26, 24, 22] },
      rim: { color: 0xffb469, strength: 4.5 },
      glow: 1.25,
      dim: 0.6,
    },
    {
      coat: 'bay',
      hair: { color: 0x0f0906, strands: 3200 },
      bounce: 0x8a6420,
      bounceStrength: 0.5,
      reflections: 1.15,
    },
  );
  kit.addGround(world, 'soil', 0x4a2e1b, { tile: 22, relief: 1.1, radius: 58 });
  world.root.add(createWheat(kit));
  kit.addSpray(world, clodGeometry, new MeshStandardMaterial({ color: 0x3a2415, roughness: 1 }), {
    count: 160,
    up: 11,
    back: 20,
    wide: 9,
    size: 0.32,
  });
  kit.addDust(world, { color: 0x6d5a33, opacity: 0.2, count: 90 });
  return world;
}

function createWheat({ clock, random }: WorldKit): Mesh {
  const geometry = createRibbonGeometry(10);
  geometry.setAttribute('r', new InstancedBufferAttribute(sowStalks(random), 4));
  geometry.instanceCount = STALKS;

  const patch: MaterialPatch = {
    key: 'wheat',
    uniforms: clock,
    vertex: { head: wheatVertexHead, body: wheatVertexBody },
    fragment: wheatShader,
  };
  const material = new MeshStandardMaterial({ roughness: 0.62, side: 2, envMapIntensity: 0.8 });
  const wheat = new Mesh(geometry, patchMaterial(material, patch));
  castShapedShadow(wheat, patch);
  return wheat;
}

/** Place, height and variation of each stalk, leaving a lane open for the horse. */
function sowStalks(random: Random): Float32Array {
  const stalks = new Float32Array(STALKS * 4);
  for (let i = 0; i < stalks.length; i += 4) {
    stalks[i] = random() * 130;
    const row = random();
    stalks[i + 1] = row < 0.7 ? -3.4 - (row / 0.7) ** 1.3 * 34 : 4.2 + ((row - 0.7) / 0.3) * 12;
    stalks[i + 2] = random();
    stalks[i + 3] = random();
  }
  return stalks;
}
