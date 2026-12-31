# Piss Poor Driving

A goofy hill-driving game for the browser. Bounce over endless hills, try to land on your wheels, and keep the driver off their head.

- Nine kinds of trouble on the ordinary roads: rope bridges, seesaws, rolling logs, crates, rocks, ditches, ramps, steps and rows of mini hills. Each has a warning sign. Holding the gas down does not end well
- Four roads that are nothing like the others: rooftops with gaps to jump, a seabed where the car floats and drifts, a kitchen worktop with dominoes and springs, and a rollercoaster with real loops
- Twenty cars and twelve maps to unlock with coins, each with its own handling, from free to 1,000,000 coins. Every car has its own pedals
- A driver to dress: guy or girl, skin, hair, shirt and hat
- A garage with your car in the middle, arrows to flick through the ones you own, and a menu along the bottom made of things from the workshop
- A Customise page: paint colours and finishes, built-in decals or your own drawing, wheels, tyres, bumpers and spoilers, plus pedal size, spacing, position and opacity
- Engine, suspension, tyre and fuel tank upgrades for every car, on the Upgrades page. Prices follow the car: about half price on the cheapest, about twelve times as much on the dearest
- A Boost kit on the Upgrades page with magnets, nitro, air time bonus, coin bonus and a roll cage. One kit per car
- Nitro is a kick in the back and then a rocket. It pushes the car itself, so it works in the air and round a loop
- Tricks: flips, air time, wheelies, perfect landings and close shaves. Several in a row pay up to five times over, and they top up the nitro
- Police chase: the same roads with the police on your bumper. Coins pay double, and wrecking or losing them pays extra. Let them sit behind you for too long and you are busted
- Fourteen gadgets to bolt on, three at a time: a magnet, a bedsheet glider, balloons, a jump button, an undo button, a goose and more. Copies raise their level. Each one belongs to one car: the crate picks which of yours gets it
- Three crates to buy with game coins, with gadgets and sometimes a car inside. The chance of everything is printed on them. There is no way to spend real money, on crates or anything else
- Rare finds put on a show: a black hole eats the shop, lightning, one bang, and the prize. Tap to skip. People who ask their device for less motion get none of it
- A daily dare: everybody gets the same car, the same road and the same twist until midnight, with three prizes and extra for days in a row
- Race the see-through ghost of your best run with Same road
- Twenty-eight trophies that pay, and a photo of every crash for the report
- Three jobs at a time that pay coins, and three medals on every map
- A floppy driver who regrets everything
- Every car has its own engine note. All sound is made by the game's own code, with no recordings
- Works on phones and computers, turns itself sideways on an upright phone, installs like an app and plays offline

## Controls

| | Keyboard | Phone |
|---|---|---|
| Gas (nose up in the air) | Right arrow or D | Right pedal |
| Brake / reverse (nose down in the air) | Left arrow or A | Left pedal |
| Nitro (once bought) | N, Shift or the Nitro button | Nitro button |
| Jump (with the Boing Button fitted) | Space, Up, W or the Boing button | Boing button |
| New run | R, or Enter after a crash | Go again button |
| Pause | Escape or P | Pause button |
| Sound on or off | M | Speaker button in the garage or on the pause screen |

Add `?debug` to the address for live physics sliders, or `?play` to skip the garage. `?play&chase` starts a police chase, `?play&dare` today's dare.

## Run it locally

Needs Node 22.12 or newer.

```
npm install
npm run dev
npm run check
```

`npm run play` drives the built game in a local headless browser (needs Playwright installed globally).

## Deploy

`.github/workflows/deploy.yml` builds the game and puts it on GitHub Pages whenever `main` changes. It does nothing until Pages is on: Settings, Pages, Source, GitHub Actions. All testing happens locally before a push.

## Pictures

Everything you see is modelled in Python in `art/` and rendered to `public/art/`. No outside models, photos or textures are used. You only need this to change the look:

```
python3.13 -m venv art/.venv
art/.venv/bin/pip install bpy numpy scipy scikit-image pillow
art/.venv/bin/python art/make.py                 # everything, up to an hour
art/.venv/bin/python art/make.py cars:banger     # one thing
art/.venv/bin/python art/extras.py               # extra cars, maps and the paint masks
node art/postcards.mjs                           # stills of the four open maps, from the built game (needs Playwright)
```

## Dependencies

| Package | Use | Licence |
|---|---|---|
| Phaser 3 (includes eventemitter3) | Rendering | MIT |
| Kanit (`@fontsource/kanit`) | Headings and buttons | OFL-1.1, in `public/font-licence.txt` |
| Barlow Condensed (`@fontsource/barlow-condensed`) | Lettering | OFL-1.1, in `public/font-licence.txt` |
| Planck.js (with stage-js) | Physics | MIT |
| Vite, Vitest | Build and tests (not shipped) | MIT |
| TypeScript | Type checking (not shipped) | Apache-2.0 |
| Blender (`bpy`) | Rendering the pictures (not shipped) | GPL-3.0. It does not cover pictures made with it |
| NumPy, SciPy, scikit-image | Modelling (not shipped) | BSD-3-Clause |
| Pillow | Saving pictures (not shipped) | MIT-CMU |

## Privacy

The game collects nothing. Progress stays in your browser. If it is hosted on GitHub Pages, GitHub logs visitors' IP addresses for security.
