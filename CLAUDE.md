# Piss Poor Driving

2D hill-driving browser game. TypeScript, Vite, Phaser 3 (rendering), Planck.js (physics). No backend; progress goes in localStorage. Look: realistic, 2.5D. Tone: goofy and sarcastic. No gore, no toilet or sexual jokes.

## Commands

- `npm run dev`: local dev server
- `npm run check`: type check, unit tests, production build, secret scan. Must pass before every commit
- `npm run play`: plays the built game in a local headless browser and saves screenshots in `tests/play/shots/`. Look at them
- `npm run playtest-page -- <file.html>`: one-file build for private playtesting

Address options: `?debug` exposes `window.ppd` to the browser tests, `?seed=3` replays a road, `?play` skips the garage the game opens in, `?play&chase` starts a police chase.

## Structure

- `src/config/tuning.ts`: every physics and tuning value. Never hard-code one elsewhere. The debug panel builds itself from this file
- `src/physics/`: car, driver, damage, terrain collision. `src/terrain/`: seeded road and chunks
- `src/terrain/hazards.ts`: what goes wrong where. It plans hazards from the seed and shapes the road; `src/physics/Hazards.ts` builds the solid parts and `src/render/HazardView.ts` draws them. Use `terrain.surfaceAt(x)` for what the car drives on (bridge decks) and `heightAt(x)` for the ground
- `src/game/Simulation.ts`: one run, with no Phaser or browser code, so tests can drive it
- `art/`: Python models rendered with Blender into `public/art/*.webp`. `art/make.py` renders all or some; `QUICK=1` gives fast drafts (never commit those). See the README for setup
- `art/dream.py` and `art/remade.py`: the newer cars. `art/fleet.py`: the two hypercars, drawn flat and lit as bodywork; the owner chose their shapes, so keep them. `art/worlds.py` and `art/gadgets.py`: the four open maps, their props and gadgets. `art/postcards.mjs` takes their garage pictures from the built game
- `art/loot.py`: gadgets and crates. The same picture is on the card and on the car
- `src/terrain/routes.ts`: what each road is made of. `src/game/Gadgets.ts`: loops, springs, boost belts, vents and currents
- `src/render/`: drawing only, reads the simulation. `pictures.ts` loads the current map's pictures and frees the last map's; `themes.ts` lists what each map uses; `pictures.json` is written by `art/items.py index`. `src/ui/`: HTML overlay. `src/input/`: keyboard and touch
- `src/audio/`: `synth.ts` works out every sound from sums (no audio files), `Sound.ts` plays them, `DriveSounds.ts` listens to a run and changes nothing in it
- `src/pwa/` and `scripts/offline.ts`: service worker. Its file list is made at build time
- `src/scenes/DriveScene.ts`: wires the parts together; holds no rules. `BackdropScene.ts`: parallax sky, skips hidden pixels
- `.github/workflows/deploy.yml`: builds and deploys `main` to GitHub Pages, nothing else. Ask the owner before changing it
- `tests/unit/`: Vitest. `tests/play/`: Playwright scripts, local only

## Conventions

- World units are metres, Y up. Rendering converts with `px()` and flips Y
- Physics runs at a fixed step; rendering blends between steps
- Road slope is capped by the generator, and the fairness tests prove a stock car can drive it. Keep it that way: a crash must be the player's fault
- Holding the gas down must fail (`floorIt.test.ts`), a careful driver must get through (`fairness*.test.ts`, driven by `tests/unit/bot.ts`), and every hazard needs a warning sign (`warn-*` pictures)
- Only our own rendered pictures: no outside models, photos, textures or sounds
- Pictures are 100 px per metre; cars are drawn around the chassis middle, props stand on the bottom edge
- `src/ui/stage.ts` turns the whole game sideways on an upright phone. In `style.css` use `cqw`/`cqh` and `@container`, never `vw`/`vh` or size `@media`, so the UI follows the game's size and not the phone's
- Tricks (`Stunts.ts`) are paid only after a landing on the wheels, and multiply when chained. They and coins top up the nitro of cars that have it (`Simulation.topUp`). Nitro must stay optional: the fairness bot never uses it, and holding gas while using it must still fail (`tricks.test.ts`)
- Nitro pushes the car (`nitroKick`, then `nitroPush`), it does not raise the engine's top speed. It works in the air and on loops
- Open maps (rooftops, seabed, kitchen, funfair) have `open` or `gadgets` in `themes.ts`, no rocks, crates or logs, and may have real gaps in the road. Keep each one different in how it drives, not only how it looks
- Each pricier car must beat the one before it, up to 1,000,000 coins (tested). The shop lists cheapest first
- Jobs (`Jobs.ts`) live in the save and hand out the next kind in order; finished ones are swapped when the next run or the garage opens. Medals (`Medals.ts`) are worked out from the best distance, so nothing extra is saved
- Police chase (`Police.ts`): real cars on the same road, driven by `autopilot.ts` (which also drives the tests' careful driver). They pass through the player's car and never shove it, so a crash stays the player's fault; bumps only dent. Their tuning is `CRUISER` plus `policeTuning`, everything else is in `chase`. Bests are kept apart (`save.chase`) and a chase wins no medals. The lights must stay under three flashes a second, and steady for people who asked for less motion
- Gadgets (`GIZMOS` in `tuning.ts`, `Gizmos.ts`) fit any car, three at a time, and must stay optional: with every set of them, holding gas must still fail and the careful driver must still get through (`gizmos.test.ts`). `GizmoView.ts` draws the ones that are worn
- Gadgets belong to one car (`gizmosOf` and `fittedOf` in `SaveStore.ts`). A crate gives each to a random car the player owns, passing over cars whose copy is full, and fits it if there is room
- Upgrade and boost prices follow the car's price (`priceFactor` in `Upgrades.ts`, `workshop` in `tuning.ts`)
- Crates (`Crates.ts`) cost game coins only, never real money. Show the true odds, worked out from `CRATES`. Spares must never pay back a crate
- Rare finds put on a show (`Rift.ts`, shader in `riftShader.ts`, times and colours in `SPECTACLE`). It has one flash only, a tap skips it, and it never runs for people who asked for less motion. It draws fewer pixels on slow phones and stops drawing when it is over
- The dare (`Daily.ts`) is worked out from the date alone, so everybody gets the same one. It lends the car, keeps its own best and never touches the player's bests or medals. A new twist needs a check that the careful driver still reaches the third prize
- `DriveScene.ride` is what is being driven (own or lent). Use it for the run, never `save.car` or `save.map`
- The ghost (`Trail.ts`, `GhostView.ts`) is the best run on the same seed, car and map. Only the dare's is saved
- Trophies (`Trophies.ts`) are counted with `tell()` and paid when collected
- Coins and cans are collected by touch (`Car.touches`), so place them where a car can reach them
- Never redraw art every frame. Skip hidden pixels in the backdrop
- The garage (`Garage.ts`) has a home view and pages that take the whole screen. The menu is a dock along the bottom of the home view only, made of rendered pictures (`art/menu.py`), so browser tests open a page with `openPage` (`tests/play/menu.mjs`). Look: dark plates, one amber accent for go, buy and chosen, leaning buttons, headings in Kanit (`--show`), the rest in Barlow Condensed. The leaning plate is the button's `::before`, or `::after` when it shows a price. While something locked is looked at, Unlock takes the place of Drive
- The nitro button sits above the brake at any pedal size, for the thumb that is not on the gas
- The driver's look (`src/config/looks.ts`) is only for show. Driver pictures are pale, with a `-mask` beside each; `driverLook.ts` tints them once per change, `portrait.ts` draws the garage's big picture
- Pedals are pictures per car (`art/pedals.py`, `<car>-gas` and `<car>-brake`)
- No words on or beside the pedals
- The Tax Evader has a closed roof (`chassis.open` in `tuning.ts`). It stays on until the run ends: landing on it is a wreck, and it comes off then (`Car.wreck`). Its roof is a separate picture (`<car>-roof`, `-roof-back`)
- Every car sheds parts (`Parts.ts`): a knock loosens one, it hangs, it drops. They are cut out of the model by `layers(..., parts=...)` in `art/cars.py`, which also writes `src/config/parts.json`. Never edit that file by hand
- Bodywork is soft (`Crumple.ts`): dents move both the picture (`SoftPicture.ts`) and the collision outline. Damage and smoke are for show and never slow the car
- Each car's engine note is its `voice` in `tuning.ts` (the Tax Evader is `layered`: one loop per engine speed and load, kept in step; it also has a turbo and anti-lag, whose bangs light the exhaust in `DamageView.backfire`); maps set the wind and tyre noise there too. Phone speakers play almost nothing below 400 Hz, so every sound needs something above that. Nothing may play before the first tap, when paused or when muted
- The dials sit in one dashboard between the pedals; `camera.dashboard` keeps the road above it
- No real car makers' names, badges or copied shapes
- Cars and maps are unlocked with coins. Each is a price plus differences from the base values in `CARS` and `MAPS` (`tuning.ts`), pictures (`art/cars.py`, `art/scenery.py`, `art/ground.py`) listed in `cars.ts` or `themes.ts` and a name (`names.ts`). Upgrades belong to a car, best distances to a map
- A new car or map must pass the `fairness*Cars` tests
- Do not add multiplayer or accounts yet, but do not make them hard to add
- Phaser stays on 3.x. Planck stays on 1.4.2 while the project uses Node 22

## GitHub safety (strict)

- Before creating any workflow or pushing, read GitHub's current Terms of Service, Acceptable Use Policies, Additional Product Terms (Actions and Pages) and Pages limits. Tell the owner about anything that could be a problem. If they cannot be opened, say so and stop
- Never set up or run a VPN, proxy, tunnel, remote desktop, crypto miner, scraper, bot or server in GitHub Actions, Codespaces or anywhere else on GitHub
- Actions may only build and deploy this game, never run tests. No scheduled jobs, no self-triggering workflows, minimum permissions, official GitHub actions only, 10 minute job timeout
- No automated starring, following, issues, or bulk commits or repos
- Never commit passwords, tokens or keys. Check for them before every push (`npm run secrets`)
- No copied code, art, sounds or names from other games. Only use dependencies whose licences allow it, and list them in the README
- Keep the published site small, with no payments, logins or data collection
- Never create another GitHub account or try to get around a restriction. If GitHub shows a warning or blocks something, stop and tell the owner
- Ask the owner before creating a repo, before the first push, and before changing any workflow
- The owner approved pushing to the working branch and to `main` (which deploys) without asking, once every local check passes

## Testing (strict)

- Do all testing on the local machine. Never use GitHub, GitHub Actions or the live site to test or debug
- Before each commit, run the type check, automated tests and production build locally, and fix every failure
- Keep automated tests for terrain generation, fuel, coins, upgrades and save data
- Play the game in a local headless browser: drive, flip, crash, run out of fuel, restart, buy an upgrade. Look at the screenshots and check for console errors
- Test phone landscape and desktop sizes, including touch
- Test the production build locally with the GitHub Pages base path, including offline mode
- Only push once everything passes locally, and never push just to see if something works
- If a deploy fails, reproduce and fix it locally before pushing again
- Say what was tested and what could not be. Never call something done until it passes everything here
