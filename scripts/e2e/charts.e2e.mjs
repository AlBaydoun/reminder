// The Insights charts and the Timeline's workload chart: the right numbers,
// reachable by mouse and by keyboard, in a layout that holds on a phone.
import { BASE, checker, finish, launch, signUp } from './harness.mjs';

const { browser, page, errors } = await launch({ width: 1280, height: 900 });
const { check, failures } = checker();
const shots = process.env.E2E_SHOTS;
const shot = async (name) => shots && page.screenshot({ path: `${shots}/${name}.png` });

// Three past weeks with a shape: Mondays at nine are the habit, a little on
// Wednesday afternoons, and the week before last is the best one.
const now = new Date();
const today = now.toISOString().slice(0, 10);
const shift = (key, d) => new Date(Date.parse(`${key}T12:00:00Z`) + d * 86_400_000).toISOString().slice(0, 10);
const monday = shift(today, -((new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7));
let seq = 0;
const ev = (day, hour) => ({
  kind: 'completed', at: `${day}T${String(hour).padStart(2, '0')}:${String(seq % 50).padStart(2, '0')}:00.000Z`,
  itemId: `fixture-${seq++}`, title: 'Fixture', icon: '', effortMinutes: 30, priority: 2, energy: 3,
});
const events = [];
for (const w of [1, 2, 3]) {
  const start = shift(monday, -7 * w);
  for (let i = 0; i < 5; i++) events.push(ev(start, 9));
  for (let i = 0; i < 2; i++) events.push(ev(shift(start, 2), 14));
  if (w === 2) for (let i = 0; i < 4; i++) events.push(ev(shift(start, 1), 9));
}
const perWeek = { 1: 7, 2: 11, 3: 7 };
await page.route('**/brain/history*', (route) =>
  route.fulfill({ contentType: 'application/json', body: JSON.stringify({ events, timeZone: 'UTC', serverTime: now.toISOString() }) }),
);

console.log('charts\n');
await signUp(page, 'charts');

// Two real tasks, finished by hand, so the ring has real categories in it.
await page.locator('.rail__item', { hasText: 'Everything' }).click();
await page.waitForSelector('.item-row', { timeout: 10000 });
await page.waitForTimeout(800);
for (let i = 0; i < 2; i++) {
  await page.locator('.item-row').filter({ has: page.locator('.item-row__chevron--empty') }).first().locator('.item-row__check').click();
  await page.waitForTimeout(1600);
}
// Celebration cards for those two would sit over the page; let them pass.
for (let i = 0; i < 8; i++) {
  const card = page.locator('.celebration-card, .levelup');
  if (await card.count()) await card.first().click().catch(() => undefined);
  await page.waitForTimeout(400);
}

// ── Insights ────────────────────────────────────────────────────────────
await page.locator('.rail__item', { hasText: 'Insights' }).click();
await page.waitForSelector('.chart--weeks', { timeout: 10000 });
await page.waitForTimeout(1200);

check('twelve weeks of bars', (await page.locator('.chart__bar').count()) === 12);
const labelled = (await page.locator('.chart--weeks .chart__value').allTextContents()).map((t) => t.trim());
check('this week and the best week carry their numbers', labelled.includes('2') && labelled.includes(String(perWeek[2])), labelled.join(', '));
check('the current week is the emphasised bar', (await page.locator('.chart__bar.is-current').count()) === 1 && (await page.locator('.chart__bar.is-best').count()) === 1);
const ticks = (await page.locator('.chart--weeks .chart__tick').allTextContents()).map((t) => t.trim());
check('the axis runs in whole numbers', ticks.filter((t) => /^[\d.]+$/.test(t)).every((t) => /^\d+$/.test(t)), ticks.filter((t) => /^[\d.]+$/.test(t)).join(' '));

// Hover the best week: its number and its date.
const bestBar = await page.locator('.chart__bar.is-best').boundingBox();
await page.mouse.move(bestBar.x + bestBar.width / 2, bestBar.y + bestBar.height / 2);
await page.waitForTimeout(250);
const tip = (await page.locator('.chart--weeks .chart__tip').textContent()) ?? '';
check('hovering a bar gives its week and its count', tip.includes(`${perWeek[2]} finished`) && /Week of \d/.test(tip), tip);
await shot('charts-insights');
await page.mouse.move(2, 2);

// The same by keyboard.
await page.locator('.chart--weeks').focus();
await page.waitForTimeout(150);
const spokenNow = (await page.locator('.chart--weeks .sr-only').textContent()) ?? '';
await page.keyboard.press('ArrowLeft');
await page.waitForTimeout(150);
const spokenBefore = (await page.locator('.chart--weeks .sr-only').textContent()) ?? '';
check('focus starts on this week', /This week/.test(spokenNow) && /2 finished/.test(spokenNow), spokenNow);
check('and the arrow keys walk back through the weeks', spokenBefore.includes(`${perWeek[1]} finished`), spokenBefore);

// The clock.
check('a wedge for every hour', (await page.locator('.chart__wedge').count()) === 24);
const centre = (await page.locator('.chart--clock .chart__centre').textContent())?.trim();
check('nine o\'clock is named the busiest hour', centre === '09:00' && /busiest hour/.test((await page.locator('.chart--clock').textContent()) ?? ''), centre);
const dial = await page.locator('.chart--clock svg').boundingBox();
// Fourteen hundred sits at 210° round a 24-hour dial: down and to the left.
const angle = ((14.5 / 24) * 360 - 90) * (Math.PI / 180);
await page.mouse.move(dial.x + dial.width / 2 + Math.cos(angle) * dial.width * 0.22, dial.y + dial.height / 2 + Math.sin(angle) * dial.height * 0.22);
await page.waitForTimeout(250);
const pointed = (await page.locator('.chart--clock .chart__centre').textContent())?.trim();
const pointedCount = (await page.locator('.chart--clock svg .chart__tick').last().textContent())?.trim();
check('pointing at an hour reads it out in the middle', pointed === '14:00' && pointedCount === '6', `${pointed}, ${pointedCount}`);
await page.mouse.move(2, 2);

// The week.
const days = await page.locator('.weekday-bar').count();
const dayValues = (await page.locator('.weekday-bar__value').allTextContents()).map(Number);
check('seven days, adding up to everything finished', days === 7 && dayValues.reduce((a, b) => a + b, 0) === events.length + 2, dayValues.join(' '));
check('Monday stands out', /Mon/.test((await page.locator('.weekday-bar.is-current').textContent()) ?? ''));
const fill = await page.locator('.weekday-bar.is-current .weekday-bar__fill').boundingBox();
check('with a bar you can see', fill.width > 60, `${Math.round(fill.width)}px`);

// The ring.
const rows = (await page.locator('.donut-legend__row').allTextContents()).map((t) => t.trim());
const counts = (await page.locator('.donut-legend__count').allTextContents()).map(Number);
const total = Number((await page.locator('.chart--places .chart__centre').textContent())?.trim());
check('the ring names real categories', rows.some((r) => /Cars|Home|Work|Clean|Call/.test(r)), rows.join(' | '));
check('and folds the rest into "everything else"', rows.some((r) => /Everything else/.test(r)));
check('the parts add up to the whole', counts.reduce((a, b) => a + b, 0) === total && total > 2, `${counts.join('+')} = ${total}`);
const names = await page.locator('.donut-legend__name').evaluateAll((els) => els.map((el) => el.scrollWidth <= el.clientWidth + 1));
check('names are shown whole, not cut off', names.every(Boolean));

const noticed = (await page.locator('.insight-card__text').allTextContents()).join(' ');
check('dates in what was noticed are written as dates', !/\d{4}-\d{2}-\d{2}/.test(noticed), noticed.slice(0, 120));

// ── Timeline ────────────────────────────────────────────────────────────
await page.locator('.rail__item', { hasText: 'Timeline' }).click();
await page.waitForSelector('.workload__day', { timeout: 10000 });
await page.waitForTimeout(900);
check('fourteen days of workload', (await page.locator('.workload__day').count()) === 14);
check('three summary tiles above it', (await page.locator('.workload-stat').count()) === 3);
check('a capacity line, labelled', /Capacity · \d/.test((await page.locator('.workload__capacity').textContent()) ?? ''));
check('today is open to begin with', (await page.locator('.workload__day.is-today.is-selected').count()) === 1 && (await page.locator('.workload-day').count()) === 1);
const spoken = await page.locator('.workload__day').nth(1).getAttribute('aria-label');
check('each day says what it holds', /\w+ \d+ \w+, /.test(spoken ?? ''), spoken);
const titleBefore = (await page.locator('.workload-day h2').textContent())?.trim();
await page.locator('.workload__day').nth(3).click();
await page.waitForTimeout(400);
const titleAfter = (await page.locator('.workload-day h2').textContent())?.trim();
check('picking a day shows that day', titleAfter !== titleBefore && (await page.locator('.workload__day.is-selected').count()) === 1, `${titleBefore} → ${titleAfter}`);
await shot('charts-timeline');

// ── On a phone ──────────────────────────────────────────────────────────
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(500);
const pageOverflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
check('the fortnight scrolls inside its panel, not the page', (await pageOverflow()) <= 1, `${await pageOverflow()}px`);
await page.locator('.tabbar__item').first().click();
await page.goto(`${BASE}insights`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.chart--weeks', { timeout: 10000 });
await page.waitForTimeout(900);
check('the charts fit a phone', (await pageOverflow()) <= 1 && (await page.locator('.chart__bar').count()) === 12, `${await pageOverflow()}px over`);

await finish(browser, errors, failures, 'CHARTS WORK');
