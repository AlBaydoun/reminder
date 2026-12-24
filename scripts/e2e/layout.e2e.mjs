// Every screen, on phones and a desktop, in all three languages: nothing may
// slide sideways, sit on top of something else, or hide the name of a task.
import { BASE, checker, finish, launch, signUp } from './harness.mjs';

const { browser, context, page, errors } = await launch({ width: 390, height: 844 });
const { check, failures } = checker();

const ROUTES = ['', 'plan', 'list', 'cards', 'alarms', 'progress', 'garden', 'habits', 'matrix', 'focus', 'timeline', 'draw', 'insights', 'settings', 'trash', 'galaxy'];

/** What is wrong with the screen as it stands, in words. */
const inspect = () => {
  const problems = [];
  const name = (e) => `${String(e.className?.baseVal ?? e.className).slice(0, 40)} "${(e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 24)}"`;
  const view = document.querySelector('.view');
  if (!view) return ['the screen did not draw'];
  if (view.scrollWidth > view.clientWidth + 1) problems.push(`slides sideways: ${view.scrollWidth} in ${view.clientWidth}`);

  // Seen by someone: it has size, and no scrolling or clipping ancestor hides it.
  const seen = (e) => {
    const r = e.getBoundingClientRect();
    const style = getComputedStyle(e);
    if (!r.width || !r.height || style.visibility === 'hidden' || Number(style.opacity) < 0.05) return false;
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    for (let p = e.parentElement; p && p !== view; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (s.overflowX === 'visible' && s.overflowY === 'visible') continue;
      const q = p.getBoundingClientRect();
      if (x < q.left || x > q.right || y < q.top || y > q.bottom) return false;
    }
    return true;
  };
  const controls = [...view.querySelectorAll('button, a, input, select')].filter(seen);
  // The capacity label is drawn across the workload chart on purpose.
  const words = [...view.querySelectorAll('*')].filter((e) => !e.children.length && e.textContent.trim() && !e.closest('svg, .workload') && seen(e));
  for (const c of controls) {
    const a = c.getBoundingClientRect();
    if (a.right > innerWidth + 1 || a.left < -1) problems.push(`off the screen: ${name(c)}`);
    for (const w of words) {
      if (c.contains(w) || w.contains(c)) continue;
      const b = w.getBoundingClientRect();
      const across = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const down = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (across > 3 && down > 3) problems.push(`${name(c)} covers ${name(w)}`);
    }
  }
  for (const pill of [...view.querySelectorAll('.countdown')].filter(seen)) {
    if (pill.scrollWidth > pill.clientWidth + 2) problems.push(`spills out of its pill: ${name(pill)}`);
  }
  for (const title of [...view.querySelectorAll('.item-row__title, .task-line > .grow, .alarm-card h3')].filter((e) => e.textContent.trim())) {
    if (title.getBoundingClientRect().width < 60) problems.push(`no room for its name: ${name(title)}`);
  }
  return [...new Set(problems)];
};

console.log('layout\n');
await signUp(page, 'layout');

// A hard case for a row: a long name with a deadline and a repeat beside it.
await page.locator('.quick-add__input').first().fill('Collect the documents for the insurance renewal every monday at 8');
await page.locator('.quick-add__input').first().press('Enter');
await page.waitForTimeout(1200);

for (const locale of ['en', 'ar', 'ru']) {
  await page.goto(`${BASE}settings`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.segmented');
  await page.locator('.segmented').first().getByRole('tab').nth(['en', 'ar', 'ru'].indexOf(locale)).click();
  await page.waitForFunction((l) => document.documentElement.lang === l, locale);
  for (const [width, height] of locale === 'en' ? [[320, 640], [390, 844], [1280, 900]] : [[320, 640], [390, 844]]) {
    await page.setViewportSize({ width, height });
    const wrong = [];
    for (const route of ROUTES) {
      await page.evaluate((to) => {
        window.history.pushState({}, '', to);
        window.dispatchEvent(new PopStateEvent('popstate'));
      }, `/${route}`);
      await page.waitForFunction((to) => {
        const shown = document.querySelectorAll('[data-route]');
        return shown.length === 1 && shown[0].dataset.route === to && shown[0].querySelector('.view');
      }, `/${route}`, { timeout: 8000 }).catch(async () => {
        const stuck = await page.locator('[data-route]').evaluateAll((all) => all.map((e) => `${e.dataset.route} (${e.innerText.slice(0, 40)})`));
        wrong.push(`/${route} never settled; showing ${stuck.join(' + ')}`);
      });
      await page.waitForTimeout(250);
      for (const problem of await page.evaluate(inspect)) wrong.push(`/${route} ${problem}`);
    }
    check(`${locale} at ${width}px: ${ROUTES.length} screens hold together`, wrong.length === 0, wrong.slice(0, 6).join('\n        '));
  }
}

await context.close();
await finish(browser, errors, failures, 'layout holds');
