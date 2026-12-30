import { Vec2 } from 'planck';
import { GIZMOS, TUNING, type GizmoId, type Tuning } from '../config/tuning';
import type { Car, Controls } from '../physics/Car';
import type { TerrainGenerator } from '../terrain/TerrainGenerator';
import type { Stunt } from './Stunts';

/** Levels of the gadgets on the car. */
export type GizmoLevels = Partial<Record<GizmoId, number>>;

/** The level that many copies make, 0 for none. */
export const levelOf = (copies: number): number => TUNING.gizmos.copies.filter((n) => copies >= n).length;
export const gizmoWorth = (id: GizmoId, level: number): number => GIZMOS[id].base + GIZMOS[id].step * (level - 1);

/** The gadgets that only change numbers. Goes on top of the finished tuning of a run. */
export function applyGizmos(levels: GizmoLevels, out: Tuning): void {
  const worth = (id: GizmoId) => (levels[id] ? gizmoWorth(id, levels[id]) : 0);
  out.fuel.capacity *= 1 + worth('barrel');
  out.chassis.comY -= worth('sink');
  out.coins.value *= 1 + worth('piggy');
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** The gadgets that do something while driving. */
export class Gizmos {
  /** Crashes that can still be undone. */
  undos: number;
  /** Seconds until the next boing. */
  rest = 0;
  /** What is working right now, for whoever draws it. */
  gliding = false;
  bracing = false;
  boinged = 0;
  private safeFor = 0;
  /** Places the car was fine, the oldest first: when and where. */
  private readonly fine: Array<{ at: number; x: number }> = [{ at: -9, x: 0 }];
  private held = false;
  private eggs = 0;

  constructor(readonly levels: GizmoLevels, private readonly car: Car, private readonly terrain: TerrainGenerator, private readonly t: Tuning) { this.undos = Math.floor(this.worth('undo')); }

  worth(id: GizmoId): number { const level = this.levels[id]; return level ? gizmoWorth(id, level) : 0; }
  /** Metres from which coins come along. */
  get reach(): number { return this.worth('magnet'); }
  /** True just after an undo, when nothing counts as a crash. */
  get safe(): boolean { return this.safeFor > 0; }

  /** Call before each physics step while driving. Returns true when the car jumps. */
  step(dt: number, time: number, controls: Controls): boolean {
    const { car, t: { gizmos: g, world: { gravity } } } = this, v = car.velocity, p = car.position;
    this.safeFor = Math.max(0, this.safeFor - dt);
    this.rest = Math.max(0, this.rest - dt);
    this.boinged = Math.max(0, this.boinged - dt);
    const lift = (accel: number) => car.forEachBody(({ body }) => body.applyForceToCenter(new Vec2(0, accel * body.getMass()), true));
    const fast = Math.min(1, Math.abs(v.x) / g.fullSpeed), above = p.y - this.terrain.surfaceAt(p.x);
    const balloons = this.worth('balloons');
    if (balloons) lift(balloons * gravity);
    this.gliding = !!this.levels.glider && car.airTime > 0.15 && v.y < 0 && Math.cos(car.angle) > 0.4;
    if (this.gliding) lift(this.worth('glider') * gravity * fast);
    if (this.levels.board && car.rear.grounded && car.front.grounded) lift(-this.worth('board') * gravity * fast);
    this.bracing = !!this.levels.mattress && car.airborne && Math.cos(car.angle) > 0.3 && above < g.mattressFrom && this.fallTowardsRoad() > this.worth('mattress');
    if (this.bracing) lift(g.mattressBrake);
    if (this.levels.compass && car.airTime > 0.2 && !controls.gas && !controls.brake) {
      const { body } = car.chassis, off = wrap(Math.atan(this.terrain.slopeAt(p.x + v.x * 0.3)) - car.angle);
      body.applyTorque(this.worth('compass') * body.getInertia() * (off * g.compassPull - body.getAngularVelocity() * g.compassCalm), true);
    }
    const jump = !!controls.jump && !this.held && !!this.levels.boing && this.rest <= 0 && !car.airborne;
    this.held = !!controls.jump;
    if (jump) {
      this.rest = g.boingRest;
      this.boinged = 0.4;
      this.shove(0, this.worth('boing'));
    }
    if (!car.airborne && car.rear.grounded && car.front.grounded && !this.terrain.hazards.at(p.x) && Math.abs(wrap(car.angle - Math.atan(this.terrain.slopeAt(p.x)))) < 0.4 && time - this.fine.at(-1)!.at > 0.25) {
      this.fine.push({ at: time, x: p.x });
      if (this.fine.length > 40) this.fine.shift();
    }
    return jump;
  }

  /** Speed towards the road below, in m/s. */
  private fallTowardsRoad(): number { const v = this.car.velocity; return -(v.y - v.x * this.terrain.slopeAt(this.car.position.x)); }

  private shove(x: number, y: number): void { this.car.forEachBody(({ body }) => { const v = body.getLinearVelocity(); body.setLinearVelocity(new Vec2(v.x + x, v.y + y)); }); }

  /** A trick was landed. Returns the share of the tank it fills. */
  trick(stunt: Stunt): number {
    if (stunt.kind === 'perfect' && this.levels.extinguisher) this.car.kick(this.worth('extinguisher'));
    return this.worth('shaker');
  }

  /** Golden eggs laid by the time the car has come this far, since the last call. */
  lay(distance: number): number {
    if (!this.levels.goose) return 0;
    const all = Math.floor(distance / this.worth('goose')), fresh = all - this.eggs;
    this.eggs = all;
    return fresh;
  }

  /** The car has crashed. Puts it back where it was still fine, or returns false when that is used up. */
  undo(time: number): boolean {
    if (this.undos <= 0) return false;
    this.undos--;
    const { undoBack, undoSafe, undoDrop } = this.t.gizmos;
    const spot = this.fine.filter((f) => time - f.at >= undoBack).at(-1) ?? this.fine[0]!;
    this.fine.splice(1, Infinity);
    this.fine[0] = { at: -9, x: spot.x };
    this.safeFor = undoSafe;
    const { wheels: w } = this.t;
    this.car.place(spot.x, this.terrain.surfaceAt(spot.x) + (w.radius - w.y) * Math.hypot(1, this.terrain.slopeAt(spot.x)) + undoDrop, Math.atan(this.terrain.slopeAt(spot.x)));
    return true;
  }
}
