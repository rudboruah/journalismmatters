import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db';
import { parse } from '../middleware/errors';

const router = Router();

interface VideoRow {
  id: number;
  title: string;
  theme: string;
  meta: string;
  length_label: string;
  featured: number;
  story_slug: string | null;
  status: string;
}

const toVideo = (v: VideoRow) => ({ ...v, featured: v.featured === 1 });

router.get('/videos', (req, res) => {
  const { theme } = parse(z.object({ theme: z.string().trim().optional() }), req.query);
  const rows = (
    theme && !/^all$/i.test(theme)
      ? db.prepare(`SELECT * FROM videos WHERE status = 'published' AND theme = ? COLLATE NOCASE ORDER BY featured DESC, id`).all(theme)
      : db.prepare(`SELECT * FROM videos WHERE status = 'published' ORDER BY featured DESC, id`).all()
  ) as VideoRow[];

  const videos = rows.map(toVideo);
  res.json({
    featured: videos.find((v) => v.featured) ?? null,
    videos: videos.filter((v) => !v.featured),
  });
});

export default router;
