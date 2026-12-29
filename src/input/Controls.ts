import type { Controls } from '../physics/Car';

const GAS = new Set(['ArrowRight', 'KeyD']);
const BOOST = new Set(['Space', 'ShiftLeft', 'ShiftRight', 'ArrowUp', 'KeyW']);
const BRAKE = new Set(['ArrowLeft', 'KeyA']);

/** Merges keyboard and touch pedals into one state. */
export class InputControls implements Controls {
  private readonly held = new Set<string>();
  readonly touch = { gas: false, brake: false, boost: false };

  constructor(target: Window) {
    target.addEventListener('keydown', (e) => {
      if (GAS.has(e.code) || BRAKE.has(e.code) || BOOST.has(e.code)) {
        // Leave arrow keys alone while a slider has focus.
        if (e.target instanceof HTMLInputElement) return;
        // On a menu the space bar presses buttons.
        if (e.code === 'Space' && e.target instanceof HTMLButtonElement && !e.target.closest('.hud, .pedal, .boost')) return;
        e.preventDefault();
        this.held.add(e.code);
      }
    });
    target.addEventListener('keyup', (e) => this.held.delete(e.code));
    target.addEventListener('blur', () => this.held.clear());
  }

  private any(codes: Set<string>): boolean {
    for (const c of this.held) if (codes.has(c)) return true;
    return false;
  }
  get gas(): boolean { return this.touch.gas || this.any(GAS); }
  get boost(): boolean { return this.touch.boost || this.any(BOOST); }
  get brake(): boolean { return this.touch.brake || this.any(BRAKE); }
}
