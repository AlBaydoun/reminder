// Getting around on a phone, adding from anywhere, closing one thing at a
// time, and surviving a screen that breaks.
import { BASE, checker, finish, launch, signUp } from './harness.mjs';

const { browser, page, errors } = await launch({ width: 390, height: 844 });
const { check, failures } = checker();
const dialogs = () => page.locator('[role="dialog"]').count();
/** Things animate away, slowly on a machine with no graphics card, so wait for the outcome rather than a time. */
const becomes = async (test) => {
  for (let i = 0; i < 50; i++) {
    if (await test()) return true;
    await page.waitForTimeout(100);
  }
  return false;
};
const closed = () => becomes(async () => (await dialogs()) === 0);
const fits = () =>
  page.locator('[role="dialog"]').evaluate((e) => e.offsetWidth <= innerWidth - 16 && e.scrollWidth <= e.clientWidth + 1 && e.offsetLeft >= 8);

console.log('shell\n');
await signUp(page, 'shell');

// ── Every screen from the tab bar ───────────────────────────────────────
check('alarms are one tap away', (await page.locator('.tabbar a[href$="/alarms"]').count()) === 1);
await page.locator('.tabbar__item').last().click();
await page.waitForSelector('.more-grid');
check('the sheet fits the phone', await fits());
const reachable = await page.locator('.tabbar a, .more-grid a').evaluateAll((links) => new Set(links.map((a) => a.pathname)).size);
check('and every screen is within two', reachable === 16, `${reachable} of 16`);
await page.locator('.more-grid a[href$="/settings"]').click();
check('choosing one goes there and closes the sheet', (await closed()) && page.url().endsWith('/settings'));
check('More is marked while you are on one of its screens', await page.locator('.tabbar__item').last().evaluate((e) => e.classList.contains('is-active')));

// ── Add from anywhere ───────────────────────────────────────────────────
await page.locator('.tabbar__add').click();
const field = page.locator('[role="dialog"] .quick-add__input');
await field.waitFor();
await page.waitForTimeout(300);
check('the add sheet fits the phone', await fits());
check('+ opens ready to type', await field.evaluate((e) => e === document.activeElement));
await field.fill('Call the bank tomorrow at 9');
await page.waitForTimeout(300);
check('it says what it understood', (await page.locator('.quick-add__preview').innerText()).includes('09:00'));
await field.press('Enter');
await page.waitForTimeout(900);
check('it stays open for the next one', (await dialogs()) === 1 && (await field.inputValue()) === '');
await field.fill('half a thought');
await field.press('Escape');
check('Escape clears the words first', (await dialogs()) === 1 && (await field.inputValue()) === '');
await field.press('Escape');
check('then closes', await closed());

await page.keyboard.press('n');
await page.waitForTimeout(400);
check('N does the same on a keyboard', (await dialogs()) === 1 && (await field.inputValue()) === '');
await page.keyboard.press('Escape');
await closed();

await page.goto(`${BASE}?add=Parcel&add_text=arrives%20friday`, { waitUntil: 'domcontentloaded' });
await field.waitFor();
check('text shared from another app arrives', (await field.inputValue()) === 'Parcel arrives friday');
check('and leaves the address clean', !page.url().includes('add'));
await page.waitForTimeout(400);
await field.press('Escape');
await field.press('Escape');
await closed();

// ── The task is what a row is for ───────────────────────────────────────
await page.locator('.tabbar a[href$="/list"]').click();
await page.waitForSelector('.item-row', { timeout: 10000 });
const row = page.locator('.item-row', { hasText: 'Call the bank' }).first();
const title = await row.locator('.item-row__title').boundingBox();
const pill = await row.locator('.countdown').boundingBox();
check('a deadline goes under the title, not over it', title.width > 120 && pill.y >= title.y + title.height - 1, `title ${Math.round(title.width)}px`);

// ── One press, one layer ────────────────────────────────────────────────
await row.click();
await page.waitForSelector('.icon-well');
await page.locator('.icon-well').click();
await page.waitForSelector('.icon-picker');
// Focus somewhere else entirely, which is when both used to close at once.
await page.evaluate(() => document.activeElement?.blur());
await page.keyboard.press('Escape');
await page.waitForTimeout(400);
check('Escape closes the picker and leaves the task', (await page.locator('.icon-picker').count()) === 0 && (await page.locator('.drawer').count()) === 1);
await page.keyboard.press('Escape');
check('a second one closes the task', await becomes(async () => (await page.locator('.drawer').count()) === 0));
check('nothing broke along the way', errors.length === 0, errors.join(' | '));

// ── A screen that will not load ─────────────────────────────────────────
// Without the service worker, which would serve its own good copy.
const fresh = await browser.newContext({ storageState: await page.context().storageState(), serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
const broken = await fresh.newPage();
await broken.route('**/assets/InsightsView*', (route) => route.abort());
await broken.goto(`${BASE}insights`, { waitUntil: 'domcontentloaded' });
await broken.waitForSelector('.crash', { timeout: 15000 }).catch(() => undefined);
check('one broken screen says so', (await broken.locator('.crash').count()) === 1);
await broken.locator('.tabbar a[href$="/alarms"]').click();
await broken.waitForTimeout(900);
check('and the rest of the app still works', (await broken.locator('.view--alarms').count()) === 1);

await finish(browser, errors, failures, 'the shell holds');
