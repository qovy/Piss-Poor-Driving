import type { Car, Controls } from '../physics/Car';
import type { HazardKind } from '../terrain/hazards';
import type { TerrainGenerator } from '../terrain/TerrainGenerator';

/** Smallest signed difference between two angles. */
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Speeds in m/s a sensible person would take each hazard at, in normal gravity. */
const SPEED: Record<HazardKind, number> = { whoops: 4.2, ditch: 5, kicker: 7, steps: 6, bridge: 7, seesaw: 3.5, logs: 6, crates: 8, rocks: 4.5, gap: 13, loop: 9, spring: 8, boost: 20, vent: 7, current: 10, dominoes: 7 };
const BRAKING = 3;

/**
 * Drives a car: slows for hazards, levels it in the air and eases off on wheelies.
 * `nerve` multiplies the speed it dares over hazards: 1 is careful, more is not.
 */
export function autopilot(car: Car, terrain: TerrainGenerator, gravity: number, cruise = Infinity, nerve = 1): Controls {
  const p = car.position, v = car.velocity;
  const here = terrain.hazards.at(p.x);
  // A loop only works flat out.
  if (here?.kind === 'loop' && p.x > here.from + 6 && p.x < here.to - 10 && (!car.airborne || p.y - terrain.heightAt(p.x) > 2)) return { gas: !car.airborne, brake: false };
  if (car.airborne) {
    const want = Math.atan(terrain.slopeAt(p.x + v.x * 0.35));
    const err = wrap(want - car.angle) - car.chassis.body.getAngularVelocity() * 0.35;
    return { gas: err > 0.12, brake: err < -0.12 };
  }
  const calm = Math.sqrt(gravity / 12);
  let limit = cruise;
  for (const h of terrain.hazards.between(p.x - 1, p.x + 30)) limit = Math.min(limit, Math.sqrt((SPEED[h.kind] * calm * nerve) ** 2 + 2 * BRAKING * calm * Math.max(0, h.from - p.x)));
  // Tilt compared with the road under both wheels, not one bump.
  const lift = wrap(car.angle - Math.atan2(terrain.surfaceAt(p.x + 1) - terrain.surfaceAt(p.x - 1), 2));
  return { gas: lift < 0.4 && v.x < limit, brake: lift > 0.7 || (v.x > limit + 1.5 && lift > -0.3) };
}
