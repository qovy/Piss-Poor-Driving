import { describe, expect, test } from 'vitest';
import { SPECTACLE } from '../../src/config/tuning';
import { fuss } from '../../src/ui/Crates';
import { bangAt, moment, type Grand } from '../../src/ui/Rift';

const KINDS: Grand[] = ['rare', 'epic', 'legendary'];

describe('the end of the world', () => {
  test('rarer things get a longer and bigger show', () => {
    const [rare, epic, legendary] = KINDS.map((k) => SPECTACLE[k]);
    for (const [a, b] of [[rare!, epic!], [epic!, legendary!]] as const) for (const k of ['size', 'bolts', 'shake', 'hero'] as const) expect(b[k]).toBeGreaterThan(a[k]);
    expect(bangAt(epic!)).toBeGreaterThan(bangAt(rare!));
    expect(bangAt(legendary!)).toBeLessThan(6); // Nobody waits longer than that for a goose.
  });
  test.each(KINDS)('%s starts from nothing, shuts the hole and bangs once', (kind) => {
    const s = SPECTACLE[kind], bang = bangAt(s);
    expect(moment(s, 0)).toMatchObject({ dark: 0, hole: 0, bolt: 0, core: 0, shake: 0 });
    let bangs = 0, was = -1;
    for (let t = 0; t < bang + 4; t += 0.01) {
      const m = moment(s, t);
      for (const v of Object.values(m)) expect(Number.isFinite(v)).toBe(true);
      expect(m.hole).toBeGreaterThanOrEqual(0);
      expect(m.shake).toBeLessThanOrEqual(1);
      if (was < 0 && m.blast >= 0) bangs++;
      was = m.blast;
    }
    // The bang is the only flash there is.
    expect(bangs).toBe(1);
    expect(moment(s, bang).hole).toBe(0);
    if (s.size) expect(moment(s, s.pull + s.hold).hole).toBeGreaterThan(s.size);
  });
  test('a car is worth more fuss than a gadget, up to a point', () => {
    expect(fuss({ kind: 'car', id: 'trolley', rarity: 'common' } as never)).toBe(1);
    expect(fuss({ kind: 'gizmo', id: 'sink', rarity: 'common' } as never)).toBe(0);
    expect(fuss({ kind: 'car', id: 'golden', rarity: 'legendary' } as never)).toBe(3);
  });
});
