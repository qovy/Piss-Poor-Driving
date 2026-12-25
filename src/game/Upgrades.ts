import type { Tuning } from '../config/tuning';
import type { SaveData, UpgradeId, UpgradeLevels } from '../save/SaveStore';

/** Price of the next level, or null when fully upgraded. */
export function upgradeCost(cfg: Tuning['upgrades'], level: number): number | null {
  if (level >= cfg.maxLevel) return null;
  return Math.round((cfg.baseCost * cfg.costGrowth ** level) / 5) * 5;
}

/** Spends coins on one level. Returns false, changing nothing, if not possible. */
export function buyUpgrade(save: SaveData, id: UpgradeId, cfg: Tuning['upgrades']): boolean {
  const cost = upgradeCost(cfg, save.upgrades[id]);
  if (cost === null || cost > save.coins) return false;
  save.coins -= cost;
  save.upgrades[id]++;
  return true;
}

/** Writes base tuning plus upgrades into `out`, which running cars read live. */
export function applyUpgrades(base: Tuning, levels: UpgradeLevels, out: Tuning): Tuning {
  for (const k of Object.keys(base) as Array<keyof Tuning>) Object.assign(out[k], base[k]);
  const u = base.upgrades;
  const boost = (level: number, perLevel: number) => 1 + level * perLevel;
  out.engine.torque *= boost(levels.engine, u.engineTorque);
  out.engine.topSpeed *= boost(levels.engine, u.engineTopSpeed);
  out.suspension.frequency *= boost(levels.suspension, u.suspensionStiffness);
  out.suspension.damping *= boost(levels.suspension, u.suspensionDamping);
  out.air.tiltTorque *= boost(levels.suspension, u.suspensionBalance);
  out.tyres.grip *= boost(levels.tyres, u.tyreGrip);
  out.engine.brakeTorque *= boost(levels.tyres, u.tyreBraking);
  out.fuel.capacity *= boost(levels.tank, u.tankCapacity);
  return out;
}
