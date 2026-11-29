import { Router } from 'express';
import { db, SUBMISSION_STATUSES } from '../db';
import { requireAuth, requirePage } from '../middleware/auth';

const router = Router();

router.get('/why-it-matters', (_req, res) => {
  const stats = db.prepare('SELECT * FROM crisis_stats ORDER BY sort_order, id').all() as { region: 'us' | 'europe' }[];
  const roles = db.prepare('SELECT * FROM journalism_roles ORDER BY sort_order, id').all();
  res.json({
    stats,
    usStats: stats.filter((s) => s.region === 'us'),
    euStats: stats.filter((s) => s.region === 'europe'),
    roles,
  });
});

const count = (sql: string, ...params: unknown[]): number => (db.prepare(sql).get(...params) as { c: number }).c;

router.get('/desk/stats', requireAuth, requirePage('overview'), (req, res) => {
  const byStatus = Object.fromEntries(SUBMISSION_STATUSES.map((s) => [s, 0])) as Record<string, number>;
  for (const row of db.prepare('SELECT status, COUNT(*) AS c FROM submissions GROUP BY status').all() as {
    status: string;
    c: number;
  }[]) {
    byStatus[row.status] = row.c;
  }

  res.json({
    submissions: {
      total: count('SELECT COUNT(*) AS c FROM submissions'),
      by_status: byStatus,
      open: byStatus.new + byStatus.in_review + byStatus.needs_info,
      new_last_7_days: count(`SELECT COUNT(*) AS c FROM submissions WHERE created_at >= datetime('now', '-7 days')`),
      unassigned: count(`SELECT COUNT(*) AS c FROM submissions WHERE assigned_to IS NULL AND status IN ('new','in_review','needs_info')`),
      assigned_to_me: count(
        `SELECT COUNT(*) AS c FROM submissions WHERE assigned_to = ? AND status IN ('new','in_review','needs_info')`,
        req.user!.id,
      ),
    },
    stories: {
      total: count('SELECT COUNT(*) AS c FROM stories'),
      published: count(`SELECT COUNT(*) AS c FROM stories WHERE status = 'published'`),
      draft: count(`SELECT COUNT(*) AS c FROM stories WHERE status = 'draft'`),
    },
    videos: count(`SELECT COUNT(*) AS c FROM videos WHERE status = 'published'`),
    newsletter_subscribers: count('SELECT COUNT(*) AS c FROM newsletter_subscribers'),
    recent_submissions: db
      .prepare(
        `SELECT s.id, s.story_title, s.outlet, s.country, s.status, s.created_at, u.name AS assigned_to_name
         FROM submissions s LEFT JOIN users u ON u.id = s.assigned_to
         ORDER BY s.created_at DESC, s.id DESC LIMIT 5`,
      )
      .all(),
  });
});

export default router;
