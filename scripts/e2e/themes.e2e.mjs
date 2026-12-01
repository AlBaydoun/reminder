// Colour themes, the icon picker, and the small motions that answer a tap.
import { BASE, checker, finish, launch, signUp } from './harness.mjs';

const { browser, context, page, errors } = await launch({ width: 1280, height: 900 });
const { check, failures } = checker();
const shots = process.env.E2E_SHOTS;
const shot = async (name) => shots && page.screenshot({ path: `${shots}/${name}.png` });
const API = new URL('/api', BASE).href;
const accentNow = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim());

console.log('themes\n');
const email = await signUp(page, 'themes');

// ── Colour themes ───────────────────────────────────────────────────────
await page.goto(`${BASE}settings`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2000);
check('six colour themes to choose from', (await page.locator('.accent-swatch').count()) === 6);
check('Nebula to start with', (await page.locator('.accent-swatch[aria-checked="true"]').textContent())?.trim() === 'Nebula');
await page.locator('.accent-swatch', { hasText: 'Sunset' }).click();
await page.waitForTimeout(500);
check('choosing Sunset recolours the app', (await accentNow()) === '#ffb066', await accentNow());
const primary = await page.locator('.btn-primary').first().evaluate((el) => getComputedStyle(el).backgroundImage);
check('buttons included', /255, 176, 102/.test(primary), primary.slice(0, 80));
await shot('theme-sunset');

await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);
check('it is still Sunset after a reload', (await accentNow()) === '#ffb066');

// Light mode has its own, darker accents — readable on white — and white button text.
await page.locator('.segmented').nth(1).getByRole('tab').nth(1).click();
await page.waitForTimeout(600);
check('in light mode the accent darkens to stay readable', (await accentNow()) === '#a14d00', await accentNow());
const ink = await page.locator('.btn-primary').first().evaluate((el) => getComputedStyle(el).color);
check('and buttons carry white text', ink === 'rgb(255, 255, 255)', ink);
await shot('theme-sunset-light');
await page.locator('.segmented').nth(1).getByRole('tab').nth(0).click();
await page.waitForTimeout(400);

// The choice belongs to the account: a fresh browser signed in to it gets it too.
const fresh = await browser.newContext({ viewport: { width: 1000, height: 800 } });
const other = await fresh.newPage();
await other.goto(BASE, { waitUntil: 'domcontentloaded' });
await other.waitForTimeout(1500);
await other.locator('input[type="email"]').first().fill(email);
await other.locator('input[type="password"]').first().fill('correct-horse-battery');
await other.getByRole('button', { name: /sign in|log in|continue/i }).first().click();
await other.waitForSelector('.app-shell, .topbar, .tabbar', { timeout: 15000 });
await other.waitForTimeout(2000);
const otherAccent = await other.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim());
check('another device signed in to the account gets Sunset too', otherAccent === '#ffb066', otherAccent);
await fresh.close();

// ── The icon picker ─────────────────────────────────────────────────────
await page.goto(`${BASE}list`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);
const row = page.locator('.item-row', { hasText: 'Clean the kitchen' }).first();
await row.getByText('Clean the kitchen').first().click();
await page.waitForSelector('.icon-well', { timeout: 8000 });
await page.locator('.icon-well').click();
await page.waitForSelector('.icon-picker', { timeout: 3000 });
check('the icon opens a picker', (await page.locator('.icon-picker').count()) === 1);
check('with groups to browse', (await page.locator('.icon-picker__group').count()) === 11);
await page.locator('.icon-picker__search input').fill('gym');
await page.waitForTimeout(200);
const gym = await page.locator('.icon-picker__icon').allTextContents();
check('search finds by word', gym.includes('🏋️'), gym.join(' '));
await page.locator('.icon-picker__search input').fill('رياضة');
await page.waitForTimeout(200);
check('in Arabic, spelling variants and all', (await page.locator('.icon-picker__icon').allTextContents()).includes('🏋️'));
await page.locator('.icon-picker__search input').fill('спорт');
await page.waitForTimeout(200);
check('and in Russian', (await page.locator('.icon-picker__icon').allTextContents()).includes('🏋️'));
await page.locator('.icon-picker__search input').fill('zzzz');
await page.waitForTimeout(200);
check('a search with no match says so', (await page.locator('.icon-picker__none').count()) === 1);
await page.locator('.icon-picker__search input').fill('broom');
await page.waitForTimeout(200);
await shot('icon-picker');
await page.locator('.icon-picker__icon', { hasText: '🧹' }).click();
await page.waitForTimeout(1200);
check('picking one closes the picker', (await page.locator('.icon-picker').count()) === 0);
check('and puts it in place', (await page.locator('.icon-well').textContent())?.trim() === '🧹');
check('on the row too', (await row.locator('.item-row__icon').textContent())?.trim() === '🧹');

await page.keyboard.press('Escape');
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForTimeout(3000);
const saved = (await page.locator('.item-row', { hasText: 'Clean the kitchen' }).first().locator('.item-row__icon').textContent())?.trim();
check('it is saved', saved === '🧹', saved);

await page.locator('.item-row', { hasText: 'Clean the kitchen' }).first().getByText('Clean the kitchen').first().click();
await page.waitForSelector('.icon-well', { timeout: 8000 });
await page.locator('.icon-well').click();
await page.waitForTimeout(300);
const recent = await page.locator('.icon-picker__grid').first().locator('.icon-picker__icon').allTextContents();
check('and remembered as recently used', recent[0] === '🧹', recent.slice(0, 3).join(' '));
await page.keyboard.press('Escape');
await page.waitForTimeout(300);
check('Escape closes the picker first', (await page.locator('.icon-picker').count()) === 0 && (await page.locator('.icon-well').count()) === 1);
await page.keyboard.press('Escape');
await page.waitForTimeout(500);

// ── Icons that answer ───────────────────────────────────────────────────
const navAnim = await page.locator('.rail__item.is-active svg').first().evaluate((el) => getComputedStyle(el).animationName);
check('the active nav icon settles into place', navAnim === 'icon-settle', navAnim);

const leaf = page.locator('.item-row').filter({ has: page.locator('.item-row__chevron--empty') }).filter({ hasNot: page.locator('.item-row__check.is-done') }).first();
await leaf.locator('.item-row__check').click();
await page.waitForTimeout(80);
check('a tick just made draws itself', (await page.locator('.item-row__check.is-fresh').count()) === 1);
await page.waitForTimeout(1500);
check('and only once', (await page.locator('.item-row__check.is-fresh').count()) === 0);
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);
// (Finished tasks leave the list, so there is no done row to look at here;
// the draw is tied to the tap in this session, not to being done.)
check('nothing replays after a reload', (await page.locator('.item-row__check.is-fresh').count()) === 0);

// Calm turns all of it off.
await page.goto(`${BASE}settings`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1500);
await page.locator('.segmented').nth(2).getByRole('tab').nth(2).click();
await page.waitForTimeout(500);
const calmAnim = await page.locator('.rail__item.is-active svg').first().evaluate((el) => getComputedStyle(el).animationName);
check('under Calm the icons stay still', calmAnim === 'none', calmAnim);
await page.locator('.segmented').nth(2).getByRole('tab').nth(0).click();
await page.locator('.accent-swatch', { hasText: 'Nebula' }).click();
await page.waitForTimeout(500);

void context;
await finish(browser, errors, failures, 'THEMES AND ICONS WORK');
