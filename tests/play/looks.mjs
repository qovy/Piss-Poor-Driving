// The driver's wardrobe, secret codes, every car with its own pedals, and holding a finger down without selecting text.
import { createRequire } from 'node:module';
import { preview } from 'vite';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright');
const SHOTS = new URL('./shots/', import.meta.url).pathname;
const server = await preview({ preview: { port: 4187, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch();
let bad = 0;
const check = (name, ok, more = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', name, more); };
const url = `http://localhost:4187${server.config.base}?debug&seed=3`;

async function phone() {
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, serviceWorkers: 'block' });
  const page = await context.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(url);
  await page.waitForFunction(() => window.ppd?.ready);
  const drawn = (words) => page.waitForFunction((w) => document.querySelector('.ride').dataset.shown === w, words);
  await drawn('banger guy 2 1 0 helmet');
  await page.tap('[data-tab=driver]');
  await drawn('banger guy 2 1 0 helmet close');
  await page.screenshot({ path: `${SHOTS}looks-guy.png` });
  check('driver page fits the phone', await page.evaluate(() => { const c = document.querySelector('.looks'); return c.scrollHeight <= c.clientHeight + 1 && c.scrollWidth <= c.clientWidth; }));
  check('choices are big enough to tap', await page.evaluate(() => [...document.querySelectorAll('.choices button')].every((b) => { const r = b.getBoundingClientRect(); return r.width >= 28 && r.height >= 36; })));
  for (const pick of ['body-girl', 'skin-4', 'hair-5', 'shirt-4', 'hat-crown']) await page.tap(`[data-look=${pick}]`);
  await drawn('banger girl 4 5 4 crown close');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${SHOTS}looks-girl.png` });
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('piss-poor-driving.save')).look);
  check('the look is saved', JSON.stringify(saved) === JSON.stringify({ body: 'girl', skin: 4, hair: 5, shirt: 4, hat: 'crown' }), JSON.stringify(saved));
  await page.reload();
  await page.waitForFunction(() => window.ppd?.ready);
  await drawn('banger girl 4 5 4 crown');
  check('and is still there after a reload', true);
  await page.evaluate(() => { const { cars } = window.ppd.save.data; for (const id of ['trolley', 'bathtub', 'icecream', 'roadster', 'shark', 'evader']) cars[id] = { engine: 0, suspension: 0, tyres: 0, tank: 0 }; });
  const cdp = await context.newCDPSession(page), pedals = new Set();
  const hats = ['crown', 'duck', 'cone', 'beanie', 'cowboy', 'none', 'helmet'];
  for (const [i, car] of ['banger', 'trolley', 'bathtub', 'icecream', 'roadster', 'shark', 'evader'].entries()) {
    await page.evaluate(([c, hat, body]) => { const s = window.ppd; s.save.data.car = c; Object.assign(s.save.data.look, { hat, body }); s.garage.open(); }, [car, hats[i], i % 2 ? 'guy' : 'girl']);
    await page.waitForFunction((c) => document.querySelector('.ride').dataset.shown.startsWith(`${c} `), car);
    await page.waitForTimeout(250);
    await page.screenshot({ path: `${SHOTS}garage-${car}.png` });
    await page.tap('.garage footer .primary');
    await page.waitForFunction(() => window.ppd.ready && !window.ppd.garage.visible);
    const art = await page.evaluate(() => ['gas', 'brake'].map((k) => document.querySelector(`.pedal.${k}`).style.backgroundImage).join());
    check(`${car}: has its own pedals`, art.includes(`${car}-gas`) && art.includes(`${car}-brake`) && !pedals.has(art));
    pedals.add(art);
    if (!i) check('nothing is written by the pedals, and the gas bobs until pressed', await page.evaluate(() => !document.querySelector('.hint') && document.querySelector('.pedal.gas').classList.contains('nudge')));
    const b = await page.evaluate(() => { const p = document.querySelector('.pedal.gas'), r = p.parentElement.getBoundingClientRect(), s = getComputedStyle(p); return { x: r.right - parseFloat(s.right) - parseFloat(s.width), y: r.bottom - parseFloat(s.bottom) - parseFloat(s.height), width: parseFloat(s.width), height: parseFloat(s.height) }; });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x + b.width / 2, y: b.y + b.height * .65 }] });
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${SHOTS}drive-${car}.png` });
    check(`${car}: drives, and holding the gas selects nothing`, await page.evaluate(() => window.ppd.sim.car.position.x > 1 && getSelection().isCollapsed));
    if (car === 'evader') {
      await page.evaluate(() => { window.ppd.sim.headHit = true; });
      await page.waitForTimeout(700);
      check('the driver falls out', await page.evaluate(() => window.ppd.sim.state === 'crashed' && window.ppd.sim.car.driver.limp));
      await page.screenshot({ path: `${SHOTS}looks-crash.png` });
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }
  // iPhones only skip the text magnifier if the touch itself is cancelled.
  const held = await page.evaluate(() => ['.pedal.gas', '.pedal.brake', '.hud', '#game canvas', '.garage footer .primary'].map((s) => !document.querySelector(s).dispatchEvent(new Event('touchstart', { bubbles: true, cancelable: true }))));
  check('touches on the game are cancelled, buttons still click', held.join() === 'true,true,true,true,false', held.join());
  check('no text on or in the pedals', await page.evaluate(() => [...document.querySelectorAll('.pedal')].every((p) => !p.textContent && p.getAttribute('aria-label'))));
  check('phone has no page errors', errors.length === 0, errors.join(' | '));
  await context.close();
}

/** Real codes stay out of the project, so the paying one here is a stand-in. */
async function codes(name, viewport, touch) {
  const context = await browser.newContext({ viewport, isMobile: touch, hasTouch: touch, deviceScaleFactor: 2, serviceWorkers: 'block' });
  const page = await context.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(url);
  await page.waitForFunction(() => window.ppd?.ready);
  const says = (text) => page.waitForFunction((t) => document.querySelector('.codes p').textContent.includes(t), text);
  await page.click('.redeem');
  check(`${name}: codes page fits`, await page.evaluate(() => { const c = document.querySelector('.codes'); return c.scrollHeight <= c.clientHeight + 1 && c.scrollWidth <= c.clientWidth && [...document.querySelectorAll('.keys button')].every((b) => { const r = b.getBoundingClientRect(); return Math.min(r.width, r.height) >= 28 && r.right <= innerWidth && r.bottom <= innerHeight; }); }));
  for (const k of 'NOPE') await page.click(`.keys button:text-is("${k}")`);
  await page.click('.entry .buy');
  await says('not a code');
  await page.screenshot({ path: `${SHOTS}codes-${name}.png` });
  check(`${name}: a wrong code pays nothing`, await page.evaluate(() => window.ppd.save.data.coins === 0));
  await page.click('.keys button:text-is("Clear")');
  await page.evaluate(() => { const { garage, save } = window.ppd; garage.hooks.redeem = async (c) => { if (c !== 'PRETEND7') return 'wrong'; save.data.coins += 5000; return 5000; }; });
  await page.keyboard.type('pretend78');
  await page.keyboard.press('Backspace');
  check(`${name}: a keyboard types codes and does not start the game`, await page.locator('.codes output').innerText() === 'PRETEND7' && await page.locator('.garage').isVisible());
  await page.keyboard.press('Enter');
  await says('5,000 coins');
  check(`${name}: a good code pays at once`, await page.locator('.purse').innerText() === '5,000' && await page.locator('.garage').isVisible());
  await page.click('[data-tab=upgrades]');
  check(`${name}: codes page has no errors`, !await page.locator('.codes').isVisible() && errors.length === 0, errors.join(' | '));
  await context.close();
}

async function other(name, viewport, touch) {
  const context = await browser.newContext({ viewport, isMobile: touch, hasTouch: touch, serviceWorkers: 'block' });
  const page = await context.newPage();
  await page.goto(url);
  await page.waitForFunction(() => window.ppd?.ready);
  await page.click('[data-tab=driver]');
  await page.click('[data-look=body-girl]');
  await page.waitForFunction(() => document.querySelector('.ride').dataset.shown === 'banger girl 2 1 0 helmet close');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${SHOTS}looks-${name}.png` });
  check(`${name}: wardrobe is inside the screen`, await page.evaluate(() => [...document.querySelectorAll('.looks button, .tabs button')].every((b) => { const r = b.getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1; })));
  await context.close();
}
await Promise.all([codes('phone', { width: 844, height: 390 }, true), codes('small', { width: 667, height: 375 }, true), codes('upright', { width: 390, height: 844 }, true), codes('desktop', { width: 1440, height: 900 }, false), codes('narrow', { width: 700, height: 900 }, false)]);
await Promise.all([phone(), other('desktop', { width: 1440, height: 900 }, false), other('upright', { width: 390, height: 844 }, true), other('narrow', { width: 700, height: 900 }, false)]);
await browser.close(); await server.close();
process.exit(bad ? 1 : 0);
