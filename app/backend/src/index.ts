import cors from 'cors';
import express from 'express';
import { env } from './env';
import { db, initDb } from './db';
import { seedAll } from './seed';
import { errorHandler, notFound } from './middleware/errors';
import adminRoutes from './routes/admin';
import authRoutes from './routes/auth';
import boardRoutes from './routes/board';
import fundingRoutes from './routes/funding';
import newsletterRoutes from './routes/newsletter';
import statsRoutes from './routes/stats';
import storiesRoutes from './routes/stories';
import submissionsRoutes from './routes/submissions';
import videosRoutes from './routes/videos';
import { uploadsRoot } from './services/avatars';

initDb();
seedAll();

const app = express();
app.disable('x-powered-by');
app.use(cors({ origin: env.isProduction ? env.appUrl : true }));
app.use(express.json({ limit: '2mb' }));
app.use('/uploads', express.static(uploadsRoot(), { fallthrough: true, maxAge: '7d' }));

app.get('/api/health', (_req, res) => {
  const row = db.prepare('SELECT COUNT(*) AS stories FROM stories').get() as { stories: number };
  res.json({ ok: true, stories: row.stories, time: new Date().toISOString() });
});

app.use('/api', authRoutes);
app.use('/api', adminRoutes);
app.use('/api', storiesRoutes);
app.use('/api', fundingRoutes);
app.use('/api', videosRoutes);
app.use('/api', boardRoutes);
app.use('/api', statsRoutes);
app.use('/api', newsletterRoutes);
app.use('/api', submissionsRoutes);

app.use('/api', notFound);
app.use(errorHandler);

app.listen(env.port, () => {
  console.log(`[api] Journalism Matters API listening on http://localhost:${env.port}`);
});
