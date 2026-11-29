import { Router } from 'express';
import { db } from '../db';

const router = Router();

const getBoard = () => db.prepare('SELECT * FROM board_members ORDER BY sort_order, id').all();
const getObjects = () => db.prepare('SELECT * FROM org_objects ORDER BY sort_order, id').all();

router.get('/board', (_req, res) => {
  res.json({ board: getBoard() });
});

router.get('/about', (_req, res) => {
  res.json({ objects: getObjects(), board: getBoard() });
});

export default router;
