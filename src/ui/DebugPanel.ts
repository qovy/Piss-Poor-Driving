import { DEFAULT_TUNING, type Tuning } from '../config/tuning';
import { el } from './dom';

type Group = Record<string, number>;

/** These only take effect when a new run is built. */
const NEEDS_RESTART = (group: string, key: string) =>
  group === 'terrain' || (group === 'wheels' && key !== 'bounce') ||
  group === 'pickups' || (group === 'driver' && !/Stiffness|Damping/.test(key));

export interface DebugActions { changed(): void; restart(sameRoad: boolean): void }

/** Sliders for every number in the tuning config, built from the config itself. */
export class DebugPanel {
  private readonly panel: HTMLElement;
  private readonly refreshers: Array<() => void> = [];

  constructor(root: Element, private readonly tuning: Tuning, private readonly actions: DebugActions) {
    const toggle = el('button', 'tune-toggle', 'Tune', root);
    this.panel = el('div', 'debug', '', root);
    this.panel.hidden = true;
    toggle.addEventListener('click', () => this.toggle());
    window.addEventListener('keydown', (e) => { if (e.code === 'Backquote') this.toggle(); });

    const row = el('div', 'row', '', this.panel);
    this.button(row, 'Same road', () => actions.restart(true));
    this.button(row, 'New road', () => actions.restart(false));
    this.button(row, 'Reset all', () => this.resetAll());
    const copy = this.button(row, 'Copy changes', () => {
      const text = JSON.stringify(this.changes(), null, 2);
      navigator.clipboard.writeText(text).then(
        () => { copy.textContent = 'Copied'; },
        () => { box.hidden = false; box.value = text; },
      );
    });
    const box = el('textarea', '', '', this.panel);
    box.hidden = true; box.readOnly = true; box.rows = 6; box.style.width = '100%'; box.style.userSelect = 'text';
    el('div', '', '* applies on the next run', this.panel);

    for (const name of Object.keys(tuning) as Array<keyof Tuning>) this.addGroup(name);
  }

  toggle(): void { this.panel.hidden = !this.panel.hidden; }

  private button(parent: Element, label: string, fn: () => void): HTMLButtonElement {
    const b = el('button', '', label, parent);
    b.type = 'button';
    b.addEventListener('click', fn);
    return b;
  }

  private addGroup(name: keyof Tuning): void {
    const values = this.tuning[name] as Group;
    const defaults = DEFAULT_TUNING[name] as Group;
    const box = el('details', '', '', this.panel);
    el('summary', '', name, box);
    for (const key of Object.keys(values)) {
      if (typeof values[key] !== 'number') continue;
      const def = defaults[key]!;
      const label = el('label', '', '', box);
      el('span', '', key + (NEEDS_RESTART(name, key) ? ' *' : ''), label);
      const out = el('output', '', '', label);
      const input = el('input', '', '', label);
      input.type = 'range';
      const whole = name === 'world' || key.startsWith('chunk');
      const span = Math.abs(def) || 1;
      input.min = String(def < 0 ? -span * 3 : whole ? 1 : 0);
      input.max = String(def < 0 ? span : span * 3);
      input.step = whole ? '1' : String(10 ** (Math.floor(Math.log10(span)) - 2));
      const refresh = () => {
        input.value = String(values[key]);
        out.textContent = String(+values[key]!.toPrecision(4));
        label.classList.toggle('changed', values[key] !== def);
      };
      input.addEventListener('input', () => { values[key] = Number(input.value); refresh(); this.actions.changed(); });
      this.refreshers.push(refresh);
      refresh();
    }
  }

  private changes(): Record<string, Group> {
    const out: Record<string, Group> = {};
    for (const name of Object.keys(this.tuning) as Array<keyof Tuning>) {
      const now = this.tuning[name] as Group;
      const def = DEFAULT_TUNING[name] as Group;
      for (const k of Object.keys(now)) if (typeof now[k] === 'number' && now[k] !== def[k]) (out[name] ??= {})[k] = now[k]!;
    }
    return out;
  }

  private resetAll(): void {
    for (const name of Object.keys(this.tuning) as Array<keyof Tuning>) Object.assign(this.tuning[name], DEFAULT_TUNING[name]);
    for (const r of this.refreshers) r();
    this.actions.changed();
  }
}
