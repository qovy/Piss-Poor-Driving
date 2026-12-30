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
  private lastGear = 0;
  /** How fast the turbo spins, 0 to 1. */
  private boost = 0;
  /** Seconds of anti-lag left, and until its next bang. */
  private lag = 0;
  private nextBang = 0;
  private hadFuel = true;
  private lowFor = 0;
  private streak = 0;
  private sinceCoin = 9;
  private misfire = 0;
  private nitroOn = false;
  private started = false;
  private readonly states: string[];

  constructor(private readonly sound: Sound, private readonly sim: Simulation, private readonly t: Tuning, private readonly backfire: (strength: number) => void = () => {}) {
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
    const place = Math.min(0.999, speed / t.engine.topSpeed) * v.gears, gear = Math.floor(place);
    const inGear = Math.min(1, 0.2 + (gear / v.gears) * 0.52 + (place - gear) * (0.75 - (gear / v.gears) * 0.4));
    const target = !running ? 0 : ground ? inGear * (gas ? 1 : 0.75) + (gas ? 0.08 : 0) : gas ? 1 : 0.15;
    const w16 = v.cylinders === 16, flatV8 = v.cylinders === 8 && v.gears === 9;
    const demand = (w16 || flatV8) && ground && !gas ? Math.min(target, speed / 5) : target;
    const response = flatV8 ? 16 : w16 ? 8 : demand > this.revs ? 6 : 4;
    this.revs += (demand - this.revs) * Math.min(1, dt * response);
    this.throttle += ((gas ? 1 : 0) - this.throttle) * Math.min(1, dt * 10);
    // A hurt engine misses strokes.
    this.misfire -= dt;
    const hurt = car.parts.engine > t.damage.smokeFrom ? car.parts.engine : 0;
    if (this.misfire < -0.05 && Math.random() < hurt * dt * 9) this.misfire = 0.05 + Math.random() * 0.06;
    sound.rev(running ? (0.42 + 0.58 * this.throttle + (sim.nitroActive ? 0.14 : 0)) * (this.misfire > 0 ? 0.15 : 1) : 0, v.idle + (v.top - v.idle) * Math.min(w16 || flatV8 ? 1 : 1.12, this.revs + (sim.nitroActive ? 0.12 : 0)), 1500 + 2200 * this.revs + v.bright * this.throttle + (sim.nitroActive ? 900 : 0), this.throttle);
    if (sim.nitroActive && !this.nitroOn) sound.play('nitro', 0.75);
    this.nitroOn = sim.nitroActive;
    this.forced(dt, gas, gear, ground);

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
    if (sim.police) {
      // Louder the nearer they are, and never quite steady.
      const near = driving && Number.isFinite(sim.police.gap) ? Math.max(0, 1 - sim.police.gap / 32) : 0;
      sound.set('siren', 0.34 * near ** 1.5, 1 + 0.02 * near);
    }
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

  /** Turbo cars only: whistle, sneeze, cracking upshifts, and bangs that keep the turbo spinning off the gas. */
  private forced(dt: number, gas: boolean, gear: number, ground: boolean): void {
    const { sound, t: { voice: v } } = this, running = this.sim.state === 'driving' && !this.sim.fuel.empty;
    const lifted = this.lastGas && !gas, up = gas && ground && gear > this.lastGear;
    this.lastGas = gas;
    if (ground) this.lastGear = gear;
    if (!v.turbo) return;
    if (up) { sound.play('shift', 0.4 * v.turbo, 0.95 + Math.random() * 0.1, 0.4); if (v.antiLag) this.backfire(0.5); }
    if (lifted && this.boost > 0.3) {
      sound.play('turbo', v.turbo * (0.35 + 0.45 * this.boost), 1.1 - 0.2 * this.boost, 0.4);
      this.lag = v.antiLag ? v.antiLagFor * this.boost : 0;
      this.nextBang = 0.09;
    }
    this.lag = gas || !running ? 0 : this.lag - dt;
    const target = !running ? 0 : gas ? 0.25 + 0.75 * this.revs : this.lag > 0 ? 0.45 : 0;
    this.boost += (target - this.boost) * Math.min(1, dt * (gas ? 2.6 : 4));
    const stage = v.cylinders === 16 ? 0.6 + 0.4 * Math.min(1, Math.max(0, (this.revs - 0.48) * 8)) : 1;
    sound.set('spool', stage * v.turbo * 0.3 * this.boost ** 2, 0.45 + 0.75 * this.boost);
    if (this.lag <= 0 || v.antiLag <= 0 || (this.nextBang -= dt) > 0) return;
    // Uneven on purpose: a burst, a gap, another burst.
    this.nextBang = (0.35 + Math.random() * 1.3) / v.antiLag;
    const strength = 0.5 + Math.random() * 0.5;
    sound.play('bang', strength * v.antiLagBang, 1.2 - strength * 0.4 + Math.random() * 0.1, 0.04);
    this.backfire(strength);
  }

  heard(e: GameEvent): void {
    if (e.type === 'pickup' && e.pickup.kind === 'fuel') this.sound.play('fuel', 0.8);
    else if (e.type === 'pickup') {
      // A row of coins climbs the scale.
      this.streak = this.sinceCoin < 0.9 ? Math.min(12, this.streak + 1) : 0;
      this.sinceCoin = 0;
      this.sound.play('coin', 0.45, 2 ** ([0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21][this.streak]! / 24));
    }
    if (e.type === 'gadget' && e.gadget === 'spring') this.sound.play('boing', 0.7);
    if (e.type === 'gizmo') this.sound.play(e.gizmo === 'undo' ? 'whistle' : 'boing', e.gizmo === 'undo' ? 0.3 : 0.7, e.gizmo === 'undo' ? 1.4 : 1.1);
    if (e.type === 'egg') this.sound.play('coin', 0.45, 0.8);
    if (e.type === 'gadget' && e.gadget === 'boost') this.sound.play('nitro', 0.4, 0.8);
    if (e.type === 'stunt') this.sound.play('stunt', 0.5, 2 ** (Math.min(5, e.stunt.combo - 1) / 6));
    if (e.type === 'end' && e.state === 'crashed') { this.sound.play('smash', 1); this.sound.play('whistle', 0.16); }
    if (e.type === 'end' && e.state === 'busted') this.sound.play('busted', 0.7);
    if (e.type === 'end' && e.state === 'stopped') this.sound.play('womp', 0.6);
  }
}
