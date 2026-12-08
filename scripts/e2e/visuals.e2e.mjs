// The look of things: the sky over Today, the slim sound prompt, and headers
// that hold their shape on a phone.
import { BASE, checker, finish, launch, signUp } from './harness.mjs';

const { browser, page, errors } = await launch({ width: 1280, height: 900 });
const { check, failures } = checker();
const shots = process.env.E2E_SHOTS;
const shot = async (name) => shots && page.screenshot({ path: `${shots}/${name}.png` });

console.log('visuals\n');
await signUp(page, 'visuals');

// ── The sky over Today ──────────────────────────────────────────────────
await page.waitForSelector('.sky', { timeout: 10000 });
const clock = await page.evaluate(() => {
  const d = new Date();
  return d.getHours() + d.getMinutes() / 60;
});
const expected = clock < 5 || clock >= 20 ? 'night' : clock < 7.5 ? 'dawn' : clock < 17 ? 'day' : 'dusk';
check('Today opens under a sky', (await page.locator('.sky').count()) === 1);
check('showing the time of day it is', (await page.locator('.sky').getAttribute('data-phase')) === expected, `${clock.toFixed(1)}h → ${expected}`);
// Away from sunrise and sunset, exactly one of the two is up.
if (Math.abs(clock - 6) > 0.2 && Math.abs(clock - 18) > 0.2) {
  const sunUp = (await page.locator('.sky__sun[data-up]').count()) === 1;
  const moonUp = (await page.locator('.sky__moon[data-up]').count()) === 1;
  check('with the sun up by day and the moon by night', sunUp === (clock > 6 && clock < 18) && moonUp !== sunUp, `sun ${sunUp}, moon ${moonUp}`);
}
check('the greeting sits in it, in white', (await page.locator('.sky .view__title--hero').evaluate((el) => getComputedStyle(el).color)) === 'rgb(255, 255, 255)');
check('stars, clouds and hills are drawn', (await page.locator('.sky__star').count()) === 46 && (await page.locator('.sky__cloud').count()) === 3
  && (await page.locator('.sky__hills path').count()) === 2);
const moon = await page.locator('.sky__moon path').getAttribute('d');
check('the moon has a phase', /^M0 -10 A10 10/.test(moon ?? ''), moon);
const drift = await page.locator('.sky__cloud-track').first().evaluate((el) => getComputedStyle(el).animationName);
check('the clouds drift', drift === 'sky-drift', drift);

// The layers shift against each other under a mouse.
const sky = await page.locator('.sky').boundingBox();
const hillsAt = () => page.locator('.sky__hills').evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m41);
await page.mouse.move(sky.x + sky.width * 0.5, sky.y + sky.height * 0.5);
await page.waitForTimeout(700);
const centre = await hillsAt();
await page.mouse.move(sky.x + sky.width * 0.95, sky.y + sky.height * 0.5, { steps: 6 });
await page.waitForTimeout(900);
const right = await hillsAt();
check('the hills slide against the pointer', right < centre - 4, `${centre.toFixed(1)} → ${right.toFixed(1)}px`);
await shot('visuals-sky');

// Stillness when asked for.
await page.emulateMedia({ reducedMotion: 'reduce' });
await page.waitForTimeout(300);
const still = await page.locator('.sky__cloud-track').first().evaluate((el) => getComputedStyle(el).animationName);
check('under reduced motion the sky holds still', still === 'none', still);
await page.emulateMedia({ reducedMotion: 'no-preference' });

// ── The sound prompt ────────────────────────────────────────────────────
// Until the first tap after a load, the app asks for sound — in a pill.
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForSelector('.audio-unlock', { timeout: 10000 });
await page.waitForTimeout(1800);
const pill = await page.locator('.audio-unlock').boundingBox();
check('the sound prompt is a slim pill', pill.height <= 52 && pill.width <= 420, `${Math.round(pill.width)}×${Math.round(pill.height)}`);
check('that still says why, for a screen reader and on hover', ((await page.locator('.audio-unlock').getAttribute('title')) ?? '').length > 20
  && (await page.locator('.audio-unlock .sr-only').count()) === 1);

await page.setViewportSize({ width: 390, height: 844 });
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForSelector('.audio-unlock', { timeout: 10000 });
await page.waitForTimeout(1800);
const small = await page.locator('.audio-unlock').boundingBox();
const share = (small.width * small.height) / (390 * 844);
check('on a phone it covers almost nothing', share < 0.035, `${(share * 100).toFixed(1)}% of the screen`);
await shot('visuals-phone-today');
await page.locator('.audio-unlock .btn').click();
await page.waitForTimeout(600);
check('and one tap puts it away', (await page.locator('.audio-unlock').count()) === 0);

// ── Headers on a phone ──────────────────────────────────────────────────
await page.locator('.tabbar__item').nth(1).click(); // any in-app move re-renders the shell
await page.goto(`${BASE}list`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.view__sub', { timeout: 10000 });
await page.waitForTimeout(1200);
const sub = await page.locator('.view__sub').first().boundingBox();
check('a subtitle keeps its width beside a control', sub.width >= 240 && sub.height <= 70, `${Math.round(sub.width)}×${Math.round(sub.height)}`);
const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
check('with no sideways scrolling', overflow <= 1, `${overflow}px`);
await shot('visuals-phone-list');
await page.setViewportSize({ width: 1280, height: 900 });

await finish(browser, errors, failures, 'VISUALS HOLD');
