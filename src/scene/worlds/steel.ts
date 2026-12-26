import { BoxGeometry, MeshBasicMaterial } from 'three';
import { clamp, wrap } from '../math';
import type { WorldKit } from '../worldKit';

const LINE = 0x5a72ff;
const ECHOES = 5;

/** The engineer's horse: steel plates, with a drawing of its stride behind it. */
export function createSteel(kit: WorldKit) {
  const world = kit.createWorld(
    {
      background: 0x101116,
      framing: { yaw: -0.5, pitch: 0.1, scale: 0.88, x: 0.46 },
      sun: { strength: 2.4 },
      rim: { color: 0x7f94ff, strength: 4 },
      glow: 1.9,
      dim: 0.8,
    },
    {
      material: 'plate',
      detail: 'medium',
      colors: [0xc3c8d2, 0x5d6470],
      hair: { color: 0xaeb6c6, strands: 1500, width: 0.34, metalness: 1, roughness: 0.32 },
      bounce: 0x2442ff,
      bounceStrength: 0.3,
      reflections: 0.95,
    },
  );
  kit.addGround(world, 'road', 0x14161d, {
    tile: 40,
    relief: 0.13,
    contrast: 0.5,
    roughness: 0.6,
    reflections: 0.22,
  });

  // Each echo is see-through, so the furthest must be drawn first and the horse itself last.
  for (let echo = 1; echo <= ECHOES; echo++) {
    const wireframe = kit.horses.createWireframe({
      color: LINE,
      opacity: 0.62 - echo * 0.1,
      offset: -echo * 0.17,
    });
    wireframe.position.set(-echo * 5, 0, -echo * 8);
    wireframe.traverse((part) => {
      part.renderOrder = 9 - echo;
    });
    world.root.add(wireframe);
  }
  world.lead.traverse((part) => {
    part.renderOrder = 9;
  });

  // A ruler along the ground.
  const lineMaterial = new MeshBasicMaterial({ color: LINE });
  const marks = Array.from({ length: 90 }, (_, index) => index);
  kit.addMany(
    world,
    new BoxGeometry(0.09, 0.02, 1),
    lineMaterial,
    marks,
    (object, mark, distance) => {
      const length = mark % 5 ? 1.2 : 3;
      object.position.set(wrap(mark * 2 - distance, 180), 0.03, 6 + length / 2);
      object.scale.z = length * clamp((object.position.x + 22) / 8, 0.001, 1);
    },
    { castShadow: false },
  );
  kit.addMany(
    world,
    new BoxGeometry(110, 0.02, 0.09),
    lineMaterial,
    [null],
    (object) => object.position.set(33, 0.03, 6),
    { castShadow: false },
  );
  return world;
}
