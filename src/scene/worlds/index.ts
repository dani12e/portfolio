import type { WorldName } from '../../data/portfolio';
import type { World, WorldKit } from '../worldKit';
import { createCrystal } from './crystal';
import { createDelivery } from './delivery';
import { createFarm } from './farm';
import { createGold } from './gold';
import { createHerd } from './herd';
import { createNight } from './night';
import { createSteel } from './steel';
import { createStudio } from './studio';

export const worldBuilders: Record<WorldName, (kit: WorldKit) => World> = {
  studio: createStudio,
  farm: createFarm,
  delivery: createDelivery,
  night: createNight,
  crystal: createCrystal,
  gold: createGold,
  steel: createSteel,
  herd: createHerd,
};
