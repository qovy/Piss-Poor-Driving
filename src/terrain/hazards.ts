import { routes, type RoadSection } from './routes';
import type { Tuning } from '../config/tuning';
import { hash } from './noise';

/** Shapes in the road itself come first, then things standing on it. */
export const HAZARD_KINDS = ['whoops', 'ditch', 'kicker', 'steps', 'bridge', 'seesaw', 'logs', 'crates', 'rocks'] as const;
export type HazardKind = (typeof HAZARD_KINDS)[number];

export interface Hazard {
  id: number;
  kind: HazardKind;
  /** The stretch of road it changes, including a short run-up. */
  from: number;
  to: number;
  /** 0 near the start, approaching 1 far out. */
  nerve: number;
  count: number;
  section?: RoadSection;
}

const ORDER = 60, GAP = 61, COUNT = 62;
/** Flat road before and after a bridge or seesaw. */
export const APRON = 2;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };

/** Decides, from the seed alone, what is waiting where. */
export class HazardPlan {
  private readonly list: Hazard[] = [];
  private nextX: number;
  private bag: HazardKind[] = [];

  constructor(private readonly seed: number, private readonly cfg: Tuning['hazards'], private readonly step: number) { this.nextX = cfg.first; }

  /** Shuffle a local mix, keeping repeated obstacles apart. */
  private draw(id: number): HazardKind {
    const last = this.list.at(-1)?.kind;
    const route = routes[this.cfg.route];
    if (!this.bag.length) {
      this.bag = [...(route?.obstacles ?? HAZARD_KINDS)].map((k, i) => ({ k, s: hash(this.seed, ORDER, id * 16 + i) })).sort((a, b) => a.s - b.s).map((e) => e.k);
      if (this.bag.at(-1) === last) this.bag.reverse();
    }
    if (route && this.bag.at(-1) === last) {
      const other = this.bag.findIndex(k => k !== last);
      if (other >= 0) return this.bag.splice(other, 1)[0]!;
    }
    return this.bag.pop()!;
  }

  private plan(until: number): void {
    const c = this.cfg;
    while (this.cfg.density > 0 && this.nextX < until) {
      const id = this.list.length, route = routes[c.route];
      const section = route && id % 3 === 0 ? route.sections[Math.floor(id / 3) % route.sections.length] : undefined;
      const kind = section?.kind ?? this.draw(id);
      const nerve = 1 - Math.exp(-this.nextX / c.growDistance);
      const r = hash(this.seed, COUNT, id) * 0.5 + 0.5;
      const more = (low: number, high: number) => Math.round(lerp(low, high, nerve * 0.6 + r * 0.4));
      const [count, length] = (() => {
        if (section) return [1, section.length * (0.92 + r * 0.16)];
        switch (kind) {
          case 'whoops': { const n = more(3, 8); return [n, n * c.whoopLength]; }
          case 'ditch': { const n = more(1, 3); return [n, n * c.ditchLength]; }
          case 'kicker': return [1, c.kickerLength];
          case 'steps': { const n = more(2, 4); return [n, n * c.stepLength]; }
          case 'bridge': { const n = more(10, 18); return [n, n * c.plankLength + APRON * 2]; }
          case 'seesaw': return [1, c.seesawLength + APRON * 2];
          case 'logs': { const n = more(1, 3); return [n, 4 + n * 2.5]; }
          case 'crates': { const n = more(2, 4); return [n, 5 + n * c.crateSize]; }
          case 'rocks': { const n = more(1, c.route === 'desert' ? 2 : 4); return [n, 2 + n * c.rockGap]; }
        }
      })();
      const snap = (x: number) => Math.round(x / this.step) * this.step;
      const from = snap(this.nextX), to = snap(from + length);
      this.list.push({ id, kind, from, to, nerve, count, section });
      this.nextX = to + (lerp(c.gapStart, c.gapEnd, nerve) * (1 + c.gapJitter * hash(this.seed, GAP, id))) / c.density;
    }
  }

  /** Hazards touching this stretch of road. */
  between(a: number, b: number): Hazard[] {
    this.plan(b + 1);
    return this.list.filter((h) => h.to > a && h.from < b);
  }

  at(x: number): Hazard | undefined {
    this.plan(x + 1);
    let lo = 0, hi = this.list.length - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1, h = this.list[mid]!;
      if (x < h.from) hi = mid - 1; else if (x >= h.to) lo = mid + 1; else return h;
    }
    return undefined;
  }

  next(x: number): Hazard {
    this.plan(x + 200);
    return this.list.find((h) => h.to > x)!;
  }
}

/** Share of the hills' slope that is left inside a hazard. */
export function hillShare(h: Hazard, x: number): number {
  const level = h.kind === 'bridge' || h.kind === 'seesaw';
  const inside = smooth(Math.min(x - h.from, h.to - x) / APRON);
  return lerp(1, level ? 0 : 0.45, inside);
}

/** Extra slope a hazard adds to the road. Everything standing on the road adds none. */
export function hazardSlope(h: Hazard, x: number, c: Tuning['hazards']): number {
  const u = x - h.from;
  const part = (length: number) => (u % length) / length;
  switch (h.kind) {
    case 'whoops': return lerp(c.whoopSlopeStart, c.whoopSlopeEnd, h.nerve) * Math.sin(part(c.whoopLength) * Math.PI * 2);
    case 'ditch': return -lerp(c.ditchSlopeStart, c.ditchSlopeEnd, h.nerve) * Math.sin(smooth(part(c.ditchLength) * 1.6) * Math.PI * 2);
    case 'kicker': {
      // A long climb, a sharp lip, and nothing underneath.
      const s = lerp(c.kickerSlopeStart, c.kickerSlopeEnd, h.nerve), t = part(c.kickerLength);
      return t < 0.55 ? s * smooth(t / 0.4) : -s * 1.35 * Math.sin(((t - 0.55) / 0.45) * Math.PI);
    }
    case 'steps': { const t = part(c.stepLength); return t < 0.45 ? c.stepSlope * Math.sin((t / 0.45) * Math.PI) : 0; }
    case 'bridge': {
      const span = h.to - h.from - APRON * 2, v = u - APRON;
      if (v <= 0 || v >= span) return 0;
      const wall = Math.min(c.ravineDepth / c.ravineSlope, span / 2 - 0.4);
      return v < wall ? -c.ravineSlope : v > span - wall ? c.ravineSlope : 0;
    }
    default: return 0;
  }
}
