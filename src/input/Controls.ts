import type { Controls } from '../physics/Car';

const GAS = new Set(['ArrowRight', 'KeyD']);
const BRAKE = new Set(['ArrowLeft', 'KeyA']);
const NITRO = new Set(['KeyN', 'ShiftLeft', 'ShiftRight']);
const JUMP = new Set(['Space', 'ArrowUp', 'KeyW', 'KeyJ']);

/** Merges keyboard and touch pedals into one gas/brake state. */
export class InputControls implements Controls {
  private readonly held = new Set<string>();
  readonly touch = { gas: false, brake: false, nitro: false, jump: false };

  constructor(target: Window) {
    target.addEventListener('keydown', (e) => {
      if (GAS.has(e.code) || BRAKE.has(e.code) || NITRO.has(e.code) || JUMP.has(e.code)) {
        // Leave arrow keys alone while a slider has focus.
        if (e.target instanceof HTMLInputElement) return;
        // The space bar also presses buttons.
        if (e.code === 'Space' && e.target instanceof HTMLButtonElement) return;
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
  get brake(): boolean { return this.touch.brake || this.any(BRAKE); }
  get nitro(): boolean { return this.touch.nitro || this.any(NITRO); }
  get jump(): boolean { return this.touch.jump || this.any(JUMP); }
}
