import { describe, expect, it } from 'vitest';
import { cloneTuning } from '../../src/config/tuning';
import { Boost } from '../../src/game/Boost';
import { medalPay, medalsFor } from '../../src/game/Medals';
import { Simulation } from '../../src/game/Simulation';
import { Stunts, type Pose, type Stunt } from '../../src/game/Stunts';

const t = cloneTuning(), DT = 1 / 120;
const FLAT: Pose = { rear: true, front: true, speed: 8, lift: 0, headroom: Infinity };
const run = (s: Stunts, seconds: number, air: boolean, spin = 0, pose: Partial<Pose> = {}): Stunt[] => {
  const out: Stunt[] = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) out.push(...s.step(DT, air, spin, { ...FLAT, ...pose }));
  return out;
};
const names = (all: Stunt[]) => all.map((s) => s.kind);

describe('tricks', () => {
  it('pays for landing on both wheels at once, but not for a hop or a lopsided landing', () => {
    const s = new Stunts(t.stunts, t.boost);
    run(s, 0.8, true);
    expect(names(run(s, 0.3, false))).toEqual(['perfect']);
    run(s, 0.3, true);
    expect(run(s, 0.3, false)).toEqual([]);
    run(s, 0.8, true);
    expect([...run(s, 0.1, false, 0, { front: false }), ...run(s, 0.3, false)]).toEqual([]);
  });

  it('pays for a wheelie once the front comes down, and only a proper one', () => {
    const s = new Stunts(t.stunts, t.boost), up = { front: false, lift: 0.4 };
    expect(run(s, 1.5, false, 0, up)).toEqual([]);
    const [paid] = run(s, 0.1, false);
    expect(paid).toMatchObject({ kind: 'wheelie', name: '1.5s wheelie' });
    run(s, 0.4, false, 0, up);
    expect(run(s, 0.1, false)).toEqual([]);
    // Standing still on the back bumper is not driving.
    run(s, 2, false, 0, { ...up, speed: 0 });
    expect(run(s, 0.1, false)).toEqual([]);
  });

  it('pays for nearly landing on the head', () => {
    const s = new Stunts(t.stunts, t.boost);
    run(s, 0.4, true, 0, { headroom: 0.2 });
    expect(names(run(s, 0.3, false))).toEqual(['close']);
    run(s, 0.4, true, 0, { headroom: 2 });
    expect(run(s, 0.3, false)).toEqual([]);
  });

  it('multiplies tricks in a row, up to a limit, and forgets them after a while', () => {
    const s = new Stunts(t.stunts, t.boost);
    const paid = Array.from({ length: t.stunts.comboMax + 2 }, () => { run(s, 0.8, true); return run(s, 0.3, false)[0]!; });
    expect(paid.map((p) => p.coins / t.stunts.perfectCoins)).toEqual([1, 2, 3, 4, 5, 5, 5]);
    expect(paid.at(-1)!.combo).toBe(t.stunts.comboMax + 2);
    run(s, t.stunts.comboTime + 0.1, false);
    expect(s.combo).toBe(0);
    run(s, 0.8, true);
    expect(run(s, 0.3, false)[0]!.coins).toBe(t.stunts.perfectCoins);
  });

  it('does not run out of time in the air', () => {
    const s = new Stunts(t.stunts, t.boost);
    run(s, 0.8, true); run(s, 0.3, false);
    run(s, t.stunts.comboTime + 1, true);
    expect(s.combo).toBe(1);
  });
});

describe('boost', () => {
  it('empties while held, never below zero, and needs a little to light', () => {
    const b = new Boost(t.boost);
    b.add(9);
    expect(b.level).toBe(1);
    let used = 0;
    while (b.step(DT, true)) used += DT;
    expect(used).toBeCloseTo(t.boost.seconds, 1);
    expect(b.level).toBe(0);
    b.add(t.boost.least / 2);
    expect(b.step(DT, true)).toBe(false);
    b.add(t.boost.least);
    expect(b.step(DT, true)).toBe(true);
    expect(b.step(DT, false)).toBe(false);
  });

  const flat = (boost: boolean) => {
    const u = cloneTuning();
    u.terrain.flatStart = 1e6; u.hazards.density = 0; u.boost.start = 1;
    const s = new Simulation(u, 1);
    for (let i = 0; i < 120 * 2; i++) s.step({ gas: true, brake: false, boost });
    return s;
  };
  it('makes the car faster, without flipping it on the flat', () => {
    const plain = flat(false), quick = flat(true);
    expect(quick.car.velocity.x).toBeGreaterThan(plain.car.velocity.x * 1.2);
    expect(quick.state).toBe('driving');
    expect(plain.boost.level).toBe(1);
  });

  it('is no use without fuel', () => {
    const u = cloneTuning();
    u.boost.start = 1;
    const s = new Simulation(u, 1);
    s.fuel.level = 0;
    s.step({ gas: false, brake: false, boost: true });
    expect(s.boost.active).toBe(false);
  });

  it('does not get a careless driver any further', () => {
    const far = Array.from({ length: 12 }, (_, i) => {
      const u = cloneTuning();
      u.fuel.capacity = 1e9;
      const s = new Simulation(u, i + 1);
      while (s.state === 'driving' && s.time < 120 && s.distance < 1000) s.step({ gas: true, brake: false, boost: true });
      return s.distance;
    }).sort((a, b) => a - b);
    expect(far[6]).toBeLessThan(250);
    expect(far.at(-1)).toBeLessThan(700);
  }, 60000);
});

it('gives medals by distance, worth more on maps that pay more', () => {
  const [a, b, c] = t.medals.at as [number, number, number];
  expect([0, a - 1, a, b, c, c * 9].map((m) => medalsFor(m, t.medals))).toEqual([0, 0, 1, 2, 3, 3]);
  expect(medalPay(0, t.medals, 1)).toBe(t.medals.pay[0]);
  expect(medalPay(2, t.medals, 2)).toBe(t.medals.pay[2]! * 2);
});
