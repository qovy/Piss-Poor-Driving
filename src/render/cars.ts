import type { CarId } from '../config/tuning';

export interface CarLook {
  /** Radius in metres of the wheel in the picture. */
  wheelRadius: number;
  /** Where the driver holds the wheel, from the chassis middle. */
  hands: { x: number; y: number };
  shadow: number;
  /** Wheels bolted to the outside, so they cover the body. */
  outerWheels?: boolean;
}

export const CAR_LOOKS: Readonly<Record<CarId, CarLook>> = {
  banger: { wheelRadius: 0.43, hands: { x: 0.19, y: 0.5 }, shadow: 1 },
  trolley: { wheelRadius: 0.3, hands: { x: 0.28, y: 0.44 }, shadow: 0.75, outerWheels: true },
  bathtub: { wheelRadius: 0.66, hands: { x: 0.2, y: 0.4 }, shadow: 1.12, outerWheels: true },
  icecream: { wheelRadius: 0.42, hands: { x: 0.31, y: 1.05 }, shadow: 1.05 },
  roadster: { wheelRadius: 0.42, hands: { x: 0.07, y: 0.42 }, shadow: 1.05 },
  shark: { wheelRadius: 0.42, hands: { x: 0.15, y: 0.38 }, shadow: 1.1 },
  evader: { wheelRadius: 0.43, hands: { x: 0.19, y: 0.38 }, shadow: 1.1 },
};
