import type { InputControls } from '../input/Controls';
import type { CarId } from '../config/tuning';
import { pictureUrl } from '../render/pictures';
import { el } from './dom';

/** Large on-screen pedals. Each tracks its own fingers, so both work at once. */
export class Pedals {
  private readonly parts: Array<{ node: HTMLElement; key: 'gas' | 'brake'; fingers: Set<number> }> = [];

  constructor(root: Element, private readonly input: InputControls) {
    this.add(root, 'brake', 'Brake and reverse');
    this.add(root, 'gas', 'Gas');
    // Releases are caught on the window so a finger can never get "stuck".
    for (const type of ['pointerup', 'pointercancel'] as const) {
      window.addEventListener(type, (e) => {
        for (const p of this.parts) if (p.fingers.delete(e.pointerId)) this.sync();
      });
    }
    window.addEventListener('blur', () => { for (const p of this.parts) p.fingers.clear(); this.sync(); });
  }

  private add(root: Element, key: 'gas' | 'brake', spoken: string): void {
    const node = el('button', `pedal ${key}`, '', root);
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
  }

  /** Every car has its own pair. */
  fit(car: CarId): void {
    for (const p of this.parts) p.node.style.backgroundImage = `url("${pictureUrl(`${car}-${p.key}`)}")`;
  }

  /** Lights a pedal up for keyboard presses too. */
  show(visible: boolean, waiting = false): void {
    for (const p of this.parts) {
      // Before the first press the gas pedal bobs, to show what to do without words.
      p.node.classList.toggle('nudge', waiting && p.key === 'gas');
      p.node.classList.toggle('down', this.input[p.key]);
      p.node.hidden = !visible;
    }
  }

  private sync(): void {
    for (const p of this.parts) this.input.touch[p.key] = p.fingers.size > 0;
  }
}
