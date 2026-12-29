import { Vec2, World } from 'planck';
import type { Tuning } from '../config/tuning';
import { Car, type Controls } from '../physics/Car';
import { HEAD } from '../physics/Driver';
import { GROUND, LOOSE, TerrainBodies } from '../physics/TerrainBodies';
import { Boost } from './Boost';
import { Fuel } from './Fuel';
import { Pickups, type Pickup } from './Pickups';
import { Hazards } from '../physics/Hazards';
import { Stunts, type Pose, type Stunt } from './Stunts';
import { ChunkManager } from '../terrain/ChunkManager';
import type { HazardKind } from '../terrain/hazards';
import { TerrainGenerator } from '../terrain/TerrainGenerator';

export type RunState = 'driving' | 'crashed' | 'stopped';

/** Things the drawing and UI code may want to react to. */
export type GameEvent = { type: 'pickup'; pickup: Pickup } | { type: 'stunt'; stunt: Stunt } | { type: 'end'; state: RunState };

const NO_INPUT: Controls = { gas: false, brake: false };
const PARKED: Controls = { gas: false, brake: true };

/** One run of the game, with no rendering or browser code, so tests can drive it. */
export class Simulation {
  readonly world: World;
  readonly terrain: TerrainGenerator;
  readonly chunks: ChunkManager;
  readonly car: Car;
  readonly hazards: Hazards;
  readonly fuel: Fuel;
  readonly pickups: Pickups;
  state: RunState = 'driving';
  distance = 0;
  /** The hazard that ended the run, if there was one nearby. */
  culprit: HazardKind | null = null;
  time = 0;
  /** Coins earned this run, from pickups and stunts. */
  coins = 0;
  /** The part of the coins that tricks paid. */
  trickCoins = 0;
  bestCombo = 0;
  readonly boost: Boost;
  readonly stunts: Stunts;
  private crashTime = 0;
  private progressAt = 0;
  private stillFor = 0;
  private strandedFor = 0;
  private events: GameEvent[] = [];
  private headHit = false;
  private spare = 0;

  constructor(readonly tuning: Tuning, readonly seed: number) {
    this.world = new World({ gravity: new Vec2(0, -tuning.world.gravity) });
    this.terrain = new TerrainGenerator(seed, tuning.terrain, tuning.hazards);
    this.chunks = new ChunkManager(this.terrain, tuning.terrain);
    this.chunks.listen(new TerrainBodies(this.world));
    this.hazards = new Hazards(this.world, this.terrain, tuning.hazards);
    this.chunks.listen(this.hazards);
    this.chunks.update(0);
    const w = tuning.wheels;
    this.car = new Car(this.world, tuning, 0, w.radius - w.y + Car.droop(tuning) + 0.02);
    this.fuel = new Fuel(tuning.fuel);
    this.boost = new Boost(tuning.boost);
    this.stunts = new Stunts(tuning.stunts, tuning.boost);
    this.pickups = new Pickups(this.terrain, tuning);
    this.world.on('begin-contact', (c) => {
      const a = c.getFixtureA().getBody().getUserData();
      const b = c.getFixtureB().getBody().getUserData();
      if ((a === HEAD && b === GROUND) || (b === HEAD && a === GROUND)) this.headHit ||= !this.car.roof;
    });
    this.world.on('post-solve', (c, impulse) => {
      const chassis = this.car.chassis.body, a = c.getFixtureA().getBody(), b = c.getFixtureB().getBody();
      const other = a === chassis ? b : b === chassis ? a : null;
      const what = other?.getUserData();
      if (what !== GROUND && what !== LOOSE) return;
      const touch = c.getWorldManifold(null), at = touch?.points[0];
      // A crate landing on the roof is not the road.
      if (at) this.car.knocked(at, touch.normal, Math.max(...impulse.normalImpulses) / chassis.getMass(), what === GROUND);
    });
  }

  get dt(): number { return 1 / this.tuning.world.stepsPerSecond; }

  applyTuning(): void {
    this.world.setGravity(new Vec2(0, -this.tuning.world.gravity));
    this.car.applyTuning();
  }

  /** Advances by real elapsed time in fixed steps. Returns the blend factor for drawing. */
  advance(seconds: number, controls: Controls): number {
    const dt = this.dt;
    const { slowMotion, slowTime } = this.tuning.ragdoll;
    const slow = this.state === 'crashed' && this.time - this.crashTime < slowTime * slowMotion;
    this.spare = Math.min(this.spare + seconds * (slow ? slowMotion : 1), dt * this.tuning.world.maxStepsPerFrame);
    while (this.spare >= dt) { this.step(controls); this.spare -= dt; }
    return this.spare / dt;
  }

  step(controls: Controls): void {
    const { velocityIterations, positionIterations } = this.tuning.world;
    this.car.forEachBody((b) => b.remember());
    this.car.lostRoof?.remember();
    this.car.parts.remember();
    this.hazards.step(this.dt, this.car);
    const driving = this.state === 'driving';
    const boosting = this.boost.step(this.dt, driving && !this.fuel.empty && !!controls.boost);
    if (driving) this.fuel.drain(this.dt, controls.gas || boosting, controls.brake);
    // An empty car rocking in a valley parks itself instead of rocking forever.
    const parked = this.fuel.empty && this.time - this.progressAt > this.tuning.fuel.giveUpTime && !this.car.airborne;
    this.car.step(this.dt, !driving ? NO_INPUT : parked ? PARKED : { gas: controls.gas, brake: controls.brake, boost: boosting }, driving && !this.fuel.empty ? 1 : 0);
    this.world.step(this.dt, velocityIterations, positionIterations);
    this.time += this.dt;
    this.headHit ||= this.car.roofHit;
    if (driving && !this.headHit) this.play();
    if (driving && this.headHit) {
      this.end('crashed');
      this.car.wreck();
      this.car.driver.goLimp();
      this.crashTime = this.time;
    }
    this.chunks.update(this.focus.x);
  }

  private readonly touches = (x: number, y: number, r: number): boolean => this.car.touches(x, y, r);

  private play(): void {
    const p = this.car.position;
    if (p.x > this.distance) { this.distance = p.x; this.progressAt = this.time; }
    for (const pickup of this.pickups.update(p.x, this.touches)) {
      if (pickup.kind === 'fuel') this.fuel.refill();
      else { this.coins += pickup.value; this.boost.add(this.tuning.boost.coin); }
      this.events.push({ type: 'pickup', pickup });
    }
    for (const stunt of this.stunts.step(this.dt, this.car.airborne, this.car.chassis.body.getAngularVelocity(), this.pose())) {
      this.coins += stunt.coins;
      this.trickCoins += stunt.coins;
      this.bestCombo = Math.max(this.bestCombo, stunt.combo);
      this.boost.add(stunt.boost);
      this.events.push({ type: 'stunt', stunt });
    }
    const { speed, time } = this.tuning.stranded;
    const helpless = Math.cos(this.car.angle) < 0.5 && this.car.velocity.length() < speed;
    this.strandedFor = helpless ? this.strandedFor + this.dt : 0;
    if (this.strandedFor > time) this.headHit = true;
    const { stopSpeed, stopTime } = this.tuning.fuel;
    const still = this.fuel.empty && this.car.velocity.length() < stopSpeed;
    this.stillFor = still ? this.stillFor + this.dt : 0;
    if (this.stillFor > stopTime) this.end('stopped');
  }

  /** How the car sits compared with the road, for tricks. */
  private pose(): Pose {
    const { car } = this, p = car.position, tilt = car.angle - Math.atan(this.terrain.slopeAt(p.x));
    let headroom = Infinity;
    if (car.airborne && Math.cos(tilt) < 0.3) {
      const head = car.driver.head.body.getPosition();
      headroom = head.y - this.tuning.driver.headRadius - this.terrain.surfaceAt(head.x);
    }
    return { rear: car.rear.grounded, front: car.front.grounded, speed: car.forwardSpeed, lift: Math.atan2(Math.sin(tilt), Math.cos(tilt)), headroom };
  }

  private end(state: RunState): void {
    this.state = state;
    const x = this.car.position.x;
    this.culprit = this.terrain.hazards.between(x - 9, x + 1).at(-1)?.kind ?? null;
    this.events.push({ type: 'end', state });
  }

  /** Returns everything that happened since the last call. */
  takeEvents(): GameEvent[] {
    const e = this.events;
    if (e.length) this.events = [];
    return e;
  }

  /** What the camera should watch: the car, or the driver once they have left it. */
  get focus(): Vec2 { return this.state === 'crashed' ? this.car.driver.torso.body.getPosition() : this.car.position; }
}
