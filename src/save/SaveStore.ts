import { defaultLook, readLook, type Look } from '../config/looks';
import { newJobs, readJobs, type JobsData } from '../game/Jobs';
import { defaultPedals, defaultStyle, readPedals, readStyle, type CarStyle, type PedalStyle } from '../config/customise';
import { readDare, type DareData } from '../game/Daily';
import { readTrophies, newTrophies, type TrophyData } from '../game/Trophies';
import { CAR_IDS, CRATE_IDS, GIZMO_IDS, MAP_IDS, TUNING, type CarId, type CrateId, type GizmoId, type MapId } from '../config/tuning';

export const UPGRADE_IDS = ['engine', 'suspension', 'tyres', 'tank'] as const;
export type UpgradeId = (typeof UPGRADE_IDS)[number];
export type UpgradeLevels = Record<UpgradeId, number>;

export const noUpgrades = (): UpgradeLevels => ({ engine: 0, suspension: 0, tyres: 0, tank: 0 });

/** The separate Hill Climb style extras, bought per car. */
export const BOOST_IDS = ['magnet', 'nitro', 'airTime', 'coinBonus', 'armour'] as const;
export type BoostId = (typeof BOOST_IDS)[number];
export type BoostLevels = Record<BoostId, number>;

export const noBoosts = (): BoostLevels => ({ magnet: 0, nitro: 0, airTime: 0, coinBonus: 0, armour: 0 });

export interface SaveData {
  version: 3;
  coins: number;
  /** What the player has picked. Always something they own. */
  car: CarId;
  map: MapId;
  /** Owned cars and their upgrades. */
  cars: Partial<Record<CarId, UpgradeLevels>>;
  /** Owned cars and their boost kit levels. Kept beside cars so old saves and tests read the same. */
  boosts: Partial<Record<CarId, BoostLevels>>;
  /** Unlocked maps and the best distance on each. */
  maps: Partial<Record<MapId, number>>;
  /** How the driver looks. Saves from before this existed get the default. */
  look: Look;
  /** Paint, decals and bolt-ons, per car. Cars without an entry use the stock look. */
  custom: Partial<Record<CarId, CarStyle>>;
  /** Size, place and opacity of the on-screen pedals. */
  pedals: PedalStyle;
  sound: boolean;
  jobs: JobsData;
  /** The best distance in a police chase, per map. */
  chase: Partial<Record<MapId, number>>;
  dare: DareData;
  trophies: TrophyData;
  /** Copies found of each gadget, for the car they were found for. More copies make it better. */
  gizmos: Partial<Record<CarId, GizmoCopies>>;
  /** The gadgets on each car. */
  fitted: Partial<Record<CarId, GizmoId[]>>;
  /** Crates won and not opened yet. */
  crates: Partial<Record<CrateId, number>>;
}

export type GizmoCopies = Partial<Record<GizmoId, number>>;
export const gizmosOf = (save: SaveData, car: CarId = save.car): GizmoCopies => save.gizmos[car] ?? {};
export const fittedOf = (save: SaveData, car: CarId = save.car): readonly GizmoId[] => save.fitted[car] ?? [];

export const SAVE_KEY = 'piss-poor-driving.save';
export const GHOST_KEY = 'piss-poor-driving.ghost';
const LIMIT = 1e9;

export function emptySave(): SaveData {
  return {
    version: 3, coins: 0, car: 'banger', map: 'country', cars: { banger: noUpgrades() }, boosts: { banger: noBoosts() },
    maps: { country: 0 }, look: defaultLook(), custom: {}, pedals: defaultPedals(), sound: true, jobs: newJobs(), chase: {},
    dare: readDare(null), trophies: newTrophies(), gizmos: {}, fitted: {}, crates: { lost: 1 }, // The first one is free.
  };
}

const whole = (v: unknown, max: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0;
const record = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null && !Array.isArray(v) ? v as Record<string, unknown> : {});

/** Cars that were called something else in older saves. */
const OLD_IDS: Partial<Record<CarId, string>> = { mortgage: 'chiron', flightrisk: 'jesko' };
/** A list kept per car, with cars from older saves under the name they have now. */
function perCar(v: unknown): Record<string, unknown> {
  const all = { ...record(v) };
  for (const [id, old] of Object.entries(OLD_IDS)) if (old in all && !(id in all)) all[id] = all[old];
  return all;
}

/** Turns anything found in storage into a safe save, keeping whatever is usable. */
export function readSave(text: string | null, maxLevel: number, maxBoost = 10): SaveData {
  const save = emptySave();
  let raw: unknown;
  try { raw = JSON.parse(text ?? ''); } catch { return save; }
  const r = record(raw);
  save.coins = whole(r.coins, LIMIT);
  // Version 1 had a single car and a single map.
  const cars = perCar(r.cars ?? { banger: r.upgrades });
  const boosts = perCar(r.boosts);
  const maps = record(r.maps ?? { country: r.best });
  for (const id of CAR_IDS) {
    if (!(id in cars)) continue;
    const from = record(cars[id]), levels = noUpgrades();
    for (const u of UPGRADE_IDS) levels[u] = whole(from[u], maxLevel);
    save.cars[id] = levels;
    const kit = record(boosts[id]), b = noBoosts();
    for (const k of BOOST_IDS) b[k] = whole(kit[k], maxBoost);
    save.boosts[id] = b;
  }
  for (const id of MAP_IDS) if (id in maps) save.maps[id] = whole(maps[id], LIMIT);
  save.car = CAR_IDS.find((id) => (id === r.car || OLD_IDS[id] === r.car) && save.cars[id]) ?? save.car;
  save.map = MAP_IDS.find((id) => id === r.map && save.maps[id] !== undefined) ?? save.map;
  save.look = readLook(record(r.look));
  const custom = perCar(r.custom);
  for (const id of CAR_IDS) {
    if (!save.cars[id] || !(id in custom)) continue;
    const style = readStyle(custom[id]);
    if (JSON.stringify(style) !== JSON.stringify(defaultStyle())) save.custom[id] = style;
  }
  save.pedals = readPedals(r.pedals);
  save.sound = r.sound !== false;
  save.jobs = readJobs(r.jobs);
  const chase = record(r.chase);
  for (const id of MAP_IDS) if (save.maps[id] !== undefined && whole(chase[id], LIMIT)) save.chase[id] = whole(chase[id], LIMIT);
  save.dare = readDare(r.dare);
  save.trophies = readTrophies(r.trophies);
  // Gadgets used to fit every car. Those go to the one being driven.
  const shared = Array.isArray(r.fitted) || GIZMO_IDS.some((id) => id in record(r.gizmos));
  const gizmos = shared ? { [save.car]: r.gizmos } : perCar(r.gizmos), fitted = shared ? { [save.car]: r.fitted } : perCar(r.fitted);
  for (const car of CAR_IDS) {
    if (!save.cars[car]) continue;
    const from = record(gizmos[car]), on: unknown[] = Array.isArray(fitted[car]) ? fitted[car] : [], copies: GizmoCopies = {};
    for (const id of GIZMO_IDS) if (whole(from[id], 1000)) copies[id] = whole(from[id], 1000);
    if (!Object.keys(copies).length) continue;
    save.gizmos[car] = copies;
    save.fitted[car] = GIZMO_IDS.filter((id) => copies[id] && on.includes(id)).slice(0, TUNING.gizmos.slots);
  }
  if (r.crates !== undefined) {
    const crates = record(r.crates);
    save.crates = {};
    for (const id of CRATE_IDS) if (whole(crates[id], 1000)) save.crates[id] = whole(crates[id], 1000);
  }
  return save;
}

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>;

/** Progress in localStorage. The game still works if storage is blocked or full. */
export class SaveStore {
  readonly data: SaveData;

  constructor(private readonly storage: Storage | null, maxLevel: number, maxBoost = 10) {
    let text: string | null = null;
    try { text = storage?.getItem(SAVE_KEY) ?? null; } catch { /* storage blocked */ }
    this.data = readSave(text, maxLevel, maxBoost);
  }

  addCoins(n: number): void { this.data.coins = Math.min(LIMIT, this.data.coins + Math.max(0, Math.floor(n))); }

  /** Best distance on the chosen map, on a quiet day or with the police behind. */
  best(chase = false): number { return (chase ? this.data.chase : this.data.maps)[this.data.map] ?? 0; }

  /** Returns true when this beats the old best. */
  recordDistance(metres: number, chase = false): boolean {
    const d = Math.floor(metres);
    if (d <= this.best(chase)) return false;
    (chase ? this.data.chase : this.data.maps)[this.data.map] = d;
    return true;
  }

  /** The best run at today's dare, for its ghost. Kept apart, as it is long and only good for a day. */
  ghost(day: number): number[] | null {
    try {
      const g = JSON.parse(this.storage?.getItem(GHOST_KEY) ?? 'null') as { day?: unknown; points?: unknown } | null;
      const p = g?.day === day && Array.isArray(g.points) ? g.points as unknown[] : [];
      return p.length >= 3 && p.length % 3 === 0 && p.every((n) => typeof n === 'number' && Number.isFinite(n)) ? p as number[] : null;
    } catch { return null; }
  }
  keepGhost(day: number, points: readonly number[]): void {
    try { this.storage?.setItem(GHOST_KEY, JSON.stringify({ day, points })); } catch { /* full or blocked */ }
  }

  write(): void {
    try { this.storage?.setItem(SAVE_KEY, JSON.stringify(this.data)); } catch { /* full or blocked */ }
  }
}

/** Reading the property itself can throw when a browser blocks storage. */
export function browserStorage(): Storage | null {
  try { return window.localStorage; } catch { return null; }
}

/** The look of a car: what the player chose, with stock filling any gaps. */
export function styleOf(save: SaveData, car: CarId = save.car): CarStyle {
  return save.custom[car] ?? defaultStyle();
}

/** The boost kit of a car. Cars never bought have none. */
export function boostsOf(save: SaveData, car: CarId = save.car): BoostLevels {
  return save.boosts[car] ?? noBoosts();
}
