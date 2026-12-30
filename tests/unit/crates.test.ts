import { describe, expect, it } from 'vitest';
import { CARS, CAR_IDS, CRATES, CRATE_IDS, GIZMOS, GIZMO_IDS, RARITIES, cloneTuning } from '../../src/config/tuning';
import { buyCrate, carRarity, fit, openCrate, type Find } from '../../src/game/Crates';
import { emptySave, readSave } from '../../src/save/SaveStore';

/** The same luck every time. */
function dice(seed: number): () => number { let a = seed; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const rank = (f: Find) => RARITIES.indexOf(f.rarity);

describe('crates', () => {
  it('cost coins, wait to be opened, and cannot be opened twice', () => {
    const save = emptySave();
    expect(save.crates.lost).toBe(1); // The welcome one.
    expect(buyCrate(save, 'lost')).toBe(false);
    save.coins = CRATES.lost.price + 5;
    expect(buyCrate(save, 'lost')).toBe(true);
    expect([save.coins, save.crates.lost]).toEqual([5, 2]);
    expect(openCrate(save, 'lost', dice(1))).toHaveLength(1);
    expect(openCrate(save, 'lost', dice(2))).toHaveLength(1);
    expect(openCrate(save, 'lost', dice(3))).toEqual([]);
    expect(openCrate(save, 'auction', dice(3))).toEqual([]);
  });

  it('chances add up, and match what comes out', () => {
    for (const id of CRATE_IDS) {
      const { odds, items, car } = CRATES[id];
      expect(odds.reduce((a, b) => a + b, 0)).toBeCloseTo(1);
      const random = dice(7), seen = [0, 0, 0, 0], n = 4000;
      let cars = 0;
      for (let i = 0; i < n; i++) {
        const save = emptySave();
        save.crates = { [id]: 1 };
        const finds = openCrate(save, id, random);
        expect(finds).toHaveLength(items);
        expect(Math.max(...finds.map(rank))).toBeGreaterThanOrEqual(finds.some((f) => f.kind === 'car') ? 0 : RARITIES.indexOf(CRATES[id].least));
        for (const f of finds) if (f.kind === 'car') cars++; else seen[rank(f)]!++;
      }
      expect(cars / n).toBeCloseTo(car, 1);
      const all = seen.reduce((a, b) => a + b, 0);
      // The promise of something good only ever moves things up.
      expect(seen[3]! / all).toBeGreaterThan(odds[3]! * 0.7);
      expect(seen[0]! / all).toBeLessThan(odds[0]! * 1.1);
    }
  });

  it('cars are new ones, within the price, and really owned', () => {
    const random = dice(11);
    for (const id of CRATE_IDS) {
      const save = emptySave();
      save.crates = { [id]: 5000 };
      const got: string[] = [];
      while (save.crates[id]) for (const f of openCrate(save, id, random)) if (f.kind === 'car') { got.push(f.id); expect(CARS[f.id].price).toBeLessThanOrEqual(CRATES[id].carUpTo); expect(f.rarity).toBe(carRarity(f.id)); }
      expect(new Set(got).size).toBe(got.length);
      expect(got.length).toBe(CAR_IDS.filter((c) => c !== 'banger' && CARS[c].price <= CRATES[id].carUpTo).length);
      for (const c of got) expect(save.cars[c as 'banger']).toBeTruthy();
    }
  });

  it('spare parts never earn back what a crate costs', () => {
    for (const id of CRATE_IDS) {
      const save = emptySave(), n = 3000;
      for (const g of GIZMO_IDS) save.gizmos[g] = 99;
      for (const c of CAR_IDS) save.cars[c] = save.cars.banger!;
      save.crates = { [id]: n };
      const random = dice(5);
      for (let i = 0; i < n; i++) openCrate(save, id, random);
      expect(save.coins / n).toBeLessThan(CRATES[id].price * 0.5);
      expect(save.coins).toBeGreaterThan(0);
    }
  });

  it('gadgets go on the car while there is room, three at most', () => {
    const save = emptySave(), slots = cloneTuning().gizmos.slots;
    save.crates = { locker: 60 };
    const random = dice(9);
    while (save.crates.locker) openCrate(save, 'locker', random);
    expect(save.fitted).toHaveLength(slots);
    const other = GIZMO_IDS.find((g) => save.gizmos[g] && !save.fitted.includes(g))!;
    expect(fit(save, other)).toBe(false);
    expect(fit(save, save.fitted[0]!)).toBe(true);
    expect(fit(save, other)).toBe(true);
    expect(fit(emptySave(), 'undo')).toBe(false);
    for (const r of RARITIES) expect(GIZMO_IDS.some((g) => GIZMOS[g].rarity === r)).toBe(true);
  });

  it('survive any save, and old saves get the welcome crate', () => {
    expect(readSave('{"coins":4}', 8).crates).toEqual({ lost: 1 });
    expect(readSave('{"crates":{}}', 8).crates).toEqual({});
    const s = readSave('{"crates":{"lost":-2,"locker":3,"x":1},"gizmos":{"glider":2.7,"undo":"x","y":4},"fitted":["undo","glider","glider","sink",7]}', 8);
    expect([s.crates, s.gizmos, s.fitted]).toEqual([{ locker: 3 }, { glider: 2 }, ['glider']]);
    expect(readSave(JSON.stringify(s), 8)).toEqual(s);
  });
});
