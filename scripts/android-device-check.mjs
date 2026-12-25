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

if (!adb('shell', 'pidof', PKG).trim()) {
  console.error('The app is not running.');
  process.exit(1);
}

// Playwright's Android mode, because a web view is not quite a browser: it
// refuses the housekeeping a normal connection starts with.
const { _android: android } = await loadPlaywright();
const [device] = await android.devices();
if (!device) {
  console.error('No Android device reachable through adb.');
  process.exit(1);
}
const webview = await device.webView({ pkg: PKG }, { timeout: 60000 });
const page = await webview.page();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));

/**
 * Press a button on a screen that is Android's and not the app's — the
 * permission prompt — by reading the screen's layout and tapping its centre.
 */
async function tapSystemButton(text, timeoutMs = 20000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      adb('shell', 'uiautomator', 'dump', '/sdcard/ui.xml');
      const xml = adb('shell', 'cat', '/sdcard/ui.xml');
      const node = xml.split('<node').find((n) => new RegExp(`text="${text}"`).test(n));
      const bounds = node?.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);
      if (bounds) {
        const [x1, y1, x2, y2] = bounds.slice(1).map(Number);
        adb('shell', 'input', 'tap', String((x1 + x2) / 2), String((y1 + y2) / 2));
        return true;
      }
    } catch {
      /* the layout cannot be read mid-animation; look again */
    }
    await new Promise((done) => setTimeout(done, 700));
  }
  return false;
}
const permission = () =>
  page.evaluate(async () => (await window.Capacitor.Plugins.LocalNotifications.checkPermissions()).display);

const shot = async (name) => writeFileSync(join(OUT, name), execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 64 * 1024 * 1024 }));
const plugins = () => page.evaluate(() => Object.keys(window.Capacitor?.Plugins ?? {}));
const pending = () =>
  page.evaluate(async () => (await window.Capacitor.Plugins.LocalNotifications.getPending()).notifications);

console.log('the app on Android');
await page.waitForSelector('.shell', { state: 'attached', timeout: 60000 });
// What the page believes about its own window. If the web view has been
// given no room — the screen is off, or something else is in front — every
// element measures as nothing, and saying so beats a timeout that does not.
const describeWindow = () =>
  page.evaluate(() => {
    const element = document.querySelector('.shell');
    const shell = element?.getBoundingClientRect();
    const style = element ? getComputedStyle(element) : null;
    return {
      inner: `${window.innerWidth}x${window.innerHeight}`,
      visibility: document.visibilityState,
      shell: shell ? `${Math.round(shell.width)}x${Math.round(shell.height)}` : 'missing',
      style: style ? `${style.display}/${style.visibility}` : 'missing',
      root: document.documentElement.className,
    };
  });
let seen = await describeWindow();
for (let i = 0; i < 30 && (seen.inner.startsWith('0x') || seen.inner.endsWith('x0')); i++) {
  adb('shell', 'input', 'keyevent', 'KEYCODE_WAKEUP');
  await page.waitForTimeout(1000);
  seen = await describeWindow();
}
check('the page has a window to draw in', !/^0x|x0$/.test(seen.inner) && !/^0x|x0$/.test(seen.shell) && /\/visible$/.test(seen.style), JSON.stringify(seen));
if (failures()) {
  await shot('no-window.png');
  console.log(adb('shell', 'dumpsys', 'window', 'windows').split('\n').filter((l) => /mCurrentFocus|mFocusedApp|isKeyguard|mAwake|Not Responding/i.test(l)).join('\n'));
  console.log(adb('shell', 'dumpsys', 'power').split('\n').filter((l) => /mWakefulness=|Display Power/i.test(l)).join('\n'));
  process.exit(1);
}
check('runs as a phone app', await page.evaluate(() => window.Capacitor?.isNativePlatform?.() === true));
if (await page.locator('.onboarding__skip').count()) await page.locator('.onboarding__skip').click();
await page.waitForTimeout(1500);
check('opens into an empty workspace of its own', (await page.locator('.auth').count()) === 0 && (await page.locator('.demo-chip, .demo-notice').count()) === 0);
check('has nothing scheduled to begin with', (await pending()).length === 0);
const before = await permission();
check('has not been allowed to notify yet', before !== 'granted', before);
check('and has not nagged for it with nothing to deliver', !(await tapSystemButton('Allow', 3000)));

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

// Now there is something to deliver, so the phone is asked. Answer it.
await shot('permission-prompt.png');
let answered = await tapSystemButton('Allow', 12000);
if (!answered) {
  // Reading the layout needs the screen to hold still, and an animated page
  // behind the prompt can deny it that. Playwright's own driver does not care.
  answered = await device.tap({ text: 'Allow' }, { timeout: 30000 }).then(() => true, () => false);
}
check('Android asks whether Nexus may notify', answered);
let allowed = '';
for (let i = 0; i < 20 && allowed !== 'granted'; i++) {
  await page.waitForTimeout(500);
  allowed = await permission();
}
check('and the answer is taken', allowed === 'granted', allowed);
await page.locator('.health.is-ready').waitFor({ timeout: 10000 }).catch(() => undefined);
const health = await page.locator('.health').innerText();
check('the alarms screen says they will reach you', (await page.locator('.health.is-ready').count()) === 1, health.replace(/\n+/g, ' | '));
check('in a phone\'s terms, not a browser tab\'s', !/tab|home screen|Install/i.test(health + (await page.locator('.view--alarms .view__sub').innerText())));
check('with no prompt to unlock browser sound', (await page.locator('.audio-unlock').count()) === 0);
const gutter = await page.evaluate(() => {
  const view = document.querySelector('.view').getBoundingClientRect();
  const title = document.querySelector('.view__title').getBoundingClientRect();
  return Math.round(title.left - view.left);
});
check('and the screen keeps its margin from the edge of the glass', gutter >= 12, `${gutter}px`);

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

// Back closes what is in front before it goes anywhere.
await page.locator('.tabbar__add').click();
await page.waitForSelector('[role="dialog"]');
await page.waitForTimeout(500);
const openOn = page.url();
adb('shell', 'input', 'keyevent', 'KEYCODE_BACK');
await page.waitForTimeout(1200);
// The first Back may only have put the keyboard away.
if (await page.locator('[role="dialog"]').count()) adb('shell', 'input', 'keyevent', 'KEYCODE_BACK');
await page.waitForTimeout(1200);
check('Back closes the sheet and stays on the screen', (await page.locator('[role="dialog"]').count()) === 0 && page.url() === openOn);

const log = adb('logcat', '-d');
writeFileSync(join(OUT, 'logcat.txt'), log);
const unimplemented = log.split('\n').filter((line) => /is not implemented on android/.test(line));
check('no plugin was mistaken for a promise', unimplemented.length === 0, unimplemented.slice(0, 2).join(' | ').slice(0, 300));
check('the app did not crash', !/FATAL EXCEPTION/.test(log));
check('no page errors', errors.length === 0, errors.slice(0, 2).join(' | '));

await device.close().catch(() => undefined);
console.log(failures() ? `\n${failures()} failed` : '\nall passed');
process.exit(failures() ? 1 : 0);
