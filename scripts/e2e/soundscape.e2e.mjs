// Focus soundscapes: each one really makes sound, it follows the session,
// and the choice is remembered. The level meter is driven by an analyser on
// the actual output, so reading it is reading the sound.
import { BASE, checker, finish, launch, signUp } from './harness.mjs';

const { browser, page, errors } = await launch({ width: 1100, height: 900 });
const { check, failures } = checker();
const shots = process.env.E2E_SHOTS;

console.log('soundscape\n');
await signUp(page, 'sound');

await page.goto(`${BASE}focus`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);
await page.locator('.focus-card__actions .btn').first().click();
await page.waitForSelector('.focus-overlay', { timeout: 10000 });
await page.waitForTimeout(800);

const toggle = page.locator('.soundscape__toggle');
check('the focus screen has a sound button, silent to start', /Silence/.test((await toggle.textContent()) ?? ''));
await toggle.click();
await page.waitForTimeout(300);
check('it offers five sounds and silence', (await page.locator('.soundscape__choice').count()) === 6);

/** The loudest meter bar right now, sampled a few times over a second. */
const level = async () => {
  let best = 0;
  for (let i = 0; i < 6; i++) {
    const scales = await page.locator('.soundscape__bar').evaluateAll((bars) =>
      bars.map((b) => {
        const m = /scaleY\(([\d.]+)\)/.exec(b.style.transform);
        return m ? Number(m[1]) : 0;
      }),
    );
    best = Math.max(best, ...scales, 0);
    await page.waitForTimeout(170);
  }
  return best;
};

const results = {};
for (const name of ['Rain', 'Waves', 'Brown noise', 'Forest', 'Fireplace']) {
  await page.locator('.soundscape__choice', { hasText: name }).click();
  await page.waitForTimeout(2200); // past the fade-in
  results[name] = await level();
  check(`${name} makes sound`, results[name] > 0.2, `meter at ${results[name].toFixed(2)}`);
}
if (shots) await page.screenshot({ path: `${shots}/soundscape.png` });

// Quieter when turned down.
const loud = await level();
await page.locator('.soundscape__volume input').fill('0.1');
await page.waitForTimeout(1200);
const quiet = await level();
check('the volume turns it down', quiet < loud, `${loud.toFixed(2)} → ${quiet.toFixed(2)}`);
await page.locator('.soundscape__volume input').fill('0.6');

// It follows the session: pausing stops the meter.
// (Escape would end the session, so the panel is closed with its own button.)
await page.locator('.soundscape__toggle').click();
await page.locator('.focus-overlay__actions .btn').first().click(); // pause
await page.waitForTimeout(1500);
const paused = await page.locator('.soundscape__bar').evaluateAll((bars) => bars.every((b) => !b.style.transform));
check('pausing the session fades the sound out', paused);
await page.locator('.focus-overlay__actions .btn').first().click(); // resume
await page.waitForTimeout(2200);
check('and resuming brings it back', (await level()) > 0.2);

// Remembered: after a reload the session and the sound come back.
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForSelector('.focus-overlay', { timeout: 10000 });
await page.waitForTimeout(800);
check('the choice is remembered', /Fireplace/.test((await page.locator('.soundscape__toggle').textContent()) ?? ''));

// Silence means silence.
await page.locator('.soundscape__toggle').click();
await page.locator('.soundscape__choice', { hasText: 'Silence' }).click();
await page.waitForTimeout(500);
check('choosing silence removes the meter', (await page.locator('.soundscape__bar').count()) === 0);

await finish(browser, errors, failures, 'SOUNDSCAPES WORK');
