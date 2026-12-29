import type Phaser from 'phaser';

type Pen = CanvasRenderingContext2D;

/** Soft shapes too simple to need a picture file. Each is drawn once and kept. */
function draw(scene: Phaser.Scene, key: string, w: number, h: number, paint: (pen: Pen) => void): void {
  if (scene.textures.exists(key)) return;
  const t = scene.textures.createCanvas(key, w, h)!;
  paint(t.getContext());
  t.refresh();
}

function glow(pen: Pen, r: number, stops: ReadonlyArray<readonly [number, string]>): void {
  const g = pen.createRadialGradient(0, 0, 0, 0, 0, r);
  for (const [at, colour] of stops) g.addColorStop(at, colour);
  pen.fillStyle = g;
  pen.fillRect(-r, -r, r * 2, r * 2);
}

export function drawEffects(scene: Phaser.Scene): void {
  draw(scene, 'shadow', 400, 60, (p) => {
    p.translate(200, 30); p.scale(1, 0.15);
    glow(p, 200, [[0, '#000000d0'], [0.5, '#00000090'], [0.8, '#00000028'], [1, '#00000000']]);
  });
  // Dust is several faint blobs, so it looks like haze instead of a ball.
  draw(scene, 'puff', 64, 64, (p) => {
    for (const [x, y, r] of [[30, 34, 28], [22, 28, 18], [42, 26, 20], [38, 42, 18], [20, 42, 16]] as const) {
      p.save(); p.translate(x, y); glow(p, r, [[0, '#ffffff50'], [0.5, '#ffffff28'], [1, '#ffffff00']]); p.restore();
    }
  });
  draw(scene, 'smoke', 64, 64, (p) => {
    for (const [x, y, r] of [[32, 32, 30], [20, 26, 18], [44, 24, 19], [40, 44, 19], [20, 42, 17]] as const) {
      p.save(); p.translate(x, y); glow(p, r, [[0, '#ffffff70'], [0.6, '#ffffff38'], [1, '#ffffff00']]); p.restore();
    }
  });
  draw(scene, 'flame', 48, 48, (p) => { p.translate(24, 24); glow(p, 24, [[0, '#fff3b0'], [0.3, '#ffb02ed0'], [0.65, '#f0480e70'], [1, '#c0200000']]); });
  draw(scene, 'glow', 96, 96, (p) => { p.translate(48, 48); glow(p, 48, [[0, '#ffffff'], [0.18, '#ffffffb0'], [0.5, '#ffffff30'], [1, '#ffffff00']]); });
  draw(scene, 'bubble', 32, 32, (p) => {
    p.translate(16, 16); glow(p, 15, [[0, '#ffffff10'], [0.7, '#d8fffa30'], [0.88, '#f0ffffb0'], [1, '#ffffff00']]);
    p.translate(-5, -5); glow(p, 4, [[0, '#ffffff'], [1, '#ffffff00']]);
  });
  draw(scene, 'streak', 128, 10, (p) => { p.translate(64, 5); p.scale(1, 0.07); glow(p, 64, [[0, '#ffffffd0'], [0.6, '#d8fffa60'], [1, '#ffffff00']]); });
  draw(scene, 'spark', 12, 12, (p) => { p.translate(6, 6); glow(p, 6, [[0, '#ffffff'], [0.35, '#ffd873'], [1, '#ff8a0000']]); });
}

export function drawPlain(scene: Phaser.Scene, key: string, colour: string): void {
  draw(scene, key, 8, 8, (p) => { p.fillStyle = colour; p.fillRect(0, 0, 8, 8); });
}
