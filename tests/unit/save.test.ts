import { describe, expect, it } from 'vitest';
import { SAVE_KEY, SaveStore, emptySave, noUpgrades, readSave } from '../../src/save/SaveStore';

const memory = (start: Record<string, string> = {}) => {
  const m = new Map(Object.entries(start));
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } };
};

describe('save data', () => {
  it('survives a reload', () => {
    const disk = memory();
    const a = new SaveStore(disk, 8);
    a.addCoins(120.9);
    a.recordDistance(345.7);
    a.data.cars.banger!.tyres = 3;
    a.write();
    const b = new SaveStore(disk, 8);
    expect(b.data).toEqual({ ...emptySave(), coins: 120, maps: { country: 345 }, cars: { banger: { ...noUpgrades(), tyres: 3 } } });
  });

  it('only raises the best distance', () => {
    const s = new SaveStore(memory(), 8);
    expect(s.recordDistance(100)).toBe(true);
    expect(s.recordDistance(100.9)).toBe(false);
    expect(s.recordDistance(50)).toBe(false);
    expect(s.best()).toBe(100);
  });

  it.each([null, '', '{', 'null', '5', '[]', '"hi"', '{"upgrades":7}'])('starts fresh from unusable data: %s', (text) => {
    expect(readSave(text, 8)).toEqual(emptySave());
  });

  it('keeps the good parts of damaged data and clamps the rest', () => {
    const s = readSave('{"coins":50,"best":-9,"upgrades":{"engine":99,"tank":"x","tyres":2.9,"boat":4}}', 8);
    expect(s).toEqual({ ...emptySave(), coins: 50, cars: { banger: { ...noUpgrades(), engine: 8, tyres: 2 } } });
    expect(readSave('{"coins":1e999}', 8).coins).toBe(0);
  });

  it('brings a version 1 save along: upgrades go to the first car, best to the first map', () => {
    const s = readSave('{"version":1,"coins":70,"best":812,"upgrades":{"engine":2,"suspension":0,"tyres":1,"tank":3}}', 8);
    expect(s).toEqual({ ...emptySave(), coins: 70, maps: { country: 812 }, cars: { banger: { engine: 2, suspension: 0, tyres: 1, tank: 3 } } });
  });

  it('keeps renamed cars from older saves, with everything bought for them', () => {
    const levels = { engine: 4, suspension: 1, tyres: 2, tank: 3 }, kit = { magnet: 1, nitro: 5, airTime: 0, coinBonus: 2, armour: 0 };
    const old = JSON.stringify({ version: 3, car: 'jesko', cars: { banger: noUpgrades(), chiron: levels, jesko: levels }, boosts: { chiron: kit, jesko: kit }, custom: { jesko: { paint: 'grape' } } });
    const s = readSave(old, 8);
    expect(s.car).toBe('flightrisk');
    expect(s.cars).toEqual({ banger: noUpgrades(), mortgage: levels, flightrisk: levels });
    expect(s.boosts.mortgage).toEqual(kit);
    expect(s.boosts.flightrisk).toEqual(kit);
    expect(s.custom.flightrisk?.paint).toBe('grape');
    expect(readSave(JSON.stringify(s), 8)).toEqual(s);
  });

  it('keeps bests per map', () => {
    const s = new SaveStore(memory(), 8);
    s.recordDistance(500);
    s.data.maps.snow = 0;
    s.data.map = 'snow';
    expect(s.recordDistance(80)).toBe(true);
    expect(s.data.maps).toEqual({ country: 500, snow: 80 });
  });

  it('remembers the driver and repairs a damaged look', () => {
    const shop = memory(), s = new SaveStore(shop, 8);
    Object.assign(s.data.look, { body: 'girl', skin: 5, hair: 5, shirt: 3, hat: 'cone' });
    s.write();
    expect(new SaveStore(shop, 8).data.look).toEqual({ body: 'girl', skin: 5, hair: 5, shirt: 3, hat: 'cone' });
    expect(readSave('{"look":{"body":"dog","skin":99,"hair":-1,"shirt":1.5,"hat":"crown"}}', 8).look).toEqual({ ...emptySave().look, hat: 'crown' });
    expect(readSave('{"look":7}', 8).look).toEqual(emptySave().look);
  });

  it('never selects a car or map the player does not own, or that does not exist', () => {
    expect(readSave('{"car":"icecream","map":"moon"}', 8)).toEqual(emptySave());
    expect(readSave('{"car":"tank","map":"sea","cars":{"tank":{}},"maps":{"sea":3}}', 8)).toEqual(emptySave());
    const s = readSave('{"car":"bathtub","map":"snow","cars":{"bathtub":{"tyres":1}},"maps":{"snow":12}}', 8);
    expect([s.car, s.map, s.cars.bathtub!.tyres, s.maps.snow]).toEqual(['bathtub', 'snow', 1, 12]);
    expect(s.cars.banger).toEqual(noUpgrades());
  });

  it('keeps working when storage is blocked or full', () => {
    const angry = { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('full'); } };
    const s = new SaveStore(angry, 8);
    s.addCoins(5);
    expect(() => s.write()).not.toThrow();
    expect(new SaveStore(null, 8).data).toEqual(emptySave());
    expect(memory({ [SAVE_KEY]: '{"coins":3}' }).getItem(SAVE_KEY)).toBe('{"coins":3}');
  });
});
