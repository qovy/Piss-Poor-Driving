import type Phaser from 'phaser';
import type { HazardListener, Hazards, Piece } from '../physics/Hazards';
import type { Pose } from '../physics/TrackedBody';
import { THEMES, type ThemeId } from './themes';
import { ART_SCALE, px } from './units';

/** The size in metres that the rock pictures were drawn at. */
const ROCK_HEIGHT = 0.25;
const CHIPS = 9;
/** The loop pictures were drawn for this radius. */
const LOOP_RADIUS = 3.2;
/** How far below the road the pictures of springs and vents begin. */
const SPRING_LOW: Partial<Record<ThemeId, number>> = { rooftops: 0.4, seabed: 0.75, kitchen: 0.35, funfair: 0.55 };
const VENT_LOW: Partial<Record<ThemeId, number>> = { rooftops: 0.5, seabed: 0.5 };
const CALM = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

type Emitter = Phaser.GameObjects.Particles.ParticleEmitter;
interface Shown { piece: Piece; img?: Phaser.GameObjects.Image; rail?: Phaser.GameObjects.Image; more: Phaser.GameObjects.GameObject[] }

/** Bridges, seesaws, loops, springs and everything else built on the road. Follows the solid parts exactly. */
export class HazardView implements HazardListener {
  private readonly shown = new Map<Piece, Shown>();
  private readonly pose: Pose = { x: 0, y: 0, angle: 0 };
  private readonly chips: { crate?: Emitter; log?: Emitter; domino?: Emitter } = {};
  private gone = false;

  constructor(private readonly scene: Phaser.Scene, hazards: Hazards, private readonly theme: ThemeId, gravity: number) {
    const look = THEMES[theme].hazards;
    const burst = (key: string) => scene.add.particles(0, 0, key, {
      emitting: false, maxAliveParticles: 60, lifespan: { min: 600, max: 1200 }, scale: { min: 0.5 / ART_SCALE, max: 1.5 / ART_SCALE }, alpha: { start: 1, end: 0, ease: 'Expo.easeIn' },
      rotate: { min: 0, max: 360 }, speedX: { min: -120, max: 260 }, speedY: { min: -260, max: -40 }, gravityY: px(gravity),
    }).setDepth(12);
    if (look) { this.chips.crate = burst(look.crateChip); this.chips.log = burst(look.logChip); }
    if (THEMES[theme].gadgets?.includes('domino')) this.chips.domino = burst('chip-ivory');
    hazards.listen(this);
  }

  pieceAdded(piece: Piece): void {
    if (this.gone || piece.width === 0) return;
    const look = THEMES[this.theme].hazards, shown: Shown = { piece, more: [] };
    const add = (key: string, depth: number, scale = 1) => this.scene.add.image(0, 0, key).setScale(scale / ART_SCALE).setDepth(depth);
    /** Stands so that the road is `low` metres above the bottom of the picture. */
    const sunk = (key: string, low: number) => { const i = add(key, 5.2); return i.setOrigin(0.5, 1 - low / (i.height / ART_SCALE / px(1))); };
    switch (piece.kind) {
      case 'seesaw': shown.img = add('seesaw', 5.6); break;
      case 'seesaw-foot': shown.img = add('seesaw-foot', 5.5).setOrigin(0.5, 0.9); break;
      case 'domino': shown.img = add('domino', 7.2); break;
      case 'loop': {
        const size = piece.width / 2 / LOOP_RADIUS;
        shown.img = add('loop-back', 5.4, size);
        shown.rail = add('loop-front', 15, size);
        break;
      }
      case 'spring': shown.img = sunk(`spring-${this.theme}`, SPRING_LOW[this.theme]!); break;
      case 'vent': shown.img = sunk(`vent-${this.theme}`, VENT_LOW[this.theme]!); shown.more.push(this.rising(piece)); break;
      case 'boost': shown.more.push(...this.belt(piece)); break;
      case 'current': shown.more.push(this.stream(piece)); break;
      default: if (look) switch (piece.kind) {
        case 'plank': shown.img = add(look.plank, 5.6); shown.rail = add(look.rail, 5.5).setOrigin(0.5, 0.94); break;
        case 'log': shown.img = add(look.log, 7.2, piece.width / 0.54); break;
        case 'crate': shown.img = add(look.crate, 7.2, piece.width / 0.7); break;
        case 'rock': shown.img = add(look.rock, 5.4, piece.height / ROCK_HEIGHT).setOrigin(0.5, 0.715).setFlipX(piece.index % 2 === 1); break;
      }
    }
    this.shown.set(piece, shown);
    this.place(shown, 1);
  }

  /** Air out of a roof fan, or bubbles out of the seabed. */
  private rising(p: Piece): Emitter {
    const { x, y } = p.tracked.body.getPosition(), wet = this.theme === 'seabed', half = px(p.width / 2);
    return this.scene.add.particles(px(x), px(-y), wet ? 'bubble' : 'puff', {
      x: { min: -half, max: half }, y: { min: -20, max: 0 }, frequency: wet ? 45 : 70, lifespan: { min: 700, max: 1300 }, maxAliveParticles: 34,
      speedY: { min: -px(5.5), max: -px(3) }, speedX: { min: -12, max: 12 }, tint: wet ? 0xffffff : 0xd8d0ff,
      scale: wet ? { min: 0.12, max: 0.5 } : { start: 0.5, end: 1.5 }, alpha: { start: wet ? 0.9 : 0.34, end: 0 },
    }).setDepth(11.8);
  }

  /** A belt of lit arrows, with a glow running along it. */
  private belt(p: Piece): Phaser.GameObjects.GameObject[] {
    const { x, y } = p.tracked.body.getPosition(), left = x - p.width / 2, tiles = Math.round(p.width / 2);
    const parts: Phaser.GameObjects.GameObject[] = Array.from({ length: tiles }, (_, i) => this.scene.add.image(px(left + 1 + i * 2), px(-y), 'boost').setOrigin(0.5, 0.6).setScale(1 / ART_SCALE).setDepth(5.2));
    const glow = this.scene.add.image(px(left + 0.6), px(-y), 'glow').setTint(0xffc24a).setBlendMode('ADD').setScale(1.6, 0.5).setDepth(5.3).setAlpha(0.7);
    if (!CALM) this.scene.tweens.add({ targets: glow, x: px(left + p.width - 0.6), duration: 620, repeat: -1 });
    return [...parts, glow];
  }

  /** Streaks and bubbles being carried along. */
  private stream(p: Piece): Emitter {
    const { x, y } = p.tracked.body.getPosition(), half = px(p.width / 2);
    return this.scene.add.particles(px(x), px(-y), 'streak', {
      x: { min: -half, max: half - px(3) }, y: { min: -px(3.4), max: -px(0.2) }, frequency: 38, lifespan: 900, maxAliveParticles: 30,
      speedX: { min: px(4), max: px(7) }, scaleX: { min: 0.6, max: 1.5 }, scaleY: { min: 0.5, max: 1 }, alpha: { values: [0, 0.5, 0] },
    }).setDepth(11.8);
  }

  /** The car has just used one of these. */
  used(x: number): void {
    for (const s of this.shown.values()) {
      if (s.piece.kind !== 'spring' || !s.img || Math.abs(s.piece.tracked.body.getPosition().x - x) > 3) continue;
      this.scene.tweens.killTweensOf(s.img);
      s.img.setScale(1 / ART_SCALE);
      this.scene.tweens.add({ targets: s.img, scaleY: { from: 1.9 / ART_SCALE, to: 1 / ART_SCALE }, scaleX: { from: 0.86 / ART_SCALE, to: 1 / ART_SCALE }, duration: 700, ease: 'Elastic.easeOut' });
    }
  }

  pieceRemoved(piece: Piece, smashed: boolean): void {
    const s = this.shown.get(piece);
    if (!s) return;
    if (smashed && s.img) this.chips[piece.kind === 'crate' || piece.kind === 'domino' ? piece.kind : 'log']?.emitParticleAt(s.img.x, s.img.y, CHIPS);
    this.remove(s);
    this.shown.delete(piece);
  }

  private remove(s: Shown): void {
    for (const o of [s.img, s.rail, ...s.more]) if (o) { this.scene.tweens.killTweensOf(o); o.destroy(); }
  }

  private place({ piece, img, rail }: Shown, alpha: number): void {
    const p = piece.tracked.pose(alpha, this.pose);
    img?.setPosition(px(p.x), px(-p.y)).setRotation(-p.angle);
    // The far edge of a deck sits a little higher on screen.
    rail?.setPosition(px(p.x), px(-p.y - (piece.kind === 'plank' ? 0.24 : 0))).setRotation(-p.angle);
  }

  update(alpha: number): void { for (const s of this.shown.values()) if (s.piece.tracked.body.isDynamic()) this.place(s, alpha); }

  destroy(): void {
    this.gone = true;
    for (const s of this.shown.values()) this.remove(s);
    this.shown.clear();
    for (const c of Object.values(this.chips)) c?.destroy();
  }
}
