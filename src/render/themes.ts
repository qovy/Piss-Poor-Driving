import type { MapId } from '../config/tuning';

export type ThemeId = MapId;

/** One strip of scenery. Sizes are shares of the screen height. */
export interface Layer { art: string; scroll: number; bottom: number; height: number; drift?: number }
export interface Theme {
  layers: readonly Layer[];
  /** What the near bank fades into, matching the bottom of its picture. */
  deep: string;
  dust: number;
  props: readonly string[];
  foreground: readonly string[];
  /** Left out by maps that have none of these. */
  hazards?: { plank: string; rail: string; log: string; logChip: string; crate: string; crateChip: string; rock: string };
  /** Pictures of the things only this map has. */
  gadgets?: readonly string[];
  /** A road with nothing but air beyond its edge: no near bank, and the wall below it goes on down. */
  open?: true;
  /** What the cut end of the road looks like at a gap. */
  cut?: number;
}

const near = (id: string, tops: readonly [number, number, number, number], heights: readonly [number, number, number, number]): Layer[] =>
  [0.05, 0.13, 0.3, 0.55].map((scroll, i) => ({ art: `${id}-${i + 1}`, scroll, height: heights[i]!, bottom: tops[i]! + heights[i]! }));
const clouds: Layer = { art: 'clouds', scroll: 0.02, bottom: 0.52, height: 0.48, drift: 0.006 };

export const THEMES: Readonly<Record<ThemeId, Theme>> = {
  country: {
    layers: [clouds, ...near('country', [0.27, 0.34, 0.41, 0.52], [0.4, 0.42, 0.46, 0.4])],
    deep: '#18160c', dust: 0xa38c6e,
    props: ['tree-orange', 'bush', 'fence', 'tree-red', 'hay', 'pole', 'tree-gold', 'scarecrow', 'bush', 'fence', 'caravan', 'cone', 'sign-slow', 'sign-hill', 'sign-brakes', 'sign-help', 'sign-hope', 'sign-duck'],
    foreground: ['fg-grass', 'fg-rock', 'fg-grass', 'fg-mushrooms', 'fg-tyre', 'fg-grass'],
    hazards: { plank: 'plank', rail: 'rail', log: 'log', logChip: 'chip', crate: 'crate', crateChip: 'chip', rock: 'rock-road' },
  },
  desert: {
    layers: near('desert', [0.24, 0.34, 0.42, 0.54], [0.44, 0.42, 0.46, 0.4]),
    deep: '#5c361e', dust: 0xd0a06a,
    props: ['cactus', 'desert-rock', 'prickly', 'cactus-2', 'gas-pump', 'cactus', 'tumbleweed', 'desert-rock', 'cone', 'sign-hot', 'sign-water', 'sign-mirage', 'sign-help', 'sign-duck'],
    foreground: ['fg-scrub', 'fg-sandrock', 'fg-scrub', 'fg-tyre'],
    hazards: { plank: 'plank', rail: 'rail', log: 'tumble', logChip: 'chip-twig', crate: 'crate', crateChip: 'chip', rock: 'rock-desert' },
  },
  snow: {
    layers: [clouds, ...near('snow', [0.16, 0.34, 0.42, 0.53], [0.52, 0.42, 0.46, 0.4])],
    deep: '#7689a5', dust: 0xf2f6fb,
    props: ['pine', 'pine-2', 'snowman', 'fence-snow', 'pine', 'ski-lift', 'igloo', 'pine-2', 'cone', 'sign-ice', 'sign-cold', 'sign-grit', 'sign-hill', 'sign-duck'],
    foreground: ['fg-drift', 'fg-snowrock', 'fg-drift', 'fg-ski'],
    hazards: { plank: 'plank', rail: 'rail', log: 'snowball', logChip: 'chip-snow', crate: 'crate', crateChip: 'chip', rock: 'rock-snow' },
  },
  moon: {
    layers: near('moon', [0.32, 0.4, 0.47, 0.6], [0.36, 0.4, 0.44, 0.4]),
    deep: '#222222', dust: 0x9a978f,
    props: ['crater-rock', 'rover', 'moon-rock', 'moon-flag', 'lander', 'crater-rock', 'cone', 'sign-gravity', 'sign-air', 'sign-help-moon', 'sign-duck'],
    foreground: ['fg-moonrock', 'fg-moonrock', 'fg-moontyre', 'fg-moonrock'],
    hazards: { plank: 'plank-steel', rail: 'rail-steel', log: 'canister', logChip: 'chip-moon', crate: 'crate-moon', crateChip: 'chip-moon', rock: 'rock-moon' },
  },
  volcano: {
    layers: near('volcano', [0.14, 0.34, 0.43, 0.55], [0.5, 0.4, 0.46, 0.4]),
    deep: '#1a0f0e', dust: 0x5a4d49,
    props: ['basalt', 'burnt-tree', 'lava-rock', 'vent', 'burnt-tree', 'basalt', 'grill', 'cone', 'lava-rock', 'sign-floor', 'sign-smoke', 'sign-exit', 'sign-brakes'],
    foreground: ['fg-ashrock', 'fg-lavarock', 'fg-ashrock'],
    hazards: { plank: 'plank-steel', rail: 'rail-steel', log: 'lavaball', logChip: 'chip-lava', crate: 'crate', crateChip: 'chip', rock: 'rock-lava' },
  },
  canyon: {
    layers: near('canyon', [0.24, 0.34, 0.42, 0.54], [0.44, 0.42, 0.46, 0.4]),
    deep: '#3a1a10', dust: 0xc0704a,
    props: ['cactus', 'desert-rock', 'prickly', 'cactus-2', 'gas-pump', 'cactus', 'tumbleweed', 'cone', 'sign-hot', 'sign-water', 'sign-mirage', 'sign-duck'],
    foreground: ['fg-scrub', 'fg-sandrock', 'fg-scrub', 'fg-tyre'],
    hazards: { plank: 'plank', rail: 'rail', log: 'tumble', logChip: 'chip-twig', crate: 'crate', crateChip: 'chip', rock: 'rock-desert' },
  },
  bog: {
    layers: [clouds, ...near('bog', [0.27, 0.34, 0.41, 0.52], [0.4, 0.42, 0.46, 0.4])],
    deep: '#141c0e', dust: 0x7f8a5c,
    props: ['tree-orange', 'bush', 'fence', 'tree-red', 'hay', 'pole', 'bush', 'scarecrow', 'cone', 'sign-slow', 'sign-hill', 'sign-brakes', 'sign-duck'],
    foreground: ['fg-grass', 'fg-mushrooms', 'fg-grass', 'fg-rock', 'fg-grass'],
    hazards: { plank: 'plank', rail: 'rail', log: 'log', logChip: 'chip', crate: 'crate', crateChip: 'chip', rock: 'rock-road' },
  },
  aurora: {
    layers: [clouds, ...near('aurora', [0.16, 0.34, 0.42, 0.53], [0.52, 0.42, 0.46, 0.4])],
    deep: '#101a2c', dust: 0xbcd0ea,
    props: ['pine', 'pine-2', 'snowman', 'fence-snow', 'pine', 'igloo', 'pine-2', 'cone', 'sign-ice', 'sign-cold', 'sign-duck'],
    foreground: ['fg-drift', 'fg-snowrock', 'fg-drift', 'fg-ski'],
    hazards: { plank: 'plank', rail: 'rail', log: 'snowball', logChip: 'chip-snow', crate: 'crate', crateChip: 'chip', rock: 'rock-snow' },
  },
  rooftops: {
    layers: near('rooftops', [0.28, 0.34, 0.41, 0.52], [0.42, 0.42, 0.46, 0.4]),
    deep: '#120d1c', dust: 0x8a7f96, open: true, cut: 0x2c1719,
    props: ['water-tower', 'cooler', 'laundry', 'dish', 'chimney', 'skylight', 'cooler', 'chimney'],
    foreground: [], gadgets: ['spring-rooftops', 'vent-rooftops'],
  },
  seabed: {
    layers: near('seabed', [0.24, 0.34, 0.41, 0.52], [0.44, 0.42, 0.46, 0.4]),
    deep: '#06262e', dust: 0xc8c08a,
    props: ['coral-fan', 'kelp-tall', 'chest', 'coral-tube', 'anchor', 'coral-brain', 'clam', 'kelp-tall', 'diver-sign'],
    foreground: ['fg-coral', 'fg-kelp', 'fg-kelp', 'fg-coral'], gadgets: ['spring-seabed', 'vent-seabed'],
  },
  kitchen: {
    layers: near('kitchen', [0.1, 0.24, 0.36, 0.5], [0.6, 0.5, 0.5, 0.42]),
    deep: '#0e1a19', dust: 0xf4ead8, open: true, cut: 0x1c1410,
    props: ['mug-big', 'shaker', 'lemons', 'toaster', 'egg', 'utensils', 'garlic'],
    foreground: [], gadgets: ['spring-kitchen', 'domino', 'chip-ivory'],
  },
  funfair: {
    layers: near('funfair', [0.24, 0.32, 0.4, 0.52], [0.46, 0.44, 0.46, 0.4]),
    deep: '#2a2413', dust: 0xc8a878, open: true, cut: 0x5a2018,
    props: ['ticket-booth', 'balloons', 'fair-lamp', 'popcorn', 'little-tent', 'fair-lamp', 'candyfloss'],
    foreground: [], gadgets: ['spring-funfair', 'boost', 'loop-back', 'loop-front'],
  },
};
