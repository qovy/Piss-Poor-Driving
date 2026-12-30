import { Vec2, World, type Body } from 'planck';
import type { Tuning } from '../config/tuning';
import { CAR, COP, Car, type Controls } from '../physics/Car';
import { GROUND, LOOSE, TerrainBodies } from '../physics/TerrainBodies';
import { Gadgets, type GadgetNews } from './Gadgets';
import { Fuel } from './Fuel';
import { Gizmos, type GizmoLevels } from './Gizmos';
import { Pickups, type Pickup } from './Pickups';
import { Police } from './Police';
import { Hazards, type LoopSide } from '../physics/Hazards';
import { Stunts, type Pose, type Stunt } from './Stunts';
import { ChunkManager } from '../terrain/ChunkManager';
import type { HazardKind } from '../terrain/hazards';
import { TerrainGenerator } from '../terrain/TerrainGenerator';
import { noBoosts, type BoostLevels } from '../save/SaveStore';

export type RunState = 'driving' | 'crashed' | 'stopped' | 'busted';

/** Things the drawing and UI code may want to react to. */
export type GameEvent = { type: 'pickup'; pickup: Pickup } | { type: 'stunt'; stunt: Stunt } | { type: 'gadget'; gadget: GadgetNews } | { type: 'gizmo'; gizmo: 'undo' | 'boing' } | { type: 'egg'; coins: number } | { type: 'end'; state: RunState };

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
  readonly stunts: Stunts;
  /** Nitro charge, 0 to 1, and seconds of boost left. */
  nitroCharge = 1;
  nitroLeft = 0;
  /** Only there in a chase. */
  readonly police: Police | null;
  readonly gadgets: Gadgets;
  readonly gizmos: Gizmos;
  private crashTime = 0;
  private progressAt = 0;
  private stillFor = 0;
  private strandedFor = 0;
  private events: GameEvent[] = [];
  private headHit = false;
  private spare = 0;
  private nitroHeld = false;

  constructor(readonly tuning: Tuning, readonly seed: number, readonly boosts: BoostLevels = noBoosts(), cruiser: Tuning | null = null, gizmos: GizmoLevels = {}) {
    this.world = new World({ gravity: new Vec2(0, -tuning.world.gravity) });
    this.terrain = new TerrainGenerator(seed, tuning.terrain, tuning.hazards);
    this.chunks = new ChunkManager(this.terrain, cruiser ? { ...tuning.terrain, chunksBehind: tuning.chase.chunksBehind } : tuning.terrain);
    this.chunks.listen(new TerrainBodies(this.world));
    this.hazards = new Hazards(this.world, this.terrain, tuning.hazards);
    this.chunks.listen(this.hazards);
    this.chunks.update(0);
    const w = tuning.wheels;
    this.car = new Car(this.world, tuning, 0, w.radius - w.y + Car.droop(tuning) + 0.02);
    this.gadgets = new Gadgets(this.car, this.terrain, tuning);
    this.gizmos = new Gizmos(gizmos, this.car, this.terrain, tuning);
    this.police = cruiser && new Police(this.world, this.terrain, this.car, tuning, cruiser);
    this.fuel = new Fuel(tuning.fuel);
    // Air time pays more with the air-time bonus.
    const stunts = { ...tuning.stunts };
    stunts.airCoinsPerSecond *= 1 + tuning.boosts.airTime * boosts.airTime;
    this.stunts = new Stunts(stunts, tuning.charge);
    this.pickups = new Pickups(this.terrain, tuning);
    if (tuning.hazards.route !== 'country') this.world.on('pre-solve', contact => {
      const a = contact.getFixtureA().getBody(), b = contact.getFixtureB().getBody();
      const loop = (contact.getFixtureA().getUserData() ?? contact.getFixtureB().getUserData()) as LoopSide | null;
      if (loop?.side && this.missesLoop(loop, a.getUserData() === GROUND ? b : a)) { contact.setEnabled(false); return; }
      const wheel = a.getUserData() === GROUND ? b : b.getUserData() === GROUND ? a : null;
      if (!wheel || !this.carOf(wheel)?.wheels.some((w) => w.tracked.body === wheel)) return;
      contact.resetFriction();
      const surface = this.terrain.hazards.at(wheel.getPosition().x)?.section?.surface;
      if (surface) contact.setFriction(contact.getFriction() * (surface === 'ice' ? .59 : .85));
    });
    this.world.on('begin-contact', (c) => {
      if (((c.getFixtureA().getUserData() ?? c.getFixtureB().getUserData()) as LoopSide | null)?.side) return; // Judged below, once it is known which side is solid.
      const a = c.getFixtureA().getBody(), b = c.getFixtureB().getBody(), head = this.car.driver.head.body;
      if ((a === head && b.getUserData() === GROUND) || (b === head && a.getUserData() === GROUND)) this.headHit ||= !this.car.roof;
    });
    this.world.on('post-solve', (c, impulse) => {
      const a = c.getFixtureA().getBody(), b = c.getFixtureB().getBody();
      const car = this.carOf(a) ?? this.carOf(b), chassis = car?.chassis.body;
      if (!car || !chassis || (a !== chassis && b !== chassis)) return;
      const other = a === chassis ? b : a, what = other.getUserData();
      if (what !== GROUND && what !== LOOSE) return;
      const touch = c.getWorldManifold(null), at = touch?.points[0];
      // A crate landing on the roof is not the road.
      if (at) car.knocked(at, touch.normal, Math.max(...impulse.normalImpulses) / chassis.getMass(), what === GROUND);
    });
  }

  /** The police drive past a loop. The player meets one half of it at a time. */
  private missesLoop(loop: LoopSide, body: Body): boolean {
    if (body.getUserData() === COP) return true;
    const now = this.gadgets.loop;
    if (now?.hazard.id !== loop.hazard.id || now.side !== loop.side || !now.within) return true;
    if (body === this.car.driver.head.body) this.headHit ||= !this.car.roof;
    return false;
  }

  get dt(): number { return 1 / this.tuning.world.stepsPerSecond; }

  /** How many nitro levels this run's car has. */
  get nitroLevel(): number { return this.boosts.nitro; }
  get nitroActive(): boolean { return this.nitroLeft > 0 && this.nitroLevel > 0; }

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
    this.hazards.step(this.dt);
    const driving = this.state === 'driving';
    if (driving) this.fuel.drain(this.dt, controls.gas, controls.brake);
    // An empty car rocking in a valley parks itself instead of rocking forever.
    const parked = this.fuel.empty && this.time - this.progressAt > this.tuning.fuel.giveUpTime && !this.car.airborne;
    const nitro = this.nitro(driving && !this.fuel.empty, !!controls.nitro);
    this.car.armour = Math.max(0, Math.min(0.85, this.tuning.boosts.armour * this.boosts.armour));
    this.car.step(this.dt, this.state === 'busted' ? PARKED : !driving ? NO_INPUT : parked ? PARKED : controls, driving && !this.fuel.empty ? 1 : 0, nitro);
    if (driving) { this.gadget(); if (this.gizmos.step(this.dt, this.time, controls)) this.events.push({ type: 'gizmo', gizmo: 'boing' }); }
    this.wade(this.car);
    this.chase(driving);
    this.world.step(this.dt, velocityIterations, positionIterations);
    this.time += this.dt;
    this.headHit ||= this.car.roofHit;
    const going = this.state === 'driving';
    if (going && !this.headHit) this.play();
    if (going && this.headHit && (this.gizmos.safe || this.gizmos.undos > 0)) this.undo();
    if (going && this.headHit) {
      this.end('crashed');
      this.car.wreck();
      this.car.driver.goLimp();
      this.crashTime = this.time;
    }
    this.chunks.update(this.focus.x);
  }

  /** A crash that does not count: the car is back where it was fine a moment ago. */
  private undo(): void {
    this.headHit = this.car.roofHit = false;
    if (this.gizmos.safe) return;
    this.gizmos.undo(this.time);
    this.gadgets.loop = null;
    this.stunts.forget();
    this.strandedFor = 0;
    this.progressAt = this.time;
    this.events.push({ type: 'gizmo', gizmo: 'undo' });
  }

  /** The car a body belongs to, the player's or the police's. */
  private carOf(body: Body): Car | null {
    const tag = body.getUserData();
    return tag === CAR ? this.car : tag === COP ? this.police?.carOf(body) ?? null : null;
  }

  private gadget(): void {
    for (const news of this.gadgets.step(this.time)) {
      if (news === 'fell') this.headHit = true;
      else if (news === 'loop') this.reward(this.stunts.loop());
      this.events.push({ type: 'gadget', gadget: news });
    }
  }

  /** Mud and sand drag at whatever drives through them. */
  private wade(car: Car): void {
    if (!car.front.grounded && !car.rear.grounded) return;
    const surface = this.terrain.hazards.at(car.position.x)?.section?.surface;
    const drag = surface === 'mud' ? .5 : surface === 'sand' ? .22 : 0, { body } = car.chassis;
    if (drag) body.applyForceToCenter(new Vec2(-drag * body.getMass() * car.velocity.x, 0), true);
  }

  private chase(driving: boolean): void {
    if (!this.police) return;
    const { chase, coins } = this.tuning;
    for (const news of this.police.step(this.dt, driving && this.fuel.started, this.distance)) {
      if (!driving) continue;
      if (news === 'busted') this.end('busted');
      else this.reward(this.stunts.police(news === 'wrecked' ? 'cop' : 'escape', (news === 'wrecked' ? chase.wreckPay : chase.escapePay) * coins.value));
    }
    for (const { car } of this.police.cops) this.wade(car);
  }

  private reward(stunt: Stunt): void {
    this.coins += stunt.coins;
    this.trickCoins += stunt.coins;
    this.bestCombo = Math.max(this.bestCombo, stunt.combo);
    this.topUp(stunt.charge);
    this.fuel.top(this.gizmos.trick(stunt));
    this.events.push({ type: 'stunt', stunt });
  }

  /** Nitro on tap: a press uses a burst while there is charge, which refills while it is off. Returns the push of the rocket, in m/s per second. */
  private nitro(running: boolean, pressed: boolean): number {
    const b = this.tuning.boosts, level = this.boosts.nitro;
    if (level > 0 && running) {
      if (pressed && !this.nitroHeld && this.nitroLeft <= 0 && this.nitroCharge >= 0.2) {
        this.nitroLeft = b.nitroBaseTime + b.nitroTime * level;
        this.car.kick(b.nitroKick + b.nitroKickPerLevel * level);
      }
      if (this.nitroLeft > 0) {
        this.nitroLeft = Math.max(0, this.nitroLeft - this.dt);
        this.nitroCharge = Math.max(0, this.nitroCharge - this.dt * b.nitroBurn);
        if (this.nitroCharge <= 0) this.nitroLeft = 0;
      } else {
        this.nitroCharge = Math.min(1, this.nitroCharge + this.dt * b.nitroRefill * level);
      }
    }
    this.nitroHeld = pressed;
    if (!running || level <= 0 || this.nitroLeft <= 0) return 0;
    return b.nitroPush + b.nitroPushPerLevel * level;
  }

  /** Tricks and coins put a little back in the tank, for those who have one. */
  private topUp(share: number): void { if (this.boosts.nitro > 0) this.nitroCharge = Math.min(1, this.nitroCharge + share); }

  private readonly touches = (x: number, y: number, r: number): boolean => this.car.touches(x, y, r);

  private play(): void {
    const p = this.car.position, b = this.tuning.boosts;
    if (p.x > this.distance) { this.distance = p.x; this.progressAt = this.time; }
    const magnet = this.boosts.magnet;
    const { reach } = this.gizmos;
    if (magnet > 0 || reach > 0) this.pickups.attract(p.x, p.y, b.magnetRadius * magnet + reach, b.magnetPull * magnet + (reach > 0 ? this.tuning.gizmos.magnetPull : 0), this.dt);
    const bonus = (1 + b.coinBonus * this.boosts.coinBonus) * (this.police ? this.tuning.chase.coinPay : 1);
    for (const pickup of this.pickups.update(p.x, this.touches)) {
      if (pickup.kind === 'fuel') this.fuel.refill();
      else {
        pickup.value = Math.round(pickup.value * bonus);
        this.coins += pickup.value;
        this.topUp(this.tuning.charge.coin);
      }
      this.events.push({ type: 'pickup', pickup });
    }
    const eggs = this.gizmos.lay(this.distance) * Math.round(this.tuning.coins.value * bonus);
    if (eggs > 0) { this.coins += eggs; this.events.push({ type: 'egg', coins: eggs }); }
    for (const stunt of this.stunts.step(this.dt, this.car.airborne, this.car.chassis.body.getAngularVelocity(), this.pose())) this.reward(stunt);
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
