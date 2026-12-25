import { cloneTuning } from '../../src/config/tuning';
import { Simulation } from '../../src/game/Simulation';
import { botControls } from './bot';

/** Drives a stock car with the bot. Returns 'ok' or what went wrong. */
export function expectDrivable(seed: number, metres: number): string {
  const s = new Simulation(cloneTuning(), seed);
  const limit = 120 * 150;
  for (let i = 0; i < limit; i++) {
    s.step(botControls(s));
    if (s.state === 'crashed') return `crashed at ${s.distance.toFixed(0)} m`;
    if (s.distance >= metres) return 'ok';
  }
  return `stuck at ${s.distance.toFixed(0)} m`;
}
