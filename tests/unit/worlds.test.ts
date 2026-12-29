import { describe, expect, it } from 'vitest';
import { CARS, CAR_IDS, DEFAULT_TUNING, MAPS, cloneTuning, type CarId, type MapId } from '../../src/config/tuning';
import { Simulation } from '../../src/game/Simulation';
import { applyLoadout } from '../../src/game/Upgrades';
import { noBoosts, noUpgrades } from '../../src/save/SaveStore';
import { gapOf, loopAt, zoneOf, type Hazard, type HazardKind } from '../../src/terrain/hazards';
import { routes } from '../../src/terrain/routes';
import { botControls } from './bot';

const NEW = ['rooftops', 'seabed', 'kitchen', 'funfair'] as const;
const tuned = (map: MapId, car: CarId = 'banger') => { const t = applyLoadout(DEFAULT_TUNING, noUpgrades(), cloneTuning(), car, map); t.fuel.capacity = 1e9; return t; };

/** Drives with care until the car is inside the first of these, then hands over. */
function reach(map: MapId, kind: HazardKind, seed = 3): { s: Simulation; h: Hazard } {
  const s = new Simulation(tuned(map), seed), h = s.terrain.hazards.between(0, 1500).find((q) => q.kind === kind)!;
  while (s.state === 'driving' && s.car.position.x < h.from) s.step(botControls(s));
  expect(s.state).toBe('driving');
  return { s, h };
}
const until = (s: Simulation, done: () => boolean, seconds = 12) => { for (let i = 0; i < seconds * 120 && s.state === 'driving' && !done(); i++) s.step(botControls(s)); };

describe('the four new maps', () => {
  it('have nothing in common with the old ones: no crates, logs, rocks, bridges or seesaws', () => {
    for (const id of NEW) {
      const kinds = [...routes[id]!.obstacles, ...routes[id]!.sections.map((s) => s.kind)] as string[];
      for (const old of ['crates', 'logs', 'rocks', 'bridge', 'seesaw']) expect(kinds).not.toContain(old);
      expect(kinds.some((k) => ['gap', 'loop', 'spring', 'boost', 'vent', 'current', 'dominoes'].includes(k))).toBe(true);
    }
  });
  it('cost and pay more the further along they are', () => {
    const list = NEW.map((id) => [MAPS[id].price, tuned(id).coins.value] as const);
    for (let i = 1; i < list.length; i++) { expect(list[i]![0]).toBeGreaterThan(list[i - 1]![0]); expect(list[i]![1]).toBeGreaterThan(list[i - 1]![1]); }
  });

  it('a gap has no road in it, is jumped with care and swallows whoever stops', () => {
    const { s, h } = reach('rooftops', 'gap'), { from, to } = gapOf(h);
    expect(to - from).toBeGreaterThan(2);
    expect(s.terrain.heightAt((from + to) / 2)).toBeLessThan(s.terrain.heightAt(from - 1) - 5);
    until(s, () => s.car.position.x > h.to);
    expect(s.car.position.x).toBeGreaterThan(h.to);
    const slow = reach('rooftops', 'gap').s;
    for (let i = 0; i < 120 * 30 && slow.state === 'driving'; i++) slow.step({ gas: slow.car.velocity.x < 2, brake: false });
    expect(slow.state).toBe('crashed');
  });

  it('a loop is driven right round, upside down at the top, and paid for', () => {
    const { s, h } = reach('funfair', 'loop'), r = s.tuning.hazards.loopRadius, x = loopAt(h, s.tuning.hazards);
    let top = 0, upside = false; const seen: string[] = [];
    until(s, () => {
      top = Math.max(top, s.car.position.y - s.terrain.heightAt(x)); upside ||= Math.cos(s.car.chassis.body.getAngle()) < -0.9;
      seen.push(...s.takeEvents().flatMap((e) => (e.type === 'stunt' ? [e.stunt.kind] : [])));
      return s.car.position.x > h.to && seen.includes('loop');
    }, 20);
    expect(top).toBeGreaterThan(r * 1.4);
    expect(upside).toBe(true);
    expect(seen).toContain('loop');
  });

  it.each([['kitchen', 'spring'], ['seabed', 'vent']] as const)('on %s a %s lifts the car off the road', (map, kind) => {
    const { s, h } = reach(map, kind);
    let high = 0;
    until(s, () => { high = Math.max(high, s.car.position.y - s.terrain.surfaceAt(s.car.position.x)); return s.car.position.x > h.to; });
    expect(high).toBeGreaterThan(2);
    expect(s.state).toBe('driving');
  });

  it('a current carries a car that is only rolling', () => {
    const { s, h } = reach('seabed', 'current'), z = zoneOf(h, s.tuning.hazards);
    s.car.forEachBody(({ body }) => body.setLinearVelocity({ x: 3, y: 0 }));
    for (let i = 0; i < 120 * 12 && s.car.position.x < z.to; i++) s.step({ gas: false, brake: false });
    expect(s.car.velocity.x).toBeGreaterThan(3);
  });

  it('dominoes stand until they are driven into', () => {
    const { s, h } = reach('kitchen', 'dominoes'), mine = () => [...s.hazards.pieces].filter((p) => p.kind === 'domino' && p.hazard.id === h.id);
    expect(mine()).toHaveLength(h.count);
    expect(mine().every((p) => Math.abs(p.tracked.body.getAngle()) < 0.05)).toBe(true);
    until(s, () => s.car.position.x > h.to);
    expect(mine().length < h.count || mine().some((p) => Math.abs(p.tracked.body.getAngle()) > 0.8)).toBe(true);
  });
});

it('the best cars go up to a million coins, and each beats the one before', () => {
  const list = CAR_IDS.filter((id) => CARS[id].price >= CARS.flightrisk.price).sort((a, b) => CARS[a].price - CARS[b].price);
  expect(CARS[list.at(-1)!].price).toBe(1_000_000);
  expect(list.length).toBeGreaterThanOrEqual(7);
  const stats = list.map((id) => { const t = applyLoadout(DEFAULT_TUNING, noUpgrades(), cloneTuning(), id); return [t.engine.topSpeed, t.tyres.grip, t.fuel.capacity / t.fuel.gasDrain]; });
  for (let i = 1; i < stats.length; i++) for (let k = 0; k < 3; k++) expect(`${list[i]} ${k} ${stats[i]![k]! >= stats[i - 1]![k]!}`).toBe(`${list[i]} ${k} true`);
});

describe('nitro pushes the car itself', () => {
  const flying = (nitro: boolean) => {
    const t = tuned('country'); t.terrain.flatStart = 1e6; t.hazards.density = 0;
    const s = new Simulation(t, 1, { ...noBoosts(), nitro: 5 });
    for (let i = 0; i < 60; i++) s.step({ gas: false, brake: false });
    s.car.forEachBody(({ body }) => body.setLinearVelocity({ x: 6, y: 8 }));
    for (let i = 0; i < 12; i++) s.step({ gas: false, brake: false });
    const kick = s.car.velocity.x;
    s.step({ gas: false, brake: false, nitro });
    const after = s.car.velocity.x - kick;
    for (let i = 0; i < 60; i++) s.step({ gas: false, brake: false, nitro });
    return { kick: after, gained: s.car.velocity.x - kick, air: s.car.airborne };
  };
  it('kicks at once and keeps pushing with no wheel on the ground', () => {
    const on = flying(true), off = flying(false);
    expect(on.air).toBe(true);
    expect(on.kick).toBeGreaterThan(1.5);
    expect(on.gained).toBeGreaterThan(on.kick + 1.5);
    expect(Math.abs(off.gained)).toBeLessThan(0.5);
  });
});
