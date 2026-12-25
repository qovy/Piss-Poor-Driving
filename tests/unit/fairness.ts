import { DEFAULT_TUNING, cloneTuning, type CarId, type MapId } from '../../src/config/tuning';
import { applyLoadout } from '../../src/game/Upgrades';
import { noUpgrades } from '../../src/save/SaveStore';
import { Simulation } from '../../src/game/Simulation';
import { botControls } from './bot';

/** Easing off above this speed stands in for a cautious player. */
export const CAUTIOUS = 14;

/** The same share of top speed for any car and map. */
export function cautious(car: CarId, map: MapId): number {
  const t = applyLoadout(DEFAULT_TUNING, noUpgrades(), cloneTuning(), car, map);
  return (CAUTIOUS / DEFAULT_TUNING.engine.topSpeed) * t.engine.topSpeed;
}

/** Drives a stock car with the bot. Returns 'ok' or what went wrong. */
export function expectDrivable(seed: number, metres: number, cruise = Infinity, car: CarId = 'banger', map: MapId = 'country'): string {
  const t = applyLoadout(DEFAULT_TUNING, noUpgrades(), cloneTuning(), car, map);
  t.fuel.capacity = 1e9; // Judges the road only; fuel.test.ts covers fuel.
  const s = new Simulation(t, seed);
  const limit = 120 * 150;
  for (let i = 0; i < limit; i++) {
    const c = botControls(s);
    if (!s.car.airborne && s.car.velocity.x > cruise) c.gas = false;
    s.step(c);
    if (s.state === 'crashed') return `crashed at ${s.distance.toFixed(0)} m`;
    if (s.distance >= metres) return 'ok';
  }
  return `stuck at ${s.distance.toFixed(0)} m`;
}

/** Full throttle then hard braking on the flat, with and without upgrades. */
export function survivesFlatStart(car: CarId, map: MapId): string {
  for (const level of [0, DEFAULT_TUNING.upgrades.maxLevel]) {
    const t = applyLoadout(DEFAULT_TUNING, { engine: level, suspension: level, tyres: level, tank: level }, cloneTuning(), car, map);
    t.terrain.flatStart = 1e6;
    const s = new Simulation(t, 1);
    for (let i = 0; i < 120 * 8; i++) s.step({ gas: true, brake: false });
    for (let i = 0; i < 120 * 8; i++) s.step({ gas: false, brake: s.car.velocity.x > 1 });
    if (s.state !== 'driving') return `level ${level} flipped at ${s.distance.toFixed(0)} m`;
  }
  return 'driving';
}
