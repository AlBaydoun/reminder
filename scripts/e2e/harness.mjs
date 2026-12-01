/**
 * Shared pieces for the browser tests.
 *
 * Playwright is not a dependency of this project — a browser download on every
 * install would be a poor trade for tests a contributor runs occasionally — so
 * it is found at run time: PLAYWRIGHT_PATH if set, otherwise a normal import.
 *
 *   npm i -D playwright && npx playwright install chromium
 *   node scripts/e2e/progress.e2e.mjs
 */

export async function loadPlaywright() {
  const where = process.env.PLAYWRIGHT_PATH ?? 'playwright';
  try {
    return await import(where);
  } catch {
    console.error(
      'These tests drive a real browser and need Playwright:\n' +
        '  npm i -D playwright && npx playwright install chromium\n' +
        'or point PLAYWRIGHT_PATH at an existing install.',
    );
    process.exit(2);
  }
}

export const BASE = process.env.E2E_BASE ?? 'http://localhost:4000/';

export async function launch({ width = 1280, height = 900, offline = false } = {}) {
  const { chromium } = await loadPlaywright();
  const browser = await chromium.launch({
    ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
  });
  const context = await browser.newContext({ viewport: { width, height } });
  const origin = new URL(BASE).origin;
  await context.grantPermissions(['notifications'], { origin }).catch(() => undefined);
  if (offline) await context.setOffline(true);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  return { browser, context, page, errors };
}

export function checker() {
  let failed = 0;
  const check = (name, ok, detail = '') => {
    console.log(`  ${ok ? ' ok  ' : 'FAIL '} ${name}${detail ? '  ' + detail : ''}`);
    if (!ok) failed++;
  };
  return { check, failures: () => failed };
}

/**
 * A fresh account, so every run starts from a known state. A new account is
 * greeted by the introduction; it is skipped unless a test is about it.
 */
export async function signUp(page, prefix = 'e2e', { keepIntro = false } = {}) {
  const email = `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@example.com`;
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);
  const toggle = page.getByRole('button', { name: /create|sign up|register/i }).first();
  if (await toggle.count()) await toggle.click().catch(() => undefined);
  await page.waitForTimeout(400);
  await page.locator('input[type="email"]').first().fill(email);
  await page.locator('input[type="password"]').first().fill('correct-horse-battery');
  const name = page.locator('input[type="text"]').first();
  if (await name.count()) await name.fill('E2E').catch(() => undefined);
  await page.getByRole('button', { name: /create|sign up|continue|register/i }).first().click();
  await page.waitForSelector('.app-shell, .topbar, .tabbar', { timeout: 20000 });
  await page.waitForTimeout(2500);
  if (!keepIntro) {
    const skip = page.locator('.onboarding__skip');
    if (await skip.count()) {
      await skip.click();
      await page.waitForTimeout(600);
    }
  }
  return email;
}

export async function finish(browser, errors, failures, label) {
  console.log('\n  page errors:', errors.length ? errors.slice(0, 3).join(' | ') : 'none');
  await browser.close();
  const failed = failures() + (errors.length ? 1 : 0);
  console.log(failed ? `\n${failed} FAILED` : `\n${label}`);
  process.exit(failed ? 1 : 0);
}
