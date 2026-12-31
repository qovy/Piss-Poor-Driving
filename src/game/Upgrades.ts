import { CRUISER, PARTS, CARS, MAPS, TUNING, type CarId, type MapId, type Tuning, type Variant } from '../config/tuning';
import { noBoosts, noUpgrades, type BoostId, type SaveData, type UpgradeId, type UpgradeLevels } from '../save/SaveStore';

/** What this car's upgrades cost, compared with an ordinary car's. Cheap cars are cheap to improve. */
export function priceFactor(car: CarId, cfg: Tuning['workshop'] = TUNING.workshop): number {
  return Math.max(cfg.least, (CARS[car].price / cfg.ordinary) ** cfg.rise);
}

/** A price a shop would put on a label: 75, 1,350 or 48,000. */
function label(coins: number): number {
  const step = coins < 1000 ? 5 : coins < 10_000 ? 50 : coins < 100_000 ? 500 : 5000;
  return Math.round(coins / step) * step;
}

/** Price of the next level for this car, or null when fully upgraded. */
export function upgradeCost(cfg: Tuning['upgrades'], level: number, car: CarId): number | null {
  return level >= cfg.maxLevel ? null : label(cfg.baseCost * cfg.costGrowth ** level * priceFactor(car));
}

/** Price of the next boost level for this car, or null when fully upgraded. */
export function boostCost(cfg: Tuning['boosts'], level: number, car: CarId): number | null {
  return level >= cfg.maxLevel ? null : label(cfg.baseCost * cfg.costGrowth ** level * priceFactor(car));
}

/** Upgrades belong to the car being driven. */
export function currentUpgrades(save: SaveData): UpgradeLevels {
  return save.cars[save.car] ?? noUpgrades();
}

function pay(save: SaveData, cost: number): boolean {
  if (cost > save.coins) return false;
  save.coins -= cost;
  return true;
}

/** Spends coins on one level. Returns false, changing nothing, if not possible. */
export function buyUpgrade(save: SaveData, id: UpgradeId, cfg: Tuning['upgrades']): boolean {
  const levels = currentUpgrades(save);
  const cost = upgradeCost(cfg, levels[id], save.car);
  if (cost === null || !pay(save, cost)) return false;
  levels[id]++;
  return true;
}

/** Spends coins on one boost level for the current car. False if not possible. */
export function buyBoost(save: SaveData, id: BoostId, cfg: Tuning['boosts']): boolean {
  const levels = save.boosts[save.car] ?? (save.boosts[save.car] = noBoosts());
  const cost = boostCost(cfg, levels[id], save.car);
  if (cost === null || !pay(save, cost)) return false;
  levels[id]++;
  return true;
}

/** Switches to a car, buying it first if needed. False if it costs too much. */
export function chooseCar(save: SaveData, id: CarId): boolean {
  if (!save.cars[id]) {
    if (!pay(save, CARS[id].price)) return false;
    save.cars[id] = noUpgrades();
    save.boosts[id] = noBoosts();
  }
  save.car = id;
  return true;
}

/** Switches to a map, buying it first if needed. False if it costs too much. */
export function chooseMap(save: SaveData, id: MapId): boolean {
  if (save.maps[id] === undefined) {
    if (!pay(save, MAPS[id].price)) return false;
    save.maps[id] = 0;
  }
  save.map = id;
  return true;
}

/** Writes base tuning plus car, map and upgrades into `out`, which running cars read live. */
export function applyLoadout(base: Tuning, levels: UpgradeLevels, out: Tuning, car: CarId = 'banger', map: MapId = 'country'): Tuning {
  for (const k of Object.keys(base) as Array<keyof Tuning>) Object.assign(out[k], base[k]);
  const spec: Variant & { outline?: number[][]; open?: number[][] } = CARS[car];
  if (spec.outline) out.chassis.outline = spec.outline;
  if (spec.open) out.chassis.open = spec.open;
  out.chassis.parts = PARTS[car]!;
  apply(spec.set, out, (_, v) => v);
  apply((MAPS[map] as Variant).set, out, (_, v) => v);
  for (const v of [spec, MAPS[map] as Variant]) apply(v.scale, out, (now, by) => now * by);
  out.hazards.route = map;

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

/** Tuning for the police car on this map. It keeps up with whatever the player drives, and with their upgrades. */
export function policeTuning(base: Tuning, player: Tuning, out: Tuning, map: MapId = 'country'): Tuning {
  for (const k of Object.keys(base) as Array<keyof Tuning>) Object.assign(out[k], base[k]);
  out.chassis.outline = out.chassis.open = CRUISER.outline;
  out.chassis.parts = PARTS.cruiser!;
  apply(CRUISER.set, out, (_, v) => v);
  apply((MAPS[map] as Variant).set, out, (_, v) => v);
  for (const v of [CRUISER, MAPS[map] as Variant]) apply(v.scale, out, (now, by) => now * by);
  const { edge, morePull } = base.chase, mine = out.engine, theirs = player.engine;
  mine.torque = Math.min(mine.torque * morePull, Math.max(mine.torque, (theirs.torque / player.chassis.mass) * out.chassis.mass * edge));
  mine.topSpeed = Math.max(mine.topSpeed, theirs.topSpeed * edge);
  out.tyres.grip = Math.max(out.tyres.grip, player.tyres.grip);
  return out;
}

function apply(patch: Variant['set'], out: Tuning, mix: (now: number, by: number) => number): void {
  for (const [group, values] of Object.entries(patch ?? {})) {
    const target = out[group as keyof Tuning] as Record<string, unknown>;
    for (const [k, v] of Object.entries(values as Record<string, number>)) target[k] = mix(target[k] as number, v);
  }
}
