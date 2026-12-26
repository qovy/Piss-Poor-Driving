import type { CarId } from '../config/tuning';

export interface CarLook {
  /** Radius in metres of the wheel in the picture. */
  wheelRadius: number;
  /** Where the driver holds the wheel, from the chassis middle. */
  hands: { x: number; y: number };
  shadow: number;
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
  banger: { wheelRadius: 0.43, hands: { x: 0.19, y: 0.5 }, shadow: 1, decal: { x: -0.15, y: 0.18, w: 1.9, h: 0.42 }, nose: { x: 1.38, y: -0.12 }, tail: { x: -1.3, y: 0.28 } },
  trolley: { wheelRadius: 0.3, hands: { x: 0.28, y: 0.44 }, shadow: 0.75, outerWheels: true, decal: { x: 0, y: 0.12, w: 1.6, h: 0.5 }, nose: { x: 0.95, y: -0.02 }, tail: { x: -0.95, y: 0.28 } },
  bathtub: { wheelRadius: 0.66, hands: { x: 0.2, y: 0.4 }, shadow: 1.12, outerWheels: true, decal: { x: -0.05, y: 0.2, w: 1.8, h: 0.28 }, nose: { x: 1.25, y: -0.06 }, tail: { x: -1.3, y: 0.3 } },
  icecream: { wheelRadius: 0.42, hands: { x: 0.31, y: 1.05 }, shadow: 1.05, decal: { x: -0.1, y: 0.12, w: 2.1, h: 0.3 }, nose: { x: 1.45, y: -0.06 }, tail: { x: -1.38, y: 0.68 } },
  roadster: { wheelRadius: 0.42, hands: { x: 0.07, y: 0.42 }, shadow: 1.05, decal: { x: -0.25, y: 0.12, w: 1.5, h: 0.2 }, nose: { x: 1.45, y: -0.1 }, tail: { x: -1.35, y: 0.26 } },
  shark: { wheelRadius: 0.42, hands: { x: 0.15, y: 0.38 }, shadow: 1.1, decal: { x: -0.05, y: 0.12, w: 1.6, h: 0.2 }, nose: { x: 1.5, y: -0.08 }, tail: { x: -1.4, y: 0.3 } },
  evader: { wheelRadius: 0.36, hands: { x: 0.56, y: 0.2 }, shadow: 1.15, roof: true, big: 1.08, decal: { x: -0.35, y: 0.14, w: 1.8, h: 0.22 }, nose: { x: 1.6, y: -0.02 }, tail: { x: -1.6, y: 0.28 } },
  truck: { wheelRadius: 0.43, hands: { x: 0.19, y: 0.5 }, shadow: 1.06, decal: { x: -0.15, y: 0.18, w: 2, h: 0.42 }, nose: { x: 1.42, y: -0.13 }, tail: { x: -1.32, y: 0.3 } },
  van: { wheelRadius: 0.42, hands: { x: 0.31, y: 1.05 }, shadow: 1.08, decal: { x: -0.1, y: 0.12, w: 2.2, h: 0.3 }, nose: { x: 1.5, y: -0.06 }, tail: { x: -1.4, y: 0.7 } },
  bubble: { wheelRadius: 0.66, hands: { x: 0.2, y: 0.4 }, shadow: 1.12, outerWheels: true, decal: { x: -0.05, y: 0.2, w: 1.9, h: 0.28 }, nose: { x: 1.3, y: -0.06 }, tail: { x: -1.35, y: 0.32 } },
};
