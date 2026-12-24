/**
 * The phone bundle, opened the way a new install opens it.
 *
 * A phone build with no server address keeps everything on the device. This
 * serves `web/dist` as built by `npm run build:mobile` and checks the promise
 * that comes with that: it opens straight into an empty workspace of the
 * person's own — no sign-in form with nothing to sign in to, no demo data, no
 * invented history — and what they add is still there after a restart.
 *
 * It runs in a desktop browser, so it proves the web half of the app. The
 * native half (OS alarms, haptics, the widget) can only be proved on a phone.
 *
 *   npm run build:mobile && node scripts/phone-build-check.mjs
 */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { checker, loadPlaywright } from './e2e/harness.mjs';

const DIST = resolve('web/dist');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.wav': 'audio/wav', '.woff2': 'font/woff2' };

// The app is a single page: anything that is not a file is the page.
const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  // Nothing may be asked of a server, because there is none on a phone.
  if (path.startsWith('/api')) {
    apiCalls.push(path);
    res.writeHead(404).end();
    return;
  }
  const file = join(DIST, extname(path) ? path : 'index.html');
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body);
  } catch {
    res.writeHead(404).end();
  }
});
const apiCalls = [];
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const base = `http://127.0.0.1:${server.address().port}/`;

const { chromium } = await loadPlaywright();
const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const { check, failures } = checker();

console.log('phone build, first launch');
await page.goto(base, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.shell', { timeout: 20000 }).catch(() => undefined);
await page.waitForTimeout(1500);

check('opens the app, not a sign-in form', (await page.locator('.shell').count()) === 1 && (await page.locator('.auth').count()) === 0);
check('greets a new person with the introduction', (await page.locator('.onboarding').count()) === 1);
if (await page.locator('.onboarding__skip').count()) await page.locator('.onboarding__skip').click();
await page.waitForTimeout(900);

check('is nobody\'s demo', (await page.locator('.demo-notice, .demo-chip').count()) === 0);
const greeting = (await page.locator('.today-hero h1').first().innerText()).trim();
check('greeting does not wait for a name', !/[,،]\s*$/.test(greeting) && !/there/i.test(greeting), `"${greeting}"`);
check('starts with nothing in it', (await page.locator('.task-row, .item-row').count()) === 0);

const level = await page.evaluate(async () => {
  const text = document.body.innerText;
  return /Level\s+1\b/.test(text);
});
check('starts at level 1, with no invented history', level);

console.log('adding something, then restarting');
const title = 'Buy oat milk';
await page.locator('.quick-add__input').fill(title);
await page.locator('.quick-add__input').press('Enter');
await page.waitForTimeout(1200);
check('a new task appears', (await page.getByText(title, { exact: false }).count()) > 0);

await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForSelector('.shell', { timeout: 20000 }).catch(() => undefined);
await page.waitForTimeout(2000);
check('it is still there after a restart', (await page.getByText(title, { exact: false }).count()) > 0);
check('the introduction is not shown twice', (await page.locator('.onboarding').count()) === 0);

console.log('settings');
await page.waitForTimeout(1500);
await page.goto(base + 'settings', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1800);
const settings = await page.locator('.view--settings').innerText().catch(() => '');
check('says where the data is kept', /Kept on this phone/.test(settings));
check('has already made today\'s copy, unasked', /Last daily copy: Today/.test(settings));
check('offers no account to sign out of', (await page.getByText('Sign out', { exact: true }).count()) === 0);

check('asked nothing of a server', apiCalls.length === 0, apiCalls.slice(0, 3).join(' '));
check('no page errors', errors.length === 0, errors.slice(0, 2).join(' | '));

if (process.env.SHOT) await page.goto(base, { waitUntil: 'domcontentloaded' }).then(() => page.waitForTimeout(2500)).then(() => page.screenshot({ path: process.env.SHOT }));

await browser.close();
server.close();
console.log(failures() ? `\n${failures()} failed` : '\nall passed');
process.exit(failures() ? 1 : 0);
