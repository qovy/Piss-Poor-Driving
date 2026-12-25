import { expect, it } from 'vitest';
import { CODES, fingerprint, redeem, tidy } from '../../src/game/codes';
import { SAVE_KEY, SaveStore, emptySave } from '../../src/save/SaveStore';

it('pays each code once, however it is typed, and remembers it', async () => {
  const codes = new Map([[await fingerprint('TESTONLY1'), 700], [await fingerprint('TESTONLY2'), 30]]);
  const store = new Map<string, string>();
  const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); } };
  const s = new SaveStore(storage, 8);
  expect(await redeem(s.data, ' test-only 1', codes)).toBe(700);
  expect(await redeem(s.data, 'TESTONLY1', codes)).toBe('used');
  s.write();
  expect(store.has(SAVE_KEY)).toBe(true);
  const again = new SaveStore(storage, 8);
  expect(await redeem(again.data, 'testonly1', codes)).toBe('used');
  expect(await redeem(again.data, 'testonly2', codes)).toBe(30);
  expect(again.data.coins).toBe(730);
});

it('gives nothing for a wrong or empty code', async () => {
  const s = emptySave();
  for (const c of ['', '---', 'NOPE', 'constructor']) expect(await redeem(s, c)).toBe('wrong');
  expect(s).toEqual(emptySave());
});

it('keeps only fingerprints, paying 1,000 to 100,000', () => {
  expect(CODES.size).toBeGreaterThan(0);
  for (const [id, coins] of CODES) { expect(id).toMatch(/^[0-9a-f]{24}$/); expect(coins).toBeGreaterThanOrEqual(1000); expect(coins).toBeLessThanOrEqual(100000); }
  expect(tidy('a b-c!1')).toBe('ABC1');
});
