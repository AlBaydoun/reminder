// Earn each kind of celebration for real, and catch it on screen.
import { BASE, checker, finish, launch, signUp } from './harness.mjs';

const { browser, page, errors } = await launch({ width: 1100, height: 860 });
const { check, failures } = checker();
const shots = process.env.E2E_SHOTS;

console.log('celebrations\n');
await signUp(page, 'celebrate');
await page.goto(`${BASE}list`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);

const leaves = () =>
  page.locator('.item-row').filter({ has: page.locator('.item-row__chevron--empty') })
    .filter({ has: page.locator('.item-row__check:not(.is-done):not([disabled])') });

// ── the first completion ───────────────────────────────────────────────────
const first = leaves().first();
const box = await first.locator('.item-row__check').boundingBox();
await first.locator('.item-row__check').click();
await page.waitForTimeout(160);

const chip = page.locator('.xp-chip').first();
check('a +XP chip appears', (await chip.count()) > 0, (await chip.textContent().catch(() => ''))?.trim());
const chipBox = await chip.boundingBox().catch(() => null);
const near = chipBox && box && Math.abs(chipBox.x + chipBox.width / 2 - (box.x + box.width / 2)) < 60;
check('right where the tap landed', Boolean(near),
  chipBox && box ? `chip at ${Math.round(chipBox.x)}, tap at ${Math.round(box.x)}` : 'no box');

const painted = await page.evaluate(() => {
  const c = document.querySelector('.particle-canvas');
  if (!c) return -1;
  const ctx = c.getContext('2d');
  const d = ctx.getImageData(0, 0, c.width, c.height).data;
  let lit = 0;
  for (let i = 3; i < d.length; i += 4 * 16) if (d[i] > 0) lit++;
  return lit;
});
check('and particles burst', painted > 0, `${painted} sampled pixels lit`);
if (shots) await page.screenshot({ path: `${shots}/celebrate-burst.png` });

// The first completion is also the first achievement.
await page.waitForTimeout(500);
const card = page.locator('.celebration-card');
check('the first achievement gets a card', (await card.count()) > 0, (await card.textContent().catch(() => ''))?.replace(/\s+/g, ' ').trim());
if (shots) await page.screenshot({ path: `${shots}/celebrate-achievement.png` });
const blocking = await page.evaluate(() => {
  const el = document.elementFromPoint(window.innerWidth / 2, window.innerHeight - 80);
  return el?.closest('.celebration-card, .levelup') ? 'blocked' : 'free';
});
check('the card does not cover the page', blocking === 'free', blocking);
// Cards queue — one completion can earn two achievements — so closing one may
// reveal the next. What must happen is that *this* card goes.
const firstText = (await card.textContent())?.trim();
await card.click();
await page.waitForTimeout(500);
const stillThere = await page.locator('.celebration-card').filter({ hasText: firstText ?? '' }).count();
check('and closes at a tap', stillThere === 0, `"${firstText?.slice(0, 40)}"`);

// Cards dismiss themselves too, so nothing queued behind them is stranded.
let waited = 0;
while ((await page.locator('.celebration-card').count()) && waited < 12000) {
  await page.waitForTimeout(250);
  waited += 250;
}
check('queued cards clear themselves without a tap', (await page.locator('.celebration-card').count()) === 0, `${waited} ms`);

// The particle loop must stop once the bursts are over — no idle frame loop.
await page.waitForTimeout(2500);
const idle = await page.evaluate(() => new Promise((resolve) => {
  const c = document.querySelector('.particle-canvas');
  const ctx = c.getContext('2d');
  const d = ctx.getImageData(0, 0, c.width, c.height).data;
  let lit = 0;
  for (let i = 3; i < d.length; i += 4 * 16) if (d[i] > 0) lit++;
  resolve(lit);
}));
check('the canvas is clear once the burst is done', idle === 0, `${idle} pixels left`);

// ── keep going until the goal and a level ──────────────────────────────────
let sawGoal = false;
let sawLevel = false;
for (let i = 0; i < 9 && !(sawGoal && sawLevel); i++) {
  const next = leaves().first();
  if (!(await next.count())) break;
  await next.locator('.item-row__check').click();
  for (let t = 0; t < 8; t++) {
    await page.waitForTimeout(250);
    if (!sawGoal && (await page.locator('.celebration-card').filter({ hasText: /goal/i }).count())) {
      sawGoal = true;
      if (shots) await page.screenshot({ path: `${shots}/celebrate-goal.png` });
    }
    if (!sawLevel && (await page.locator('.levelup').count())) {
      sawLevel = true;
      await page.waitForTimeout(700);
      if (shots) await page.screenshot({ path: `${shots}/celebrate-levelup.png` });
      const text = (await page.locator('.levelup__title').textContent())?.trim();
      check('a new level takes the screen', /2/.test(text ?? ''), text);
      await page.locator('.levelup').click();
      // Measured rather than slept on: the exit is a 250 ms fade, which this
      // software-rendered browser can stretch past a fixed half-second wait.
      const tappedAt = Date.now();
      while ((await page.locator('.levelup').count()) > 0 && Date.now() - tappedAt < 1500) await page.waitForTimeout(50);
      const gone = Date.now() - tappedAt;
      check('and gives it back at a tap', (await page.locator('.levelup').count()) === 0, `gone in ${gone} ms`);
    }
    // Clear any card so the next one can show.
    if (await page.locator('.celebration-card').count()) await page.locator('.celebration-card').click().catch(() => undefined);
  }
}
check('reaching the daily goal is celebrated', sawGoal);
check('levelling up is celebrated', sawLevel);

// ── reduced motion: still told, nothing flies ──────────────────────────────
await page.emulateMedia({ reducedMotion: 'reduce' });
await page.waitForTimeout(2000);
const before = await page.evaluate(() => document.querySelectorAll('.particle-canvas').length);
const more = leaves().first();
if (await more.count()) {
  await more.locator('.item-row__check').click();
  await page.waitForTimeout(150);
  const lit = await page.evaluate(() => {
    const c = document.querySelector('.particle-canvas');
    if (!c) return 0;
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4 * 16) if (d[i] > 0) n++;
    return n;
  });
  check('under reduced motion there are no particles', lit === 0, `${lit} lit, canvases ${before}`);
  check('but the +XP is still shown', (await page.locator('.xp-chip').count()) > 0);
}

await finish(browser, errors, failures, 'CELEBRATIONS WORK');
