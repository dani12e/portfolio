import {
  BoxGeometry,
  BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  Material,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  Shape,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
} from 'three';
import { clamp, TAU, vec3, wrap } from '../math';
import { clodGeometry, type WorldKit } from '../worldKit';

const WHEEL_RADIUS = 5.2;
const SPOKES = 12;

/** A grey horse in harness, pulling the delivery. */
export function createDelivery(kit: WorldKit) {
  const world = kit.createWorld(
    {
      background: 0xffbf1f,
      environment: 'street',
      framing: {
        yaw: -1.12,
        pitch: 0.15,
        scale: 0.8,
        x: 0.56,
        y: -9,
        uprightX: 0.24,
        uprightScale: 1.02,
      },
      sun: { strength: 4, from: [-16, 38, 28], reach: 40 },
      rim: { strength: 2.6 },
      glow: 1.06,
      dim: 0.86,
    },
    {
      coat: 'grey',
      hair: { color: 0xb9b3aa, strands: 2800 },
      harness: true,
      bounce: 0xffb52a,
      bounceStrength: 0.32,
      reflections: 1.2,
    },
  );
  kit.addGround(world, 'road', 0x33322f, {
    tile: 15,
    relief: 0.8,
    contrast: 0.8,
    strip: [-13, 17],
    radius: 78,
    roughness: 0.82,
  });

  const { cart, wheels, parcels } = createCart(kit);
  world.root.add(cart);
  const restingHeights = parcels.map((parcel) => parcel.position.y);
  world.onFrame.push((distance) => {
    const stride = kit.clock.uPh.value * TAU * 2;
    const jolt = Math.sin(stride);
    cart.position.y = 0.16 + jolt * 0.16;
    cart.rotation.z = jolt * 0.012;
    for (const wheel of wheels) wheel.rotation.z = -distance / WHEEL_RADIUS;
    parcels.forEach((parcel, index) => {
      // The top layer is loose, so it hops higher.
      const hop = index > 2 ? 0.24 : 0.08;
      parcel.position.y =
        restingHeights[index] + hop * Math.max(0, Math.sin(stride - 0.7 - index * 0.4));
    });
  });

  const roadPaint = kit.withGrain(
    new MeshStandardMaterial({ color: 0xd8d5cc, roughness: 0.7, transparent: true, opacity: 0.92 }),
    'road',
    { size: 15, relief: 0.3, contrast: 1.2 },
  );
  kit.addMany(
    world,
    new PlaneGeometry(9, 0.9),
    roadPaint,
    Array.from({ length: 12 }, (_, index) => index * 18),
    (dash, start, distance) => {
      const x = wrap(start - distance, 216);
      dash.position.set(x, 0.03, 12.5);
      dash.rotation.x = -Math.PI / 2;
      dash.scale.x = clamp((x + 44) / 10, 0.001, 1);
    },
    { castShadow: false, receiveShadow: true },
  );
  kit.addDust(world, { color: 0xe9c778, opacity: 0.22, count: 110 });
  kit.addSpray(world, clodGeometry, new MeshStandardMaterial({ color: 0x4a4741, roughness: 1 }), {
    count: 90,
    up: 6,
    back: 24,
    wide: 8,
    size: 0.13,
  });
  return world;
}

function createCart({ withGrain }: WorldKit) {
  const paint = withGrain(
    new MeshPhysicalMaterial({
      color: 0x1b35c4,
      roughness: 0.42,
      clearcoat: 0.5,
      clearcoatRoughness: 0.3,
    }),
    'wood',
    { size: 9, relief: 0.13, contrast: 0.3 },
  );
  const darkWood = withGrain(
    new MeshStandardMaterial({ color: 0x17120e, roughness: 0.62 }),
    'wood',
    {
      size: 8,
      relief: 0.25,
      contrast: 0.8,
    },
  );
  const rubber = withGrain(new MeshStandardMaterial({ color: 0x161616, roughness: 0.85 }), 'road', {
    size: 6,
    relief: 0.25,
    contrast: 0.8,
  });
  const iron = withGrain(
    new MeshStandardMaterial({ color: 0x8d8f94, metalness: 1, roughness: 0.38 }),
    'rock',
    { size: 5, relief: 0.08, contrast: 0.5 },
  );
  const deck = withGrain(new MeshStandardMaterial({ color: 0x9a6a3c, roughness: 0.7 }), 'wood', {
    size: 6,
    relief: 0.4,
    contrast: 0.9,
  });

  const cart = new Group();
  cart.position.set(-33, 0, 0);

  // Boards on all sides but the front, held by iron straps.
  for (let row = 0; row < 3; row++) {
    addPart(cart, createSideBoard(row), paint, 0, 5.4, 4.8);
    addPart(cart, createSideBoard(row), paint, 0, 5.4, -5.3);
    addPart(cart, new BoxGeometry(0.4, 1.6, 9.6), paint, -10.2 - row * 0.4, 6.3 + row * 1.75, 0);
  }
  for (const x of [-8.5, -2.8, 2.8, 8.5]) {
    for (const z of [5.4, -5.45]) {
      addPart(cart, new BoxGeometry(0.7, 5.8, 0.16), iron, x, 8.2, z);
      for (const y of [6, 7.8, 9.6]) {
        addPart(cart, new SphereGeometry(0.17, 10, 8), iron, x, y, z + Math.sign(z) * 0.1);
      }
    }
  }

  // Floor and axle.
  for (let plank = 0; plank < 7; plank++) {
    addPart(cart, new BoxGeometry(19.6, 0.5, 1.34), deck, -0.2, 5.3, -4.1 + plank * 1.38);
  }
  const axle = addPart(
    cart,
    new CylinderGeometry(0.35, 0.35, 12.4, 16),
    iron,
    -1.5,
    WHEEL_RADIUS,
    0,
  );
  axle.rotation.x = Math.PI / 2;

  // Shafts that run along the horse.
  for (const z of [5, -5]) {
    const curve = new CatmullRomCurve3([
      vec3(8, 6, z),
      vec3(16, 8.2, z * 0.85),
      vec3(25, 10.8, z * 0.84),
      vec3(38.4, 11.5, z * 0.78),
    ]);
    addPart(cart, new TubeGeometry(curve, 40, 0.27, 10), darkWood, 0, 0, 0);
    addPart(cart, new SphereGeometry(0.36, 14, 10), iron, 38.4, 11.5, z * 0.78);
    const ring = addPart(cart, new TorusGeometry(0.42, 0.1, 8, 20), iron, 33.6, 11.4, z * 0.8);
    ring.rotation.y = Math.PI / 2;
  }

  const wheels = [6.4, -6.4].map((z) => {
    const wheel = createWheel(rubber, paint, iron);
    wheel.position.set(-1.5, WHEEL_RADIUS, z);
    cart.add(wheel);
    return wheel;
  });

  const kraftPapers = [0xa8723f, 0x8f5d33, 0xb98650].map((color) =>
    withGrain(new MeshStandardMaterial({ color, roughness: 0.88 }), 'fur', {
      size: 7,
      relief: 0.03,
      contrast: 0.14,
    }),
  );
  const wrapping = {
    tape: new MeshPhysicalMaterial({ color: 0xc9a878, roughness: 0.3, clearcoat: 0.6 }),
    label: new MeshStandardMaterial({ color: 0xf2f0ea, roughness: 0.6 }),
    ink: new MeshStandardMaterial({ color: 0x15161a, roughness: 0.7 }),
  };
  const parcels = [
    { at: [-5.8, 8.1, 1.2], size: [6.6, 5, 6], turn: 0.06, paper: 0 },
    { at: [1.6, 7.5, -1.5], size: [5.6, 3.8, 5], turn: -0.1, paper: 1 },
    { at: [6.4, 7.1, 1.6], size: [3.6, 3, 4], turn: 0.12, paper: 2 },
    { at: [-4.6, 12.1, 0.6], size: [4.6, 3, 4.2], turn: -0.22, paper: 2 },
    { at: [1.4, 10.7, -1], size: [3.6, 2.6, 3.4], turn: 0.3, paper: 0 },
  ].map(({ at: [x, y, z], size: [width, height, depth], turn, paper }) => {
    const parcel = createParcel(width, height, depth, kraftPapers[paper], wrapping);
    parcel.position.set(x, y, z);
    parcel.rotation.y = turn;
    cart.add(parcel);
    return parcel;
  });

  return { cart, wheels, parcels };
}

function addPart(
  parent: Object3D,
  geometry: BufferGeometry,
  material: Material,
  x: number,
  y: number,
  z: number,
): Mesh {
  const part = new Mesh(geometry, material);
  part.position.set(x, y, z);
  part.castShadow = part.receiveShadow = true;
  parent.add(part);
  return part;
}

/** A board that is longer and more curved the higher it sits. */
function createSideBoard(row: number): BufferGeometry {
  const bottom = row * 1.7;
  const top = bottom + 1.6;
  const halfLength = (y: number) => 10 + y * 0.28;
  const curve = (x: number, y: number) => y + (x / 11) ** 2 * y * 0.22;

  const outline = new Shape();
  outline.moveTo(-halfLength(bottom), curve(-11, bottom));
  outline.lineTo(halfLength(bottom), curve(11, bottom));
  outline.lineTo(halfLength(top), curve(11, top));
  for (let x = 8; x >= -8; x -= 4) outline.lineTo(x, curve(x, top));
  outline.lineTo(-halfLength(top), curve(-11, top));
  outline.closePath();
  return new ExtrudeGeometry(outline, {
    depth: 0.42,
    bevelSize: 0.07,
    bevelThickness: 0.07,
    bevelSegments: 2,
  });
}

function createWheel(rubber: Material, paint: Material, iron: Material): Group {
  const wheel = new Group();
  addPart(wheel, new TorusGeometry(4.95, 0.26, 14, 90), rubber, 0, 0, 0);
  addPart(wheel, new TorusGeometry(4.55, 0.24, 12, 90), paint, 0, 0, 0);
  addPart(wheel, new CylinderGeometry(0.62, 0.85, 1.5, 28), paint, 0, 0, 0).rotation.x =
    Math.PI / 2;
  addPart(wheel, new CylinderGeometry(0.42, 0.42, 1.8, 24), iron, 0, 0, 0).rotation.x = Math.PI / 2;
  for (let i = 0; i < SPOKES; i++) {
    const angle = (i * TAU) / SPOKES;
    const [x, y] = [Math.cos(angle) * 2.4, Math.sin(angle) * 2.4];
    const spoke = addPart(wheel, new CylinderGeometry(0.14, 0.22, 4.2, 10), paint, x, y, 0);
    spoke.rotation.z = angle - Math.PI / 2;
  }
  return wheel;
}

function createParcel(
  width: number,
  height: number,
  depth: number,
  paper: Material,
  { tape, label, ink }: Record<'tape' | 'label' | 'ink', Material>,
): Group {
  const parcel = new Group();
  const face = width / 2;
  addPart(parcel, createSoftBox(width, height, depth), paper, 0, 0, 0);
  addPart(parcel, new BoxGeometry(width + 0.03, height + 0.03, 0.6), tape, 0, 0, 0);
  const labelSize = new BoxGeometry(0.02, height * 0.42, depth * 0.3);
  addPart(parcel, labelSize, label, face + 0.02, 0.1, depth * 0.28);
  for (let line = 0; line < 5; line++) {
    const lineSize = new BoxGeometry(0.02, 0.08, depth * (line ? 0.22 : 0.12));
    const y = 0.1 + height * 0.14 - line * height * 0.065;
    addPart(parcel, lineSize, ink, face + 0.035, y, depth * 0.28);
  }
  return parcel;
}

/** A box with rounded edges. */
function createSoftBox(width: number, height: number, depth: number): BufferGeometry {
  const bevel = 0.12;
  const [x, y] = [width / 2 - bevel, height / 2 - bevel];
  const outline = new Shape();
  outline.moveTo(-x, -y);
  outline.lineTo(x, -y);
  outline.lineTo(x, y);
  outline.lineTo(-x, y);
  outline.closePath();
  const box = new ExtrudeGeometry(outline, {
    depth: depth - bevel * 2,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 3,
  });
  box.translate(0, 0, -depth / 2 + bevel);
  return box;
}
