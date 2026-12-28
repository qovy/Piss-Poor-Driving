import type { MapId } from '../config/tuning';
import type { HazardKind } from './hazards';

export interface RoadSection {
  name: string;
  kind: 'ditch' | 'whoops' | 'steps' | 'kicker';
  length: number;
  slope: (u: number) => number;
  surface?: 'ice' | 'mud' | 'sand';
}
interface Route { approach?: (u: number) => number; sections: RoadSection[]; obstacles: HazardKind[] }
const wave = (u: number) => Math.sin(2 * Math.PI * u);
const crest = (u: number) => Math.sin(Math.PI * u) ** 2;

// Each slope starts and ends level so it can blend into seeded hills.
export const routes: Partial<Record<MapId, Route>> = {
  desert: {
    approach: u => -.29 * wave(u),
    sections: [
      { name: 'Dune sea', kind: 'kicker', length: 40, slope: u => .51 * wave(u) * (1 - .25 * wave(u)) },
      { name: 'Soft sand', kind: 'whoops', length: 24, surface: 'sand', slope: u => .28 * wave(3*u) },
    ], obstacles: ['rocks','kicker','whoops','logs','ditch'],
  },
  snow: {
    approach: u => -.35 * crest(u),
    sections: [
      { name: 'Ice chute', kind: 'ditch', length: 32, surface: 'ice', slope: u => -.42 * crest(u) },
      { name: 'Ski jump', kind: 'kicker', length: 26, slope: u => u < .43 ? .4 * crest(u/.43) : -.32 * crest((u-.43)/.57) },
    ], obstacles: ['logs','bridge','rocks','kicker','crates'],
  },
  moon: {
    sections: [
      { name: 'Impact crater', kind: 'ditch', length: 32, slope: u => -.52 * wave(u) },
      { name: 'Launch pad', kind: 'kicker', length: 23, slope: u => u < .38 ? .5 * crest(u/.38) : -.37 * crest((u-.38)/.62) },
    ], obstacles: ['rocks','steps','kicker','seesaw','ditch'],
  },
  canyon: {
    approach: u => .42 * crest(u),
    sections: [
      { name: 'Mesa climb', kind: 'steps', length: 34, slope: u => .46 * crest(2*u) },
      { name: 'Rim descent', kind: 'ditch', length: 30, slope: u => -.53 * crest(u) },
    ], obstacles: ['bridge','rocks','steps','bridge','seesaw','kicker'],
  },
  bog: {
    approach: u => .18 * wave(2*u),
    sections: [
      { name: 'Mud bath', kind: 'ditch', length: 22, surface: 'mud', slope: u => -.31 * wave(u) },
      { name: 'Root run', kind: 'whoops', length: 18, slope: u => .34 * wave(4*u) * (.8 + .25 * wave(u)) },
    ], obstacles: ['logs','bridge','logs','seesaw','crates','ditch'],
  },
  volcano: {
    approach: u => .4 * crest(2*u),
    sections: [
      { name: 'Basalt stairs', kind: 'steps', length: 21, slope: u => .58 * crest(4*u) },
      { name: 'Lava teeth', kind: 'whoops', length: 24, slope: u => .53 * wave(3*u) },
    ], obstacles: ['rocks','kicker','seesaw','steps','whoops','bridge'],
  },
  aurora: {
    approach: u => -.32 * wave(u),
    sections: [
      { name: 'Frozen lake', kind: 'ditch', length: 30, surface: 'ice', slope: u => .06 * wave(2*u) },
      { name: 'Polar bowl', kind: 'ditch', length: 42, slope: u => -.46 * wave(u) },
    ], obstacles: ['bridge','seesaw','kicker','bridge','rocks'],
  },
};
