// Prints the line to add to src/game/codes.ts for a new secret code: node scripts/code.ts "SOME CODE" 5000
import { fingerprint } from '../src/game/codes.ts';

const [code, coins] = process.argv.slice(2);
if (!code || !Number(coins)) throw new Error('Usage: node scripts/code.ts "SOME CODE" 5000');
console.log(`  ['${await fingerprint(code)}', ${Number(coins)}],`);
