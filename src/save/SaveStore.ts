export const UPGRADE_IDS = ['engine', 'suspension', 'tyres', 'tank'] as const;
export type UpgradeId = (typeof UPGRADE_IDS)[number];
export type UpgradeLevels = Record<UpgradeId, number>;

export interface SaveData {
  version: 1;
  coins: number;
  best: number;
  upgrades: UpgradeLevels;
}

export const SAVE_KEY = 'piss-poor-driving.save';
const LIMIT = 1e9;

export function emptySave(): SaveData {
  return { version: 1, coins: 0, best: 0, upgrades: { engine: 0, suspension: 0, tyres: 0, tank: 0 } };
}

const whole = (v: unknown, max: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0;

/** Turns anything found in storage into a safe save, keeping whatever is usable. */
export function readSave(text: string | null, maxLevel: number): SaveData {
  const save = emptySave();
  let raw: unknown;
  try { raw = JSON.parse(text ?? ''); } catch { return save; }
  if (typeof raw !== 'object' || raw === null) return save;
  const r = raw as Record<string, unknown>;
  save.coins = whole(r.coins, LIMIT);
  save.best = whole(r.best, LIMIT);
  const levels = (typeof r.upgrades === 'object' && r.upgrades !== null ? r.upgrades : {}) as Record<string, unknown>;
  for (const id of UPGRADE_IDS) save.upgrades[id] = whole(levels[id], maxLevel);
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

  /** Returns true when this beats the old best. */
  recordDistance(metres: number): boolean {
    const d = Math.floor(metres);
    if (d <= this.data.best) return false;
    this.data.best = d;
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
