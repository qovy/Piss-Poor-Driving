export interface StageSize { width: number; height: number }

const touch = window.matchMedia('(pointer: coarse)');

/** Fills the window. On an upright phone the whole game lies on its side, so it is always wide, even with rotation locked. */
export function fitStage(): StageSize {
  const stage = document.getElementById('stage')!;
  const w = window.innerWidth, h = window.innerHeight, turned = touch.matches && h > w;
  const size = turned ? { width: h, height: w } : { width: w, height: h };
  document.documentElement.classList.toggle('turned', turned);
  stage.style.width = `${size.width}px`;
  stage.style.height = `${size.height}px`;
  return size;
}
