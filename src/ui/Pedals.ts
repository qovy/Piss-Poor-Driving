import type { InputControls } from '../input/Controls';
import type { CarId } from '../config/tuning';
import { pictureUrl } from '../render/pictures';
import { el } from './dom';

const FLAME = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M17 3c1 5 8 8 8 15.500A9 9 0 0 1 7 19c0-4 2.500-6 3.500-9 1.500 1 2.300 2.300 2.500 4C16 11 17.500 7.500 17 3z"/><path class="core" d="M16.500 16c.500 2.500 3.500 3.500 3.500 6.500a4 4 0 0 1-8 0c0-2 1.500-2.500 2-4 .800.500 1 1 1.200 1.500.900-1 1.400-2.400 1.300-4z"/></svg>';

/** Large on-screen pedals and the boost button. Each tracks its own fingers, so both work at once. */
export class Pedals {
  private readonly parts: Array<{ node: HTMLElement; key: 'gas' | 'brake' | 'boost'; fingers: Set<number> }> = [];

  private charge = '';

  constructor(root: Element, private readonly input: InputControls) {
    this.add(root, 'brake', 'Brake and reverse');
    this.add(root, 'gas', 'Gas');
    this.add(root, 'boost', 'Boost').innerHTML = FLAME;
    // Releases are caught on the window so a finger can never get "stuck".
    for (const type of ['pointerup', 'pointercancel'] as const) {
      window.addEventListener(type, (e) => {
        for (const p of this.parts) if (p.fingers.delete(e.pointerId)) this.sync();
      });
    }
    window.addEventListener('blur', () => { for (const p of this.parts) p.fingers.clear(); this.sync(); });
  }

  private add(root: Element, key: 'gas' | 'brake' | 'boost', spoken: string): HTMLElement {
    const node = el('button', key === 'boost' ? key : `pedal ${key}`, '', root);
    node.type = 'button';
    node.setAttribute('aria-label', spoken);
    node.tabIndex = -1;
    const part = { node, key, fingers: new Set<number>() };
    node.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      part.fingers.add(e.pointerId);
      this.sync();
    });
    this.parts.push(part);
    return node;
  }

  /** Every car has its own pair. */
  fit(car: CarId): void {
    for (const p of this.parts) if (p.key !== 'boost') p.node.style.backgroundImage = `url("${pictureUrl(`${car}-${p.key}`)}")`;
  }

  /** Lights a pedal up for keyboard presses too. */
  show(visible: boolean, waiting = false): void {
    for (const p of this.parts) {
      // Before the first press the gas pedal bobs, to show what to do without words.
      if (p.key !== 'boost') p.node.classList.toggle('nudge', waiting && p.key === 'gas');
      p.node.classList.toggle('down', this.input[p.key]);
      p.node.hidden = !visible;
    }
  }

  /** How full the boost is, 0 to 1. Touches the page only when it shows. `tempting` makes a full one bob. */
  fill(level: number, lit: boolean, least: number, tempting: boolean): void {
    const state = `${Math.round(level * 50)} ${lit} ${level > least} ${tempting}`;
    if (state === this.charge) return;
    this.charge = state;
    const { node } = this.parts.find((p) => p.key === 'boost')!;
    node.style.setProperty('--fill', String(Math.round(level * 50) / 50));
    node.classList.toggle('lit', lit);
    node.classList.toggle('ready', level > least);
    node.classList.toggle('full', level >= 0.99);
    node.classList.toggle('nudge', tempting && level >= 0.99);
  }

  private sync(): void {
    for (const p of this.parts) this.input.touch[p.key] = p.fingers.size > 0;
  }
}
