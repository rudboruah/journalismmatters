import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db';
import { parse } from '../middleware/errors';

const router = Router();

router.post('/newsletter', (req, res) => {
  const { email } = parse(z.object({ email: z.string().trim().toLowerCase().email().max(254) }), req.body);
  // Idempotent: re-subscribing is not an error, and we do not reveal whether the address was already present.
  db.prepare('INSERT OR IGNORE INTO newsletter_subscribers (email) VALUES (?)').run(email);
  res.status(201).json({ ok: true });
});

export default router;
