// Daily quests: three on Today, finished by real work, paid in XP, celebrated.
import { BASE, checker, finish, launch, signUp } from './harness.mjs';

const { browser, page, errors } = await launch({ width: 1280, height: 900 });
const { check, failures } = checker();

// Late morning, so "before noon" is still possible whenever the test runs.
const today = new Date().toISOString().slice(0, 10);
const FIXED = new Date(`${today}T11:00:00.000Z`);
// A clock that starts at the chosen time and then runs normally.
//
// One cost: after a reload under Playwright's fake clock, the app's route
// fade-in never finishes and the page sits at opacity 0 (with the real
// clock it renders normally — checked). Every check below reads the DOM,
// so they hold; screenshots would not, so this suite takes none. The look
// of the quest board is checked against the demo build instead.
await page.clock.install({ time: FIXED });
await page.clock.resume();

const NAMES = {
  'Finish something before noon': 'morning',
  'Finish three things': 'three',
  'Finish five things': 'five',
  'Keep a 25-minute focus session': 'focus25',
  'Focus for 50 minutes in all': 'focus50',
  'Finish a task of an hour or more': 'deep',
  'Finish a high-priority task': 'important',
  'Keep one of your habits': 'habit',
  'Finish two within half an hour': 'combo',
  'Do something demanding': 'energy',
};

let fixture = [];
await page.route('**/brain/history*', (route) =>
  route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({ events: fixture, timeZone: 'UTC', serverTime: FIXED.toISOString() }),
  }),
);

console.log('quests\n');
await signUp(page, 'quests');
await page.waitForSelector('.quest-board', { timeout: 10000 });
const names = (await page.locator('.quest__name').allTextContents()).map((n) => n.trim());
const ids = names.map((n) => NAMES[n]);
check('three quests on Today', ids.length === 3 && ids.every(Boolean), names.join(' · '));
check('none done yet', (await page.locator('.quest.is-done').count()) === 0);

// Do all but one of them through the history, at times before the fixed clock.
// The one left is something a single tap in the list can finish.
const tappable = ['morning', 'three', 'combo'];
const last = ids.find((id) => tappable.includes(id)) ?? ids.find((id) => id === 'important') ?? ids[0];
// When "before noon" is the one left for the tap, the fixture's own work goes
// in the small hours (before four, which "before noon" does not count).
const base = last === 'morning' ? new Date(`${today}T03:50:00.000Z`) : FIXED;
let seq = 0;
const ev = (minutesAgo, over = {}) => ({
  kind: 'completed',
  at: new Date(base.getTime() - minutesAgo * 60_000).toISOString(),
  itemId: `fixture-${seq++}`,
  title: 'Fixture',
  icon: '',
  effortMinutes: 20,
  priority: 2,
  energy: 3,
  ...over,
});
for (const id of ids) {
  if (id === last) {
    // Leave it one short: two of three, one of two, or nothing yet for the rest.
    if (id === 'three') fixture.push(ev(200), ev(190));
    if (id === 'combo') fixture.push(ev(10));
    if (id === 'morning') {
      /* nothing before noon yet */
    }
    continue;
  }
  if (id === 'morning') fixture.push(ev(90));
  if (id === 'three') fixture.push(ev(200), ev(190), ev(180));
  if (id === 'important') fixture.push(ev(120, { priority: 4 }));
  if (id === 'energy') fixture.push(ev(130, { energy: 5 }));
  // Well apart from anything a tap will add, so it stays the only pair.
  if (id === 'combo') fixture.push(ev(160), ev(155));
  if (id === 'focus25') fixture.push({ ...ev(100), kind: 'focus', minutes: 30, finished: true });
}

await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForSelector('.quest-board', { timeout: 10000 });
await page.waitForTimeout(1500);
const doneBefore = await page.locator('.quest.is-done').count();
check('work already done today counts toward them', doneBefore === 2, `${doneBefore} of 3 done, "${last}" left`);
const pips = await page.locator('.quest-board__pip.is-on').count();
check('and the sweep shows how close it is', pips === 2);

// The last one, done by hand.
await page.goto(`${BASE}list`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);
const leaf = page.locator('.item-row').filter({ has: page.locator('.item-row__chevron--empty') }).first();
if (last === 'important') {
  await leaf.getByText(/./).first().click();
  await page.waitForSelector('.detail', { timeout: 5000 });
  await page.getByRole('button', { name: /^high$/i }).click();
  await page.waitForTimeout(600);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
}
await leaf.locator('.item-row__check').click();

// Celebrations queue up: XP, maybe the goal, then the quest and the sweep.
const seen = [];
for (let i = 0; i < 12 && !seen.some((t) => /clean sweep!/i.test(t)); i++) {
  await page.waitForTimeout(500);
  const card = page.locator('.celebration-card');
  if (await card.count()) {
    seen.push(((await card.textContent()) ?? '').trim());
    await card.click();
  }
}
check('finishing it is celebrated as a quest', seen.some((t) => /quest complete/i.test(t) && /\+15 XP/.test(t)), seen.join(' | ').slice(0, 160));
check('and all three as a clean sweep', seen.some((t) => /clean sweep!/i.test(t) && /\+25 XP/.test(t)));
check('announced once, not again as a medal', !seen.some((t) => /achievement unlocked/i.test(t) && /clean sweep/i.test(t)), seen.join(' | ').slice(0, 200));

// Back to Today inside the app — a full reload would fetch the fixture again
// and drop the tick just made, which the server has but the fixture does not.
await page.locator('.rail__item').first().click();
await page.waitForSelector('.quest-board', { timeout: 5000 });
await page.waitForTimeout(800);
check('Today shows all three done', (await page.locator('.quest.is-done').count()) === 3);
check('and the clean sweep', (await page.locator('.quest-board.is-swept').count()) === 1);

await finish(browser, errors, failures, 'QUESTS WORK');
