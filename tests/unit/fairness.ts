import { cloneTuning } from '../../src/config/tuning';
import { Simulation } from '../../src/game/Simulation';
import { botControls } from './bot';

/** Easing off above this speed stands in for a cautious player. */
export const CAUTIOUS = 14;

/** Drives a stock car with the bot. Returns 'ok' or what went wrong. */
export function expectDrivable(seed: number, metres: number, cruise = Infinity): string {
  const t = cloneTuning();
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
