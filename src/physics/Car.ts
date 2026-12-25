import { Circle, Polygon, Vec2, WheelJoint, type Body, type World } from 'planck';
import type { Tuning } from '../config/tuning';
import { Driver } from './Driver';
import { GROUND } from './TerrainBodies';
import { TrackedBody } from './TrackedBody';

export interface Controls { gas: boolean; brake: boolean }

/** Chassis collision outline, metres from the chassis middle. */
export const CHASSIS_OUTLINE: ReadonlyArray<readonly [number, number]> = [
  [-1.4, -0.2], [-1.2, -0.34], [1.25, -0.34], [1.5, -0.15], [1.42, 0.12], [0.75, 0.24], [-1.35, 0.26],
];

const CAR_GROUP = -1;

interface Wheel { tracked: TrackedBody; joint: WheelJoint; share: number; grounded: boolean }

export class Car {
  readonly chassis: TrackedBody;
  readonly rear: Wheel;
  readonly front: Wheel;
  readonly driver: Driver;
  /** Seconds since both wheels last touched nothing; 0 while on the ground. */
  airTime = 0;
  private throttle = 0;

  constructor(world: World, private readonly t: Tuning, x: number, y: number) {
    const body = world.createBody({ type: 'dynamic', position: new Vec2(x, y), bullet: true });
    body.createFixture({
      shape: new Polygon(CHASSIS_OUTLINE.map(([a, b]) => new Vec2(a, b))),
      density: 1, filterGroupIndex: CAR_GROUP,
    });
    this.chassis = new TrackedBody(body);
    this.rear = this.makeWheel(world, t.wheels.rearX);
    this.front = this.makeWheel(world, t.wheels.frontX);
    this.applyTuning();
    this.driver = new Driver(world, body, t.driver, CAR_GROUP);
  }

  private makeWheel(world: World, x: number): Wheel {
    const w = this.t.wheels;
    const chassis = this.chassis.body;
    const pos = chassis.getWorldPoint(new Vec2(x, w.y));
    const body = world.createBody({ type: 'dynamic', position: pos, bullet: true });
    body.createFixture({
      shape: new Circle(w.radius), density: w.mass / (Math.PI * w.radius ** 2), filterGroupIndex: CAR_GROUP,
    });
    const joint = world.createJoint(new WheelJoint({ enableMotor: true }, chassis, body, pos, new Vec2(0, 1)))!;
    return { tracked: new TrackedBody(body), joint, share: 0, grounded: false };
  }

  /** Pushes live-editable values into the physics bodies. */
  applyTuning(): void {
    const { chassis: c, wheels: w, tyres, suspension: s, engine: e } = this.t;
    const body = this.chassis.body;
    body.setMassData({ mass: c.mass, center: new Vec2(c.comX, c.comY), I: c.inertia + c.mass * (c.comX ** 2 + c.comY ** 2) });
    body.setLinearDamping(c.linearDamping);
    for (let f = body.getFixtureList(); f; f = f.getNext()) { f.setFriction(c.friction); f.setRestitution(c.bounce); }
    this.rear.share = e.rearShare;
    this.front.share = 1 - e.rearShare;
    for (const wheel of this.wheels) {
      for (let f = wheel.tracked.body.getFixtureList(); f; f = f.getNext()) {
        // Planck mixes friction as sqrt(a * b); the ground is 1.
        f.setFriction(tyres.grip ** 2);
        f.setRestitution(w.bounce);
      }
      wheel.joint.setSpringDampingRatio(s.damping);
    }
  }

  get wheels(): readonly [Wheel, Wheel] { return [this.rear, this.front]; }
  get position(): Vec2 { return this.chassis.body.getPosition(); }
  get velocity(): Vec2 { return this.chassis.body.getLinearVelocity(); }
  get angle(): number { return this.chassis.body.getAngle(); }
  /** Speed along the car's own nose direction. */
  get forwardSpeed(): number {
    return Vec2.dot(this.velocity, this.chassis.body.getWorldVector(new Vec2(1, 0)));
  }
  get airborne(): boolean { return this.airTime > 0; }

  step(dt: number, controls: Controls, enginePower: number): void {
    for (const w of this.wheels) w.grounded = touchesGround(w.tracked.body);
    this.airTime = this.rear.grounded || this.front.grounded ? 0 : this.airTime + dt;
    this.drive(dt, controls, enginePower);
    this.tilt(controls, enginePower);
    this.stiffenAtLimit();
    this.driver.step();
  }

  private drive(dt: number, { gas, brake }: Controls, power: number): void {
    const e = this.t.engine;
    const speed = this.forwardSpeed;
    // Pressing both pedals brakes.
    const wantGas = gas && !brake && power > 0;
    const braking = brake && speed > e.reverseBelowSpeed;
    const reversing = brake && !braking && !gas && power > 0;
    this.throttle = wantGas || reversing ? Math.min(1, this.throttle + dt / Math.max(0.01, e.throttleRise)) : 0;

    for (const w of this.wheels) {
      let target = 0;
      let torque = e.coastTorque * w.share;
      if (wantGas) {
        target = -e.topSpeed / this.t.wheels.radius;
        // Strong pull at low speed, tapering off near the top.
        const fade = 1 - 0.55 * Math.min(1, Math.max(0, speed / e.topSpeed)) ** 2;
        torque = e.torque * w.share * fade * this.throttle;
      } else if (reversing) {
        target = e.reverseSpeed / this.t.wheels.radius;
        torque = e.reverseTorque * w.share * this.throttle;
      } else if (brake) {
        torque = e.brakeTorque * 0.5;
      }
      if (!w.grounded && (wantGas || reversing)) torque *= e.airSpinShare;
      w.joint.setMotorSpeed(target);
      w.joint.setMaxMotorTorque(torque);
    }
  }

  private tilt({ gas, brake }: Controls, power: number): void {
    const body = this.chassis.body;
    const a = this.t.air;
    const c = this.t.chassis;
    body.setAngularDamping(c.angularDamping);
    const dir = (gas ? 1 : 0) - (brake ? 1 : 0);
    if (dir === 0 || power <= 0) {
      if (this.airborne) body.setAngularDamping(c.angularDamping + a.restDamping);
      return;
    }
    const inAir = Math.min(1, this.airTime / Math.max(0.01, a.blendTime));
    const blend = a.groundTiltShare + (1 - a.groundTiltShare) * inAir;
    // Fade out near the spin limit; full strength when countering a spin.
    const room = Math.min(1, Math.max(0, 1 - (dir * body.getAngularVelocity()) / a.maxSpin) * 2);
    const against = this.airborne ? Math.min(1, Math.max(0, (-dir * body.getAngularVelocity()) / a.maxSpin)) : 0;
    const boost = 1 + (a.counterSpinBoost - 1) * against;
    body.applyTorque(dir * a.tiltTorque * blend * room * boost, true);
  }

  private stiffenAtLimit(): void {
    const s = this.t.suspension;
    for (const w of this.wheels) {
      const squash = Math.max(0, w.joint.getJointTranslation()) / s.travel;
      w.joint.setSpringFrequencyHz(s.frequency * Math.sqrt(1 + s.bumpStop * squash * squash));
    }
  }

  forEachBody(fn: (b: TrackedBody) => void): void {
    fn(this.chassis); fn(this.rear.tracked); fn(this.front.tracked);
    fn(this.driver.torso); fn(this.driver.head);
  }
}

export function touchesGround(body: Body): boolean {
  for (let c = body.getContactList(); c; c = c.next ?? null) {
    if (c.contact.isTouching() && c.other?.getUserData() === GROUND) return true;
  }
  return false;
}
