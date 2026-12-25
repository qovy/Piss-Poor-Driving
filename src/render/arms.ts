export interface Point { x: number; y: number }

/** Where the elbow and hand go when an arm of two equal bones reaches from a shoulder towards something. Elbow down. */
export function bendArm(s: Point, to: Point, bone: number): { elbow: Point; hand: Point } {
  const dx = to.x - s.x, dy = to.y - s.y;
  const d = Math.min(bone * 1.98, Math.max(0.05, Math.hypot(dx, dy)));
  const aim = Math.atan2(dy, dx), bend = Math.acos(d / (2 * bone));
  const elbow = { x: s.x + Math.cos(aim - bend) * bone, y: s.y + Math.sin(aim - bend) * bone };
  return { elbow, hand: { x: elbow.x + Math.cos(aim + bend) * bone, y: elbow.y + Math.sin(aim + bend) * bone } };
}
/** Shoulder of the far (0) and near (1) arm, from the middle of the torso. */
export const shoulder = (i: number, torsoLength: number): Point => ({ x: i ? 0.02 : 0.08, y: torsoLength / 2 - 0.09 });
/** Where that hand holds the wheel, from the chassis middle. */
export const grip = (i: number, hands: Point): Point => ({ x: hands.x + (i ? 0 : 0.04), y: hands.y });
