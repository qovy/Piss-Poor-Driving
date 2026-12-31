import { CAR_IDS, GIZMOS, GIZMO_IDS, MAP_IDS, type GizmoId } from '../config/tuning';
import type { SaveData } from '../save/SaveStore';

/** What is counted over a lifetime. The last three keep the best instead. */
export const TALLIES = ['wrecks', 'stops', 'busts', 'flips', 'perfect', 'close', 'metres', 'coins', 'cans', 'cops', 'escapes', 'loops', 'crates', 'undone', 'air', 'wheelie', 'combo'] as const;
export type Tally = (typeof TALLIES)[number];
const BEST: ReadonlySet<Tally> = new Set(['air', 'wheelie', 'combo']);

/** Gadgets found, whichever car they are for. */
const found = (s: SaveData): GizmoId[] => GIZMO_IDS.filter((g) => CAR_IDS.some((c) => s.gizmos[c]?.[g]));

export interface TrophyData { tally: Partial<Record<Tally, number>>; got: string[] }
export interface Trophy { id: string; name: string; text: string; goal: number; pay: number; have(save: SaveData): number }

const told = (id: string, tally: Tally, goal: number, pay: number, name: string, text: string): Trophy => ({ id, name, text, goal, pay, have: (s) => s.trophies.tally[tally] ?? 0 });

/** In the order they are shown. The ids are in people's saves, so they stay. */
export const TROPHIES: readonly Trophy[] = [
  told('wreck1', 'wrecks', 1, 100, 'Welcome Aboard', 'Wreck a car'),
  told('wreck50', 'wrecks', 50, 1500, 'Preferred Customer', 'Wreck 50 cars'),
  told('flip50', 'flips', 50, 1500, 'Head Over Wheels', 'Do 50 flips and live'),
  told('flip500', 'flips', 500, 10000, 'Spin Doctor', 'Do 500 flips and live'),
  told('perfect100', 'perfect', 100, 3000, 'Soft Hands', 'Stick 100 perfect landings'),
  told('close25', 'close', 25, 2500, 'Haircut', 'Survive 25 close shaves'),
  told('air4', 'air', 4, 2000, 'Gravity Is a Suggestion', 'Stay airborne for 4 seconds'),
  told('wheelie5', 'wheelie', 5, 2500, 'Half a Motorbike', 'Hold a 5 second wheelie'),
  told('combo8', 'combo', 8, 3000, 'Showing Off', 'Chain 8 tricks in a row'),
  told('marathon', 'metres', 42195, 4000, 'Marathon, Seated', 'Drive 42,195 m in total'),
  told('far', 'metres', 250000, 20000, 'Still Not There', 'Drive 250 km in total'),
  told('coins', 'coins', 2500, 3000, 'Pocket Change', 'Pick up 2,500 coins'),
  told('cans', 'cans', 100, 2000, 'Thirsty Work', 'Grab 100 fuel cans'),
  told('stops', 'stops', 20, 1500, 'Running on Excuses', 'Run out of fuel 20 times'),
  told('escape10', 'escapes', 10, 2500, 'Not Today, Officer', 'Shake off the police 10 times'),
  told('cops25', 'cops', 25, 4000, 'Budget Cuts', 'Get 25 police cars written off'),
  told('busts', 'busts', 10, 1000, 'First Name Terms', 'Get busted 10 times'),
  told('loops', 'loops', 50, 5000, 'Dizzy', 'Go round 50 loops'),
  told('crates', 'crates', 25, 4000, 'Finders Keepers', 'Open 25 crates'),
  told('undone', 'undone', 10, 4000, 'It Never Happened', 'Undo 10 crashes'),
  { id: 'gizmos', name: 'Garage Sale', text: 'Find every gadget', goal: GIZMO_IDS.length, pay: 25000, have: (s) => found(s).length },
  { id: 'legend', name: 'Suspiciously Lucky', text: 'Find a legendary gadget', goal: 1, pay: 5000, have: (s) => found(s).filter((g) => GIZMOS[g].rarity === 'legendary').length },
  { id: 'cars10', name: 'Parking Problem', text: 'Own 10 cars', goal: 10, pay: 5000, have: (s) => Object.keys(s.cars).length },
  { id: 'cars', name: 'Full Car Park', text: 'Own every car', goal: CAR_IDS.length, pay: 250000, have: (s) => Object.keys(s.cars).length },
  { id: 'maps', name: 'Seen It All', text: 'Unlock every road', goal: MAP_IDS.length, pay: 25000, have: (s) => Object.keys(s.maps).length },
  { id: 'gold', name: 'Gold-Plated Tourist', text: 'Reach 2,000 m on 3 roads', goal: 3, pay: 6000, have: (s) => Object.values(s.maps).filter((m) => m >= 2000).length },
  { id: 'streak7', name: 'Creature of Habit', text: 'Win a daily dare 7 days in a row', goal: 7, pay: 7500, have: (s) => s.dare.longest },
  { id: 'firsts', name: 'Daredevil', text: 'Win 5 first prizes at daily dares', goal: 5, pay: 10000, have: (s) => s.dare.firsts },
];

export const newTrophies = (): TrophyData => ({ tally: {}, got: [] });
export function readTrophies(raw: unknown): TrophyData {
  const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>, out = newTrophies();
  const tally = (typeof r.tally === 'object' && r.tally !== null ? r.tally : {}) as Record<string, unknown>;
  for (const k of TALLIES) { const v = tally[k]; if (typeof v === 'number' && Number.isFinite(v) && v > 0) out.tally[k] = Math.min(1e9, v); }
  if (Array.isArray(r.got)) out.got = TROPHIES.filter((t) => (r.got as unknown[]).includes(t.id)).map((t) => t.id);
  return out;
}

/** Counts something. */
export function tell(data: TrophyData, kind: Tally, amount: number): void {
  const old = data.tally[kind] ?? 0;
  data.tally[kind] = BEST.has(kind) ? Math.max(old, amount) : old + amount;
}

/** Earned, with the coins still waiting. */
export const waiting = (save: SaveData): Trophy[] => TROPHIES.filter((t) => !save.trophies.got.includes(t.id) && t.have(save) >= t.goal);

/** Pays for an earned trophy, once. Returns the coins, or 0. */
export function collect(save: SaveData, id: string): number {
  const t = waiting(save).find((w) => w.id === id);
  if (!t) return 0;
  save.trophies.got.push(id);
  save.coins += t.pay;
  return t.pay;
}
