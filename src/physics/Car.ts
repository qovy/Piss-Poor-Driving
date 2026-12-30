import { Circle, Polygon, Vec2, WheelJoint, type Body, type World } from 'planck';
import type { Tuning } from '../config/tuning';
import { Crumple } from './Crumple';
import { Driver } from './Driver';
import { GROUND, LOOSE } from './TerrainBodies';
import { Parts, SCRAP } from './Parts';
import { TrackedBody } from './TrackedBody';

export interface Controls { gas: boolean; brake: boolean; nitro?: boolean; jump?: boolean }

const CAR_GROUP = -1;
export const CAR = 'car';
export const COP = 'cop';
const polygon = (points: readonly number[][]) => new Polygon(points.map(([a, b]) => new Vec2(a!, b!)));

interface Wheel { tracked: TrackedBody; joint: WheelJoint; share: number; grounded: boolean; bottomed: boolean; compression: number }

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
  /** Whether a roof covers the driver's head. */
  roof = false;
  /** The roof has met the road. */
  roofHit = false;
  /** The roof, once it has left. Its middle is where the chassis middle was. */
  lostRoof: TrackedBody | null = null;
  readonly parts: Parts;
  readonly bodywork: Crumple;
  /** The hardest knock since whoever draws the car last set this to 0, in m/s, and where. */
  shock = 0;
  shockAt = new Vec2();
  private readonly knocks: Array<{ x: number; y: number; nx: number; ny: number; speed: number }> = [];
  private readonly lastVelocity = new Vec2();
  /** Share of every knock soaked up by the roll cage, 0 to 1. */
  armour = 0;
  /** How far the springs settle under the car's own weight. */
  private readonly droop: number;
  private throttle = 0;
  /** Speed the rocket has added on top of what the engine can do, in m/s. Wears off. */
  private overdrive = 0;

  constructor(private readonly world: World, private readonly t: Tuning, x: number, y: number, private readonly tag: string = CAR) {
    const body = world.createBody({ type: 'dynamic', position: new Vec2(x, y), bullet: tag === CAR, userData: tag });
    body.createFixture({
      shape: polygon(t.chassis.outline),
      density: 1, filterGroupIndex: CAR_GROUP,
    });
    this.chassis = new TrackedBody(body);
    this.droop = Car.droop(t);
    this.bodywork = new Crumple(t.body);
    this.parts = new Parts(world, body, t, CAR_GROUP);
    this.rear = this.makeWheel(world, t.wheels.rearX);
    this.front = this.makeWheel(world, t.wheels.frontX);
    this.applyTuning();
    this.driver = new Driver(world, body, t, CAR_GROUP);
    // The officer is painted on, and only the player's car needs the finest collision checks.
    if (tag === COP) this.driver.leave();
    if (t.chassis.open.length) this.roof = true;
  }

  /** Soft springs sink, so the wheels are hung this much lower and the car ends up where it is drawn. */
  static droop(t: Tuning): number { return t.world.gravity / (2 * Math.PI * t.suspension.frequency) ** 2; }

  private makeWheel(world: World, x: number): Wheel {
    const w = this.t.wheels;
    const chassis = this.chassis.body;
    const pos = chassis.getWorldPoint(new Vec2(x, w.y - this.droop));
    const body = world.createBody({ type: 'dynamic', position: pos, bullet: this.tag === CAR, userData: this.tag });
    body.createFixture({
      shape: new Circle(w.radius), density: w.mass / (Math.PI * w.radius ** 2), filterGroupIndex: CAR_GROUP,
    });
    const joint = world.createJoint(new WheelJoint({ enableMotor: true }, chassis, body, pos, new Vec2(0, 1)))!;
    return { tracked: new TrackedBody(body), joint, share: 0, grounded: false, bottomed: false, compression: 0 };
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

  /** Whether a body is the chassis or a wheel of this car. */
  has(body: Body): boolean { return body === this.chassis.body || this.wheels.some((w) => w.tracked.body === body); }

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

  /** `rocket` is the push of the nitro, in m/s per second; 0 = none. */
  step(dt: number, controls: Controls, enginePower: number, rocket = 0): void {
    for (const w of this.wheels) w.grounded = touchesGround(w.tracked.body);
    this.airTime = this.rear.grounded || this.front.grounded ? 0 : this.airTime + dt;
    this.boost(dt, rocket);
    this.drive(dt, controls, enginePower);
    this.tilt(controls, enginePower);
    this.stiffenAtLimit(dt);
    this.driver.step();
    this.suffer(dt);
  }

  /** Everything on the car gains this much speed the way the nose points, and none of it turns the car. */
  kick(speed: number): void {
    const nose = this.chassis.body.getWorldVector(new Vec2(1, 0)), room = this.headway();
    this.forEachBody(({ body }) => { const v = body.getLinearVelocity(); body.setLinearVelocity(new Vec2(v.x + nose.x * speed * room, v.y + nose.y * speed * room)); });
  }

  /** How much of the rocket's push is left at this speed. */
  private headway(): number {
    const { nitroFadeFrom: a, nitroFadeTo: b } = this.t.boosts;
    return 1 - Math.min(1, Math.max(0, (this.forwardSpeed / this.t.engine.topSpeed - a) / (b - a)));
  }

  /** The rocket. It pushes the whole car along its nose, so it works in the air, and leaves the wheels free to keep up. */
  private boost(dt: number, rocket: number): void {
    const top = this.t.engine.topSpeed;
    this.overdrive = Math.max(0, this.overdrive - (top / this.t.boosts.nitroGlide) * dt);
    if (rocket <= 0) return;
    const nose = this.chassis.body.getWorldVector(new Vec2(1, 0)), push = rocket * this.headway();
    this.forEachBody(({ body }) => body.applyForceToCenter(new Vec2(nose.x * push * body.getMass(), nose.y * push * body.getMass()), true));
    this.overdrive = Math.max(0, this.forwardSpeed - top);
  }

  /** Picks the whole car up and puts it down here, standing still. Must not be called during a physics step. */
  place(x: number, y: number, angle: number): void {
    const from = this.position.clone(), turn = angle - this.angle, c = Math.cos(turn), s = Math.sin(turn);
    this.forEachBody((b) => {
      const { body } = b, p = body.getPosition(), dx = p.x - from.x, dy = p.y - from.y;
      body.setTransform(new Vec2(x + dx * c - dy * s, y + dx * s + dy * c), body.getAngle() + turn);
      body.setLinearVelocity(new Vec2()); body.setAngularVelocity(0);
      b.remember();
    });
    this.lastVelocity.setZero();
    this.knocks.length = 0;
    this.overdrive = this.airTime = this.shock = 0;
    this.roofHit = false;
  }

  /** Takes the whole car out of the world. Must not be called during a physics step. */
  destroy(): void {
    this.forEachBody(({ body }) => this.world.destroyBody(body));
    for (const p of this.parts.all) if (p.tracked) this.world.destroyBody(p.tracked.body);
    if (this.lostRoof) this.world.destroyBody(this.lostRoof.body);
  }

  /** The run is over: whatever is still attached comes off. */
  wreck(): void {
    if (this.roof) this.dropRoof();
    this.parts.burst();
  }

  /** Called for every contact on the bodywork: `speed` is how hard, in m/s. Takes effect at the next step. */
  knocked(at: { x: number; y: number }, normal: { x: number; y: number }, speed: number, road: boolean): void {
    const p = this.chassis.body.getLocalPoint(new Vec2(at.x, at.y));
    if (road && this.roof && p.y > this.t.roof.from) this.roofHit = true;
    if (speed < Math.min(this.t.damage.minHit, this.t.body.dentFrom)) return;
    const n = this.chassis.body.getLocalVector(new Vec2(normal.x, normal.y)), inwards = n.x * p.x + n.y * p.y > 0 ? -1 : 1;
    this.knocks.push({ x: p.x, y: p.y, nx: n.x * inwards, ny: n.y * inwards, speed });
  }

  /** Hands the knocks since the last step to the parts. */
  private suffer(dt: number): void {
    let bent = false;
    for (const k of this.knocks) {
      const speed = k.speed * (1 - this.armour);
      this.parts.hit(k.x, k.y, speed);
      if (this.bodywork.hit(k.x, k.y, k.nx, k.ny, speed)) bent = true;
      if (speed > this.shock) { this.shock = speed; this.shockAt = this.chassis.body.getWorldPoint(new Vec2(k.x, k.y)); }
    }
    this.knocks.length = 0;
    if (bent) this.reshape();
    const v = this.velocity, a = this.chassis.body.getLocalVector(new Vec2((v.x - this.lastVelocity.x) / dt, (v.y - this.lastVelocity.y) / dt));
    this.lastVelocity.set(v.x, v.y);
    this.bodywork.step(dt, a.x, a.y);
    this.parts.step(dt);
  }

  /** Gives the chassis the shape it has been beaten into. */
  private reshape(): void {
    const { outline, open } = this.t.chassis, body = this.chassis.body, p = { x: 0, y: 0 };
    const corners = (this.roof || !open.length ? outline : open).map(([x, y]) => { this.bodywork.dented(x!, y!, p); return [p.x, p.y]; });
    body.destroyFixture(body.getFixtureList()!);
    body.createFixture({ shape: polygon(corners), density: 1, filterGroupIndex: CAR_GROUP });
    this.applyTuning(); // A new shape resets the mass.
  }

  private dropRoof(): void {
    const { chassis: c, roof: r } = this.t, old = this.chassis.body;
    this.roof = false;
    this.reshape();
    const body = this.world.createBody({ type: 'dynamic', position: old.getPosition(), angle: old.getAngle(), userData: SCRAP });
    // What the two outlines do not share: the cabin.
    const top = c.outline.filter(([, y]) => y! > 0.4), low = 0.25, high = Math.max(...top.map(([, y]) => y!));
    const left = Math.min(...top.map(([x]) => x!)), right = Math.max(...top.map(([x]) => x!));
    const cabin = polygon([[left - 0.6, low], [right + 0.55, low], [right, high], [left, high]]);
    body.createFixture({ shape: cabin, density: 1, friction: 0.5, restitution: 0.3, filterGroupIndex: CAR_GROUP });
    const m = { mass: 0, center: new Vec2(), I: 0 };
    body.getMassData(m);
    const k = r.mass / m.mass;
    body.setMassData({ mass: r.mass, center: m.center, I: m.I * k });
    const v = old.getLinearVelocity(), up = old.getWorldVector(new Vec2(-r.popBack, r.popUp));
    body.setLinearVelocity(new Vec2(v.x + up.x, v.y + up.y));
    body.setAngularVelocity(r.popSpin);
    this.lostRoof = new TrackedBody(body);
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
        const top = e.topSpeed + this.overdrive;
        target = -top / this.t.wheels.radius;
        // Strong pull at low speed, tapering off near the top. 
        const fade = 1 - 0.42 * Math.min(1, Math.max(0, speed / top)) ** 2;
        torque = e.torque * w.share * fade * this.throttle;
      } else if (reversing) {
        target = e.reverseSpeed / this.t.wheels.radius;
        torque = e.reverseTorque * w.share * this.throttle;
      } else if (brake) {
        torque = e.brakeTorque * 0.5;
      }
      if (!w.grounded && (wantGas || reversing)) torque *= e.airSpinShare;
      // Ease off a spinning driven wheel without taking power away from the other axle.
      if (wantGas && w.grounded) {
        const tread = -w.joint.getJointSpeed() * this.t.wheels.radius;
        const slip = Math.max(0, tread - Math.max(0, speed) - 2);
        torque *= 1 - 0.3 * Math.min(1, slip / 6);
      }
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
    // Squeeze both pedals to arrest rotation without auto-levelling the car.
    if (gas && brake && this.airborne) {
      body.setAngularDamping(c.angularDamping + 3 * a.restDamping);
      return;
    }
    if (dir === 0 || (power <= 0 && !this.airborne)) {
      if (this.airborne) body.setAngularDamping(c.angularDamping + a.restDamping);
      return;
    }
    const inAir = Math.min(1, this.airTime / Math.max(0.01, a.blendTime));
    const blend = a.groundTiltShare + (1 - a.groundTiltShare) * (1 - (1 - inAir) ** 2);
    // Fade out near the spin limit; full strength when countering a spin.
    const room = Math.min(1, Math.max(0, 1 - (dir * body.getAngularVelocity()) / a.maxSpin) * 2);
    const against = this.airborne ? Math.min(1, Math.max(0, (-dir * body.getAngularVelocity()) / a.maxSpin)) : 0;
    const boost = (1 + (a.counterSpinBoost - 1) * against);
    body.applyTorque(dir * a.tiltTorque * blend * room * boost, true);
  }

  private stiffenAtLimit(dt: number): void {
    const s = this.t.suspension;
    for (const w of this.wheels) {
      // WheelJoint.getJointSpeed() measures axle spin, not spring travel.
      const compression = w.joint.getJointTranslation() - this.droop;
      const rate = (compression - w.compression) / dt;
      w.compression = compression;
      const squash = Math.max(0, compression) / s.travel;
      // Let the tyre move up over bumps, then slow the rebound on deep landings.
      const depth = Math.min(1, squash);
      w.joint.setSpringDampingRatio(s.damping * (1 + depth * (rate < 0 ? 0.35 : -0.12)));
      // A landing that uses up the springs is felt by everything bolted on nearby.
      // Slow load transfer during acceleration should never damage a car.
      if (rate > 3 && squash > this.t.damage.landingFrom && !w.bottomed) this.knocks.push({ x: w === this.rear ? this.t.wheels.rearX : this.t.wheels.frontX, y: 0.2, nx: 0, ny: 0, speed: rate * this.t.damage.landing });
      w.bottomed = squash > this.t.damage.landingFrom * (w.bottomed ? 0.7 : 1);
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
    if (c.contact.isTouching() && c.contact.isEnabled() && (what === GROUND || what === LOOSE)) return true;
  }
  return false;
}
