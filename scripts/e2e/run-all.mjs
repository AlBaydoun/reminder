/**
 * Every browser test, one after another, against a running server.
 *
 *   npm run build && SIGNUP_LIMIT_PER_HOUR=500 npm start   # in one terminal
 *   npm run e2e                                           # in another
 *
 * Each suite signs up a fresh account, so a server on the default limit of
 * ten sign-ups an hour turns them away after a run or two.
 */
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const tests = readdirSync(here).filter((f) => f.endsWith('.e2e.mjs')).sort();
let failed = 0;
for (const test of tests) {
  console.log(`\n━━ ${test}`);
  const result = spawnSync(process.execPath, [join(here, test)], { stdio: 'inherit', env: process.env });
  if (result.status !== 0) failed++;
}
console.log(failed ? `\n${failed} of ${tests.length} suites failed` : `\nall ${tests.length} suites passed`);
process.exit(failed ? 1 : 0);
