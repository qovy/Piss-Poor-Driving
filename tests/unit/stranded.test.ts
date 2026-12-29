import { expect, it } from 'vitest';
import { cloneTuning } from '../../src/config/tuning';
import { Simulation } from '../../src/game/Simulation';

it('a car lying helpless on its back is wrecked, not left until the fuel runs out', () => {
  let found = 0;
  // Roads and starting moments that throw a floored car onto its back, side or tail.
  for (const [seed, wait] of [[132, 60], [216, 60], [227, 84], [284, 84], [366, 60]] as const) {
    const t = cloneTuning();
    t.fuel.capacity = 1e4;
    // Weaker air control than the game has now, because that is what lands it just so.
    Object.assign(t.air, { tiltTorque: 340, groundTiltShare: 0.5, maxSpin: 3.8, restDamping: 1.1, blendTime: 0.25 });
    const s = new Simulation(t, seed);
    for (let i = 0; i < wait; i++) s.step({ gas: false, brake: false });
    let still = 0, worst = 0;
    while (s.state === 'driving' && s.time < 60) {
      s.step({ gas: true, brake: false });
      still = s.car.velocity.length() < 0.4 && Math.cos(s.car.angle) < 0.5 ? still + 1 / 120 : 0;
      worst = Math.max(worst, still);
    }
    if (worst > 1.9) { found++; expect(s.state).toBe('crashed'); }
    expect(worst).toBeLessThan(2.5);
  }
  expect(found).toBeGreaterThan(0);
}, 30000);

it('a car waiting on its wheels is never wrecked', () => {
  const s = new Simulation(cloneTuning(), 3);
  for (let i = 0; i < 120 * 10; i++) s.step({ gas: false, brake: false });
  expect(s.state).toBe('driving');
});
