import { CARS, CAR_IDS, MAPS, MAP_IDS, type CarId, type CrateId, type GizmoId, type MapId, type Rarity } from '../config/tuning';
import type { Look } from '../config/looks';
import type { Twist } from '../game/Daily';
import type { SaveData } from '../save/SaveStore';

type Info = readonly [name: string, blurb: string];

export const CAR_INFO: Record<CarId, Info> = {
  banger: ['The Regret', 'Passed an inspection once. Allegedly.'],
  trolley: ['Aisle Be Back', 'Light, twitchy, stolen from a shop.'],
  bathtub: ['Rub-a-Dub Truck', 'Climbs anything. Arrives eventually.'],
  icecream: ['The Meltdown', 'Fast, tall, heavy. What could go wrong?'],
  roadster: ['The Midlife', 'Red, loud, and fooling absolutely nobody.'],
  shark: ['Loan Shark', 'All corners. 84 easy payments remaining.'],
  evader: ['Tax Evader', 'Outruns everything except the paperwork.'],
  truck: ['Mud Mule', 'Half truck, half rust, all pull.'],
  van: ['Brain Freeze', 'Chilly, heavy and quicker than it looks.'],
  frank: ['Fast Frank', 'Extra mustard. No speed limiter.'],
  mortgage: ['Second Mortgage', 'Sixteen cylinders. One very expensive shortcut.'],
  flightrisk: ['Flight Risk', 'Runs out of road before it runs out of gears.'],
  hotrod: ['Past Due', 'All engine. The bonnet was repossessed.'],
  jet: ['Jet Lag', 'Cannot fly. Has not been told.'],
  monster: ['Crushing Debt', 'Parks on top of the problem.'],
  armoured: ['Bank Job', 'Technically, this is a withdrawal.'],
  rocket: ['Space Invoice', 'One small step, itemised, plus tax.'],
  golden: ['Golden Parachute', 'The company folded. This did not.'],
  skipper: ['Ship Happens', 'Won a boat race. On a mountain.'],
  bubble: ['Bubble Trouble', 'Big wheels, soft springs, zero dignity.'],
};
export const DRIVER_INFO: Record<Look['body'], Info> = {
  guy: ['This Guy', 'Full licence. Partial attention.'],
  girl: ['This Girl', 'Knows exactly where this is going. Down.'],
};
export const HAT_NAMES: Record<Look['hat'], string> = { helmet: 'Helmet', beanie: 'Bobble hat', cowboy: 'Cowboy hat', cone: 'Traffic cone', crown: 'Crown', duck: 'Rubber duck', none: 'No hat' };
export const MAP_INFO: Record<MapId, Info> = {
  country: ['Back of Beyond', 'Rolling hills and unhelpful road signs.'],
  desert: ['Dead Clutch Desert', 'Build speed over dunes to cross soft sand.'],
  snow: ['Mount Nope', 'Brake before the ice chute. Watch the ski jump.'],
  moon: ['Moon, Probably', 'Float over crater rims and launch pads.'],
  volcano: ['Hot Mess', 'Climb basalt stairs and ride the lava teeth.'],
  canyon: ['Sunset Canyon', 'Climb the mesas. Ease off before the bridges.'],
  bog: ['The Squelch', 'Carry speed through mud and tangled roots.'],
  aurora: ['Aurora Ice', 'Slide across frozen lakes into deep bowls.'],
  rooftops: ['No Planning Permission', 'Jump from roof to roof. Mind the gaps.'],
  seabed: ['Sunk Costs', 'Float, drift, and bounce off a jellyfish.'],
  kitchen: ['Counter Offensive', 'A tiny car against a very large breakfast.'],
  funfair: ['Rust Coaster', 'Real loops. Imaginary maintenance.'],
};
/** What a road is about, in two or three words, for its card. */
export const MAP_KIND: Record<MapId, string> = {
  country: 'Hills', desert: 'Dunes', snow: 'Ice and ski jumps', moon: 'Low gravity', volcano: 'Stairs of lava', canyon: 'Mesas and bridges', bog: 'Mud and roots', aurora: 'Frozen bowls',
  rooftops: 'Gaps to jump', seabed: 'Underwater', kitchen: 'Dominoes and springs', funfair: 'Loop-the-loops',
};

const percent = (v: number) => `${Math.round(v * 100)}%`;
/** Name, a joke, and what it does at a given strength. */
export const GIZMO_INFO: Record<GizmoId, readonly [name: string, blurb: string, effect: (v: number) => string]> = {
  barrel: ['Spare Barrel', 'Contents unknown. Burns fine.', (v) => `${percent(v)} more fuel`],
  magnet: ['Fridge Magnet', 'The fridge was not consulted.', (v) => `Pulls in coins from ${v.toFixed(1)}\u00a0m`],
  sink: ['Kitchen Sink', 'They took everything but. You took it.', (v) => `Weight sits ${Math.round(v * 100)} cm lower`],
  piggy: ['Piggy Bank', 'Better with money than you are.', (v) => `Coins worth ${percent(v)} more`],
  glider: ['Bedsheet Glider', 'Certified by nobody, sewn by your aunt.', (v) => `Carries ${percent(v)} of a falling car`],
  mattress: ['Landing Mattress', 'One careful owner. Several careless ones.', (v) => `Lands no harder than ${v.toFixed(1)}\u00a0m/s`],
  board: ['Ironing Board Wing', 'Flattens shirts. Flattens cars.', (v) => `Pressed down by ${percent(v)} at speed`],
  compass: ['Moral Compass', 'Knows which way is up. One of you should.', (v) => `Levels the car in the air, strength ${Math.round(v * 10)}`],
  balloons: ['Party Balloons', 'Still technically a birthday.', (v) => `Lifts ${percent(v)} of the weight`],
  boing: ['Boing Button', 'Do not press. You will press.', (v) => `Jump button, ${v.toFixed(1)} m/s up`],
  extinguisher: ['Fire Extinguisher', 'Pointed the wrong way on purpose.', (v) => `Perfect landings push by ${(v * 3.6).toFixed(0)} km/h`],
  shaker: ['Show-Off Shaker', 'Shaken, not refunded.', (v) => `Every trick refuels ${percent(v)}`],
  undo: ['Undo Button', 'Works on crashes. Not on life.', (v) => (v < 2 ? 'Undoes one crash per run' : `Undoes ${Math.floor(v)} crashes per run`)],
  goose: ['Golden Goose', 'Do not ask how it got in.', (v) => `Lays a coin every ${Math.round(v)} m`],
};
export const RARITY_NAMES: Record<Rarity, string> = { common: 'Common', rare: 'Rare', epic: 'Epic', legendary: 'Legendary' };
export const CRATE_INFO: Record<CrateId, Info> = {
  lost: ['Lost Property', 'Somebody misses this. Not enough.'],
  locker: ['Evidence Locker', 'The case is closed. The lid is not.'],
  auction: ['Repo Auction', 'Their loss. Literally.'],
};
export const TWIST_INFO: Record<Twist, Info> = {
  rich: ['Payday', 'Coins are worth three times as much.'],
  dark: ['Lights Out', 'Somebody did not pay the street lamps.'],
  floaty: ['Light Breakfast', 'Less gravity than usual. Plan your landings.'],
  rocket: ['Free Refills', 'The nitro is on us. So is the blame.'],
};
export const PRIZE_NAMES = ['Third prize', 'Second prize', 'First prize'] as const;

/** Picture names, and what they are called. */
export const MEDALS = ['bronze', 'silver', 'gold'] as const;
export const MEDAL_NAMES = ['Bronze-ish medal', 'Silver-coloured medal', 'Gold-plated medal'] as const;

export interface Goal { tab: 'cars' | 'maps'; id: string; name: string; price: number; coins: number }

/** The cheapest thing still locked, as something to drive for. */
export function nextUnlock(save: SaveData): Goal | null {
  const locked: Goal[] = [
    ...CAR_IDS.filter((c) => !save.cars[c]).map((id) => ({ tab: 'cars' as const, id, name: CAR_INFO[id][0], price: CARS[id].price, coins: save.coins })),
    ...MAP_IDS.filter((m) => save.maps[m] === undefined).map((id) => ({ tab: 'maps' as const, id, name: MAP_INFO[id][0], price: MAPS[id].price, coins: save.coins })),
  ];
  return locked.sort((a, b) => a.price - b.price)[0] ?? null;
}
