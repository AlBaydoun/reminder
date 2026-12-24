/**
 * Every browser test, a few at a time, against a running server.
 *
 *   npm run build && SIGNUP_LIMIT_PER_HOUR=500 npm start   # in one terminal
 *   npm run e2e                                           # in another
 *
 * Each suite signs up a fresh account, so a server on the default limit of
 * ten sign-ups an hour turns them away after a run or two.
 */
import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const tests = readdirSync(here).filter((f) => f.endsWith('.e2e.mjs')).sort();

/** Its own account and its own browser, so suites do not notice each other. */
const run = (test) =>
  new Promise((done) => {
    const child = spawn(process.execPath, [join(here, test)], { env: process.env });
    let output = '';
    child.stdout.on('data', (chunk) => (output += chunk));
    child.stderr.on('data', (chunk) => (output += chunk));
    child.on('close', (code) => {
      console.log(`\n━━ ${test}\n${output}`);
      done(code === 0);
    });
  });

// A few at a time: these measure animations, and a crowded machine drops frames.
const workers = Number(process.env.E2E_WORKERS ?? 3);
const queue = [...tests];
let failed = 0;
await Promise.all(
  Array.from({ length: workers }, async () => {
    for (let test = queue.shift(); test; test = queue.shift()) if (!(await run(test))) failed++;
  }),
);
console.log(failed ? `\n${failed} of ${tests.length} suites failed` : `\nall ${tests.length} suites passed`);
process.exit(failed ? 1 : 0);
