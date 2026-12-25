import Phaser from 'phaser';
import { TUNING } from '../config/tuning';
import { Simulation } from '../game/Simulation';
import { InputControls } from '../input/Controls';
import { CarView } from '../render/CarView';
import { FollowCamera } from '../render/FollowCamera';
import { PickupView } from '../render/PickupView';
import { TerrainView } from '../render/TerrainView';
import { SaveStore, browserStorage } from '../save/SaveStore';
import { randomSeed } from '../terrain/noise';
import { DebugPanel } from '../ui/DebugPanel';
import { Hud } from '../ui/Hud';
import { Pedals } from '../ui/Pedals';
import { el } from '../ui/dom';

/** Connects input, simulation, drawing and UI for a run. Holds no rules itself. */
export class DriveScene extends Phaser.Scene {
  sim!: Simulation;
  private carView!: CarView;
  private pickupView!: PickupView;
  private terrainView!: TerrainView;
  private follow!: FollowCamera;
  private controls!: InputControls;
  private pedals!: Pedals;
  private hud!: Hud;
  private readonly save = new SaveStore(browserStorage(), 8);
  private bestBefore = 0;
  private notice!: HTMLElement;
  private noticeText!: HTMLElement;
  private crashedFor = 0;
  private readonly chassisPose = { x: 0, y: 0, angle: 0 };

  constructor() { super('drive'); }

  create(): void {
    const ui = document.getElementById('ui')!;
    this.controls = new InputControls(window);
    this.hud = new Hud(ui);
    this.pedals = new Pedals(ui, this.controls);
    this.notice = el('div', 'notice', '', ui);
    this.noticeText = el('b', '', '', this.notice);
    el('span', '', 'Tap or press R to go again', this.notice);
    this.notice.addEventListener('pointerdown', () => { if (this.crashedFor > 0.3) this.restart(false); });
    window.addEventListener('keydown', (e) => { if (e.code === 'KeyR' && !e.repeat) this.restart(false); });
    new DebugPanel(ui, TUNING, {
      changed: () => this.sim.applyTuning(),
      restart: (same) => this.restart(same),
    });
    // Never lose coins to a closed tab.
    window.addEventListener('pagehide', () => this.save.write());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.save.write(); });
    this.start(this.firstSeed());
  }

  /** ?seed=123 in the address replays a particular road. */
  private firstSeed(): number {
    const s = new URLSearchParams(location.search).get('seed');
    return s !== null && Number.isFinite(Number(s)) ? Number(s) : randomSeed();
  }

  private start(seed: number): void {
    this.sim = new Simulation(TUNING, seed);
    this.terrainView = new TerrainView(this);
    this.sim.chunks.listen(this.terrainView);
    this.carView = new CarView(this, this.sim.car, TUNING);
    this.pickupView = new PickupView(this, this.sim.pickups);
    this.follow = new FollowCamera(this.cameras.main, TUNING.camera);
    this.bestBefore = this.save.data.best;
    this.hud.clearBonuses();
    this.crashedFor = 0;
    this.notice.hidden = true;
  }

  restart(sameRoad: boolean): void {
    const seed = sameRoad ? this.sim.seed : randomSeed();
    this.carView.destroy();
    this.terrainView.destroy();
    this.pickupView.destroy();
    this.start(seed);
  }

  override update(_time: number, delta: number): void {
    const dt = delta / 1000;
    const { sim } = this;
    const alpha = sim.advance(dt, this.controls);
    this.carView.update(alpha);
    const watched = sim.state === 'crashed' ? sim.car.driver.torso : sim.car.chassis;
    const p = watched.pose(alpha, this.chassisPose);
    this.follow.update(dt, {
      x: p.x, y: p.y, topSpeed: TUNING.engine.topSpeed,
      speedX: sim.state === 'driving' ? sim.car.velocity.x : 0,
      groundAt: (x) => sim.terrain.heightAt(x),
    });
    const c = sim.car.position;
    this.pickupView.update(dt, c.x, c.y);
    this.pedals.show(sim.state === 'driving');
    this.react();
    this.hud.show(sim.state === 'driving');
    this.hud.showHint(!sim.fuel.started && sim.state === 'driving');
    this.hud.update({
      distance: sim.distance, best: Math.max(this.bestBefore, Math.floor(sim.distance)),
      coins: this.save.data.coins, fuel: sim.fuel.share, fuelLow: sim.fuel.low,
    });

    if (sim.state !== 'driving') {
      this.crashedFor += dt;
      if (this.crashedFor > 1.6 && this.notice.hidden) {
        this.noticeText.textContent = sim.state === 'crashed' ? `Crashed at ${Math.floor(sim.distance)} m` : `Out of fuel at ${Math.floor(sim.distance)} m`;
        this.notice.hidden = false;
      }
    }
  }

  /** Turns what happened in the simulation into money and pop-ups. */
  private react(): void {
    for (const e of this.sim.takeEvents()) {
      if (e.type === 'pickup') this.save.addCoins(e.pickup.value);
      if (e.type === 'stunt') { this.save.addCoins(e.stunt.coins); this.hud.bonus(e.stunt); }
      if (e.type === 'end') { this.save.recordDistance(this.sim.distance); this.save.write(); }
    }
  }
}
