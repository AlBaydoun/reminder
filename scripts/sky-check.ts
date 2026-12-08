/**
 * The sky over Today, checked: day looks like day, night like night, the
 * colours never jump, and the moon is in the phase it is really in.
 */
import { moonPath, moonPhase, skyAt, starField } from '../web/src/lib/sky';

let failed = 0;
const check = (name: string, ok: boolean, detail = '') => {
  console.log(`  ${ok ? ' ok  ' : 'FAIL '} ${name}${detail ? '  ' + detail : ''}`);
  if (!ok) failed++;
};
const at = (h: number, m = 0) => new Date(2026, 5, 15, h, m, 0);
const lum = (hex: string) => (parseInt(hex.slice(1, 3), 16) * 0.2126 + parseInt(hex.slice(3, 5), 16) * 0.7152 + parseInt(hex.slice(5, 7), 16) * 0.0722) / 255;

console.log('sky\n');

const noon = skyAt(at(12));
const midnight = skyAt(at(0));
check('at noon the sun is at its highest and it is fully day', Math.abs(noon.sun.alt - 1) < 1e-9 && noon.night === 0 && noon.phase === 'day');
check('at midnight it is under the horizon and fully night', midnight.sun.alt < -0.9 && midnight.night === 1 && midnight.phase === 'night');
check('the moon keeps the opposite hours', midnight.moon.alt > 0.99 && noon.moon.alt < -0.9);
check('the sun crosses left to right', skyAt(at(7)).sun.x < skyAt(at(12)).sun.x && skyAt(at(12)).sun.x < skyAt(at(17)).sun.x);
check('sunrise and sunset sit on the horizon', Math.abs(skyAt(at(6)).sun.alt) < 1e-9 && Math.abs(skyAt(at(18)).sun.alt) < 1e-9);
check('phases: dawn, day, dusk, night', [5.5, 10, 18, 22].map((h) => skyAt(at(Math.floor(h), (h % 1) * 60)).phase).join() === 'dawn,day,dusk,night');
check('the sky is bright by day and dark by night', lum(noon.colors.mid) > 0.55 && lum(midnight.colors.mid) < 0.1,
  `${lum(noon.colors.mid).toFixed(2)} vs ${lum(midnight.colors.mid).toFixed(2)}`);
check('a low sun is amber, a high one near white', lum(skyAt(at(6, 20)).sun.color) < lum(noon.sun.color));

// No jumps: minute to minute the colours move by a sliver.
let worst = 0;
for (let m = 0; m < 24 * 60; m++) {
  const a = skyAt(at(Math.floor(m / 60), m % 60));
  const b = skyAt(at(Math.floor(((m + 1) % 1440) / 60), (m + 1) % 60));
  for (const k of ['top', 'mid', 'low'] as const) worst = Math.max(worst, Math.abs(lum(a.colors[k]) - lum(b.colors[k])));
}
check('the colours never jump, including across midnight', worst < 0.02, `largest step ${worst.toFixed(4)}`);
check('darkness is always between 0 and 1', Array.from({ length: 96 }, (_, i) => skyAt(at(Math.floor(i / 4), (i % 4) * 15)).night).every((n) => n >= 0 && n <= 1));

// The real moon. Known dates (UTC): new 29 Jan 2025 12:36, full 13 Jan 2025 22:27, full 24 Dec 2026 01:28.
const near = (value: number, target: number) => Math.min(Math.abs(value - target), 1 - Math.abs(value - target)) < 0.03;
check('new moon on 29 January 2025', near(moonPhase(new Date(Date.UTC(2025, 0, 29, 12, 36))), 0), moonPhase(new Date(Date.UTC(2025, 0, 29, 12, 36))).toFixed(3));
check('full moon on 13 January 2025', near(moonPhase(new Date(Date.UTC(2025, 0, 13, 22, 27))), 0.5), moonPhase(new Date(Date.UTC(2025, 0, 13, 22, 27))).toFixed(3));
check('full moon on 24 December 2026', near(moonPhase(new Date(Date.UTC(2026, 11, 24, 1, 28))), 0.5), moonPhase(new Date(Date.UTC(2026, 11, 24, 1, 28))).toFixed(3));
check('the phase is always within a cycle, before the epoch too', [new Date(Date.UTC(1990, 0, 1)), new Date(Date.UTC(2040, 0, 1))].every((d) => moonPhase(d) >= 0 && moonPhase(d) < 1));

// The drawn shape: lit share follows the phase.
const full = skyAt(new Date(Date.UTC(2025, 0, 13, 22, 27))).moon;
check('a full moon is fully lit', full.lit > 0.98, full.lit.toFixed(3));
check('a first quarter is lit on the right, a last quarter on the left',
  /A10 10 0 0 1 0 10/.test(moonPath(0.25, 10)) && /A10 10 0 0 0 0 10/.test(moonPath(0.75, 10)));
check('the terminator is a straight line at the quarters', /A0\.000 10/.test(moonPath(0.25, 10)));

const stars = starField();
check('the stars are always the same ones', JSON.stringify(stars) === JSON.stringify(starField()) && stars.length === 46);
check('and stay in the sky', stars.every((s) => s.x >= 0 && s.x <= 1 && s.y >= 0 && s.y <= 0.72));

console.log(failed ? `\n${failed} FAILED` : '\nthe sky keeps time');
process.exit(failed ? 1 : 0);
