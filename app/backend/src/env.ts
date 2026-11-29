import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

/** app/backend */
export const BACKEND_DIR = path.resolve(here, '..');
/** Repository root (journalism-matters), where the shared .env lives. */
export const ROOT_DIR = path.resolve(BACKEND_DIR, '..', '..');

dotenv.config({ path: path.join(ROOT_DIR, '.env'), quiet: true });

const isProduction = process.env.NODE_ENV === 'production';

function resolveJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (secret && secret.length >= 16) return secret;
  if (isProduction) {
    throw new Error('JWT_SECRET must be set (16+ characters) when NODE_ENV=production');
  }
  console.warn('[env] JWT_SECRET not set; using an insecure development secret.');
  return 'journalism-matters-dev-secret-do-not-use-in-production';
}

export const env = {
  isProduction,
  port: Number(process.env.PORT) || 3000,
  appUrl: process.env.APP_URL || 'http://localhost:5173',
  jwtSecret: resolveJwtSecret(),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  dbPath: process.env.DATABASE_PATH
    ? path.resolve(ROOT_DIR, process.env.DATABASE_PATH)
    : path.join(BACKEND_DIR, 'data', 'journalism-matters.db'),
  admin: {
    email: process.env.ADMIN_EMAIL,
    name: process.env.ADMIN_NAME || 'Desk Administrator',
    password: process.env.ADMIN_PASSWORD,
  },
  editor: {
    email: process.env.EDITOR_EMAIL,
    name: process.env.EDITOR_NAME || 'Editorial Reviewer',
    password: process.env.EDITOR_PASSWORD,
  },
  llm: {
    provider: (process.env.LLM_PROVIDER || 'deepseek').toLowerCase(),
    openaiApiKey: process.env.OPENAI_API_KEY || '',
    openaiModel: process.env.OPENAI_MODEL || 'gpt-4o-mini',
    deepseekApiKey: process.env.DEEPSEEK_API_KEY || '',
    deepseekModel: process.env.DEEPSEEK_MODEL || 'deepseek-chat',
    deepseekBaseUrl: process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com',
    geminiApiKey: process.env.GEMINI_API_KEY || '',
    geminiModel: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
  },
};
