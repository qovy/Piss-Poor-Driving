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
/** Rocks the car by pressing whichever pedal pushes the way it is already going. */
function run(s: Simulation, seconds: number, rock = false, until = () => false): GameEvent[] {
  const events: GameEvent[] = [];
  for (let i = 0; i < seconds * 120 && s.state === 'driving' && !until(); i++) {
    const forward = s.car.chassis.body.getAngularVelocity() >= 0;
    s.step({ gas: rock && forward, brake: rock && !forward }); events.push(...s.takeEvents());
  }
  return events;
}

describe('the roof', () => {
  it('belongs to the Tax Evader only', () => {
    expect(DEFAULT_TUNING.chassis.open).toEqual([]);
    expect(dropped('banger', 0).car.roof).toBe('none');
    expect(dropped('evader', 0).car.roof).toBe('on');
  });

  it('stays on through an ordinary landing', () => {
    const s = dropped('evader', 0);
    run(s, 3);
    expect(s.car.roof).toBe('on');
    expect(s.state).toBe('driving');
  });

  it('takes a landing that would wreck any other car', () => {
    const open = dropped('roadster', Math.PI);
    run(open, 1);
    expect(open.state).toBe('crashed');
    const s = dropped('evader', Math.PI);
    run(s, 1);
    expect(s.state).toBe('driving');
    expect(s.car.roof).toBe('bent');
    expect(s.car.lostRoof).toBeNull();
  });

  it('falls off once the car has rolled back onto its wheels, and the run goes on', () => {
    const s = dropped('evader', Math.PI);
    const events = run(s, 6, true, () => s.car.lostRoof !== null);
    expect(events.map((e) => e.type)).toEqual(['roof']); // No flip bonus for lying down.
    expect(s.car.roof).toBe('none');
    run(s, 2);
    expect(s.state).toBe('driving');
    expect(Math.cos(s.car.angle)).toBeGreaterThan(0.8);
    expect(s.car.chassis.body.getMass()).toBeCloseTo(s.tuning.chassis.mass);
  });

  it('saves the driver once: without it, the next landing upside down is the last', () => {
    const s = dropped('evader', Math.PI);
    run(s, 6, true, () => s.car.lostRoof !== null);
    expect(s.car.lostRoof).not.toBeNull();
    const c = s.car.position.clone();
    s.car.forEachBody(({ body }) => {
      const p = body.getPosition();
      body.setTransform({ x: 2 * c.x - p.x, y: 2 * c.y - p.y + 1.6 }, body.getAngle() + Math.PI);
      body.setLinearVelocity({ x: 0, y: 0 }); body.setAngularVelocity(0);
    });
    run(s, 2);
    expect(s.state).toBe('crashed');
  });

  it('is not somewhere to lie forever', () => {
    const s = dropped('evader', Math.PI);
    run(s, 10);
    expect(s.state).toBe('crashed');
  });
});
