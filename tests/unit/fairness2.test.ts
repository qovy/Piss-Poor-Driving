import { expect, it } from 'vitest';
import { expectDrivable } from './fairness';

it.each([7, 8, 9, 10, 11, 12])('seed %i can be driven for 1 km by a careful player', (seed) => {
  expect(expectDrivable(seed, 1000)).toBe('ok');
}, 30000);
