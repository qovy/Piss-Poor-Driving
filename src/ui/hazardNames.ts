import type { HazardKind } from '../terrain/hazards';

/** Who to blame on the crash report. */
export const BLAME: Readonly<Record<HazardKind, string>> = {
  whoops: 'Several small hills', ditch: 'A ditch, clearly marked', kicker: 'A ramp, and optimism', steps: 'Stairs. In a car', bridge: 'A bridge, technically',
  seesaw: 'Playground equipment', logs: 'Something that rolled', crates: 'Boxes', rocks: 'A rock that did not move',
  gap: 'A complete lack of road', loop: 'Centrifugal optimism', spring: 'Something bouncy', boost: 'Too much help', vent: 'Hot air', current: 'Going with the flow', dominoes: 'Dominoes, in order',
};
