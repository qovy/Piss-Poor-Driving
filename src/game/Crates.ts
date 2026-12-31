import { CARS, CAR_IDS, CRATES, GIZMOS, GIZMO_IDS, RARITIES, SPARE_PAY, TUNING, type CarId, type CrateId, type GizmoId, type Rarity } from '../config/tuning';
import { fittedOf, gizmosOf, noBoosts, noUpgrades, type SaveData } from '../save/SaveStore';
import { levelOf } from './Gizmos';

/** Something that was in a crate. A gadget is for one `car`. `spare` is what it was sold for if there was no use for it. */
export type Find = { kind: 'gizmo'; id: GizmoId; car: CarId; rarity: Rarity; fresh: boolean; level: number; better: boolean; spare: number } | { kind: 'car'; id: CarId; rarity: Rarity };

export const carRarity = (id: CarId): Rarity => { const { price } = CARS[id]; return price < 5000 ? 'common' : price < 50000 ? 'rare' : price < 375000 ? 'epic' : 'legendary'; };

/** Buys a crate, to be opened. False if it costs too much. */
export function buyCrate(save: SaveData, id: CrateId): boolean {
  if (save.coins < CRATES[id].price) return false;
  save.coins -= CRATES[id].price;
  save.crates[id] = (save.crates[id] ?? 0) + 1;
  return true;
}

/** Cars that could still turn up. */
export const carsIn = (save: SaveData, id: CrateId): CarId[] => CAR_IDS.filter((c) => !save.cars[c] && CARS[c].price <= CRATES[id].carUpTo);

/** Opens a crate the player has. Everything found is in the save when this returns. */
export function openCrate(save: SaveData, id: CrateId, random: () => number = Math.random): Find[] {
  if (!save.crates[id]) return [];
  if (!--save.crates[id]!) delete save.crates[id];
  const c = CRATES[id], finds: Find[] = [], cars = carsIn(save, id);
  if (cars.length && random() < c.car) finds.push(car(save, cars, random));
  while (finds.length < c.items) {
    let k = pick(c.odds, random);
    // The last one makes up for a dull crate.
    const least = RARITIES.indexOf(c.least);
    if (finds.length === c.items - 1 && !finds.some((f) => f.kind === 'car' || RARITIES.indexOf(f.rarity) >= least)) k = Math.max(k, least);
    finds.push(gizmo(save, RARITIES[k]!, random));
  }
  return finds;
}

/** An index, by weight. */
function pick(weights: readonly number[], random: () => number): number {
  let at = random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < weights.length; i++) if ((at -= weights[i]!) < 0) return i;
  return weights.length - 1;
}

function car(save: SaveData, from: readonly CarId[], random: () => number): Find {
  const id = from[pick(from.map((c) => 1 / CARS[c].price), random)]!;
  save.cars[id] = noUpgrades();
  save.boosts[id] = noBoosts();
  return { kind: 'car', id, rarity: carRarity(id) };
}

function gizmo(save: SaveData, rarity: Rarity, random: () => number): Find {
  const list = GIZMO_IDS.filter((g) => GIZMOS[g].rarity === rarity), id = list[pick(list.map(() => 1), random)]!;
  const { copies, slots } = TUNING.gizmos, owned = CAR_IDS.filter((c) => save.cars[c]);
  // Any of the player's cars, except those that have all they can use of it.
  const useful = owned.filter((c) => (gizmosOf(save, c)[id] ?? 0) < copies.at(-1)!), from = useful.length ? useful : owned;
  const car = from[pick(from.map(() => 1), random)]!, had = gizmosOf(save, car)[id] ?? 0, before = levelOf(had);
  if (had >= copies.at(-1)!) {
    const spare = SPARE_PAY[RARITIES.indexOf(rarity)]!;
    save.coins += spare;
    return { kind: 'gizmo', id, car, rarity, fresh: false, level: before, better: false, spare };
  }
  (save.gizmos[car] ??= {})[id] = had + 1;
  // A new one goes straight on its car while there is room.
  const on = (save.fitted[car] ??= []);
  if (!had && on.length < slots) on.push(id);
  return { kind: 'gizmo', id, car, rarity, fresh: !had, level: levelOf(had + 1), better: levelOf(had + 1) > before, spare: 0 };
}

/** Puts a gadget on the car being driven or takes it off. False when it is not this car's or there is no room. */
export function fit(save: SaveData, id: GizmoId): boolean {
  const at = fittedOf(save).indexOf(id);
  if (at >= 0) { save.fitted[save.car]!.splice(at, 1); return true; }
  if (!gizmosOf(save)[id] || fittedOf(save).length >= TUNING.gizmos.slots) return false;
  (save.fitted[save.car] ??= []).push(id);
  return true;
}
