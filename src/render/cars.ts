import type { CarId } from '../config/tuning';

export interface CarLook {
  /** Radius in metres of the wheel in the picture. */
  wheelRadius: number;
  /** Where the driver holds the wheel, from the chassis middle. */
  hands: { x: number; y: number };
  shadow: number;
  /** Factory trim and the size of the accessory mounts. */
  trim: string;
  mount: number;
  /** Wheels bolted to the outside, so they cover the body. */
  outerWheels?: boolean;
  /** Has a roof that can come off, drawn as `<car>-roof-back` behind the driver and `<car>-roof` in front. */
  roof?: boolean;
  /** Its garage picture covers this much more than the others. */
  big?: number;
  /** Where a player's decal sits, in metres from the chassis middle: its middle and its size. */
  decal: { x: number; y: number; w: number; h: number };
  /** Where a bolt-on bumper sits at the front, in metres from the chassis middle. */
  nose: { x: number; y: number };
  /** Where a bolt-on spoiler sits at the back, in metres from the chassis middle. */
  tail: { x: number; y: number };
}

export const CAR_LOOKS: Readonly<Record<CarId, CarLook>> = {
  banger: { wheelRadius: 0.43, hands: { x: 0.19, y: 0.5 }, shadow: 1, trim: '#e47d27', mount: 1, decal: { x: 0, y: 0.035, w: 1.22, h: 0.53 }, nose: { x: 1.53, y: -0.12 }, tail: { x: -1.36, y: 0.37 } },
  trolley: { wheelRadius: 0.3, hands: { x: 0.28, y: 0.44 }, shadow: 0.75, outerWheels: true, trim: '#dd4122', mount: 0.81, decal: { x: 0, y: 0.13, w: 1.7, h: 0.57 }, nose: { x: 1.01, y: 0.02 }, tail: { x: -1.02, y: 0.48 } },
  bathtub: { wheelRadius: 0.66, hands: { x: 0.2, y: 0.4 }, shadow: 1.12, outerWheels: true, trim: '#e0aa48', mount: 1.02, decal: { x: 0, y: -0.01, w: 1.25, h: 0.52 }, nose: { x: 1.34, y: 0.13 }, tail: { x: -1.35, y: 0.28 } },
  icecream: { wheelRadius: 0.42, hands: { x: 0.31, y: 1.05 }, shadow: 1.05, trim: '#e27195', mount: 1.08, decal: { x: -0.16, y: 0.32, w: 2.12, h: 0.75 }, nose: { x: 1.5, y: 0.04 }, tail: { x: -1.41, y: 0.91 } },
  roadster: { wheelRadius: 0.42, hands: { x: 0.07, y: 0.42 }, shadow: 1.05, trim: '#cb3430', mount: 0.94, decal: { x: 0, y: -0.04, w: 1.19, h: 0.49 }, nose: { x: 1.58, y: -0.12 }, tail: { x: -1.4, y: 0.21 } },
  shark: { wheelRadius: 0.42, hands: { x: 0.15, y: 0.38 }, shadow: 1.1, trim: '#fac21e', mount: 0.96, decal: { x: 0, y: -0.05, w: 1.24, h: 0.49 }, nose: { x: 1.63, y: -0.14 }, tail: { x: -1.48, y: 0.24 } },
  evader: { wheelRadius: 0.36, hands: { x: 0.56, y: 0.2 }, shadow: 1.15, roof: true, big: 1.08, trim: '#d2a64b', mount: 0.92, decal: { x: 0.02, y: -0.14, w: 1.47, h: 0.56 }, nose: { x: 1.84, y: -0.24 }, tail: { x: -1.71, y: 0.28 } },
  truck: { wheelRadius: 0.47, hands: { x: 0.19, y: 0.5 }, shadow: 1.06, outerWheels: true, trim: '#f3af21', mount: 1.08, decal: { x: 0, y: 0.08, w: 1.12, h: 0.53 }, nose: { x: 1.53, y: -0.03 }, tail: { x: -1.45, y: 0.65 } },
  van: { wheelRadius: 0.44, hands: { x: 0.31, y: 1.05 }, shadow: 1.08, outerWheels: true, big: 1.08, trim: '#a0faff', mount: 1.03, decal: { x: 0, y: 0.27, w: 1.44, h: 0.78 }, nose: { x: 1.46, y: 0.15 }, tail: { x: -1.39, y: 0.84 } },
  bubble: { wheelRadius: 0.6, hands: { x: 0.2, y: 0.4 }, shadow: 1.12, outerWheels: true, trim: '#5ce1d6', mount: 0.9, decal: { x: 0, y: 0.02, w: 1.16, h: 0.55 }, nose: { x: 1.33, y: 0.17 }, tail: { x: -1.23, y: 0.19 } },
  frank: { wheelRadius: 0.4, hands: { x: 0.24, y: 0.46 }, shadow: 1.2, outerWheels: true, big: 1.08, trim: '#ffe325', mount: 0.94, decal: { x: 0, y: 0.01, w: 1.7, h: 0.43 }, nose: { x: 1.65, y: 0.06 }, tail: { x: -1.42, y: 0.33 } },
  flightrisk: { wheelRadius: 0.4, hands: { x: 0.15, y: -0.03 }, shadow: 1.2, outerWheels: true, trim: '#bbfa26', mount: 0.94, decal: { x: 0, y: -0.32, w: 1.1, h: 0.34 }, nose: { x: 1.79, y: -0.44 }, tail: { x: -1.55, y: 0.08 } },
  mortgage: { wheelRadius: 0.4, hands: { x: 0.15, y: -0.03 }, shadow: 1.2, outerWheels: true, trim: '#ff770e', mount: 0.94, decal: { x: 0, y: -0.32, w: 1.1, h: 0.34 }, nose: { x: 1.79, y: -0.44 }, tail: { x: -1.55, y: 0.08 } },
  skipper: { wheelRadius: 0.47, hands: { x: 0.18, y: 0.52 }, shadow: 1.16, outerWheels: true, big: 1.08, trim: '#fda334', mount: 1, decal: { x: 0, y: 0.055, w: 1.58, h: 0.45 }, nose: { x: 1.59, y: 0.29 }, tail: { x: -1.45, y: 0.32 } },
  hotrod: { wheelRadius: 0.48, hands: { x: -0.05, y: 0.4 }, shadow: 1.1, outerWheels: true, big: 1.08, trim: '#ff8a0c', mount: 0.94, decal: { x: -0.45, y: -0.03, w: 1.2, h: 0.42 }, nose: { x: 1.45, y: -0.24 }, tail: { x: -1.42, y: 0.4 } },
  jet: { wheelRadius: 0.44, hands: { x: 0.27, y: 0.36 }, shadow: 1.25, big: 1.16, trim: '#e2521a', mount: 0.94, decal: { x: 0.1, y: -0.02, w: 1.1, h: 0.42 }, nose: { x: 1.7, y: -0.18 }, tail: { x: -1.5, y: 0.3 } },
  monster: { wheelRadius: 0.82, hands: { x: 0.19, y: 0.58 }, shadow: 1.45, outerWheels: true, big: 1.2, trim: '#7a2ec4', mount: 1.1, decal: { x: 0, y: 0.2, w: 1.5, h: 0.46 }, nose: { x: 1.84, y: -0.06 }, tail: { x: -1.66, y: 0.6 } },
  armoured: { wheelRadius: 0.54, hands: { x: 0.37, y: 0.48 }, shadow: 1.3, outerWheels: true, big: 1.12, trim: '#e8b20c', mount: 1.05, decal: { x: 0.05, y: -0.08, w: 1.1, h: 0.42 }, nose: { x: 1.85, y: -0.14 }, tail: { x: -1.7, y: 0.76 } },
  rocket: { wheelRadius: 0.5, hands: { x: 0.07, y: 0.44 }, shadow: 1.3, outerWheels: true, big: 1.16, trim: '#c8231a', mount: 0.94, decal: { x: -0.1, y: 0.05, w: 1.3, h: 0.4 }, nose: { x: 1.9, y: -0.02 }, tail: { x: -1.5, y: 0.4 } },
  golden: { wheelRadius: 0.42, hands: { x: 0.43, y: 0.26 }, shadow: 1.25, big: 1.16, trim: '#f2a61a', mount: 0.94, decal: { x: 0.05, y: -0.12, w: 1.2, h: 0.4 }, nose: { x: 1.9, y: -0.34 }, tail: { x: -1.8, y: 0.2 } },
};
