import type { Simulation } from '../../src/game/Simulation';
import type { Controls } from '../../src/physics/Car';
import type { HazardKind } from '../../src/terrain/hazards';

/** Smallest signed difference between two angles. */
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Speeds in m/s a sensible person would take each hazard at, in normal gravity. */
const SPEED: Record<HazardKind, number> = { whoops: 4.2, ditch: 5, kicker: 7, steps: 6, bridge: 7, seesaw: 3.5, logs: 6, crates: 8, rocks: 4.5 };
const BRAKING = 3;

/** A careful driver: slows for hazards, levels the car in the air and eases off on wheelies. */
export function botControls(sim: Simulation, cruise = Infinity): Controls {
  const { car, terrain } = sim;
  const p = car.position, v = car.velocity;
  if (car.airborne) {
    const want = Math.atan(terrain.slopeAt(p.x + v.x * 0.35));
    const err = wrap(want - car.angle) - car.chassis.body.getAngularVelocity() * 0.35;
    return { gas: err > 0.12, brake: err < -0.12 };
  }
  const calm = Math.sqrt(sim.tuning.world.gravity / 12);
  let limit = cruise;
  for (const h of terrain.hazards.between(p.x - 1, p.x + 30)) limit = Math.min(limit, Math.sqrt((SPEED[h.kind] * calm) ** 2 + 2 * BRAKING * calm * Math.max(0, h.from - p.x)));
  // Tilt compared with the road under both wheels, not one bump.
  const lift = wrap(car.angle - Math.atan2(terrain.surfaceAt(p.x + 1) - terrain.surfaceAt(p.x - 1), 2));
  return { gas: lift < 0.4 && v.x < limit, brake: lift > 0.7 || (v.x > limit + 1.5 && lift > -0.3) };
}
