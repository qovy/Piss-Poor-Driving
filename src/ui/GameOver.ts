import { LinePicker } from './oneLiners';
import type { JobView } from '../game/Jobs';
import type { HazardKind } from '../terrain/hazards';
import { calm, el } from './dom';
import { BLAME } from './hazardNames';
import { jobNote } from './JobNote';

export interface RunResult {
  /** Whether the police were involved. */
  chase: boolean;
  cause: 'crashed' | 'stopped' | 'busted'; culprit: HazardKind | null; distance: number; best: number; record: boolean; goal: string | null;
  /** Coins by where they came from. */
  found: number; tricks: number; bonuses: number;
  combo: number; jobs: readonly JobView[];
}

/** End-of-run paperwork: one joke, the numbers, the jobs, and a big restart button. */
export class GameOver {
  private readonly root: HTMLElement;
  private readonly lines = new LinePicker();
  readonly buttons: HTMLElement;

  constructor(parent: Element, onRestart: () => void) {
    this.root = el('div', 'screen over', '', parent);
    this.root.hidden = true;
    this.buttons = el('div', 'buttons');
    const again = el('button', 'big primary', 'Go again', this.buttons);
    again.type = 'button';
    again.addEventListener('click', onRestart);
  }

  get visible(): boolean { return !this.root.hidden; }

  show(r: RunResult): void {
    const card = el('div', 'report');
    const papers = el('div', 'papers', '', card);
    const form = el('div', 'form', '', papers);
    el('h2', '', r.chase ? 'Police report' : 'Incident report', form);
    el('p', 'joke', this.lines.pick(r.record ? 'record' : r.cause), form);
    const rows = el('dl', '', '', form);
    const row = (name: string, value: string) => { const d = el('div', '', '', rows); el('dt', '', name, d); return el('dd', '', value, d); };
    row('Distance', `${r.distance.toLocaleString('en')} m`);
    // Where this run ended along the best one.
    const track = el('div', 'track', '', rows);
    el('dt', '', 'Best', track);
    const road = el('span', '', '', el('dd', '', `${r.best.toLocaleString('en')} m`, track));
    el('i', '', '', road).style.width = `${Math.round(Math.min(1, r.distance / Math.max(1, r.best)) * 100)}%`;
    const total = r.found + r.tricks + r.bonuses, coins = row('Coins earned', '');
    this.countUp(el('span', 'total price', total.toLocaleString('en'), coins), total);
    const from = [[r.found, 'found'], [r.tricks, 'from tricks'], [r.bonuses, 'in bonuses']] as const;
    if (r.tricks || r.bonuses) el('small', '', from.filter(([n]) => n > 0).map(([n, what]) => `${n.toLocaleString('en')} ${what}`).join(', '), coins);
    if (r.combo > 1) row('Best chain', `${r.combo} tricks in a row`);
    row('Blamed on', r.cause === 'busted' ? 'The whole police force' : r.cause === 'stopped' ? 'An empty tank' : r.culprit ? BLAME[r.culprit] : 'The driver');
    el('div', r.record ? 'stamp good' : 'stamp', r.record ? 'New record' : r.cause === 'crashed' ? 'Wrecked' : r.cause === 'busted' ? 'Busted' : 'Out of fuel', form);
    jobNote(r.jobs, papers);
    if (r.goal) el('p', 'goal price', r.goal, card);
    card.append(this.buttons);
    this.root.replaceChildren(card);
    this.root.hidden = false;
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

  hide(): void { this.root.hidden = true; }
}
