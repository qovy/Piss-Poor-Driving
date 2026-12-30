import { LinePicker } from './oneLiners';
import type { JobView } from '../game/Jobs';
import type { HazardKind } from '../terrain/hazards';
import { calm, el } from './dom';
import { BLAME } from './hazardNames';
import { fillGoal } from './goal';
import type { Goal } from './names';
import { jobNote } from './JobNote';
import type { Mode } from './Garage';

export interface RunResult {
  mode: Mode;
  /** Nothing had been driven here before. */
  first: boolean;
  /** Trophies earned on the way, waiting in the garage. */
  trophies: number;
  cause: 'crashed' | 'stopped' | 'busted'; culprit: HazardKind | null; distance: number; best: number; record: boolean; goal: Goal | null;
  /** Coins by where they came from. */
  found: number; tricks: number; bonuses: number;
  combo: number; jobs: readonly JobView[];
}

/** End-of-run paperwork: one joke, the numbers, the jobs, and a big restart button. */
export class GameOver {
  private readonly root: HTMLElement;
  private readonly lines = new LinePicker();
  readonly buttons: HTMLElement;
  private readonly same: HTMLButtonElement;
  private photo: HTMLImageElement | null = null;
  private frame: HTMLElement | null = null;

  constructor(parent: Element, onRestart: () => void, onSame: () => void, private readonly onGoal: (goal: Goal) => void, private readonly picture: (name: string) => string) {
    this.root = el('div', 'screen over', '', parent);
    this.root.hidden = true;
    this.buttons = el('div', 'buttons');
    const again = el('button', 'big primary', 'Go again', this.buttons);
    again.type = 'button';
    again.addEventListener('click', onRestart);
    // The very same hills again, with the best run on them for company.
    this.same = el('button', 'big same', 'Same road', this.buttons);
    this.same.type = 'button';
    this.same.addEventListener('click', onSame);
  }

  get visible(): boolean { return !this.root.hidden; }

  /** The photo of the crash. It may turn up just before the report or just after. */
  evidence(img: HTMLImageElement): void { this.photo = img; this.pin(); }
  private pin(): void {
    if (!this.photo || !this.frame) return;
    this.photo.alt = 'The scene of the crash';
    this.photo.draggable = false;
    this.frame.replaceChildren(this.photo);
    this.frame.hidden = false;
  }

  show(r: RunResult): void {
    this.same.hidden = r.mode === 'dare';
    const card = el('div', 'report');
    const papers = el('div', 'papers', '', card);
    const form = el('div', 'form', '', papers);
    const top = el('div', 'form-top', '', form), words = el('div', '', '', top);
    el('h2', '', r.mode === 'chase' ? 'Police report' : r.mode === 'dare' ? 'Daily dare report' : 'Incident report', words);
    el('p', 'joke', this.lines.pick(r.record ? 'record' : r.cause), words);
    this.frame = el('figure', 'evidence', '', top);
    this.frame.hidden = true;
    this.pin();
    // The number that matters, and how it compares with the best one.
    const far = el('div', 'far', '', form), big = el('b', '', '', far);
    this.countUp(el('span', '', r.distance.toLocaleString('en'), big), r.distance);
    el('small', '', 'm', big);
    const track = el('div', 'track', '', far);
    el('span', '', r.record ? 'Your furthest yet' : r.first ? 'Nothing to beat yet. Until now' : r.distance >= r.best ? 'Level with your best' : `${(r.best - r.distance).toLocaleString('en')} m short of your best`, track);
    el('i', '', '', el('div', '', '', track)).style.width = `${Math.round(Math.min(1, r.distance / Math.max(1, r.best)) * 100)}%`;
    const rows = el('dl', '', '', form);
    const row = (name: string, value: string) => { const d = el('div', '', '', rows); el('dt', '', name, d); return el('dd', '', value, d); };
    const total = r.found + r.tricks + r.bonuses, coins = row('Coins earned', '');
    this.countUp(el('span', 'total price', total.toLocaleString('en'), coins), total);
    const from = [[r.found, 'found'], [r.tricks, 'from tricks'], [r.bonuses, 'in bonuses']] as const;
    if (r.tricks || r.bonuses) el('small', '', from.filter(([n]) => n > 0).map(([n, what]) => `${n.toLocaleString('en')} ${what}`).join(', '), coins);
    if (r.combo > 1) row('Best chain', `${r.combo} tricks in a row`);
    if (r.trophies) row('Trophies', r.trophies === 1 ? 'One to collect in the garage' : `${r.trophies} to collect in the garage`);
    row('Blamed on', r.cause === 'busted' ? 'The whole police force' : r.cause === 'stopped' ? 'An empty tank' : r.culprit ? BLAME[r.culprit] : 'The driver');
    el('div', r.record ? 'stamp good' : 'stamp', r.record ? 'New record' : r.cause === 'crashed' ? 'Wrecked' : r.cause === 'busted' ? 'Busted' : 'Out of fuel', top);
    jobNote(r.jobs, papers);
    const foot = el('div', 'report-foot', '', card);
    if (r.goal) this.goal(r.goal, foot);
    foot.append(this.buttons);
    this.root.replaceChildren(card);
    this.root.hidden = false;
  }

  /** What the coins are for: tap it to go and look at it. */
  private goal(goal: Goal, parent: Element): void {
    const box = el('button', 'goal', '', parent);
    box.type = 'button';
    fillGoal(box, goal, this.picture);
    box.addEventListener('click', () => this.onGoal(goal));
  }

  /** Runs the number up from nothing, once. */
  private countUp(node: HTMLElement, to: number): void {
    if (calm?.matches || to <= 0) return;
    const from = performance.now(), wait = 250, time = 700;
    const tick = (now: number) => {
      const k = Math.min(1, Math.max(0, (now - from - wait) / time));
      node.textContent = Math.round(to * (1 - (1 - k) ** 3)).toLocaleString('en');
      if (k < 1 && node.isConnected && this.visible) requestAnimationFrame(tick); else node.textContent = to.toLocaleString('en');
    };
    requestAnimationFrame(tick);
  }

  hide(): void { this.root.hidden = true; this.photo = this.frame = null; }
}
