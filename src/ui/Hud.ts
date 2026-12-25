import type { Stunt } from '../game/Stunts';
import { el } from './dom';

export interface HudState { distance: number; best: number; coins: number; fuel: number; fuelLow: boolean }

const DRUMS = 4;
/** Needle travel in degrees, from empty to full. */
const SWEEP = 104;

/** Dashboard instruments and bonus pop-ups. Touches the page only when a value changes. */
export class Hud {
  private readonly root: HTMLElement;
  private readonly odometer: HTMLElement;
  private readonly drums: HTMLElement[] = [];
  private readonly best: HTMLElement;
  private readonly coins: HTMLElement;
  private readonly fuel: HTMLElement;
  private readonly needle: SVGElement;
  private readonly bonuses: HTMLElement;
  private readonly hint: HTMLElement;
  private readonly last: Record<string, string> = {};

  constructor(parent: Element, onPause: () => void) {
    this.root = el('div', 'hud', '', parent);
    const left = el('div', 'hud-distance', '', this.root);
    this.odometer = el('div', 'odometer', '', left);
    this.odometer.setAttribute('role', 'img');
    for (let i = 0; i < DRUMS; i++) {
      const drum = el('i', '', '', el('b', '', '', this.odometer));
      drum.textContent = '0123456789'.split('').join('\n');
      this.drums.push(drum);
    }
    el('small', '', 'm', this.odometer);
    this.best = el('span', '', '', left);

    this.fuel = el('div', 'hud-fuel', '', this.root);
    const ticks = Array.from({ length: 9 }, (_, i) => {
      const a = ((i / 8 - 0.5) * SWEEP - 90) * (Math.PI / 180), r = i % 4 ? 46 : 42;
      const at = (q: number) => `${(60 + Math.cos(a) * q).toFixed(1)} ${(60 + Math.sin(a) * q).toFixed(1)}`;
      return `<path d="M${at(r)}L${at(51)}" class="${i < 2 ? 'red' : ''}"/>`;
    }).join('');
    this.fuel.innerHTML = `<svg viewBox="0 0 120 70" aria-hidden="true"><path class="face" d="M3 66A58 58 0 0 1 117 66Z"/>${ticks}<text x="19" y="60">E</text><text x="101" y="60">F</text>
      <path class="pump" d="M54 62v-15h9v15M52 62h13M56 50h5v4h-5zM63 52h3v6a2 2 0 0 0 3.5 0v-7l-3-3"/><g class="needle"><path d="M58.6 60L60 16L61.4 60Z"/><circle cx="60" cy="61" r="5"/></g></svg>`;
    this.needle = this.fuel.querySelector('.needle')!;

    const right = el('div', 'hud-right', '', this.root);
    this.coins = el('div', 'hud-coins', '0', right);
    const pause = el('button', 'pause-button', '', right);
    pause.type = 'button';
    pause.tabIndex = -1;
    pause.setAttribute('aria-label', 'Pause');
    pause.addEventListener('click', onPause);
    this.bonuses = el('div', 'bonuses', '', this.root);
    this.hint = el('div', 'hint', 'Go easy on GO. Brake for the yellow signs.', this.root);
  }

  private set(key: string, value: string, apply: (v: string) => void): void {
    if (this.last[key] === value) return;
    this.last[key] = value;
    apply(value);
  }

  update(s: HudState): void {
    const metres = Math.floor(s.distance);
    this.set('d', String(Math.min(metres, 10 ** DRUMS - 1)).padStart(DRUMS, '0'), (v) => {
      this.drums.forEach((d, i) => this.set(`d${i}`, v[i]!, (n) => { d.style.transform = `translateY(${-Number(n) * 10}%)`; }));
      this.odometer.setAttribute('aria-label', `${metres} m`);
    });
    this.set('b', s.best > 0 ? `Best ${s.best} m` : 'No record yet', (v) => { this.best.textContent = v; });
    this.set('c', s.coins.toLocaleString('en'), (v) => { this.coins.textContent = v; });
    this.set('f', ((s.fuel - 0.5) * SWEEP).toFixed(1), (v) => { this.needle.style.transform = `rotate(${v}deg)`; });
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
