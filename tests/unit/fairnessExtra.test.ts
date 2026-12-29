import { expect, it } from 'vitest';
import { cautious, expectDrivable, survivesFlatStart } from './fairness';

const seeds = [1, 2, 3];
const maps = ['canyon', 'bog', 'aurora'] as const;
const cars = ['banger', 'truck', 'van', 'bubble', 'frank', 'skipper', 'mortgage', 'flightrisk', 'hotrod', 'jet', 'monster', 'armoured', 'rocket', 'golden'] as const;

it.each(maps.flatMap((map) => cars.map((car) => [car, map] as const)))('a stock %s can be driven for 1 km on %s', (car, map) => {
  for (const seed of seeds) expect(`${seed} ${expectDrivable(seed, 1000, cautious(car, map), car, map)}`).toBe(`${seed} ok`);
}, 180000);

it.each(maps.flatMap((map) => cars.map((car) => [car, map] as const)))('flooring a %s on flat ground never flips it on %s', (car, map) => {
  expect(survivesFlatStart(car, map)).toBe('driving');
});
