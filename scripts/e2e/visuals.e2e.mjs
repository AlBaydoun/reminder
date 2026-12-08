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

// ── The Galaxy ──────────────────────────────────────────────────────────
const shaderErrors = [];
page.on('console', (message) => {
  if (/THREE\.WebGLProgram|shader error|WebGL: INVALID/i.test(message.text())) shaderErrors.push(message.text().slice(0, 200));
});
await page.goto(`${BASE}galaxy`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.galaxy-label', { timeout: 20000 });
await page.waitForTimeout(5000);
check('the Galaxy draws its worlds without a shader error', shaderErrors.length === 0, shaderErrors[0] ?? '');

// What is on the canvas: a dark sky with bright, coloured things in it.
const canvasPng = await page.locator('.view--galaxy canvas, canvas').first().screenshot();
const pixels = await page.evaluate(async (b64) => {
  const img = new Image();
  img.src = `data:image/png;base64,${b64}`;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0);
  const { data } = ctx.getImageData(0, 0, c.width, c.height);
  let bright = 0;
  let warm = 0;
  const hues = new Set();
  for (let i = 0; i < data.length; i += 16) {
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    if (max > 150) bright++;
    if (r > 220 && g > 170 && b < 190 && r - b > 50) warm++;
    if (max > 110 && max - min > 60) hues.add(max === r ? 'r' : max === g ? 'g' : 'b');
  }
  return { bright, warm, hues: [...hues].sort().join('') };
}, canvasPng.toString('base64'));
// One sample in four pixels each way is read, so 60 samples is a warm, bright
// patch of about a thousand pixels: a disc some 35px across at the least.
check('there is a sun at the centre', pixels.warm >= 60, `${pixels.warm} warm bright samples`);
check('and worlds in more than one colour', pixels.hues.length >= 2 && pixels.bright > 600, `hues ${pixels.hues}, ${pixels.bright} bright samples`);

const labels = await page.locator('.galaxy-label').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height));
check('every world is named at a readable size', labels.length >= 4 && labels.every((h) => h >= 22), `${labels.length} labels, smallest ${Math.round(Math.min(...labels))}px`);
await shot('visuals-galaxy');

// An orbit stays where it is put (the camera used to drift home again).
const labelX = () => page.locator('.galaxy-label').first().evaluate((el) => el.getBoundingClientRect().x);
const before = await labelX();
const stage = await page.locator('canvas').first().boundingBox();
await page.mouse.move(stage.x + stage.width * 0.5, stage.y + stage.height * 0.75);
await page.mouse.down();
await page.mouse.move(stage.x + stage.width * 0.72, stage.y + stage.height * 0.75, { steps: 12 });
await page.mouse.up();
await page.waitForTimeout(900);
const turned = await labelX();
await page.waitForTimeout(2600);
const later = await labelX();
check('dragging turns the view', Math.abs(turned - before) > 30, `${Math.round(before)} → ${Math.round(turned)}px`);
check('and it stays turned', Math.abs(later - turned) < Math.abs(turned - before) * 0.35, `${Math.round(turned)} → ${Math.round(later)}px`);

// ── Empty screens are drawn, not blank ──────────────────────────────────
await page.goto(`${BASE}garden`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.empty-state', { timeout: 10000 });
check('an empty garden has a drawing of one', (await page.locator('.empty-art--sprout').count()) === 1);
await page.goto(`${BASE}habits`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.empty-state', { timeout: 10000 });
check('and so do habits', (await page.locator('.empty-art--loop').count()) === 1);
const floats = await page.locator('.empty-art__float').evaluate((el) => getComputedStyle(el).animationName);
check('it bobs gently', floats === 'empty-float', floats);
await shot('visuals-empty');

// ── Medals ──────────────────────────────────────────────────────────────
await page.goto(`${BASE}list`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.item-row', { timeout: 10000 });
await page.waitForTimeout(800);
await page.locator('.item-row').filter({ has: page.locator('.item-row__chevron--empty') }).first().locator('.item-row__check').click();
for (let i = 0; i < 10; i++) {
  await page.waitForTimeout(500);
  const card = page.locator('.celebration-card, .levelup');
  if (await card.count()) await card.first().click().catch(() => undefined);
}
await page.goto(`${BASE}progress`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.medal-grid', { timeout: 10000 });
await page.waitForTimeout(1500);
const earned = page.locator('.medal-grid .medal.is-unlocked').first();
check('an earned medal is struck in metal', (await earned.locator('.medal__rim path').count()) === 1 && (await earned.locator('.medal__shine').count()) === 1);
check('a locked one still shows how close it is', (await page.locator('.medal-grid .medal.is-locked .medal__fill').count()) > 10);
await earned.scrollIntoViewIfNeeded();
const medal = await earned.boundingBox();
await page.mouse.move(medal.x + medal.width * 0.85, medal.y + medal.height * 0.2);
await page.waitForTimeout(300);
const tilt = await earned.evaluate((el) => el.style.getPropertyValue('--tilt-y'));
check('it tips toward the pointer', parseFloat(tilt) > 4, tilt);
await shot('visuals-medal');
await page.mouse.move(2, 2);
await page.waitForTimeout(200);
check('and settles when the pointer leaves', (await earned.evaluate((el) => el.style.getPropertyValue('--tilt-y'))) === '');

await finish(browser, errors, failures, 'VISUALS HOLD');
