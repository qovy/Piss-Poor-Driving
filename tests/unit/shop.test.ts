import { describe, expect, it } from 'vitest';
import { CARS, CAR_IDS, DEFAULT_TUNING, MAPS, MAP_IDS, cloneTuning } from '../../src/config/tuning';
import { applyLoadout, buyUpgrade, chooseCar, chooseMap } from '../../src/game/Upgrades';
import { emptySave, noUpgrades } from '../../src/save/SaveStore';

describe('unlocking cars and maps', () => {
  it('charges once, then switching is free', () => {
    const s = emptySave();
    s.coins = CARS.trolley.price + MAPS.snow.price + 5;
    expect(chooseCar(s, 'trolley')).toBe(true);
    expect(chooseMap(s, 'snow')).toBe(true);
    expect([s.coins, s.car, s.map]).toEqual([5, 'trolley', 'snow']);
    expect(chooseCar(s, 'banger') && chooseCar(s, 'trolley') && chooseMap(s, 'country') && chooseMap(s, 'snow')).toBe(true);
    expect(s.coins).toBe(5);
  });

  it('changes nothing when short of coins', () => {
    const s = emptySave();
    s.coins = 10;
    const before = structuredClone(s);
    expect(chooseCar(s, 'bathtub')).toBe(false);
    expect(chooseMap(s, 'moon')).toBe(false);
    expect(s).toEqual(before);
  });

  it('upgrades only the car being driven', () => {
    const s = emptySave();
    s.coins = 1e5;
    chooseCar(s, 'bathtub');
    buyUpgrade(s, 'engine', DEFAULT_TUNING.upgrades);
    expect(s.cars).toEqual({ banger: noUpgrades(), bathtub: { ...noUpgrades(), engine: 1 } });
  });

  it('starts with exactly one free car and one free map', () => {
    expect(CAR_IDS.filter((c) => CARS[c].price === 0)).toEqual(['banger']);
    expect(MAP_IDS.filter((m) => MAPS[m].price === 0)).toEqual(['country']);
  });

  it('leaves nothing behind when switching back', () => {
    const out = cloneTuning();
    for (const c of CAR_IDS) for (const m of MAP_IDS) applyLoadout(DEFAULT_TUNING, noUpgrades(), out, c, m);
    expect(applyLoadout(DEFAULT_TUNING, noUpgrades(), out)).toEqual(DEFAULT_TUNING);
  });
});
