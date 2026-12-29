import { Box, Chain, Circle, Polygon, RevoluteJoint, Vec2, type Body, type World } from 'planck';
import type { Tuning } from '../config/tuning';
import type { Chunk, ChunkListener } from '../terrain/ChunkManager';
import { APRON, loopAt, zoneOf, type Hazard } from '../terrain/hazards';
import { hash } from '../terrain/noise';
import type { TerrainGenerator } from '../terrain/TerrainGenerator';
import { CAR, COP } from './Car';
import { DECK, GROUND, LOOSE, ROAD } from './TerrainBodies';
import { TrackedBody } from './TrackedBody';


const DECKING = { filterCategoryBits: DECK, filterMaskBits: 0xffff & ~(DECK | ROAD) };

export type PieceKind = 'plank' | 'seesaw' | 'seesaw-foot' | 'log' | 'crate' | 'rock' | 'domino' | 'loop' | 'spring' | 'boost' | 'vent' | 'current';
/** One solid part of a hazard, for the physics and for whoever draws it. */
export interface Piece { kind: PieceKind; tracked: TrackedBody; width: number; height: number; hazard: Hazard; index: number; shoved: number }

/** Which half of a loop something belongs to. Only the half a car is due on is solid to it. */
export interface LoopSide { hazard: Hazard; side: 'up' | 'down' }

export interface HazardListener { pieceAdded(p: Piece): void; pieceRemoved(p: Piece, smashed: boolean): void }

/** Builds the solid parts of hazards while the road under them exists. */
export class Hazards implements ChunkListener {
  readonly pieces = new Set<Piece>();
  private readonly byChunk = new Map<number, Piece[]>();
  private readonly listeners: HazardListener[] = [];

  constructor(private readonly world: World, private readonly terrain: TerrainGenerator, private readonly t: Tuning['hazards']) {}

  listen(l: HazardListener): void {
    this.listeners.push(l);
    for (const p of this.pieces) l.pieceAdded(p);
  }

  /** A hazard belongs to the chunk it starts in. Chunks behind the car outlive the longest bridge. */
  chunkAdded(c: Chunk): void {
    const from = c.points[0]!.x, to = c.points.at(-1)!.x, made: Piece[] = [];
    for (const h of this.terrain.hazards.between(from, to)) if (h.from >= from && h.from < to) made.push(...this.build(h));
    this.byChunk.set(c.index, made);
    for (const p of made) { this.pieces.add(p); for (const l of this.listeners) l.pieceAdded(p); }
  }

  chunkRemoved(c: Chunk): void {
    for (const p of this.byChunk.get(c.index) ?? []) this.remove(p);
    this.byChunk.delete(c.index);
  }

  private remove(p: Piece, smashed = false): void {
    if (!this.pieces.delete(p)) return;
    this.world.destroyBody(p.tracked.body);
    for (const l of this.listeners) l.pieceRemoved(p, smashed);
  }

  /** Loose things break up instead of wedging under the car. */
  step(dt: number): void {
    for (const p of this.pieces) {
      const { body } = p.tracked;
      if (!body.isDynamic()) continue;
      p.tracked.remember();
      if (body.getUserData() !== LOOSE) continue;
      const hit = carOn(body);
      if (hit) {
        const v = hit.getLinearVelocity(), w = body.getLinearVelocity();
        p.shoved += dt;
        if (p.shoved > this.t.smashAfter || (p.shoved > dt * 2 && Math.hypot(v.x - w.x, v.y - w.y) > this.t.smashSpeed)) this.remove(p, true);
      } else if (body.getPosition().y < this.terrain.heightAt(body.getPosition().x) - 8) this.remove(p);
    }
  }

  private build(h: Hazard): Piece[] {
    switch (h.kind) {
      case 'bridge': return this.bridge(h);
      case 'seesaw': return this.seesaw(h);
      case 'logs': return this.logs(h);
      case 'crates': return this.crates(h);
      case 'rocks': return this.rocks(h);
      case 'dominoes': return this.dominoes(h);
      case 'loop': return [this.marker('boost', h), this.loop(h)];
      case 'spring': case 'boost': case 'vent': case 'current': return [this.marker(h.kind, h)];
      default: return [];
    }
  }

  private piece(kind: PieceKind, hazard: Hazard, index: number, body: Body, width: number, height: number): Piece {
    return { kind, hazard, index, width, height, shoved: 0, tracked: new TrackedBody(body) };
  }

  /** Loose planks strung between two banks. */
  private bridge(h: Hazard): Piece[] {
    const c = this.t, n = h.count, a = h.from + APRON, b = h.to - APRON;
    const left = this.terrain.heightAt(a), right = this.terrain.heightAt(b), half = c.plankThickness / 2;
    const deck = (i: number): Vec2 => {
      const t = i / n;
      return new Vec2(a + (b - a) * t, left + (right - left) * t - half - 4 * t * (1 - t) * c.bridgeSag * (b - a));
    };
    const parts: Piece[] = [];
    let last: Body = this.world.createBody({ type: 'static', userData: GROUND });
    const bank = last;
    for (let i = 0; i < n; i++) {
      const p = deck(i), q = deck(i + 1), length = Math.hypot(q.x - p.x, q.y - p.y);
      const body = this.world.createBody({ type: 'dynamic', position: Vec2.mid(p, q), angle: Math.atan2(q.y - p.y, q.x - p.x), userData: GROUND, linearDamping: 0.3, angularDamping: 1.5 });
      // Neighbouring planks overlap a little so a wheel never finds the crack.
      body.createFixture({ shape: new Box(length / 2 + 0.03, half), density: c.plankMass / (length * c.plankThickness), friction: 1, ...DECKING });
      this.world.createJoint(new RevoluteJoint({}, last, body, p));
      parts.push(this.piece('plank', h, i, body, length, c.plankThickness));
      last = body;
    }
    this.world.createJoint(new RevoluteJoint({}, last, bank, deck(n)));
    // The anchor body has no shape. It goes when the first plank does.
    parts.push(this.piece('plank', h, -1, bank, 0, 0));
    return parts;
  }

  /** A plank on a pivot, resting on its near end until something heavy crosses the middle. */
  private seesaw(h: Hazard): Piece[] {
    const c = this.t, x = (h.from + h.to) / 2, y = this.terrain.heightAt(x), half = c.seesawLength / 2;
    const tilt = Math.asin(Math.min(0.9, c.seesawHeight / half));
    const foot = this.world.createBody({ type: 'static', position: new Vec2(x, y), userData: GROUND });
    foot.createFixture({ shape: new Polygon([new Vec2(-0.3, 0), new Vec2(0.3, 0), new Vec2(0.06, c.seesawHeight - 0.12), new Vec2(-0.06, c.seesawHeight - 0.12)]), friction: 1, ...DECKING });
    const board = this.world.createBody({ type: 'dynamic', position: new Vec2(x, y + c.seesawHeight), angle: tilt, userData: GROUND, angularDamping: 0.8 });
    board.createFixture({ shape: new Box(half, 0.07), density: c.seesawMass / (c.seesawLength * 0.14), friction: 1, ...DECKING });
    // A weight at the near end brings the board back down for the next victim.
    board.setMassData({ mass: c.seesawMass, center: new Vec2(-0.35, 0), I: (c.seesawMass * c.seesawLength ** 2) / 12 });
    this.world.createJoint(new RevoluteJoint({ enableLimit: true, lowerAngle: -tilt * 2, upperAngle: 0 }, foot, board, board.getPosition()));
    return [this.piece('seesaw-foot', h, 0, foot, 0.8, c.seesawHeight), this.piece('seesaw', h, 0, board, c.seesawLength, 0.14)];
  }

  private logs(h: Hazard): Piece[] {
    const c = this.t;
    return Array.from({ length: h.count }, (_, i) => {
      const x = h.from + 3 + i * 2.5, r = c.logRadius * (1 + 0.15 * hash(this.terrain.seed, 70, h.id * 8 + i));
      const body = this.world.createBody({ type: 'dynamic', position: new Vec2(x, this.terrain.heightAt(x) + r + 0.03), angle: i, userData: LOOSE, angularDamping: 2.5, linearDamping: 0.2 });
      body.createFixture({ shape: new Circle(r), density: c.logMass / (Math.PI * r * r), friction: 0.7, restitution: 0.1 });
      body.setAwake(false);
      return this.piece('log', h, i, body, r * 2, r * 2);
    });
  }

  /** Something to draw where a gadget works. Nothing to bump into. */
  private marker(kind: 'spring' | 'boost' | 'vent' | 'current', h: Hazard): Piece {
    const { from, to } = zoneOf(h, this.t), x = (from + to) / 2;
    return this.piece(kind, h, 0, this.world.createBody({ type: 'static', position: new Vec2(x, this.terrain.heightAt(x)) }), to - from, 0);
  }

  private loop(h: Hazard): Piece {
    const r = this.t.loopRadius, x = loopAt(h, this.t), y = this.terrain.heightAt(x);
    const body = this.world.createBody({ type: 'static', position: new Vec2(x, y + r), userData: GROUND });
    // The two overlap over the top, so that no wheel ever finds the end of one.
    const N = 42, OVER = 1.2, half = (from: number) => Array.from({ length: N + 1 }, (_, i) => { const a = from + ((Math.PI + OVER) * i) / N; return new Vec2(Math.cos(a) * r, Math.sin(a) * r); });
    for (const [side, from] of [['up', -Math.PI / 2], ['down', Math.PI / 2 - OVER]] as const) body.createFixture({ shape: new Chain(half(from), false), friction: 1, userData: { hazard: h, side } satisfies LoopSide });
    return this.piece('loop', h, 0, body, r * 2, r * 2);
  }

  private dominoes(h: Hazard): Piece[] {
    const c = this.t, w = c.dominoWidth, tall = c.dominoHeight;
    return Array.from({ length: h.count }, (_, i) => {
      const x = h.from + APRON + 1 + i * c.dominoGap;
      const body = this.world.createBody({ type: 'dynamic', position: new Vec2(x, this.terrain.heightAt(x) + tall / 2 + 0.02), userData: LOOSE, angularDamping: 0.4 });
      body.createFixture({ shape: new Box(w / 2, tall / 2), density: c.dominoMass / (w * tall), friction: 0.35, restitution: 0.05 });
      body.setAwake(false);
      return this.piece('domino', h, i, body, w, tall);
    });
  }

  /** A little pyramid. */
  private crates(h: Hazard): Piece[] {
    const c = this.t, s = c.crateSize, parts: Piece[] = [], mid = (h.from + h.to) / 2;
    for (let row = 0; row < Math.min(h.count, 3); row++) {
      const wide = h.count - row;
      for (let k = 0; k < wide; k++) {
        const x = mid + (k - (wide - 1) / 2) * (s + 0.04), base = this.terrain.heightAt(x), slope = Math.atan(this.terrain.slopeAt(mid));
        const body = this.world.createBody({ type: 'dynamic', position: new Vec2(x - Math.sin(slope) * row * s, base + (row + 0.5) * (s + 0.01) + 0.04), angle: slope, userData: LOOSE, angularDamping: 0.5 });
        body.createFixture({ shape: new Box(s / 2, s / 2), density: c.crateMass / (s * s), friction: 0.45, restitution: 0.15 });
        body.setAwake(false);
        parts.push(this.piece('crate', h, parts.length, body, s, s));
      }
    }
    return parts;
  }

  /** Boulders buried in the road. They do not move. You do. */
  private rocks(h: Hazard): Piece[] {
    const c = this.t;
    return Array.from({ length: h.count }, (_, i) => {
      const x = h.from + 1 + (i + 0.5) * c.rockGap + 0.6 * hash(this.terrain.seed, 71, h.id * 8 + i);
      const tall = (c.rockHeightStart + (c.rockHeightEnd - c.rockHeightStart) * h.nerve) * (1 + 0.2 * hash(this.terrain.seed, 72, h.id * 8 + i)), w = tall * 2.1;
      const body = this.world.createBody({ type: 'static', position: new Vec2(x, this.terrain.heightAt(x)), angle: Math.atan(this.terrain.slopeAt(x)), userData: GROUND });
      body.createFixture({ shape: new Polygon([new Vec2(-w, -0.12), new Vec2(w, -0.12), new Vec2(w * 0.72, tall * 0.55), new Vec2(w * 0.3, tall), new Vec2(-w * 0.25, tall * 0.96), new Vec2(-w * 0.7, tall * 0.5)]), friction: 1 });
      return this.piece('rock', h, i, body, w * 2, tall);
    });
  }
}

/** Whatever part of a car is touching this. */
function carOn(body: Body): Body | null {
  for (let c = body.getContactList(); c; c = c.next ?? null) if (c.contact.isTouching() && (c.other?.getUserData() === CAR || c.other?.getUserData() === COP)) return c.other;
  return null;
}
