import {
  AdditiveBlending,
  CircleGeometry,
  Color,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  PlaneGeometry,
  ShaderMaterial,
  SphereGeometry,
} from 'three';
import type { HorseOptions } from '../horse/createHorses';
import {
  haloFragmentShader,
  haloVertexShader,
  waterFragmentShader,
  waterVertexShader,
} from '../shaders/moonlight';
import type { World, WorldKit } from '../worldKit';

const BACKGROUND = 0x20264f;
/** Middle of the moon. The water shader draws its path from the same place. */
const MOON = { x: -9, y: 13, z: -42 };

/** A white horse, slow and silent, on still water under a moon. */
export function createNight(kit: WorldKit) {
  const { random } = kit;
  const horse: HorseOptions = {
    coat: 'white',
    hair: { color: 0xe9e4da, strands: 3000, flow: 0.82 },
    bounce: 0x2a3580,
    bounceStrength: 0.8,
    reflections: 0.42,
  };
  const world = kit.createWorld(
    {
      background: BACKGROUND,
      framing: { pace: 0.42, yaw: -0.55, pitch: 0.07, scale: 0.9, x: 0.47 },
      sun: { color: 0xc4d2ff, strength: 2.7 },
      rim: { color: 0xffe6b8, strength: 3.4 },
      glow: 1.12,
      dim: 0.55,
    },
    horse,
  );

  const mirror = kit.horses.create({
    ...horse,
    hair: { ...horse.hair, strands: 900, width: 0.8 },
    rippling: true,
  });
  mirror.scale.y = -1;
  mirror.traverse((part) => {
    part.castShadow = part.receiveShadow = false;
  });
  world.root.add(mirror);
  world.mirror = mirror;

  addMoon(kit, world);
  addWater(kit, world);

  const stars = Array.from({ length: 260 }, () => ({
    x: (random() - 0.5) * 200,
    y: 2 + random() * 74,
    size: 0.09 + random() ** 5 * 0.24,
    phase: random() * 9,
  }));
  kit.addMany(
    world,
    new CircleGeometry(1, 8),
    new MeshBasicMaterial({ color: 0xdfe6ff, toneMapped: false }),
    stars,
    (object, star, _distance, seconds) => {
      object.position.set(star.x, star.y, -60);
      object.scale.setScalar(star.size * (0.8 + 0.4 * Math.sin(seconds * 1.5 + star.phase)));
    },
    { castShadow: false },
  );

  const drop = new MeshPhysicalMaterial({
    color: 0x9fb2ff,
    roughness: 0.04,
    metalness: 0.5,
    envMapIntensity: 1.4,
  });
  kit.addSpray(world, new SphereGeometry(1, 10, 8), drop, {
    count: 300,
    up: 10,
    back: 13,
    wide: 11,
    size: 0.17,
    castShadow: false,
  });
  return world;
}

/** The moon, its reflection and its halo. */
function addMoon({ maps }: WorldKit, world: World) {
  for (const side of [1, -1]) {
    const moon = new Mesh(
      new CircleGeometry(15.5, 128),
      new MeshBasicMaterial({ map: maps.moon.value, color: 0xfff4dc, toneMapped: false }),
    );
    moon.position.set(MOON.x, MOON.y * side, MOON.z);
    moon.scale.y = side;
    world.root.add(moon);
  }
  const halo = new Mesh(
    new PlaneGeometry(120, 120),
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      vertexShader: haloVertexShader,
      fragmentShader: haloFragmentShader,
    }),
  );
  halo.position.set(MOON.x, MOON.y, MOON.z - 0.2);
  world.root.add(halo);
}

function addWater({ clock, maps }: WorldKit, world: World) {
  const water = new Mesh(
    new PlaneGeometry(900, 900),
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        ...clock,
        tW: maps.water,
        c: { value: new Color(0x10142f).convertLinearToSRGB() },
        far: { value: new Color(BACKGROUND).convertLinearToSRGB() },
      },
      vertexShader: waterVertexShader,
      fragmentShader: waterFragmentShader,
    }),
  );
  water.rotation.x = -Math.PI / 2;
  water.renderOrder = 2;
  world.root.add(water);
}
