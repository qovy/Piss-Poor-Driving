import { Box, Circle, RevoluteJoint, Vec2, type Body, type World } from 'planck';
import type { Tuning } from '../config/tuning';
import { TrackedBody } from './TrackedBody';

export const HEAD = 'head';

export type LimbKind = 'upperArm' | 'foreArm' | 'thigh' | 'shin' | 'helmet';
export interface Limb { kind: LimbKind; near: boolean; body: TrackedBody }

/**
 * Seated driver: a springy torso and a bobbing head that can hit the ground.
 * After a crash the seat lets go, arms and legs appear, and physics does the rest.
 */
export class Driver {
  readonly torso: TrackedBody;
  readonly head: TrackedBody;
  /** Empty until the driver goes limp. */
  readonly limbs: Limb[] = [];
  private readonly hip: RevoluteJoint;
  private readonly neck: RevoluteJoint;
  private readonly cfg: Tuning['driver'];
  limp = false;
  private gone = false;

  constructor(private readonly world: World, private readonly chassis: Body, private readonly t: Tuning, private readonly group: number) {
    const cfg = this.cfg = t.driver;
    const seat = chassis.getWorldPoint(new Vec2(cfg.seatX, cfg.seatY));
    const half = cfg.torsoLength / 2;
    const torso = world.createBody({ type: 'dynamic', position: new Vec2(seat.x, seat.y + half) });
    torso.createFixture({
      shape: new Box(0.17, half), density: cfg.torsoMass / (0.34 * cfg.torsoLength),
      friction: 0.6, restitution: 0.2, filterGroupIndex: group,
      filterMaskBits: 0, // Hits nothing while seated: in a low car it would drag on the road.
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
    if (this.limp || this.gone) return;
    const c = this.cfg;
    spring(this.hip, this.chassis, this.torso.body, c.leanStiffness, c.leanDamping);
    spring(this.neck, this.torso.body, this.head.body, c.neckStiffness, c.neckDamping);
  }

  /** Every muscle gives up at once. Must not be called during a physics step. */
  goLimp(): void {
    if (this.limp) return;
    this.limp = true;
    const r = this.t.ragdoll;
    this.world.destroyJoint(this.hip);
    this.neck.setLimits(-1.2, 1.2);
    this.torso.body.getFixtureList()!.setFilterData({ groupIndex: this.group, categoryBits: 1, maskBits: 0xffff });

    const half = this.cfg.torsoLength / 2;
    for (const near of [false, true]) {
      const swing = near ? 0.5 : -0.4;
      const arm = this.limb('upperArm', near, this.torso.body, new Vec2(0, half - 0.06), r.armLength, 1 + swing, 2.8);
      this.limb('foreArm', near, arm, new Vec2(0, -r.armLength / 2), r.armLength, 1.6 + swing, 2.2);
      const leg = this.limb('thigh', near, this.torso.body, new Vec2(0, -half), r.legLength, 1.1 + swing * 0.5, 2);
      this.limb('shin', near, leg, new Vec2(0, -r.legLength / 2), r.legLength, 0.2, 2);
    }

    const car = this.chassis.getLinearVelocity();
    const roll = this.chassis.getAngularVelocity() < 0 ? -1 : 1;
    const v = new Vec2(car.x * 0.8 + r.launchForward, Math.max(car.y, 0) * 0.5 + r.launchUp);
    for (const b of [this.torso, this.head, ...this.limbs.map((l) => l.body)]) {
      b.body.setLinearVelocity(v);
      for (let f = b.body.getFixtureList(); f; f = f.getNext()) { f.setRestitution(r.bounce); f.setFriction(r.friction); }
    }
    this.torso.body.setAngularVelocity(roll * r.spin);

    const hat = this.world.createBody({ type: 'dynamic', position: this.head.body.getPosition(), angle: this.head.body.getAngle() });
    hat.createFixture({ shape: new Circle(new Vec2(0, 0.08), 0.18), density: 4, friction: r.friction, restitution: 0.55, filterGroupIndex: this.group });
    hat.setLinearVelocity(new Vec2(v.x + 1.5, v.y + r.helmetPop));
    hat.setAngularVelocity(-roll * r.spin * 1.5);
    this.limbs.push({ kind: 'helmet', near: true, body: new TrackedBody(hat) });
  }

  /** Adds one floppy segment hanging from `at` (local to `parent`). */
  private limb(kind: LimbKind, near: boolean, parent: Body, at: Vec2, length: number, bend: number, limit: number): Body {
    const r = this.t.ragdoll;
    const joint = parent.getWorldPoint(at);
    const angle = this.torso.body.getAngle() + bend;
    const body = this.world.createBody({
      type: 'dynamic', angle, position: new Vec2(joint.x + Math.sin(angle) * length / 2, joint.y - Math.cos(angle) * length / 2),
    });
    body.createFixture({
      shape: new Box(r.limbWidth / 2, length / 2), density: r.limbMass / (r.limbWidth * length), filterGroupIndex: this.group,
    });
    const j = new RevoluteJoint({ enableLimit: true, lowerAngle: -limit, upperAngle: limit }, parent, body, joint);
    this.world.createJoint(j);
    this.limbs.push({ kind, near, body: new TrackedBody(body) });
    return body;
  }

  /** For cars whose driver is part of the picture: nobody to simulate. Must not be called during a physics step. */
  leave(): void {
    this.gone = true;
    this.world.destroyBody(this.head.body);
    this.world.destroyBody(this.torso.body);
  }

  forEachBody(fn: (b: TrackedBody) => void): void {
    if (this.gone) return;
    fn(this.torso); fn(this.head);
    for (const l of this.limbs) fn(l.body);
  }
}

function spring(j: RevoluteJoint, a: Body, b: Body, k: number, d: number): void {
  const t = -k * j.getJointAngle() - d * j.getJointSpeed();
  b.applyTorque(t, true);
  a.applyTorque(-t, true);
}
