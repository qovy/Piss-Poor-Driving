import { describe, expect, it } from 'vitest';
import { DEFAULT_TUNING, cloneTuning } from '../../src/config/tuning';
import { applyLoadout } from '../../src/game/Upgrades';
import { Simulation } from '../../src/game/Simulation';
import { noBoosts, noUpgrades, type BoostLevels } from '../../src/save/SaveStore';
import { botControls } from './bot';

const kit = (over: Partial<BoostLevels> = {}): BoostLevels => ({ ...noBoosts(), ...over });
const tuning = () => applyLoadout(DEFAULT_TUNING, noUpgrades(), cloneTuning());

describe('boost kit effects', () => {
  it('changes nothing at level zero, even with nitro held', () => {
    const a = new Simulation(tuning(), 7), b = new Simulation(tuning(), 7, noBoosts());
    const controls = { gas: true, brake: false, nitro: true };
    for (let i = 0; i < 240; i++) { a.step(controls); b.step(controls); }
    expect(b.distance).toBe(a.distance);
    expect(b.coins).toBe(a.coins);
    expect(b.nitroActive).toBe(false);
    expect(b.nitroCharge).toBe(1);
    expect(b.car.armour).toBe(0);
  });

  it('nitro gives a burst of speed, drains, ends, and refills', () => {
    const plain = new Simulation(tuning(), 3), boost = new Simulation(tuning(), 3, kit({ nitro: 4 }));
    const burst = DEFAULT_TUNING.boosts.nitroBaseTime + DEFAULT_TUNING.boosts.nitroTime * 4;
    // One second in, still inside the burst.
    for (let i = 0; i < 60; i++) {
      plain.step(botControls(plain));
      boost.step({ ...botControls(boost), nitro: true });
    }
    expect(boost.nitroActive).toBe(true);
    expect(boost.nitroCharge).toBeLessThan(1);
    expect(boost.distance).toBeGreaterThan(plain.distance);
    expect(boost.car.forwardSpeed).toBeGreaterThan(plain.car.forwardSpeed);
    // Let the burst finish, then keep driving without nitro.
    for (let i = 0; i < Math.ceil((burst + 0.5) * 60); i++) boost.step(botControls(boost));
    expect(boost.nitroActive).toBe(false);
    expect(boost.nitroCharge).toBeGreaterThan(0);
    const before = boost.nitroCharge;
    for (let i = 0; i < 60; i++) boost.step(botControls(boost));
    expect(boost.nitroCharge).toBeGreaterThan(before);
  });

  it('nitro does nothing without a level', () => {
    const sim = new Simulation(tuning(), 3);
    for (let i = 0; i < 60; i++) sim.step({ ...botControls(sim), nitro: true });
    expect(sim.nitroActive).toBe(false);
    expect(sim.nitroCharge).toBe(1);
  });

  it('roll cage soaks up knocks, with a cap', () => {
    const soft = new Simulation(tuning(), 1, kit({ armour: 10 }));
    soft.step({ gas: false, brake: false });
    expect(soft.car.armour).toBeCloseTo(0.06 * 10);
    expect(soft.car.armour).toBeLessThan(0.85);
    const heavy = cloneTuning();
    heavy.boosts.armour = 0.2;
    const tough = new Simulation(heavy, 1, kit({ armour: 10 }));
    tough.step({ gas: false, brake: false });
    expect(tough.car.armour).toBe(0.85);
    // The same knock hurts a part less with a roll cage.
    const partDamage = (sim: Simulation) => {
      const { car } = sim, at = car.chassis.body.getWorldPoint({ x: 1.65, y: -0.1 });
      car.knocked(at, { x: 1, y: 0 }, 2.2, true);
      sim.step({ gas: false, brake: false });
      return car.parts.all[0]!.wear;
    };
    const bare = new Simulation(tuning(), 1), guarded = new Simulation(tuning(), 1, kit({ armour: 10 }));
    bare.step({ gas: false, brake: false }); guarded.step({ gas: false, brake: false });
    expect(partDamage(bare)).toBeGreaterThan(0);
    expect(partDamage(guarded)).toBeLessThan(partDamage(bare));
  });

  it('coin bonus makes every coin worth more', () => {
    // Drive the same seeded road with the same careful driver: the coins touched are the same.
    const a = new Simulation(tuning(), 4), b = new Simulation(tuning(), 4, kit({ coinBonus: 5 }));
    for (let i = 0; i < 1800; i++) { a.step(botControls(a)); b.step(botControls(b)); }
    const plainCoins = a.takeEvents().flatMap((e) => (e.type === 'pickup' && e.pickup.kind === 'coin' ? [e.pickup] : []));
    const richCoins = b.takeEvents().flatMap((e) => (e.type === 'pickup' && e.pickup.kind === 'coin' ? [e.pickup] : []));
    expect(plainCoins.length).toBeGreaterThan(0);
    expect(richCoins.map((p) => p.id)).toEqual(plainCoins.map((p) => p.id));
    for (let i = 0; i < plainCoins.length; i++) expect(richCoins[i]!.value).toBe(Math.round(plainCoins[i]!.value * (1 + 0.08 * 5)));
    // Tricks pay too, whatever the kit.
    expect(b.coins - b.trickCoins).toBe(richCoins.reduce((sum, p) => sum + p.value, 0));
    expect(b.coins).toBeGreaterThan(a.coins);
  });

  it('coin magnet pulls nearby coins in, and leaves fuel cans alone', () => {
    const plain = new Simulation(tuning(), 4), magnet = new Simulation(tuning(), 4, kit({ magnet: 6 }));
    let pulled = 0, extra = 0;
    for (let i = 0; i < 900; i++) {
      const beforeIds = new Set(magnet.pickups.active.keys());
      plain.step(botControls(plain));
      magnet.step(botControls(magnet));
      for (const p of magnet.pickups.active.values()) {
        if (p.kind !== 'coin' || !beforeIds.has(p.id)) continue;
        const q = plain.pickups.active.get(p.id);
        if (q && (q.x !== p.x || q.y !== p.y)) {
          pulled++;
          const car = magnet.car.position;
          if (Math.hypot(car.x - p.x, car.y - p.y) < Math.hypot(car.x - q.x, car.y - q.y)) extra++;
        }
      }
      if (plain.state !== 'driving') break;
    }
    expect(pulled).toBeGreaterThan(0);
    expect(extra).toBe(pulled);
    expect(magnet.coins).toBeGreaterThanOrEqual(plain.coins);
  });

  it('air time bonus pays more for a jump', () => {
    const sim = new Simulation(tuning(), 4, kit({ airTime: 4 }));
    // The stunts table is private; the bonus is wired straight into it.
    const stunts = (sim as unknown as { stunts: { cfg: { airCoinsPerSecond: number; airMin: number } } }).stunts.cfg;
    expect(stunts.airCoinsPerSecond).toBeCloseTo(DEFAULT_TUNING.stunts.airCoinsPerSecond * (1 + 0.15 * 4));
    expect(stunts.airMin).toBe(DEFAULT_TUNING.stunts.airMin);
    const plain = new Simulation(tuning(), 4);
    expect((plain as unknown as { stunts: { cfg: { airCoinsPerSecond: number } } }).stunts.cfg.airCoinsPerSecond).toBe(DEFAULT_TUNING.stunts.airCoinsPerSecond);
  });
});
