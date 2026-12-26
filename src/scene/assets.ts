import { ClampToEdgeWrapping, LinearFilter, RepeatWrapping, Texture, type IUniform } from 'three';
import cageUrl from '../assets/horse/cage.bin?url';
import rawUrl from '../assets/horse/raw.bin?url';
import shadeUrl from '../assets/horse/shade.bin?url';
import trianglesUrl from '../assets/horse/triangles.bin?url';
import hallUrl from '../assets/light/hall.bin?url';
import streetUrl from '../assets/light/street.bin?url';
import sunsetUrl from '../assets/light/sunset.bin?url';
import bodyUrl from '../assets/textures/body.webp';
import contactUrl from '../assets/textures/contact.webp';
import dappleUrl from '../assets/textures/dapple.webp';
import furUrl from '../assets/textures/fur.webp';
import moonUrl from '../assets/textures/moon.webp';
import roadUrl from '../assets/textures/road.webp';
import rockUrl from '../assets/textures/rock.webp';
import sandUrl from '../assets/textures/sand.webp';
import soilUrl from '../assets/textures/soil.webp';
import tackUrl from '../assets/textures/tack.webp';
import waterUrl from '../assets/textures/water.webp';
import woodUrl from '../assets/textures/wood.webp';

/** Maps painted for one place on the horse or under it. These must not repeat. */
const placedMaps = { body: bodyUrl, tack: tackUrl, contact: contactUrl };
/** Tiles that cover any surface. */
const tiledMaps = {
  dapple: dappleUrl,
  fur: furUrl,
  moon: moonUrl,
  road: roadUrl,
  rock: rockUrl,
  sand: sandUrl,
  soil: soilUrl,
  water: waterUrl,
  wood: woodUrl,
};

export type TiledMap = keyof typeof tiledMaps;
export type SurfaceMaps = Record<keyof typeof placedMaps | TiledMap, IUniform<Texture>>;

export interface HorseData {
  /** Every pose of the coarse cage, in hundredths of a unit: x, y, z per point. */
  cage: Int16Array;
  /** The same poses before the cage was adjusted for smoothing. Used for the cut crystal horse. */
  raw: Int16Array;
  triangles: Uint16Array;
  /** How open to the light each point is, per pose, 0 to 255. */
  shade: Uint8Array;
}

export interface SceneAssets {
  maps: SurfaceMaps;
  horse: HorseData;
  /** Photographed light, as RGBE pixels. */
  light: { sunset: Uint8Array; hall: Uint8Array; street: Uint8Array };
}

export async function loadAssets(signal: AbortSignal): Promise<SceneAssets> {
  const [placed, tiled, cage, raw, triangles, shade, sunset, hall, street] = await Promise.all([
    loadMaps(placedMaps, false),
    loadMaps(tiledMaps, true),
    ...[cageUrl, rawUrl, trianglesUrl, shadeUrl, sunsetUrl, hallUrl, streetUrl].map((url) =>
      loadBuffer(url, signal),
    ),
  ]);
  return {
    maps: { ...placed, ...tiled },
    horse: {
      cage: new Int16Array(cage),
      raw: new Int16Array(raw),
      triangles: new Uint16Array(triangles),
      shade: new Uint8Array(shade),
    },
    light: {
      sunset: new Uint8Array(sunset),
      hall: new Uint8Array(hall),
      street: new Uint8Array(street),
    },
  };
}

async function loadBuffer(url: string, signal: AbortSignal): Promise<ArrayBuffer> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Could not load ${url}: ${response.status}`);
  return response.arrayBuffer();
}

async function loadMaps<Name extends string>(urls: Record<Name, string>, repeats: boolean) {
  const names = Object.keys(urls) as Name[];
  const entries = await Promise.all(
    names.map(async (name) => [name, { value: await loadMap(urls[name], repeats) }] as const),
  );
  const maps = Object.fromEntries(entries) as Record<Name, IUniform<Texture>>;
  if ('contact' in maps) {
    // Poses are stacked in this map, so smaller copies would blend one pose into the next.
    const contact = maps['contact' as Name].value;
    contact.generateMipmaps = false;
    contact.minFilter = LinearFilter;
  }
  return maps;
}

async function loadMap(url: string, repeats: boolean): Promise<Texture> {
  const image = new Image();
  image.src = url;
  await image.decode();
  const texture = new Texture(image);
  texture.flipY = false;
  texture.anisotropy = 8;
  texture.wrapS = texture.wrapT = repeats ? RepeatWrapping : ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return texture;
}
