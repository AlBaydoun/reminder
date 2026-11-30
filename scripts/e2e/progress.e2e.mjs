// Finishing something should pay out at once, and show up everywhere it is shown.
import { BASE, checker, finish, launch, signUp } from './harness.mjs';

const { browser, page, errors } = await launch();
const { check, failures } = checker();
const shots = process.env.E2E_SHOTS;

console.log('progress\n');
await signUp(page, 'progress');

check('the HUD is on Today', (await page.locator('.progress-hud').count()) > 0);
const levelBefore = (await page.locator('.progress-hud__level-text strong').textContent())?.trim();
check('a new account starts at level 1', /1\b/.test(levelBefore ?? ''), levelBefore);
const goalBefore = (await page.locator('.progress-hud__goal-count').textContent())?.trim();
check('and an empty goal', goalBefore?.startsWith('0/'), goalBefore);

// Finish a task from the list.
await page.goto(`${BASE}list`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);
// A leaf task (no chevron), so a category's cascade does not muddy the count.
const leaf = page.locator('.item-row').filter({ has: page.locator('.item-row__chevron--empty') }).first();
await leaf.locator('.item-row__check:not([disabled])').click();
await page.waitForTimeout(1500);

await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);
const goalAfter = (await page.locator('.progress-hud__goal-count').textContent())?.trim();
check('finishing a task moves the goal ring', goalAfter?.startsWith('1/'), `${goalBefore} → ${goalAfter}`);
const fill = await page.locator('.progress-hud__bar-fill').evaluate((el) => el.style.width);
check('and the XP bar', parseFloat(fill) > 3, `bar at ${fill}`);
check('and lights the streak', (await page.locator('.progress-hud__streak.is-lit').count()) > 0);
const hudStreak = (await page.locator('.progress-hud__streak strong').textContent())?.trim();
check('the HUD streak is exactly one day', hudStreak === '1', `"${hudStreak}"`);
if (shots) await page.screenshot({ path: `${shots}/progress-hud.png` });

// The progress screen agrees, and the first achievement is earned.
await page.locator('.progress-hud').click();
await page.waitForTimeout(2500);
check('the HUD opens the progress screen', page.url().endsWith('/progress'), page.url());
const medals = await page.locator('.medal-card').count();
check('every achievement is shown, locked or not', medals === 21, `${medals} medals`);
const unlocked = await page.locator('.medal.is-unlocked').count();
check('finishing one task unlocks the first', unlocked >= 1, `${unlocked} unlocked`);
// Compare the numbers exactly. Reading the whole card's text would run the
// value into its label ("1" + "1-day streak" = "11-day streak") and a loose
// pattern would pass whatever the streak actually was.
const streakHere = (await page.locator('.progress-stat__value').first().textContent())?.trim();
check('the streak here is exactly one day', streakHere === '1', `"${streakHere}"`);
if (shots) await page.screenshot({ path: `${shots}/progress-view.png`, fullPage: true });

// It survives a reload — derived from the server's log, not from memory.
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForTimeout(3500);
check('progress comes back after a reload', (await page.locator('.medal.is-unlocked').count()) >= 1);

await finish(browser, errors, failures, 'PROGRESS WORKS');
