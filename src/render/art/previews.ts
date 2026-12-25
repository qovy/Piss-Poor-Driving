import { CAR_ART, drawDriver, type Sheet } from './carArt';
import { gradient, type Pen } from './bake';
import { applyLoadout } from '../../game/Upgrades';
import { noUpgrades } from '../../save/SaveStore';
import { DEFAULT_TUNING, cloneTuning, type CarId, type MapId } from '../../config/tuning';
import { INK, LINE } from './palette';
import { LAYER_H, LAYER_W, THEMES } from './themes';

const W = 360, H = 200;

function canvas(): [HTMLCanvasElement, Pen] {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const pen = c.getContext('2d')!;
  pen.lineJoin = pen.lineCap = 'round';
  return [c, pen];
}

/** The whole car in one go, driver included, around the chassis middle. */
export function drawParkedCar(pen: Pen, id: CarId): void {
  const parts = new Map<string, (p: Pen) => void>();
  const sheet: Sheet = (key, _w, _h, draw) => { parts.set(key, draw); };
  CAR_ART[id].draw(sheet);
  drawDriver(sheet);
  const { wheels: w, driver: d } = applyLoadout(DEFAULT_TUNING, noUpgrades(), cloneTuning(), id);
  const show = (key: string, x: number, y: number) => { pen.save(); pen.translate(x, -y); pen.strokeStyle = INK; pen.lineWidth = LINE; parts.get(key)!(pen); pen.restore(); };
  show('back', 0, 0);
  show('torso', d.seatX, d.seatY + d.torsoLength / 2);
  show('head', d.seatX, d.seatY + d.torsoLength + d.neckLength);
  show('helmet', d.seatX, d.seatY + d.torsoLength + d.neckLength);
  show('rear', w.rearX, w.y); show('front', w.frontX, w.y);
  show('body', 0, 0);
}

export function carPreview(id: CarId): HTMLCanvasElement {
  const [c, pen] = canvas();
  const { wheels: w } = applyLoadout(DEFAULT_TUNING, noUpgrades(), cloneTuning(), id);
  const size = id === 'icecream' ? 55 : 66;
  pen.translate(W / 2, H - 12); pen.scale(size, size); pen.translate(0, w.y - w.radius);
  drawParkedCar(pen, id);
  return c;
}

/** The map's scenery with a stretch of road. */
export function mapPreview(id: MapId): HTMLCanvasElement {
  const [c, pen] = canvas();
  const t = THEMES[id];
  pen.save(); pen.scale(W / 1024, H / 512); pen.fillStyle = gradient(pen, 0, 400, ...t.sky); pen.fillRect(0, 0, 1024, 512); t.heaven(pen); pen.restore();
  for (const l of t.layers) {
    const s = (l.height * H) / LAYER_H;
    pen.save(); pen.translate(-LAYER_W * s * 0.12, l.bottom * H - l.height * H); pen.scale(s, s); l.draw(pen); pen.restore();
  }
  const road = (y: number, colour: string) => { pen.fillStyle = colour; pen.beginPath(); pen.moveTo(0, H); for (let x = 0; x <= W; x += 6) pen.lineTo(x, y + 13 * Math.sin(x / 62 + 0.6)); pen.lineTo(W, H); pen.fill(); };
  road(148, INK); road(151, t.ground.surface[1]); road(164, t.ground.litFront); road(167, t.ground.face[0]); road(177, t.ground.soil[0]);
  return c;
}
