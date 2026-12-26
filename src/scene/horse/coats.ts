/** The colours and markings of a real horse. */
export interface Coat {
  top: number;
  underside: number;
  /** Legs, muzzle and tail bone. */
  points: number;
  hoof: number;
  /** Strength of the dapples, the dark points and the flecks, 0 to 1. */
  dapple: number;
  pointing: number;
  flecks: number;
}

const coat = (
  top: number,
  underside: number,
  points: number,
  hoof: number,
  dapple: number,
  pointing: number,
  flecks = 0,
): Coat => ({ top, underside, points, hoof, dapple, pointing, flecks });

export const coats = {
  black: coat(0x17130f, 0x0c0a09, 0x070606, 0x1d1a17, 0.05, 0.8),
  bay: coat(0x8a4219, 0x4c200c, 0x0b0706, 0x2a2119, 0.2, 1),
  chestnut: coat(0xa04a1a, 0x6b2c10, 0x54220d, 0x4a3827, 0.15, 0.8),
  grey: coat(0xd9d5cd, 0xa8a49d, 0x3b3836, 0x37322d, 1, 0.72, 0.25),
  white: coat(0xf0ece4, 0xc9c3b8, 0x8f877e, 0x5a4f44, 0.35, 0.5),
  dark: coat(0x3b2114, 0x1d100a, 0x080605, 0x1f1915, 0.15, 1),
  palomino: coat(0xd69a48, 0xa8692a, 0xb98b52, 0x5a4632, 0.35, 0.5),
};

export type CoatName = keyof typeof coats;
