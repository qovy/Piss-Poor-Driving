import Phaser from 'phaser';
import { PPM, px } from '../render/units';
import { TUNING, cloneTuning, type CarId, type GizmoId, type MapId } from '../config/tuning';
import { defaultStyle, type CarStyle } from '../config/customise';
import { buyCrate, fit, openCrate } from '../game/Crates';
import { applyTwist, dareBest, dareFor, dayOf, loan, noteDare, prizesFor, type Dare } from '../game/Daily';
import { applyGizmos, levelOf, type GizmoLevels } from '../game/Gizmos';
import { Trail } from '../game/Trail';
import { collect, tell, waiting, type Tally } from '../game/Trophies';
import { applyLoadout, buyBoost, buyUpgrade, chooseCar, chooseMap, currentUpgrades, policeTuning } from '../game/Upgrades';
import { Jobs, type JobKind } from '../game/Jobs';
import { medalPay, medalsFor } from '../game/Medals';
import { Simulation } from '../game/Simulation';
import { InputControls } from '../input/Controls';
import { CarView } from '../render/CarView';
import { DamageView } from '../render/DamageView';
import { Dust } from '../render/Dust';
import { FollowCamera } from '../render/FollowCamera';
import { ForegroundView } from '../render/ForegroundView';
import { GhostView } from '../render/GhostView';
import { GizmoView } from '../render/GizmoView';
import { HazardView } from '../render/HazardView';
import { NightView } from '../render/NightView';
import { PoliceView } from '../render/PoliceView';
import { PickupView } from '../render/PickupView';
import { TerrainView } from '../render/TerrainView';
import { SaveStore, boostsOf, browserStorage, fittedOf, gizmosOf, styleOf, type BoostLevels, type UpgradeLevels } from '../save/SaveStore';
import { preloadPlayCar } from '../render/carArt';
import { dress } from '../render/driverLook';
import { dropOtherMaps, loadPictures, pictureUrl, picturesFor } from '../render/pictures';
import { THEMES } from '../render/themes';
import type { BackdropScene } from './BackdropScene';
import type { StuntKind } from '../game/Stunts';
import { randomSeed } from '../terrain/noise';
import { DebugPanel } from '../ui/DebugPanel';
import { GameOver } from '../ui/GameOver';
import { Garage, type Mode } from '../ui/Garage';
import { Hud, type Mark } from '../ui/Hud';
import { el } from '../ui/dom';
import { MAP_INFO, MEDALS, MEDAL_NAMES, PRIZE_NAMES, TWIST_INFO, nextUnlock } from '../ui/names';
import { PauseMenu } from '../ui/PauseMenu';
import { Loading } from '../ui/Loading';
import { updateReady } from '../pwa/updates';
import { Pedals } from '../ui/Pedals';
import { SoundSwitch } from '../ui/SoundButton';
import { Sound } from '../audio/Sound';
import { DriveSounds } from '../audio/DriveSounds';

/** The tuning panel is for development and playtest builds: add ?debug to the address. */
const SHOW_TUNING = import.meta.env.DEV || import.meta.env.VITE_PLAYTEST === '1' || new URLSearchParams(location.search).has('debug');

/** People who asked for less motion get no camera shake. */
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;

const RESUME = 'piss-poor-driving.resume';
/** Reloading for an update mid-game must land back on the road, not in the garage. */
function leaveResume(mode: Mode): void { try { sessionStorage.setItem(RESUME, mode); } catch { /* Storage is blocked: the garage it is. */ } }
function takeResume(): string | null {
  try { const on = sessionStorage.getItem(RESUME); sessionStorage.removeItem(RESUME); return on; } catch { return null; }
}

const STUNT_JOBS: Partial<Record<StuntKind, JobKind>> = { flip: 'flips', air: 'air', perfect: 'perfect', wheelie: 'wheelie', close: 'close', cop: 'cops', escape: 'escapes' };
const STUNT_TALLY: Partial<Record<StuntKind, Tally>> = { flip: 'flips', air: 'air', perfect: 'perfect', wheelie: 'wheelie', close: 'close', cop: 'cops', escape: 'escapes', loop: 'loops' };

/** What is being driven, and where. The player's own, or what the dare lends them. */
interface Ride { car: CarId; map: MapId; levels: UpgradeLevels; boosts: BoostLevels; style: CarStyle; gizmos: GizmoLevels; dare: Dare | null }
/** The furthest run so far on one road, to race against. */
interface Rival { seed: number; car: CarId; map: MapId; far: number; trail: Trail }

/** Connects input, simulation, drawing and UI for a run. Holds no rules itself. */
export class DriveScene extends Phaser.Scene {
  sim!: Simulation;
  private carView!: CarView;
  private foreground!: ForegroundView;
  private dust!: Dust;
  private damage!: DamageView;
  private backdrop!: BackdropScene;
  private pickupView!: PickupView;
  private policeView: PoliceView | null = null;
  private terrainView!: TerrainView;
  private hazardView!: HazardView;
  private follow!: FollowCamera;
  private controls!: InputControls;
  private pedals!: Pedals;
  private hud!: Hud;
  private loading!: Loading;
  private pause!: PauseMenu;
  /** False while a map's pictures load; nothing moves until then. */
  private ready = false;
  /** Set when a run was asked for, so the garage closes once the road is ready. */
  private leaving = false;
  /** What this run, and the next, is for. */
  private mode: Mode = 'drive';
  private ride!: Ride;
  private rival: Rival | null = null;
  private trail = new Trail(TUNING.ghost);
  /** When the car set off, in the simulation's time, or -1. */
  private setOff = -1;
  private ghost: GhostView | null = null;
  private night: NightView | null = null;
  private gizmoView!: GizmoView;
  /** Trophies there were to collect when the run began. */
  private trophies = 0;
  private photographed = false;
  private readonly save = new SaveStore(browserStorage(), TUNING.upgrades.maxLevel, TUNING.boosts.maxLevel);
  /** Base tuning plus bought upgrades. This is what the car actually uses. */
  private readonly tuned = cloneTuning();
  /** The same for the police car. */
  private readonly policeTuned = cloneTuning();
  private readonly speaker = new Sound(TUNING.sound, this.save.data.sound);
  private sounds!: DriveSounds;
  private garage!: Garage;
  private bestBefore = 0;
  private readonly jobs = new Jobs(this.save.data.jobs, TUNING.jobs);
  /** Coins from jobs and medals this run. */
  private bonuses = 0;
  private medals = 0;
  private canCount = 0;
  private travelled = 0;
  private over!: GameOver;
  private wasNitro = false;
  private crashedFor = 0;
  private readonly chassisPose = { x: 0, y: 0, angle: 0 };

  private get chasing(): boolean { return this.mode === 'chase'; }
  /** The best distance at what is being played. */
  private get record(): number { const { dare } = this.ride; return dare ? dareBest(this.save.data.dare, dare.day) : this.save.best(this.chasing); }

  constructor() { super({ key: 'drive', active: true }); }

  create(): void {
    this.backdrop = this.scene.get('backdrop') as BackdropScene;
    const ui = document.getElementById('ui')!;
    ui.style.setProperty('--coin', `url("${pictureUrl('coin')}")`);
    ui.style.setProperty('--garage', `url("${pictureUrl('garage')}")`);
    ui.style.setProperty('--dial', `url("${pictureUrl('dial')}")`);
    ui.style.setProperty('--logo', `url("${pictureUrl('logo')}")`);
    this.controls = new InputControls(window);
    this.hud = new Hud(ui, () => this.setPaused(true), (down) => { this.controls.touch.nitro = down; }, (down) => { this.controls.touch.jump = down; });
    this.pedals = new Pedals(ui, this.controls);
    this.over = new GameOver(ui, () => this.restart(false), () => this.restart(true), (goal) => { visit(); this.garage.offer(goal.tab, goal.id); }, pictureUrl);
    const { data } = this.save;
    /** Saves straight away whenever a purchase or choice went through. */
    let purse = 0;
    const keep = (done: boolean) => { if (done) this.save.write(); if (data.coins < purse) this.speaker.play('buy', 0.6); return done; };
    const soundSwitch = new SoundSwitch(data.sound, (on) => { this.speaker.enabled = data.sound = on; this.save.write(); });
    // Before the button's own action, so that a purchase can be told from a look around.
    ui.addEventListener('click', (e) => {
      purse = data.coins;
      if (e.target instanceof Element && e.target.closest('button:not(.pedal)')) this.speaker.play('click', 0.35);
    }, true);
    this.garage = new Garage(ui, data, TUNING, {
      buyUpgrade: (id) => keep(buyUpgrade(data, id, TUNING.upgrades)),
      buyBoost: (id) => keep(buyBoost(data, id, TUNING.boosts)),
      chooseCar: (id) => keep(chooseCar(data, id)),
      chooseMap: (id) => keep(chooseMap(data, id)),
      changeLook: () => this.save.write(),
      changeStyle: (car, style) => { data.custom[car] = style; this.save.write(); },
      changePedals: (pedals) => { data.pedals = pedals; this.pedals.applyStyle(pedals); this.save.write(); },
      buyCrate: (id) => keep(buyCrate(data, id)),
      openCrate: (id) => { const finds = openCrate(data, id); if (finds.length) tell(data.trophies, 'crates', 1); keep(finds.length > 0); return finds; },
      fit: (id) => keep(fit(data, id)),
      collect: (id) => { const paid = collect(data, id) > 0; if (paid) this.speaker.play('job', 0.5); return keep(paid); },
      play: (sound, gain = 1, pitch = 1) => this.speaker.play(sound, 0.5 * gain, pitch),
      drive: (mode) => { this.mode = mode; this.restart(false); },
      picture: pictureUrl,
      soundSwitch,
    });
    const visit = () => { this.retire(); this.over.hide(); this.pause.hide(); this.hud.show(false); this.pedals.show(false); this.jobs.begin(); this.garage.open(); };
    const button = el('button', 'big', 'Garage', this.over.buttons);
    button.type = 'button';
    button.addEventListener('click', visit);
    this.pause = new PauseMenu(ui, { resume: () => this.setPaused(false), restart: () => this.restart(false), garage: visit, soundSwitch });
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      if (e.code === 'KeyM') { soundSwitch.toggle(); return; }
      if (e.code === 'Escape' && this.garage.visible) { this.garage.back(); return; }
      if (e.code === 'Escape' || e.code === 'KeyP') { this.setPaused(!this.pause.visible); return; }
      const confirm = (this.over.visible || this.garage.visible) && !this.garage.busy && !(e.target instanceof HTMLButtonElement) && (e.code === 'Enter' || e.code === 'Space');
      if (e.code === 'KeyR' && this.garage.busy) return;
      if (e.code === 'KeyR' || confirm) { e.preventDefault(); if (this.garage.visible) this.mode = this.garage.mode; this.restart(false); }
    });
    if (SHOW_TUNING) new DebugPanel(ui, TUNING, {
      changed: () => { this.equip(); if (this.ready) this.sim.applyTuning(); },
      restart: (same) => this.restart(same),
    });
    // Never lose coins to a closed tab.
    window.addEventListener('pagehide', () => this.save.write());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.save.write(); });
    this.loading = new Loading(ui);
    const query = new URLSearchParams(location.search), resume = takeResume();
    this.mode = resume === 'chase' || (!resume && query.has('chase')) ? 'chase' : resume === 'dare' || (!resume && query.has('dare')) ? 'dare' : 'drive';
    this.start(this.firstSeed());
    // The game opens in the garage. ?play goes straight to the road, and ?chase with it brings the police.
    if (!query.has('play') && !resume) visit();
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.ready && this.sim.fuel.started) this.setPaused(true); });
  }

  private setPaused(on: boolean): void {
    if (!on) this.pause.hide();
    else if (this.ready && this.sim.state === 'driving' && !this.garage.visible) this.pause.show(`${Math.floor(this.sim.distance).toLocaleString('en')} m and ${this.sim.coins.toLocaleString('en')} coins so far`, this.jobs.views);
  }

  /** Leaving a run early still counts the distance. */
  private retire(): void {
    if (!this.ready || this.garage.visible) return;
    if (this.sim.state === 'driving') { this.finish(); tell(this.save.data.trophies, 'metres', Math.max(0, this.sim.distance - this.travelled)); }
    this.save.write();
  }

  /** Notes how far the run got, and keeps it to race against if it is the furthest on this road. */
  private finish(): void {
    const { ride, sim } = this;
    if (ride.dare) this.prizes(); else this.save.recordDistance(sim.distance, this.chasing);
    if (!sim.fuel.started || (this.rival && this.rival.trail !== this.trail && this.sameRoad(this.rival) && this.rival.far >= sim.distance)) return;
    this.rival = { seed: sim.seed, car: ride.car, map: ride.map, far: sim.distance, trail: this.trail };
    if (ride.dare) this.save.keepGhost(ride.dare.day, this.trail.points);
  }
  private sameRoad(r: Rival): boolean { return r.seed === this.sim.seed && r.car === this.ride.car && r.map === this.ride.map; }

  /** Prizes of the dare, paid as soon as they are reached. */
  private prizes(): void {
    const { dare } = this.ride, { data } = this.save;
    if (!dare) return;
    for (const { index, pay } of noteDare(data.dare, dare.day, this.sim.distance, TUNING.dare)) {
      if (index === TUNING.dare.at.length - 1) data.crates.lost = (data.crates.lost ?? 0) + 1;
      this.reward(PRIZE_NAMES[index]!, pay);
    }
  }

  /** ?seed=123 in the address replays a particular road. */
  private firstSeed(): number {
    const s = new URLSearchParams(location.search).get('seed');
    return s !== null && Number.isFinite(Number(s)) ? Number(s) : randomSeed();
  }

  private equip(): void {
    const { car, map, levels, dare, gizmos } = this.ride;
    applyLoadout(TUNING, levels, this.tuned, car, map);
    policeTuning(TUNING, this.tuned, this.policeTuned, map);
    applyGizmos(gizmos, this.tuned);
    if (dare) applyTwist(dare.twist, this.tuned, TUNING.dare);
    this.pedals.applyStyle(this.save.data.pedals);
  }

  /** The player's own car and road, or today's borrowed ones. */
  private choose(): Ride {
    const { data } = this.save, gadgets = (car: CarId): GizmoLevels => Object.fromEntries(fittedOf(data, car).map((id) => [id, levelOf(gizmosOf(data, car)[id] ?? 0)]));
    if (this.mode !== 'dare') return { car: data.car, map: data.map, levels: currentUpgrades(data), boosts: boostsOf(data), style: styleOf(data), gizmos: gadgets(data.car), dare: null };
    const dare = dareFor(dayOf(new Date()));
    return { car: dare.car, map: dare.map, ...loan(dare, TUNING.dare), style: defaultStyle(), gizmos: gadgets(dare.car), dare };
  }

  /** Starts at once if the pictures are already here, or as soon as they are. */
  private start(seed: number): void {
    this.ride = this.choose();
    const { car, map, style, dare } = this.ride;
    if (dare) seed = dare.seed;
    const names = picturesFor(car, map, this.save.data.look, this.chasing, Object.keys(this.ride.gizmos) as GizmoId[]);
    this.ready = false;
    const go = () => {
      if (names.every((n) => this.textures.exists(n))) { this.begin(seed); return; }
      this.loading.show(MAP_INFO[map][0], pictureUrl(`card-${map}`));
      loadPictures(this.textures, names).then(() => this.begin(seed), () => this.loading.failed(() => this.start(seed)));
    };
    // Paint masks come alongside the pictures; if one will not load, the car simply keeps its stock paint.
    preloadPlayCar(car, style).then(go, go);
  }

  private begin(seed: number): void {
    this.loading.hide();
    this.equip();
    const { look } = this.save.data, { car, map: theme, style, boosts, gizmos, dare } = this.ride;
    dress(this.textures, look);
    this.pedals.fit(car);
    this.sim = new Simulation(this.tuned, seed, boosts, this.chasing ? this.policeTuned : null, gizmos);
    const groundAt = (x: number) => this.sim.terrain.surfaceAt(x);
    this.backdrop.setTheme(theme);
    dropOtherMaps(this.textures, theme);
    this.terrainView = new TerrainView(this, theme, seed, this.record, this.sim.terrain);
    this.hazardView = new HazardView(this, this.sim.hazards, theme, this.tuned.world.gravity);
    this.sim.chunks.listen(this.terrainView);
    this.carView = new CarView(this, this.sim.car, this.tuned, car, { ...look }, groundAt, style);
    this.gizmoView = new GizmoView(this, this.sim.gizmos, this.sim.car, car, this.tuned);
    this.policeView = this.sim.police && new PoliceView(this, this.sim.police, this.policeTuned, groundAt, CALM);
    this.dust = new Dust(this, this.sim.car, this.tuned.wheels.radius, THEMES[theme].dust);
    this.damage = new DamageView(this, this.sim.car, this.tuned);
    this.foreground = new ForegroundView(this, theme, seed, groundAt);
    this.pickupView = new PickupView(this, this.sim.pickups);
    this.sounds = new DriveSounds(this.speaker, this.sim, this.tuned, (strength) => this.damage.backfire(strength));
    this.night = dare?.twist === 'dark' ? new NightView(this, this.sim.car, TUNING.dare) : null;
    // The furthest run on this very road drives along.
    const kept = dare && !(this.rival && this.sameRoad(this.rival)) ? this.save.ghost(dare.day) : null;
    if (kept) this.rival = { seed, car, map: theme, far: this.record, trail: new Trail(TUNING.ghost, kept) };
    const racing = this.rival && this.sameRoad(this.rival) ? this.rival : null;
    this.ghost = racing && new GhostView(this, racing.trail, car, this.tuned);
    this.trail = new Trail(TUNING.ghost);
    this.setOff = -1;
    this.trophies = waiting(this.save.data).length;
    this.photographed = false;
    this.follow = new FollowCamera(this.cameras.main, TUNING.camera);
    this.bestBefore = this.record;
    this.hud.begin(this.bestBefore, this.sim.tuning.engine.topSpeed);
    if (dare) this.hud.tell(`${TWIST_INFO[dare.twist][0]}. ${TWIST_INFO[dare.twist][1]}`);
    else if (racing) this.hud.tell('Same road. Your best run is driving it too.');
    this.jobs.begin();
    this.bonuses = this.canCount = this.travelled = 0;
    this.medals = dare ? prizesFor(this.bestBefore, TUNING.dare) : medalsFor(this.save.best(), TUNING.medals);
    this.crashedFor = 0;
    this.over.hide();
    this.pause.hide();
    if (this.leaving) this.garage.hide();
    this.leaving = false;
    this.ready = true;
  }

  restart(sameRoad: boolean): void {
    if (!this.ready) return;
    this.retire();
    this.leaving = true;
    // Between runs is the one moment a new version can load unnoticed.
    if (updateReady()) { this.save.write(); leaveResume(this.mode); location.reload(); return; }
    const seed = sameRoad || !this.sim.fuel.started ? this.sim.seed : randomSeed();
    this.carView.destroy();
    this.gizmoView.destroy();
    this.ghost?.destroy();
    this.night?.destroy();
    this.policeView?.destroy();
    this.terrainView.destroy();
    this.pickupView.destroy();
    this.hazardView.destroy();
    this.dust.destroy();
    this.damage.destroy();
    this.foreground.destroy();
    this.start(seed);
  }

  override update(_time: number, delta: number): void {
    this.speaker.prepare();
    if (!this.ready || this.pause.visible || this.garage.visible) { this.speaker.quiet(); return; }
    if (updateReady() && !this.sim.fuel.started && !this.garage.visible) { leaveResume(this.mode); location.reload(); return; }
    const dt = delta / 1000;
    const { sim } = this;
    const alpha = sim.advance(dt, this.controls);
    this.carView.update(alpha);
    this.gizmoView.update(dt, alpha);
    this.night?.update(alpha);
    if (this.setOff < 0 && sim.fuel.started) this.setOff = sim.time;
    if (this.setOff >= 0 && sim.state === 'driving') this.trail.note(sim.time - this.setOff, { x: sim.car.position.x, y: sim.car.position.y, angle: sim.car.angle });
    this.ghost?.update(dt, this.setOff < 0 ? 0 : sim.time - this.setOff, sim.car.position.x);
    this.policeView?.update(dt, alpha);
    this.hazardView.update(alpha);
    const watched = sim.state === 'crashed' ? sim.car.driver.torso : sim.car.chassis;
    const p = watched.pose(alpha, this.chassisPose);
    if (!CALM) this.follow.jolt(sim.car.shock);
    this.follow.update(dt, {
      x: p.x, y: p.y, topSpeed: this.tuned.engine.topSpeed,
      speedX: sim.state === 'driving' ? sim.car.velocity.x : 0,
      groundAt: (x) => sim.terrain.surfaceAt(x),
      chased: sim.state !== 'crashed' && sim.police !== null && sim.police.gap < TUNING.chase.farBehind,
      rush: sim.nitroActive && !CALM,
    });
    this.damage.update(dt, alpha);
    if (sim.nitroActive && !this.wasNitro) { this.damage.launch(); if (!CALM) this.follow.jolt(TUNING.camera.rushJolt); }
    this.wasNitro = sim.nitroActive;
    if (sim.nitroActive) this.damage.nitro(dt, CALM);
    this.sounds.update(dt, this.controls);
    sim.car.shock = 0;
    this.dust.update(dt, sim.state === 'driving' && (this.controls.gas || this.controls.brake));
    const cam = this.cameras.main;
    cam.preRender();
    this.foreground.update(cam);
    this.backdrop.follow(dt, cam.worldView.centerX / PPM, -cam.worldView.centerY / PPM);
    this.pickupView.update(dt);
    this.pedals.show(sim.state === 'driving', !sim.fuel.started);
    this.react();
    this.work();
    this.hud.show(sim.state === 'driving');
    this.hud.update({
      distance: sim.distance, best: Math.max(this.bestBefore, Math.floor(sim.distance)),
      coins: this.save.data.coins, fuel: sim.fuel.share, fuelLow: sim.fuel.low,
      speed: sim.car.forwardSpeed, combo: sim.stunts.combo, comboLeft: sim.stunts.left / this.tuned.stunts.comboTime, nextCan: sim.pickups.nextCan(sim.car.position.x), mark: this.nextMark(),
    });
    this.hud.updatePolice(sim.police ? sim.police.gap : null, sim.police?.grip ?? 0);
    this.hud.updateNitro(sim.nitroLevel, sim.nitroCharge, sim.nitroActive);
    this.hud.updateJump(!!sim.gizmos.levels.boing, 1 - sim.gizmos.rest / this.tuned.gizmos.boingRest);
    this.hud.updateUndo(sim.gizmos.undos);

    if (sim.state !== 'driving') {
      this.crashedFor += dt;
      const wait = sim.state === 'crashed' ? TUNING.ragdoll.showTime : sim.state === 'busted' ? TUNING.chase.showTime : 0, best = this.record;
      if (!this.photographed && (sim.state !== 'crashed' || this.crashedFor > TUNING.camera.photoAfter)) this.photograph(p.x, p.y);
      if (this.crashedFor > wait && !this.over.visible && !this.garage.visible) {
        if (best > this.bestBefore && this.bestBefore > 0) this.speaker.play('record', 0.5);
        this.over.show({
          mode: this.mode, first: this.bestBefore === 0, trophies: waiting(this.save.data).slice(this.trophies).length, cause: sim.state, culprit: sim.culprit, distance: Math.floor(sim.distance), best,
          record: best > this.bestBefore && this.bestBefore > 0, found: sim.coins - sim.trickCoins, tricks: sim.trickCoins, bonuses: this.bonuses,
          combo: sim.bestCombo, jobs: this.jobs.views, goal: nextUnlock(this.save.data),
        });
      }
    }
  }

  /** Evidence for the report: the picture around the car, or around whoever was in it. */
  private photograph(x: number, y: number): void {
    this.photographed = true;
    const cam = this.cameras.main, h = Math.round(cam.height * 0.62), w = Math.round(Math.min(cam.width, h * 1.3)), view = cam.worldView;
    const at = (v: number, size: number, all: number) => Math.round(Math.max(0, Math.min(all - size, v - size / 2)));
    this.game.renderer.snapshotArea(at((px(x) - view.x) * cam.zoom, w, cam.width), at((px(-y) - view.y) * cam.zoom, h, cam.height), w, h, (img) => { if (img instanceof HTMLImageElement) this.over.evidence(img); });
  }

  /** What to drive for: the next medal, or the best run once every medal is won. The police are enough of a reason by themselves. */
  private nextMark(): Mark | null {
    if (this.chasing) return null;
    const { dare } = this.ride, { at } = dare ? TUNING.dare : TUNING.medals, next = at[this.medals];
    if (next !== undefined) return { at: next, from: at[this.medals - 1] ?? 0, kind: MEDALS[this.medals]!, name: `to ${dare ? PRIZE_NAMES[this.medals]!.toLowerCase() : MEDALS[this.medals]}` };
    return this.sim.distance < this.bestBefore ? { at: this.bestBefore, from: 0, kind: 'flag', name: 'to your best' } : null;
  }

  /** Jobs and medals that go by distance. */
  private work(): void {
    const { sim } = this;
    if (sim.state !== 'driving') return;
    if (sim.distance > this.travelled) { this.job('distance', sim.distance); this.job('total', sim.distance - this.travelled); tell(this.save.data.trophies, 'metres', sim.distance - this.travelled); this.travelled = sim.distance; }
    // Medals are for the open road. A chase keeps its own records.
    if (this.ride.dare) { this.prizes(); this.medals = prizesFor(Math.max(this.bestBefore, sim.distance), TUNING.dare); return; }
    if (this.chasing || medalsFor(sim.distance, TUNING.medals) <= this.medals) return;
    // Kept at once, so that a medal is never paid for twice.
    this.save.recordDistance(sim.distance);
    this.reward(MEDAL_NAMES[this.medals]!, medalPay(this.medals++, TUNING.medals, this.tuned.coins.value / TUNING.coins.value));
  }

  private job(kind: JobKind, amount: number): void { for (const done of this.jobs.note(kind, amount)) this.reward(done.text, done.pay); }

  private reward(words: string, coins: number): void {
    this.save.addCoins(coins);
    this.bonuses += coins;
    this.hud.reward(words, coins);
    this.speaker.play('job', 0.5);
    this.save.write();
  }

  /** Turns what happened in the simulation into money and pop-ups. */
  private react(): void {
    const tally = this.save.data.trophies;
    for (const e of this.sim.takeEvents()) {
      this.sounds.heard(e);
      if (e.type === 'pickup') { this.save.addCoins(e.pickup.value); this.hud.picked(e.pickup.kind); const coin = e.pickup.kind === 'coin'; tell(tally, coin ? 'coins' : 'cans', 1); if (coin) this.job('coins', 1); else this.job('cans', ++this.canCount); }
      if (e.type === 'stunt') { this.save.addCoins(e.stunt.coins); this.hud.bonus(e.stunt); const job = STUNT_JOBS[e.stunt.kind], told = STUNT_TALLY[e.stunt.kind]; if (told) tell(tally, told, e.stunt.amount); tell(tally, 'combo', e.stunt.combo); if (job) this.job(job, e.stunt.amount); this.job('combo', e.stunt.combo); }
      if (e.type === 'gadget') { if (e.gadget === 'spring') this.hazardView.used(this.sim.car.position.x); if (e.gadget === 'boost' && !CALM) this.follow.jolt(3); }
      if (e.type === 'egg') { this.save.addCoins(e.coins); this.hud.picked('coin'); }
      if (e.type === 'gizmo' && e.gizmo === 'undo') { tell(tally, 'undone', 1); this.hud.tell(this.sim.gizmos.undos ? `That never happened. ${this.sim.gizmos.undos} left.` : 'That never happened. The next one will.'); }
      if (e.type === 'end') { tell(tally, this.sim.state === 'crashed' ? 'wrecks' : this.sim.state === 'busted' ? 'busts' : 'stops', 1); this.finish(); this.save.write(); }
    }
  }
}
