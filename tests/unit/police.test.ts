import { describe, expect, it } from 'vitest';
import { CAR_IDS, DEFAULT_TUNING, MAP_IDS, cloneTuning, type CarId, type MapId, type Tuning } from '../../src/config/tuning';
import { Simulation } from '../../src/game/Simulation';
import { applyLoadout, policeTuning } from '../../src/game/Upgrades';
import { SaveStore, noBoosts, noUpgrades, readSave } from '../../src/save/SaveStore';
import { botControls } from './bot';

function chase(seed: number, car: CarId = 'banger', map: MapId = 'country', edit: (own: Tuning, cop: Tuning) => void = () => {}, levels = noUpgrades()) {
  const own = applyLoadout(DEFAULT_TUNING, levels, cloneTuning(), car, map), cop = policeTuning(DEFAULT_TUNING, own, cloneTuning(), map);
  edit(own, cop);
  return new Simulation(own, seed, noBoosts(), cop);
}
const IDLE = { gas: false, brake: false }, GAS = { gas: true, brake: false };
const median = (n: number[]) => n.sort((a, b) => a - b)[n.length >> 1]!;

describe('a police chase', () => {
  it('leaves an ordinary run alone', () => {
    const s = new Simulation(cloneTuning(), 1);
    expect(s.police).toBeNull();
  });

  it('waits for the player to set off, then busts one who stops', () => {
    const s = chase(2);
    for (let i = 0; i < 120 * 8; i++) s.step(IDLE);
    expect(s.police!.cops.length).toBe(0);
    for (let i = 0; i < 120 && s.state === 'driving'; i++) s.step(GAS);
    while (s.state === 'driving' && s.time < 45) s.step({ gas: false, brake: s.car.velocity.x > 1 });
    expect(s.state).toBe('busted');
    expect(s.police!.grip).toBe(1);
    expect(s.takeEvents().at(-1)).toEqual({ type: 'end', state: 'busted' });
    // Parked for the photographs.
    for (let i = 0; i < 240; i++) s.step(GAS);
    expect(s.car.velocity.length()).toBeLessThan(0.5);
  });

  it('finds a player who never leaves the start', () => {
    const s = chase(2);
    s.step(GAS);
    while (s.state === 'driving' && s.time < 30) s.step(IDLE);
    expect(s.state).toBe('busted');
  });

  it('never shoves the player', () => {
    // Flat and empty, and bumps switched off: with or without the police the car must move exactly the same.
    const flat = (own: Tuning, cop: Tuning) => { for (const t of [own, cop]) { t.terrain.flatStart = 1e6; t.hazards.density = 0; } cop.chase.ramEvery = 1e9; cop.chase.shy = 0; own.chase.bustTime = cop.chase.bustTime = 1e9; };
    const with_ = chase(1, 'banger', 'country', flat), t = cloneTuning();
    flat(t, cloneTuning());
    const without = new Simulation(t, 1);
    let nearest = Infinity;
    for (let i = 0; i < 120 * 20; i++) {
      const c = { gas: with_.car.velocity.x < 4, brake: false };
      with_.step(c); without.step(c);
      nearest = Math.min(nearest, with_.police!.gap);
      expect(with_.car.position.x).toBe(without.car.position.x);
      expect(with_.car.position.y).toBe(without.car.position.y);
    }
    expect(nearest).toBeLessThan(1.5);
  });

  it('only dents the car it bumps into', () => {
    const s = chase(1, 'banger', 'country', (own, cop) => { for (const t of [own, cop]) { t.terrain.flatStart = 1e6; t.hazards.density = 0; t.chase.bustTime = 1e9; t.chase.shy = 0; } });
    let jolt = 0, knocked = false, before = 0;
    for (let i = 0; i < 120 * 20; i++) {
      s.car.shock = 0;
      s.step({ gas: s.car.velocity.x < 4, brake: false });
      if (s.car.shock > 0 && s.police!.gap < 2) { knocked = true; jolt = Math.max(jolt, Math.abs(s.car.velocity.x - before)); }
      before = s.car.velocity.x;
    }
    expect(knocked).toBe(true);
    expect(jolt).toBeLessThan(0.2);
    expect(s.state).toBe('driving');
  });

  it('pays for a police car that writes itself off, and clears the wreck away', () => {
    const s = chase(1, 'banger', 'country', (own, cop) => { for (const t of [own, cop]) { t.terrain.flatStart = 1e6; t.hazards.density = 0; } });
    while (!s.police!.cops.length && s.time < 20) s.step(GAS);
    s.takeEvents();
    const { car } = s.police!.cops[0]!, bodies = () => { let n = 0; for (let b = s.world.getBodyList(); b; b = b.getNext()) n++; return n; };
    car.roofHit = true;
    s.step(GAS);
    const paid = s.takeEvents().flatMap((e) => (e.type === 'stunt' && e.stunt.kind === 'cop' ? [e.stunt] : []));
    expect(paid.map((p) => p.coins / Math.min(p.combo, DEFAULT_TUNING.stunts.comboMax))).toEqual([DEFAULT_TUNING.chase.wreckPay * DEFAULT_TUNING.coins.value]);
    expect(car.parts.all.every((p) => p.state === 'off')).toBe(true);
    const full = bodies();
    while (s.police!.cops.some((c) => c.car === car) && s.time < 40) s.step(GAS);
    expect(s.police!.cops.some((c) => c.car === car)).toBe(false);
    expect(bodies()).toBeLessThan(full + 6);
    expect(s.state).toBe('driving');
  });

  it('floors it into trouble like any other run', () => {
    const far = [1, 2, 3, 4, 5, 6, 7].map((seed) => { const s = chase(seed); while (s.state === 'driving' && s.time < 90) s.step(GAS); return s.distance; });
    expect(median(far)).toBeLessThan(300);
  }, 60000);

  // Careful is not enough for ever, but it must be a proper chase in every car and on every map.
  it.each(MAP_IDS)('gives a careful driver a fair run on %s', (map) => {
    const far = [1, 2, 3, 4, 5].map((seed) => {
      const s = chase(seed, 'banger', map);
      while (s.state === 'driving' && s.distance < 600 && s.time < 150) s.step(botControls(s));
      expect(['driving', 'busted']).toContain(s.state);
      return s.distance;
    });
    expect(Math.min(...far)).toBeGreaterThan(120);
    expect(median(far)).toBeGreaterThan(220);
  }, 90000);

  it.each(CAR_IDS)('gives a %s a fair run', (car) => {
    const far = [1, 2, 3].map((seed) => {
      const s = chase(seed, car);
      while (s.state === 'driving' && s.distance < 600 && s.time < 150) s.step(botControls(s));
      expect(['driving', 'busted']).toContain(s.state);
      return s.distance;
    });
    expect(median(far)).toBeGreaterThan(220);
  }, 90000);

  it('keeps up with a fully upgraded car', () => {
    const levels = { engine: 8, suspension: 8, tyres: 8, tank: 8 }, own = applyLoadout(DEFAULT_TUNING, levels, cloneTuning(), 'flightrisk'), cop = policeTuning(DEFAULT_TUNING, own, cloneTuning());
    expect(cop.engine.topSpeed).toBeGreaterThan(own.engine.topSpeed);
    expect(cop.engine.torque).toBeGreaterThan(policeTuning(DEFAULT_TUNING, DEFAULT_TUNING, cloneTuning()).engine.torque);
  });
});

it('chases keep their own best distance', () => {
  let kept: string | null = null;
  const store = new SaveStore({ getItem: () => kept, setItem: (_, v) => { kept = v; } }, 8);
  expect(store.recordDistance(300.7, true)).toBe(true);
  expect([store.best(), store.best(true)]).toEqual([0, 300]);
  store.write();
  const back = readSave(kept, 8);
  expect([back.maps.country, back.chase.country]).toEqual([0, 300]);
  // Nonsense, and maps that are not owned, are dropped.
  expect(readSave(JSON.stringify({ ...back, chase: { country: 'far', desert: 90 } }), 8).chase).toEqual({});
  expect(readSave(JSON.stringify({ ...back, chase: undefined }), 8).chase).toEqual({});
});
