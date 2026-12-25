import { defaultLook, readLook, type Look } from '../config/looks';
import { CAR_IDS, MAP_IDS, type CarId, type MapId } from '../config/tuning';

export const UPGRADE_IDS = ['engine', 'suspension', 'tyres', 'tank'] as const;
export type UpgradeId = (typeof UPGRADE_IDS)[number];
export type UpgradeLevels = Record<UpgradeId, number>;

export const noUpgrades = (): UpgradeLevels => ({ engine: 0, suspension: 0, tyres: 0, tank: 0 });

export interface SaveData {
  version: 2;
  coins: number;
  /** What the player has picked. Always something they own. */
  car: CarId;
  map: MapId;
  /** Owned cars and their upgrades. */
  cars: Partial<Record<CarId, UpgradeLevels>>;
  /** Unlocked maps and the best distance on each. */
  maps: Partial<Record<MapId, number>>;
  /** How the driver looks. Saves from before this existed get the default. */
  look: Look;
  /** Fingerprints of the secret codes already used. */
  codes: string[];
}

export const SAVE_KEY = 'piss-poor-driving.save';
const LIMIT = 1e9;

export function emptySave(): SaveData {
  return { version: 2, coins: 0, car: 'banger', map: 'country', cars: { banger: noUpgrades() }, maps: { country: 0 }, look: defaultLook(), codes: [] };
}

const whole = (v: unknown, max: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0;
const record = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null ? v as Record<string, unknown> : {});

/** Turns anything found in storage into a safe save, keeping whatever is usable. */
export function readSave(text: string | null, maxLevel: number): SaveData {
  const save = emptySave();
  let raw: unknown;
  try { raw = JSON.parse(text ?? ''); } catch { return save; }
  const r = record(raw);
  save.coins = whole(r.coins, LIMIT);
  // Version 1 had a single car and a single map.
  const cars = record(r.cars ?? { banger: r.upgrades });
  const maps = record(r.maps ?? { country: r.best });
  for (const id of CAR_IDS) {
    if (!(id in cars)) continue;
    const from = record(cars[id]), levels = noUpgrades();
    for (const u of UPGRADE_IDS) levels[u] = whole(from[u], maxLevel);
    save.cars[id] = levels;
  }
  for (const id of MAP_IDS) if (id in maps) save.maps[id] = whole(maps[id], LIMIT);
  save.car = CAR_IDS.find((id) => id === r.car && save.cars[id]) ?? save.car;
  save.map = MAP_IDS.find((id) => id === r.map && save.maps[id] !== undefined) ?? save.map;
  save.look = readLook(record(r.look));
  if (Array.isArray(r.codes)) save.codes = [...new Set(r.codes.filter((c): c is string => typeof c === 'string' && /^[0-9a-f]{24}$/.test(c)))].slice(0, 200);
  return save;
}

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>;

/** Progress in localStorage. The game still works if storage is blocked or full. */
export class SaveStore {
  readonly data: SaveData;

  constructor(private readonly storage: Storage | null, maxLevel: number) {
    let text: string | null = null;
    try { text = storage?.getItem(SAVE_KEY) ?? null; } catch { /* storage blocked */ }
    this.data = readSave(text, maxLevel);
  }

  addCoins(n: number): void { this.data.coins = Math.min(LIMIT, this.data.coins + Math.max(0, Math.floor(n))); }

  /** Best distance on the chosen map. */
  get best(): number { return this.data.maps[this.data.map] ?? 0; }

  /** Returns true when this beats the old best. */
  recordDistance(metres: number): boolean {
    const d = Math.floor(metres);
    if (d <= this.best) return false;
    this.data.maps[this.data.map] = d;
    return true;
  }

  write(): void {
    try { this.storage?.setItem(SAVE_KEY, JSON.stringify(this.data)); } catch { /* full or blocked */ }
  }
}

/** Reading the property itself can throw when a browser blocks storage. */
export function browserStorage(): Storage | null {
  try { return window.localStorage; } catch { return null; }
}
