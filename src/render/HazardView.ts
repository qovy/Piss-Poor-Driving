import type Phaser from 'phaser';
import type { HazardListener, Hazards, Piece } from '../physics/Hazards';
import type { Pose } from '../physics/TrackedBody';
import { THEMES, type ThemeId } from './themes';
import { ART_SCALE, px } from './units';

/** The size in metres that the rock pictures were drawn at. */
const ROCK_HEIGHT = 0.25;
const CHIPS = 9;

interface Shown { piece: Piece; img: Phaser.GameObjects.Image; rail?: Phaser.GameObjects.Image }

/** Bridges, seesaws, rolling things and rocks. Follows the solid parts exactly. */
export class HazardView implements HazardListener {
  private readonly shown = new Map<Piece, Shown>();
  private readonly pose: Pose = { x: 0, y: 0, angle: 0 };
  private readonly chips: Record<'crate' | 'log', Phaser.GameObjects.Particles.ParticleEmitter>;
  private gone = false;

  constructor(private readonly scene: Phaser.Scene, hazards: Hazards, private readonly theme: ThemeId, gravity: number) {
    const look = THEMES[theme].hazards;
    const burst = (key: string) => scene.add.particles(0, 0, key, {
      emitting: false, maxAliveParticles: 60, lifespan: { min: 600, max: 1200 }, scale: { min: 0.5 / ART_SCALE, max: 1.5 / ART_SCALE }, alpha: { start: 1, end: 0, ease: 'Expo.easeIn' },
      rotate: { min: 0, max: 360 }, speedX: { min: -120, max: 260 }, speedY: { min: -260, max: -40 }, gravityY: px(gravity),
    }).setDepth(12);
    this.chips = { crate: burst(look.crateChip), log: burst(look.logChip) };
    hazards.listen(this);
  }

  pieceAdded(piece: Piece): void {
    if (this.gone || piece.width === 0) return;
    const look = THEMES[this.theme].hazards;
    const add = (key: string, depth: number, scale = 1) => this.scene.add.image(0, 0, key).setScale(scale / ART_SCALE).setDepth(depth);
    const shown: Shown = { piece, img: (() => {
      switch (piece.kind) {
        case 'plank': return add(look.plank, 5.6);
        case 'seesaw': return add('seesaw', 5.6);
        case 'seesaw-foot': return add('seesaw-foot', 5.5).setOrigin(0.5, 0.9);
        case 'log': return add(look.log, 7.2, piece.width / 0.54);
        case 'crate': return add(look.crate, 7.2, piece.width / 0.7);
        case 'rock': return add(look.rock, 5.4, piece.height / ROCK_HEIGHT).setOrigin(0.5, 0.715).setFlipX(piece.index % 2 === 1);
      }
    })() };
    if (piece.kind === 'plank') shown.rail = add(look.rail, 5.5).setOrigin(0.5, 0.94);
    this.shown.set(piece, shown);
    this.place(shown, 1);
  }

  pieceRemoved(piece: Piece, smashed: boolean): void {
    const s = this.shown.get(piece);
    if (!s) return;
    if (smashed) this.chips[piece.kind === 'crate' ? 'crate' : 'log'].emitParticleAt(s.img.x, s.img.y, CHIPS);
    s.img.destroy(); s.rail?.destroy();
    this.shown.delete(piece);
  }

  private place({ piece, img, rail }: Shown, alpha: number): void {
    const p = piece.tracked.pose(alpha, this.pose);
    img.setPosition(px(p.x), px(-p.y)).setRotation(-p.angle);
    // The far edge of the deck sits a little higher on screen.
    rail?.setPosition(px(p.x), px(-p.y - 0.24)).setRotation(-p.angle);
  }

  update(alpha: number): void { for (const s of this.shown.values()) if (s.piece.tracked.body.isDynamic()) this.place(s, alpha); }

  destroy(): void {
    this.gone = true;
    for (const s of this.shown.values()) { s.img.destroy(); s.rail?.destroy(); }
    this.shown.clear();
    this.chips.crate.destroy(); this.chips.log.destroy();
  }
}
