import { LinePicker } from './oneLiners';
import { el } from './dom';

export interface RunResult { cause: 'crashed' | 'stopped'; distance: number; best: number; record: boolean; coins: number }

/** End-of-run card: one joke, the numbers, and a big restart button. */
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
    const card = el('div', 'card');
    el('h2', '', r.record ? 'New record!' : r.cause === 'crashed' ? 'Wrecked' : 'Out of fuel', card);
    el('p', 'joke', this.lines.pick(r.record ? 'record' : r.cause), card);
    const stats = el('dl', '', '', card);
    const stat = (name: string, value: string) => { const d = el('div', '', '', stats); el('dt', '', name, d); el('dd', '', value, d); };
    stat('Distance', `${r.distance} m`);
    stat('Best', `${r.best} m`);
    stat('Coins earned', r.coins.toLocaleString('en'));
    card.append(this.buttons);
    this.root.replaceChildren(card);
    this.root.hidden = false;
  }

  hide(): void { this.root.hidden = true; }
}
