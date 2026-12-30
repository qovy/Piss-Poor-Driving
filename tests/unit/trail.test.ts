import { expect, test } from 'vitest';
import { DEFAULT_TUNING } from '../../src/config/tuning';
import { Trail } from '../../src/game/Trail';

const cfg = DEFAULT_TUNING.ghost;

test('a trail plays back what it was told, and ends when the run did', () => {
  const t = new Trail(cfg), out = { x: 0, y: 0, angle: 0 };
  for (let s = 0; s <= 3; s += 1 / 60) t.note(s, { x: s * 10, y: 2, angle: s / 10 });
  expect(t.at(1.55, out)).toBe(true);
  expect(out.x).toBeCloseTo(15.5, 0);
  expect(out.y).toBe(2);
  expect(out.angle).toBeCloseTo(0.155, 1);
  expect(t.at(60, out)).toBe(false);
});

test('a slow frame leaves no hole, and a long run stops growing', () => {
  const t = new Trail(cfg);
  t.note(1, { x: 1, y: 1, angle: 0 });
  expect(t.length).toBe(Math.floor(1 / cfg.every) + 1);
  t.note(1e6, { x: 1, y: 1, angle: 0 });
  expect(t.length).toBe(cfg.most);
});
