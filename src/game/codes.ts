import type { SaveData } from '../save/SaveStore';

/**
 * Secret codes and what they pay. This repository is public, so only fingerprints are kept here:
 * `node scripts/code.ts "SOME CODE" 5000` prints a line to add. Never write the codes themselves down in the project.
 */
export const CODES: ReadonlyMap<string, number> = new Map([
  ['0c2646b5fef5e06375136087', 1000],
  ['8b77f4864b057539a663216a', 5000],
  ['b60940a5789ce0e11e1331ab', 10000],
  ['01c5c1af98fd2b9ee074ddea', 25000],
  ['96b552dd893296c96c10bfec', 50000],
  ['31a7eed5c41d0b7e2029bdd4', 100000],
]);

export const LONGEST_CODE = 16;
/** Case, spaces and dashes do not matter. */
export const tidy = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, LONGEST_CODE);

export async function fingerprint(code: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`piss-poor-driving:${tidy(code)}`));
  return [...new Uint8Array(bytes)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Pays out a code, once per save. Returns the coins, or why there are none. */
export async function redeem(save: SaveData, code: string, codes = CODES): Promise<number | 'used' | 'wrong'> {
  const id = await fingerprint(code), coins = codes.get(id);
  if (coins === undefined) return 'wrong';
  if (save.codes.includes(id)) return 'used';
  save.codes.push(id);
  save.coins += coins;
  return coins;
}
