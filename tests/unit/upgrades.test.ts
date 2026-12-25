import { describe, expect, it } from 'vitest';
import { DEFAULT_TUNING, cloneTuning } from '../../src/config/tuning';
import { applyLoadout, buyUpgrade, upgradeCost } from '../../src/game/Upgrades';
import { UPGRADE_IDS, emptySave, noUpgrades, type UpgradeLevels } from '../../src/save/SaveStore';
import { Simulation } from '../../src/game/Simulation';
import { CAUTIOUS } from './fairness';
import { botControls } from './bot';

const cfg = DEFAULT_TUNING.upgrades;
const levels = (over: Partial<UpgradeLevels> = {}): UpgradeLevels => ({ ...noUpgrades(), ...over });
const tuned = (over: Partial<UpgradeLevels>) => applyLoadout(DEFAULT_TUNING, levels(over), cloneTuning());

describe('buying upgrades', () => {
  it('takes the coins and adds a level', () => {
    const s = emptySave();
    const cost = upgradeCost(cfg, 0)!;
    s.coins = cost + 7;
    expect(buyUpgrade(s, 'engine', cfg)).toBe(true);
    expect(s.coins).toBe(7);
    expect(s.cars.banger).toEqual(levels({ engine: 1 }));
  });

  it('refuses when short of coins or fully upgraded', () => {
    const s = emptySave();
    s.coins = upgradeCost(cfg, 0)! - 1;
    expect(buyUpgrade(s, 'tank', cfg)).toBe(false);
    s.coins = 1e6;
    s.cars.banger!.tank = cfg.maxLevel;
    const before = structuredClone(s);
    expect(buyUpgrade(s, 'tank', cfg)).toBe(false);
    expect(s).toEqual(before);
  });

  it('costs more every level', () => {
    for (let l = 1; l < cfg.maxLevel; l++) expect(upgradeCost(cfg, l)!).toBeGreaterThan(upgradeCost(cfg, l - 1)!);
  });
});

describe('upgrade effects', () => {
  it('changes nothing at level zero, and never edits the base values', () => {
    const base = structuredClone(DEFAULT_TUNING);
    expect(tuned({})).toEqual(base);
    tuned({ engine: 8, tyres: 8, tank: 8, suspension: 8 });
    expect(DEFAULT_TUNING).toEqual(base);
  });

  it('does not stack when applied twice', () => {
    const out = cloneTuning();
    const l = levels({ engine: 3 });
    applyLoadout(DEFAULT_TUNING, l, out);
    const once = structuredClone(out);
    expect(applyLoadout(DEFAULT_TUNING, l, out)).toEqual(once);
  });

  it('improves the right things', () => {
    expect(tuned({ engine: 1 }).engine.torque).toBeGreaterThan(DEFAULT_TUNING.engine.torque);
    expect(tuned({ suspension: 1 }).suspension.damping).toBeGreaterThan(DEFAULT_TUNING.suspension.damping);
    expect(tuned({ tyres: 1 }).tyres.grip).toBeGreaterThan(DEFAULT_TUNING.tyres.grip);
    expect(tuned({ tank: 1 }).fuel.capacity).toBeGreaterThan(DEFAULT_TUNING.fuel.capacity);
  });

  it('a maxed engine really is faster and tyres really stop sooner', () => {
    const run = (over: Partial<UpgradeLevels>) => {
      const t = tuned(over);
      t.terrain.flatStart = 1e6; t.hazards.density = 0;
      const s = new Simulation(t, 1);
      for (let i = 0; i < 120 * 6; i++) s.step({ gas: true, brake: false });
      const speed = s.car.velocity.x, from = s.car.position.x;
      for (let i = 0; i < 120 * 6 && s.car.velocity.x > 1; i++) s.step({ gas: false, brake: true });
      expect(s.state).toBe('driving');
      return { speed, stop: (s.car.position.x - from) / speed ** 2 };
    };
    const stock = run({});
    expect(run({ engine: cfg.maxLevel }).speed).toBeGreaterThan(stock.speed * 1.2);
    const m = cfg.maxLevel;
    run({ engine: m, tyres: m });
    run({ engine: m, tyres: m, suspension: m, tank: m });
    expect(run({ tyres: cfg.maxLevel }).stop).toBeLessThan(stock.stop * 0.95);
  });

  it.each(UPGRADE_IDS)('a maxed %s alone still leaves the road drivable', (id) => {
    for (const seed of [2, 5, 11, 17, 24]) {
      const t = tuned({ [id]: cfg.maxLevel });
      t.fuel.capacity = 1e9;
      const s = new Simulation(t, seed);
      for (let i = 0; i < 120 * 180 && s.state === 'driving' && s.distance < 800; i++) {
        const c = botControls(s);
        if (!s.car.airborne && s.car.velocity.x > CAUTIOUS) c.gas = false;
        s.step(c);
      }
      expect(`${seed} ${s.state} ${s.distance >= 800 ? 'ok' : s.distance}`).toBe(`${seed} driving ok`);
    }
  }, 30000);
});
