import { el } from './dom';

const ICON = '<svg viewBox="0 0 32 32" aria-hidden="true"><path class="horn" d="M4 12v8h5l8 6.500V5.500L9 12z"/><path class="waves" d="M21 11.500a6.500 6.500 0 0 1 0 9M24.500 7.500a12 12 0 0 1 0 17"/><path class="cross" d="M21.500 12l7.500 8M29 12l-7.500 8"/></svg>';

/** The loudspeaker switch. There are several, and they always agree. */
export class SoundSwitch {
  private readonly buttons: HTMLButtonElement[] = [];

  constructor(private on: boolean, private readonly changed: (on: boolean) => void) {}

  add(parent: Element): void {
    const b = el('button', 'sound-button', '', parent);
    b.type = 'button';
    b.innerHTML = ICON;
    b.setAttribute('aria-label', 'Sound');
    b.addEventListener('click', () => this.toggle());
    this.buttons.push(b);
    this.draw();
  }

  toggle(): void { this.on = !this.on; this.draw(); this.changed(this.on); }
  private draw(): void { for (const b of this.buttons) b.setAttribute('aria-pressed', String(this.on)); }
}
