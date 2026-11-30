import { Router } from 'express';
import { z } from 'zod';
import { db, parseJson } from '../db.js';
import { currentUser, requireAuth } from '../auth.js';
import { route } from '../lib/http.js';
import {
  buildInsights,
  dependencyReport,
  findDuplicates,
  scoreItems,
  streaks,
  suggestCategories,
  suggestSlots,
  workloadForecast,
} from '../lib/reasoning.js';
import { isValidTimeZone } from '../lib/time.js';
import { logActivity } from '../lib/items.js';

export const brainRouter = Router();
brainRouter.use(requireAuth);

function userContext(userId: string) {
  const row = db.prepare(`SELECT timezone, settings FROM users WHERE id = ?`).get(userId) as {
    timezone: string;
    settings: string;
  };
  const settings = parseJson<Record<string, any>>(row.settings, {});
  const timeZone = isValidTimeZone(row.timezone) ? row.timezone : 'UTC';
  return {
    timeZone,
    capacity: Number(settings.dailyCapacityMinutes) || 240,
    workStartHour: Number(settings.workStartHour ?? 9),
    workEndHour: Number(settings.workEndHour ?? 19),
  };
}

/** Everything the dashboard needs, in one round trip. */
brainRouter.get(
  '/overview',
  route((req, res) => {
    const user = currentUser(req);
    const ctx = userContext(user.id);
    const now = new Date();
    const scored = scoreItems(user.id, now.getTime());

    res.json({
      focus: scored.slice(0, 25),
      insights: buildInsights(user.id, ctx.timeZone, ctx.capacity, now),
      forecast: workloadForecast(user.id, ctx.timeZone, ctx.capacity, 14, now),
      streak: streaks(user.id, ctx.timeZone, now),
      dependencies: dependencyReport(user.id),
      totals: {
        open: scored.length,
        blocked: scored.filter((s) => s.blocked).length,
        overdue: scored.filter((s) => s.item.dueAt && new Date(s.item.dueAt) < now).length,
      },
      timeZone: ctx.timeZone,
      serverTime: now.toISOString(),
    });
  }),
);

brainRouter.get(
  '/focus',
  route((req, res) => {
    const user = currentUser(req);
    const limit = Math.min(Number(req.query.limit ?? 20) || 20, 200);
    const includeBlocked = req.query.includeBlocked === 'true';
    let scored = scoreItems(user.id);
    if (!includeBlocked) scored = scored.filter((s) => !s.blocked);
    res.json({ focus: scored.slice(0, limit) });
  }),
);

brainRouter.get(
  '/duplicates',
  route((req, res) => {
    const user = currentUser(req);
    const threshold = Math.min(Math.max(Number(req.query.threshold ?? 0.55) || 0.55, 0.2), 0.95);
    res.json({ duplicates: findDuplicates(user.id, threshold) });
  }),
);

brainRouter.post(
  '/categorize',
  route((req, res) => {
    const user = currentUser(req);
    const body = z.object({ title: z.string().trim().min(1).max(500) }).parse(req.body);
    res.json({ suggestions: suggestCategories(user.id, body.title) });
  }),
);

brainRouter.post(
  '/schedule',
  route((req, res) => {
    const user = currentUser(req);
    const body = z
      .object({ effortMinutes: z.number().int().min(5).max(1440).default(30), days: z.number().int().min(1).max(30).optional() })
      .parse(req.body ?? {});
    const ctx = userContext(user.id);
    res.json({
      slots: suggestSlots(user.id, ctx.timeZone, body.effortMinutes, {
        workStartHour: ctx.workStartHour,
        workEndHour: ctx.workEndHour,
        days: body.days ?? 7,
        capacity: ctx.capacity,
      }),
    });
  }),
);

brainRouter.get(
  '/forecast',
  route((req, res) => {
    const user = currentUser(req);
    const ctx = userContext(user.id);
    const days = Math.min(Number(req.query.days ?? 14) || 14, 60);
    res.json({ forecast: workloadForecast(user.id, ctx.timeZone, ctx.capacity, days) });
  }),
);

/** Full-text-ish search across titles, notes and tags. */
brainRouter.get(
  '/search',
  route((req, res) => {
    const user = currentUser(req);
    const q = String(req.query.q ?? '').trim();
    if (!q) return res.json({ results: [] });
    const like = `%${q.replace(/[%_]/g, (m) => `\\${m}`)}%`;
    // Handwritten rows are found the same way as typed ones: the transcription
    // lives in the title, and any sketch attached to an item is searched too,
    // so ink is never a dead end in search.
    const rows = db
      .prepare(
        `SELECT i.id, i.title, i.notes, i.icon, i.color, i.parent_id, i.status, i.due_at, i.tags,
                i.display_mode, i.ink_drawing_id
         FROM items i
         WHERE i.user_id = ? AND i.deleted_at IS NULL
           AND (
             i.title LIKE ? ESCAPE '\\'
             OR i.notes LIKE ? ESCAPE '\\'
             OR i.tags  LIKE ? ESCAPE '\\'
             OR EXISTS (
               SELECT 1 FROM drawings d
               WHERE d.item_id = i.id AND d.deleted_at IS NULL
                 AND d.recognized_text LIKE ? ESCAPE '\\'
             )
           )
         ORDER BY CASE WHEN i.title LIKE ? ESCAPE '\\' THEN 0 ELSE 1 END, i.updated_at DESC
         LIMIT 60`,
      )
      .all(user.id, like, like, like, like, like) as any[];
    res.json({
      results: rows.map((r) => ({
        id: r.id,
        title: r.title,
        icon: r.icon,
        color: r.color,
        parentId: r.parent_id,
        status: r.status,
        dueAt: r.due_at,
        tags: parseJson<string[]>(r.tags, []),
        displayMode: r.display_mode === 'ink' ? 'ink' : 'text',
        inkDrawingId: r.ink_drawing_id,
        snippet: String(r.notes ?? '').slice(0, 160),
      })),
    });
  }),
);

/**
 * Everything that has been done, for the progress engine.
 *
 * Progress — XP, levels, streaks, achievements — is derived on the client from
 * this log rather than stored, so it cannot drift from what actually happened.
 * Recurring tasks matter here: they overwrite their own `completed_at` every
 * time, so only the log still knows each occurrence was done.
 */
const HISTORY_KINDS: Record<string, 'completed' | 'recurred' | 'reopened' | 'focus'> = {
  'item.completed': 'completed',
  'item.recurred': 'recurred',
  'item.reopened': 'reopened',
  'focus.session': 'focus',
};

brainRouter.get(
  '/history',
  route((req, res) => {
    const user = currentUser(req);
    const ctx = userContext(user.id);
    const days = Math.min(Math.max(Number(req.query.days ?? 400) || 400, 1), 800);
    const since = new Date(Date.now() - days * 86_400_000).toISOString();

    const rows = db
      .prepare(
        `SELECT a.kind, a.item_id, a.payload, a.created_at,
                i.title, i.icon, i.effort_minutes, i.priority, i.energy
         FROM activity a
         LEFT JOIN items i ON i.id = a.item_id
         WHERE a.user_id = ?
           AND a.kind IN ('item.completed', 'item.recurred', 'item.reopened', 'focus.session')
           AND a.created_at >= ?
         ORDER BY a.created_at ASC`,
      )
      .all(user.id, since) as Array<{
      kind: string;
      item_id: string | null;
      payload: string;
      created_at: string;
      title: string | null;
      icon: string | null;
      effort_minutes: number | null;
      priority: number | null;
      energy: number | null;
    }>;

    const events = rows.map((row) => {
      const payload = parseJson<Record<string, unknown>>(row.payload, {});
      const kind = HISTORY_KINDS[row.kind];
      return {
        kind,
        at: row.created_at,
        itemId: row.item_id,
        // A deleted task still happened; it keeps its points.
        title: row.title ?? String(payload.title ?? ''),
        icon: row.icon ?? '',
        effortMinutes: Number(row.effort_minutes ?? 0),
        priority: Number(row.priority ?? 2),
        energy: Number(row.energy ?? 3),
        ...(kind === 'focus'
          ? { minutes: Number(payload.minutes ?? 0), finished: Boolean(payload.finished) }
          : {}),
      };
    });

    res.json({ events, timeZone: ctx.timeZone, serverTime: new Date().toISOString() });
  }),
);

/** A focus session ended — finished or abandoned. Both are worth recording honestly. */
brainRouter.post(
  '/focus',
  route((req, res) => {
    const user = currentUser(req);
    const body = z
      .object({
        itemId: z.string().max(80).nullable().optional(),
        minutes: z.number().min(0).max(24 * 60),
        finished: z.boolean(),
      })
      .parse(req.body ?? {});

    // A session can only be logged against the caller's own task.
    let itemId: string | null = null;
    if (body.itemId) {
      const owned = db
        .prepare(`SELECT id FROM items WHERE id = ? AND user_id = ?`)
        .get(body.itemId, user.id) as { id: string } | undefined;
      itemId = owned?.id ?? null;
    }

    logActivity(user.id, 'focus.session', itemId, {
      minutes: Math.round(body.minutes),
      finished: body.finished,
    });
    res.json({ ok: true });
  }),
);
