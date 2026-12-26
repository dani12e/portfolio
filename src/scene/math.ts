import { Vector3 } from 'three';

export const TAU = Math.PI * 2;

export const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value));
export const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;
/** Slow start, slow end, for 0 to 1. */
export const ease = (amount: number) => amount * amount * (3 - 2 * amount);
/** Keeps a value inside a window of `width` centred on zero, so passing scenery repeats. */
export const wrap = (value: number, width: number) =>
  (((value % width) + width) % width) - width / 2;
export const vec3 = (x: number, y: number, z: number) => new Vector3(x, y, z);

export type Random = () => number;

/** Random numbers that repeat, so the scene is composed the same way on every visit. */
export function createRandom(seed: number): Random {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}
