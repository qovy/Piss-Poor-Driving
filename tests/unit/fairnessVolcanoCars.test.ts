import { expect, it } from 'vitest';
import { CAR_IDS } from '../../src/config/tuning';
import { cautious, expectDrivable, survivesFlatStart } from './fairness';

const seeds = [1, 2, 3, 4, 5];

it.each(CAR_IDS)('a stock %s can be driven for 1 km on volcano', (car) => {
  for (const seed of seeds) expect(`${seed} ${expectDrivable(seed, 1000, cautious(car, 'volcano'), car, 'volcano')}`).toBe(`${seed} ok`);
}, 90000);

it.each(CAR_IDS)('flooring a %s on flat ground never flips it on volcano', (car) => {
  expect(survivesFlatStart(car, 'volcano')).toBe('driving');
});
