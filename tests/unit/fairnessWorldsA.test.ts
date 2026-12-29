import { expect, it } from 'vitest';
import { CAR_IDS } from '../../src/config/tuning';
import { cautious, expectDrivable, survivesFlatStart } from './fairness';

const seeds = [1, 2, 3, 4, 5];
const all = (['rooftops', 'kitchen'] as const).flatMap((map) => CAR_IDS.map((car) => [car, map] as const));

it.each(all)('a stock %s can be driven for 1 km on %s', (car, map) => {
  for (const seed of seeds) expect(`${seed} ${expectDrivable(seed, 1000, cautious(car, map), car, map)}`).toBe(`${seed} ok`);
}, 90000);

it.each(all)('flooring a %s on flat ground never flips it on %s', (car, map) => {
  expect(survivesFlatStart(car, map)).toBe('driving');
});
