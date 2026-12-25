import type { Simulation } from '../../src/game/Simulation';
import type { Controls } from '../../src/physics/Car';

/** Smallest signed difference between two angles. */
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** A plain, careful driver: levels the car in the air and eases off on wheelies. */
export function botControls(sim: Simulation): Controls {
  const { car, terrain } = sim;
  const p = car.position;
  const v = car.velocity;
  if (car.airborne) {
    const ahead = p.x + v.x * 0.35;
    const want = Math.atan(terrain.slopeAt(ahead));
    const err = wrap(want - car.angle) - car.chassis.body.getAngularVelocity() * 0.35;
    return { gas: err > 0.12, brake: err < -0.12 };
  }
  const lift = wrap(car.angle - Math.atan(terrain.slopeAt(p.x)));
  return { gas: lift < 0.45, brake: lift > 0.8 };
}
