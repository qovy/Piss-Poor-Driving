import type Phaser from 'phaser';
import { PAINTS, type BumperId, type CarStyle, type DecalId, type Drawing, type FinishId, type SpoilerId, type Stroke, type TyreId, type WheelId } from '../config/customise';
import type { CarId } from '../config/tuning';
import { CAR_LOOKS } from './cars';

/**
 * Player car looks, drawn on a canvas: paint masks, decals, wheels, tyres and bolt-on parts.
 * Nothing is fetched that the game does not ship: masks come from public/custom/masks, the rest is drawn here.
 * Pictures stay 100 px per metre (big garage pictures 230), as the art pipeline makes them.
 */

type Pen = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const BOLT = 240; // Bolt-on sprites are 2.4 m square, anchor in the middle.

/** The colour of a paint, or null when the car keeps its stock paint. */
function paintRgb(id: CarStyle['paint']): [number, number, number] | null {
  const colour = PAINTS.find((p) => p.id === id)?.color;
  if (!colour) return null;
  return [parseInt(colour.slice(1, 3), 16), parseInt(colour.slice(3, 5), 16), parseInt(colour.slice(5, 7), 16)];
}

const rgbHex = (r: number, g: number, b: number): string => `#${[r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`;

/* ------------------------------------------------------------------ pictures and masks */

const imageCache = new Map<string, Promise<HTMLImageElement>>();

/** Loads a picture once and keeps it. Rejects when it cannot be fetched or decoded. */
export function loadPicture(url: string): Promise<HTMLImageElement> {
  let p = imageCache.get(url);
  if (!p) {
    p = new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Could not load ${url}`));
      img.src = url;
    });
    p.catch(() => imageCache.delete(url));
    imageCache.set(url, p);
  }
  return p;
}

const maskPromises = new Map<string, Promise<HTMLImageElement | null>>();
const maskReady = new Map<string, HTMLImageElement>();

function loadMask(name: string): Promise<HTMLImageElement | null> {
  let p = maskPromises.get(name);
  if (!p) {
    p = loadPicture(`${import.meta.env.BASE_URL}custom/masks/${name}.png`).then((img) => { maskReady.set(name, img); return img; }, () => null);
    maskPromises.set(name, p);
  }
  return p;
}

/** Warms the paint masks a run will need, so baking the car can stay synchronous. */
export async function preloadPlayCar(car: CarId, style: CarStyle): Promise<void> {
  if (style.paint === 'stock') return;
  const names = [`${car}-body`, `${car}-back`];
  if (CAR_LOOKS[car].roof) names.push(`${car}-roof-back`, `${car}-roof`);
  await Promise.all(names.map((n) => loadMask(n)));
}

function canvasOf(src: CanvasImageSource, w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  c.getContext('2d')!.drawImage(src, 0, 0, w, h);
  return c;
}

/* ------------------------------------------------------------------ paint */

/** Recolours the masked pixels of a canvas in place, keeping the light and shade of the original paint. */
export function recolour(canvas: HTMLCanvasElement, mask: HTMLImageElement, colour: string, finish: FinishId): void {
  const { width: w, height: h } = canvas, pen = canvas.getContext('2d', { willReadFrequently: true })!;
  const img = pen.getImageData(0, 0, w, h), d = img.data;
  const mc = document.createElement('canvas'); mc.width = w; mc.height = h;
  const mp = mc.getContext('2d', { willReadFrequently: true })!;
  mp.imageSmoothingEnabled = true; mp.imageSmoothingQuality = 'high';
  mp.drawImage(mask, 0, 0, w, h);
  const m = mp.getImageData(0, 0, w, h).data;

  // What the stock paint looks like on this picture, so a new colour can keep its shading.
  let sr = 0, sg = 0, sb = 0, sn = 0;
  for (let i = 0; i < d.length; i += 4) {
    const k = (m[i]! / 255) * (d[i + 3]! / 255);
    if (k < 0.5) continue;
    sr += d[i]! * k; sg += d[i + 1]! * k; sb += d[i + 2]! * k; sn += k;
  }
  if (sn < 4) return;
  const ref = [Math.max(10, sr / sn), Math.max(10, sg / sn), Math.max(10, sb / sn)] as const;
  const refLum = Math.max(10, 0.2126 * ref[0] + 0.7152 * ref[1] + 0.0722 * ref[2]);
  const target = parseHex(colour);
  const grey = 0.2126 * target[0] + 0.7152 * target[1] + 0.0722 * target[2];
  // Chrome is mostly reflection: a pale silver with the paint's own brightness.
  const paint = finish === 'chrome' ? [grey * 0.45 + 200 * 0.55, grey * 0.45 + 205 * 0.55, grey * 0.45 + 212 * 0.55] as const : target;

  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3]!;
    if (!a) continue;
    const k = (m[i]! / 255) * (a / 255);
    if (k < 0.004) continue;
    const r = d[i]!, g = d[i + 1]!, b = d[i + 2]!;
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b, lr = Math.max(0, Math.min(2.4, lum / refLum));
    let out: [number, number, number];
    if (finish === 'gloss') {
      out = [r / ref[0] * paint[0], g / ref[1] * paint[1], b / ref[2] * paint[2]];
      // Keep a little of the original shine.
      if (lr > 1.25) { const s = Math.min(0.55, (lr - 1.25) * 0.5); out = out.map((v) => v * (1 - s) + 255 * s) as [number, number, number]; }
    } else if (finish === 'matte') {
      const flat = 0.42 + 0.58 * Math.min(1.35, lr);
      const scaled = [r / ref[0] * paint[0], g / ref[1] * paint[1], b / ref[2] * paint[2]] as const;
      // Less shine, a touch less colour: chalky instead of wet.
      out = [0, 1, 2].map((c) => (paint[c]! * flat * 0.82 + scaled[c]! * 0.18) * 0.92 + 8) as [number, number, number];
    } else if (finish === 'metallic') {
      // More contrast and a soft sheen from top to bottom, like flakes catching light.
      const sheen = 0.9 + 0.22 * Math.sin(((i / 4) % w) / w * Math.PI * 1.3 + Math.floor((i / 4) / w) / h * 2.2);
      const k2 = Math.pow(Math.max(0.2, lr), 1.2) * sheen;
      out = [paint[0] * k2, paint[1] * k2, paint[2] * k2];
      if (lr > 1.3) { const s = Math.min(0.5, (lr - 1.3) * 0.55); out = out.map((v) => v * (1 - s) + 255 * s) as [number, number, number]; }
    } else {
      // Chrome: stark contrast with a bright horizon line.
      const k2 = Math.pow(Math.max(0.15, lr), 1.45);
      out = [paint[0] * k2, paint[1] * k2, paint[2] * k2];
      if (lr > 1.2) { const s = Math.min(0.85, (lr - 1.2) * 0.9); out = out.map((v) => v * (1 - s) + 255 * s) as [number, number, number]; }
    }
    const mix = (c: number, v: number) => Math.max(0, Math.min(255, c * (1 - k) + v * k));
    d[i] = mix(r, out[0]); d[i + 1] = mix(g, out[1]); d[i + 2] = mix(b, out[2]);
  }
  pen.putImageData(img, 0, 0);
}

function parseHex(hex: string): [number, number, number] {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}

/** Pixels a decal may land on, in a picture: body pictures are 100 px/m, big garage pictures 230 px/m. */
function decalRectPx(car: CarId, ppm: number, chassisX: number, chassisY: number): { x: number; y: number; w: number; h: number } {
  const r = CAR_LOOKS[car].decal;
  return { x: chassisX + (r.x - r.w / 2) * ppm, y: chassisY - (r.y + r.h / 2) * ppm, w: r.w * ppm, h: r.h * ppm };
}

/** Draws a decal on a canvas, only where the original picture has pixels (so it never floats off the car). */
function drawDecalOn(car: CarId, canvas: HTMLCanvasElement, source: CanvasImageSource, rect: { x: number; y: number; w: number; h: number }, id: DecalId, drawing: Drawing | null): void {
  if (id === 'none' || (id === 'custom' && !drawing)) return;
  const { width: w, height: h } = canvas;
  const layer = document.createElement('canvas'); layer.width = w; layer.height = h;
  const lp = layer.getContext('2d')!;
  lp.save(); lp.beginPath(); lp.rect(rect.x, rect.y, rect.w, rect.h); lp.clip();
  lp.translate(rect.x, rect.y);
  // A solid sign is needed on the open wire basket. A keyline under the ink
  // keeps pale and dark strokes legible against every paint colour.
  if (car === 'trolley') {
    lp.fillStyle = '#eab833';
    lp.fillRect(0, 0, rect.w, rect.h);
  }
  const pad = rect.h * 0.07;
  lp.translate(pad, pad);
  const w0 = rect.w - 2 * pad, h0 = rect.h - 2 * pad;
  if (id === 'custom' && drawing) {
    for (const color of ['#191921', '#fff9dc']) {
      const extra = (color === '#191921' ? 0.115 : 0.065) * h0 / w0;
      drawStrokes(lp, w0, h0, drawing.strokes.map(s => ({ ...s, color, width: s.width + extra })));
    }
  }
  drawDecal(lp, w0, h0, id, drawing);
  lp.restore();
  if (car !== 'trolley') {
    lp.globalCompositeOperation = 'destination-in';
    lp.drawImage(source, 0, 0, w, h);
  }
  canvas.getContext('2d')!.drawImage(layer, 0, 0);
}

/** Colours and draws a decal on a transparent canvas of the size given. */
export function decalCanvas(id: DecalId, drawing: Drawing | null, w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  drawDecal(c.getContext('2d')!, w, h, id, drawing);
  return c;
}

/* ------------------------------------------------------------------ decals */

/** Draws one of the built-in decals, or the player's own drawing, across a w by h rectangle. */
export function drawDecal(pen: Pen, w: number, h: number, id: DecalId, drawing: Drawing | null): void {
  if (id === 'none') return;
  if (id === 'custom') { if (drawing) drawStrokes(pen, w, h, drawing.strokes); return; }
  pen.save();
  pen.lineJoin = 'round'; pen.lineCap = 'round';
  const X = (u: number) => u * w, Y = (v: number) => v * h, S = Math.min(w, h), lw = Math.max(2, S * 0.055);
  const outline = (fill: string, path: () => void, line = '#1b1c1f') => { path(); pen.fillStyle = fill; pen.fill(); pen.lineWidth = lw; pen.strokeStyle = line; pen.stroke(); };
  switch (id) {
    case 'stripes': {
      for (const [a, b] of [[0.2, 0.4], [0.58, 0.78]] as const) {
        outline('#f4f1e8', () => { pen.beginPath(); pen.moveTo(X(a + 0.08), Y(0.06)); pen.lineTo(X(b + 0.08), Y(0.06)); pen.lineTo(X(b - 0.1), Y(0.94)); pen.lineTo(X(a - 0.1), Y(0.94)); pen.closePath(); });
      }
      break;
    }
    case 'flames': {
      // A band of fire from the back (left), tongues licking forward.
      const g = pen.createLinearGradient(0, 0, w * 0.85, 0);
      g.addColorStop(0, '#d92b1c'); g.addColorStop(0.5, '#ff7a1a'); g.addColorStop(1, '#ffd23a');
      outline('#d92b1c', () => {
        pen.beginPath(); pen.moveTo(X(0.02), Y(0.78));
        const tips = [[0.22, 0.14], [0.36, 0.44], [0.5, 0.08], [0.64, 0.42], [0.78, 0.2], [0.9, 0.56]];
        let prev = 0.78;
        for (const [u, v] of tips) { pen.quadraticCurveTo(X(u - 0.08), Y(prev - 0.1), X(u), Y(v)); prev = 0.76 + (v - 0.3) * 0.2; pen.quadraticCurveTo(X(u + 0.06), Y(prev), X(u + 0.1), Y(0.76)); }
        pen.lineTo(X(0.02), Y(0.88)); pen.closePath();
      });
      pen.fillStyle = g; pen.beginPath(); pen.moveTo(X(0.02), Y(0.78));
      for (const [u, v] of [[0.22, 0.24], [0.36, 0.52], [0.5, 0.2], [0.64, 0.5], [0.78, 0.3], [0.86, 0.62]] as const) { pen.quadraticCurveTo(X(u - 0.07), Y(0.6), X(u), Y(v)); pen.quadraticCurveTo(X(u + 0.05), Y(0.68), X(u + 0.08), Y(0.76)); }
      pen.lineTo(X(0.02), Y(0.86)); pen.closePath(); pen.fill();
      break;
    }
    case 'bolt': {
      outline('#f2c230', () => { pen.beginPath(); pen.moveTo(X(0.58), Y(0.04)); pen.lineTo(X(0.28), Y(0.54)); pen.lineTo(X(0.47), Y(0.54)); pen.lineTo(X(0.38), Y(0.96)); pen.lineTo(X(0.74), Y(0.42)); pen.lineTo(X(0.54), Y(0.42)); pen.lineTo(X(0.67), Y(0.04)); pen.closePath(); });
      pen.strokeStyle = '#fff6c2'; pen.lineWidth = lw * 0.35; pen.beginPath(); pen.moveTo(X(0.57), Y(0.16)); pen.lineTo(X(0.4), Y(0.46)); pen.stroke();
      break;
    }
    case 'star': {
      pen.translate(w / 2, 0); pen.scale(1.38, 1); pen.translate(-w / 2, 0);
      const star = (cx: number, cy: number, R: number) => { pen.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? R * 0.42 : R; pen[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * r, cy + Math.sin(a) * r); } pen.closePath(); };
      outline('#f4f1e8', () => star(w * 0.5, h * 0.5, S * 0.46));
      pen.fillStyle = '#c62f2a'; pen.beginPath(); pen.arc(w * 0.5, h * 0.5, S * 0.09, 0, TAU); pen.fill();
      break;
    }
    case 'checker': {
      const x0 = X(0.06), y0 = Y(0.24), cw = X(0.88) / 8, ch = Y(0.52) / 2;
      pen.fillStyle = '#17181a'; pen.fillRect(X(0.05), Y(0.22), X(0.9), Y(0.56));
      for (let r = 0; r < 2; r++) for (let c = 0; c < 8; c++) if ((r + c) % 2 === 0) { pen.fillStyle = '#f4f1e8'; pen.fillRect(x0 + c * cw, y0 + r * ch, cw, ch); }
      pen.strokeStyle = '#f4f1e8'; pen.lineWidth = lw * 0.5; pen.strokeRect(X(0.05), Y(0.22), X(0.9), Y(0.56));
      break;
    }
    case 'target': {
      const cx = w * 0.5, cy = h * 0.5, R = S * 0.47;
      const rings: ReadonlyArray<readonly [number, string]> = [[1, '#f4f1e8'], [0.78, '#c62f2a'], [0.56, '#f4f1e8'], [0.34, '#c62f2a'], [0.14, '#17181a']];
      for (const [k, c] of rings) { pen.beginPath(); pen.arc(cx, cy, R * k, 0, TAU); pen.fillStyle = c; pen.fill(); if (k === 1) { pen.lineWidth = lw; pen.strokeStyle = '#1b1c1f'; pen.stroke(); } }
      break;
    }
    case 'heart': {
      const cx = w * 0.5, cy = h * 0.46, R = S * 0.44;
      outline('#c62f2a', () => { pen.beginPath(); pen.moveTo(cx, cy + R * 0.86); pen.bezierCurveTo(cx - R * 1.5, cy - R * 0.1, cx - R * 0.8, cy - R * 1.1, cx, cy - R * 0.34); pen.bezierCurveTo(cx + R * 0.8, cy - R * 1.1, cx + R * 1.5, cy - R * 0.1, cx, cy + R * 0.86); pen.closePath(); });
      pen.fillStyle = '#ff9a8a'; pen.beginPath(); pen.ellipse(cx - R * 0.42, cy - R * 0.34, R * 0.18, R * 0.1, -0.5, 0, TAU); pen.fill();
      break;
    }
    case 'crown': {
      outline('#e2b52c', () => { pen.beginPath(); pen.moveTo(X(0.28), Y(0.8)); pen.lineTo(X(0.22), Y(0.3)); pen.lineTo(X(0.4), Y(0.52)); pen.lineTo(X(0.5), Y(0.18)); pen.lineTo(X(0.6), Y(0.52)); pen.lineTo(X(0.78), Y(0.3)); pen.lineTo(X(0.72), Y(0.8)); pen.closePath(); });
      pen.fillStyle = '#c62f2a'; for (const [u, v] of [[0.34, 0.68], [0.5, 0.64], [0.66, 0.68]] as const) { pen.beginPath(); pen.arc(X(u), Y(v), S * 0.055, 0, TAU); pen.fill(); }
      pen.fillStyle = '#2b63b8'; pen.beginPath(); pen.arc(X(0.5), Y(0.3), S * 0.04, 0, TAU); pen.fill();
      pen.strokeStyle = '#fff3b0'; pen.lineWidth = lw * 0.4; pen.beginPath(); pen.moveTo(X(0.3), Y(0.76)); pen.lineTo(X(0.7), Y(0.76)); pen.stroke();
      break;
    }
  }
  pen.restore();
}

/** Draws saved brush strokes across a rectangle. Shared by the car and the garage previews. */
export function drawStrokes(pen: Pen, w: number, h: number, strokes: readonly Stroke[]): void {
  pen.save(); pen.lineCap = 'round'; pen.lineJoin = 'round';
  for (const s of strokes) {
    pen.strokeStyle = s.color; pen.fillStyle = s.color; pen.lineWidth = Math.max(1.5, s.width * w);
    const pts = s.pts;
    if (pts.length === 2) { pen.beginPath(); pen.arc(pts[0]! * w, pts[1]! * h, pen.lineWidth / 2, 0, TAU); pen.fill(); continue; }
    pen.beginPath(); pen.moveTo(pts[0]! * w, pts[1]! * h);
    // Smooth curves between midpoints keep finger drawings from looking jagged.
    for (let i = 2; i + 3 < pts.length; i += 2) {
      const mx = (pts[i]! + pts[i + 2]!) / 2 * w, my = (pts[i + 1]! + pts[i + 3]!) / 2 * h;
      pen.quadraticCurveTo(pts[i]! * w, pts[i + 1]! * h, mx, my);
    }
    pen.lineTo(pts.at(-2)! * w, pts.at(-1)! * h);
    pen.stroke();
  }
  pen.restore();
}

/* ------------------------------------------------------------------ wheels and tyres */

/** Draws a complete wheel: tyre (with the chosen tread) and rim, centred on (cx, cy) with outer tyre radius R. */
export function drawWheel(pen: Pen, cx: number, cy: number, R: number, wheel: WheelId, tyre: TyreId, trim = '#e8a62b', overStock = false): void {
  const rimR = R * (tyre === 'chunky' ? 0.56 : 0.67);
  pen.save(); pen.translate(cx, cy);

  // Clip the replacement sidewall around the actual factory hub, or keep
  // the original tyre when only the rim changed.
  if (!overStock || tyre !== 'stock') {
    pen.save();
    pen.scale(R, R);
    if (overStock && wheel === 'stock') {
      pen.beginPath(); pen.rect(-2, -2, 4, 4); pen.arc(0, 0, 0.61, 0, TAU); pen.clip('evenodd');
    }
    const ring = (r: number, width: number, colour: string) => {
      pen.beginPath(); pen.arc(0, 0, r, 0, TAU); pen.lineWidth = width; pen.strokeStyle = colour; pen.stroke();
    };
    const rubber = pen.createRadialGradient(-0.14, -0.16, 0.5, 0, 0, 1);
    rubber.addColorStop(0, '#101114'); rubber.addColorStop(0.55, '#44464b'); rubber.addColorStop(1, '#101115');
    pen.fillStyle = rubber; pen.beginPath(); pen.arc(0, 0, 1, 0, TAU); pen.fill();
    if (tyre === 'slick') {
      ring(0.79, 0.2, '#f8efd9'); ring(0.89, 0.025, '#b8afa3');
    } else if (tyre === 'snow') {
      ring(0.78, 0.08, '#94bde2');
      for (let i = 0; i < 12; i++) {
        pen.rotate(TAU / 12);
        pen.beginPath(); pen.moveTo(0.96, -0.22); pen.lineTo(0.72, 0); pen.lineTo(0.96, 0.22);
        pen.strokeStyle = '#151920'; pen.lineWidth = 0.13; pen.stroke();
        pen.strokeStyle = '#d9ebfb'; pen.lineWidth = 0.075; pen.stroke();
      }
    } else {
      const chunky = tyre === 'chunky', count = chunky ? 14 : 26;
      for (let i = 0; i < count; i++) {
        pen.rotate(TAU / count);
        pen.fillStyle = '#0e1013';
        pen.fillRect(chunky ? 0.74 : 0.9, -0.12, chunky ? 0.32 : 0.1, chunky ? 0.29 : 0.13);
        if (chunky) {
          pen.fillStyle = '#525356'; pen.fillRect(0.78, -0.105, 0.25, 0.09);
        }
      }
      if (tyre === 'rally') {
        ring(0.8, 0.16, '#ffba19');
        pen.setLineDash([0.31, 0.11]); ring(0.8, 0.12, '#211e20');
      } else if (chunky) ring(0.68, 0.08, trim);
    }
    pen.restore();
  }
  if (overStock && wheel === 'stock') { pen.restore(); return; }

  // Rim bed.
  pen.beginPath(); pen.arc(0, 0, rimR, 0, TAU);
  const bed = pen.createRadialGradient(-rimR * 0.3, -rimR * 0.3, rimR * 0.1, 0, 0, rimR);
  bed.addColorStop(0, '#3a3e43'); bed.addColorStop(1, '#141517');
  pen.fillStyle = bed; pen.fill();

  const chrome = (r0: number, r1: number, angle = 0) => {
    const g = pen.createLinearGradient(-r1, -r1, r1, r1);
    g.addColorStop(0, '#fbfcfd'); g.addColorStop(0.35, '#c4cbd1'); g.addColorStop(0.62, '#6f7780'); g.addColorStop(0.8, '#d7dde2'); g.addColorStop(1, '#8b949c');
    pen.save(); pen.rotate(angle); pen.beginPath(); pen.arc(0, 0, r1, 0, TAU); pen.fillStyle = g; pen.fill(); pen.restore();
    void r0;
  };
  const style = wheel === 'stock' ? 'steel' : wheel;
  if (style === 'steel') {
    const g = pen.createRadialGradient(-rimR * 0.35, -rimR * 0.35, rimR * 0.1, 0, 0, rimR);
    g.addColorStop(0, '#d4d9dd'); g.addColorStop(0.7, '#8d949b'); g.addColorStop(1, '#5b6167');
    pen.beginPath(); pen.arc(0, 0, rimR * 0.94, 0, TAU); pen.fillStyle = g; pen.fill();
    pen.fillStyle = '#18191b';
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.3; pen.beginPath(); pen.arc(Math.cos(a) * rimR * 0.62, Math.sin(a) * rimR * 0.62, rimR * 0.13, 0, TAU); pen.fill(); }
    pen.beginPath(); pen.arc(0, 0, rimR * 0.24, 0, TAU); pen.fillStyle = trim; pen.fill();
    pen.beginPath(); pen.arc(-rimR * 0.06, -rimR * 0.07, rimR * 0.09, 0, TAU); pen.fillStyle = '#ffffff'; pen.fill();
  } else if (style === 'alloy') {
    chrome(0, rimR, 0.2);
    pen.beginPath(); pen.arc(0, 0, rimR * 0.84, 0, TAU); pen.fillStyle = '#1b1e22'; pen.fill();
    for (let i = 0; i < 5; i++) {
      pen.save(); pen.rotate((i / 5) * TAU);
      const g = pen.createLinearGradient(-rimR * 0.1, 0, rimR * 0.1, 0);
      g.addColorStop(0, '#f6f8fa'); g.addColorStop(0.5, '#c3c9cf'); g.addColorStop(1, '#8d959c');
      pen.beginPath(); pen.moveTo(-rimR * 0.16, -rimR * 0.22); pen.lineTo(-rimR * 0.3, -rimR * 0.78); pen.quadraticCurveTo(0, -rimR * 0.9, rimR * 0.3, -rimR * 0.78); pen.lineTo(rimR * 0.16, -rimR * 0.22); pen.closePath();
      pen.fillStyle = g; pen.fill(); pen.restore();
    }
    pen.beginPath(); pen.arc(0, 0, rimR * 0.2, 0, TAU); pen.fillStyle = '#aeb6bd'; pen.fill();
    pen.beginPath(); pen.arc(0, 0, rimR * 0.08, 0, TAU); pen.fillStyle = trim; pen.fill();
  } else if (style === 'dish') {
    chrome(0, rimR, 0.35);
    pen.beginPath(); pen.arc(0, 0, rimR * 0.7, 0, TAU); pen.fillStyle = '#202327'; pen.fill();
    const g = pen.createLinearGradient(-rimR * 0.4, -rimR * 0.4, rimR * 0.4, rimR * 0.4);
    g.addColorStop(0, '#aab1b8'); g.addColorStop(0.5, trim); g.addColorStop(1, '#8d949b');
    pen.beginPath(); pen.arc(0, 0, rimR * 0.62, 0, TAU); pen.fillStyle = g; pen.fill();
    pen.fillStyle = '#e3e8ec';
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; pen.beginPath(); pen.arc(Math.cos(a) * rimR * 0.4, Math.sin(a) * rimR * 0.4, rimR * 0.055, 0, TAU); pen.fill(); }
    pen.beginPath(); pen.arc(0, 0, rimR * 0.18, 0, TAU); pen.fillStyle = '#eef1f4'; pen.fill();
  } else {
    // Neon: dark turbine with glowing rings.
    pen.beginPath(); pen.arc(0, 0, rimR * 0.94, 0, TAU); pen.fillStyle = '#14161a'; pen.fill();
    for (let i = 0; i < 3; i++) {
      pen.save(); pen.rotate((i / 3) * TAU);
      pen.beginPath(); pen.moveTo(-rimR * 0.2, -rimR * 0.18); pen.lineTo(0, -rimR * 0.84); pen.lineTo(rimR * 0.2, -rimR * 0.18); pen.closePath();
      pen.fillStyle = '#2c323b'; pen.fill(); pen.lineWidth = rimR * 0.035; pen.strokeStyle = '#39e6ff'; pen.stroke(); pen.restore();
    }
    pen.save(); pen.shadowColor = '#39e6ff'; pen.shadowBlur = R * 0.2;
    pen.beginPath(); pen.arc(0, 0, rimR * 0.86, 0, TAU); pen.lineWidth = rimR * 0.1; pen.strokeStyle = '#39e6ff'; pen.stroke();
    pen.beginPath(); pen.arc(0, 0, rimR * 0.3, 0, TAU); pen.lineWidth = rimR * 0.09; pen.strokeStyle = trim; pen.stroke(); pen.restore();
    pen.beginPath(); pen.arc(0, 0, rimR * 0.12, 0, TAU); pen.fillStyle = '#d9fbff'; pen.fill();
  }
  // Collar between rim and tyre.
  pen.beginPath(); pen.arc(0, 0, rimR, 0, TAU); pen.lineWidth = Math.max(1, R * 0.035); pen.strokeStyle = '#0a0b0c'; pen.stroke();
  pen.restore();
}

/* ------------------------------------------------------------------ bolt-ons */

/** Draws a bumper with its anchor (where it meets the nose) at (0, 0). +x points forward. */
export function drawBumper(pen: Pen, id: BumperId, trim = '#da4d28'): void {
  if (id === 'stock') return;
  pen.save(); pen.lineJoin = 'round'; pen.lineCap = 'round';
  const metal = (x0: number, y0: number, x1: number, y1: number) => {
    const g = pen.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, '#f8fafc'); g.addColorStop(0.35, '#c2c9cf'); g.addColorStop(0.62, '#6b737b'); g.addColorStop(0.84, '#dce1e6'); g.addColorStop(1, '#8e969d');
    void x0; void x1; return g;
  };
  // Chassis rail, two fasteners and a painted shock mount.
  pen.fillStyle = '#202328'; pen.fillRect(-22, -10, 47, 20);
  pen.fillStyle = trim; pen.fillRect(-19, -7, 37, 14);
  if (id === 'chrome') {
    pen.fillStyle = '#3c4046'; pen.beginPath(); pen.roundRect(-26, -7, 22, 13, 3); pen.fill();
    const g = metal(0, -18, 0, 14);
    pen.beginPath(); pen.roundRect(-16, -18, 62, 32, 14); pen.fillStyle = g; pen.fill(); pen.lineWidth = 2.5; pen.strokeStyle = '#1b1d20'; pen.stroke();
    pen.strokeStyle = '#ffffffcc'; pen.lineWidth = 2.5; pen.beginPath(); pen.moveTo(-2, -12); pen.lineTo(36, -12); pen.stroke();
    pen.fillStyle = trim; pen.fillRect(-12, 3, 53, 6);
    pen.fillStyle = '#2b2f34'; pen.beginPath(); pen.arc(8, -3, 3, 0, TAU); pen.arc(34, -3, 3, 0, TAU); pen.fill();
  } else if (id === 'bull') {
    pen.fillStyle = '#34383d'; pen.beginPath(); pen.roundRect(-26, -10, 24, 18, 3); pen.fill();
    const bar = (x: number, y: number, w: number, h: number, r: number) => { pen.beginPath(); pen.roundRect(x, y, w, h, r); pen.fillStyle = metal(x, y, x + w, y + h); pen.fill(); pen.lineWidth = 2.5; pen.strokeStyle = '#17191b'; pen.stroke(); pen.strokeStyle = '#ffffffaa'; pen.lineWidth = 1.6; pen.beginPath(); pen.moveTo(x + r * 0.6, y + h * 0.28); pen.lineTo(x + w - r * 0.6, y + h * 0.28); pen.stroke(); };
    bar(4, -46, 11, 94, 5.5); bar(28, -46, 11, 94, 5.5);
    bar(4, -36, 39, 10, 5); bar(6, -4, 39, 9, 4.5); bar(4, 26, 39, 10, 5);
    pen.fillStyle = trim; pen.fillRect(4, -4, 41, 9);
    for (const y of [-29, 30]) {
      pen.beginPath(); pen.arc(36, y, 8, 0, TAU); pen.fillStyle = '#fff2ae'; pen.fill(); pen.strokeStyle = '#36363b'; pen.stroke();
    }
  } else {
    // Plough: a big steel blade angled to push the road out of the way.
    pen.fillStyle = '#34383d'; pen.beginPath(); pen.roundRect(-28, -9, 30, 18, 3); pen.fill();
    const g = pen.createLinearGradient(0, -46, 44, 44);
    g.addColorStop(0, '#9aa3ab'); g.addColorStop(0.45, trim); g.addColorStop(0.75, '#3f454b'); g.addColorStop(1, '#717a82');
    pen.beginPath(); pen.moveTo(0, -44); pen.lineTo(26, -38); pen.quadraticCurveTo(48, 0, 26, 42); pen.lineTo(0, 46); pen.lineTo(-6, 30); pen.lineTo(-6, -30); pen.closePath();
    pen.fillStyle = g; pen.fill(); pen.lineWidth = 2.5; pen.strokeStyle = '#15171a'; pen.stroke();
    pen.strokeStyle = '#e8edf1aa'; pen.lineWidth = 3; pen.beginPath(); pen.moveTo(22, -32); pen.quadraticCurveTo(40, 0, 22, 35); pen.stroke();
    pen.fillStyle = '#ffcc34'; for (const [x, y] of [[2, -28], [2, 30], [12, 0]] as const) { pen.beginPath(); pen.arc(x, y, 2.6, 0, TAU); pen.fill(); }
  }
  pen.restore();
}

/** Draws a spoiler with its anchor (where it meets the tail) at (0, 0). -x points backwards, -y points up. */
export function drawSpoiler(pen: Pen, id: SpoilerId, trim = '#da4d28'): void {
  if (id === 'stock') return;
  pen.save(); pen.lineJoin = 'round'; pen.lineCap = 'round';
  const dark = (y0: number, y1: number) => { const g = pen.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, '#4a5058'); g.addColorStop(0.3, '#272b30'); g.addColorStop(1, '#121417'); return g; };
  pen.fillStyle = '#1c1c22'; pen.fillRect(-22, -4, 45, 10);
  pen.fillStyle = trim; pen.fillRect(-20, -4, 42, 5);
  if (id === 'ducktail') {
    pen.beginPath(); pen.moveTo(-52, -4); pen.lineTo(12, 2); pen.quadraticCurveTo(8, -12, -6, -15); pen.lineTo(-53, -31); pen.closePath();
    pen.fillStyle = trim; pen.fill(); pen.lineWidth = 2.5; pen.strokeStyle = '#121417'; pen.stroke();
    pen.strokeStyle = '#aeb7bf'; pen.lineWidth = 2; pen.beginPath(); pen.moveTo(-32, -11); pen.lineTo(-6, -12); pen.stroke();
  } else if (id === 'wing') {
    pen.fillStyle = '#4b5159'; pen.strokeStyle = '#17191b'; pen.lineWidth = 2;
    for (const x of [-19, 6]) { pen.beginPath(); pen.roundRect(x, -42, 8, 44, 3); pen.fill(); pen.stroke(); }
    const g = dark(-54, -38);
    pen.beginPath(); pen.roundRect(-52, -54, 72, 15, 5); pen.fillStyle = g; pen.fill(); pen.stroke();
    pen.fillStyle = trim;
    for (const x of [-58, 16]) { pen.beginPath(); pen.roundRect(x, -60, 10, 30, 3); pen.fill(); pen.stroke(); }
    pen.strokeStyle = '#aeb7bf'; pen.lineWidth = 1.6; pen.beginPath(); pen.moveTo(-46, -50); pen.lineTo(14, -50); pen.stroke();
  } else {
    pen.fillStyle = '#4b5159'; pen.strokeStyle = '#17191b'; pen.lineWidth = 2;
    for (const x of [-20, 7]) { pen.beginPath(); pen.roundRect(x, -64, 9, 66, 3); pen.fill(); pen.stroke(); }
    const g = pen.createLinearGradient(0, -80, 0, -60);
    g.addColorStop(0, '#ef5a4a'); g.addColorStop(0.4, trim); g.addColorStop(1, '#7d1915');
    pen.beginPath(); pen.roundRect(-58, -80, 88, 19, 6); pen.fillStyle = g; pen.fill(); pen.stroke();
    pen.strokeStyle = '#f4f1e8'; pen.lineWidth = 3; pen.beginPath(); pen.moveTo(-50, -70); pen.lineTo(22, -70); pen.stroke();
    pen.fillStyle = trim; pen.fillRect(-56, -49, 84, 8);
    pen.fillStyle = '#22262b';
    for (const x of [-66, 24]) { pen.beginPath(); pen.roundRect(x, -88, 12, 38, 4); pen.fill(); pen.stroke(); }
  }
  pen.restore();
}

/** A bolt-on sprite (or null for stock) with its anchor in the middle for Phaser to place. */
export function boltOnCanvas(kind: 'bumper' | 'spoiler', id: BumperId | SpoilerId, car: CarId): HTMLCanvasElement | null {
  if (id === 'stock') return null;
  const c = document.createElement('canvas'); c.width = BOLT; c.height = BOLT;
  const pen = c.getContext('2d')!;
  pen.translate(BOLT / 2, BOLT / 2);
  const { mount, trim } = CAR_LOOKS[car];
  pen.scale(mount, mount);
  if (kind === 'bumper') drawBumper(pen, id as BumperId, trim); else drawSpoiler(pen, id as SpoilerId, trim);
  return c;
}

export const BOLT_PX = BOLT;

/* ------------------------------------------------------------------ play textures (Phaser) */

export interface PlayCarArt {
  /** Texture key for a car picture: the styled one if it changed, otherwise the original name. */
  key(name: string): string;
  bumperKey: string | null;
  spoilerKey: string | null;
}

/** Builds the car's textures for a run from the loaded pictures and the masks preloaded above. */
export function preparePlayCar(textures: Phaser.Textures.TextureManager, car: CarId, style: CarStyle): PlayCarArt {
  // Drop whatever the last run styled.
  for (const k of textures.getTextureKeys()) if (k.startsWith('ppd-')) textures.remove(k);
  const changed = new Map<string, string>();
  const paint = paintRgb(style.paint);
  const wantDecal = style.decal !== 'none' && (style.decal !== 'custom' || !!style.drawing);
  const parts: Array<'body' | 'back' | 'roof-back' | 'roof'> = ['body', 'back'];
  if (CAR_LOOKS[car].roof) parts.push('roof-back', 'roof');
  for (const part of parts) {
    const name = `${car}-${part}`;
    if (!textures.exists(name)) continue;
    const paintThis = !!paint;
    const decalThis = wantDecal && part === 'body';
    if (!paintThis && !decalThis) continue;
    const src = textures.get(name).getSourceImage() as CanvasImageSource;
    const img = src as HTMLImageElement, w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
    const c = canvasOf(src, w, h);
    if (paintThis) {
      const mask = maskReady.get(name);
      if (mask) recolour(c, mask, paintHex(style.paint)!, style.finish);
    }
    if (decalThis) drawDecalOn(car, c, src, decalRectPx(car, 100, w / 2, h / 2), style.decal, style.drawing);
    const key = `ppd-${name}`;
    textures.addCanvas(key, c);
    changed.set(name, key);
  }

  if (style.wheel !== 'stock' || style.tyre !== 'stock') {
    for (const axle of ['rear', 'front']) {
      const name = `${car}-${axle}`, src = textures.get(name).getSourceImage() as HTMLImageElement;
      const c = canvasOf(src, src.width, src.height), look = CAR_LOOKS[car];
      drawWheel(c.getContext('2d')!, c.width / 2, c.height / 2, look.wheelRadius * 100, style.wheel, style.tyre, look.trim, true);
      textures.addCanvas(`ppd-${name}`, c);
      changed.set(name, `ppd-${name}`);
    }
  }

  const addBolt = (kind: 'bumper' | 'spoiler', id: BumperId | SpoilerId): string | null => {
    const c = boltOnCanvas(kind, id, car);
    if (!c) return null;
    const key = `ppd-${car}-${kind}`;
    textures.addCanvas(key, c);
    return key;
  };

  return {
    key: (name) => changed.get(name) ?? name,
    bumperKey: addBolt('bumper', style.bumper),
    spoilerKey: addBolt('spoiler', style.spoiler),
  };
}

function paintHex(id: CarStyle['paint']): string | null { return PAINTS.find((p) => p.id === id)?.color || null; }

/* ------------------------------------------------------------------ garage pictures */

/**
 * Styles a big garage picture with paint and (for the front) a decal. Returns the original when nothing changes.
 * chassis is where the chassis middle sits in picture pixels, and ppm how many picture pixels make a metre (230).
 */
export async function styledBig(car: CarId, part: 'front' | 'back' | 'roof' | 'roof-back', img: HTMLImageElement, style: CarStyle, chassis: { ppm: number; x: number; y: number }): Promise<HTMLCanvasElement | HTMLImageElement> {
  const name = `big-${car}-${part}`, paint = paintRgb(style.paint);
  const decalHere = part === 'front' && style.decal !== 'none' && (style.decal !== 'custom' || !!style.drawing);
  if (!paint && !decalHere) return img;
  const w = img.naturalWidth, h = img.naturalHeight, c = canvasOf(img, w, h);
  if (paint) {
    const mask = await loadMask(name);
    if (mask) recolour(c, mask, paintHex(style.paint)!, style.finish);
  }
  if (decalHere) drawDecalOn(car, c, img, decalRectPx(car, chassis.ppm, chassis.x, chassis.y), style.decal, style.drawing);
  return c;
}

/** Small wheel preview for the garage buttons. */
export function wheelPreview(canvas: HTMLCanvasElement, wheel: WheelId, tyre: TyreId): void {
  const size = canvas.width, pen = canvas.getContext('2d')!;
  pen.clearRect(0, 0, size, size);
  drawWheel(pen, size / 2, size / 2, size * 0.42, wheel, tyre);
}

/** Small bumper or spoiler preview for the garage buttons. */
export function boltPreview(canvas: HTMLCanvasElement, kind: 'bumper' | 'spoiler', id: BumperId | SpoilerId): void {
  const w = canvas.width, h = canvas.height, pen = canvas.getContext('2d')!;
  pen.clearRect(0, 0, w, h);
  if (id === 'stock') {
    pen.fillStyle = '#8b9096'; pen.font = `700 ${Math.round(h * 0.42)}px Road, sans-serif`; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.fillText('Stock', w / 2, h / 2);
    return;
  }
  pen.save();
  pen.translate(w * (kind === 'bumper' ? 0.3 : 0.72), h * (kind === 'bumper' ? 0.5 : 0.92));
  const s = Math.min(w, h) / 100;
  pen.scale(s, s);
  if (kind === 'bumper') drawBumper(pen, id as BumperId); else drawSpoiler(pen, id as SpoilerId);
  pen.restore();
}

export { rgbHex };
