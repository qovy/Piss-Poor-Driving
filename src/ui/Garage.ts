import type { Tuning } from '../config/tuning';
import { upgradeCost } from '../game/Upgrades';
import type { SaveData, UpgradeId } from '../save/SaveStore';
import { el } from './dom';

interface Info { id: UpgradeId; name: string; text: string; icon: string }

const INFO: readonly Info[] = [
  { id: 'engine', name: 'Engine', text: 'More pull, more speed, more regret.',
    icon: '<path d="M8 24h7v-7h14v5h8l5 6v12h-8l-4 5H17l-4-5H8z" fill="#d9503c"/><path d="M18 17v-6h11v6M4 27v10M8 32H4" fill="none"/><path d="M19 27h11M19 33h11" fill="none" stroke="#fff4dc"/>' },
  { id: 'suspension', name: 'Suspension', text: 'Softer landings, steadier in the air.',
    icon: '<path d="M24 5v6M24 37v6" fill="none"/><path d="M14 11h20l-20 7h20l-20 7h20l-20 7h20l-10 5" fill="none" stroke-width="8"/><path d="M14 11h20l-20 7h20l-20 7h20l-20 7h20l-10 5" fill="none" stroke="#ff9b2f" stroke-width="3.5"/>' },
  { id: 'tyres', name: 'Tyres', text: 'More grip, and brakes that mean it.',
    icon: '<circle cx="24" cy="24" r="18" fill="#54465c"/><circle cx="24" cy="24" r="9" fill="#e9dcc3"/><circle cx="24" cy="24" r="2.5"/><path d="M24 3v5M24 40v5M3 24h5M40 24h5M9 9l4 4M35 35l4 4M39 9l-4 4M9 39l4-4" fill="none"/>' },
  { id: 'tank', name: 'Fuel tank', text: 'Get further from help before you need it.',
    icon: '<path d="M9 15h30v26H9z" fill="#1f8a8a"/><path d="M15 15V8h12v7M33 15v-4h5v4" fill="none"/><path d="M24 20c5 6 6 8 6 11a6 6 0 0 1-12 0c0-3 1-5 6-11z" fill="#fff4dc"/>' },
];

/** The shop: four upgrades bought with coins. */
export class Garage {
  private readonly root: HTMLElement;
  private readonly coins: HTMLElement;
  private readonly rows = new Map<UpgradeId, { pips: HTMLElement; buy: HTMLButtonElement }>();

  constructor(
    parent: Element, private readonly save: SaveData, private readonly cfg: Tuning['upgrades'],
    onBuy: (id: UpgradeId) => boolean, onDrive: () => void,
  ) {
    this.root = el('div', 'screen garage', '', parent);
    this.root.hidden = true;
    const card = el('div', 'card', '', this.root);
    const top = el('header', '', '', card);
    el('h2', '', 'Garage', top);
    this.coins = el('div', 'price', '', top);
    const grid = el('div', 'upgrades', '', card);
    for (const info of INFO) {
      const row = el('section', '', '', grid);
      row.dataset.upgrade = info.id;
      const icon = el('div', 'icon', '', row);
      icon.innerHTML = `<svg viewBox="0 0 48 48" stroke="#2b2233" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${info.icon}</svg>`;
      const words = el('div', 'words', '', row);
      el('h3', '', info.name, words);
      el('p', '', info.text, words);
      const pips = el('div', 'pips', '', words);
      const buy = el('button', 'buy price', '', row);
      buy.type = 'button';
      buy.addEventListener('click', () => { if (onBuy(info.id)) this.refresh(); });
      this.rows.set(info.id, { pips, buy });
    }
    const drive = el('button', 'big primary', 'Drive', el('div', 'buttons', '', card));
    drive.type = 'button';
    drive.addEventListener('click', onDrive);
  }

  get visible(): boolean { return !this.root.hidden; }
  open(): void { this.refresh(); this.root.hidden = false; }
  hide(): void { this.root.hidden = true; }

  private refresh(): void {
    this.coins.textContent = this.save.coins.toLocaleString('en');
    for (const [id, { pips, buy }] of this.rows) {
      const level = this.save.upgrades[id];
      const cost = upgradeCost(this.cfg, level);
      pips.replaceChildren(...Array.from({ length: this.cfg.maxLevel }, (_, i) => el('i', i < level ? 'on' : '')));
      pips.setAttribute('aria-label', `Level ${level} of ${this.cfg.maxLevel}`);
      buy.textContent = cost === null ? 'Maxed' : cost.toLocaleString('en');
      buy.classList.toggle('maxed', cost === null);
      buy.disabled = cost === null || cost > this.save.coins;
      buy.setAttribute('aria-label', cost === null ? `${id} fully upgraded` : `Buy ${id} upgrade for ${cost} coins`);
    }
  }
}
