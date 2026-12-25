import { expect, it } from 'vitest';
import { LinePicker, ONE_LINERS, type LineKind } from '../../src/ui/oneLiners';

it('never repeats a line back to back, and can reach every line', () => {
  for (const kind of Object.keys(ONE_LINERS) as LineKind[]) {
    const p = new LinePicker();
    const seen = new Set<string>();
    let last = '';
    for (let i = 0; i < 2000; i++) {
      const line = p.pick(kind);
      expect(line).not.toBe(last);
      seen.add(last = line);
    }
    expect(seen.size).toBe(ONE_LINERS[kind].length);
  }
});

it('has no duplicate lines and keeps them short enough for a phone', () => {
  const all = Object.values(ONE_LINERS).flat();
  expect(new Set(all).size).toBe(all.length);
  for (const l of all) expect(l.length).toBeLessThan(56);
});
