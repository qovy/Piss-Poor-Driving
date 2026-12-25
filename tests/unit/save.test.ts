import { describe, expect, it } from 'vitest';
import { SAVE_KEY, SaveStore, emptySave, readSave } from '../../src/save/SaveStore';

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
    a.data.upgrades.tyres = 3;
    a.write();
    const b = new SaveStore(disk, 8);
    expect(b.data).toEqual({ version: 1, coins: 120, best: 345, upgrades: { engine: 0, suspension: 0, tyres: 3, tank: 0 } });
  });

  it('only raises the best distance', () => {
    const s = new SaveStore(memory(), 8);
    expect(s.recordDistance(100)).toBe(true);
    expect(s.recordDistance(100.9)).toBe(false);
    expect(s.recordDistance(50)).toBe(false);
    expect(s.data.best).toBe(100);
  });

  it.each([null, '', '{', 'null', '5', '[]', '"hi"', '{"upgrades":7}'])('starts fresh from unusable data: %s', (text) => {
    expect(readSave(text, 8)).toEqual(emptySave());
  });

  it('keeps the good parts of damaged data and clamps the rest', () => {
    const s = readSave('{"coins":50,"best":-9,"upgrades":{"engine":99,"tank":"x","tyres":2.9,"boat":4}}', 8);
    expect(s).toEqual({ version: 1, coins: 50, best: 0, upgrades: { engine: 8, suspension: 0, tyres: 2, tank: 0 } });
    expect(readSave('{"coins":1e999}', 8).coins).toBe(0);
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
