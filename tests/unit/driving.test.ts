import { describe, expect, it } from 'vitest';
import { DEFAULT_TUNING, cloneTuning } from '../../src/config/tuning';
import { Simulation } from '../../src/game/Simulation';
import { botControls } from './bot';

const NONE = { gas: false, brake: false };
const GAS = { gas: true, brake: false };
const BRAKE = { gas: false, brake: true };

function flat(): Simulation {
  const t = cloneTuning();
  t.terrain.flatStart = 1e6; t.hazards.density = 0;
  return new Simulation(t, 1);
}
function run(sim: Simulation, seconds: number, c = NONE): void {
  for (let i = 0; i < seconds / sim.dt; i++) sim.step(c);
}
/** Lifts the whole car without changing its shape. */
function lift(sim: Simulation, height: number, turn = 0): void {
  const c = sim.car.position.clone();
  sim.car.forEachBody((b) => {
    const p = b.body.getPosition(), dx = p.x - c.x, dy = p.y - c.y;
    b.body.setTransform({
      x: c.x + dx * Math.cos(turn) - dy * Math.sin(turn),
      y: c.y + height + dx * Math.sin(turn) + dy * Math.cos(turn),
    }, b.body.getAngle() + turn);
  });
}

describe('driving', () => {
  it('sits still and level when nothing is pressed', () => {
    const s = flat();
    run(s, 5);
    expect(s.state).toBe('driving');
    expect(Math.abs(s.car.angle)).toBeLessThan(0.05);
    expect(Math.abs(s.car.velocity.x)).toBeLessThan(0.1);
  });

  it('reaches top speed on the flat without flipping itself over', () => {
    const s = flat();
    run(s, 8, GAS);
    expect(s.state).toBe('driving');
    expect(s.car.velocity.x).toBeGreaterThan(DEFAULT_TUNING.engine.topSpeed * 0.9);
  });

  it('brakes to a stop, then reverses, without going over the nose', () => {
    const s = flat();
    run(s, 4, GAS);
    run(s, 2, BRAKE);
    expect(s.car.velocity.x).toBeLessThan(1);
    run(s, 2, BRAKE);
    expect(s.car.velocity.x).toBeLessThan(-2);
    expect(s.state).toBe('driving');
  });

  it('tilts nose up with gas and nose down with brake in the air', () => {
    for (const [c, sign] of [[GAS, 1], [BRAKE, -1]] as const) {
      const s = flat();
      run(s, 1);
      lift(s, 12);
      run(s, 0.8, c);
      expect(s.car.airborne).toBe(true);
      expect(s.car.angle * sign).toBeGreaterThan(0.4);
    }
  });

  it('lets the player save a hard forward spin with gas', () => {
    const s = flat();
    run(s, 1);
    lift(s, 14);
    s.car.forEachBody((b) => b.body.setAngularVelocity(-2.6));
    run(s, 1, GAS);
    expect(s.car.airborne).toBe(true);
    expect(s.car.chassis.body.getAngularVelocity()).toBeGreaterThan(0);
  });

  it('slows a midair spin faster with both pedals than with neither', () => {
    const spin = (both: boolean) => {
      const s = flat();
      run(s, 1);
      lift(s, 10);
      s.car.forEachBody(b => b.body.setAngularVelocity(3));
      run(s, 0.35, { gas: both, brake: both });
      expect(s.car.airborne).toBe(true);
      return Math.abs(s.car.chassis.body.getAngularVelocity());
    };
    expect(spin(true)).toBeLessThan(spin(false) * 0.75);
  });

  it('judges a landing by compression, independent of wheel spin', () => {
    const impact = (spin: number) => {
      const s = flat();
      run(s, 1);
      lift(s, 10);
      run(s, 0.2);
      s.car.shock = 0;
      const wheel = s.car.front.tracked.body;
      const p = wheel.getPosition().clone();
      p.y += s.tuning.suspension.travel * 0.8;
      wheel.setTransform(p, wheel.getAngle());
      wheel.setAngularVelocity(spin);
      s.step(NONE);
      return s.car.shock;
    };
    expect(impact(-40)).toBeGreaterThan(0);
    expect(impact(-40)).toBeCloseTo(impact(40));
  });

  it('leaves the ground regularly on early hills', () => {
    let air = 0, steps = 0;
    for (const seed of [1, 2, 3, 4]) {
      const t = cloneTuning(); t.hazards.density = 0;
      const s = new Simulation(t, seed);
      while (s.state === 'driving' && s.distance < 400) { s.step(botControls(s)); steps++; if (s.car.airborne) air++; }
    }
    expect(air / steps).toBeGreaterThan(0.24);
  });

  it('survives a level 5 m drop', () => {
    const s = flat();
    run(s, 1);
    lift(s, 5);
    run(s, 4);
    expect(s.state).toBe('driving');
  });

  it('crashes when it lands on the driver', () => {
    const s = flat();
    run(s, 1);
    lift(s, 4, Math.PI);
    run(s, 3);
    expect(s.state).toBe('crashed');
    expect(s.car.driver.limp).toBe(true);
  });

  it.each(Array.from({ length: 6 }, (_, i) => i + 1))('throws a full, connected ragdoll that never falls through the road (seed %i)', (seed) => {
    const s = new Simulation(cloneTuning(), seed);
    for (let i = 0; i < 120 * 60 && s.state === 'driving'; i++) s.step(GAS);
    expect(s.state).toBe('crashed');
    const { torso, head, limbs } = s.car.driver;
    expect(limbs.length).toBe(9);
    let highest = -Infinity;
    const start = torso.body.getPosition().y;
    for (let i = 0; i < 120 * 5; i++) {
      s.step(NONE);
      highest = Math.max(highest, torso.body.getPosition().y - start);
      for (const b of [torso, head, ...limbs.map((l) => l.body)]) {
        const p = b.body.getPosition();
        expect(p.y - s.terrain.heightAt(p.x)).toBeGreaterThan(-0.15);
        expect(Math.hypot(b.body.getLinearVelocity().x, b.body.getLinearVelocity().y)).toBeLessThan(45);
      }
    }
    expect(highest).toBeGreaterThan(0.5);
    for (const l of limbs) if (l.kind !== 'helmet') expect(Math.hypot(l.body.body.getPosition().x - torso.body.getPosition().x, l.body.body.getPosition().y - torso.body.getPosition().y)).toBeLessThan(1.1);
  });

  it('gives the same run at 30, 60 and 144 frames per second', () => {
    const result = [30, 60, 144].map((fps) => {
      const s = new Simulation(cloneTuning(), 3);
      for (let i = 0; i < fps * 6; i++) s.advance(1 / fps, GAS);
      return s.car.position.x;
    });
    // The last frame may hold one unfinished step, so allow about two steps.
    expect(Math.max(...result) - Math.min(...result)).toBeLessThan(0.35);
  });
});
