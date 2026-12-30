import { DEFAULT_TUNING, GIZMO_IDS, cloneTuning, CARS, CAR_IDS, MAPS, MAP_IDS, type CarId, type CrateId, type GizmoId, type MapId, type Tuning } from '../config/tuning';
import { BODIES, HAIRS, HATS, SHIRTS, SKINS, type Look } from '../config/looks';
import {
  BUMPERS, DECALS, DRAW_COLORS, FINISHES, PAINTS, SPOILERS, TYRES, WHEELS, defaultPedals, defaultStyle, readDrawing, readPedals, readStyle, styleKey,
  type BumperId, type CarStyle, type DecalId, type FinishId, type PaintId, type PedalStyle, type SpoilerId, type Stroke, type TyreId, type WheelId,
} from '../config/customise';
import { hatPicture } from '../render/driverLook';
import { Portrait } from '../render/portrait';
import { boltPreview, drawDecal, drawStrokes, wheelPreview } from '../render/carArt';
import { applyLoadout, boostCost, currentUpgrades, upgradeCost } from '../game/Upgrades';
import { boostsOf, noUpgrades, styleOf, type BoostId, type SaveData, type UpgradeId, type UpgradeLevels } from '../save/SaveStore';
import type { SoundSwitch } from './SoundButton';
import { calm, el, pop } from './dom';
import { Jobs } from '../game/Jobs';
import { medalPay, medalsFor } from '../game/Medals';
import { ICONS } from './icons';
import { jobNote, jobRow } from './JobNote';
import { CAR_INFO, DRIVER_INFO, HAT_NAMES, MAP_INFO, MEDALS, MEDAL_NAMES, MAP_KIND, nextUnlock } from './names';
import { fillGoal } from './goal';
import { CratesPage } from './Crates';
import { DarePage } from './DarePage';
import { GizmoShelf, slots } from './GizmoShelf';
import { TrophyShelf } from './Trophies';
import type { Find } from '../game/Crates';
import { dareBest, dareFor, dayOf, loan, prizesFor } from '../game/Daily';
import { TROPHIES, waiting } from '../game/Trophies';

interface Info { id: UpgradeId; name: string; text: string; art: string; helps: string; gain: (t: Tuning) => number }
interface BoostInfo { id: BoostId; name: string; text: string; gain: (t: Tuning['boosts']) => string }

const INFO: readonly Info[] = [
  { id: 'engine', name: 'Engine', text: 'More pull, more speed, more regret.', art: 'part-engine', helps: 'pull', gain: (t) => t.engine.torque },
  { id: 'suspension', name: 'Suspension', text: 'Softer landings, steadier in the air.', art: 'part-suspension', helps: 'landing', gain: (t) => t.suspension.damping },
  { id: 'tyres', name: 'Tyres', text: 'More grip, and brakes that mean it.', art: 'part-tyres', helps: 'grip', gain: (t) => t.tyres.grip },
  { id: 'tank', name: 'Fuel tank', text: 'Get further from help before you need it.', art: 'fuel', helps: 'range', gain: (t) => t.fuel.capacity },
];

/** The Hill Climb style extras, each with its own levels and price. */
const BOOST_INFO: readonly BoostInfo[] = [
  { id: 'magnet', name: 'Coin magnet', text: 'Pulls nearby coins straight into the car.', gain: (t) => `+${t.magnetRadius.toFixed(1)} m reach` },
  { id: 'nitro', name: 'Nitro', text: 'A kick in the back, then a rocket. Works in the air too. Tap the bolt or press N.', gain: (t) => `+${Math.round((t.nitroKickPerLevel / t.nitroKick) * 100)}% kick, +${t.nitroTime.toFixed(2)} s` },
  { id: 'airTime', name: 'Air time bonus', text: 'Every second off the ground pays more coins.', gain: (t) => `+${Math.round(t.airTime * 100)}% air coins` },
  { id: 'coinBonus', name: 'Coin bonus', text: 'Every coin the car touches is worth more.', gain: (t) => `+${Math.round(t.coinBonus * 100)}% coin value` },
  { id: 'armour', name: 'Roll cage', text: 'Knocks do less damage to the car and its parts.', gain: (t) => `+${Math.round(t.armour * 100)}% protection` },
];

type Tab = 'jobs' | 'upgrades' | 'customise' | 'cars' | 'driver' | 'maps' | 'crates' | 'dare';
/** What a run is for. */
export type Mode = 'drive' | 'chase' | 'dare';
const TAB_NAMES: Record<Tab, string> = { upgrades: 'Upgrades', customise: 'Customise', cars: 'Cars', driver: 'Driver', maps: 'Roads', jobs: 'Jobs', crates: 'Crates', dare: 'Daily dare' };
type CustTab = 'paint' | 'decals' | 'wheels' | 'tyres' | 'bumpers' | 'spoilers' | 'pedals';
type PedalKey = keyof PedalStyle;

interface Pick { tile: HTMLElement; face: HTMLButtonElement; button: HTMLButtonElement; tab: Tab; id: string; name: string; price: number; owned: () => boolean; chosen: () => boolean; choose: () => boolean }

export interface GarageHooks {
  soundSwitch: SoundSwitch;
  buyUpgrade(id: UpgradeId): boolean;
  buyBoost(id: BoostId): boolean;
  chooseCar(id: CarId): boolean;
  chooseMap(id: MapId): boolean;
  /** The driver's look was changed in the save. */
  changeLook(): void;
  /** A car's paint, decal or bolt-ons were changed in the save. */
  changeStyle(car: CarId, style: CarStyle): void;
  /** The pedal layout was changed in the save. */
  changePedals(style: PedalStyle): void;
  buyCrate(id: CrateId): boolean;
  openCrate(id: CrateId): Find[];
  /** Puts a gadget on or takes it off. */
  fit(id: GizmoId): boolean;
  /** Takes the coins for a trophy. */
  collect(id: string): boolean;
  play(sound: 'crunch' | 'thud' | 'stunt' | 'job' | 'record'): void;
  /** Off to the road. */
  drive(mode: Mode): void;
  /** Address of a picture. */
  picture(name: string): string;
}

const BY_PRICE = { cars: [...CAR_IDS].sort((a, b) => CARS[a].price - CARS[b].price), maps: [...MAP_IDS].sort((a, b) => MAPS[a].price - MAPS[b].price) };
const CAR_STATS = ['Pull', 'Top speed', 'Grip', 'Fuel range'] as const;
const MAP_STATS = ['Grip', 'Gravity', 'Steepness', 'Coin pay'] as const;

function performanceOf(car: CarId, levels: UpgradeLevels): number[] {
  const t = applyLoadout(DEFAULT_TUNING, levels, cloneTuning(), car);
  const mass = t.chassis.mass + 2 * t.wheels.mass;
  return [t.engine.torque / t.wheels.radius / mass, t.engine.topSpeed, t.tyres.grip, t.fuel.capacity / t.fuel.gasDrain];
}

// Compare every build against the best fully upgraded car for each stat.
const max = DEFAULT_TUNING.upgrades.maxLevel;
const builds = CAR_IDS.map(car => performanceOf(car, { engine: max, suspension: max, tyres: max, tank: max }));
const limits = CAR_STATS.map((_, i) => Math.max(...builds.map(values => values[i]!)));

export function statsOf(car: CarId, levels: UpgradeLevels): number[] {
  return performanceOf(car, levels).map((value, i) => Math.min(1, value / limits[i]!));
}

/** The same for a map: what it does to any car. */
export function conditionsOf(map: MapId): number[] {
  const t = applyLoadout(DEFAULT_TUNING, noUpgrades(), cloneTuning(), 'banger', map), d = DEFAULT_TUNING;
  const steep = (v: Tuning) => v.terrain.maxSlopeStart + v.terrain.maxSlopeEnd;
  return [t.tyres.grip / d.tyres.grip, t.world.gravity / d.world.gravity, steep(t) / steep(d) / 1.15, t.coins.value / d.coins.value / 3].map((v) => Math.min(1, v));
}

/** A small picture for each boost in the kit. */
function drawBoostIcon(canvas: HTMLCanvasElement, id: BoostId): void {
  const p = canvas.getContext('2d')!, w = canvas.width, h = canvas.height, s = Math.min(w, h);
  p.clearRect(0, 0, w, h);
  p.save(); p.translate(w / 2, h / 2); p.lineJoin = 'round'; p.lineCap = 'round';
  const T = Math.PI * 2;
  if (id === 'magnet') {
    p.lineWidth = s * 0.17; p.strokeStyle = '#c62f2a';
    p.beginPath(); p.arc(0, -s * 0.04, s * 0.27, Math.PI, 0, true); p.lineTo(s * 0.27, s * 0.28); p.moveTo(-s * 0.27, -s * 0.04); p.lineTo(-s * 0.27, s * 0.28); p.stroke();
    p.lineWidth = s * 0.17; p.strokeStyle = '#dfe4e8';
    p.beginPath(); p.moveTo(-s * 0.27, s * 0.16); p.lineTo(-s * 0.27, s * 0.3); p.moveTo(s * 0.27, s * 0.16); p.lineTo(s * 0.27, s * 0.3); p.stroke();
    p.strokeStyle = '#c62f2a'; p.lineWidth = s * 0.02;
  } else if (id === 'nitro') {
    // A blue bottle with a flame.
    p.fillStyle = '#2b63b8'; p.beginPath(); p.roundRect(-s * 0.16, -s * 0.14, s * 0.32, s * 0.52, s * 0.08); p.fill();
    p.fillStyle = '#dfe4e8'; p.beginPath(); p.roundRect(-s * 0.09, -s * 0.3, s * 0.18, s * 0.17, s * 0.03); p.fill();
    p.fillStyle = '#54c8ff'; p.beginPath(); p.moveTo(0, -s * 0.52); p.quadraticCurveTo(s * 0.2, -s * 0.26, 0, -s * 0.12); p.quadraticCurveTo(-s * 0.2, -s * 0.26, 0, -s * 0.52); p.fill();
    p.fillStyle = '#fff3b0'; p.beginPath(); p.ellipse(0, -s * 0.25, s * 0.04, s * 0.08, 0, 0, T); p.fill();
  } else if (id === 'airTime') {
    p.fillStyle = '#8edba4'; p.beginPath(); p.ellipse(-s * 0.26, 0, s * 0.28, s * 0.11, -0.4, 0, T); p.fill();
    p.fillStyle = '#f0ece3'; p.beginPath(); p.arc(s * 0.02, 0, s * 0.26, 0, T); p.fill();
    p.lineWidth = s * 0.06; p.strokeStyle = '#14161a'; p.stroke();
    p.beginPath(); p.moveTo(0, 0); p.lineTo(s * 0.02, -s * 0.16); p.moveTo(0, 0); p.lineTo(s * 0.13, s * 0.06); p.stroke();
  } else if (id === 'coinBonus') {
    p.fillStyle = '#d79a22'; p.beginPath(); p.arc(-s * 0.06, 0, s * 0.3, 0, T); p.fill();
    p.lineWidth = s * 0.05; p.strokeStyle = '#fff0b0'; p.beginPath(); p.arc(-s * 0.06, 0, s * 0.22, 0, T); p.stroke();
    p.strokeStyle = '#14573a'; p.lineWidth = s * 0.09; p.beginPath(); p.moveTo(s * 0.3, -s * 0.12); p.lineTo(s * 0.3, s * 0.12); p.moveTo(s * 0.18, 0); p.lineTo(s * 0.42, 0); p.stroke();
  } else {
    p.fillStyle = '#6f7f8c'; p.beginPath(); p.moveTo(0, -s * 0.38); p.lineTo(s * 0.3, -s * 0.24); p.lineTo(s * 0.28, s * 0.12); p.quadraticCurveTo(s * 0.2, s * 0.3, 0, s * 0.4); p.quadraticCurveTo(-s * 0.2, s * 0.3, -s * 0.28, s * 0.12); p.lineTo(-s * 0.3, -s * 0.24); p.closePath(); p.fill();
    p.lineWidth = s * 0.06; p.strokeStyle = '#d7e1ea'; p.stroke();
    p.strokeStyle = '#8edba4'; p.lineWidth = s * 0.075; p.beginPath(); p.moveTo(-s * 0.12, 0); p.lineTo(-s * 0.02, s * 0.1); p.lineTo(s * 0.16, -s * 0.1); p.stroke();
  }
  p.restore();
}

/** The shop: upgrades and the boost kit for the current car, customising, and cars and maps to try on and unlock. */
export class Garage {
  private readonly root: HTMLElement;
  private readonly coins: HTMLElement;
  private readonly rows = new Map<UpgradeId, { pips: HTMLElement; gain: HTMLElement; buy: HTMLButtonElement }>();
  private readonly boostRows = new Map<BoostId, { pips: HTMLElement; gain: HTMLElement; buy: HTMLButtonElement }>();
  private readonly tabs = new Map<Tab, { button: HTMLButtonElement; page: HTMLElement }>();
  private readonly card: HTMLElement;
  private readonly title: HTMLElement;
  private readonly count: HTMLElement;
  private readonly upgradeBar: HTMLElement;
  private readonly custBar: HTMLElement;
  private readonly pinned: HTMLElement;
  private readonly unlock: HTMLButtonElement;
  private readonly swaps: HTMLButtonElement[] = [];
  private readonly picks: Pick[] = [];
  private readonly bay: HTMLElement;
  private readonly heading: HTMLElement;
  private readonly jobList: HTMLElement;
  private readonly medals = new Map<string, HTMLElement>();
  private readonly blurb: HTMLElement;
  /** The next thing to save up for, on the home view. */
  private readonly next: HTMLButtonElement;
  private readonly ride: Portrait;
  private readonly swatches: Array<{ button: HTMLButtonElement; on: () => boolean }> = [];
  private readonly photo: HTMLImageElement;
  private readonly best: HTMLElement;
  private readonly where: HTMLButtonElement;
  private readonly drive: HTMLButtonElement;
  private readonly chase: HTMLButtonElement;
  private readonly stats: Array<{ name: HTMLElement; bar: HTMLElement; more: HTMLElement }> = [];
  private readonly art: Array<[HTMLImageElement, string]> = [];
  /** The page that is open, or null for the garage itself. */
  private tabNow: Tab | null = null;
  /** What the big picture shows, so it is only redrawn for a change. */
  private viewNow = '';
  /** A locked car or map being looked at. Driving still uses the owned one. */
  private looking: Pick | null = null;
  /** An upgrade being pointed at, to show what it would add. */
  private eyeing: UpgradeId | null = null;

  // Upgrades area: the four stock upgrades and the boost kit each have their own tab.
  private upgradeTab: 'parts' | 'boost' | 'gizmos' = 'parts';
  private jobTab: 'jobs' | 'trophies' = 'jobs';
  private gizmoList!: HTMLElement;
  private shelf!: GizmoShelf;
  private readonly crates: CratesPage;
  private readonly dare: DarePage;
  private readonly trophies: TrophyShelf;
  private readonly trophyList: HTMLElement;
  private readonly jobNoteLine: HTMLElement;
  private readonly jobBar: HTMLElement;
  private readonly subJob: Partial<Record<'jobs' | 'trophies', HTMLButtonElement>> = {};
  private readonly slots: HTMLButtonElement;
  private readonly today: HTMLButtonElement;
  private partsList!: HTMLElement;
  private boostList!: HTMLElement;
  private readonly subUpgrade: Partial<Record<'parts' | 'boost' | 'gizmos', HTMLButtonElement>> = {};

  // Customise area.
  private custTab: CustTab = 'paint';
  private custBody!: HTMLElement;
  private readonly custTabs = new Map<CustTab, HTMLButtonElement>();
  private readonly custPanels = new Map<CustTab, HTMLElement>();
  private readonly paintButtons: Array<{ button: HTMLButtonElement; id: PaintId }> = [];
  private readonly finishButtons: Array<{ button: HTMLButtonElement; id: FinishId }> = [];
  private readonly decalButtons: Array<{ button: HTMLButtonElement; id: DecalId; preview: HTMLCanvasElement }> = [];
  private readonly wheelButtons: Array<{ button: HTMLButtonElement; id: WheelId; preview: HTMLCanvasElement }> = [];
  private readonly tyreButtons: Array<{ button: HTMLButtonElement; id: TyreId; preview: HTMLCanvasElement }> = [];
  private readonly bumperButtons: Array<{ button: HTMLButtonElement; id: BumperId }> = [];
  private readonly spoilerButtons: Array<{ button: HTMLButtonElement; id: SpoilerId }> = [];
  private readonly pedalInputs = new Map<PedalKey, { input: HTMLInputElement; out: HTMLOutputElement }>();
  private pedalBrake!: HTMLElement;
  private pedalGas!: HTMLElement;
  private pedalPreview!: HTMLElement;
  private finishNote!: HTMLElement;

  // Drawing pad.
  private pad!: HTMLElement;
  private padCanvas!: HTMLCanvasElement;
  private padStrokes: Stroke[] = [];
  private padInk: string = DRAW_COLORS[0];
  private padBrush = 0.024;
  private padPointer: number | null = null;
  private readonly inkButtons: HTMLButtonElement[] = [];
  private readonly brushButtons: HTMLButtonElement[] = [];

  constructor(parent: Element, private readonly save: SaveData, private readonly cfg: Tuning, private readonly hooks: GarageHooks) {
    this.root = el('div', 'garage', '', parent);
    this.root.hidden = true;
    const top = el('header', '', '', this.root);
    const logo = el('h1', 'logo', 'Piss Poor Driving', top);
    logo.setAttribute('aria-label', 'Piss Poor Driving');
    this.next = el('button', 'goal saving', '', top);
    this.next.type = 'button';
    this.coins = el('div', 'price purse', '', top);
    hooks.soundSwitch.add(top);
    this.next.addEventListener('click', () => { const goal = nextUnlock(save); if (goal) this.offer(goal.tab, goal.id); });

    const rail = el('nav', 'tabs', '', this.root);
    this.bay = el('div', 'bay', '', this.root);
    this.ride = new Portrait(el('canvas', 'ride', '', this.bay), hooks.picture);
    const frame = el('div', 'postcard', '', this.bay);
    this.photo = this.image(frame);
    this.best = el('span', '', '', frame);
    const plate = el('div', 'nameplate', '', this.bay);
    this.heading = el('h2', '', '', plate);
    this.blurb = el('p', '', '', plate);
    this.slots = el('button', 'slots', '', plate);
    this.slots.type = 'button';
    this.slots.addEventListener('click', () => { this.upgradeTab = 'gizmos'; this.show('upgrades'); });
    const stats = el('dl', 'stats', '', this.bay);
    for (let i = 0; i < CAR_STATS.length; i++) {
      const row = el('div', '', '', stats);
      const name = el('dt', '', '', row), dd = el('dd', '', '', row);
      this.stats.push({ name, more: el('i', 'more', '', dd), bar: el('i', '', '', dd) });
    }

    // Flicks through the cars already owned.
    for (const [step, icon, label] of [[-1, ICONS.back, 'Previous car'], [1, ICONS.next, 'Next car']] as const) {
      const b = el('button', step < 0 ? 'swap prev' : 'swap next', '', this.bay);
      b.type = 'button';
      b.innerHTML = icon;
      b.setAttribute('aria-label', label);
      b.addEventListener('click', () => this.swap(step));
      this.swaps.push(b);
    }

    const card = this.card = el('div', 'card', '', this.root);
    const head = el('div', 'card-head', '', card);
    this.title = el('h2', '', '', head);
    this.upgradeBar = el('div', 'subtabs', '', head);
    this.custBar = el('div', 'subtabs cust-tabs', '', head);
    this.jobBar = el('div', 'subtabs', '', head);
    this.count = el('span', 'count', '', head);
    const close = el('button', 'shut', '', head);
    close.type = 'button';
    close.innerHTML = ICONS.close;
    close.setAttribute('aria-label', 'Close');
    close.addEventListener('click', () => this.show(null));
    this.upgradesPage(this.tab('upgrades', rail, card));
    this.customisePage(this.tab('customise', rail, card));
    const cars = this.tab('cars', rail, card), crates = this.tab('crates', rail, card);
    this.wardrobe(this.tab('driver', rail, card));
    const maps = this.tab('maps', rail, card);
    const jobs = this.tab('jobs', rail, card);
    this.jobList = el('ul', '', '', jobs);
    this.trophyList = el('ul', 'trophies', '', jobs);
    this.jobNoteLine = el('p', '', 'Finish one and the next is harder. That is how jobs work.', jobs);
    for (const [id, name] of [['jobs', 'Jobs'], ['trophies', 'Trophies']] as const) this.subJob[id] = this.subtab(this.jobBar, name, id, () => { this.jobTab = id; this.refresh(); jobs.scrollTop = 0; });
    this.trophies = new TrophyShelf(this.trophyList, save, (id) => { const paid = hooks.collect(id); if (paid) { this.refresh(); pop(this.coins); } return paid; });
    this.crates = new CratesPage(crates, parent, save, {
      buy: (id) => hooks.buyCrate(id), open: (id) => hooks.openCrate(id), picture: hooks.picture, play: hooks.play,
      changed: () => { this.refresh(); pop(this.coins); },
    });
    // Cheapest first, so the list reads as a ladder.
    for (const id of BY_PRICE.cars) this.pick(cars, { tab: 'cars', id, name: CAR_INFO[id][0], price: CARS[id].price, owned: () => !!save.cars[id], chosen: () => save.car === id, choose: () => hooks.chooseCar(id) });
    for (const id of BY_PRICE.maps) this.pick(maps, { tab: 'maps', id, name: MAP_INFO[id][0], price: MAPS[id].price, owned: () => save.maps[id] !== undefined, chosen: () => save.map === id, choose: () => hooks.chooseMap(id) });

    const foot = el('footer', '', '', this.root);
    this.pinned = el('div', 'pinned', '', foot);
    // Opened from the button beside Drive, so it has no place in the menu.
    this.today = el('button', 'big today', '');
    this.today.type = 'button';
    this.dare = new DarePage(this.tab('dare', rail, card), save, hooks.picture);
    this.tabs.get('dare')!.button.hidden = true;
    this.today.addEventListener('click', () => this.show('dare'));
    this.where = el('button', 'where', '', foot);
    this.where.type = 'button';
    this.where.addEventListener('click', () => this.show('maps'));
    this.drive = el('button', 'big primary', 'Drive', foot);
    this.drive.type = 'button';
    this.drive.addEventListener('click', () => hooks.drive(this.tabNow === 'dare' ? 'dare' : 'drive'));
    const extra = el('div', 'extra', '', foot);
    this.chase = el('button', 'big chase', 'Police chase', extra);
    this.chase.type = 'button';
    this.chase.addEventListener('click', () => hooks.drive('chase'));
    extra.append(this.today);
    // Takes the place of the two above while something locked is being looked at.
    this.unlock = el('button', 'big primary unlock price', '', foot);
    this.unlock.type = 'button';
    this.unlock.addEventListener('click', () => this.looking?.button.click());
    this.pad = this.buildPad(parent);
    this.show(null);
  }

  private image(parent: Element, kind = '', name?: string): HTMLImageElement {
    const img = el('img', kind, '', parent);
    img.alt = '';
    img.draggable = false;
    if (name) this.art.push([img, name]);
    return img;
  }

  private tab(id: Tab, rail: Element, card: Element): HTMLElement {
    const button = el('button', '', '', rail);
    button.innerHTML = ICONS[id];
    el('span', '', TAB_NAMES[id], button);
    button.type = 'button';
    button.dataset.tab = id;
    button.addEventListener('click', () => this.show(this.tabNow === id ? null : id));
    const page = el('div', id === 'upgrades' ? 'upgrades' : id === 'driver' ? 'looks' : id === 'customise' || id === 'jobs' || id === 'crates' || id === 'dare' ? id : `picks ${id}`, '', card);
    this.tabs.set(id, { button, page });
    return page;
  }

  /** One of the small tabs at the top of a page. */
  private subtab(bar: Element, name: string, id: string, pick: () => void): HTMLButtonElement {
    const b = el('button', '', name, bar);
    b.type = 'button';
    b.dataset.subtab = id;
    b.addEventListener('click', pick);
    return b;
  }

  /* ------------------------------------------------------------ upgrades and boost kit */

  private upgradesPage(page: Element): void {
    const bar = this.upgradeBar;
    bar.setAttribute('role', 'tablist');
    for (const [id, name] of [['parts', 'Parts'], ['boost', 'Boost kit'], ['gizmos', 'Gadgets']] as const) this.subUpgrade[id] = this.subtab(bar, name, id, () => { this.upgradeTab = id; this.refresh(); });
    this.partsList = el('div', 'upgrade-list', '', page);
    this.partsList.dataset.list = 'parts';
    for (const info of INFO) this.upgradeRow(info, this.partsList);
    this.boostList = el('div', 'upgrade-list boost-list', '', page);
    this.boostList.dataset.list = 'boost';
    this.boostList.hidden = true;
    for (const info of BOOST_INFO) this.boostRow(info, this.boostList);
    this.gizmoList = el('div', 'gizmo-list', '', page);
    this.shelf = new GizmoShelf(this.gizmoList, this.save, this.hooks.picture, (id) => { const done = this.hooks.fit(id); if (done) this.refresh(); return done; }, () => this.show('crates'));
  }

  private upgradeRow(info: Info, grid: Element): void {
    const row = el('section', '', '', grid);
    row.dataset.upgrade = info.id;
    this.image(row, 'part', info.art);
    const words = el('div', 'words', '', row);
    el('h3', '', info.name, words);
    el('p', '', info.text, words);
    const pips = el('div', 'pips', '', words);
    const gain = el('span', 'gain', '', el('div', 'offer', '', row));
    const buy = el('button', 'buy price', '', gain.parentElement!);
    buy.type = 'button';
    buy.addEventListener('click', () => {
      if (!this.hooks.buyUpgrade(info.id)) return;
      this.refresh();
      pop(pips.querySelectorAll('.on')[currentUpgrades(this.save)[info.id] - 1]);
      pop(this.coins);
    });
    row.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { this.eyeing = info.id; this.refresh(); } });
    row.addEventListener('pointerleave', () => { if (this.eyeing) { this.eyeing = null; this.refresh(); } });
    this.rows.set(info.id, { pips, gain, buy });
  }

  private boostRow(info: BoostInfo, grid: Element): void {
    const row = el('section', '', '', grid);
    row.dataset.boost = info.id;
    const icon = el('canvas', 'part boost-icon', '', row);
    icon.width = 96; icon.height = 96;
    drawBoostIcon(icon, info.id);
    const words = el('div', 'words', '', row);
    el('h3', '', info.name, words);
    el('p', '', info.text, words);
    const pips = el('div', 'pips', '', words);
    const gain = el('span', 'gain', '', el('div', 'offer', '', row));
    const buy = el('button', 'buy price', '', gain.parentElement!);
    buy.type = 'button';
    buy.addEventListener('click', () => {
      if (!this.hooks.buyBoost(info.id)) return;
      this.refresh();
      pop(pips.querySelectorAll('.on')[boostsOf(this.save)[info.id] - 1]);
      pop(this.coins);
    });
    this.boostRows.set(info.id, { pips, gain, buy });
  }

  /* ------------------------------------------------------------ car customising */

  private customisePage(page: Element): void {
    const bar = this.custBar;
    bar.setAttribute('role', 'tablist');
    const order: ReadonlyArray<readonly [CustTab, string]> = [['paint', 'Paint'], ['decals', 'Decals'], ['wheels', 'Wheels'], ['tyres', 'Tyres'], ['bumpers', 'Bumpers'], ['spoilers', 'Spoilers'], ['pedals', 'Pedals']];
    for (const [id, name] of order) {
      const b = el('button', '', name, bar);
      b.type = 'button'; b.dataset.cust = id;
      b.addEventListener('click', () => { this.custTab = id; this.custBody.scrollTop = 0; this.refresh(); });
      this.custTabs.set(id, b);
    }
    const body = this.custBody = el('div', 'cust-body', '', page);
    const panel = (id: CustTab, title: string, note: string): HTMLElement => {
      const box = el('section', 'cust-panel', '', body);
      box.dataset.custPanel = id;
      box.setAttribute('aria-label', title);
      if (note) el('p', 'cust-note', note, box);
      this.custPanels.set(id, box);
      return box;
    };

    // Paint and finish.
    const paint = panel('paint', 'Paint', 'Choose a colour, then a finish.');
    const paints = el('div', 'options paints', '', paint);
    for (const p of PAINTS) {
      const b = el('button', 'paint-option', '', paints); b.type = 'button'; b.dataset.paint = p.id;
      const dot = el('i', 'dot', '', b);
      dot.style.background = p.color || 'linear-gradient(135deg, #1f7f7c 0 42%, #c8651b 42% 64%, #9aa1a8 64%)';
      el('span', '', p.name, b);
      b.setAttribute('aria-label', `Paint: ${p.name}`);
      b.addEventListener('click', () => this.setStyle({ paint: p.id }));
      this.paintButtons.push({ button: b, id: p.id });
    }
    this.finishNote = el('p', 'cust-note', '', paint);
    const finishes = el('div', 'options finishes', '', paint);
    for (const f of FINISHES) {
      const b = el('button', '', f.name, finishes); b.type = 'button'; b.dataset.finish = f.id;
      b.addEventListener('click', () => this.setStyle({ finish: f.id }));
      this.finishButtons.push({ button: b, id: f.id });
    }

    // Decals, including the player's own drawing.
    const decals = panel('decals', 'Decals', 'Pick one, or draw your own for this car.');
    const decalRow = el('div', 'options decals', '', decals);
    for (const d of DECALS) {
      const b = el('button', 'decal-option', '', decalRow); b.type = 'button'; b.dataset.decal = d.id;
      const c = el('canvas', '', '', b); c.width = 104; c.height = 40;
      if (d.id !== 'custom') drawDecal(c.getContext('2d')!, c.width, c.height, d.id, null);
      el('span', '', d.name, b);
      b.addEventListener('click', () => {
        if (d.id === 'custom' && !styleOf(this.save).drawing) { this.openPad(); return; }
        this.setStyle({ decal: d.id });
      });
      this.decalButtons.push({ button: b, id: d.id, preview: c });
    }
    const drawOpen = el('button', 'draw-open', 'Draw your own', decals);
    drawOpen.type = 'button'; drawOpen.dataset.draw = 'open';
    drawOpen.addEventListener('click', () => this.openPad());

    // Wheels and tyres.
    const wheels = panel('wheels', 'Wheels', 'Rims for the current tyres.');
    const wheelRow = el('div', 'options wheels', '', wheels);
    for (const w of WHEELS) {
      const b = el('button', 'wheel-option', '', wheelRow); b.type = 'button'; b.dataset.wheel = w.id;
      const c = el('canvas', '', '', b); c.width = 76; c.height = 76;
      el('span', '', w.name, b);
      b.addEventListener('click', () => this.setStyle({ wheel: w.id }));
      this.wheelButtons.push({ button: b, id: w.id, preview: c });
    }
    const tyres = panel('tyres', 'Tyres', 'Tread and sidewalls.');
    const tyreRow = el('div', 'options tyres', '', tyres);
    for (const t of TYRES) {
      const b = el('button', 'tyre-option', '', tyreRow); b.type = 'button'; b.dataset.tyre = t.id;
      const c = el('canvas', '', '', b); c.width = 76; c.height = 76;
      el('span', '', t.name, b);
      b.addEventListener('click', () => this.setStyle({ tyre: t.id }));
      this.tyreButtons.push({ button: b, id: t.id, preview: c });
    }

    // Bolt-on bumpers and spoilers.
    const bumpers = panel('bumpers', 'Bumpers', 'Something to meet the road first.');
    const bumperRow = el('div', 'options bumpers', '', bumpers);
    for (const bm of BUMPERS) {
      const b = el('button', 'bolt-option', '', bumperRow); b.type = 'button'; b.dataset.bumper = bm.id;
      const c = el('canvas', '', '', b); c.width = 88; c.height = 64;
      boltPreview(c, 'bumper', bm.id);
      el('span', '', bm.name, b);
      b.addEventListener('click', () => this.setStyle({ bumper: bm.id }));
      this.bumperButtons.push({ button: b, id: bm.id });
    }
    const spoilers = panel('spoilers', 'Spoilers', 'For downforce. Mostly for looks.');
    const spoilerRow = el('div', 'options spoilers', '', spoilers);
    for (const sp of SPOILERS) {
      const b = el('button', 'bolt-option', '', spoilerRow); b.type = 'button'; b.dataset.spoiler = sp.id;
      const c = el('canvas', '', '', b); c.width = 88; c.height = 64;
      boltPreview(c, 'spoiler', sp.id);
      el('span', '', sp.name, b);
      b.addEventListener('click', () => this.setStyle({ spoiler: sp.id }));
      this.spoilerButtons.push({ button: b, id: sp.id });
    }

    // Pedals: size, spacing, position and transparency, with a live preview.
    const pedals = panel('pedals', 'Pedals', 'Made to fit your thumbs. Each car keeps its own pedals.');
    this.pedalPreview = el('div', 'pedal-preview', '', pedals);
    this.pedalPreview.setAttribute('aria-hidden', 'true');
    this.pedalBrake = el('span', 'pv-brake', '', this.pedalPreview);
    this.pedalGas = el('span', 'pv-gas', '', this.pedalPreview);
    const sliders: ReadonlyArray<readonly [PedalKey, string, number, number, number]> = [
      ['size', 'Size', 70, 140, 5], ['spacing', 'Spacing', 25, 100, 5], ['shift', 'Position', -100, 100, 5], ['opacity', 'Opacity', 35, 100, 5],
    ];
    const sliderBox = el('div', 'sliders', '', pedals);
    for (const [key, name, min, max, step] of sliders) {
      const label = el('label', 'slider', '', sliderBox);
      el('span', '', name, label);
      const input = el('input', '', '', label);
      input.type = 'range'; input.min = String(min); input.max = String(max); input.step = String(step);
      input.dataset.pedal = key;
      input.setAttribute('aria-label', name);
      const out = el('output', '', '', label);
      input.addEventListener('input', () => this.pedalChanged(key, Number(input.value)));
      this.pedalInputs.set(key, { input, out });
    }
    const resetPedals = el('button', 'reset-pedals', 'Reset pedals', pedals);
    resetPedals.type = 'button'; resetPedals.dataset.reset = 'pedals';
    resetPedals.addEventListener('click', () => {
      const p = defaultPedals();
      this.save.pedals = p;
      this.hooks.changePedals(p);
      this.refresh();
    });
    const resetCar = el('button', 'reset-car', 'Reset this car to stock', body);
    resetCar.type = 'button'; resetCar.dataset.reset = 'car';
    resetCar.addEventListener('click', () => { this.setStyle(defaultStyle()); pop(resetCar); });
  }

  /** The player changed a paint, decal or bolt-on on the current car. */
  private setStyle(patch: Partial<CarStyle>): void {
    const style = readStyle({ ...styleOf(this.save, this.save.car), ...patch });
    this.save.custom[this.save.car] = style;
    this.hooks.changeStyle(this.save.car, style);
    this.refresh();
    pop(this.ride.canvas, 1.03);
  }

  private pedalChanged(key: PedalKey, raw: number): void {
    const v = key === 'shift' ? raw / 100 : raw / 100;
    const next = readPedals({ ...this.save.pedals, [key]: v });
    this.save.pedals = next;
    this.hooks.changePedals(next);
    this.showPedals(next);
  }

  private showPedals(p: PedalStyle): void {
    const values: Record<PedalKey, number> = { size: Math.round(p.size * 100), spacing: Math.round(p.spacing * 100), shift: Math.round(p.shift * 100), opacity: Math.round(p.opacity * 100) };
    for (const [key, { input, out }] of this.pedalInputs) {
      input.value = String(values[key]);
      out.textContent = `${values[key]}%`;
      input.setAttribute('aria-valuetext', `${values[key]} percent`);
    }
    const inset = (1 - p.spacing) * 22, shift = p.shift * 16;
    this.pedalBrake.style.backgroundImage = `url("${this.hooks.picture(`${this.save.car}-brake`)}")`;
    this.pedalGas.style.backgroundImage = `url("${this.hooks.picture(`${this.save.car}-gas`)}")`;
    for (const [node, pos, prop] of [[this.pedalBrake, 2 + inset + Math.max(0, shift), 'left'], [this.pedalGas, 2 + inset + Math.max(0, -shift), 'right']] as const) {
      node.style.left = ''; node.style.right = '';
      node.style[prop] = `${pos}%`;
      node.style.height = `${Math.min(92, 58 * p.size)}%`;
      node.style.opacity = String(p.opacity);
    }
  }

  /* ------------------------------------------------------------ the drawing pad */

  private buildPad(parent: Element): HTMLElement {
    const pad = el('div', 'draw-pad', '', parent);
    pad.hidden = true;
    const card = el('div', 'draw-card', '', pad);
    el('h3', '', 'Draw your decal', card);
    el('p', '', 'Use a finger or the mouse. It is saved for this car.', card);
    this.padCanvas = el('canvas', 'draw-area', '', card);
    this.padCanvas.width = 480; this.padCanvas.height = 156;
    this.padCanvas.setAttribute('aria-label', 'Decal drawing area');
    const tools = el('div', 'draw-tools', '', card);
    const inks = el('div', 'draw-inks', '', tools);
    for (const c of DRAW_COLORS) {
      const b = el('button', 'ink', '', inks); b.type = 'button'; b.dataset.ink = c;
      b.style.background = c; b.setAttribute('aria-label', `Ink ${c}`);
      b.addEventListener('click', () => { this.padInk = c; this.drawPad(); });
      this.inkButtons.push(b);
    }
    const brushes = el('div', 'draw-brushes', '', tools);
    for (const [size, name] of [[0.012, 'Thin'], [0.026, 'Medium'], [0.046, 'Thick']] as const) {
      const b = el('button', '', name, brushes); b.type = 'button'; b.dataset.size = String(size);
      b.addEventListener('click', () => { this.padBrush = size; this.drawPad(); });
      this.brushButtons.push(b);
    }
    const actions = el('div', 'draw-actions', '', card);
    const act = (name: string, text: string) => { const b = el('button', 'big', text, actions); b.type = 'button'; b.dataset.drawAct = name; return b; };
    act('undo', 'Undo').addEventListener('click', () => { this.padStrokes.pop(); this.drawPad(); });
    act('clear', 'Clear').addEventListener('click', () => { this.padStrokes = []; this.drawPad(); });
    act('cancel', 'Cancel').addEventListener('click', () => this.closePad());
    const save = act('save', 'Save'); save.classList.add('primary');
    save.addEventListener('click', () => this.savePad());

    const canvas = this.padCanvas;
    const at = (e: PointerEvent): [number, number] => {
      const r = canvas.getBoundingClientRect();
      const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
      const y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
      return document.documentElement.classList.contains('turned') ? [y, 1 - x] : [x, y];
    };
    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (this.padStrokes.length >= 60 || (this.padPointer !== null && this.padPointer !== e.pointerId)) return;
      this.padPointer = e.pointerId;
      try { canvas.setPointerCapture(e.pointerId); } catch { /* not every pointer can be captured */ }
      const [x, y] = at(e);
      this.padStrokes.push({ color: this.padInk, width: this.padBrush, pts: [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000] });
      this.drawPad();
    });
    canvas.addEventListener('pointermove', (e) => {
      if (this.padPointer !== e.pointerId) return;
      const s = this.padStrokes.at(-1);
      if (!s || s.pts.length >= 600) return;
      const [x, y] = at(e), lx = s.pts.at(-2)!, ly = s.pts.at(-1)!;
      if (Math.hypot(x - lx, y - ly) < 0.006) return;
      s.pts.push(Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000);
      this.drawPad();
    });
    const end = (e: PointerEvent) => { if (this.padPointer === e.pointerId) { this.padPointer = null; this.drawPad(); } };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    return pad;
  }

  private openPad(): void {
    this.padStrokes = (styleOf(this.save).drawing?.strokes ?? []).map((s) => ({ color: s.color, width: s.width, pts: [...s.pts] }));
    this.padInk = DRAW_COLORS[0]; this.padBrush = 0.026; this.padPointer = null;
    this.pad.hidden = false;
    this.drawPad();
  }

  private closePad(): void { this.pad.hidden = true; this.padPointer = null; }

  private drawPad(): void {
    const c = this.padCanvas, pen = c.getContext('2d')!;
    pen.clearRect(0, 0, c.width, c.height);
    drawStrokes(pen, c.width, c.height, this.padStrokes);
    for (const b of this.inkButtons) b.setAttribute('aria-pressed', String(b.dataset.ink === this.padInk));
    for (const b of this.brushButtons) b.setAttribute('aria-pressed', String(Number(b.dataset.size) === this.padBrush));
  }

  private savePad(): void {
    const drawing = readDrawing({ strokes: this.padStrokes });
    this.setStyle(drawing ? { decal: 'custom', drawing } : { decal: 'none', drawing: null });
    this.closePad();
  }

  /* ------------------------------------------------------------ wardrobe (unchanged) */

  /** Rows of things to change about the driver. All free. */
  private wardrobe(page: Element): void {
    const { look } = this.save;
    const row = (title: string, kind = '') => {
      const box = el('section', kind, '', page);
      el('h3', '', title, box);
      const set = el('div', 'choices', '', box);
      set.setAttribute('role', 'group');
      set.setAttribute('aria-label', title);
      return set;
    };
    const choice = <K extends keyof Look>(set: Element, key: K, value: Look[K], label: string, text = '') => {
      const button = el('button', '', text, set);
      button.type = 'button';
      button.dataset.look = `${key}-${value}`;
      button.setAttribute('aria-label', label);
      button.addEventListener('click', () => {
        if (look[key] === value) return;
        look[key] = value;
        this.hooks.changeLook();
        this.refresh();
      });
      this.swatches.push({ button, on: () => look[key] === value });
      return button;
    };
    const who = row('Who', 'who');
    for (const b of BODIES) choice(who, 'body', b, b === 'guy' ? 'Guy' : 'Girl', b === 'guy' ? 'Guy' : 'Girl');
    for (const [title, key, colours] of [['Skin', 'skin', SKINS], ['Hair', 'hair', HAIRS], ['Shirt', 'shirt', SHIRTS]] as const) {
      const set = row(title);
      // Tints go on a slightly off-white picture, so the swatch shows them that way too.
      colours.forEach((c, i) => { choice(set, key, i, `${title} colour ${i + 1}`).style.background = `linear-gradient(${c}, ${c}), ${key === 'skin' ? '#f0c6a8' : '#e9e5dd'}`; });
      for (const b of set.children) (b as HTMLElement).style.backgroundBlendMode = 'multiply';
    }
    const hats = row('Hat', 'hats');
    for (const h of HATS) {
      const picture = hatPicture({ ...look, hat: h }), button = choice(hats, 'hat', h, HAT_NAMES[h], picture ? '' : 'None');
      if (picture) this.image(button, h, `big-${picture}`);
    }
  }

  /* ------------------------------------------------------------ tabs and picks */

  private show(tab: Tab | null): void {
    const turned = tab !== this.tabNow;
    this.root.classList.toggle('home', !tab);
    this.card.hidden = !tab;
    this.title.textContent = tab ? TAB_NAMES[tab] : '';
    this.title.hidden = tab === 'customise';
    this.upgradeBar.hidden = tab !== 'upgrades';
    this.custBar.hidden = tab !== 'customise';
    this.jobBar.hidden = tab !== 'jobs';
    this.title.hidden ||= tab === 'jobs';
    for (const [id, { button, page }] of this.tabs) { page.hidden = id !== tab; button.setAttribute('aria-pressed', String(id === tab)); }
    this.tabNow = tab;
    if (this.custBody) this.custBody.scrollTop = 0;
    this.looking = null;
    this.refresh();
    if (tab && turned && !calm?.matches) this.card.animate([{ translate: '18px 0', opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 170, easing: 'ease-out' });
  }

  /** The next car that is already paid for. */
  private swap(step: number): void {
    const owned = BY_PRICE.cars.filter((id) => this.save.cars[id]), at = owned.indexOf(this.save.car);
    if (owned.length > 1 && this.hooks.chooseCar(owned[(at + step + owned.length) % owned.length]!)) this.refresh();
  }

  /** Closes the open page. False when there was none. */
  back(): boolean {
    if (this.crates.busy) { this.crates.close(); return true; }
    if (!this.pad.hidden) { this.closePad(); return true; }
    if (!this.tabNow) return false;
    this.show(null);
    return true;
  }

  /** Opens on the page that sells something, with that thing on show. */
  offer(tab: 'cars' | 'maps', id: string): void {
    this.open();
    this.show(tab);
    this.looking = this.picks.find((p) => p.tab === tab && p.id === id && !p.owned()) ?? null;
    this.refresh();
    this.looking?.tile.scrollIntoView({ block: 'nearest' });
  }

  /** Tapping the picture looks at a locked one, or switches to an owned one. The button buys. */
  private pick(page: Element, p: Omit<Pick, 'tile' | 'face' | 'button'>): void {
    const tile = el('section', '', '', page);
    tile.dataset.pick = `${p.tab === 'cars' ? 'car' : 'map'}-${p.id}`;
    tile.classList.toggle('grand', p.tab === 'cars' && p.price >= 100000);
    const face = el('button', 'face', '', tile);
    face.type = 'button';
    this.image(face, '', `card-${p.id}`);
    el('h3', '', p.name, face);
    if (p.tab === 'maps') el('small', '', MAP_KIND[p.id as MapId], face);
    if (p.tab === 'maps') this.medals.set(p.id, el('div', 'medals', '', tile));
    const button = el('button', 'buy price', '', tile);
    button.type = 'button';
    const pick: Pick = { ...p, tile, face, button };
    const take = () => { const bought = !pick.owned(); if (!pick.choose()) return; this.looking = null; this.refresh(); pop(tile); if (bought) pop(this.coins); };
    face.addEventListener('click', () => { if (pick.owned()) take(); else { this.looking = pick; this.refresh(); } });
    button.addEventListener('click', take);
    this.picks.push(pick);
  }

  get visible(): boolean { return !this.root.hidden; }
  /** Something is open in front of it that has buttons of its own. */
  get busy(): boolean { return this.crates.busy || !this.pad.hidden; }
  /** What the big button would start. */
  get mode(): Mode { return this.tabNow === 'dare' ? 'dare' : 'drive'; }
  hide(): void { this.root.hidden = true; this.closePad(); this.crates.close(); }
  open(): void {
    for (const [img, name] of this.art.splice(0)) img.src = this.hooks.picture(name);
    // Coming back from the road starts at the garage itself.
    if (this.root.hidden) { this.root.hidden = false; this.show(null); return; }
    this.looking = null;
    this.refresh();
  }

  /** What the road still has to offer. */
  private nextMedal(map: MapId): string {
    const { medals } = DEFAULT_TUNING, next = medalsFor(this.save.maps[map] ?? 0, medals);
    if (next >= medals.at.length) return 'Every medal won. Nobody is coming to applaud.';
    const pay = medalPay(next, medals, applyLoadout(DEFAULT_TUNING, noUpgrades(), cloneTuning(), 'banger', map).coins.value / DEFAULT_TUNING.coins.value);
    return `${MEDAL_NAMES[next]} at ${medals.at[next]!.toLocaleString('en')} m, worth ${pay.toLocaleString('en')} coins`;
  }

  /** The big picture, name and bars on the left. */
  private present(): void {
    const { save } = this, maps = this.tabNow === 'maps', driver = this.tabNow === 'driver', dare = this.tabNow === 'dare' ? dareFor(dayOf(new Date())) : null;
    const id = dare?.car ?? this.looking?.id ?? (maps ? save.map : save.car);
    const [name, blurb] = maps ? MAP_INFO[id as MapId] : driver ? DRIVER_INFO[save.look.body] : CAR_INFO[id as CarId];
    this.bay.classList.toggle('scenic', maps);
    this.bay.classList.toggle('close', driver);
    this.bay.classList.toggle('locked', !!this.looking);
    this.heading.textContent = name;
    this.blurb.textContent = dare ? 'On loan for the day. The owner has not been told.' : maps && !this.looking ? this.nextMedal(id as MapId) : blurb;
    if (maps) {
      const src = this.hooks.picture(`card-${id}`);
      if (this.photo.getAttribute('src') !== src) { this.photo.src = src; pop(this.photo); }
    } else {
      const car = id as CarId;
      const style = this.looking || dare ? defaultStyle() : styleOf(save, car);
      const view = `${id} ${JSON.stringify(save.look)} ${driver} ${styleKey(style)}`;
      if (view !== this.viewNow) {
        const moved = !this.viewNow.startsWith(`${id} `);
        this.viewNow = view;
        this.ride.show(car, save.look, driver, style).then(() => { if (moved) pop(this.ride.canvas); }, () => { this.viewNow = ''; });
      }
    }
    const best = save.maps[id as MapId];
    this.best.textContent = this.looking ? 'Locked' : best ? `Best ${best.toLocaleString('en')} m` : 'Never driven';
    const levels = dare ? loan(dare, DEFAULT_TUNING.dare).levels : this.looking ? noUpgrades() : currentUpgrades(save);
    const now = maps ? conditionsOf(id as MapId) : statsOf(id as CarId, levels);
    const eye = this.eyeing;
    // A locked car is measured against the one in use: green is what it adds, red what it loses.
    const mine = this.looking && !maps ? statsOf(save.car, currentUpgrades(save)) : null;
    const then = eye && !maps && levels[eye] < this.cfg.upgrades.maxLevel ? statsOf(id as CarId, { ...levels, [eye]: levels[eye] + 1 }) : now;
    this.stats.forEach((s, i) => {
      s.name.textContent = (maps ? MAP_STATS : CAR_STATS)[i]!;
      const less = !!mine && mine[i]! > now[i]!;
      s.bar.style.transform = `scaleX(${Math.min(now[i]!, mine?.[i] ?? 1).toFixed(3)})`;
      s.more.style.transform = `scaleX(${(less ? mine![i]! : then[i]!).toFixed(3)})`;
      s.more.classList.toggle('less', less);
    });
  }

  private refresh(): void {
    // Runs once during construction too, before anything is on screen.
    if (!this.drive || this.root.hidden) return;
    const { save } = this;
    this.present();
    this.coins.textContent = save.coins.toLocaleString('en');
    const goal = nextUnlock(save);
    this.next.hidden = !goal;
    if (goal) fillGoal(this.next, goal, this.hooks.picture, true);
    const best = save.maps[save.map];
    this.where.replaceChildren();
    el('b', '', MAP_INFO[save.map][0], this.where);
    const chased = save.chase[save.map];
    const far = el('span', '', best ? `Best ${best.toLocaleString('en')} m` : 'Never driven', this.where);
    if (best && chased) el('em', '', `, chased ${chased.toLocaleString('en')} m`, far);
    const won = medalsFor(best ?? 0, DEFAULT_TUNING.medals);
    el('i', 'medals', '', this.where).append(...MEDALS.map((m, i) => el('i', i < won ? m : '')));
    this.where.style.setProperty('--view', `url("${this.hooks.picture(`card-${save.map}`)}")`);
    this.where.setAttribute('aria-label', `Road: ${MAP_INFO[save.map][0]}. Change`);
    const levels = currentUpgrades(save), power = (l: UpgradeLevels) => applyLoadout(DEFAULT_TUNING, l, cloneTuning(), save.car);
    const now = power(levels);
    for (const { id, helps, gain } of INFO) {
      const row = this.rows.get(id)!, level = levels[id], cost = upgradeCost(this.cfg.upgrades, level);
      row.pips.replaceChildren(...Array.from({ length: this.cfg.upgrades.maxLevel }, (_, i) => el('i', i < level ? 'on' : '')));
      row.pips.setAttribute('aria-label', `Level ${level} of ${this.cfg.upgrades.maxLevel}`);
      row.gain.textContent = cost === null ? '' : `+${Math.round((gain(power({ ...levels, [id]: level + 1 })) / gain(now) - 1) * 100)}% ${helps}`;
      row.buy.textContent = cost === null ? 'Maxed' : cost.toLocaleString('en');
      row.buy.classList.toggle('maxed', cost === null);
      row.buy.disabled = cost === null || cost > save.coins;
      row.buy.setAttribute('aria-label', cost === null ? `${id} fully upgraded` : `Buy ${id} upgrade for ${cost} coins`);
    }
    // The dare, on its own button and page.
    const day = dayOf(new Date()), prizes = prizesFor(dareBest(save.dare, day), DEFAULT_TUNING.dare);
    this.today.replaceChildren(el('span', '', 'Daily dare'), el('i', 'medals', ''));
    this.today.lastElementChild!.append(...MEDALS.map((m, i) => el('i', i < prizes ? m : '')));
    this.today.setAttribute('aria-label', `Daily dare, ${prizes} of ${MEDALS.length} prizes won`);
    this.today.classList.toggle('fresh', prizes === 0);
    this.today.hidden = this.chase.hidden = this.tabNow === 'dare';
    this.drive.textContent = this.tabNow === 'dare' ? 'Take the dare' : 'Drive';
    if (this.tabNow === 'dare') this.dare.refresh();
    if (this.tabNow === 'crates') this.crates.refresh();
    if (this.tabNow === 'upgrades') this.shelf.refresh();
    slots(this.slots, save, this.hooks.picture);
    this.slots.hidden = !!this.tabNow;
    const paid = waiting(save).length;
    if (this.tabNow === 'jobs') this.trophies.refresh();
    this.jobList.hidden = this.jobNoteLine.hidden = this.jobTab !== 'jobs';
    this.trophyList.hidden = this.jobTab !== 'trophies';
    for (const [id, b] of Object.entries(this.subJob)) b.setAttribute('aria-pressed', String(this.jobTab === id));
    this.subJob.trophies!.textContent = paid ? `Trophies (${paid})` : 'Trophies';
    this.tabs.get('jobs')!.button.classList.toggle('news', paid > 0);
    this.tabs.get('crates')!.button.classList.toggle('news', Object.keys(save.crates).length > 0);
    const jobs = new Jobs(save.jobs, DEFAULT_TUNING.jobs).views;
    this.jobList.replaceChildren();
    for (const j of jobs) jobRow(j, this.jobList);
    this.pinned.replaceChildren();
    jobNote(jobs, this.pinned);
    // Looking at something locked: the way to drive becomes the way to buy.
    const { looking } = this, short = looking ? looking.price - save.coins : 0;
    this.drive.hidden = !!looking;
    if (looking) this.chase.hidden = this.today.hidden = true;
    this.unlock.hidden = !looking;
    this.unlock.disabled = short > 0;
    this.unlock.textContent = short > 0 ? `${short.toLocaleString('en')} short` : `Unlock for ${looking?.price.toLocaleString('en')}`;
    for (const b of this.swaps) b.hidden = !!this.tabNow || Object.keys(save.cars).length < 2;
    const sold = this.picks.filter((p) => p.tab === this.tabNow);
    this.count.textContent = sold.length ? `${sold.filter((p) => p.owned()).length} of ${sold.length} yours` : this.tabNow === 'upgrades' && this.upgradeTab === 'gizmos' ? `${Object.keys(save.gizmos).length} of ${GIZMO_IDS.length} found` : this.tabNow === 'jobs' && this.jobTab === 'trophies' ? `${save.trophies.got.length} of ${TROPHIES.length}` : this.tabNow === 'crates' ? 'Bought with game coins only' : '';
    // A dot on the menu: there is something new there for the coins in hand.
    for (const tab of ['cars', 'maps'] as const) this.tabs.get(tab)!.button.classList.toggle('news', this.picks.some((p) => p.tab === tab && !p.owned() && p.price <= save.coins));
    for (const [id, node] of this.medals) {
      const got = medalsFor(save.maps[id as MapId] ?? 0, DEFAULT_TUNING.medals);
      node.replaceChildren(...MEDALS.map((m, i) => el('i', i < got ? m : '')));
      node.setAttribute('role', 'img');
      node.setAttribute('aria-label', `${got} of ${MEDALS.length} medals`);
    }
    // Boost kit rows and the two tabs of the upgrades area.
    const boostCfg = this.cfg.boosts, boosts = boostsOf(save, save.car);
    for (const { id, name, gain } of BOOST_INFO) {
      const row = this.boostRows.get(id)!, level = boosts[id], cost = boostCost(boostCfg, level);
      row.pips.replaceChildren(...Array.from({ length: boostCfg.maxLevel }, (_, i) => el('i', i < level ? 'on' : '')));
      row.pips.setAttribute('aria-label', `Level ${level} of ${boostCfg.maxLevel}`);
      row.gain.textContent = cost === null ? '' : gain(boostCfg);
      row.buy.textContent = cost === null ? 'Maxed' : cost.toLocaleString('en');
      row.buy.classList.toggle('maxed', cost === null);
      row.buy.disabled = cost === null || cost > save.coins;
      row.buy.setAttribute('aria-label', cost === null ? `${name} fully upgraded` : `Buy ${name} for ${cost} coins`);
    }
    for (const [id, b] of Object.entries(this.subUpgrade)) b.setAttribute('aria-pressed', String(this.upgradeTab === id));
    this.partsList.hidden = this.upgradeTab !== 'parts';
    this.boostList.hidden = this.upgradeTab !== 'boost';
    this.gizmoList.hidden = this.upgradeTab !== 'gizmos';

    for (const { button, on } of this.swatches) button.setAttribute('aria-pressed', String(on()));
    for (const p of this.picks) {
      const owned = p.owned(), chosen = p.chosen();
      p.tile.classList.toggle('chosen', chosen);
      p.tile.classList.toggle('locked', !owned);
      p.tile.classList.toggle('looking', p === this.looking);
      p.button.textContent = chosen ? 'Selected' : owned ? 'Select' : p.price.toLocaleString('en');
      p.button.classList.toggle('maxed', owned);
      p.button.style.setProperty('--got', owned ? '0' : Math.min(1, save.coins / p.price).toFixed(3));
      p.button.disabled = chosen || (!owned && p.price > save.coins);
      p.button.setAttribute('aria-label', chosen ? `${p.name} is selected` : owned ? `Select ${p.name}` : `Unlock ${p.name} for ${p.price} coins`);
      p.face.setAttribute('aria-label', owned ? `Select ${p.name}` : `Look at ${p.name}`);
    }
    this.refreshCustomise();
  }

  private refreshCustomise(): void {
    const style = styleOf(this.save);
    const press = (button: HTMLButtonElement, on: boolean) => button.setAttribute('aria-pressed', String(on));
    for (const [id, b] of this.custTabs) press(b, this.custTab === id);
    for (const [id, p] of this.custPanels) p.hidden = this.custTab !== id;
    for (const { button, id } of this.paintButtons) press(button, style.paint === id);
    for (const { button, id } of this.finishButtons) { press(button, style.finish === id); button.disabled = style.paint === 'stock'; }
    this.finishNote.textContent = style.paint === 'stock' ? 'Pick a paint colour to use a finish.' : `${PAINTS.find((p) => p.id === style.paint)!.name}, ${FINISHES.find((f) => f.id === style.finish)!.name.toLowerCase()}.`;
    for (const { button, id, preview } of this.decalButtons) {
      press(button, style.decal === id);
      if (id === 'custom') {
        const pen = preview.getContext('2d')!;
        pen.clearRect(0, 0, preview.width, preview.height);
        if (style.drawing) drawStrokes(pen, preview.width, preview.height, style.drawing.strokes);
        else { pen.strokeStyle = '#a9a89f'; pen.lineWidth = 2; pen.setLineDash([5, 4]); pen.strokeRect(6, 7, preview.width - 12, preview.height - 14); pen.setLineDash([]); }
      }
    }
    for (const { button, id, preview } of this.wheelButtons) { press(button, style.wheel === id); wheelPreview(preview, id, style.tyre); }
    for (const { button, id, preview } of this.tyreButtons) { press(button, style.tyre === id); wheelPreview(preview, style.wheel, id); }
    for (const { button, id } of this.bumperButtons) press(button, style.bumper === id);
    for (const { button, id } of this.spoilerButtons) press(button, style.spoiler === id);
    this.showPedals(this.save.pedals);
  }
}
