import { el } from './dom';
import type { Goal } from './names';

/** The next thing to save up for: its picture, its name and how much of it is paid. */
export function fillGoal(box: HTMLElement, goal: Goal, picture: (name: string) => string, brief = false): void {
  const short = goal.price - goal.coins;
  box.replaceChildren();
  box.classList.toggle('ready', short <= 0);
  const img = el('img', '', '', box);
  img.alt = '';
  img.src = picture(`card-${goal.id}`);
  const words = el('div', '', '', box);
  el('b', '', short <= 0 && !brief ? `You can afford ${goal.name}` : goal.name, words);
  el('span', 'price', short <= 0 ? goal.price.toLocaleString('en') : `${short.toLocaleString('en')} to go`, words);
  el('i', '', '', el('div', 'goal-bar', '', words)).style.width = `${Math.round(Math.min(1, goal.coins / goal.price) * 100)}%`;
}
