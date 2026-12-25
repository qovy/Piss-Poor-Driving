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
}

export function drawPlain(scene: Phaser.Scene, key: string, colour: string): void {
  draw(scene, key, 8, 8, (p) => { p.fillStyle = colour; p.fillRect(0, 0, 8, 8); });
}
