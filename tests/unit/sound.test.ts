import { describe, expect, it } from 'vitest';
import { DriveSounds } from '../../src/audio/DriveSounds';
import type { Sound } from '../../src/audio/Sound';
import { RATE, SOUNDS, engine, engineLayer, layerSpeeds, type SoundName } from '../../src/audio/synth';
import { CAR_IDS, DEFAULT_TUNING, MAP_IDS, cloneTuning, type CarId, type MapId } from '../../src/config/tuning';
import { Simulation } from '../../src/game/Simulation';
import { applyLoadout, policeTuning } from '../../src/game/Upgrades';
import { noBoosts, noUpgrades, readSave } from '../../src/save/SaveStore';

const LOOPS = ['wind', 'roll', 'skid', 'gravel', 'scrape', 'fire', 'spool', 'siren'];
const tuned = (car: CarId = 'banger', map: MapId = 'country') => applyLoadout(DEFAULT_TUNING, noUpgrades(), cloneTuning(), car, map);
const peak = (s: Float32Array) => s.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
const loudness = (s: Float32Array) => Math.sqrt(s.reduce((m, v) => m + v * v, 0) / s.length);
const step = (s: Float32Array) => { let m = 0; for (let i = 1; i < s.length; i++) m = Math.max(m, Math.abs(s[i]! - s[i - 1]!)); return m; };

describe('made sounds', () => {
  it.each(Object.keys(SOUNDS) as SoundName[])('%s is clean', (name) => {
    const s = SOUNDS[name]();
    expect(s.every(Number.isFinite)).toBe(true);
    expect(peak(s)).toBeLessThanOrEqual(0.91);
    expect(loudness(s)).toBeGreaterThan(0.02);
    expect(s.length / RATE).toBeLessThan(4);
    if (LOOPS.includes(name)) expect(Math.abs(s[0]! - s.at(-1)!)).toBeLessThanOrEqual(step(s) * 1.05);
    else expect(Math.max(Math.abs(s[0]!), Math.abs(s.at(-1)!))).toBeLessThan(0.02);
    expect(SOUNDS[name]()).toEqual(s);
  });

  it('gives every car its own engine, with no seam', () => {
    const all = CAR_IDS.map((c) => engine(tuned(c).voice));
    for (const s of all) {
      expect(s.every(Number.isFinite)).toBe(true);
      expect(peak(s)).toBeLessThanOrEqual(0.86);
      expect(loudness(s)).toBeGreaterThan(0.08);
      expect(Math.abs(s[0]! - s.at(-1)!)).toBeLessThanOrEqual(step(s) * 1.05);
    }
    expect(new Set(all.map((s) => s.slice(0, 2000).join())).size).toBe(CAR_IDS.length);
  });
});

it('builds the layered engine at every speed, evenly loud and with no seam', () => {
  const v = tuned('evader').voice, speeds = layerSpeeds(v);
  expect(v.layered).toBe(1);
  expect(speeds[0]).toBeLessThan(v.idle * 1.5);
  for (const load of [0, 1] as const) for (const hz of speeds) {
    const { samples: s } = engineLayer(v, hz, load);
    expect(s.every(Number.isFinite)).toBe(true);
    expect(peak(s)).toBeLessThanOrEqual(0.951);
    expect(Math.abs(loudness(s) / 0.27 - 1)).toBeLessThan(0.03);
    expect(Math.abs(s[0]! - s.at(-1)!)).toBeLessThanOrEqual(step(s) * 1.05);
    // A whole number of turns, or the layers would drift apart.
    expect(((s.length / RATE) * hz) / v.cylinders).toBeCloseTo(Math.round(((s.length / RATE) * hz) / v.cylinders), 1);
  }
});

/** Writes down what it is told to play. */
function recorder() {
  const played: string[] = [], loops: Record<string, number> = {};
  let hz = 0;
  const sound = { fit() {}, play: (n: string) => { played.push(n); }, set: (n: string, g: number) => { loops[n] = g; }, rev: (g: number, h: number) => { loops.engine = g; hz = h; } };
  return { sound: sound as unknown as Sound, played, loops, get hz() { return hz; } };
}
function ride(t = tuned(), seed = 1) {
  const s = new Simulation(t, seed), r = recorder(), flames: number[] = [], d = new DriveSounds(r.sound, s, t, (n) => flames.push(n));
  return { s, r, flames, go(seconds: number, gas: boolean, brake = false) {
    for (let i = 0; i < seconds * 60; i++) { for (let k = 0; k < 2; k++) s.step({ gas, brake }); d.update(1 / 60, { gas, brake }); s.car.shock = 0; for (const e of s.takeEvents()) d.heard(e); }
  } };
}

describe('what a run sounds like', () => {
  it('idles, then revs with the gas', () => {
    const { r, go } = ride();
    go(0.5, false);
    const idle = r.hz, quiet = r.loops.engine!;
    expect(quiet).toBeGreaterThan(0);
    go(1, true);
    expect(r.hz).toBeGreaterThan(idle * 1.3);
    expect(r.loops.engine).toBeGreaterThan(quiet);
  });

  it('the engine dies with the fuel, and a sad horn follows', () => {
    const t = tuned();
    t.fuel.capacity = 0.5;
    const { s, r, go } = ride(t);
    go(20, true);
    expect(s.state).toBe('stopped');
    expect(r.loops.engine).toBe(0);
    expect(r.played.filter((n) => n === 'sputter' || n === 'womp')).toEqual(['sputter', 'womp']);
  });

  it('the police are heard coming, and stop once they have you', () => {
    const t = tuned(), s = new Simulation(t, 2, noBoosts(), policeTuning(DEFAULT_TUNING, t, cloneTuning())), r = recorder(), d = new DriveSounds(r.sound, s, t);
    const go = (seconds: number, gas: boolean) => { for (let i = 0; i < seconds * 60; i++) { for (let k = 0; k < 2; k++) s.step({ gas, brake: false }); d.update(1 / 60, { gas, brake: false }); for (const e of s.takeEvents()) d.heard(e); } };
    go(0.3, true);
    expect(r.loops.siren).toBe(0);
    go(4.5, false);
    expect(r.loops.siren).toBeGreaterThan(0.1);
    go(20, false);
    expect(s.state).toBe('busted');
    expect(r.loops.siren).toBe(0);
    expect(r.played.filter((n) => n === 'busted')).toHaveLength(1);
  });

  it('a wreck is loud, once', () => {
    const { s, r, go } = ride();
    go(0.3, true);
    (s as unknown as { headHit: boolean }).headHit = true;
    go(2, true);
    expect(r.played.filter((n) => n === 'smash')).toHaveLength(1);
    expect(r.loops.engine).toBe(0);
  });

  it('the moon has no air to hear, and snow does not squeal', () => {
    for (const map of MAP_IDS) {
      const { r, go } = ride(tuned('banger', map));
      let skid = 0, wind = 0;
      for (let i = 0; i < 40; i++) { go(0.05, i < 30, i >= 30); skid = Math.max(skid, r.loops.skid!); wind = Math.max(wind, r.loops.wind!); }
      expect(wind > 0).toBe(map !== 'moon');
      if (map === 'snow' || map === 'moon') expect(skid).toBe(0);
    }
  });

  it('turbo cars spool and shift, only the Tax Evader fires anti-lag', () => {
    for (const car of CAR_IDS) {
      const t = tuned(car);
      t.terrain.flatStart = 1e6; t.hazards.density = 0;
      const { r, flames, go } = ride(t), turbo = t.voice.turbo > 0, did = (n: string) => r.played.filter((p) => p === n).length;
      go(3, true);
      expect((r.loops.spool ?? 0) > 0.03).toBe(turbo);
      // The jet and the rocket have hardly any gears to shift.
      if (t.voice.gears > 2) expect(did('shift') >= 2).toBe(turbo);
      expect(did('bang')).toBe(0);
      go(3, false);
      expect(did('turbo')).toBe(turbo ? 1 : 0);
      expect(did('bang') >= 2).toBe(car === 'evader');
      const bangs = did('bang');
      expect(flames.length).toBe(car === 'evader' ? bangs + did('shift') : 0);
      go(2, false);
      expect(did('bang')).toBe(bangs);
      expect(r.loops.spool ?? 0).toBeLessThan(0.01);
    }
  });

  it('does not change the drive', () => {
    const a = ride(), b = new Simulation(tuned(), 1);
    a.go(4, true);
    for (let i = 0; i < 480; i++) b.step({ gas: true, brake: false });
    expect(a.s.car.position.x).toBe(b.car.position.x);
  });
});

it('sound is on unless it was switched off', () => {
  expect(readSave(null, 8).sound).toBe(true);
  expect(readSave('{"coins":5}', 8).sound).toBe(true);
  expect(readSave('{"sound":false}', 8).sound).toBe(false);
});
