import { describe, expect, it } from 'vitest';
import { CAR_IDS, DEFAULT_TUNING, MAP_IDS, cloneTuning, type CarId } from '../../src/config/tuning';
import { noUpgrades } from '../../src/save/SaveStore';
import { applyLoadout } from '../../src/game/Upgrades';
import { Simulation } from '../../src/game/Simulation';
import { cautious } from './fairness';
import { botControls } from './bot';

/** A car standing still on a flat, empty road. */
function parked(car: CarId): Simulation {
  const t = applyLoadout(DEFAULT_TUNING, noUpgrades(), cloneTuning(), car, 'country');
  t.terrain.flatStart = 1e6; t.hazards.density = 0; t.coins.firstGroup = 1e6; t.fuel.firstCan = 1e6;
  const s = new Simulation(t, 1);
  for (let i = 0; i < 120; i++) s.step({ gas: false, brake: false });
  return s;
}

describe.each(CAR_IDS)('picking things up with a %s', (id) => {
  const s = parked(id), { car, tuning: t } = s, p = car.position;
  const put = (kind: 'fuel' | 'coin', x: number, y: number) => {
    s.pickups.active.clear();
    s.pickups.active.set(1, { id: 1, kind, x, y, value: 5 });
    return s.pickups.update(p.x, (a, b, r) => car.touches(a, b, r)).length === 1;
  };
  const nose = Math.max(...t.chassis.outline.map(([x]) => x!)), front = Math.max(nose, t.wheels.frontX + t.wheels.radius);

  it('takes whatever overlaps the body or a wheel', () => {
    expect(put('coin', p.x, p.y)).toBe(true);
    const w = car.front.tracked.body.getPosition();
    expect(put('coin', w.x + t.wheels.radius + t.coins.radius * 0.9, w.y)).toBe(true);
    expect(put('fuel', w.x + t.wheels.radius + t.fuel.radius * 0.9, w.y)).toBe(true);
  });

  it('takes nothing it only passes near', () => {
    expect(put('coin', p.x + front + t.coins.radius + 0.1, p.y)).toBe(false);
    expect(put('fuel', p.x + front + t.fuel.radius + 0.1, p.y)).toBe(false);
    // Over a can, and under a coin.
    expect(put('fuel', p.x, p.y - 2)).toBe(false);
    expect(put('coin', p.x, p.y + 3)).toBe(false);
  });

  it('collects a can and every low coin by simply driving along', () => {
    s.pickups.active.clear();
    for (let i = 0; i < 8; i++) {
      const kind = i ? 'coin' : 'fuel', x = p.x + 5 + i * 2;
      s.pickups.active.set(i + 1, { id: i + 1, kind, x, y: s.terrain.surfaceAt(x) + (i ? t.coins.height : t.fuel.canHeight), value: 5 });
    }
    s.takeEvents();
    for (let i = 0; i < 120 * 6; i++) s.step({ gas: true, brake: false });
    expect(s.takeEvents().filter((e) => e.type === 'pickup')).toHaveLength(8);
  });
});

/** Cans have to be hit now, so check that sensible driving hits them on every road. */
it.each(MAP_IDS)('nobody runs dry early on %s when driving with care', (map) => {
  for (let seed = 1; seed <= 6; seed++) {
    const s = new Simulation(applyLoadout(DEFAULT_TUNING, noUpgrades(), cloneTuning(), 'banger', map), seed);
    const cruise = cautious('banger', map);
    while (s.state === 'driving' && s.distance < 450) s.step(botControls(s, cruise));
    expect(`${seed}: ${s.state} ${s.distance >= 450}`).toBe(`${seed}: driving true`);
  }
}, 30000);
