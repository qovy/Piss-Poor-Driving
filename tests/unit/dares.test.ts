import { expect, it } from 'vitest';
import { DEFAULT_TUNING, cloneTuning } from '../../src/config/tuning';
import { applyTwist, dareFor, loan } from '../../src/game/Daily';
import { Simulation } from '../../src/game/Simulation';
import { applyLoadout } from '../../src/game/Upgrades';
import { botControls } from './bot';

const FIRST = 20817, cfg = DEFAULT_TUNING.dare;

it.each(Array.from({ length: 16 }, (_, i) => FIRST + i))('a careful driver wins a prize on day %i, with no gadgets', (day) => {
  const dare = dareFor(day), tuned = cloneTuning(DEFAULT_TUNING), { levels, boosts } = loan(dare, cfg);
  applyLoadout(DEFAULT_TUNING, levels, tuned, dare.car, dare.map);
  applyTwist(dare.twist, tuned, cfg);
  const s = new Simulation(tuned, dare.seed, boosts);
  while (s.state === 'driving' && s.time < 200 && s.distance <= cfg.at[0]!) s.step(botControls(s));
  expect({ day, far: s.distance > cfg.at[0]! }).toEqual({ day, far: true });
}, 30000);
