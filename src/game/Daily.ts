import { CAR_IDS, MAP_IDS, type CarId, type MapId, type Tuning } from '../config/tuning';
import { hash } from '../terrain/noise';
import type { BoostLevels, UpgradeLevels } from '../save/SaveStore';

/** Something out of the ordinary about today. */
export const TWISTS = ['rich', 'dark', 'floaty', 'rocket'] as const;
export type Twist = (typeof TWISTS)[number];

/** The same car, road and twist for everybody, for one day. */
export interface Dare { day: number; seed: number; car: CarId; map: MapId; twist: Twist }

/** What is saved. */
export interface DareData {
  /** The day `best` was driven. */
  day: number;
  best: number;
  /** Days in a row with a prize, the last of them, the longest ever, and first prizes ever. */
  streak: number;
  won: number;
  longest: number;
  firsts: number;
}

/** Days since 1970 where the player is, so that a new dare comes at their midnight. */
export const dayOf = (now: Date): number => Math.floor((now.getTime() - now.getTimezoneOffset() * 60000) / 864e5);
export const secondsLeft = (now: Date): number => 86400 - (now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds());

/** Goes through the whole list, in a new order each time, before anything comes back. */
function turn<T>(list: readonly T[], day: number, channel: number): T {
  const round = Math.floor(day / list.length), order = [...list];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(((hash(round, channel, i) + 1) / 2) * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return order[day % list.length]!;
}

export function dareFor(day: number): Dare {
  const map = turn(MAP_IDS, day, 91), light = map === 'moon' || map === 'seabed';
  // Less than no gravity is no fun.
  const twists = TWISTS.filter((t) => t !== 'floaty' || !light);
  return { day, seed: Math.floor(((hash(day, 93, 1) + 1) / 2) * 0x7ffffff), car: turn(CAR_IDS, day, 90), map, twist: turn(twists, day, 92) };
}

/** Changes the finished tuning of a run. */
export function applyTwist(twist: Twist, out: Tuning, cfg: Tuning['dare']): void {
  if (twist === 'rich') out.coins.value *= cfg.richCoins;
  if (twist === 'floaty') out.world.gravity *= cfg.floatyGravity;
}

const count = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(1e9, Math.max(0, Math.floor(v))) : 0);
export function readDare(raw: unknown): DareData {
  const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  return { day: count(r.day), best: count(r.best), streak: count(r.streak), won: count(r.won), longest: count(r.longest), firsts: count(r.firsts) };
}

/** The best distance at this day's dare. */
export const dareBest = (d: DareData, day: number): number => (d.day === day ? d.best : 0);
/** Prizes won at a distance: 0 to 3, the first prize last. */
export const prizesFor = (metres: number, cfg: Tuning['dare']): number => cfg.at.filter((m) => metres >= m).length;
/** Days in a row, if the row has not been broken by now. */
export const streakOn = (d: DareData, day: number): number => (d.won >= day - 1 ? d.streak : 0);
/** Coins for a prize at this many days in a row. */
export const prizePay = (index: number, streak: number, cfg: Tuning['dare']): number => Math.round((cfg.pay[index]! * (1 + cfg.streakPay * Math.min(cfg.streakMost, Math.max(0, streak - 1)))) / 10) * 10;

/** Notes a distance. Returns the prizes it wins, each of them once a day. Works directly on the save. */
export function noteDare(d: DareData, day: number, metres: number, cfg: Tuning['dare']): Array<{ index: number; pay: number }> {
  if (d.day > day) return []; // A clock turned back wins nothing.
  if (d.day !== day) { d.day = day; d.best = 0; }
  const before = prizesFor(d.best, cfg), now = prizesFor(metres, cfg), out: Array<{ index: number; pay: number }> = [];
  d.best = Math.max(d.best, Math.floor(metres));
  if (now > before && d.won !== day) { d.streak = d.won === day - 1 ? d.streak + 1 : 1; d.won = day; d.longest = Math.max(d.longest, d.streak); }
  for (let i = before; i < now; i++) { out.push({ index: i, pay: prizePay(i, d.streak, cfg) }); if (i === cfg.at.length - 1) d.firsts++; }
  return out;
}

/** Upgrades and boosts of the borrowed car. */
export function loan(dare: Dare, cfg: Tuning['dare']): { levels: UpgradeLevels; boosts: BoostLevels } {
  const { level } = cfg;
  return { levels: { engine: level, suspension: level, tyres: level, tank: level }, boosts: { magnet: 0, nitro: dare.twist === 'rocket' ? cfg.rocketNitro : cfg.nitro, airTime: 1, coinBonus: 0, armour: 2 } };
}
