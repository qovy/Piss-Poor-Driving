import { expect, it } from 'vitest';
import { CAUTIOUS, expectDrivable } from './fairness';

const seeds = Array.from({ length: 12 }, (_, i) => i + 13);

it.each(seeds)('seed %i can be driven for 1 km cautiously', (seed) => {
  expect(expectDrivable(seed, 1000, CAUTIOUS)).toBe('ok');
}, 30000);
