import type { Tuning } from '../config/tuning';
import type { GameEvent, Simulation } from '../game/Simulation';
import type { Controls } from '../physics/Car';
import { touchesGround } from '../physics/Car';
import type { Sound } from './Sound';

/** Listens to one run and works out what it should sound like. Changes nothing in it. */
export class DriveSounds {
  /** 0 = idling, 1 = as fast as the engine goes. */
  private revs = 0;
  private throttle = 0;
  private flight = 0;
  private fall = 0;
  private lastGas = false;
  private hadFuel = true;
  private lowFor = 0;
  private streak = 0;
  private sinceCoin = 9;
  private misfire = 0;
  private started = false;
  private readonly states: string[];

  constructor(private readonly sound: Sound, private readonly sim: Simulation, private readonly t: Tuning) {
    this.states = sim.car.parts.all.map((p) => p.state);
  }

  update(dt: number, controls: Controls): void {
    const { sound, sim, t } = this, { car } = sim, v = t.voice, m = t.sound;
    const driving = sim.state === 'driving', running = driving && !sim.fuel.empty;
    sound.fit(v);
    const gas = running && (controls.gas || (controls.brake && car.forwardSpeed < t.engine.reverseBelowSpeed));
    const speed = Math.abs(car.forwardSpeed), ground = !car.airborne;

    if (sim.fuel.started && !this.started) { this.started = true; if (v.jingle) sound.play('jingle', 0.45); }

    // Gears: the engine climbs, drops a bit, and climbs again.
    const place = Math.min(0.999, speed / t.engine.topSpeed) * m.gears, gear = Math.floor(place);
    const inGear = Math.min(1, 0.2 + gear * 0.13 + (place - gear) * (0.75 - gear * 0.1));
    const target = !running ? 0 : ground ? inGear * (gas ? 1 : 0.75) + (gas ? 0.08 : 0) : gas ? 1 : 0.15;
    this.revs += (target - this.revs) * Math.min(1, dt * (target > this.revs ? 6 : 4));
    this.throttle += ((gas ? 1 : 0) - this.throttle) * Math.min(1, dt * 10);
    // A hurt engine misses strokes.
    this.misfire -= dt;
    const hurt = car.parts.engine > t.damage.smokeFrom ? car.parts.engine : 0;
    if (this.misfire < -0.05 && Math.random() < hurt * dt * 9) this.misfire = 0.05 + Math.random() * 0.06;
    sound.rev(running ? (0.42 + 0.58 * this.throttle) * (this.misfire > 0 ? 0.15 : 1) : 0, v.idle + (v.top - v.idle) * this.revs, 1500 + 2200 * this.revs + v.bright * this.throttle);
    if (v.turbo && this.lastGas && !gas && this.revs > 0.45) sound.play('turbo', 0.55, 1, 0.5);
    this.lastGas = gas;

    const quick = Math.min(1, speed / 16);
    sound.set('wind', v.air * Math.min(1, car.velocity.length() / 20) ** 2 * (ground ? 0.7 : 1), 0.8 + quick * 0.5);
    sound.set('roll', driving && ground ? quick * 0.9 : 0, 0.6 + quick * 0.8);
    // How fast the tyres slide over the road.
    let slip = 0;
    for (const w of car.wheels) if (w.grounded) slip = Math.max(slip, Math.abs(w.tracked.body.getAngularVelocity() * t.wheels.radius + car.forwardSpeed));
    const slide = driving ? Math.min(1, Math.max(0, slip - m.slipFrom) / 6) : 0;
    sound.set('skid', slide * v.squeal * 0.5, 0.85 + quick * 0.3);
    sound.set('gravel', slide * (1 - v.squeal) * 0.8, 0.8 + quick * 0.4);
    const moving = Math.min(1, car.velocity.length() / 9);
    const drags = moving > 0.15 && (touchesGround(car.chassis.body) || car.parts.all.some((p) => p.state === 'loose' && touchesGround(p.tracked!.body)));
    sound.set('scrape', drags ? 0.25 + 0.45 * moving : 0, 0.7 + moving * 0.5);
    sound.set('fire', car.parts.engine > t.damage.fireFrom ? 0.8 : 0);

    // Landing on the wheels. The harder ones also count as a knock.
    if (ground) {
      if (this.flight > 0.18 && driving) sound.play('thud', Math.min(1, 0.15 + this.fall * 0.09), 1.1 - Math.min(0.35, this.fall * 0.03), 0.12);
      this.flight = this.fall = 0;
    } else { this.flight = car.airTime; this.fall = Math.max(0, -car.velocity.y); }
    if (car.shock > t.damage.minHit) sound.play('crunch', Math.min(1, car.shock * 0.3), 1.15 - Math.min(0.4, car.shock * 0.08) + Math.random() * 0.1, 0.12);
    car.parts.all.forEach((p, i) => {
      if (p.state === this.states[i]) return;
      this.states[i] = p.state;
      if (driving) sound.play('clang', p.state === 'off' ? 0.7 : 0.4, p.state === 'off' ? 1 : 1.35);
    });

    this.sinceCoin += dt;
    if (this.hadFuel && sim.fuel.empty && driving) sound.play('sputter', 0.9);
    this.hadFuel = !sim.fuel.empty;
    this.lowFor = driving && sim.fuel.low && !sim.fuel.empty ? this.lowFor + dt : 0;
    if (this.lowFor > m.lowFuelEvery) { this.lowFor = 0; sound.play('low', 0.3); }
  }

  heard(e: GameEvent): void {
    if (e.type === 'pickup' && e.pickup.kind === 'fuel') this.sound.play('fuel', 0.8);
    else if (e.type === 'pickup') {
      // A row of coins climbs the scale.
      this.streak = this.sinceCoin < 0.9 ? Math.min(12, this.streak + 1) : 0;
      this.sinceCoin = 0;
      this.sound.play('coin', 0.45, 2 ** ([0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21][this.streak]! / 24));
    }
    if (e.type === 'stunt') this.sound.play('stunt', 0.5);
    if (e.type === 'end' && e.state === 'crashed') { this.sound.play('smash', 1); this.sound.play('whistle', 0.16); }
    if (e.type === 'end' && e.state === 'stopped') this.sound.play('womp', 0.6);
  }
}
