# Piss Poor Driving

A goofy 2D hill-driving game for the browser. Bounce over endless hills, try to land on your wheels, and keep the driver off their head.

**Status:** driving prototype with placeholder art.

## Controls

| | Keyboard | Phone |
|---|---|---|
| Gas (nose up in the air) | Right arrow or D | Right pedal |
| Brake / reverse (nose down in the air) | Left arrow or A | Left pedal |
| New run | R, or Enter after a crash | Go again button |

Coins buy engine, suspension, tyre and fuel tank upgrades in the garage. Add `?debug` to the address for live physics sliders.

## Run it locally

Needs Node 22.12 or newer.

```
npm install
npm run dev
npm run check
```

## Dependencies

| Package | Use | Licence |
|---|---|---|
| Phaser 3 (includes eventemitter3) | Rendering | MIT |
| Planck.js (with stage-js) | Physics | MIT |
| Vite, Vitest | Build and tests (not shipped) | MIT |
| TypeScript | Type checking (not shipped) | Apache-2.0 |

All art is drawn in code. The game collects no data.
