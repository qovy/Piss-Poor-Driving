import { Box, RevoluteJoint, Vec2, type Body, type World } from 'planck';
import type { PartSpec, Tuning } from '../config/tuning';
import { TrackedBody } from './TrackedBody';

/** Bits of car on the road. They hurt nobody. */
export const SCRAP = 'scrap';

export interface Part {
  readonly spec: PartSpec;
  state: 'on' | 'loose' | 'off';
  /** How badly it has been knocked, in m/s of hits taken. */
  wear: number;
  /** Its own body, once it no longer moves as one with the car. */
  tracked: TrackedBody | null;
  /** The last bolt. */
  joint: RevoluteJoint | null;
  hanging: number;
}

/**
 * What a car can shed. Knocks work a part loose, then it hangs from one end and drags,
 * then it falls off. None of it changes how the car drives by more than a tug.
 */
export class Parts {
  readonly all: readonly Part[];
  /** 0 = fine, 1 = on fire. */
  engine = 0;

  constructor(private readonly world: World, private readonly chassis: Body, private readonly t: Tuning, private readonly group: number) {
    this.all = t.chassis.parts.map((spec) => ({ spec, state: 'on', wear: 0, tracked: null, joint: null, hanging: 0 }));
  }

  /** A knock of `speed` m/s at a point on the car. Must not be called during a physics step. */
  hit(x: number, y: number, speed: number): void {
    const d = this.t.damage, hurt = speed - d.minHit;
    if (hurt <= 0) return;
    const near = (px: number, py: number) => Math.max(0, 1 - Math.hypot(px - x, py - y) / d.reach);
    this.engine = Math.min(1, this.engine + (hurt * (d.engineAnywhere + near(d.engineX, d.engineY))) / d.engineLasts);
    for (const p of this.all) {
      if (p.state === 'off') continue;
      p.wear += hurt * near(p.spec.x, p.spec.y);
      if (p.state === 'on' && p.wear > d.looseAfter) this.loosen(p);
      else if (p.wear > d.dropAfter) this.drop(p);
    }
  }

  step(dt: number): void {
    const d = this.t.damage;
    for (const p of this.all) {
      // Caught on something: the bolt gives, not the car.
      if (p.state === 'loose' && ((p.hanging += dt) > d.hangTime || p.joint!.getReactionForce(1 / dt).length() > d.boltHolds)) this.drop(p);
      // Left behind for good, along with the road it is lying on.
      if (p.state === 'off' && this.chassis.getPosition().x - p.tracked!.body.getPosition().x > d.forget) p.tracked!.body.setActive(false);
    }
  }

  /** A wreck sheds everything it still has. */
  burst(): void {
    this.engine = Math.max(this.engine, this.t.damage.engineWrecked);
    for (const p of this.all) if (p.state !== 'off') { if (p.state === 'on') this.loosen(p); this.drop(p); }
  }

  remember(): void { for (const p of this.all) p.tracked?.remember(); }

  private loosen(p: Part): void {
    const { x, y, w, h } = p.spec, d = this.t.damage, car = this.chassis;
    const body = this.world.createBody({
      type: 'dynamic', userData: SCRAP, position: car.getWorldPoint(new Vec2(x, y)), angle: car.getAngle(),
      linearVelocity: car.getLinearVelocityFromLocalPoint(new Vec2(x, y)), angularVelocity: car.getAngularVelocity(), angularDamping: 0.6,
    });
    body.createFixture({ shape: new Box(w * 0.46, h * 0.42), density: d.partMass / (w * h), friction: d.partFriction, restitution: 0.35, filterGroupIndex: this.group });
    // The bolt nearest the middle of the car holds longest.
    const bolt = new Vec2(x - Math.sign(x) * w * 0.4, y - Math.sign(y) * h * 0.35);
    p.joint = this.world.createJoint(new RevoluteJoint(
      { enableLimit: true, lowerAngle: -d.hangAngle, upperAngle: d.hangAngle, enableMotor: true, maxMotorTorque: d.boltTorque }, car, body, car.getWorldPoint(bolt)));
    p.tracked = new TrackedBody(body);
    p.state = 'loose';
  }

  private drop(p: Part): void {
    const d = this.t.damage, body = p.tracked!.body;
    if (p.joint) this.world.destroyJoint(p.joint);
    p.joint = null;
    p.state = 'off';
    const v = body.getLinearVelocity(), side = p.spec.x < 0 ? -1 : 1;
    body.setLinearVelocity(new Vec2(v.x * 0.8 + side * d.popOut, v.y + d.popUp));
    body.setAngularVelocity(body.getAngularVelocity() + side * d.popSpin);
  }
}
