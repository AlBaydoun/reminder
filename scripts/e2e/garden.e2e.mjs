// Focus grows a crystal; every session is planted in the garden; the
// companion stands in the progress hero. All three are WebGL, so these checks
// look at the pixels, not just that a <canvas> exists.
import { BASE, checker, finish, launch, signUp } from './harness.mjs';

const { browser, page, errors } = await launch();
const { check, failures } = checker();
const shots = process.env.E2E_SHOTS;

/**
 * How much of an element is drawn on: the share of pixels that differ clearly
 * from its top-left corner. A WebGL canvas that failed to render is one flat
 * colour and scores about zero.
 */
async function inkOf(locator) {
  const png = await locator.screenshot();
  return page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const { data } = ctx.getImageData(0, 0, c.width, c.height);
    const [r0, g0, b0] = [data[0], data[1], data[2]];
    let inked = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (Math.abs(data[i] - r0) + Math.abs(data[i + 1] - g0) + Math.abs(data[i + 2] - b0) > 40) inked++;
    }
    return inked / (data.length / 4);
  }, png.toString('base64'));
}

/** Pretend the running session started `minutes` ago, then reload so it restores. */
async function backdate(minutes) {
  await page.evaluate((m) => {
    const raw = JSON.parse(localStorage.getItem('nexus.focusSession'));
    raw.startedAt = Date.now() - m * 60_000;
    raw.accumulatedMs = 0;
    localStorage.setItem('nexus.focusSession', JSON.stringify(raw));
  }, minutes);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.focus-overlay', { timeout: 15000 });
  await page.waitForTimeout(2500);
}

console.log('garden\n');
await signUp(page, 'garden');

// An empty garden says so, rather than showing a bare island.
await page.goto(`${BASE}garden`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(3000);
check('a new garden is an empty state', (await page.locator('.garden-stage .empty-state, .garden-stage [class*="empty"]').count()) > 0);
check('with no 3D loaded for nothing', (await page.locator('.garden-stage canvas').count()) === 0);

// ── A focus session, kept to the end. ──
await page.goto(`${BASE}focus`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);
const firstTitle = (await page.locator('.focus-card__title').first().textContent())?.trim();
await page.locator('.focus-card__actions .btn').first().click();
await page.waitForSelector('.focus-overlay', { timeout: 10000 });
await page.waitForTimeout(3000);
check('the overlay grows a crystal', (await page.locator('.focus-overlay__crystal canvas').count()) === 1);
const earlyInk = await inkOf(page.locator('.focus-overlay__crystal'));
check('which is actually drawn', earlyInk > 0.01, `${(earlyInk * 100).toFixed(1)}% inked`);
if (shots) await page.screenshot({ path: `${shots}/focus-crystal-early.png` });

await backdate(20);
const lateInk = await inkOf(page.locator('.focus-overlay__crystal'));
check('and grows with the session', lateInk > earlyInk, `${(earlyInk * 100).toFixed(1)}% → ${(lateInk * 100).toFixed(1)}%`);
const clock = (await page.locator('.focus-overlay__time').textContent())?.trim();
check('the clock is still centred text over it', /^\d\d:\d\d$/.test(clock ?? ''), clock);
const ringBox = await page.locator('.focus-overlay__ring').boundingBox();
const clockBox = await page.locator('.focus-overlay__clock').boundingBox();
const offCentre = Math.abs(ringBox.x + ringBox.width / 2 - (clockBox.x + clockBox.width / 2));
check('and stays in the middle of the ring', offCentre < 4, `${offCentre.toFixed(1)}px off`);
if (shots) await page.screenshot({ path: `${shots}/focus-crystal-late.png` });

// Finishing early still counts the time spent.
await page.locator('.focus-overlay__actions .btn-primary').click();
await page.waitForTimeout(2500);
check('marking it done closes the overlay', (await page.locator('.focus-overlay').count()) === 0);

// ── A second session, abandoned. ──
await page.goto(`${BASE}focus`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);
await page.locator('.focus-card__actions .btn').first().click();
await page.waitForSelector('.focus-overlay', { timeout: 10000 });
await backdate(3);
await page.locator('.focus-overlay__close').click();
await page.waitForTimeout(2000);

// ── The garden now holds both. ──
await page.goto(`${BASE}garden`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.garden-stage canvas', { timeout: 15000 });
await page.waitForTimeout(4000);
const stats = await page.locator('.garden-stat strong').allTextContents();
check('one crystal for the session that was kept', stats[0]?.trim() === '1', JSON.stringify(stats));
check('kept is half', stats[2]?.trim() === '50%', stats[2]);
const label = await page.locator('.garden-stage').getAttribute('aria-label');
check('the scene has a spoken summary', /1/.test(label ?? '') && label.length > 10, label);
const gardenInk = await inkOf(page.locator('.garden-stage canvas'));
check('the garden is drawn', gardenInk > 0.2, `${(gardenInk * 100).toFixed(1)}% inked`);
if (shots) await page.screenshot({ path: `${shots}/garden.png` });

// Tapping a crystal names its session. The crystals sit near the centre of the
// island, so sweep a small grid there until one is hit.
const stage = await page.locator('.garden-stage canvas').boundingBox();
let picked = false;
for (let dy = -40; dy <= 60 && !picked; dy += 10) {
  for (let dx = -60; dx <= 60 && !picked; dx += 10) {
    await page.mouse.click(stage.x + stage.width / 2 + dx, stage.y + stage.height / 2 + dy);
    await page.waitForTimeout(120);
    picked = (await page.locator('.garden-card').count()) > 0;
  }
}
check('tapping a crystal names its session', picked);
if (picked) {
  const card = (await page.locator('.garden-card').textContent()) ?? '';
  const titleWord = (firstTitle ?? '').replace(/^\W+/, '').split(/\s+/)[0];
  check('with the task and the time', card.includes(titleWord) || /min|мин|دقيقة/.test(card), card.slice(0, 80));
  if (shots) await page.screenshot({ path: `${shots}/garden-picked.png` });
}

// ── The companion. ──
await page.goto(`${BASE}progress`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.companion canvas', { timeout: 15000 });
await page.waitForTimeout(2500);
const companionInk = await inkOf(page.locator('.companion'));
check('the companion stands in the progress hero', companionInk > 0.02, `${(companionInk * 100).toFixed(1)}% inked`);
if (shots) await page.screenshot({ path: `${shots}/companion.png` });

// Every tier draws. Reaching the top for real takes months, so the progress
// screen is handed a history big enough for each tier in turn: completions
// worth 41 XP each (two-hour, top-priority, high-energy tasks).
const TIER_LEVELS = { spark: 1, ember: 3, comet: 6, star: 10, nova: 15, pulsar: 22, nebula: 30, galaxy: 40 };
const xpForLevel = (level) => Math.round(60 * Math.pow(level - 1, 1.6));
for (const [tier, level] of Object.entries(TIER_LEVELS)) {
  const count = Math.ceil(xpForLevel(level) / 41) + 1;
  const now = Date.now();
  const events = Array.from({ length: count }, (_, i) => ({
    kind: 'completed',
    at: new Date(now - (i + 1) * 9 * 60_000).toISOString(),
    itemId: `tier-${tier}-${i}`,
    title: 'Fixture',
    icon: '',
    effortMinutes: 120,
    priority: 4,
    energy: 5,
  }));
  await page.route('**/brain/history*', (route) =>
    route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ events, timeZone: 'UTC', serverTime: new Date(now).toISOString() }),
    }),
  );
  await page.goto(`${BASE}progress`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.companion canvas', { timeout: 15000 });
  await page.waitForTimeout(2200);
  const shown = (await page.locator('.progress-hero__tier').first().textContent().catch(() => ''))?.trim();
  const ink = await inkOf(page.locator('.companion'));
  check(`the ${tier} companion draws`, ink > 0.02 && new RegExp(tier, 'i').test(shown ?? tier), `${(ink * 100).toFixed(1)}% inked, hero says "${shown}"`);
  if (shots) await page.locator('.progress-hero').screenshot({ path: `${shots}/companion-${tier}.png` });
  await page.unroute('**/brain/history*');
}

// Nothing keeps drawing once the screen is still: the canvases pace
// themselves, and a hidden tab draws nothing at all.
const frames = await page.evaluate(
  () =>
    new Promise((resolve) => {
      let n = 0;
      const start = performance.now();
      const tick = () => {
        n++;
        if (performance.now() - start < 1000) requestAnimationFrame(tick);
        else resolve(n);
      };
      requestAnimationFrame(tick);
    }),
);
check('the page stays responsive with 3D on screen', frames > 5, `${frames} frames in 1s`);

await finish(browser, errors, failures, 'GARDEN WORKS');
