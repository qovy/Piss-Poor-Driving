import { TROPHIES, waiting } from '../game/Trophies';
import type { SaveData } from '../save/SaveStore';
import { el, pop } from './dom';

const amount = (n: number) => (Number.isInteger(n) ? n.toLocaleString('en') : n.toFixed(1));

/** The trophy shelf. Earned ones wait at the top until somebody takes the money. */
export class TrophyShelf {
  constructor(private readonly list: HTMLElement, private readonly save: SaveData, private readonly collect: (id: string) => boolean) {}

  refresh(): void {
    const ready = new Set(waiting(this.save)), { got } = this.save.trophies;
    const rank = (id: string, r: boolean) => (r ? 0 : got.includes(id) ? 2 : 1);
    const all = [...TROPHIES].sort((a, b) => rank(a.id, ready.has(a)) - rank(b.id, ready.has(b)));
    this.list.replaceChildren(...all.map((t) => {
      const have = Math.min(t.goal, t.have(this.save)), r = ready.has(t), done = got.includes(t.id);
      const li = el('li', `trophy${r ? ' ready' : done ? ' got' : ''}`);
      li.dataset.trophy = t.id;
      li.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 32 32" aria-hidden="true"><path class="cup" d="M9 4h14v8a7 7 0 0 1-14 0z"/><path class="line" d="M9 6H4c0 5 2 7 5.500 7.500M23 6h5c0 5-2 7-5.500 7.500M16 19v5M10 28h12M12.500 24h7v4h-7z"/></svg>');
      const words = el('div', '', '', li);
      el('b', '', t.name, words); el('small', '', t.text, words);
      if (r) {
        const b = el('button', 'buy price', t.pay.toLocaleString('en'), li);
        b.type = 'button';
        b.setAttribute('aria-label', `Collect ${t.pay} coins for ${t.name}`);
        b.addEventListener('click', () => { if (this.collect(t.id)) pop(this.list.querySelector(`[data-trophy=${t.id}]`) ?? undefined, 1.04); });
      } else {
        const side = el('span', 'trophy-side', '', li);
        el('span', done ? '' : 'price', done ? 'Collected' : t.pay.toLocaleString('en'), side);
        if (!done) { el('small', '', `${amount(t.goal < 10 ? Math.floor(have * 10) / 10 : Math.floor(have))} / ${amount(t.goal)}`, side); el('i', '', '', el('div', 'job-bar', '', words)).style.width = `${Math.round((have / t.goal) * 100)}%`; }
      }
      return li;
    }));
  }
}
