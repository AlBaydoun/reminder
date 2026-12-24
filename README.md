# Nexus

**[▶ Try the live demo](https://albaydoun.github.io/reminder/)** — no sign-up,
nothing to install. Everything you do stays in your own browser.

A voice-driven to-do list and reminder system built around one idea:

> **A category and a task are the same thing.**
> "Cars" holds a child per vehicle, so it reads as a category.
> "Clean the kitchen" holds nothing, so it reads as a task.
> Add something inside a task and it becomes a category — no conversion, no
> separate concept, no migration.

There is one `items` table. A row with children renders as a category with a
progress ring; a leaf renders as a checkbox. Either can carry alarms, a due
date, a repeat rule, notes and sketches.

---

## What it does

| | |
|---|---|
| **Voice control** | Speak one sentence containing several commands. "add oil change under cars corolla and remind me tomorrow at eight and add cleaning" becomes three operations, applied atomically, with one-tap undo. English, Arabic and Russian. |
| **Alarms** | Multiple simultaneous alarms, twelve synthesized tones, your own uploaded sounds (on a phone the picker opens your music and ringtones), snooze, escalating ring, pre-alerts, and repeats down to "every other day at half past six". Notifications carry **Snooze** and **Done** buttons that work from the lock screen without opening the app. |
| **Countdowns** | Every unfinished task with a deadline wears a live clock and its date. It counts seconds under an hour, minutes under two days, and once the time passes it counts *up* — an overdue task should get louder, not disappear. |
| **Focus sessions** | One task, full screen, counting down, with everything else gone. Pause, add five minutes, or mark it done. Time comes from the wall clock, so a locked phone, a backgrounded tab or a reload does not lose the session. |
| **Colour** | Twelve inks, eight highlighter colours and a free colour picker. Every brush remembers its own colour, so switching from highlighter to pen does not switch to yellow ink. |
| **Reasoning** | A ranked focus queue that explains *why* each item is where it is, workload forecasting against your daily capacity, dependency-cycle detection, near-duplicate detection, and auto-categorisation learned from your own tree. |
| **Handwriting** | Write a task by hand and it stays handwritten — the ink is the row. The transcription becomes the title, so it is searchable, completable, schedulable and voice-addressable like any typed entry. Read by the browser's own engine where one exists, and by a built-in reader everywhere else. |
| **Brushes & fonts** | Fifteen brushes — fineliner, ballpoint, fountain, calligraphy, brush pen, marker, pencil, charcoal, crayon, highlighter, airbrush, neon, dashed, ribbon, eraser — driven by pressure, tilt and speed, each in any colour you choose. Forty-one typefaces for the canvas text tool and the interface. Draw a checkmark to complete a task, a star to pin it, a strike to delete it. |
| **3D Galaxy** | Categories as worlds around a sun: banded gas giants, rocky worlds with seas and ice caps, marbled icy ones, each painted by a shader from its category's colour and lit from the sun with a day side, a night side and an atmosphere. Size tracks how much is inside, a ring shows completion, overdue worlds glow red, and tasks orbit as moons. |
| **Add from anywhere** | The + in the phone's tab bar, `N` on a keyboard, a home-screen shortcut, or another app's Share menu. Type it the way you would say it and see what was understood before you add it. |
| **Backups** | A full copy of every account is written every night, plus a byte-exact database snapshot. Rotation, restore-with-safety-copy, manual export and import. A phone that keeps its own list makes a copy the first time it is opened each day, a week of them in `Documents/Nexus`, and can send one to any app. |
| **Works offline** | Lose the network and the app carries on: your tasks are there, the reasoning is computed on the device, and changes queue up and send themselves when you are back. Made for the train, the basement and the plane. |
| **Plans your day** | Not a ranked list — a timetable. Alarms are appointments, demanding work gets your sharpest hours (learned from when you actually finish things), and whatever will not fit is named rather than discovered at midnight. |
| **Home-screen widget** | The next alarm, counting down, on your Android home screen — so there is no reason to open the app just to check. |
| **Phone app** | iOS and Android builds of the same code, where alarms stop being a browser's best effort: the OS holds the schedule, so they ring with the app closed, the screen locked and after a reboot. Your own ringtones, real haptics, pencil pressure and tilt. |
| **Levels & streaks** | Finishing real work earns XP, levels and 23 achievements, and climbs eight tiers from Spark to Galaxy. Streaks forgive a missed day with earned freezes. All of it is worked out from the server's activity log, so ticking and unticking earns nothing. |
| **Daily quests** | Three small quests a day, such as "finish something before noon" or "keep a 25-minute focus session", worth bonus XP and more for all three. They fit what you actually do: habit or deep-work quests only appear for people who have habits or take on long tasks. |
| **Weekly boss** | Six original monsters, from the Snooze Hydra to the Someday Dragon, one each week. Every XP you earn is a hit you can watch land. Beat it and it goes on a trophy shelf. |
| **Focus sounds** | Rain, waves, brown noise, forest or a fireplace, generated in the browser with no downloads, with a level meter that shows the real output. It fades with the session. |
| **Celebrations** | A burst and a floating "+XP" where you tapped; cards for a goal met, a streak or an achievement; the whole screen for a new level. Sized to what you did, and quiet under reduced motion. |
| **Swipe cards** | Sort a long list fast: right for today, left for tomorrow, up when it is done, down for next week. The card follows your finger and keeps your swipe's speed when you let go. Buttons and arrow keys do the same, with undo. |
| **Focus garden** | A crystal grows inside the focus timer as you work. Every session is planted on a floating 3D island: kept sessions as tall crystals, abandoned ones as small grey shards. |
| **Companion** | A 3D figure in the Progress screen that changes with your tier: a spark gains embers, a comet's tail, a halo, rays and beams, then dissolves into a nebula and becomes a spiral galaxy. |
| **Weekly recap** | Your week told as stories: what you finished against the week before, your best day, focus time, where the work went, your busiest hour, XP and new achievements. Tap to move, hold to pause, swipe down to close. |
| **Habits** | Every repeating task gets a card: this month's hit rate as a ring, the week as seven dots (tap today's to do it), a 12-week strip, and a streak that a day early or late does not break. |
| **Priorities** | An urgent/important grid. Drag a task to another square and only the field that changes moves: priority up or down, or the due date to today or a week out. Undo included. |
| **Living sky** | The top of Today is a sky that keeps the time: dawn, day, dusk and night, the sun crossing from six to eighteen, then stars and the moon in tonight's real phase. |
| **Charts** | Insights shows the last 12 weeks, a 24-hour dial of when you finish things, your days of the week and a ring of where the work went. Timeline is a workload chart against your daily capacity, with anything over it hatched in red. |
| **Year heatmap** | Every day of the year, shaded against your own daily goal, with a tooltip per day, keyboard navigation and a table view. |
| **Themes & icons** | Six colour themes, each contrast-checked in dark and light, plus an icon picker searchable in all three languages. |
| **Introduction** | A five-slide swipeable tour for new accounts that ends by choosing a daily goal. It can be replayed from Settings. |
| **Languages** | English, العربية (full RTL) and Русский — interface *and* voice grammar. |

---

## The live demo

<https://albaydoun.github.io/reminder/>

GitHub Pages serves static files only, so it cannot run the Node/SQLite server.
The published build therefore swaps the API client for an implementation of the
**same surface** backed by IndexedDB (`VITE_DEMO=true`), so the page is the real
app with a backend that lives in your browser. TypeScript checks that swap: the
demo backend is assigned to `typeof serverApi`, so it cannot drift from the real
client without failing the build.

Working in the demo: voice commands, alarms with all twelve synthesized tones
and your own uploaded sounds, the pen recognizer, the 3D Galaxy, every reasoning
view, local snapshots and export/import. It opens on a seeded workspace with
real dates and three weeks of history, so the level, the garden, the habits
and the weekly recap all have something to show on a first visit. **Reset demo**
wipes it.

Not in the demo, and said so on the page rather than discovered by losing
something: syncing between devices, and the nightly backup — that is a server
cron job, so the demo offers on-demand local snapshots instead.

Build it yourself with `npm run build:demo` (`VITE_BASE` sets the sub-path), or
`npm run preview:demo` to serve it locally. Pushing to the default branch
rebuilds and republishes it through `.github/workflows/pages.yml`, gated behind
the typecheck and both test suites.

---

## Running it

```bash
npm install
cp server/.env.example server/.env     # then set JWT_SECRET (see below)
npm run dev                            # API on :4000, app on :5173
```

Open <http://localhost:5173> and create an account. A new account is seeded
with a small example tree so the category/task idea is visible immediately.

### Production

```bash
npm run build
NODE_ENV=production JWT_SECRET=$(node -e "console.log(require('crypto').randomBytes(48).toString('hex'))") npm start
```

The API server also serves the built front-end, so there is one process to
deploy and the session cookie stays same-origin. Everything lives at
<http://localhost:4000>.

### The phone app

```bash
npm run mobile:sync            # build the app bundle and copy it into both platforms
npm run mobile:android         # open it in Android Studio
npm run mobile:ios             # open it in Xcode (macOS only)
```

`mobile:sync` is the only step you need after changing anything in `web/src`.
The platform projects are committed, so a clone can build the app without
running any Capacitor scaffolding.

Built like that, the app keeps everything **on the phone**: it opens straight
into an empty workspace, stores it in the app's own database, and never asks
for an account. Nothing leaves the device, so there is no sync and the only
backup is the one you take — Settings → Export writes a JSON file to
`Documents/Nexus`, where the Files app can see it.

To sync with your own server instead, name it at build time:

```bash
VITE_API_BASE=https://nexus.example.com npm run mobile:sync
```

Your server needs to allow the app's origin, which it does by default; see
`NATIVE_ORIGINS` under Configuration. The choice is made when the app is built,
not inside it: there is no screen for typing a server address.

Requirements are the ordinary ones: Android Studio with an SDK of API 36 for
Android, and Xcode on a Mac for iOS. Without either, `.github/workflows/mobile.yml`
builds both on every push and attaches them to the run:

- **`nexus-android`** — a debug-signed APK that installs directly on a phone
  (allow installs from your browser or file manager when Android asks). The
  same job boots it in an emulator and keeps a screenshot, so "it builds" also
  means "it starts".
- **`nexus-ios-unsigned`** — an unsigned `.ipa`. Apple does not let an app run
  on an iPhone without a signature from an Apple account, so this needs one
  more step that only you can do: open the project in Xcode and pick your team,
  or re-sign the `.ipa` with a sideloading tool and your Apple ID.

`npm run build:mobile && node scripts/phone-build-check.mjs` opens the phone
bundle in a browser the way a fresh install opens it, and checks that it starts
empty, asks nothing of a server and keeps what you add across a restart.

### Tests

```bash
npm test              # every suite below
npm run test:nlp      # 25 utterances across the three languages
npm run test:recognition
npm run test:alarms   # the notification schedule handed to the phone's OS
npm run test:offline  # changes made with no connection, and their replay
npm run test:planner  # the day plan: deadlines, dependencies, capacity
npm run test:progress # XP, levels, streaks, freezes, achievements, anti-farming
npm run test:triage   # where each swipe sends a task, across DST and midnight
npm run test:garden   # the garden layout: stable, no overlaps, honest
npm run test:recap    # the weekly recap: week edges, time zones, agreement with XP
npm run test:habits   # schedules, early/late completions, streaks, rates
npm run test:matrix   # urgent/important: every move lands where it is dropped
npm run test:quests   # quests: same day same quests, fair pool, bonus agrees everywhere
npm run test:boss     # the weekly boss: rotation, health, damage, history
npm run test:sky      # the sky over Today: sun and moon paths, real moon phase
npm run test:stats    # the numbers behind the Insights charts
npm run test:sounds   # every alarm tone is loud, prompt and well-formed
npm run typecheck
```

Browser tests drive a real Chromium against a running server. Each suite signs
up a fresh account, so raise the sign-up limit on the server you test against:

```bash
npm run build && SIGNUP_LIMIT_PER_HOUR=500 npm start   # one terminal
npm run e2e                                           # another
```

They cover progress, celebrations, swipe cards, the garden and companion
(checking that WebGL actually drew), the introduction and recap (including
right-to-left), habits, the heatmap and the matrix, themes and icons, daily
quests, the weekly boss, the focus sounds (each one checked for actual
sound, through an analyser on the output), the charts, and the look of
things: the sky, the Galaxy's shaders (no compile errors, a sun and several
colours on the canvas), medals and empty-state drawings.
Playwright is not a dependency; point `PLAYWRIGHT_PATH` at an install.

---

## Configuration

`server/.env` — see `server/.env.example`.

| Variable | Default | Notes |
|---|---|---|
| `PORT` | `4000` | |
| `JWT_SECRET` | *(dev: generated)* | **Required in production.** In development a secret is generated once and written to `data/.dev-jwt-secret` so restarts do not sign everyone out. |
| `DATA_DIR` | `./data` | SQLite database and backups. |
| `BACKUP_CRON` | `0 3 * * *` | Nightly backup time, server local time. |
| `BACKUP_KEEP_DAILY` | `30` | Nightly snapshots retained. |
| `BACKUP_KEEP_MONTHLY` | `12` | Months retained beyond the daily window. |
| `CORS_ORIGIN` | `http://localhost:5173` | Comma-separated. Same-origin requests are always allowed. |
| `ALLOW_SIGNUP` | `true` | Set `false` to close registration once your account exists. |
| `SIGNUP_LIMIT_PER_HOUR` | `10` | New accounts per address per hour. Raise it on a local server for the browser tests, which sign up a fresh account per suite. |
| `NATIVE_ORIGINS` | *(on)* | The phone app's origins (`capacitor://localhost`, `https://localhost`) are accepted so it can sign in. Set `off` on a server with no phone clients. Plain `http://localhost` is deliberately **not** included — it is shared with every local dev server on the machine. |

Build-time, for the phone app:

| Variable | Default | Notes |
|---|---|---|
| `VITE_API_BASE` | *(none: keep data on the phone)* | The server the phone app syncs with, baked in at build time. Left unset, the app stores everything on the device and needs no account. |
| `VITE_NATIVE` | `false` | Set by `npm run build:mobile`. Selects the phone bundle: no service worker, absolute API URLs, OS-scheduled alarms. |

---

## How the pieces work

### Voice

The pipeline is: **Web Speech API → split → classify → extract → resolve →
confirm → batch apply → undo.**

Splitting is the subtle part. Cutting on every "and" would turn "buy bread and
butter" into two tasks, so a connector only splits when the text after it
actually begins a new instruction. Arabic writes "and" as a **و** glued to the
following word (`وذكرني` = "and remind me"), so it is detached first wherever
the remainder is a known verb.

Category references are resolved **against your real tree, in the browser**, so
"under cars corolla" becomes a concrete node before anything is sent, and the
confirmation sheet can show exactly where the item will land.

Two bugs worth recording, because both fail *silently*:

- JavaScript's `\b` word boundary is defined over ASCII word characters only,
  so `\bالاثنين\b` and `\bпонедельник\b` match **nothing**. The parser uses
  Unicode-aware lookarounds instead.
- `THREE.Color` cannot parse the space-separated CSS Color 4 form
  `hsl(200 78% 62%)` and silently returns white, which turned every untinted
  world in the Galaxy view grey.

Supported phrasing includes relative offsets ("in 20 minutes", "بعد ساعتين",
"через 20 минут"), weekdays, month/day dates, ordinals ("on the 15th"),
day parts ("in the morning", "مساء", "вечером"), spoken numerals ("at eight",
"الساعة ثمانية", "в восемь"), Arabic-Indic digits, and repeats ("every Friday
at 6 pm", "every other day", "كل جمعة", "каждую пятницу").

### Alarms

The engine runs a **one-second ticker**, not a `setTimeout` per alarm: long
timeouts are throttled in background tabs and are simply wrong after a device
sleeps, while comparing wall-clock time every second is immune to both. The
server owns *when* an alarm is due and reports its own clock with every poll,
so a wrong device clock cannot fire alarms early. An alarm whose time passed
while the app was closed still rings on the next open.

Tones are synthesized with the Web Audio API rather than shipped as files — no
download, no licensing, and they stay clean at any volume. FM synthesis for
bells and chimes, filtered noise for water and birdsong, swept oscillators for
sirens and radar.

Notifications carry **Snooze** and **Done** buttons. The service worker handles
the tap itself: with the app open it messages the tab, and with the app closed
it reopens it with the action in the URL, so pressing *Done* on a lock screen
completes the task either way — the closed case resolves the task from the
server when nothing is loaded yet, which is the whole point of the button.
A repeating task rolls forward instead of ending. Dismissing a notification
stops the ring.

Finishing a task silences its alarm — at the query, so the server, the demo
backend and the client all agree — and reopening it brings the alarm back.
Completing a *repeating* task rolls it forward rather than ending it, so only
the alarms that are genuinely over go quiet.

The next alarm is pinned to the header wherever you are in the app, counting
down — and on Android it is also on the home screen, as a widget that counts
down on its own without waking the app. A **health panel** on the alarms screen
lists every reason an alarm might not reach you — notification permission, whether sound has been unlocked
yet, whether the app is installed — each with the button that fixes it.

**A web app cannot ring reliably with its tab closed.** Nexus says so in the
interface rather than pretending otherwise: it asks for notification
permission, primes the audio context on your first interaction, and recommends
installing to the home screen. This is the main thing a native build will fix.

### Focus

The point of the app is attention, and a list is a menu of everything you are
*not* doing. A focus session removes the menu: one task, a 300-pixel ring, and
the time left. The session length defaults to the task's own effort estimate.

Elapsed time is derived from two numbers — the banked total and the wall-clock
instant the current run began — rather than accumulated by a ticker. A ticker
stops when the tab is backgrounded or the phone locks and the timer silently
runs slow; this cannot. It is also what makes the session survive a reload.

Every countdown in the app shares **one** ticker, and each subscriber picks its
resolution from how far away its deadline is: one second under an hour, one
minute under two days, five minutes beyond. A hundred rows do not mean a
hundred timers.

### Working offline

The server is still the truth. Losing it is now a degraded mode rather than a
wall: reads fall back to a local mirror of the workspace, the reasoning the
server normally does is computed on the device from the same data — reusing the
engine the published demo already runs — and changes go into a durable queue
that replays in order once there is a network again.

The hard part is not the queue, it is ids. Something created offline has no
real id, and every later change to it — a rename, an alarm, a subtask — points
at the temporary one. When the server issues the real id, every reference still
queued has to be rewritten, or the replay sends edits for a task that does not
exist. The mapping is persisted, substitution is deep, and an operation still
referring to something unresolved stops the run rather than being sent broken.

Three things this exposed, all of which would have made an installed app fail
to start with no connection:

- The service worker never cached the app's own bundles. Scripts are requested
  before the worker takes control, so on a first visit they never reach its
  fetch handler. They are precached now, from a list injected at build time.
- Cached files could not be found again. The API sends `Vary: Origin`; the
  worker's precache request carries no Origin and the page's `<script
  crossorigin>` request does, making them different cache entries. Lookups
  ignore Vary, which is correct for same-origin content-hashed files.
- A failed asset fell back to the app shell, answering a script request with
  HTML — rejected on MIME type, which reads as a broken app rather than a
  missing file.

And two that defeated the point entirely: restoring a session swallows a network
failure and reports "not signed in", so offline showed a login screen that
cannot be used without a network; and signing in never mirrored the user, so
there were tasks cached with nobody to show them to.

### Planning the day

A ranked list leaves the hardest question unanswered — whether it fits before
six, and which of it you are quietly not going to do.

Alarms are placed first, at their own time: they are appointments, not
preferences, and nothing is scheduled over them. Then demanding work gets first
refusal on the good hours. Filling earliest-first is simpler and wastes the
peak — the first task along takes the best hour whether it needs one or not, and
the hard thinking ends up wherever is left — so anything demanding chooses its
hour across the whole day before the rest fills in around it.

Which hours are good is **learned** from when tasks were actually finished,
weighted by effort, smoothed across neighbouring hours, and blended with a
conventional curve in proportion to how much history exists. Under a dozen
completions it says so and uses the default, rather than inventing a peak from
two data points. A night owl gets a late peak; the app does not insist mornings
are for deep work.

Hard rules stay hard: nothing before it may start, nothing finishing after it
is due, nothing before what it depends on, and a category with things inside it
is a heading rather than something you sit down and do. What will not fit is
listed with the reason, and by how much the day is over.

Every block carries its reason, because a timetable you cannot interrogate is
one you will not trust twice. It is recomputed from scratch each time and
nothing is stored, so it cannot disagree with the task list or go stale.

### The phone

The web app rings by running a ticker in an open tab. That is the best a
browser allows, and it is the whole reason this build exists.

Here the operating system is told, ahead of time, when to make a noise. The
schedule is reconciled after every poll rather than rewritten — cancelling and
re-scheduling everything every thirty seconds would leave a repeating window in
which an alarm about to fire briefly does not exist. Alarms are scheduled as
*exact*, which on Android needs a permission the user can revoke; when it is
missing the app says so instead of quietly becoming approximate. They survive a
reboot, and the activity is allowed to show over the lock screen.

A notification sound plays once, so an escalating alarm queues a short run of
follow-ups behind the first one and cancels them the moment it is acknowledged.

Notification ids are the sharp edge. Android addresses them with a signed
32-bit integer, and the obvious approach — hash the reminder id together with
its occurrence — is wrong: the birthday bound puts a collision at roughly a
quarter for a few tens of thousands of ids, and a collision means two alarms
share an id, one silently replaces the other, and an alarm never rings. That is
the one failure this app cannot have. Ids are therefore *allocated* from a
counter and remembered, so collisions are impossible rather than unlikely, and
the stored map is what lets an alarm be found again to cancel it. It was CI
that caught the hashed version; it had passed locally by luck.

The tones are the same ones the browser synthesizes. The OS plays a file, from
disk, while the app is not running — so `npm run sounds` renders each voice
through the real synth in a headless browser's `OfflineAudioContext` and writes
the result to `assets/alarm-tones`. Reimplementing them for the phone would
have meant two definitions of "chime" drifting apart; this way there is still
one, and the alarm on the phone is the alarm in the browser.

"A sound from inside the phone" finally means what it says. Android hands over
its own ringtone picker; iOS cannot — apps are not allowed to read the system
ringtones at all — so there it is a file picker, and the chosen file is *copied*
into the app's own Sounds directory. Referencing it where the user keeps it
would give an alarm that breaks when they move the file, and the breakage would
only surface at the moment it was meant to ring.

When the app is open the OS is still the thing making the sound, and the app
only raises the screen to act on it. Playing the tone in both places gave two
copies a fraction of a second apart, which sounds broken and is louder than
either was meant to be.

### Reasoning

Every score carries its reasons, because a number with no explanation is a
number to distrust.

```
score = 0.42·urgency + 0.34·importance + 0.12·quick-win + 0.12·staleness
      + 4·(items this unblocks)          … ×0.15 when blocked
```

Urgency decays exponentially with time-to-due; overdue work is pinned near the
top but grows slowly so a month-old item cannot bury everything due today.
Auto-categorisation scores each category as a bag of words drawn from its
descendants, weighted by inverse document frequency, so distinctive words
("tyres") count far more than common ones ("buy").

### Handwriting

**A handwritten entry is an entry.** It keeps your ink as its face in the list,
and the transcription becomes its title — which is what search, voice, the
focus ranking and the reasoning engine all read. It has a checkbox, a due date,
alarms and a place in the tree, exactly like a typed row. Complete it and the
handwriting is struck through, the way you would on paper.

Reading happens in three layers:

1. **Pen gestures.** One or two strokes that form a checkmark, star, circle or
   strike are an instruction, not writing, and are caught first.
2. **The platform engine** where one exists (Chrome on ChromeOS and Windows) —
   true on-device recognition, cursive included.
3. **Nexus's own reader** everywhere else. Strokes are split into lines, lines
   into characters, and each character is matched with the same $P point-cloud
   recognizer used for shapes. Word breaks are found by comparing each gap
   against the other gaps on the line rather than against a fixed threshold,
   because the blank to the right of a "p" is wider than the gap after an "l".

Two things scaling throws away had to be put back, because $P normalises
before matching:

- **Aspect ratio.** A dash, a "1" and an "l" are the same point cloud once
  scaled; the template's original proportions are kept and used as a prior.
- **Size relative to the line.** A full stop and a lower-case "o" are both just
  a circle. Height against the tallest thing on the line is the only thing that
  separates them.

`scripts/handwriting-check.ts` synthesises words with per-letter jitter,
varying size, uneven spacing and slant, and requires 90% character accuracy —
it currently reads 10/10 phrases exactly.

It reads **separated print, not joined cursive**, so the transcription is
always shown in an editable field and never applied silently. It appears as you
write, so most of the time correcting it is one keystroke or none.

### Brushes

Each brush is a set of physical parameters rather than a bespoke routine — how
much pressure changes the width, how much speed thins the line, whether the nib
is round or a chisel, how grainy the deposit is. A fountain pen that swells on
the downstroke and a charcoal stick that drags come out of the same code path.

Pressure response is applied only to real pen input: a mouse reports a constant
0.5, so responding to it would make every brush the same slightly-wrong
thickness. Finished strokes live on a second offscreen canvas and only the
stroke under the pen is repainted each frame, so a page of charcoal does not
turn drawing into a slideshow.

### Backups

Every night: one self-contained JSON export per account (custom alarm sounds
base64-inlined — a backup that loses your alarm tones is not a backup) plus a
byte-exact SQLite snapshot taken through the online backup API, safe to run
while serving. Rotation keeps the last 30 nights plus one per month. If the
process was down at the scheduled hour, a catch-up pass runs shortly after
boot. Restoring always writes a safety copy first.

---

### The game layer

Everything in it (XP, levels, streaks, achievements, the recap, habit streaks
and the heatmap) is **derived** from the activity log, never stored. That makes
it hard to cheat and easy to trust:

- **Tick, untick, tick** is one completion: a reopen cancels the completion
  before it. A repeating task counts once per day however often it is ticked.
- **Streaks** are counted in your own time zone. One freeze is earned per
  seven days of streak (at most two), and a freeze covers a missed day.
- **Habits** pair each completion with one scheduled occurrence, a little
  early or late, so watering the plants on Wednesday covers Thursday. Days
  before a habit existed are not counted as missed.
- **The weekly recap** reads the same counted log, so its XP always equals
  what the XP bar gained that week.
- **Quests** depend only on the date and the history before it, so a day
  always had the same three. Whether one is done depends only on what was
  counted that day. Their bonus XP is part of each day's total, so the bar,
  the heatmap, the recap and the boss all agree.
- **The boss** takes the week's XP as damage, and its health is five good days
  of your daily goal. Weeks before you started are not counted as losses.
- **The 3D** (focus crystal, garden, companion) draws only when something
  moves, about 24–30 times a second while it does and not at all on a hidden
  tab. It loads only on the screens that use it.

### Design references

The motion and visuals follow published agent skills, found with `find-skills`:

- Emil Kowalski's skills: `gestures` for the swipe deck, the introduction
  carousel and the stories (1:1 tracking, release springs that keep the
  swipe's speed, commit on distance *or* speed); `choreograph` for staggers
  and story sequences; `animate` for deciding what moves at all. Things seen
  dozens of times a day barely move; rare moments get the delight.
- `dataviz` for the heatmap: one hue, a ramp validated for each theme, tooltips
  on focus as well as hover, and a table view.
- `cloudai-x/threejs-skills` for the 3D performance rules: on-demand frames,
  instancing, lazy loading.

The features themselves borrow the best idea from each of the well-known apps
in this space, implemented from scratch: levels and karma (Todoist), the
satisfying tick (Things), habits, the heatmap and the Eisenhower matrix
(TickTick), a visual day plan (Structured), RPG progression (Habitica), a
companion that grows (Finch), and growing something while you focus (Forest).

## Layout

```
server/
  src/
    db.ts                  schema + append-only migrations
    auth.ts                rotating refresh tokens, reuse detection
    backup.ts              nightly job, rotation, restore
    lib/
      recurrence.ts        RFC-5545 subset, DST-correct via Intl
      time.ts              timezone maths without a date library
      reasoning.ts         scoring, forecasting, dependencies, duplicates
      items.ts             tree helpers, cycle-safe reparenting
    routes/                auth, items, reminders, sounds, drawings,
                           backups, brain, batch
web/
  src/
    lib/
      nlp/                 lexicon, numbers, datetime, command parser
      recognition/         $P recognizer, glyph templates, word reader
      brushes.ts           the fifteen brushes
      fonts.ts             the typeface library
      inkWriter.ts         writes text as strokes; renders ink to an image
      clock.ts             one ticker for every countdown in the app
      countdown.ts         countdown formatting and urgency
      audio/               synthesized tones, playback
      planner.ts           lays the day into a timetable (pure, and tested)
      offline/             the network treated as optional
        index.ts           the same API surface, with a mirror behind it
        mirror.ts          a local copy of the workspace
        outbox.ts          queued changes and temporary-id remapping
      native/              the line between the web app and the phone
        bridge.ts          which platform this is; loads plugins on demand
        alarms.ts          hands the schedule to the OS
        alarmIds.ts        allocated notification ids (pure, and tested)
        sounds.ts          tone files and Android notification channels
        deviceSounds.ts    the phone's own ringtones and files
        listeners.ts       Snooze/Done pressed outside the app
        shell.ts           haptics, safe areas, status bar, splash
        endpoint.ts        which server the phone app talks to
        widget.ts          pushes the next alarm to the home screen
    store/                 auth, data, ui, alarms, voice, focusSession,
                           progress (XP and celebrations), stories
    three/                 galaxy and its planet shaders, nebula, focus crystal,
                           garden, companion
    components/game/       HUD, medals, tier emblems, celebrations, heatmap,
                           recap prompt, count-up numbers
    views/                 today, plan, cards, progress, garden, habits,
                           priorities, galaxy, list, focus, timeline,
                           alarms, draw, insights, settings, trash
    i18n/                  en, ar, ru
    lib/
      progress.ts          XP, levels, tiers, streaks, achievements — all derived
      recap.ts             the weekly story, from the same counted log
      habits.ts            schedules, occurrences and honest streaks
      matrix.ts            urgent/important, and what a move changes
      triage.ts            where each swipe sends a task
      garden.ts            where each focus session's crystal grows
      icons.ts             the icon set, searchable in three languages
      quests.ts            the quest pool, how a day's three are drawn and measured
      boss.ts              the week's boss, its health and the damage done
      audio/soundscape.ts  focus sounds, synthesized; an analyser feeds the meter
      sky.ts               the sky over Today: sun, moon, colours, moon phase
      stats.ts             weekly totals, rhythm and category shares for the charts
      api.ts               picks the backend at build time
      serverApi.ts         talks to the Node server
      demo/                the whole backend, in the browser (Pages build)
assets/alarm-tones/        the twelve tones, rendered once, copied per platform
web/android/               Android project — manifest, ringtone plugin, icons
web/ios/                   iOS project — Info.plist, sound-import plugin, icons
scripts/
  nlp-check.ts             25 utterances, 3 languages
  recognition-check.ts     12 shapes with simulated hand jitter
  handwriting-check.ts     10 handwritten phrases, 90% character-accuracy floor
  native-alarm-check.ts    notification ids: uniqueness, cancel coverage, pruning
  offline-check.ts         queued changes replay in order with the right ids
  planner-check.ts         the day plan's invariants, not its aesthetics
  progress-check.ts        the game's rules, and that they cannot be farmed
  triage-check.ts          swipe destinations across midnight and DST
  garden-check.ts          crystal layout: stable, spaced, honest
  recap-check.ts           week edges, time zones, agreement with XP
  habits-check.ts          early/late completions and fair streaks
  matrix-check.ts          all sixteen quadrant moves land where sent
  quests-check.ts          fair quests, fixed past days, bonus agreement
  boss-check.ts            boss rotation, health and damage
  e2e/                     browser suites against a running server
  inject-sw-assets.mjs     tells the service worker what to precache
  render-alarm-sounds.mjs  renders the synth to WAV for the phone builds
  install-alarm-sounds.mjs copies the tones into each platform project
  check-alarm-sounds.mjs   every tone is loud, prompt and well-formed
  make-icons.mjs           PWA, launcher and notification icons, generated
.github/workflows/
  pages.yml                typecheck, test, build the demo, deploy to Pages
```

---

## Keyboard

| | |
|---|---|
| `⌘K` / `Ctrl+K` | Search everything |
| `⌘J` / `Ctrl+J` | Voice |
| `Esc` | Close — including ending a focus session |
| `Space` | Pause or resume a focus session |
| `↑ ↓ ⏎` | Move and choose in search |

---

## Known limits

- **Background ringing on the web.** Browsers will not run timers reliably in
  a closed tab. Installing to the home screen helps; the phone build is the
  real fix, and there the OS owns the schedule.
- **iOS is built but not verified.** The Swift plugin and the project are
  here, but an iOS build needs Xcode on macOS, so only the Android app has
  actually been compiled and inspected.
- **The home-screen widget is Android only**, and is verified as far as
  compiling and being registered — rendering it needs a real home screen. An
  iOS widget is a separate SwiftUI binary with an App Group between them, which
  is real work rather than a wrapper.
- **Offline edits are last-write-wins.** Changes queue and replay in order, but
  if the same task was also changed on another device while you were away, the
  later write simply wins. There is no field-level merge.
- **Speech recognition** needs Chrome, Edge or Safari, and most
  implementations send audio to the vendor's servers.
- **Handwriting** reads separated print, not joined cursive. The transcription
  is always editable, and the ink is kept whatever the reader made of it.
- **Fonts** are fetched from Google Fonts the first time each is used. Offline,
  the fallback stack takes over and nothing breaks.
- **Single server, single region.** No multi-device conflict resolution beyond
  last-write-wins; the server is the single source of truth.
- **The demo is per-browser.** Clearing site data clears the workspace, and
  nothing syncs. Run the server build for real use.

## Next

Offline works, the day plans itself and the widget is on the home screen, so
what is left is the harder half of each: real conflict resolution instead of
last-write-wins when two devices edit the same task, background sync so the app
is current before you open it, and an iOS widget — which means a SwiftUI target
and an App Group rather than more of the same wrapper.
