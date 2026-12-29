import { describe, expect, it } from 'vitest';
import { cloneTuning } from '../../src/config/tuning';
import { Pickups, type Pickup } from '../../src/game/Pickups';
import { Simulation } from '../../src/game/Simulation';
import { Stunts, type Stunt } from '../../src/game/Stunts';
import { TerrainGenerator } from '../../src/terrain/TerrainGenerator';
import { botControls } from './bot';

const t = cloneTuning();
const DT = 1 / 120;

describe('coins', () => {
  const coinsFor = (seed: number, to: number): Pickup[] => {
    const terrain = new TerrainGenerator(seed, t.terrain, t.hazards);
    const p = new Pickups(terrain, t);
    const seen = new Map<number, Pickup>();
    for (let x = 0; x < to; x += 10) for (const a of [...p.update(x, () => false), ...p.active.values()]) if (a.kind === 'coin') seen.set(a.id, a);
    for (const c of seen.values()) {
      const above = c.y - terrain.surfaceAt(c.x);
      expect(above).toBeGreaterThan(0.5);
      expect(above).toBeLessThan(3);
    }
    return [...seen.values()];
  };

  it('sit above the road, repeat per seed and gain value with distance', () => {
    const a = coinsFor(5, 3000);
    expect(a.length).toBeGreaterThan(200);
    expect(coinsFor(5, 3000)).toEqual(a);
    expect(a.at(-1)!.value).toBeGreaterThan(a[0]!.value);
  });

  it('are counted once each when collected', () => {
    const s = new Simulation(cloneTuning(), 4);
    let sum = 0;
    while (s.state === 'driving' && s.distance < 250) {
      s.step(botControls(s));
      for (const e of s.takeEvents()) {
        if (e.type === 'pickup') sum += e.pickup.value;
        if (e.type === 'stunt') sum += e.stunt.coins;
      }
    }
    expect(s.coins).toBeGreaterThan(50);
    expect(s.coins).toBe(sum);
  });
});

describe('stunt bonuses', () => {
  const jump = (stunts: Stunts, seconds: number, turns: number): void => {
    for (let i = 0; i < seconds / DT; i++) expect(stunts.step(DT, true, (turns * Math.PI * 2) / seconds)).toEqual([]);
  };
  /** Back wheel first, so only the trick itself is paid. */
  const land = (stunts: Stunts): Stunt[] => {
    const out: Stunt[] = [];
    for (let i = 0; i < 1 / DT; i++) out.push(...stunts.step(DT, false, 0, { rear: true, front: i * DT > 0.1, speed: 5, lift: 0, headroom: Infinity }));
    return out;
  };

  it('pays for flips in both directions, and more for doubles', () => {
    let s = new Stunts(t.stunts, t.charge);
    jump(s, 0.9, 1);
    expect(land(s)).toMatchObject([{ kind: 'flip', name: 'Backflip', coins: t.stunts.flipCoins }]);
    s = new Stunts(t.stunts, t.charge);
    jump(s, 0.9, -1);
    expect(land(s)).toMatchObject([{ name: 'Front flip', coins: t.stunts.flipCoins }]);
    s = new Stunts(t.stunts, t.charge);
    jump(s, 0.9, 2);
    expect(land(s)).toMatchObject([{ name: '2x backflip', coins: t.stunts.flipCoins * 3, amount: 2 }]);
  });

  it('forgives a slightly short flip but not half of one', () => {
    const s = new Stunts(t.stunts, t.charge);
    jump(s, 0.9, 0.9);
    expect(land(s)).toHaveLength(1);
    jump(s, 0.9, 0.6);
    expect(land(s)).toHaveLength(0);
  });

  it('pays for long air time once, and nothing for small hops', () => {
    const s = new Stunts(t.stunts, t.charge);
    jump(s, 2, 0);
    expect(land(s)).toMatchObject([{ name: '2.0s air', coins: 2 * t.stunts.airCoinsPerSecond }]);
    expect(land(s)).toEqual([]);
    jump(s, 0.5, 0);
    expect(land(s)).toEqual([]);
  });

  it('counts a real physical flip, and pays nothing if it ends on the head', () => {
    const flip = (turns: number): Simulation => {
      const u = cloneTuning();
      u.terrain.flatStart = 1e6; u.hazards.density = 0; u.coins.firstGroup = 1e6;
      const s = new Simulation(u, 1);
      for (let i = 0; i < 60; i++) s.step({ gas: false, brake: false });
      const c = s.car.position.clone();
      const w = -5;
      const time = (turns * Math.PI * 2) / 5;
      const up = (u.world.gravity * time) / 2;
      s.car.forEachBody((b) => {
        const p = b.body.getPosition();
        b.body.setLinearVelocity({ x: -w * (p.y - c.y), y: up + w * (p.x - c.x) });
        b.body.setAngularVelocity(w);
      });
      u.air.restDamping = u.chassis.angularDamping = 0;
      for (let i = 0; i < 120 * 6 && s.state === 'driving'; i++) s.step({ gas: false, brake: false });
      return s;
    };
    const clean = flip(1);
    expect(clean.state).toBe('driving');
    expect(clean.coins).toBeGreaterThanOrEqual(t.stunts.flipCoins);
    const bad = flip(0.5);
    expect(bad.state).toBe('crashed');
    expect(bad.coins).toBe(0);
  });
});
