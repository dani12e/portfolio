import { LatheGeometry, MeshStandardMaterial, Vector2 } from 'three';
import type { HorseOptions } from '../horse/createHorses';
import { clodGeometry, type WorldKit } from '../worldKit';

/** Half the outline of a coin with a raised rim: distance from the middle, then height. */
const COIN_PROFILE = [
  [0, -0.07],
  [0.5, -0.07],
  [0.53, -0.1],
  [0.6, -0.1],
  [0.63, -0.07],
  [0.72, -0.07],
  [0.76, -0.13],
  [0.83, -0.13],
  [0.86, -0.1],
  [0.86, 0.1],
  [0.83, 0.13],
  [0.76, 0.13],
  [0.72, 0.07],
  [0.63, 0.07],
  [0.6, 0.1],
  [0.53, 0.1],
  [0.5, 0.07],
  [0, 0.07],
];

/** Three abreast, cast in gold, with coins off the hooves. */
export function createGold(kit: WorldKit) {
  const { random } = kit;
  const cast = (strands: number, offset = 0): HorseOptions => ({
    material: 'metal',
    colors: [0xffc04a, 0x8a4a0c],
    offset,
    hair: { color: 0xffc85e, strands, metalness: 1, roughness: 0.3 },
    bounce: 0xc02a12,
    bounceStrength: 0.75,
    reflections: 0.7,
  });
  const world = kit.createWorld(
    {
      background: 0xd93a22,
      environment: 'hall',
      framing: { yaw: -1, pitch: 0.15, scale: 0.8, x: 0.54, y: -9 },
      sun: { color: 0xfff0d8, strength: 2.6, reach: 38 },
      rim: { strength: 2.4 },
      glow: 1.05,
      dim: 0.66,
    },
    cast(2400),
  );

  const companions = [
    { x: -9, z: -10.5, offset: 0.27 },
    { x: 5, z: 9.5, offset: 0.61 },
  ].map((place) => {
    const horse = kit.horses.create(cast(1500, place.offset));
    horse.position.set(place.x, 0, place.z);
    world.root.add(horse);
    return { ...place, horse };
  });
  const [, ...shadows] = kit.addGround(world, 'sand', 0xa82410, {
    tile: 26,
    relief: 1.5,
    contrast: 0.9,
    radius: 66,
    horses: [
      [0, 0, 0],
      ...companions.map(({ x, z, offset }) => [x, z, offset] as [number, number, number]),
    ],
  });
  world.onFrame.push((_distance, seconds) => {
    companions.forEach(({ horse, x, offset }, index) => {
      horse.position.x = shadows[index].x = x + Math.sin(seconds * 0.7 + offset * 9) * 2.6;
    });
  });

  const coin = new LatheGeometry(
    COIN_PROFILE.map(([x, y]) => new Vector2(x, y)),
    40,
  ).toNonIndexed();
  coin.computeVertexNormals();
  const coinMaterial = kit.withGrain(
    new MeshStandardMaterial({
      color: 0xffbe4a,
      metalness: 1,
      roughness: 0.26,
      envMapIntensity: 0.8,
    }),
    'fur',
    { size: 2.4, relief: 0.02, contrast: 0.5 },
  );
  const coins = Array.from({ length: 80 }, () => ({
    a: random(),
    b: random(),
    c: random(),
    d: random(),
  }));
  kit.addMany(world, coin, coinMaterial, coins, (object, { a, b, c, d }, distance) => {
    const cycle = distance / 70 + a;
    const age = cycle - Math.floor(cycle);
    const lift = 9 + b * 13;
    object.position.set(
      12 - c * 26 - age * (14 + d * 18),
      Math.max(0.2, lift * age * 1.9 - 24 * age * age),
      (d - 0.5) * 34,
    );
    object.rotation.set(a * 9 + age * 16, b * 6, age * 11);
    object.scale.setScalar(Math.min(1, age * 12, (1 - age) * 6));
  });

  kit.addDust(world, { color: 0xc4482e, opacity: 0.4, count: 170, size: 1.1, spread: 24 });
  kit.addSpray(world, clodGeometry, new MeshStandardMaterial({ color: 0x8e2412, roughness: 1 }), {
    count: 200,
    up: 9,
    back: 22,
    wide: 24,
    size: 0.22,
  });
  return world;
}
