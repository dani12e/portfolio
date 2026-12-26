import { Group, MeshStandardMaterial } from 'three';
import type { CoatName } from '../horse/coats';
import { clodGeometry, type WorldKit } from '../worldKit';

const ROWS = 4;
/** Horses on either side of the middle of a row. */
const HALF_ROW = 3;

const kinds: { coat: CoatName; hair: number }[] = [
  { coat: 'grey', hair: 0xb5afa6 },
  { coat: 'bay', hair: 0x0f0906 },
  { coat: 'white', hair: 0xe9e4da },
  { coat: 'black', hair: 0x0d0a08 },
  { coat: 'chestnut', hair: 0x8a451d },
  { coat: 'white', hair: 0xe9e4da },
  { coat: 'dark', hair: 0x120b07 },
  { coat: 'grey', hair: 0x6d6862 },
];

/** The whole herd, in every coat. */
export function createHerd(kit: WorldKit) {
  const { random } = kit;
  const light = { bounce: 0x2442ff, bounceStrength: 0.4, reflections: 1.15 };
  const world = kit.createWorld(
    {
      background: 0x2442ff,
      environment: 'street',
      framing: {
        yaw: -1.05,
        pitch: 0.05,
        scale: 0.62,
        x: 0.2,
        y: -17.4,
        uprightY: -0.46,
        uprightScale: 1.15,
      },
      sun: { strength: 3.8, softness: 0.7, reach: 62 },
      rim: { strength: 3 },
      glow: 1.08,
      dim: 0.72,
    },
    { coat: 'palomino', hair: { color: 0xf0dfbe, strands: 2200 }, ...light },
  );

  const herd: { horse: Group; x: number; z: number; phase: number }[] = [];
  for (let row = 0; row < ROWS; row++) {
    for (let column = -HALF_ROW; column <= HALF_ROW; column++) {
      if (row === 0 && column === 0) continue; // The lead horse runs here.
      const { coat, hair } = kinds[(herd.length * 5 + row) % kinds.length];
      const isNear = row < 2;
      const horse = kit.horses.create({
        coat,
        detail: isNear ? 'fine' : 'medium',
        offset: random(),
        hair: { color: hair, strands: isNear ? 420 : 200, width: 1, segments: 7 },
        ...light,
      });
      world.root.add(horse);
      herd.push({
        horse,
        x: -6 - row * 34 - Math.abs(column) * 7 + (random() - 0.5) * 12,
        z: column * 15 + (row % 2) * 7 + (random() - 0.5) * 5,
        phase: random() * 9,
      });
    }
  }

  const [, ...shadows] = kit.addGround(world, 'sand', 0x1a32c4, {
    tile: 30,
    relief: 1.5,
    contrast: 0.8,
    radius: 150,
    centerX: -20,
    horses: [[0, 0, 0], ...herd.map(({ x, z }) => [x, z, 0] as [number, number, number])],
  });
  world.onFrame.push((_distance, seconds) => {
    herd.forEach(({ horse, x, z, phase }, index) => {
      const drift = x + Math.sin(seconds * 0.5 + phase) * 3;
      horse.position.set(drift, 0, z);
      shadows[index].x = drift;
    });
  });

  kit.addDust(world, { color: 0x7f90ff, opacity: 0.3, count: 260, size: 1.5, spread: 40 });
  kit.addSpray(world, clodGeometry, new MeshStandardMaterial({ color: 0x1c2f9e, roughness: 1 }), {
    count: 200,
    up: 9,
    back: 22,
    wide: 12,
    size: 0.24,
  });
  return world;
}
