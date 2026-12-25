import { LinePicker } from './oneLiners';
import type { HazardKind } from '../terrain/hazards';
import { el } from './dom';
import { BLAME } from './hazardNames';

export interface RunResult { cause: 'crashed' | 'stopped'; culprit: HazardKind | null; distance: number; best: number; record: boolean; coins: number }

/** End-of-run paperwork: one joke, the numbers, and a big restart button. */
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
    const form = el('div', 'form', '', card);
    el('h2', '', 'Incident report', form);
    el('p', 'joke', this.lines.pick(r.record ? 'record' : r.cause), form);
    const rows = el('dl', '', '', form);
    const row = (name: string, value: string) => { const d = el('div', '', '', rows); el('dt', '', name, d); el('dd', '', value, d); };
    row('Distance', `${r.distance} m`);
    row('Best', `${r.best} m`);
    row('Coins earned', r.coins.toLocaleString('en'));
    row('Blamed on', r.cause === 'stopped' ? 'An empty tank' : r.culprit ? BLAME[r.culprit] : 'The driver');
    el('div', r.record ? 'stamp good' : 'stamp', r.record ? 'New record' : r.cause === 'crashed' ? 'Wrecked' : 'Out of fuel', form);
    card.append(this.buttons);
    this.root.replaceChildren(card);
    this.root.hidden = false;
  }

  hide(): void { this.root.hidden = true; }
}
