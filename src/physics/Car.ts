import { Circle, Polygon, Vec2, WheelJoint, type Body, type World } from 'planck';
import type { Tuning } from '../config/tuning';
import { Driver } from './Driver';
import { GROUND, LOOSE } from './TerrainBodies';
import { TrackedBody } from './TrackedBody';

export interface Controls { gas: boolean; brake: boolean }

const CAR_GROUP = -1;
export const CAR = 'car';

interface Wheel { tracked: TrackedBody; joint: WheelJoint; share: number; grounded: boolean }

/** Corners run anticlockwise, so inside is left of every edge. */
function nearPolygon(p: Vec2, corners: readonly Vec2[], r: number): boolean {
  let inside = true;
  for (let i = 0; i < corners.length; i++) {
    const a = corners[i]!, b = corners[(i + 1) % corners.length]!;
    const ex = b.x - a.x, ey = b.y - a.y, px = p.x - a.x, py = p.y - a.y;
    if (ex * py - ey * px < 0) inside = false;
    const k = Math.min(1, Math.max(0, (px * ex + py * ey) / (ex * ex + ey * ey)));
    if ((px - ex * k) ** 2 + (py - ey * k) ** 2 < r * r) return true;
  }
  return inside;
}

export class Car {
  readonly chassis: TrackedBody;
  readonly rear: Wheel;
  readonly front: Wheel;
  readonly driver: Driver;
  /** Seconds since both wheels last touched nothing; 0 while on the ground. */
  airTime = 0;
  private throttle = 0;

  constructor(world: World, private readonly t: Tuning, x: number, y: number) {
    const body = world.createBody({ type: 'dynamic', position: new Vec2(x, y), bullet: true, userData: CAR });
    body.createFixture({
      shape: new Polygon(t.chassis.outline.map(([a, b]) => new Vec2(a!, b!))),
      density: 1, filterGroupIndex: CAR_GROUP,
    });
    this.chassis = new TrackedBody(body);
    this.rear = this.makeWheel(world, t.wheels.rearX);
    this.front = this.makeWheel(world, t.wheels.frontX);
    this.applyTuning();
    this.driver = new Driver(world, body, t, CAR_GROUP);
  }

  private makeWheel(world: World, x: number): Wheel {
    const w = this.t.wheels;
    const chassis = this.chassis.body;
    const pos = chassis.getWorldPoint(new Vec2(x, w.y));
    const body = world.createBody({ type: 'dynamic', position: pos, bullet: true, userData: CAR });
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

  /** True when a circle overlaps the bodywork, a wheel or the driver. */
  touches(x: number, y: number, r: number): boolean {
    const c = this.position;
    // Nothing on a car is further out than this, and most pickups are.
    if ((x - c.x) ** 2 + (y - c.y) ** 2 > (4 + r) ** 2) return false;
    const point = new Vec2(x, y);
    let hit = false;
    this.forEachBody(({ body }) => {
      const p = body.getLocalPoint(point);
      for (let f = body.getFixtureList(); f && !hit; f = f.getNext()) {
        const shape = f.getShape();
        if (shape instanceof Circle) hit = Vec2.distance(p, shape.getCenter()) < r + shape.getRadius();
        else if (shape instanceof Polygon) hit = nearPolygon(p, shape.m_vertices, r);
      }
    });
    return hit;
  }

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
    if (dir === 0 || (power <= 0 && !this.airborne)) {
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
    this.driver.forEachBody(fn);
  }
}

export function touchesGround(body: Body): boolean {
  for (let c = body.getContactList(); c; c = c.next ?? null) {
    const what = c.other?.getUserData();
    if (c.contact.isTouching() && (what === GROUND || what === LOOSE)) return true;
  }
  return false;
}
