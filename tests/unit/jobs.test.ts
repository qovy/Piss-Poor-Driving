import { describe, expect, it } from 'vitest';
import { cloneTuning } from '../../src/config/tuning';
import { JOB_KINDS, JOBS_AT_A_TIME, Jobs, newJobs, readJobs } from '../../src/game/Jobs';
import { readSave } from '../../src/save/SaveStore';

const cfg = cloneTuning().jobs;

describe('jobs', () => {
  it('finish once, pay, and make room for a new and different one', () => {
    const data = newJobs(), jobs = new Jobs(data, cfg);
    expect(jobs.note('distance', cfg.distance[0]! - 1)).toEqual([]);
    expect(jobs.note('distance', cfg.distance[0]!)).toMatchObject([{ done: true, pay: cfg.pay[0] }]);
    expect(jobs.note('distance', 5000)).toEqual([]);
    expect(jobs.views[0]!.done).toBe(true);
    jobs.begin();
    expect(data.active.some((j) => j.kind === 'distance')).toBe(false);
    expect(data.active).toHaveLength(JOBS_AT_A_TIME);
    expect(new Set(data.active.map((j) => j.kind)).size).toBe(JOBS_AT_A_TIME);
    expect(data.tier.distance).toBe(1);
  });

  it('for one run start over, and the rest add up', () => {
    const data = newJobs(), jobs = new Jobs(data, cfg);
    jobs.note('distance', 100);
    jobs.note('distance', 60);
    expect(data.active[0]!.have).toBe(100);
    jobs.note('perfect', 1);
    jobs.begin();
    expect(data.active.map((j) => j.have)).toEqual([0, 1, 0]);
    jobs.note('perfect', 1);
    expect(data.active[1]!.have).toBe(2);
  });

  it('ignore what nobody asked for', () => {
    const data = newJobs();
    expect(new Jobs(data, cfg).note('close', 99)).toEqual([]);
    expect(data).toEqual(newJobs());
  });

  it('never run out, always pay and never get easier', () => {
    const data = newJobs(), jobs = new Jobs(data, cfg), last = new Map<string, number>();
    for (let round = 0; round < 300; round++) {
      const { kind } = data.active[round % JOBS_AT_A_TIME]!, { goal, pay, text } = jobs.views[round % JOBS_AT_A_TIME]!;
      expect(goal).toBeGreaterThanOrEqual(last.get(kind) ?? 0);
      expect(pay).toBeGreaterThan(0);
      expect(text).not.toMatch(/undefined|NaN/);
      last.set(kind, goal);
      expect(jobs.note(kind, goal)).toHaveLength(1);
      jobs.begin();
    }
    expect(last.size).toBe(JOB_KINDS.length);
  });

  it('survive any save', () => {
    const data = newJobs();
    new Jobs(data, cfg).note('perfect', 2);
    expect(readJobs(JSON.parse(JSON.stringify(data)))).toEqual(data);
    for (const bad of [null, 7, 'x', [], { active: 3 }, { active: [null, { kind: 'nope' }, { kind: 'air', have: 'lots' }, { kind: 'air' }], tier: { air: -4, x: 1 }, next: NaN }]) {
      const got = readJobs(bad);
      expect(got.active).toHaveLength(JOBS_AT_A_TIME);
      expect(new Set(got.active.map((j) => j.kind)).size).toBe(JOBS_AT_A_TIME);
      expect(() => new Jobs(got, cfg).views).not.toThrow();
    }
    // Saves from before there were jobs keep everything else.
    expect(readSave(JSON.stringify({ version: 3, coins: 77 }), 8)).toMatchObject({ coins: 77, jobs: newJobs() });
  });
});
