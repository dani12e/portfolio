import {
  Color,
  DataTexture,
  EquirectangularReflectionMapping,
  FloatType,
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  PMREMGenerator,
  RGBAFormat,
  Scene,
  type Texture,
  type WebGLRenderer,
} from 'three';
import type { SceneAssets } from './assets';

/** The light around the horse: one studio, and three real places. */
export type Environments = Record<'studio' | 'sunset' | 'hall' | 'street', Texture>;

export function createEnvironments(
  renderer: WebGLRenderer,
  light: SceneAssets['light'],
): Environments {
  const generator = new PMREMGenerator(renderer);
  const fromProbe = (pixels: Uint8Array, width: number, turn: number, brightest: number) => {
    const probe = decodeProbe(pixels, width, turn, brightest);
    const { texture } = generator.fromEquirectangular(probe);
    probe.dispose();
    return texture;
  };
  const environments = {
    studio: generator.fromScene(createStudio(), 0.015).texture,
    sunset: fromProbe(light.sunset, 256, 0.12, 60),
    hall: fromProbe(light.hall, 512, 0.3, 40),
    street: fromProbe(light.street, 256, 0.55, 40),
  };
  generator.dispose();
  return environments;
}

/** Soft boxes around the horse, as a photographer would place them. */
function createStudio(): Scene {
  const studio = new Scene();
  studio.background = new Color(0x1c1d20);
  const addLight = (
    brightness: number,
    [x, y, z]: [number, number, number],
    [width, height]: [number, number],
  ) => {
    const light = new Mesh(
      new PlaneGeometry(width, height),
      new MeshBasicMaterial({ color: new Color(brightness, brightness, brightness), side: 2 }),
    );
    light.position.set(x, y, z);
    light.lookAt(0, 0, 0);
    studio.add(light);
  };
  addLight(9, [-1, 9, 1], [13, 3]);
  addLight(6, [-9, 3, 4], [2.2, 9]);
  addLight(7, [9, 3, -4], [1.6, 10]);
  addLight(0.55, [0, -9, 0], [26, 26]);
  addLight(1.1, [0, 2, 13], [12, 5]);
  addLight(2.5, [3, 4, -11], [12, 3]);
  return studio;
}

/** Unpacks RGBE pixels, turned so that the light comes from the right side. */
function decodeProbe(pixels: Uint8Array, width: number, turn: number, brightest: number) {
  const height = width / 2;
  const shift = Math.round(turn * width);
  const data = new Float32Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const from = (y * width + ((x + shift) % width)) * 4;
      const to = (y * width + x) * 4;
      const exponent = 2 ** (pixels[from + 3] - 128) / 255;
      for (let channel = 0; channel < 3; channel++) {
        data[to + channel] = Math.min(brightest, pixels[from + channel] * exponent);
      }
      data[to + 3] = 1;
    }
  }
  const texture = new DataTexture(data, width, height, RGBAFormat, FloatType);
  texture.mapping = EquirectangularReflectionMapping;
  texture.flipY = true;
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
