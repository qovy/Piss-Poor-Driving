import type { Stunt } from '../game/Stunts';
import { el } from './dom';

export interface HudState { distance: number; best: number; coins: number; fuel: number; fuelLow: boolean }

/** Distance, best, coins, fuel bar and bonus pop-ups. Touches the page only when a value changes. */
export class Hud {
  private readonly root: HTMLElement;
  private readonly distance: HTMLElement;
  private readonly best: HTMLElement;
  private readonly coins: HTMLElement;
  private readonly fuel: HTMLElement;
  private readonly fill: HTMLElement;
  private readonly bonuses: HTMLElement;
  private readonly hint: HTMLElement;
  private readonly last: Record<string, string> = {};

  constructor(parent: Element) {
    this.root = el('div', 'hud', '', parent);
    const left = el('div', 'hud-distance', '', this.root);
    this.distance = el('strong', '', '0 m', left);
    this.best = el('span', '', '', left);
    this.fuel = el('div', 'hud-fuel', '', this.root);
    el('span', '', 'Fuel', this.fuel);
    const bar = el('div', 'bar', '', this.fuel);
    this.fill = el('i', '', '', bar);
    this.coins = el('div', 'hud-coins', '0', this.root);
    this.bonuses = el('div', 'bonuses', '', this.root);
    this.hint = el('div', 'hint', 'Hold GO. Try not to embarrass yourself.', this.root);
  }

  private set(key: string, value: string, apply: (v: string) => void): void {
    if (this.last[key] === value) return;
    this.last[key] = value;
    apply(value);
  }

  update(s: HudState): void {
    this.set('d', `${Math.floor(s.distance)} m`, (v) => { this.distance.textContent = v; });
    this.set('b', s.best > 0 ? `Best ${s.best} m` : 'No record yet', (v) => { this.best.textContent = v; });
    this.set('c', s.coins.toLocaleString('en'), (v) => { this.coins.textContent = v; });
    this.set('f', s.fuel.toFixed(3), (v) => { this.fill.style.transform = `scaleX(${v})`; });
    this.set('l', String(s.fuelLow), () => { this.fuel.classList.toggle('low', s.fuelLow); });
  }

  showHint(on: boolean): void { this.set('h', String(on), () => { this.hint.hidden = !on; }); }
  show(on: boolean): void { this.set('v', String(on), () => { this.root.classList.toggle('faded', !on); }); }

  bonus(s: Stunt): void {
    const node = el('div', 'bonus', s.name, this.bonuses);
    el('b', '', `+${s.coins}`, node);
    node.addEventListener('animationend', () => node.remove());
  }

  clearBonuses(): void { this.bonuses.replaceChildren(); }
}
