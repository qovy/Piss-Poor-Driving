import type { JobView } from '../game/Jobs';
import { el } from './dom';

const amount = (n: number) => (Number.isInteger(n) ? n.toLocaleString('en') : n.toFixed(1));

/** One job as a line: what, how far along, and what it pays. */
export function jobRow(job: JobView, parent: Element): HTMLElement {
  const row = el('li', job.done ? 'job done' : 'job', '', parent);
  el('b', '', job.text, row);
  el('span', 'job-pay', job.done ? 'Paid' : job.pay.toLocaleString('en'), row);
  const bar = el('span', 'job-bar', '', row);
  el('i', '', '', bar).style.width = `${Math.round(job.share * 100)}%`;
  el('small', '', job.done ? 'Done' : `${amount(job.goal < 10 ? Math.floor(job.have * 10) / 10 : Math.floor(job.have))} / ${amount(job.goal)}`, row);
  return row;
}

/** The sticky note with the current jobs, on the pause and end screens. */
export function jobNote(jobs: readonly JobView[], parent: Element): HTMLElement {
  const note = el('section', 'note', '', parent);
  el('h3', '', 'Jobs', note);
  const list = el('ul', '', '', note);
  for (const j of jobs) jobRow(j, list);
  return note;
}
