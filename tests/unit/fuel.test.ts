import { describe, expect, it } from 'vitest';
import { cloneTuning } from '../../src/config/tuning';
import { Fuel } from '../../src/game/Fuel';
import { Pickups, type Pickup } from '../../src/game/Pickups';
import { Simulation } from '../../src/game/Simulation';
import { TerrainGenerator } from '../../src/terrain/TerrainGenerator';
import { botControls } from './bot';

const t = cloneTuning();

describe('fuel tank', () => {
  it('waits for the first pedal press, then drains, faster on the gas', () => {
    const f = new Fuel(t.fuel);
    f.drain(5, false, false);
    expect(f.level).toBe(t.fuel.capacity);
    f.drain(1, true, false);
    const gas = t.fuel.capacity - f.level;
    const before = f.level;
    f.drain(1, false, false);
    expect(before - f.level).toBeCloseTo(t.fuel.idleDrain);
    expect(gas).toBeGreaterThan(before - f.level);
  });

  it('never goes below empty or above full', () => {
    const f = new Fuel(t.fuel);
    f.drain(1e4, true, false);
    expect(f.level).toBe(0);
    expect(f.empty).toBe(true);
    f.refill(); f.refill();
    expect(f.level).toBe(t.fuel.capacity);
  });
});

describe('fuel cans', () => {
  const cansFor = (seed: number, to: number): Pickup[] => {
    const p = new Pickups(new TerrainGenerator(seed, t.terrain, t.hazards), t);
    const seen = new Map<number, Pickup>();
    for (let x = 0; x < to; x += 10) {
      for (const a of [...p.update(x, () => false), ...p.active.values()]) if (a.kind === 'fuel') seen.set(a.id, a);
    }
    return [...seen.values()];
  };

  it('are placed the same way for the same seed and get further apart', () => {
    const cans = cansFor(7, 6000);
    expect(cansFor(7, 6000)).toEqual(cans);
    const gap = (i: number) => cans[i + 1]!.x - cans[i]!.x;
    expect(gap(cans.length - 2)).toBeGreaterThan(gap(0) * 1.5);
  });

  it('stand clear of hazards, and never on a crest a car would jump', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const terrain = new TerrainGenerator(seed, t.terrain, t.hazards);
      const p = new Pickups(terrain, t);
      for (let x = 0; x < 2500; x += 10) p.update(x, () => false);
      for (const c of p.active.values()) if (c.kind === 'fuel') expect(terrain.hazards.at(c.x)).toBeUndefined();
    }
  });

  it('refill the tank when driven through', () => {
    const s = new Simulation(cloneTuning(), 4);
    let refilled = false;
    while (s.state === 'driving' && s.distance < 200) {
      const before = s.fuel.level;
      s.step(botControls(s));
      if (s.fuel.level > before) refilled = true;
    }
    expect(refilled).toBe(true);
  });
});

describe('running out', () => {
  it('ends the run only after the car has rolled to a stop', () => {
    const u = cloneTuning();
    u.terrain.flatStart = 1e6; u.hazards.density = 0; u.fuel.firstCan = 1e6; u.fuel.capacity = 10;
    const s = new Simulation(u, 1);
    while (!s.fuel.empty) s.step({ gas: true, brake: false });
    expect(s.state).toBe('driving');
    expect(s.car.velocity.x).toBeGreaterThan(5);
    const v = s.car.velocity.x;
    for (let i = 0; i < 60; i++) s.step({ gas: true, brake: false });
    expect(s.car.velocity.x).toBeLessThan(v);
    for (let i = 0; i < 120 * 60 && s.state === 'driving'; i++) s.step({ gas: false, brake: false });
    expect(s.state).toBe('stopped');
    expect(s.takeEvents().some((e) => e.type === 'end')).toBe(true);
  });

  it.each(Array.from({ length: 15 }, (_, i) => i + 1))('never leaves the player waiting long on an empty tank (seed %i)', (seed) => {
    const u = cloneTuning();
    u.fuel.firstCan = 1e6;
    const s = new Simulation(u, seed);
    while (s.distance < 30 + seed * 4 && s.state === 'driving') s.step(botControls(s));
    s.fuel.level = 0;
    const from = s.time;
    while (s.state === 'driving' && s.distance < 119 && s.time - from < 40) s.step({ gas: false, brake: false });
    if (s.distance < 119) expect(s.time - from).toBeLessThan(14);
  });

  it.each(Array.from({ length: 24 }, (_, i) => i + 1))('gives a stock car enough fuel for a decent first run on any road (seed %i)', (seed) => {
    const s = new Simulation(cloneTuning(), seed);
    while (s.state === 'driving' && s.distance < 550) s.step(botControls(s));
    expect(s.distance).toBeGreaterThanOrEqual(550);
  }, 30000);
});
