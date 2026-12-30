import { DEFAULT_TUNING } from '../config/tuning';
import { dareBest, dareFor, dayOf, prizePay, prizesFor, secondsLeft, streakOn } from '../game/Daily';
import type { SaveData } from '../save/SaveStore';
import { el } from './dom';
import { ICONS } from './icons';
import { MAP_INFO, MEDALS, PRIZE_NAMES, TWIST_INFO } from './names';

const cfg = DEFAULT_TUNING.dare;
const inWords = (s: number) => (s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min` : `${Math.max(1, Math.floor(s / 60))} min`);

/** Today's dare: the road, what is odd about it, and what there is to win. */
export class DarePage {
  constructor(private readonly page: HTMLElement, private readonly save: SaveData, private readonly url: (name: string) => string) {}

  refresh(): void {
    const now = new Date(), day = dayOf(now), dare = dareFor(day), data = this.save.dare, best = dareBest(data, day), won = prizesFor(best, cfg), streak = streakOn(data, day);
    const [twist, about] = TWIST_INFO[dare.twist];
    this.page.replaceChildren();
    const view = el('section', 'dare-view', '', this.page);
    view.style.setProperty('--view', `url("${this.url(`card-${dare.map}`)}")`);
    el('span', 'dare-map', MAP_INFO[dare.map][0], view);
    el('h3', '', twist, view);
    el('p', '', about, view);
    const list = el('ol', 'prizes', '', this.page);
    cfg.at.forEach((at, i) => {
      const li = el('li', i < won ? 'won' : i === won ? 'next' : '', '', list);
      el('i', `dot ${MEDALS[i]}`, '', li);
      const words = el('span', '', '', li);
      el('b', '', PRIZE_NAMES[i], words); el('small', '', `${at.toLocaleString('en')} m${i === cfg.at.length - 1 ? ', and a crate' : ''}`, words);
      // What it will pay: winning today adds a day to the row.
      const pay = el('span', 'prize-pay', '', li);
      if (i < won) pay.innerHTML = ICONS.tick; else el('span', 'price', prizePay(i, data.won === day ? streak : streak + 1, cfg).toLocaleString('en'), pay);
    });
    const foot = el('p', 'dare-foot', '', this.page);
    el('b', '', streak > 1 ? `${streak} days in a row` : streak === 1 ? 'Win tomorrow too for extra pay' : 'Win every day for extra pay', foot);
    el('span', '', `${best ? `Best today ${best.toLocaleString('en')} m. ` : ''}Next dare in ${inWords(secondsLeft(now))}`, foot);
  }
}
