import {
  BufferGeometry,
  Color,
  DirectionalLight,
  DodecahedronGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  Points,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  type IUniform,
  type Material,
} from 'three';
import type { SurfaceMaps, TiledMap } from './assets';
import type { Environments } from './environment';
import type { HorseOptions, Horses } from './horse/createHorses';
import { patchMaterial, type SceneClock } from './materials';
import { vec3, type Random } from './math';
import { screenVertexShader } from './shaders/common';
import { dustFragmentShader, dustVertexShader } from './shaders/dust';
import { groundShader } from './shaders/ground';
import { backdropShader, grainShader } from './shaders/surface';

/** Where the camera finds a world. The stage blends these as one world gives way to the next. */
export interface Framing {
  /** Speed of the gallop. 1 is the usual pace. */
  pace: number;
  yaw: number;
  pitch: number;
  scale: number;
  /** Place on a wide screen: x from -1 to 1, y in scene units. */
  x: number;
  y: number;
  /** Place on an upright screen, both from -1 to 1, and extra scale there. */
  uprightX: number;
  uprightY: number;
  uprightScale: number;
}

const defaultFraming: Framing = {
  pace: 1,
  yaw: -0.5,
  pitch: 0.1,
  scale: 1,
  x: 0.42,
  y: -8,
  uprightX: 0,
  uprightY: 0.3,
  uprightScale: 1,
};

export interface WorldOptions {
  background: number;
  environment?: keyof Environments;
  framing?: Partial<Framing>;
  sun?: {
    color?: number;
    strength?: number;
    from?: [number, number, number];
    /** How fast shadows blur with distance. */
    softness?: number;
    /** Half the width of the area that gets shadows. */
    reach?: number;
  };
  /** Light from behind that draws the outline. */
  rim?: { color?: number; strength?: number };
  /** Brightness of the backdrop behind the horse and at the edges. */
  glow?: number;
  dim?: number;
}

export type FrameCallback = (distance: number, seconds: number) => void;

export interface World {
  framing: Framing;
  scene: Scene;
  /** Everything that turns with the pointer. */
  root: Group;
  sun: DirectionalLight;
  /** The horse the visitor follows, and its reflection if the ground has one. */
  lead: Group;
  mirror?: Group;
  /** Size of a dust speck in pixels. */
  dustScale: IUniform<number>;
  onFrame: FrameCallback[];
}

export interface GroundOptions {
  /** Size of one tile. */
  tile?: number;
  /** Strength of the relief and of the light and dark patches. */
  relief?: number;
  contrast?: number;
  radius?: number;
  centerX?: number;
  /** Near and far edge, for a road. */
  strip?: [number, number];
  roughness?: number;
  reflections?: number;
  /** x, z and stride offset of every horse that darkens the ground. */
  horses?: [number, number, number][];
}

export interface SprayOptions {
  count: number;
  up: number;
  back: number;
  wide: number;
  size: number;
  castShadow?: boolean;
}

interface ShadowOptions {
  castShadow?: boolean;
  receiveShadow?: boolean;
}

export interface DustOptions {
  color: number;
  opacity: number;
  count?: number;
  size?: number;
  spread?: number;
}

/** When and where each hoof leaves the ground: x, z, and place in the stride. */
const HOOVES = [
  [11, 1.2, 0.34],
  [8, -1.4, 0.5],
  [-9, 1.5, 0.86],
  [-11, -1.2, 0.7],
] as const;

/** From this many horses on, the ground uses a simpler contact shade. */
const HERD_SIZE = 5;

export const clodGeometry = new DodecahedronGeometry(1, 0);

export type WorldKit = ReturnType<typeof createWorldKit>;

interface KitParts {
  maps: SurfaceMaps;
  environments: Environments;
  horses: Horses;
  clock: SceneClock;
  random: Random;
}

/** The building blocks that every world is made from. */
export function createWorldKit({ maps, environments, horses, clock, random }: KitParts) {
  /** Middle of the backdrop's glow, and the shape of the screen. Shared by all worlds. */
  const spotlight: IUniform<Vector3> = { value: vec3(0.4, 0, 1) };
  const placeholder = new Object3D();

  function createWorld(options: WorldOptions, leadHorse: HorseOptions): World {
    const {
      background,
      environment = 'studio',
      sun = {},
      rim = {},
      glow = 1.1,
      dim = 0.74,
    } = options;
    const scene = new Scene();
    const root = new Group();
    scene.environment = environments[environment];
    scene.add(root);

    const backdrop = new Mesh(
      new PlaneGeometry(2, 2),
      new ShaderMaterial({
        uniforms: {
          c: { value: new Color(background).convertLinearToSRGB() },
          p: spotlight,
          k: { value: new Vector2(glow, dim) },
        },
        vertexShader: screenVertexShader,
        fragmentShader: backdropShader,
        depthTest: false,
        depthWrite: false,
      }),
    );
    backdrop.renderOrder = -10;
    backdrop.frustumCulled = false;
    scene.add(backdrop);

    const sunLight = new DirectionalLight(sun.color ?? 0xffffff, sun.strength ?? 3);
    sunLight.position.set(...(sun.from ?? [-20, 38, 24]));
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.bias = -0.0012;
    sunLight.shadow.normalBias = 0.09;
    sunLight.shadow.radius = sun.softness ?? 1;
    const reach = sun.reach ?? 30;
    Object.assign(sunLight.shadow.camera, {
      left: -reach,
      right: reach,
      top: reach,
      bottom: -reach,
      near: 1,
      far: 130,
    });

    // The ground shader leaves out light number two, so the rim must be added second.
    const rimLight = new DirectionalLight(rim.color ?? 0xffffff, rim.strength ?? 2.2);
    rimLight.position.set(18, 20, -34);
    root.add(sunLight, sunLight.target, rimLight, rimLight.target);

    const lead = horses.create(leadHorse);
    root.add(lead);

    return {
      framing: { ...defaultFraming, ...options.framing },
      scene,
      root,
      sun: sunLight,
      lead,
      dustScale: { value: 1 },
      onFrame: [],
    };
  }

  /** Returns the place of each horse on the ground, for worlds that move them. */
  function addGround(world: World, tile: TiledMap, tint: number, options: GroundOptions = {}) {
    const places = (options.horses ?? [[0, 0, 0]]).map((place) => vec3(...place));
    const isHerd = places.length >= HERD_SIZE;
    const [near, far] = options.strip ?? [-999, 999];
    const material = new MeshStandardMaterial({
      roughness: options.roughness ?? 0.95,
      transparent: true,
      depthWrite: false,
      envMapIntensity: options.reflections ?? 0.42,
    });
    const ground = new Mesh(
      new PlaneGeometry(260, 200),
      patchMaterial(material, {
        key: `ground-${places.length}`,
        uniforms: {
          ...clock,
          tG: maps[tile],
          tA: maps.contact,
          uC: { value: new Color(tint) },
          uH: { value: places },
          uT: {
            value: new Vector4(
              options.tile ?? 26,
              options.relief ?? 1,
              options.contrast ?? 1,
              options.radius ?? 62,
            ),
          },
          uZ: { value: new Vector4(near, far, options.centerX ?? 6, 0) },
        },
        vertex: {
          head: 'varying vec2 vG;\nvarying mat3 vM;\n',
          body: 'P = position;\nN = normal;\nvG = vec2(position.x, -position.y);\nvM = normalMatrix;',
        },
        fragment: groundShader(places.length, isHerd),
      }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    ground.renderOrder = -5;
    world.root.add(ground);
    return places;
  }

  /** Many copies of one shape, placed again on every frame. */
  function addMany<Item>(
    world: World,
    geometry: BufferGeometry,
    material: Material,
    items: Item[],
    place: (object: Object3D, item: Item, distance: number, seconds: number) => void,
    { castShadow = true, receiveShadow = castShadow }: ShadowOptions = {},
  ) {
    const mesh = new InstancedMesh(geometry, material, items.length);
    mesh.frustumCulled = false;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    world.root.add(mesh);
    world.onFrame.push((distance, seconds) => {
      items.forEach((item, index) => {
        placeholder.position.set(0, 0, 0);
        placeholder.rotation.set(0, 0, 0);
        placeholder.scale.setScalar(1);
        place(placeholder, item, distance, seconds);
        placeholder.updateMatrix();
        mesh.setMatrixAt(index, placeholder.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    });
  }

  /** Dust that hangs behind the hooves, lit from above. */
  function addDust(
    world: World,
    { color, opacity, count = 150, size = 1, spread = 5 }: DustOptions,
  ) {
    const geometry = new BufferGeometry();
    const seeds = Array.from({ length: count * 4 }, random);
    geometry.setAttribute('position', new Float32BufferAttribute(new Float32Array(count * 3), 3));
    geometry.setAttribute('r', new Float32BufferAttribute(seeds, 4));
    const dust = new Points(
      geometry,
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          uRun: clock.uRun,
          tF: maps.fur,
          c: { value: new Color(color).convertLinearToSRGB() },
          a: { value: opacity },
          px: world.dustScale,
          z: { value: vec3(size, spread, 0) },
        },
        vertexShader: dustVertexShader,
        fragmentShader: dustFragmentShader,
      }),
    );
    dust.frustumCulled = false;
    world.root.add(dust);
  }

  /** Grains, clods or drops thrown by each hoof as it leaves the ground. */
  function addSpray(
    world: World,
    geometry: BufferGeometry,
    material: Material,
    { count, up, back, wide, size, castShadow = true }: SprayOptions,
  ) {
    const pieces = Array.from({ length: count }, (_, index) => ({
      hoof: HOOVES[index % HOOVES.length],
      a: random(),
      b: random(),
      c: random(),
      d: random(),
      turn: Math.floor(random() * 2),
    }));
    addMany(
      world,
      geometry,
      material,
      pieces,
      (object, { hoof, a, b, c, d, turn }, distance) => {
        const [hoofX, hoofZ, moment] = hoof;
        const cycle = distance / 92 + turn / 2 + moment / 2;
        const age = (cycle - Math.floor(cycle)) * 2.1 - a * 0.75;
        const height = up * (0.25 + b * b * 1.3) * age * 1.7 - up * 2.1 * age * age;
        if (age < 0 || age > 1 || height < 0) {
          object.scale.setScalar(0);
          return;
        }
        object.position.set(
          hoofX - a * 3 - age * back * (0.3 + c),
          height,
          hoofZ + (d - 0.5) * wide * age + (a - 0.5),
        );
        object.rotation.set(a * 9 + age * 14, b * 6, age * 11);
        object.scale.setScalar(size * (0.3 + c * a * 1.6) * Math.min(1, (1 - age) * 6));
      },
      { castShadow },
    );
  }

  /** Gives a plain material the grain of a real one. */
  function withGrain<M extends Material>(
    material: M,
    tile: TiledMap,
    { size, relief, contrast }: { size: number; relief: number; contrast: number },
  ): M {
    return patchMaterial(material, {
      key: 'grain',
      uniforms: { tG: maps[tile], uG: { value: vec3(size, relief, contrast) } },
      vertex: {
        head: 'varying vec3 vO, vON;\n',
        body: 'P = position;\nN = normal;\nvO = position;\nvON = normal;',
      },
      fragment: grainShader,
    });
  }

  return {
    maps,
    clock,
    spotlight,
    horses,
    random,
    createWorld,
    addGround,
    addMany,
    addDust,
    addSpray,
    withGrain,
  };
}
