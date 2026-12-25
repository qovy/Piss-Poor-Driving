import { CARS, CAR_IDS, MAPS, MAP_IDS, type CarId, type MapId } from '../config/tuning';
import type { SaveData } from '../save/SaveStore';

type Info = readonly [name: string, blurb: string];

export const CAR_INFO: Record<CarId, Info> = {
  banger: ['The Regret', 'Passed an inspection once. Allegedly.'],
  trolley: ['Aisle Be Back', 'Light, twitchy, stolen from a shop.'],
  bathtub: ['Rub-a-Dub Truck', 'Climbs anything. Arrives eventually.'],
  icecream: ['The Meltdown', 'Fast, tall, heavy. What could go wrong?'],
};
export const MAP_INFO: Record<MapId, Info> = {
  country: ['Back of Beyond', 'Rolling hills and unhelpful road signs.'],
  desert: ['Dead Clutch Desert', 'Big dunes, loose sand, and petrol is a rumour.'],
  snow: ['Mount Nope', 'Ice everywhere. Brakes are a suggestion.'],
  moon: ['Moon, Probably', 'Low gravity, lower standards.'],
  volcano: ['Hot Mess', 'Steep, crowded, and technically on fire.'],
};

/** The cheapest thing still locked, as something to drive for. */
export function nextUnlock(save: SaveData): string | null {
  const locked = [
    ...CAR_IDS.filter((c) => !save.cars[c]).map((c) => [CARS[c].price, CAR_INFO[c][0]] as const),
    ...MAP_IDS.filter((m) => save.maps[m] === undefined).map((m) => [MAPS[m].price, MAP_INFO[m][0]] as const),
  ].sort((a, b) => a[0] - b[0])[0];
  if (!locked) return null;
  const short = locked[0] - save.coins;
  return short > 0 ? `${short.toLocaleString('en')} coins short of ${locked[1]}` : `You can afford ${locked[1]}`;
}
