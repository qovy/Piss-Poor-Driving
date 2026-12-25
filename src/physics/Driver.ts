import { Box, Circle, RevoluteJoint, Vec2, type Body, type World } from 'planck';
import type { Tuning } from '../config/tuning';
import { TrackedBody } from './TrackedBody';

export const HEAD = 'head';

/** Seated driver: a springy torso and a bobbing head that can hit the ground. */
export class Driver {
  readonly torso: TrackedBody;
  readonly head: TrackedBody;
  private readonly hip: RevoluteJoint;
  private readonly neck: RevoluteJoint;
  limp = false;

  constructor(world: World, private readonly chassis: Body, private readonly cfg: Tuning['driver'], group: number) {
    const seat = chassis.getWorldPoint(new Vec2(cfg.seatX, cfg.seatY));
    const half = cfg.torsoLength / 2;
    const torso = world.createBody({ type: 'dynamic', position: new Vec2(seat.x, seat.y + half) });
    torso.createFixture({
      shape: new Box(0.17, half), density: cfg.torsoMass / (0.34 * cfg.torsoLength),
      friction: 0.6, restitution: 0.2, filterGroupIndex: group,
    });
    const neckY = seat.y + cfg.torsoLength;
    const head = world.createBody({
      type: 'dynamic', position: new Vec2(seat.x, neckY + cfg.neckLength), bullet: true, userData: HEAD,
    });
    const r = cfg.headRadius;
    head.createFixture({
      shape: new Circle(r), density: cfg.headMass / (Math.PI * r * r),
      friction: 0.5, restitution: 0.35, filterGroupIndex: group,
    });
    this.hip = world.createJoint(new RevoluteJoint(
      { enableLimit: true, lowerAngle: -cfg.leanLimit, upperAngle: cfg.leanLimit }, chassis, torso, seat))!;
    this.neck = world.createJoint(new RevoluteJoint(
      { enableLimit: true, lowerAngle: -cfg.neckLimit, upperAngle: cfg.neckLimit }, torso, head, new Vec2(seat.x, neckY)))!;
    this.torso = new TrackedBody(torso);
    this.head = new TrackedBody(head);
  }

  step(): void {
    if (this.limp) return;
    const c = this.cfg;
    spring(this.hip, this.chassis, this.torso.body, c.leanStiffness, c.leanDamping);
    spring(this.neck, this.torso.body, this.head.body, c.neckStiffness, c.neckDamping);
  }

  /** Every muscle gives up at once. */
  goLimp(): void {
    if (this.limp) return;
    this.limp = true;
    this.hip.setLimits(-1.9, 1.9);
    this.neck.setLimits(-1.3, 1.3);
  }
}

function spring(j: RevoluteJoint, a: Body, b: Body, k: number, d: number): void {
  const t = -k * j.getJointAngle() - d * j.getJointSpeed();
  b.applyTorque(t, true);
  a.applyTorque(-t, true);
}
