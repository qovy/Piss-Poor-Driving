import { expect, it } from 'vitest';
import { expectDrivable } from './fairness';

const seeds = Array.from({ length: 12 }, (_, i) => i + 13);

it.each(seeds)('seed %i can be driven for 1 km at full speed', (seed) => {
  expect(expectDrivable(seed, 1000)).toBe('ok');
}, 30000);
