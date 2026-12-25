import { describe, expect, it } from 'vitest';
import { CAR_IDS, DEFAULT_TUNING, PARTS, cloneTuning, type CarId } from '../../src/config/tuning';
import { Simulation } from '../../src/game/Simulation';
import { applyLoadout } from '../../src/game/Upgrades';
import { noUpgrades } from '../../src/save/SaveStore';
import { floorIt } from './fairness';

function flat(car: CarId = 'banger'): Simulation {
  const base = cloneTuning();
  base.terrain.flatStart = 1e6; base.hazards.density = 0; base.coins.firstGroup = 1e6;
  return new Simulation(applyLoadout(base, noUpgrades(), cloneTuning(), car), 1);
}
const run = (s: Simulation, seconds: number, gas = false) => { for (let i = 0; i < seconds * 120; i++) s.step({ gas, brake: false }); };
const front = (s: Simulation) => s.car.parts.all[0]!;

describe('damage', () => {
  it('leaves a car alone on a flat road', () => {
    for (const car of CAR_IDS) {
      const s = flat(car);
      run(s, 6, true);
      expect(s.car.parts.all.every((p) => p.state === 'on' && p.wear === 0)).toBe(true);
      expect(s.car.parts.engine).toBe(0);
      expect(s.car.bodywork.version).toBe(0);
    }
  });

  it('works a bumper loose, lets it hang, then drops it on the road', () => {
    const s = flat(), p = front(s), { x, y } = p.spec;
    run(s, 0.5);
    s.car.parts.hit(x, y, DEFAULT_TUNING.damage.minHit + DEFAULT_TUNING.damage.looseAfter + 0.1);
    expect(p.state).toBe('loose');
    run(s, 1);
    expect(p.tracked!.body.getPosition().x - s.car.position.x).toBeLessThan(2.2);
    run(s, DEFAULT_TUNING.damage.hangTime);
    expect(p.state).toBe('off');
    run(s, 4, true);
    expect(p.tracked!.body.getPosition().y).toBeLessThan(0.6);
    expect(s.car.position.x - p.tracked!.body.getPosition().x).toBeGreaterThan(5);
    expect(s.state).toBe('driving');
  });

  it('spares what is far from the hit', () => {
    const s = flat();
    s.car.parts.hit(front(s).spec.x, front(s).spec.y, 6);
    expect(s.car.parts.all.map((p) => p.state)).toEqual(['loose', 'on', 'on']);
  });

  it('sheds everything in a wreck, and the engine smokes', () => {
    for (const car of CAR_IDS) {
      const s = flat(car);
      run(s, 0.2);
      s.car.wreck();
      expect(s.car.parts.all.map((p) => p.state)).toEqual(PARTS[car]!.map(() => 'off'));
      expect(s.car.parts.engine).toBeGreaterThan(DEFAULT_TUNING.damage.smokeFrom);
      run(s, 1);
    }
  });

  it('shows up in an ordinary bad run', () => {
    let hurt = 0;
    for (let seed = 1; seed <= 6; seed++) floorIt(seed, 'banger', 'country', (s) => { if (s.car.parts.all.some((p) => p.state !== 'on') || s.car.parts.engine > 0.2) hurt++; });
    expect(hurt).toBeGreaterThanOrEqual(4);
  });
});

describe('soft bodywork', () => {
  it('keeps its dents, up to a limit, and still weighs the same', () => {
    const s = flat('evader'), b = s.car.bodywork;
    run(s, 0.5);
    for (let i = 0; i < 20; i++) s.car.knocked(s.car.chassis.body.getWorldPoint({ x: 1.7, y: 0 }), { x: 1, y: 0 }, 3, true);
    run(s, 2);
    const nose = b.dented(1.7, 0, { x: 0, y: 0 });
    expect(nose.x).toBeLessThan(1.6);
    expect(1.7 - nose.x).toBeLessThanOrEqual(DEFAULT_TUNING.body.dentMax + 1e-6);
    expect(b.dented(-1.6, 0, { x: 0, y: 0 }).x).toBeCloseTo(-1.6, 2);
    expect(s.car.chassis.body.getMass()).toBeCloseTo(s.tuning.chassis.mass);
    expect(s.state).toBe('driving');
  });

  it('wobbles when shaken and settles again', () => {
    const s = flat(), at = () => { const p = s.car.bodywork.wobbled({ x: 0, y: 1 }); return Math.hypot(p.x, p.y - 1); };
    run(s, 2);
    const rest = at();
    s.car.chassis.body.setLinearVelocity({ x: 0, y: 5 });
    let most = 0;
    for (let i = 0; i < 60; i++) { s.step({ gas: false, brake: false }); most = Math.max(most, at()); }
    expect(most).toBeGreaterThan(0.02);
    expect(most).toBeLessThan(0.25);
    run(s, 4);
    expect(at()).toBeLessThan(0.02);
    expect(rest).toBeLessThan(0.02);
  });
});
