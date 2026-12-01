// The weekly boss: on Today with its health, hit by real work, beaten with a
// celebration, and remembered on a trophy shelf.
import { BASE, checker, finish, launch, signUp } from './harness.mjs';

const { browser, page, errors } = await launch({ width: 1280, height: 900 });
const { check, failures } = checker();
const shots = process.env.E2E_SHOTS;
const shot = async (name, options = {}) => shots && page.screenshot({ path: `${shots}/${name}.png`, ...options });

const now = new Date();
const today = now.toISOString().slice(0, 10);
const weekday = (new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7;
const shift = (key, d) => new Date(Date.parse(`${key}T12:00:00Z`) + d * 86_400_000).toISOString().slice(0, 10);
const monday = shift(today, -weekday);

// Twelve past weeks: every other one strong enough to beat its boss.
let seq = 0;
const ev = (at) => ({ kind: 'completed', at, itemId: `fixture-${seq++}`, title: 'Fixture', icon: '', effortMinutes: 30, priority: 2, energy: 3 });
const past = [];
for (let w = 1; w <= 12; w++) {
  const weekStart = shift(monday, -7 * w);
  const perDay = w % 2 === 0 ? 6 : 1;
  for (let d = 0; d < 5; d++) for (let k = 0; k < perDay; k++) past.push(ev(`${shift(weekStart, d)}T${String(9 + k).padStart(2, '0')}:00:00.000Z`));
}
// This week: some work earlier today or on earlier days, at times already past.
const thisWeek = (count) =>
  Array.from({ length: count }, (_, i) => {
    const t = new Date(now.getTime() - (i + 1) * 4 * 60_000);
    return ev((t.toISOString().slice(0, 10) < monday ? `${monday}T00:30:00.000Z` : t.toISOString()));
  });

let fixture = [...past];
await page.route('**/brain/history*', (route) =>
  route.fulfill({ contentType: 'application/json', body: JSON.stringify({ events: fixture, timeZone: 'UTC', serverTime: now.toISOString() }) }),
);

console.log('boss\n');
await signUp(page, 'boss');
await page.waitForSelector('.boss-card', { timeout: 10000 });
const name = (await page.locator('.boss-card__name').textContent())?.trim();
const NAMES = ['Snooze Hydra', 'Clutter Golem', 'Deadline Wraith', 'Inbox Kraken', 'Fog of Maybe', 'Someday Dragon'];
check('this week\'s boss is on Today', NAMES.includes(name), name);
const bar = page.locator('.boss-card__bar');
const hp = Number(await bar.getAttribute('aria-valuemax'));
check('with health sized to the daily goal', hp === 300, `${hp} HP`);
check('untouched before any work this week', Number(await bar.getAttribute('aria-valuenow')) === hp);
check('and how long is left', /day|Last day/.test((await page.locator('.boss-card__meta').textContent()) ?? ''));
await shot('boss-today');

// Bring it to within one task of falling. A base of work first — enough to
// finish whatever quests a plain task can — then, since every further plain
// task is worth exactly 10 XP plus a sixth of its minutes (up to 40), add
// exactly the XP that leaves 6 HP.
const ev2 = (minutesAgo, effortMinutes) => ({ ...ev(new Date(now.getTime() - minutesAgo * 60_000).toISOString()), effortMinutes });
const base = Array.from({ length: 8 }, (_, i) => ev2(40 + i * 4, 30));
const loadWeek = async (events) => {
  fixture = [...past, ...events];
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.boss-card', { timeout: 10000 });
  await page.waitForTimeout(800);
  return Number(await page.locator('.boss-card__bar').getAttribute('aria-valuenow'));
};
const afterBase = await loadWeek(base);
const need = afterBase - 6;
// Split it into tasks worth 10–40 XP each: 40 at a time, except that when
// 41–49 is left it goes as two (so neither part drops below 10).
const top = [];
for (let left = need, i = 0; left >= 10; i++) {
  const xp = left <= 40 ? left : left < 50 ? left - 10 : 40;
  top.push(ev2(20 - i, (xp - 10) * 6));
  left -= xp;
}
const remaining = await loadWeek([...base, ...top]);
check('this week\'s work wears it down', remaining > 0 && remaining <= 10, `${afterBase} → ${remaining} HP left`);

// Something due today, added the way a person would.
await page.locator('.quick-add__input').fill('Sharpen the pencils today at 11pm');
await page.keyboard.press('Enter');
await page.waitForTimeout(1500);

// The finishing blow, from Today, where the boss can be seen taking it.
const line = page.locator('.task-line .item-row__check').first();
check('there is something to finish on Today', (await line.count()) === 1);
await line.click();
await page.waitForTimeout(250);
const hitText = (await page.locator('.boss-card__hit').first().textContent().catch(() => ''))?.trim();
check('the hit floats off the boss', /^−\d+$/.test(hitText ?? ''), hitText);
const art = await page.locator('.boss-card .boss-art').getAttribute('class');
check('which reacts', /is-hit|is-defeated/.test(art ?? ''), art);

let celebrated = false;
for (let i = 0; i < 12 && !celebrated; i++) {
  await page.waitForTimeout(500);
  const card = page.locator('.celebration-card');
  if (await card.count()) {
    const text = (await card.textContent()) ?? '';
    if (/boss defeated/i.test(text)) {
      celebrated = text.includes(name);
      await shot('boss-defeated-card');
    }
    await card.click();
  }
}
check('beating it is celebrated, by name', celebrated);
await page.waitForTimeout(600);
check('and the card shows it beaten', (await page.locator('.boss-card.is-defeated').count()) === 1
  && /Beaten on/.test((await page.locator('.boss-card__meta').textContent()) ?? ''));
await shot('boss-beaten');

// The trophy shelf: twelve weeks, every other one won.
await page.locator('.rail__item', { hasText: 'Progress' }).click();
await page.waitForSelector('.boss-shelf', { timeout: 8000 });
await page.waitForTimeout(800);
const items = await page.locator('.boss-shelf__item').count();
const beaten = await page.locator('.boss-shelf__item.is-beaten').count();
check('the shelf holds the last twelve weeks', items === 12, `${items} weeks`);
check('with the strong weeks beaten and the quiet ones escaped', beaten === 6, `${beaten} beaten`);
const kinds = new Set(await page.locator('.boss-shelf__item .boss-art').evaluateAll((els) => els.map((e) => e.getAttribute('class').match(/boss-art--(\w+)/)[1])));
check('all six bosses have had their turn', kinds.size === 6, [...kinds].join(','));
await page.locator('.boss-shelf').scrollIntoViewIfNeeded();
await shot('boss-shelf');

await finish(browser, errors, failures, 'BOSS FIGHTS WORK');
