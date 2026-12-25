import { describe, expect, it } from 'vitest';
import { DEFAULT_TUNING, cloneTuning, type CarId } from '../../src/config/tuning';
import { Simulation, type GameEvent } from '../../src/game/Simulation';
import { applyLoadout } from '../../src/game/Upgrades';
import { noUpgrades } from '../../src/save/SaveStore';

/** A car on a flat, empty road, dropped at an angle (half a turn = on its roof). */
function dropped(car: CarId, angle: number): Simulation {
  const base = cloneTuning();
  base.terrain.flatStart = 1e6; base.hazards.density = 0; base.coins.firstGroup = 1e6;
  const s = new Simulation(applyLoadout(base, noUpgrades(), cloneTuning(), car), 1);
  const c = s.car.position.clone(), lift = 1.2;
  s.car.forEachBody(({ body }) => {
    const p = body.getPosition(), x = p.x - c.x, y = p.y - c.y;
    body.setTransform({ x: c.x + x * Math.cos(angle) - y * Math.sin(angle), y: c.y + lift + x * Math.sin(angle) + y * Math.cos(angle) }, angle);
  });
  return s;
}
function run(s: Simulation, seconds: number): GameEvent[] {
  const events: GameEvent[] = [];
  for (let i = 0; i < seconds * 120 && s.state === 'driving'; i++) { s.step({ gas: false, brake: false }); events.push(...s.takeEvents()); }
  return events;
}

describe('the roof', () => {
  it('belongs to the Tax Evader only', () => {
    expect(DEFAULT_TUNING.chassis.open).toEqual([]);
    expect(dropped('banger', 0).car.roof).toBe(false);
    expect(dropped('evader', 0).car.roof).toBe(true);
  });

  it('stays on through ordinary driving', () => {
    const s = dropped('evader', 0);
    run(s, 3);
    expect(s.car.roof).toBe(true);
    expect(s.car.lostRoof).toBeNull();
    expect(s.state).toBe('driving');
  });

  it('comes off in the wreck, and landing on it is a wreck', () => {
    for (const upsideDown of [Math.PI, Math.PI * 0.8, -Math.PI * 0.8]) {
      const s = dropped('evader', upsideDown);
      expect(run(s, 4).map((e) => e.type)).toEqual(['end']);
      expect(s.state).toBe('crashed');
      expect(s.car.roof).toBe(false);
      expect(s.car.lostRoof).not.toBeNull();
      expect(s.car.chassis.body.getMass()).toBeCloseTo(s.tuning.chassis.mass);
    }
  });
});
