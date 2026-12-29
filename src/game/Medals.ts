import type { Tuning } from '../config/tuning';

/** How many medals a distance is worth, 0 to 3. They need no saving: the best distance says it all. */
export const medalsFor = (metres: number, cfg: Tuning['medals']): number => cfg.at.filter((m) => metres >= m).length;
/** Coins for a medal. Maps that pay better pay better here too. */
export const medalPay = (index: number, cfg: Tuning['medals'], coinPay: number): number => Math.round((cfg.pay[index]! * coinPay) / 10) * 10;
