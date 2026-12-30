import { describe, expect, it } from 'vitest';
import { DEFAULT_TUNING, cloneTuning, type CarId, type GizmoId, type MapId } from '../../src/config/tuning';
import { applyGizmos, gizmoWorth, levelOf, type GizmoLevels } from '../../src/game/Gizmos';
import { Simulation } from '../../src/game/Simulation';
import { applyLoadout } from '../../src/game/Upgrades';
import { noUpgrades } from '../../src/save/SaveStore';
import { botControls } from './bot';

const OFF = { gas: false, brake: false }, GAS = { gas: true, brake: false };
function sim(gizmos: GizmoLevels, { car = 'banger', map = 'country', seed = 3, flat = false }: { car?: CarId; map?: MapId; seed?: number; flat?: boolean } = {}): Simulation {
  const t = applyLoadout(DEFAULT_TUNING, noUpgrades(), cloneTuning(), car, map);
  t.fuel.capacity = 1e9;
  if (flat) { t.terrain.flatStart = 1e6; t.hazards.density = 0; }
  applyGizmos(gizmos, t);
  return new Simulation(t, seed, undefined, null, gizmos);
}
const run = (s: Simulation, seconds: number, c: Parameters<Simulation['step']>[0] = OFF, each = () => {}) => { for (let i = 0; i < seconds * 120; i++) { s.step(c); each(); } };
const throwUp = (s: Simulation, x: number, y: number) => s.car.forEachBody(({ body }) => body.setLinearVelocity({ x, y }));

describe('gadgets', () => {
  it('get better with every level, and levels need more and more copies', () => {
    expect([0, 1, 2, 3, 4, 7, 11, 50].map(levelOf)).toEqual([0, 1, 2, 2, 3, 4, 5, 5]);
    expect(gizmoWorth('mattress', 5)).toBeLessThan(gizmoWorth('mattress', 1));
    expect(gizmoWorth('goose', 5)).toBeGreaterThan(0);
  });

  it('change the numbers they say they do', () => {
    const t = cloneTuning();
    applyGizmos({ barrel: 1, sink: 1, piggy: 1 }, t);
    expect(t.fuel.capacity).toBeGreaterThan(DEFAULT_TUNING.fuel.capacity);
    expect(t.coins.value).toBeGreaterThan(DEFAULT_TUNING.coins.value);
    expect(t.chassis.comY).toBeLessThan(DEFAULT_TUNING.chassis.comY);
  });

  it('the glider carries a falling car further, and balloons make it lighter', () => {
    const jump = (g: GizmoLevels) => { const s = sim(g, { flat: true }); run(s, 1); throwUp(s, 13, 8); const from = s.car.position.x; run(s, 0.2); while (s.car.airborne) s.step(OFF); return s.car.position.x - from; };
    const plain = jump({});
    expect(jump({ glider: 1 })).toBeGreaterThan(plain * 1.1);
    expect(jump({ glider: 5 })).toBeGreaterThan(jump({ glider: 1 }));
    expect(jump({ balloons: 3 })).toBeGreaterThan(plain * 1.05);
  });

  it('the mattress softens a long fall', () => {
    const land = (g: GizmoLevels) => { const s = sim(g, { flat: true }); run(s, 1); throwUp(s, 0, 14); let worst = 0; run(s, 4, OFF, () => { if (s.car.position.y < 1.4) worst = Math.max(worst, -s.car.velocity.y); }); return worst; };
    expect(land({ mattress: 1 })).toBeLessThan(land({}) * 0.75);
  });

  it('the ironing board presses the car down at speed', () => {
    const load = (g: GizmoLevels) => { const s = sim(g, { flat: true }); run(s, 5, GAS); return s.car.position.y; };
    expect(load({ board: 5 })).toBeLessThan(load({}));
  });

  it('the compass levels the car when the pedals are left alone, and not otherwise', () => {
    const tip = (g: GizmoLevels) => { const s = sim(g, { flat: true }); run(s, 1); throwUp(s, 0, 12); s.car.chassis.body.setAngularVelocity(1.2); run(s, 1.4); return Math.abs(s.car.angle); };
    expect(tip({ compass: 1 })).toBeLessThan(0.35);
    expect(tip({})).toBeGreaterThan(0.5);
  });

  it('the boing jumps once per press, from the road only, and needs a rest', () => {
    const s = sim({ boing: 1 }, { flat: true });
    run(s, 1);
    run(s, 0.3, { ...OFF, jump: true });
    expect(s.car.airborne).toBe(true);
    expect(s.takeEvents().filter((e) => e.type === 'gizmo')).toHaveLength(1);
    run(s, 1.5);
    run(s, 0.2, { ...OFF, jump: true });
    expect(s.car.airborne).toBe(false);
    run(s, 3); run(s, 0.3, { ...OFF, jump: true });
    expect(s.car.airborne).toBe(true);
    const none = sim({}, { flat: true });
    run(none, 1); run(none, 0.3, { ...OFF, jump: true });
    expect(none.car.airborne).toBe(false);
  });

  it('tricks fill the tank with the shaker, and a perfect landing pushes with the extinguisher', () => {
    const s = sim({ shaker: 1, extinguisher: 1 }, { flat: true });
    s.fuel.level = s.tuning.fuel.capacity / 2;
    run(s, 1); throwUp(s, 3, 6); run(s, 0.1); while (s.car.airborne) s.step(OFF);
    const v = s.car.velocity.x; run(s, 0.3);
    expect(s.fuel.share).toBeGreaterThan(0.53);
    expect(s.car.velocity.x).toBeGreaterThan(v + 1);
  });

  it('the goose lays coins by the metre', () => {
    const s = sim({ goose: 1 }, { flat: true });
    run(s, 8, GAS);
    const eggs = s.takeEvents().filter((e) => e.type === 'egg');
    expect(eggs.length).toBe(Math.floor(s.distance / 25));
    expect(s.coins).toBeGreaterThanOrEqual(eggs.length * s.tuning.coins.value);
  });

  it.each(['banger', 'evader', 'monster'] as const)('undo puts a wrecked %s back on its wheels, as often as it says', (car) => {
    const s = sim({ undo: 3 }, { car });
    let undone = 0;
    const flip = () => { s.car.place(s.car.position.x, s.car.position.y + 2, Math.PI); for (let i = 0; i < 1500; i++) { s.step(OFF); const news = s.takeEvents(); if (news.some((e) => e.type === 'gizmo')) { undone++; return; } if (s.state !== 'driving') return; } };
    for (let i = 0; i < 1500 && s.car.position.x < 25; i++) s.step(botControls(s));
    flip();
    expect([undone, s.state]).toEqual([1, 'driving']);
    expect(Math.cos(s.car.angle)).toBeGreaterThan(0.8);
    run(s, 2);
    expect(s.state).toBe('driving');
    flip(); run(s, 2);
    expect([undone, s.state]).toEqual([2, 'driving']);
    flip(); run(s, 1);
    expect(s.state).toBe('crashed');
  });

  // Every gadget at its best, in threes that go together.
  const sets: GizmoId[][] = [['sink', 'compass', 'undo'], ['glider', 'mattress', 'extinguisher'], ['board', 'balloons', 'goose']];
  it.each(sets)('holding the gas still fails with %s, %s and %s', (...ids) => {
    const g = Object.fromEntries(ids.map((id) => [id, 5]));
    for (const map of ['country', 'canyon'] as const) for (const seed of [1, 2, 3]) {
      const s = sim(g, { map, seed });
      while (s.state === 'driving' && s.time < 100 && s.distance < 1000) s.step(GAS);
      expect({ map, seed, far: s.distance < 1000 }).toEqual({ map, seed, far: true });
    }
  }, 30000);
  it.each(sets)('a careful driver gets through with %s, %s and %s', (...ids) => {
    const g = Object.fromEntries(ids.filter((id) => id !== 'undo').map((id) => [id, 5]));
    for (const map of ['country', 'rooftops', 'snow', 'funfair'] as const) for (const seed of [1, 2]) {
      const s = sim(g, { map, seed });
      while (s.state === 'driving' && s.time < 200 && s.distance < 700) s.step(botControls(s));
      expect({ map, seed, far: Math.min(700, Math.floor(s.distance)) }).toEqual({ map, seed, far: 700 });
    }
  }, 30000);
});
