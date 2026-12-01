// Swipe through the deck with a real pointer, and check the server agrees.
import { BASE, checker, finish, launch, signUp } from './harness.mjs';

const { browser, page, errors } = await launch({ width: 1000, height: 900 });
const { check, failures } = checker();
const shots = process.env.E2E_SHOTS;
const API = new URL('/api', BASE).href;

console.log('cards\n');
const email = await signUp(page, 'cards');

// A second, independent client: the server's view of the account.
const token = await fetch(`${API}/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email, password: 'correct-horse-battery' }),
}).then((r) => r.json()).then((d) => d.accessToken);
const serverItem = async (title) => {
  const { items } = await fetch(`${API}/items`, { headers: { Authorization: `Bearer ${token}` } }).then((r) => r.json());
  return items.find((i) => i.title === title);
};

await page.goto(`${BASE}cards`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(3000);

const count = async () => (await page.locator('.cards-count').textContent())?.trim();
const topTitle = async () => (await page.locator('.task-card.is-top .task-card__title').textContent())?.trim();
check('a deck is dealt', (await page.locator('.task-card.is-top').count()) === 1, await count());
check('with cards waiting behind the top one', (await page.locator('.task-card.is-back').count()) > 0);
if (shots) await page.screenshot({ path: `${shots}/cards-deck.png` });

const centre = async () => {
  const box = await page.locator('.task-card.is-top').boundingBox();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

/** A drag at human speed: one step per frame. */
async function slowDrag(dx, dy, { hold = false } = {}) {
  const c = await centre();
  await page.mouse.move(c.x, c.y);
  await page.mouse.down();
  const steps = 18;
  for (let i = 1; i <= steps; i++) {
    await page.mouse.move(c.x + (dx * i) / steps, c.y + (dy * i) / steps);
    await page.waitForTimeout(16);
  }
  if (hold) return;
  await page.waitForTimeout(120); // stop before letting go, so there is no fling
  await page.mouse.up();
}

// ── the stamp tracks the finger ────────────────────────────────────────────
const first = await topTitle();
await slowDrag(140, 0, { hold: true });
const stamp = await page.locator('.task-card__stamp.is-today').evaluate((el) => Number(getComputedStyle(el).opacity));
const tilt = await page.locator('.task-card.is-top').evaluate((el) => el.style.transform);
check('dragging right shows the Today stamp', stamp > 0.9, `opacity ${stamp.toFixed(2)}`);
check('and tilts the card with the drag', /rotate\(\d/.test(tilt), tilt.match(/rotate\([^)]+\)/)?.[0]);
if (shots) await page.screenshot({ path: `${shots}/cards-dragging.png` });
await page.waitForTimeout(100);
await page.mouse.up();
await page.waitForTimeout(900);

const afterRight = await serverItem(first);
const today = new Date().toDateString();
check('swiping right puts it on today', afterRight?.dueAt && new Date(afterRight.dueAt).toDateString() === today,
  afterRight?.dueAt ? new Date(afterRight.dueAt).toString().slice(0, 21) : 'no date');
check('and deals the next card', (await topTitle()) !== first, `${first} → ${await topTitle()}`);

// ── a short, slow drag is not a decision ───────────────────────────────────
const before = await topTitle();
const beforeCount = await count();
await slowDrag(50, 0);
await page.waitForTimeout(700);
check('a small, slow drag springs back', (await topTitle()) === before && (await count()) === beforeCount);
const settled = await page.locator('.task-card.is-top').evaluate((el) => el.style.transform);
check('all the way back to the middle', /translateX\(0px\)|none|^$/.test(settled) || !/translateX\(-?[1-9]/.test(settled), settled.slice(0, 60));

// ── left is tomorrow ───────────────────────────────────────────────────────
//
// Velocity-based commits (a short fast flick) are covered by
// scripts/triage-check.ts rather than here. A headless browser on software
// rendering runs at around twelve frames a second, so every "flick" it can
// produce is genuinely slow — the measured release velocity is accurate, there
// is just no fast finger to measure. The rule itself is pure and tested there.
const leftTitle = await topTitle();
await slowDrag(-170, 0);
await page.waitForTimeout(900);
check('swiping left deals the next card', (await topTitle()) !== leftTitle);
const tomorrowItem = await serverItem(leftTitle);
const tomorrow = new Date(Date.now() + 86_400_000).toDateString();
check('and moves it to tomorrow', tomorrowItem?.dueAt && new Date(tomorrowItem.dueAt).toDateString() === tomorrow,
  tomorrowItem?.dueAt ? new Date(tomorrowItem.dueAt).toString().slice(0, 21) : 'no date');

// ── up is done, and pays out ───────────────────────────────────────────────
const doneTitle = await topTitle();
await slowDrag(0, -170);
await page.waitForTimeout(400);
check('swiping up finishes it, with its XP', (await page.locator('.xp-chip').count()) > 0);
await page.waitForTimeout(800);
check('and the server has it done', (await serverItem(doneTitle))?.status === 'done');

// ── undo puts it all back ──────────────────────────────────────────────────
await page.locator('.celebration-card').click().catch(() => undefined);
await page.locator('.cards-action.is-undo').click();
await page.waitForTimeout(1200);
check('undo brings the card back', (await topTitle()) === doneTitle);
check('and reopens it on the server', (await serverItem(doneTitle))?.status === 'open');

// ── every gesture is also a button and a key ───────────────────────────────
const viaButton = await topTitle();
await page.locator('.cards-action.is-next-week').click();
await page.waitForTimeout(900);
const nextWeekItem = await serverItem(viaButton);
check('the Next week button works', nextWeekItem?.dueAt && new Date(nextWeekItem.dueAt).getDay() === 1,
  nextWeekItem?.dueAt ? new Date(nextWeekItem.dueAt).toString().slice(0, 15) : 'no date');

const viaKey = await topTitle();
await page.keyboard.press('ArrowRight');
await page.waitForTimeout(900);
check('so does the right arrow key', (await topTitle()) !== viaKey);
await page.keyboard.press('Backspace');
await page.waitForTimeout(900);
check('and Backspace undoes it', (await topTitle()) === viaKey);

// ── on a phone ─────────────────────────────────────────────────────────────
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(800);
const narrow = await page.locator('.task-card.is-top').boundingBox();
check('the card fits a phone screen', narrow && narrow.x >= 8 && narrow.x + narrow.width <= 382,
  narrow ? `${Math.round(narrow.x)}..${Math.round(narrow.x + narrow.width)} of 390` : 'none');
const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
check('with no sideways scroll', overflow <= 0, `${overflow}px`);
if (shots) await page.screenshot({ path: `${shots}/cards-phone.png` });

await finish(browser, errors, failures, 'CARDS WORK');
