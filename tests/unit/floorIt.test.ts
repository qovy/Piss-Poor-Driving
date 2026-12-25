import { expect, it } from 'vitest';
import { CAR_IDS, MAP_IDS } from '../../src/config/tuning';
import { floorIt } from './fairness';

const seeds = Array.from({ length: 12 }, (_, i) => i + 1);

it.each(MAP_IDS.flatMap((map) => CAR_IDS.map((car) => [car, map] as const)))('just holding the gas in a %s ends badly on %s', (car, map) => {
  const runs = seeds.map((s) => floorIt(s, car, map)).sort((a, b) => a - b);
  expect(runs[6]).toBeLessThan(250);
  expect(runs.at(-1)).toBeLessThan(700);
}, 60000);
