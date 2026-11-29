import { Router } from 'express';
import { db, FUNDING_CATEGORIES } from '../db';

const router = Router();

interface FundingRow {
  id: number;
  category: (typeof FUNDING_CATEGORIES)[number];
  where_label: string;
  name: string;
  text: string;
  url: string;
  link_text: string;
  sort_order: number;
}

router.get('/funding-models', (_req, res) => {
  const models = db.prepare('SELECT * FROM funding_models ORDER BY sort_order, id').all() as FundingRow[];

  // Flat list plus grouping by category, in the order used on the Sustaining Journalism page.
  const grouped: Record<string, FundingRow[]> = Object.fromEntries(FUNDING_CATEGORIES.map((c) => [c, []]));
  for (const m of models) grouped[m.category].push(m);

  res.json({ categories: FUNDING_CATEGORIES, models, grouped });
});

export default router;
