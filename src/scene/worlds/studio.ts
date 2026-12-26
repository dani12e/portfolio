import { MeshStandardMaterial } from 'three';
import { clodGeometry, type WorldKit } from '../worldKit';

/** A black horse on pale sand. */
export function createStudio(kit: WorldKit) {
  const world = kit.createWorld(
    {
      background: 0xe6e7ea,
      framing: { yaw: -0.78, pitch: 0.09, scale: 0.98, x: 0.5 },
      sun: { strength: 3.3, softness: 1.1 },
      rim: { strength: 3 },
      glow: 1.04,
      dim: 0.8,
    },
    {
      coat: 'black',
      hair: { color: 0x0d0a08, strands: 3600 },
      bounce: 0xb9b6b0,
      bounceStrength: 0.5,
      reflections: 1.05,
    },
  );
  kit.addGround(world, 'sand', 0xaca8a1, {
    tile: 26,
    relief: 1.5,
    contrast: 1.1,
    reflections: 0.3,
  });
  kit.addDust(world, { color: 0xcfccc6, opacity: 0.3 });
  kit.addSpray(world, clodGeometry, new MeshStandardMaterial({ color: 0xa8a49c, roughness: 1 }), {
    count: 420,
    up: 9,
    back: 24,
    wide: 10,
    size: 0.13,
  });
  return world;
}
