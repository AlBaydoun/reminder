/**
 * The Android app, driven for real inside an emulator.
 *
 * Everything else that tests this app runs in a desktop browser, where there
 * is no operating system to hand an alarm to. This one attaches to the web
 * view of the installed app (debug builds allow it), uses the app the way a
 * person would — add a task, set an alarm on it — and then asks Android
 * itself whether it is now holding that alarm.
 *
 * That question is the reason the phone app exists, and for a long time the
 * answer was no: the notification plugin never finished loading, nothing
 * failed, and no alarm was ever scheduled.
 *
 * Expects the app to be installed and running, and `adb` to reach it.
 *
 *   node scripts/android-device-check.mjs <output dir>
 */
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { checker, loadPlaywright } from './e2e/harness.mjs';

const PKG = 'app.nexus.reminder';
const OUT = process.argv[2] ?? '.';
const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
const { check, failures } = checker();

// A web view announces itself on a socket named after its process.
const pid = adb('shell', 'pidof', PKG).trim().split(/\s+/)[0];
if (!pid) {
  console.error('The app is not running.');
  process.exit(1);
}
adb('forward', 'tcp:9222', `localabstract:webview_devtools_remote_${pid}`);

const { chromium } = await loadPlaywright();
const browser = await chromium.connectOverCDP('http://127.0.0.1:9222');
const page = browser
  .contexts()
  .flatMap((context) => context.pages())
  .find((candidate) => candidate.url().startsWith('https://localhost'));
if (!page) {
  console.error('No page found in the app\'s web view.');
  process.exit(1);
}
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));

const shot = async (name) => writeFileSync(join(OUT, name), execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 64 * 1024 * 1024 }));
const plugins = () => page.evaluate(() => Object.keys(window.Capacitor?.Plugins ?? {}));
const pending = () =>
  page.evaluate(async () => (await window.Capacitor.Plugins.LocalNotifications.getPending()).notifications);

console.log('the app on Android');
await page.waitForSelector('.shell', { timeout: 60000 });
check('runs as a phone app', await page.evaluate(() => window.Capacitor?.isNativePlatform?.() === true));
if (await page.locator('.onboarding__skip').count()) await page.locator('.onboarding__skip').click();
await page.waitForTimeout(1500);
check('opens into an empty workspace of its own', (await page.locator('.auth').count()) === 0 && (await page.locator('.demo-chip, .demo-notice').count()) === 0);
check('has nothing scheduled to begin with', (await pending()).length === 0);

console.log('setting an alarm');
const title = 'Call the bank';
await page.locator('.quick-add__input').fill(title);
await page.locator('.quick-add__input').press('Enter');
await page.getByText(title).first().waitFor({ timeout: 15000 });
check('a task can be added', true);

// The alarms screen, reached the way the router would reach it.
await page.evaluate(() => {
  window.history.pushState({}, '', '/alarms');
  window.dispatchEvent(new PopStateEvent('popstate'));
});
await page.locator('.view--alarms .view__head .btn-primary').click();
await page.locator('#alarm-item').waitFor({ timeout: 15000 });
const itemId = await page.locator('#alarm-item option').evaluateAll(
  (options, wanted) => options.find((o) => o.textContent.includes(wanted))?.value ?? '',
  title,
);
await page.locator('#alarm-item').selectOption(itemId);
// Two hours out, in the phone's own time, which is what the field holds.
const when = await page.evaluate(() => {
  const d = new Date(Date.now() + 2 * 3600 * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
});
await page.locator('#alarm-when').fill(when);
await page.locator('.modal__foot .btn-primary').click();
await page.locator('.alarm-card').first().waitFor({ timeout: 15000 });
check('the alarm is listed in the app', (await page.locator('.alarm-card').count()) === 1);

// Not at the next 30-second poll: a phone put down straight away suspends the
// app before that comes round.
let held = [];
const started = Date.now();
while (Date.now() - started < 10000 && held.length === 0) {
  await page.waitForTimeout(500);
  held = await pending();
}
check('the notification plugin holds it within ten seconds', held.length >= 1, `${held.length} pending after ${Date.now() - started} ms`);

const due = held.map((n) => new Date(n.schedule?.at ?? 0).getTime()).sort((a, b) => a - b)[0] ?? 0;
const expected = new Date(when).getTime();
check('for the time that was asked for', Math.abs(due - expected) < 61_000, `due ${new Date(due).toISOString()}, asked ${new Date(expected).toISOString()}`);
check('titled with the task', held.some((n) => `${n.title} ${n.body}`.includes(title)), held.map((n) => n.title).join(' | '));

const alarms = adb('shell', 'dumpsys', 'alarm');
check('and Android itself is holding an alarm for the app', alarms.includes(PKG));

console.log('the rest of the native side');
const names = await plugins();
check('plugins are registered', ['LocalNotifications', 'App'].every((n) => names.includes(n)), names.join(', '));
await shot('alarm-set.png');

await page.locator('.alarm-card__actions button').last().click();
let after = held;
const cleared = Date.now();
while (Date.now() - cleared < 10000 && after.length > 0) {
  await page.waitForTimeout(500);
  after = await pending();
}
check('deleting the alarm takes it back from Android', after.length === 0, `${after.length} still pending`);

const log = adb('logcat', '-d');
writeFileSync(join(OUT, 'logcat.txt'), log);
const unimplemented = log.split('\n').filter((line) => /is not implemented on android/.test(line));
check('no plugin was mistaken for a promise', unimplemented.length === 0, unimplemented.slice(0, 2).join(' | ').slice(0, 300));
check('the app did not crash', !/FATAL EXCEPTION/.test(log));
check('no page errors', errors.length === 0, errors.slice(0, 2).join(' | '));

await browser.close().catch(() => undefined);
console.log(failures() ? `\n${failures()} failed` : '\nall passed');
process.exit(failures() ? 1 : 0);
