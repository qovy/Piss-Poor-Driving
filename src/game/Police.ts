import { Vec2, type Body, type World } from 'planck';
import type { Tuning } from '../config/tuning';
import { COP, Car, type Controls } from '../physics/Car';
import type { TerrainGenerator } from '../terrain/TerrainGenerator';
import { autopilot } from './autopilot';

export interface Cop {
  readonly car: Car;
  /** Seconds since it was written off; 0 while it still drives. */
  wrecked: number;
  helpless: number;
  stuck: number;
  sinceRam: number;
}
export type PoliceNews = 'wrecked' | 'escaped' | 'busted';

const IDLE: Controls = { gas: false, brake: false }, HALT: Controls = { gas: false, brake: true };
const noseOf = (c: Car, t: Tuning) => c.position.x + Math.max(...t.chassis.outline.map(([x]) => x!));
const tailOf = (c: Car, t: Tuning) => c.position.x + Math.min(...t.chassis.outline.map(([x]) => x!));

/**
 * The police: real cars on the same road, driven by the autopilot. They pass through other cars rather than
 * shove them, so a crash is still the player's own work. Staying on the player's bumper fills `grip`; full is busted.
 */
export class Police {
  readonly cops: Cop[] = [];
  /** How nearly caught, 0 to 1. */
  grip = 0;
  /** Metres between the player's bumper and the nearest police bumper. */
  gap = Infinity;
  private wait: number;
  private scared = false;

  constructor(private readonly world: World, private readonly terrain: TerrainGenerator, private readonly player: Car, private readonly own: Tuning, private readonly t: Tuning) {
    this.wait = own.chase.firstAfter;
  }

  /** Call every step, before the world moves. `moving` is false until the player has touched a pedal. */
  step(dt: number, moving: boolean, distance: number): PoliceNews[] {
    const news: PoliceNews[] = [], c = this.t.chase;
    if (moving && this.cops.length < (distance > c.secondFrom ? 2 : 1) && (this.wait -= dt) <= 0 && this.arrive()) this.wait = c.nextAfter;
    this.gap = Infinity;
    for (const cop of [...this.cops]) {
      cop.car.forEachBody((b) => b.remember());
      cop.car.parts.remember();
      if (cop.wrecked) {
        cop.wrecked += dt;
        cop.car.step(dt, IDLE, 0);
        if (this.player.position.x - cop.car.position.x > c.forgetWreck) this.remove(cop);
        continue;
      }
      const gap = tailOf(this.player, this.own) - noseOf(cop.car, this.t);
      this.gap = Math.min(this.gap, Math.abs(gap));
      cop.car.step(dt, this.pursue(cop, distance, gap), 1);
      this.ram(cop, dt, gap);
      this.troubles(cop, dt);
      if (cop.car.roofHit || cop.helpless > this.t.stranded.time) {
        cop.wrecked = dt;
        cop.car.parts.burst();
        news.push('wrecked');
      } else if (gap > c.leash || cop.stuck > c.stuckFor) { this.remove(cop); this.wait = Math.min(this.wait, c.lostFor); }
    }
    this.hold(dt, news);
    return news;
  }

  carOf(body: Body): Car | null { return this.cops.find(({ car }) => car.has(body))?.car ?? null; }

  private hold(dt: number, news: PoliceNews[]): void {
    const c = this.t.chase, before = this.grip;
    this.grip = Math.min(1, Math.max(0, this.grip + (this.gap < c.reach ? dt / c.bustTime : -dt / c.easeTime)));
    if (this.grip > c.scare) this.scared = true;
    if (this.grip >= 1 && before < 1) news.push('busted');
    else if (this.grip === 0 && this.scared) { this.scared = false; news.push('escaped'); }
  }

  /** Bolder with every metre, and when far behind, but never through the car in front. */
  private pursue(cop: Cop, distance: number, gap: number): Controls {
    const c = this.t.chase, { car } = cop, nose = noseOf(car, this.t), v = car.velocity.x;
    const nerve = Math.min(c.nerveMost, c.nerve + (c.nervePerKm * distance) / 1000) + (gap > c.farBehind ? c.nerveBehind : 0);
    let most = Infinity;
    const keep = (tail: number, speed: number, ahead: boolean, back = 0) => { if (ahead) most = Math.min(most, Math.max(0, speed) * (tail - back < nose ? 0.6 : 1) + Math.sqrt(2 * c.braking * Math.max(0, tail - nose - c.spacing - back))); };
    keep(tailOf(this.player, this.own), this.player.velocity.x, true, this.player.velocity.x > c.slow ? c.shy * Math.max(0, 1 - distance / c.shyFor) : 0);
    for (const o of this.cops) if (o !== cop && !o.wrecked) keep(tailOf(o.car, this.t), o.car.velocity.x, o.car.position.x > car.position.x);
    // Two cars would tip a seesaw under the one in front, so they wait their turn.
    for (const h of this.terrain.hazards.between(nose, nose + 25)) if (h.kind === 'seesaw' && nose < h.from && this.player.position.x < h.to + 1) keep(h.from, 0, true);
    if (most < 0.5 && Math.abs(v) < 0.6 && !car.airborne) return IDLE;
    const drive = autopilot(car, this.terrain, this.t.world.gravity, Math.min(most, this.pace(distance, gap)), nerve);
    // Too close: brake properly, but not into reverse.
    return !car.airborne && v > most + 0.4 && v > 1 ? HALT : drive.brake && v < 1 && !car.airborne ? IDLE : drive;
  }

  /** Faster with every metre, and never left standing by a quick car. */
  private pace(distance: number, gap: number): number {
    const c = this.t.chase, own = c.pace + (c.pacePerKm * distance) / 1000;
    return gap > c.farBehind ? Math.max(own, this.player.velocity.x + 2) : own;
  }

  /** A bump from behind: dents and noise, and no shove. */
  private ram(cop: Cop, dt: number, gap: number): void {
    const c = this.t.chase, closing = cop.car.velocity.x - this.player.velocity.x, dy = Math.abs(cop.car.position.y - this.player.position.y);
    cop.sinceRam += dt;
    if (gap > c.ramGap || gap < -1.5 || dy > 0.8 || closing < 0.3 || cop.sinceRam < c.ramEvery) return;
    cop.sinceRam = 0;
    const speed = Math.min(c.ramMost, c.ramLeast + closing * 0.4), y = Math.max(this.player.position.y, cop.car.position.y);
    this.player.knocked(new Vec2(tailOf(this.player, this.own), y), { x: 1, y: 0 }, speed, false);
    cop.car.knocked(new Vec2(noseOf(cop.car, this.t), y), { x: -1, y: 0 }, speed, false);
  }

  private troubles(cop: Cop, dt: number): void {
    const { car } = cop, slow = car.velocity.length() < this.t.stranded.speed;
    cop.helpless = slow && Math.cos(car.angle) < 0.5 ? cop.helpless + dt : 0;
    if (this.terrain.surfaceAt(car.position.x) - car.position.y > this.t.hazards.gapFatal) cop.helpless = Infinity;
    cop.stuck = slow && this.gap > this.t.chase.reach ? cop.stuck + dt : 0;
  }

  /** One more, from off the left of the screen, already up to speed. False if there is no plain road to put it on. */
  private arrive(): boolean {
    const c = this.t.chase, x = Math.max(c.firstRoad, this.player.position.x - c.behind);
    if (this.terrain.hazards.between(x - 4, x + 8).length) return false;
    const w = this.t.wheels, slope = Math.atan(this.terrain.slopeAt(x));
    const car = new Car(this.world, this.t, x, this.terrain.surfaceAt(x) + (w.radius - w.y + Car.droop(this.t)) / Math.cos(slope) + 0.12, COP);
    const speed = Math.min(this.t.engine.topSpeed, Math.max(3, this.player.velocity.x));
    car.forEachBody(({ body }) => body.setLinearVelocity(new Vec2(speed * Math.cos(slope), speed * Math.sin(slope))));
    this.cops.push({ car, wrecked: 0, helpless: 0, stuck: 0, sinceRam: 9 });
    return true;
  }

  private remove(cop: Cop): void {
    this.cops.splice(this.cops.indexOf(cop), 1);
    cop.car.destroy();
  }
}
