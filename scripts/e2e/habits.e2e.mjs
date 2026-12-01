// Habits from repeating tasks, the year heatmap, and the priority matrix.
import { BASE, checker, finish, launch, signUp } from './harness.mjs';

const { browser, page, errors } = await launch({ width: 1280, height: 900 });
const { check, failures } = checker();
const shots = process.env.E2E_SHOTS;
const shot = async (name, opts = {}) => shots && page.screenshot({ path: `${shots}/${name}.png`, ...opts });

console.log('habits\n');
await signUp(page, 'habits');

// ── Habits ──────────────────────────────────────────────────────────────
await page.goto(`${BASE}habits`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2000);
check('no repeating tasks yet: an empty state that says how', (await page.locator('.view--habits .empty-state, .view--habits [class*="empty"]').count()) > 0);

// Made the way a person would: typed in plain words.
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2000);
for (const text of ['Stretch every day at 7am', 'Water the plants every Monday and Thursday']) {
  await page.locator('.quick-add__input').fill(text);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1500);
}

await page.goto(`${BASE}habits`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);
const cards = await page.locator('.habit-card').count();
check('each repeating task is a habit', cards === 2, `${cards} cards`);
const first = page.locator('.habit-card').first();
const firstTitle = (await first.locator('.habit-card__title').textContent())?.trim();
check('the one due today comes first, titled as it was typed', firstTitle === 'Stretch', firstTitle);
check('with the schedule in words', /day/i.test((await first.textContent()) ?? ''), (await first.locator('.faint').first().textContent())?.trim());
check('seven days this week', (await first.locator('.habit-week__cell').count()) === 7);
check('and twelve weeks of strip', (await first.locator('.habit-strip__cell').count()) === 84);
check('today is due', (await first.locator('.habit-dot.is-due').count()) === 1);
const plants = page.locator('.habit-card').nth(1);
const plantDays = await plants.locator('.habit-dot.is-upcoming, .habit-dot.is-done, .habit-dot.is-missed, .habit-dot.is-due').count();
const plantRest = await plants.locator('.habit-dot.is-rest').count();
check('Mondays and Thursdays: two days of the week, the rest off', plantDays <= 2 && plantRest >= 5, `${plantDays} scheduled, ${plantRest} off`);
await shot('habits-before');

await first.getByRole('button', { name: /done for today/i }).first().click();
await page.waitForTimeout(2500);
const after = page.locator('.habit-card', { hasText: /stretch/i });
check('doing it marks today done', (await after.locator('.habit-card__done').count()) === 1);
const note = (await page.locator('.toast').last().textContent())?.trim() ?? '';
const todayLabel = new Date().toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
check('the note says when it is next due', /Done\. Next: /.test(note), note);
check('which is not today: done early still covers today', !note.includes(todayLabel), `${note} (today is ${todayLabel})`);
check('and starts a streak', /1 in a row/.test((await after.locator('.habit-card__streak').textContent()) ?? ''),
  (await after.locator('.habit-card__streak').textContent())?.trim());
check('the week shows it', (await after.locator('.habit-dot.is-done').count()) >= 1);
await shot('habits-after');

await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForTimeout(3000);
const reloaded = page.locator('.habit-card', { hasText: /stretch/i });
check('and the server agrees after a reload', (await reloaded.locator('.habit-card__done').count()) === 1);

// ── Heatmap ─────────────────────────────────────────────────────────────
await page.goto(`${BASE}progress`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.heatmap', { timeout: 10000 });
await page.waitForTimeout(1500);
const cells = await page.locator('.heatmap__cell').count();
check('a year of days on a wide screen', cells > 300 && cells <= 371, `${cells} cells`);
check('today is marked', (await page.locator('.heatmap__cell.is-today').count()) === 1);
const todayLevel = await page.locator('.heatmap__cell.is-today').getAttribute('class');
check('and shaded for what was done', !/heat-0/.test(todayLevel ?? ''), todayLevel);
check('a scale legend, less to more', (await page.locator('.heatmap__swatch').count()) === 5);

const today = await page.locator('.heatmap__cell.is-today').boundingBox();
await page.mouse.move(today.x + today.width / 2, today.y + today.height / 2);
await page.waitForTimeout(300);
const tip = (await page.locator('.heatmap__tip').textContent()) ?? '';
check('hovering a day tells its number', /1 finished/.test(tip) && /Today/.test(tip), tip);
await shot('heatmap-hover');
await page.mouse.move(0, 0);

await page.locator('.heatmap__plot').focus();
await page.waitForTimeout(200);
const focusTip = (await page.locator('.heatmap__tip').textContent()) ?? '';
check('keyboard focus shows the same', /Today/.test(focusTip), focusTip);
await page.keyboard.press('ArrowLeft');
await page.waitForTimeout(200);
const weekAgo = (await page.locator('.heatmap__tip').textContent()) ?? '';
check('and the arrows move a week at a time', /Nothing finished/.test(weekAgo) && !/Today/.test(weekAgo), weekAgo);
const spoken = (await page.locator('.heatmap .sr-only').textContent()) ?? '';
check('read out for a screen reader too', spoken.length > 5, spoken);

await page.getByRole('button', { name: /^table$/i }).click();
await page.waitForTimeout(400);
const rows = await page.locator('.heatmap__table tbody tr').count();
check('a table view with the same numbers', rows >= 12, `${rows} months`);
const firstRow = (await page.locator('.heatmap__table tbody tr').first().textContent()) ?? '';
check('this month first, with what was finished', /1/.test(firstRow), firstRow);
await page.getByRole('button', { name: /^chart$/i }).click();

// On a phone, fewer weeks at a readable size.
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(800);
const phoneCells = await page.locator('.heatmap__cell').count();
const cellBox = await page.locator('.heatmap__cell').first().boundingBox();
check('a phone shows fewer weeks, not smaller squares', phoneCells < cells && cellBox.width >= 12, `${phoneCells} cells, ${cellBox.width}px`);
const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
check('with no sideways scrolling', overflow <= 1, `${overflow}px`);
await page.locator('.heatmap').scrollIntoViewIfNeeded();
await shot('heatmap-phone');
await page.setViewportSize({ width: 1280, height: 900 });

// ── Matrix ──────────────────────────────────────────────────────────────
await page.goto(`${BASE}matrix`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);
check('four quadrants', (await page.locator('.matrix__quadrant').count()) === 4);
const counts = async () =>
  Object.fromEntries(
    await Promise.all(
      ['doFirst', 'schedule', 'quick', 'later'].map(async (q) => [q, await page.locator(`.matrix__quadrant--${q} .matrix-card`).count()]),
    ),
  );
const before = await counts();
check('the sample tasks are sorted into them', Object.values(before).reduce((a, b) => a + b, 0) > 3, JSON.stringify(before));
await shot('matrix');

// Drag one from "Later" into "Do first".
const source = page.locator('.matrix__quadrant--later .matrix-card').first();
const title = (await source.locator('.matrix-card__title').textContent())?.trim();
const from = await source.boundingBox();
const target = await page.locator('.matrix__quadrant--doFirst').boundingBox();
await page.mouse.move(from.x + 6, from.y + from.height / 2);
await page.mouse.down();
await page.mouse.move(from.x + 40, from.y + from.height / 2 - 20, { steps: 4 });
await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 12 });
await page.waitForTimeout(150);
check('the square under the card lights up', (await page.locator('.matrix__quadrant--doFirst.is-lit').count()) === 1);
await shot('matrix-drag');
await page.mouse.up();
await page.waitForTimeout(1500);
const landed = await page.locator('.matrix__quadrant--doFirst .matrix-card', { hasText: title }).count();
check('dropping it moves it there', landed === 1, title);
check('with a note and an undo', /moved to do first/i.test((await page.locator('.toast').last().textContent()) ?? ''));

await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);
check('the move was saved: due today, high priority', (await page.locator('.matrix__quadrant--doFirst .matrix-card', { hasText: title }).count()) === 1);

// A short drag that ends where it started springs back and changes nothing.
const again = page.locator('.matrix__quadrant--doFirst .matrix-card', { hasText: title });
const box = await again.boundingBox();
await page.mouse.move(box.x + 6, box.y + box.height / 2);
await page.mouse.down();
await page.mouse.move(box.x + 30, box.y + box.height / 2 + 10, { steps: 5 });
await page.mouse.up();
await page.waitForTimeout(900);
check('a drag dropped in its own square stays put', (await page.locator('.matrix__quadrant--doFirst .matrix-card', { hasText: title }).count()) === 1);

// And without dragging: the little squares on the card.
await again.locator('.matrix-card__square--schedule').click();
await page.waitForTimeout(1200);
check('the squares on a card move it too', (await page.locator('.matrix__quadrant--schedule .matrix-card', { hasText: title }).count()) === 1);
await page.locator('.toast').last().getByRole('button', { name: /undo/i }).click();
await page.waitForTimeout(1500);
check('and undo puts it back', (await page.locator('.matrix__quadrant--doFirst .matrix-card', { hasText: title }).count()) === 1);

await finish(browser, errors, failures, 'HABITS, HEATMAP AND MATRIX WORK');
