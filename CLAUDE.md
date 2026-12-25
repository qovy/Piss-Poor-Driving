# Piss Poor Driving

2D hill-driving browser game. TypeScript, Vite, Phaser 3 (rendering), Planck.js (physics). No backend; progress goes in localStorage. Tone: goofy, sarcastic, cartoonish. No gore, no toilet or sexual jokes.

## Commands

- `npm run dev`: local dev server
- `npm run check`: type check, unit tests, production build, secret scan. Must pass before every commit
- `npm run play`: plays the built game in a local headless browser and saves screenshots in `tests/play/shots/`. Look at them
- `npm run playtest-page -- <file.html>`: one-file build for private playtesting

Address options: `?debug` exposes `window.ppd` to the browser tests, `?seed=3` replays a road.

## Structure

- `src/config/tuning.ts`: every physics and tuning value. Never hard-code one elsewhere. The debug panel builds itself from this file
- `src/physics/`: car, driver, terrain collision. `src/terrain/`: seeded road and chunks
- `src/game/Simulation.ts`: one run, with no Phaser or browser code, so tests can drive it
- `src/render/`: drawing only, reads the simulation. `src/ui/`: HTML overlay. `src/input/`: keyboard and touch
- `src/scenes/DriveScene.ts`: wires the parts together; holds no rules. `BackdropScene.ts`: parallax sky, skips hidden pixels
- `tests/unit/`: Vitest. `tests/play/`: Playwright scripts, local only

## Conventions

- World units are metres, Y up. Rendering converts with `px()` and flips Y
- Physics runs at a fixed step; rendering blends between steps
- Road slope is capped by the generator, and the fairness tests prove a stock car can drive it. Keep it that way: a crash must be the player's fault
- Cache drawn art as textures; do not redraw it every frame
- Cars and maps are unlocked with coins. Each is a price plus differences from the base values in `CARS` and `MAPS` (`tuning.ts`), a drawing (`carArt.ts`, `themes.ts`) and a name (`Garage.ts`). Upgrades belong to a car, best distances to a map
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
- The owner approved backup pushes to the working branch once local checks pass. Pushing to `main` or deploying needs a separate OK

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
