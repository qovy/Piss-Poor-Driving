import Phaser from 'phaser';
import { BackdropScene } from './scenes/BackdropScene';
import { DriveScene } from './scenes/DriveScene';
import { blockGestures } from './ui/blockGestures';
import { fitStage } from './ui/stage';
import { startOffline } from './pwa/updates';
import './ui/style.css';

blockGestures();
startOffline();

/** Sharp on high-density screens, capped so mid-range phones keep 60fps. */
const density = () => Math.min(2, window.devicePixelRatio || 1);
const size = () => {
  const { width, height } = fitStage();
  return { width: Math.max(1, Math.round(width * density())), height: Math.max(1, Math.round(height * density())) };
};

const scene = new DriveScene();
const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#14161a',
  banner: false,
  autoFocus: false,
  audio: { noAudio: true },
  input: { mouse: false, touch: false, keyboard: false },
  scale: { mode: Phaser.Scale.NONE, ...size(), zoom: 1 / density() },
  scene: [BackdropScene, scene],
});

window.addEventListener('resize', () => {
  const s = size();
  game.scale.setZoom(1 / density());
  game.scale.resize(s.width, s.height);
});

// Lets the local Playwright tests read game state. Add ?debug to the address.
if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { ppd: scene });

// Inside a frame, keys only arrive once the page has focus.
document.addEventListener('pointerdown', () => window.focus());
