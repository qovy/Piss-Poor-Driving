import type { Stunt } from '../game/Stunts';
import { el, pop } from './dom';
import { ICONS } from './icons';

/** Something further down the road to reach. */
export interface Mark { at: number; from: number; kind: string; name: string }

export interface HudState { distance: number; best: number; coins: number; fuel: number; fuelLow: boolean; speed: number; nextCan: number; combo: number; comboLeft: number; mark: Mark | null }

const DRUMS = 4;
/** Needle travel in degrees, from one end of a dial to the other. */
const SWEEP = 250;
/** Tops of the two speedometers, in km/h: one for most cars and one for the silly ones. */
const TOPS = [160, 240] as const;
const at = (share: number, r: number): string => {
  const a = ((share - 0.5) * SWEEP - 90) * (Math.PI / 180);
  return `${(50 + Math.cos(a) * r).toFixed(1)} ${(50 + Math.sin(a) * r).toFixed(1)}`;
};
const label = (share: number, text: string): string => { const [x, y] = at(share, 25).split(' '); return `<text x="${x}" y="${Number(y) + 4}">${text}</text>`; };
/** The scale printed on a dial. The dial itself is a picture. */
function dial(steps: number, long: number, red: (share: number) => boolean, extra: string): string {
  const ticks = Array.from({ length: steps + 1 }, (_, i) => `<path d="M${at(i / steps, i % long ? 34.5 : 32)}L${at(i / steps, 38)}" class="${red(i / steps) ? 'red' : ''}"/>`).join('');
  return `<svg viewBox="0 0 100 100" aria-hidden="true">${ticks}${extra}<g class="needle"><path d="M48.4 57L50 15.5L51.6 57Z"/><circle cx="50" cy="50" r="5.5"/></g></svg>`;
}
/** Things worth mentioning on the way. */
const MARKS: ReadonlyArray<readonly [number, string]> = [[250, '250 m. Unexpected.'], [500, '500 m. Who is driving?'], [1000, 'One whole kilometre'], [1500, '1,500 m. Suspicious.'], [2000, '2 km. Show-off.'], [3000, '3 km. Seek help.'], [5000, '5 km. Go outside.']];

/** Dashboard instruments and bonus pop-ups. Touches the page only when a value changes. */
export class Hud {
  private readonly root: HTMLElement;
  private readonly odometer: HTMLElement;
  private readonly drums: HTMLElement[] = [];
  private readonly best: HTMLElement;
  private readonly coins: HTMLElement;
  private readonly fuel: HTMLElement;
  private readonly needle: SVGElement;
  private readonly speed: HTMLElement;
  private speedNeedle!: SVGElement;
  private kmh!: SVGElement;
  /** Top of the speedometer that is fitted. */
  private top = 0;
  private readonly can: HTMLElement;
  private readonly journey: HTMLElement;
  private readonly journeyDot: HTMLElement;
  private readonly journeyFar: HTMLElement;
  private readonly journeyName: HTMLElement;
  private readonly journeyBar: HTMLElement;
  private readonly bonuses: HTMLElement;
  private readonly combo: HTMLElement;
  private readonly comboTimes: HTMLElement;
  private readonly comboBar: HTMLElement;
  private readonly nitro: HTMLButtonElement;
  private readonly nitroFill: HTMLElement;
  private readonly jump: HTMLButtonElement;
  private readonly jumpFill: HTMLElement;
  private readonly undos: HTMLElement;
  private readonly wanted: HTMLElement;
  private readonly wantedGap: HTMLElement;
  private readonly wantedBar: HTMLElement;
  private readonly beacon: HTMLElement;
  private readonly last: Record<string, string> = {};
  /** Where the car was at the last update, to notice passing a mark. */
  private passed = 0;

  constructor(parent: Element, onPause: () => void, onNitro: (down: boolean) => void = () => {}, onJump: (down: boolean) => void = () => {}) {
    this.root = el('div', 'hud', '', parent);
    const dash = el('div', 'hud-dash', '', this.root);
    this.speed = el('div', 'dial hud-speed', '', dash);
    const left = el('div', 'hud-distance', '', dash);
    this.odometer = el('div', 'odometer', '', left);
    this.odometer.setAttribute('role', 'img');
    for (let i = 0; i < DRUMS; i++) {
      const drum = el('i', '', '', el('b', '', '', this.odometer));
      drum.textContent = '0123456789'.split('').join('\n');
      this.drums.push(drum);
    }
    el('small', '', 'm', this.odometer);
    this.best = el('span', '', '', left);
    this.fuel = el('div', 'dial hud-fuel', '', dash);
    this.fuel.innerHTML = dial(8, 4, (s) => s < 0.3, `${label(0.04, 'E')}${label(0.96, 'F')}<path class="pump" d="M44 83v-13h8v13M42.5 83h11M46 72.5h4v3.5h-4zM52 74.5h2.5v5a1.7 1.7 0 0 0 3 0v-6l-2.5-2.5"/>`);
    this.can = el('span', 'next-can', '', this.fuel);
    this.needle = this.fuel.querySelector('.needle')!;
    this.speedometer(TOPS[0]);

    const right = el('div', 'hud-right', '', this.root);
    this.coins = el('div', 'hud-coins', '0', right);
    const pause = el('button', 'pause-button', '', right);
    pause.type = 'button';
    pause.tabIndex = -1;
    pause.setAttribute('aria-label', 'Pause');
    pause.addEventListener('click', onPause);
    // How far the next medal, or the best run, still is.
    this.journey = el('div', 'journey', '', this.root);
    this.journeyDot = el('i', '', '', this.journey);
    this.journeyFar = el('b', '', '', this.journey);
    this.journeyName = el('span', '', '', this.journey);
    this.journeyBar = el('i', '', '', el('div', '', '', this.journey));
    this.combo = el('div', 'combo', '', this.root);
    this.comboTimes = el('b', '', '', this.combo);
    el('span', '', 'chain', this.combo);
    this.comboBar = el('i', '', '', el('div', '', '', this.combo));
    this.bonuses = el('div', 'bonuses', '', this.root);
    // Nitro: tap to boost while the gauge has charge. Hidden until the current car has some.
    const round = (kind: string, name: string, icon: string, press: (down: boolean) => void) => {
      const b = el('button', kind, '', this.root);
      b.type = 'button'; b.tabIndex = -1; b.hidden = true;
      b.setAttribute('aria-label', name);
      const fill = el('i', '', '', el('span', 'nitro-gauge', '', b));
      b.insertAdjacentHTML('beforeend', icon);
      el('span', 'nitro-word', name, b);
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.classList.add('down'); press(true); });
      for (const type of ['pointerup', 'pointercancel', 'pointerleave'] as const) b.addEventListener(type, () => { b.classList.remove('down'); press(false); });
      return [b, fill] as const;
    };
    [this.nitro, this.nitroFill] = round('nitro-button', 'Nitro', ICONS.nitro, onNitro);
    // The boing gadget, above the gas.
    [this.jump, this.jumpFill] = round('nitro-button jump-button', 'Boing', ICONS.jump, onJump);
    this.undos = el('div', 'undos', '', right);
    right.prepend(this.undos);
    // How near the police are, and how nearly that is the end of it.
    this.beacon = el('div', 'beacon', '', this.root);
    this.wanted = el('div', 'wanted', '', this.root);
    this.wanted.hidden = this.beacon.hidden = true;
    el('b', '', 'Police', this.wanted);
    this.wantedGap = el('span', '', '', this.wanted);
    this.wantedBar = el('i', '', '', el('div', '', '', this.wanted));
  }

  private set(key: string, value: string, apply: (v: string) => void): void {
    if (this.last[key] === value) return;
    this.last[key] = value;
    apply(value);
  }

  /** Fits the dial that goes up to this many km/h. */
  private speedometer(top: number): void {
    if (this.top === top) return;
    this.top = top;
    this.speed.innerHTML = dial(16, 4, (s) => s > 0.8, [0, 0.25, 0.5, 0.75, 1].map((v) => label(v, String(v * top))).join('') + '<text class="kmh" x="50" y="75">0</text><text class="unit" x="50" y="83">km/h</text>');
    this.speedNeedle = this.speed.querySelector('.needle')!;
    this.kmh = this.speed.querySelector('.kmh')!;
    delete this.last['s']; delete this.last['k'];
  }

  update(s: HudState): void {
    const metres = Math.floor(s.distance);
    this.set('d', String(Math.min(metres, 10 ** DRUMS - 1)).padStart(DRUMS, '0'), (v) => {
      this.drums.forEach((d, i) => this.set(`d${i}`, v[i]!, (n) => { d.style.transform = `translateY(${-Number(n) * 10}%)`; }));
      this.odometer.setAttribute('aria-label', `${metres} m`);
    });
    this.set('b', s.best > 0 ? `Best ${s.best} m` : 'No record yet', (v) => { this.best.textContent = v; });
    const { mark } = s;
    this.set('j', mark ? mark.name + mark.at : '', (v) => { this.journey.hidden = !v; if (mark) { this.journeyDot.className = `dot ${mark.kind}`; this.journeyName.textContent = mark.name; } });
    if (mark) {
      const left = Math.max(0, mark.at - metres);
      this.set('jf', `${(left > 50 ? Math.ceil(left / 10) * 10 : left).toLocaleString('en')} m`, (v) => { this.journeyFar.textContent = v; });
      this.set('jb', Math.max(0, Math.min(1, (metres - mark.from) / (mark.at - mark.from))).toFixed(2), (v) => { this.journeyBar.style.transform = `scaleX(${v})`; });
    }
    this.set('c', s.coins.toLocaleString('en'), (v) => { this.coins.textContent = v; });
    this.set('f', ((s.fuel - 0.5) * SWEEP).toFixed(0), (v) => { this.needle.style.transform = `rotate(${v}deg)`; });
    // Steps of 2: a needle that trembles over every km/h costs a repaint each frame.
    const kmh = Math.round(Math.abs(s.speed) * 1.8) * 2;
    this.set('s', ((Math.min(1, kmh / this.top) - 0.5) * SWEEP).toFixed(0), (v) => { this.speedNeedle.style.transform = `rotate(${v}deg)`; });
    this.set('k', String(kmh), (v) => { this.kmh.textContent = v; });
    this.set('l', String(s.fuelLow), () => { this.fuel.classList.toggle('low', s.fuelLow); });
    this.set('n', s.fuelLow ? `Can in ${Math.ceil(s.nextCan / 5) * 5} m` : '', (v) => { this.can.textContent = v; });
    this.set('x', String(s.combo), (v) => {
      this.combo.classList.toggle('on', s.combo > 1);
      if (s.combo < 2) return;
      this.comboTimes.textContent = `×${v}`;
      pop(this.comboTimes, 1.35);
    });
    if (s.combo > 1) this.set('xl', s.comboLeft.toFixed(2), (v) => { this.comboBar.style.transform = `scaleX(${v})`; });
    if (metres !== this.passed) {
      for (const [mark, words] of MARKS) if (this.passed < mark && metres >= mark) this.say(words, 'notice');
      const old = Number(this.last['best0'] ?? 0);
      if (old > 0 && this.passed <= old && metres > old) this.say('New best!', 'notice');
      this.passed = metres;
    }
  }

  /** Nitro button state: level 0 hides it, charge fills the gauge, boosting lights it up. */
  updateNitro(level: number, charge: number, active: boolean): void {
    this.set('nl', String(level > 0), (v) => { this.nitro.hidden = v !== 'true'; });
    this.set('nc', charge.toFixed(2), (v) => { this.nitroFill.style.transform = `scaleY(${v})`; });
    this.set('na', String(active), (v) => { this.nitro.classList.toggle('active', v === 'true'); });
    this.set('nr', String(charge >= 0.2), (v) => { this.nitro.classList.toggle('ready', v === 'true'); });
  }

  /** The boing button: there or not, and how far it has rested, 0 to 1. */
  updateJump(fitted: boolean, rested: number): void {
    this.set('bl', String(fitted), (v) => { this.jump.hidden = v !== 'true'; });
    this.set('bc', rested.toFixed(2), (v) => { this.jumpFill.style.transform = `scaleY(${v})`; });
    this.set('br', String(rested >= 1), (v) => { this.jump.classList.toggle('ready', v === 'true'); });
  }
  /** Crashes that can still be undone. */
  updateUndo(left: number): void { this.set('u', String(left), () => { this.undos.hidden = !left; this.undos.textContent = left > 1 ? `Undo ×${left}` : 'Undo'; }); }

  /** gap: metres to the nearest police car, null when nobody is after the player. grip: 0 to 1, busted. */
  updatePolice(gap: number | null, grip: number): void {
    this.set('w', String(gap !== null), (v) => { this.wanted.hidden = this.beacon.hidden = v !== 'true'; });
    if (gap === null) return;
    this.set('wg', grip > 0.02 && gap < 4 ? 'Pull over!' : Number.isFinite(gap) ? `${Math.max(1, Math.round(gap))} m` : 'On their way', (v) => { this.wantedGap.textContent = v; });
    this.set('wb', grip.toFixed(2), (v) => { this.wantedBar.style.transform = `scaleX(${v})`; });
    this.set('wh', String(grip > 0.5), (v) => { this.wanted.classList.toggle('hot', v === 'true'); });
    this.set('wa', Math.max(0, Math.min(1, 1.15 - gap / 14)).toFixed(1), (v) => { this.beacon.style.opacity = v; });
  }

  /** Forgets the last run. best is the distance to beat, topSpeed the car's own in metres a second. */
  begin(best: number, topSpeed: number): void { this.speedometer(topSpeed * 3.6 > TOPS[0] * 0.8 ? TOPS[1] : TOPS[0]); this.passed = 0; this.last['best0'] = String(best); this.bonuses.replaceChildren(); }
  show(on: boolean): void { this.set('v', String(on), () => { this.root.classList.toggle('faded', !on); }); }

  /** A coin or can was touched. */
  picked(kind: 'fuel' | 'coin'): void { pop(kind === 'coin' ? this.coins : this.fuel, kind === 'coin' ? 1.14 : 1.1); }
  bonus(s: Stunt): void { const said = this.say(s.name, `trick t${Math.min(4, s.combo)}`); if (s.coins) el('b', '', `+${s.coins}`, said); }

  /** A job or a medal, with what it paid. */
  reward(words: string, coins: number): void { el('b', '', `+${coins.toLocaleString('en')}`, this.say(words, 'notice reward')); pop(this.coins, 1.2); }

  /** Something worth knowing. */
  tell(words: string): void { this.say(words, 'notice told'); }

  private say(words: string, kind = ''): HTMLElement {
    const node = el('div', `bonus ${kind}`, words, this.bonuses);
    node.addEventListener('animationend', () => node.remove());
    return node;
  }
}
