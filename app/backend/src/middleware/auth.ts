import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../env';
import {
  db,
  DESK_PAGES,
  type DeskPageKey,
  type UserRole,
} from '../db';

export interface AuthUser {
  id: number;
  email: string;
  name: string;
  role: UserRole;
  active: number;
  avatar_url: string;
  editorial_title: string;
}

export interface UserPermissions {
  pages: DeskPageKey[];
  can_manage_users: boolean;
  can_edit_submissions: boolean;
  can_edit_stories: boolean;
  can_edit_story_images: boolean;
}

declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthUser;
    permissions?: UserPermissions;
  }
}

interface TokenPayload {
  sub: string;
}

const USER_SELECT =
  'SELECT id, email, name, role, active, avatar_url, editorial_title FROM users WHERE id = ?';

export function signToken(user: Pick<AuthUser, 'id' | 'role'>): string {
  return jwt.sign({ sub: String(user.id), role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

export function isAdmin(user: Pick<AuthUser, 'role'> | undefined): boolean {
  return user?.role === 'admin';
}

/** Resolve which desk pages a role may open. Admin always gets every page. */
export function pagesForRole(role: UserRole): DeskPageKey[] {
  if (role === 'admin') {
    return DESK_PAGES.map((p) => p.key);
  }
  const rows = db
    .prepare('SELECT page_key FROM role_page_access WHERE role = ? ORDER BY page_key')
    .all(role) as { page_key: DeskPageKey }[];
  return rows.map((r) => r.page_key);
}

export function permissionsForUser(user: Pick<AuthUser, 'role'>): UserPermissions {
  const pages = pagesForRole(user.role);
  const pageSet = new Set(pages);
  return {
    pages,
    can_manage_users: user.role === 'admin' && pageSet.has('admin'),
    can_edit_submissions: user.role === 'admin' || user.role === 'editor',
    can_edit_stories: (user.role === 'admin' || user.role === 'editor') && pageSet.has('stories'),
    can_edit_story_images: user.role === 'admin' && pageSet.has('stories'),
  };
}

export function roleHasPage(role: UserRole, page: DeskPageKey): boolean {
  if (role === 'admin') return true;
  const row = db
    .prepare('SELECT 1 AS ok FROM role_page_access WHERE role = ? AND page_key = ?')
    .get(role, page) as { ok: number } | undefined;
  return Boolean(row);
}

export function loadAuthUser(id: number): AuthUser | undefined {
  const row = db.prepare(USER_SELECT).get(id) as AuthUser | undefined;
  if (!row) return undefined;
  return {
    ...row,
    avatar_url: row.avatar_url ?? '',
    editorial_title: row.editorial_title ?? '',
  };
}

/** Requires a valid Bearer token belonging to an existing, active user. */
export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7).trim() : null;
  if (!token) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  try {
    const payload = jwt.verify(token, env.jwtSecret) as TokenPayload;
    const user = loadAuthUser(Number(payload.sub));
    if (!user) {
      res.status(401).json({ error: 'Account no longer exists' });
      return;
    }
    if (!user.active) {
      res.status(401).json({ error: 'Account is deactivated' });
      return;
    }
    req.user = user;
    req.permissions = permissionsForUser(user);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}

/** Use after requireAuth. */
export function requireRole(...roles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user || !roles.includes(req.user.role)) {
      res.status(403).json({ error: 'You do not have permission to do that' });
      return;
    }
    next();
  };
}

/** Use after requireAuth. Checks role_page_access (admin always passes). */
export function requirePage(page: DeskPageKey) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (!roleHasPage(req.user.role, page)) {
      res.status(403).json({ error: 'You do not have access to this page' });
      return;
    }
    next();
  };
}

export function publicUser(user: AuthUser) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    active: Boolean(user.active),
    avatar_url: user.avatar_url || null,
    editorial_title: user.editorial_title || null,
  };
}
