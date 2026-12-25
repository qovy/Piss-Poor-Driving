import { expect, it } from 'vitest';
import { expectDrivable } from './fairness';

it.each([1, 2, 3, 4, 5, 6])('seed %i can be driven for 1 km by a careful player', (seed) => {
  expect(expectDrivable(seed, 1000)).toBe('ok');
}, 30000);
