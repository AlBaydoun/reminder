// The introduction a new account sees, and the weekly recap told as stories.
import { BASE, checker, finish, launch, signUp } from './harness.mjs';

const { browser, page, errors } = await launch({ width: 1280, height: 900 });
const { check, failures } = checker();
const shots = process.env.E2E_SHOTS;
const shot = async (name) => shots && page.screenshot({ path: `${shots}/${name}.png` });
const step = async () => (await page.locator('.onboarding__count').textContent())?.trim();

console.log('stories\n');
await signUp(page, 'stories', { keepIntro: true });

// ── The introduction ────────────────────────────────────────────────────
await page.waitForSelector('.onboarding', { timeout: 10000 });
check('a new account is greeted by the introduction', (await page.locator('.onboarding').count()) === 1);
check('it starts on the first of five', (await step()) === 'Step 1 of 5', await step());
await page.waitForTimeout(900);
await shot('intro-1-welcome');

await page.locator('.onboarding__next').click();
await page.waitForTimeout(1600);
check('Next turns the page', (await step()) === 'Step 2 of 5', await step());
const typed = (await page.locator('.art-voice__bubble').textContent())?.trim() ?? '';
check('the voice example types itself out', typed.length > 4, `"${typed}"`);
await page.waitForTimeout(1500);
await shot('intro-2-voice');

await page.keyboard.press('ArrowRight');
await page.waitForTimeout(1300);
check('the arrow key does too', (await step()) === 'Step 3 of 5', await step());
await shot('intro-3-cards');

// Dragged with a finger: the track follows, and past the line it turns.
const viewport = await page.locator('.onboarding__viewport').boundingBox();
const cy = viewport.y + viewport.height / 2;
await page.mouse.move(viewport.x + viewport.width * 0.7, cy);
await page.mouse.down();
await page.mouse.move(viewport.x + viewport.width * 0.45, cy, { steps: 8 });
const midDrag = await page.locator('.onboarding__track').evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m41);
await page.mouse.move(viewport.x + viewport.width * 0.2, cy, { steps: 8 });
await page.mouse.up();
await page.waitForTimeout(1200);
check('the track follows the finger while dragging', midDrag < -2 * viewport.width - 20, `x ${Math.round(midDrag)}`);
check('a drag past the line turns the page', (await step()) === 'Step 4 of 5', await step());
await page.waitForTimeout(1400);
await shot('intro-4-focus');

// A short drag springs back.
await page.mouse.move(viewport.x + viewport.width * 0.5, cy);
await page.mouse.down();
await page.mouse.move(viewport.x + viewport.width * 0.42, cy, { steps: 10 });
await page.waitForTimeout(300);
await page.mouse.up();
await page.waitForTimeout(1000);
check('a short, slow drag springs back', (await step()) === 'Step 4 of 5', await step());

await page.locator('.onboarding__dot').nth(1).click();
await page.waitForTimeout(900);
check('a dot jumps straight to its page', (await step()) === 'Step 2 of 5', await step());
await page.locator('.onboarding__dot').nth(4).click();
await page.waitForTimeout(1300);
check('including the last', (await step()) === 'Step 5 of 5', await step());
check('the last page asks for a daily goal', (await page.locator('.onboarding__goal-option').count()) === 4);
await page.locator('.onboarding__goal-option', { hasText: /^5$/ }).click();
check('choosing one marks it', (await page.locator('.onboarding__goal-option[aria-checked="true"]').textContent())?.trim() === '5');
await page.waitForTimeout(500);
await shot('intro-5-level');

const offscreenFocusable = await page.evaluate(() => {
  const slides = [...document.querySelectorAll('.onboarding__slide:not(.is-active)')];
  return slides.every((s) => s.inert);
});
check('pages off screen are out of reach of the keyboard', offscreenFocusable);

await page.locator('.onboarding__next').click();
await page.waitForTimeout(1500);
check('"Let\'s go" closes it', (await page.locator('.onboarding').count()) === 0);
const goal = (await page.locator('.progress-hud__goal-count').textContent())?.trim();
check('and the chosen goal is the goal', goal?.endsWith('/5'), goal);

await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForSelector('.app-shell, .topbar, .tabbar', { timeout: 15000 });
await page.waitForTimeout(3000);
check('it is not shown again: the account remembers', (await page.locator('.onboarding').count()) === 0);
const goalAfter = (await page.locator('.progress-hud__goal-count').textContent())?.trim();
check('nor is the goal forgotten', goalAfter?.endsWith('/5'), goalAfter);

await page.goto(`${BASE}settings`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2000);
await page.getByRole('button', { name: /replay the introduction/i }).click();
await page.waitForTimeout(800);
check('Settings can replay it', (await page.locator('.onboarding').count()) === 1);
await page.keyboard.press('Escape');
await page.waitForTimeout(600);
check('Escape puts it away', (await page.locator('.onboarding').count()) === 0);

// ── The weekly recap ────────────────────────────────────────────────────
// A week with a shape to it, handed to the app as its history.
const now = new Date();
const today = now.toISOString().slice(0, 10);
const weekday = (new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7;
const shift = (key, d) => new Date(Date.parse(`${key}T12:00:00Z`) + d * 86400000).toISOString().slice(0, 10);
const lastSunday = shift(today, -(weekday + 1));
const monday = shift(lastSunday, -6);
let seq = 0;
const ev = (date, hour, over = {}) => ({
  kind: 'completed',
  at: `${date}T${String(hour).padStart(2, '0')}:${String(seq % 50).padStart(2, '0')}:00.000Z`,
  itemId: `fixture-${seq++}`,
  title: 'Email',
  icon: '📧',
  effortMinutes: 30,
  priority: 2,
  energy: 3,
  ...over,
});
const perDay = [2, 1, 4, 0, 3, 1, 0];
const events = [];
perDay.forEach((count, d) => {
  for (let i = 0; i < count; i++) {
    const title = i === 0 ? 'Gym' : i === 1 ? 'Report' : 'Email';
    events.push(ev(shift(monday, d), 9, { title, icon: title === 'Gym' ? '🏋️' : title === 'Report' ? '📊' : '📧' }));
  }
});
for (let i = 0; i < 5; i++) events.push(ev(shift(monday, -3), 14));
events.push({ ...ev(shift(monday, 2), 16), kind: 'focus', minutes: 40, finished: true });
events.push({ ...ev(shift(monday, 4), 16), kind: 'focus', minutes: 10, finished: false });
const total = perDay.reduce((a, b) => a + b, 0);

await page.route('**/brain/history*', (route) =>
  route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({ events, timeZone: 'UTC', serverTime: now.toISOString() }),
  }),
);
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.recap-prompt', { timeout: 15000 });
await page.waitForTimeout(800);
const promptText = (await page.locator('.recap-prompt').textContent()) ?? '';
check('Today offers last week\'s recap', promptText.includes(String(total)), promptText.slice(0, 80));
await shot('recap-prompt');

await page.locator('.recap-prompt__main').click();
await page.waitForSelector('.recap', { timeout: 5000 });
await page.waitForTimeout(2200);
const bars = await page.locator('.recap__bar').count();
check('one bar per card: intro, days, focus, places, hour, XP, goodbye', bars === 7, `${bars} bars`);
const big = (await page.locator('.recap-intro__number').textContent())?.trim();
check('it opens on how much was finished', big === String(total), big);
const compare = (await page.locator('.recap-intro__compare').textContent())?.trim();
check('compared with the week before', compare === `${total - 5} more than the week before`, compare);
await shot('recap-1-intro');

const stage = await page.locator('.recap__stage').boundingBox();
const tapAt = async (share) => {
  await page.mouse.click(stage.x + stage.width * share, stage.y + stage.height / 2);
  await page.waitForTimeout(1300);
};
const kind = () => page.locator('.recap__card').getAttribute('class');

await tapAt(0.85);
check('tapping the far side goes on', /recap__card--days/.test(await kind()));
const best = await page.locator('.recap-days__col.is-best .recap-days__count').textContent();
check('the best day stands out', best?.trim() === '4', best);
await page.waitForTimeout(600);
await shot('recap-2-days');

// Holding pauses: the bar stops filling, and letting go does not turn the card.
const fillNow = () =>
  page.locator('.recap__bar').nth(1).locator('.recap__bar-fill').evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).a);
await page.mouse.move(stage.x + stage.width * 0.6, stage.y + stage.height / 2);
await page.mouse.down();
await page.waitForTimeout(500);
const held1 = await fillNow();
await page.waitForTimeout(1200);
const held2 = await fillNow();
await page.mouse.up();
await page.waitForTimeout(500);
check('holding pauses the card', Math.abs(held2 - held1) < 0.01, `${held1.toFixed(3)} → ${held2.toFixed(3)}`);
check('and letting go stays on it', /recap__card--days/.test(await kind()));
const running1 = await fillNow();
await page.waitForTimeout(1000);
const running2 = await fillNow();
check('then it carries on', running2 > running1, `${running1.toFixed(3)} → ${running2.toFixed(3)}`);

await tapAt(0.12);
check('tapping the near side goes back', /recap__card--intro/.test(await kind()));

for (const [name, cls] of [['focus', 'focus'], ['places', 'places'], ['hour', 'rhythm'], ['xp', 'level']]) {
  await page.keyboard.press('ArrowRight');
  if (name === 'focus') await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(2200);
  check(`the ${name} card`, new RegExp(`recap__card--${cls}`).test(await kind()), (await kind())?.split(' ').pop());
  if (cls === 'focus') {
    const time = (await page.locator('.recap-focus__time').textContent())?.trim();
    check('focus counts only the session kept to the end', /^40\s?m/.test(time ?? ''), time);
    check('and grows a crystal for each session', (await page.locator('.recap-focus__crystal').count()) === 2);
  }
  if (cls === 'rhythm') {
    const hour = (await page.locator('.recap-rhythm__label').textContent())?.trim();
    check('the hour card names the busiest hour', /^0?9/.test(hour ?? ''), hour);
  }
  await shot(`recap-${name}`);
}

// Left alone, a card moves on by itself.
await page.keyboard.press('ArrowLeft');
await page.waitForTimeout(7600);
check('a card moves on by itself', /recap__card--level/.test(await kind()), (await kind())?.split(' ').pop());

await page.keyboard.press('ArrowRight');
await page.waitForTimeout(1800);
check('the last card says goodbye', /recap__card--outro/.test(await kind()));
await shot('recap-outro');
await page.getByRole('button', { name: /^done$/i }).click();
await page.waitForTimeout(800);
check('Done closes it', (await page.locator('.recap').count()) === 0);
check('and the prompt is retired', (await page.locator('.recap-prompt').count()) === 0);

await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForTimeout(3500);
check('for good: the account remembers the week was watched', (await page.locator('.recap-prompt').count()) === 0);

// Any time, from Progress: the last seven days. Swipe down to put it away.
await page.goto(`${BASE}progress`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);
await page.locator('.recap-open').click();
await page.waitForSelector('.recap', { timeout: 5000 });
await page.waitForTimeout(1200);
check('Progress opens the last seven days', (await page.locator('.recap').count()) === 1);
const card = await page.locator('.recap__card').boundingBox();
await page.mouse.move(card.x + card.width / 2, card.y + card.height * 0.4);
await page.mouse.down();
await page.mouse.move(card.x + card.width / 2, card.y + card.height * 0.4 + 260, { steps: 10 });
await page.mouse.up();
await page.waitForTimeout(900);
check('swiping down puts it away', (await page.locator('.recap').count()) === 0);

// ── Right to left ───────────────────────────────────────────────────────
await page.goto(`${BASE}settings`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2000);
await page.getByRole('tablist', { name: 'Language', exact: true }).getByRole('tab', { name: /العربية/ }).click();
await page.waitForTimeout(1500);
await page.getByRole('button', { name: /أعد عرض المقدّمة/ }).click();
await page.waitForTimeout(1000);
await page.keyboard.press('ArrowLeft');
await page.waitForTimeout(1200);
check('in Arabic, the left arrow is forward', (await step()) === 'الخطوة 2 من 5', await step());
const vp = await page.locator('.onboarding__viewport').boundingBox();
await page.mouse.move(vp.x + vp.width * 0.3, vp.y + vp.height / 2);
await page.mouse.down();
await page.mouse.move(vp.x + vp.width * 0.8, vp.y + vp.height / 2, { steps: 12 });
await page.mouse.up();
await page.waitForTimeout(1300);
check('and dragging rightwards turns the page', (await step()) === 'الخطوة 3 من 5', await step());
await shot('intro-rtl');
await page.keyboard.press('Escape');
await page.waitForTimeout(500);
await page.locator('.segmented').first().getByRole('tab', { name: /English/ }).click();
await page.waitForTimeout(800);

await finish(browser, errors, failures, 'STORIES WORK');
