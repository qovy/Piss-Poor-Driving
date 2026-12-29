import { autopilot } from '../../src/game/autopilot';
import type { Simulation } from '../../src/game/Simulation';
import type { Controls } from '../../src/physics/Car';

/** A careful driver: slows for hazards, levels the car in the air and eases off on wheelies. */
export const botControls = (sim: Simulation, cruise = Infinity): Controls => autopilot(sim.car, sim.terrain, sim.tuning.world.gravity, cruise);
