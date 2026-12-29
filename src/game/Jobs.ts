import type { Tuning } from '../config/tuning';

/** In the order they are handed out. */
export const JOB_KINDS = ['distance', 'perfect', 'flips', 'air', 'coins', 'wheelie', 'total', 'combo', 'cans', 'close', 'cops', 'escapes'] as const;
export type JobKind = (typeof JOB_KINDS)[number];

/** Jobs to be done in a single run, or a single go. The rest add up over many. */
const AT_ONCE: ReadonlySet<JobKind> = new Set(['distance', 'air', 'wheelie', 'combo', 'cans']);

const s = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('en')} ${n === 1 ? one : many}`;
const WORDS: Record<JobKind, (n: number) => string> = {
  distance: (n) => `Drive ${n.toLocaleString('en')} m in one run`,
  perfect: (n) => `Stick ${s(n, 'perfect landing')}`,
  flips: (n) => `Do ${s(n, 'flip')} and live`,
  air: (n) => `Stay airborne for ${n} seconds`,
  coins: (n) => `Pick up ${s(n, 'coin')}`,
  wheelie: (n) => `Hold a ${n} second wheelie`,
  total: (n) => `Drive ${n.toLocaleString('en')} m in total`,
  combo: (n) => `Chain ${n} tricks in a row`,
  cans: (n) => `Grab ${s(n, 'fuel can')} in one run`,
  cops: (n) => `Get ${s(n, 'police car')} written off`,
  escapes: (n) => `Shake off the police ${n === 1 ? 'once' : `${n} times`}`,
  close: (n) => `Survive ${s(n, 'close shave')}`,
};

export interface Job { kind: JobKind; have: number }
/** What is saved. */
export interface JobsData {
  active: Job[];
  /** Jobs of each kind already done. Each one makes the next harder. */
  tier: Partial<Record<JobKind, number>>;
  /** Where in the order the next one comes from. */
  next: number;
}
export interface JobView { text: string; have: number; goal: number; share: number; pay: number; done: boolean }

export const JOBS_AT_A_TIME = 3;

export function newJobs(): JobsData {
  return { active: JOB_KINDS.slice(0, JOBS_AT_A_TIME).map((kind) => ({ kind, have: 0 })), tier: {}, next: JOBS_AT_A_TIME };
}

const count = (v: unknown, max: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(0, v)) : 0);

/** Repairs whatever was in the save. */
export function readJobs(raw: unknown): JobsData {
  const fresh = newJobs();
  if (typeof raw !== 'object' || raw === null) return fresh;
  const r = raw as Record<string, unknown>, tiers = (typeof r.tier === 'object' && r.tier !== null ? r.tier : {}) as Record<string, unknown>;
  const out: JobsData = { active: [], tier: {}, next: Math.floor(count(r.next, 1e6)) };
  for (const k of JOB_KINDS) if (k in tiers) out.tier[k] = Math.floor(count(tiers[k], 1000));
  for (const j of Array.isArray(r.active) ? r.active as unknown[] : []) {
    const job = (typeof j === 'object' && j !== null ? j : {}) as Record<string, unknown>, kind = JOB_KINDS.find((k) => k === job.kind);
    if (kind && out.active.length < JOBS_AT_A_TIME && !out.active.some((a) => a.kind === kind)) out.active.push({ kind, have: count(job.have, 1e9) });
  }
  while (out.active.length < JOBS_AT_A_TIME) out.active.push(draw(out));
  return out;
}

/** The next kind that is not already being worked on. */
function draw(d: JobsData): Job {
  for (;;) {
    const kind = JOB_KINDS[d.next++ % JOB_KINDS.length]!;
    if (!d.active.some((a) => a.kind === kind)) return { kind, have: 0 };
  }
}

/** Three things to do at a time. Works directly on the save. */
export class Jobs {
  constructor(private readonly data: JobsData, private readonly cfg: Tuning['jobs']) {}

  private goal(kind: JobKind): number {
    const steps: readonly number[] = this.cfg[kind], tier = this.data.tier[kind] ?? 0, last = steps.at(-1)!;
    if (tier < steps.length) return steps[tier]!;
    // Out of steps: jobs that add up keep growing, the rest are hard enough.
    return AT_ONCE.has(kind) ? last : last * (1 + 0.5 * (tier - steps.length + 1));
  }

  private look({ kind, have }: Job): JobView {
    const goal = this.goal(kind), pay = this.cfg.pay[Math.min(this.cfg.pay.length - 1, this.data.tier[kind] ?? 0)]!;
    return { text: WORDS[kind](goal), have: Math.min(have, goal), goal, share: Math.min(1, have / goal), pay, done: have >= goal };
  }

  get views(): JobView[] { return this.data.active.map((j) => this.look(j)); }

  /** Finished jobs make room for new ones, and jobs for a single run start over. */
  begin(): void {
    this.data.active.forEach((job, i, all) => {
      if (this.look(job).done) {
        this.data.tier[job.kind] = (this.data.tier[job.kind] ?? 0) + 1;
        all[i] = draw(this.data);
      } else if (AT_ONCE.has(job.kind)) job.have = 0;
    });
  }

  /** Something happened. Returns the jobs that finished because of it; each does so once. */
  note(kind: JobKind, amount: number): JobView[] {
    const job = this.data.active.find((j) => j.kind === kind);
    if (!job || this.look(job).done) return [];
    job.have = AT_ONCE.has(kind) ? Math.max(job.have, amount) : job.have + amount;
    const now = this.look(job);
    return now.done ? [now] : [];
  }
}
