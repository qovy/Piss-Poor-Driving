import { describe, expect, it } from 'vitest';
import { DEFAULT_TUNING, cloneTuning } from '../../src/config/tuning';
import { Simulation } from '../../src/game/Simulation';
import { HAZARD_KINDS, HazardPlan } from '../../src/terrain/hazards';
import { botControls } from './bot';

const c = DEFAULT_TUNING.hazards;
const plan = (seed: number) => new HazardPlan(seed, c, DEFAULT_TUNING.terrain.sampleStep);

describe('hazard plan', () => {
  it('is the same for the same seed, whatever order it is read in', () => {
    const a = plan(5), b = plan(5);
    b.at(4000);
    expect(a.between(0, 3000)).toEqual(b.between(0, 3000));
    expect(plan(6).between(0, 3000)).not.toEqual(a.between(0, 3000));
  });

  it('never overlaps, and leaves the start clear', () => {
    for (let seed = 0; seed < 40; seed++) {
      const list = plan(seed).between(-20, 4000);
      expect(list[0]!.from).toBeGreaterThan(c.first - 1);
      for (let i = 1; i < list.length; i++) expect(list[i]!.from).toBeGreaterThan(list[i - 1]!.to + 2);
    }
  });

  it('shows every kind within the first 400 m, and never the same twice in a row', () => {
    for (let seed = 0; seed < 40; seed++) {
      const list = plan(seed).between(0, 3000);
      expect(new Set(list.filter((h) => h.from < 400).map((h) => h.kind)).size).toBe(HAZARD_KINDS.length);
      for (let i = 1; i < list.length; i++) expect(list[i]!.kind).not.toBe(list[i - 1]!.kind);
    }
  });

  it('gets busier with distance', () => {
    let near = 0, far = 0;
    for (let seed = 0; seed < 20; seed++) { near += plan(seed).between(0, 500).length; far += plan(seed).between(2000, 2500).length; }
    expect(far).toBeGreaterThan(near);
  });
});

describe('solid hazards', () => {
  it('come and go with the road, leaving nothing behind', () => {
    const s = new Simulation(cloneTuning(), 2);
    const bodies = new Set<number>();
    for (let x = 0; x < 3000; x += 12) { s.chunks.update(x); bodies.add(s.world.getBodyCount()); }
    expect(Math.max(...bodies)).toBeLessThan(140);
    s.chunks.update(1e5);
    for (const p of s.hazards.pieces) expect(p.hazard.to).toBeGreaterThan(1e5 - 100);
  });

  it('bridges hold every plank together under a car', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const t = cloneTuning(); t.fuel.capacity = 1e9;
      const s = new Simulation(t, seed);
      while (s.state === 'driving' && s.distance < 400 && s.time < 200) {
        s.step(botControls(s, 14));
        const planks = [...s.hazards.pieces].filter((p) => p.kind === 'plank' && p.width > 0);
        for (let i = 1; i < planks.length; i++) {
          if (planks[i]!.hazard !== planks[i - 1]!.hazard) continue;
          const a = planks[i - 1]!.tracked.body.getPosition(), b = planks[i]!.tracked.body.getPosition();
          expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(c.plankLength * 1.25);
        }
      }
    }
  }, 60000);

  it('crates smash when driven into', () => {
    const t = cloneTuning(); t.fuel.capacity = 1e9;
    const s = new Simulation(t, 1);
    const kinds: string[] = [];
    s.hazards.listen({ pieceAdded: () => {}, pieceRemoved: (p, smashed) => { if (smashed) kinds.push(p.kind); } });
    while (s.state === 'driving' && s.distance < 500 && s.time < 300) s.step(botControls(s, 14));
    expect(kinds).toContain('crate');
  }, 60000);
});
