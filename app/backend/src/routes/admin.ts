import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import {
  db,
  DESK_PAGES,
  DEFAULT_ROLE_PAGE_ACCESS,
  EDITORIAL_SEAL_ROLES,
  USER_ROLES,
  type DeskPageKey,
  type UserRole,
} from '../db';
import { env } from '../env';
import {
  isAdmin,
  loadAuthUser,
  pagesForRole,
  publicUser,
  requireAuth,
  requirePage,
  requireRole,
} from '../middleware/auth';
import { HttpError, parse, parseId } from '../middleware/errors';
import { deleteAvatarFile, saveAvatarFromDataUrl } from '../services/avatars';

const router = Router();

router.use('/desk/admin', requireAuth, requireRole('admin'), requirePage('admin'));

const roleSchema = z.enum(USER_ROLES);
const editorialTitleSchema = z.union([z.enum(EDITORIAL_SEAL_ROLES), z.literal('')]);

function listUsers() {
  return (
    db
      .prepare(
        `SELECT id, email, name, role, active, avatar_url, editorial_title, created_at
         FROM users
         ORDER BY
           CASE role WHEN 'admin' THEN 0 WHEN 'editor' THEN 1 ELSE 2 END,
           name COLLATE NOCASE`,
      )
      .all() as Array<{
      id: number;
      email: string;
      name: string;
      role: UserRole;
      active: number;
      avatar_url: string;
      editorial_title: string;
      created_at: string;
    }>
  ).map((u) => ({
    id: u.id,
    email: u.email,
    name: u.name,
    role: u.role,
    active: Boolean(u.active),
    avatar_url: u.avatar_url || null,
    editorial_title: u.editorial_title || null,
    created_at: u.created_at,
  }));
}

function accessMatrix() {
  const pages = DESK_PAGES.map((p) => ({ ...p }));
  const byRole: Record<UserRole, DeskPageKey[]> = {
    admin: pagesForRole('admin'),
    editor: pagesForRole('editor'),
    contributor: pagesForRole('contributor'),
  };
  return {
    pages,
    roles: [...USER_ROLES],
    editorial_seal_roles: [...EDITORIAL_SEAL_ROLES],
    access: byRole,
    notes: {
      admin: 'Admin is the master role and always has access to every desk page.',
    },
  };
}

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------

router.get('/desk/admin/users', (_req, res) => {
  res.json({ users: listUsers() });
});

const createUserSchema = z.object({
  email: z.string().trim().email().max(254),
  name: z.string().trim().min(1).max(200),
  password: z.string().min(8).max(200),
  role: roleSchema,
  editorial_title: editorialTitleSchema.optional().default(''),
  active: z.boolean().optional().default(true),
  avatar_data_url: z.string().max(1_600_000).optional(),
});

router.post('/desk/admin/users', (req, res) => {
  const data = parse(createUserSchema, req.body);
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(data.email);
  if (existing) throw new HttpError(409, 'A user with that email already exists');

  const info = db
    .prepare(
      `INSERT INTO users (email, name, password_hash, role, active, editorial_title, avatar_url)
       VALUES (?, ?, ?, ?, ?, ?, '')`,
    )
    .run(
      data.email,
      data.name,
      bcrypt.hashSync(data.password, 10),
      data.role,
      data.active ? 1 : 0,
      data.editorial_title,
    );

  const id = Number(info.lastInsertRowid);
  if (data.avatar_data_url) {
    try {
      const avatarUrl = saveAvatarFromDataUrl(id, data.avatar_data_url);
      db.prepare('UPDATE users SET avatar_url = ? WHERE id = ?').run(avatarUrl, id);
    } catch (err) {
      db.prepare('DELETE FROM users WHERE id = ?').run(id);
      throw new HttpError(400, 'Validation failed', {
        avatar_data_url: err instanceof Error ? err.message : 'Invalid avatar',
      });
    }
  }

  const user = loadAuthUser(id);
  if (!user) throw new HttpError(500, 'Failed to create user');
  res.status(201).json({ user: publicUser(user) });
});

const patchUserSchema = z
  .object({
    email: z.string().trim().email().max(254).optional(),
    name: z.string().trim().min(1).max(200).optional(),
    password: z.string().min(8).max(200).optional(),
    role: roleSchema.optional(),
    active: z.boolean().optional(),
    editorial_title: editorialTitleSchema.optional(),
    avatar_data_url: z.string().max(1_600_000).nullable().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'No changes provided' });

function isMasterAdminEmail(email: string | undefined | null): boolean {
  const master = (env.adminEmail || '').trim().toLowerCase();
  return Boolean(master) && (email || '').trim().toLowerCase() === master;
}

router.patch('/desk/admin/users/:id', (req, res) => {
  const id = parseId(req.params.id);
  const target = loadAuthUser(id);
  if (!target) throw new HttpError(404, 'User not found');

  const patch = parse(patchUserSchema, req.body);
  const actorId = req.user!.id;
  const master = isMasterAdminEmail(target.email);

  // Protect the acting admin from locking themselves out.
  if (id === actorId) {
    if (patch.role && patch.role !== 'admin') {
      throw new HttpError(400, 'You cannot change your own role away from admin');
    }
    if (patch.active === false) {
      throw new HttpError(400, 'You cannot deactivate your own account');
    }
  }

  if (master) {
    if (patch.role && patch.role !== 'admin') {
      throw new HttpError(400, 'The master admin account cannot be demoted');
    }
    if (patch.active === false) {
      throw new HttpError(400, 'The master admin account cannot be deactivated');
    }
    if (patch.email && patch.email.toLowerCase() !== target.email.toLowerCase()) {
      throw new HttpError(400, 'The master admin email is fixed by ADMIN_EMAIL');
    }
  }

  // Keep at least one active admin.
  if (target.role === 'admin' && target.active) {
    const demoting = patch.role && patch.role !== 'admin';
    const deactivating = patch.active === false;
    if (demoting || deactivating) {
      const activeAdmins = db
        .prepare(`SELECT COUNT(*) AS c FROM users WHERE role = 'admin' AND active = 1`)
        .get() as { c: number };
      if (activeAdmins.c <= 1) {
        throw new HttpError(400, 'At least one active admin must remain');
      }
    }
  }

  if (patch.email && patch.email.toLowerCase() !== target.email.toLowerCase()) {
    const clash = db.prepare('SELECT id FROM users WHERE email = ? AND id != ?').get(patch.email, id);
    if (clash) throw new HttpError(409, 'A user with that email already exists');
  }

  let nextAvatar = target.avatar_url;
  if (patch.avatar_data_url === null) {
    deleteAvatarFile(target.avatar_url);
    nextAvatar = '';
  } else if (typeof patch.avatar_data_url === 'string' && patch.avatar_data_url) {
    try {
      const saved = saveAvatarFromDataUrl(id, patch.avatar_data_url);
      deleteAvatarFile(target.avatar_url);
      nextAvatar = saved;
    } catch (err) {
      throw new HttpError(400, 'Validation failed', {
        avatar_data_url: err instanceof Error ? err.message : 'Invalid avatar',
      });
    }
  }

  const next = {
    email: patch.email ?? target.email,
    name: patch.name ?? target.name,
    role: patch.role ?? target.role,
    active: patch.active === undefined ? target.active : patch.active ? 1 : 0,
    editorial_title:
      patch.editorial_title === undefined ? target.editorial_title : patch.editorial_title,
    avatar_url: nextAvatar,
  };

  if (patch.password) {
    db.prepare(
      `UPDATE users SET email = ?, name = ?, role = ?, active = ?, editorial_title = ?, avatar_url = ?, password_hash = ?
       WHERE id = ?`,
    ).run(
      next.email,
      next.name,
      next.role,
      next.active,
      next.editorial_title,
      next.avatar_url,
      bcrypt.hashSync(patch.password, 10),
      id,
    );
  } else {
    db.prepare(
      `UPDATE users SET email = ?, name = ?, role = ?, active = ?, editorial_title = ?, avatar_url = ?
       WHERE id = ?`,
    ).run(
      next.email,
      next.name,
      next.role,
      next.active,
      next.editorial_title,
      next.avatar_url,
      id,
    );
  }

  const user = loadAuthUser(id)!;
  res.json({ user: publicUser(user) });
});

router.delete('/desk/admin/users/:id', (req, res) => {
  const id = parseId(req.params.id);
  const target = loadAuthUser(id);
  if (!target) throw new HttpError(404, 'User not found');
  if (id === req.user!.id) throw new HttpError(400, 'You cannot delete your own account');
  if (isMasterAdminEmail(target.email)) {
    throw new HttpError(400, 'The master admin account cannot be deleted');
  }

  if (target.role === 'admin' && target.active) {
    const activeAdmins = db
      .prepare(`SELECT COUNT(*) AS c FROM users WHERE role = 'admin' AND active = 1`)
      .get() as { c: number };
    if (activeAdmins.c <= 1) {
      throw new HttpError(400, 'At least one active admin must remain');
    }
  }

  deleteAvatarFile(target.avatar_url);
  db.prepare('DELETE FROM users WHERE id = ?').run(id);
  res.json({ ok: true });
});

// ---------------------------------------------------------------------------
// Role → page access
// ---------------------------------------------------------------------------

router.get('/desk/admin/access', (_req, res) => {
  res.json(accessMatrix());
});

const accessSchema = z.object({
  access: z.object({
    admin: z.array(z.string()).optional(),
    editor: z.array(z.string()),
    contributor: z.array(z.string()),
  }),
});

router.put('/desk/admin/access', (req, res) => {
  const body = parse(accessSchema, req.body);
  const validKeys = new Set(DESK_PAGES.map((p) => p.key));

  const normalize = (keys: string[], role: UserRole): DeskPageKey[] => {
    const unique = [...new Set(keys)] as DeskPageKey[];
    for (const key of unique) {
      if (!validKeys.has(key)) {
        throw new HttpError(400, 'Validation failed', { access: `Unknown page key: ${key}` });
      }
    }
    // Admin page is admin-only.
    if (role !== 'admin' && unique.includes('admin')) {
      throw new HttpError(400, 'Validation failed', {
        access: 'Only the admin role may be granted the Admin page',
      });
    }
    return unique;
  };

  const editorPages = normalize(body.access.editor, 'editor');
  const contributorPages = normalize(body.access.contributor, 'contributor');
  // Admin matrix is informational; we always restore the full set.
  const adminPages = DESK_PAGES.map((p) => p.key);

  const clear = db.prepare('DELETE FROM role_page_access WHERE role = ?');
  const insert = db.prepare('INSERT INTO role_page_access (role, page_key) VALUES (?, ?)');

  const tx = db.transaction(() => {
    for (const role of USER_ROLES) clear.run(role);
    for (const key of adminPages) insert.run('admin', key);
    for (const key of editorPages) insert.run('editor', key);
    for (const key of contributorPages) insert.run('contributor', key);
  });
  tx();

  res.json(accessMatrix());
});

router.post('/desk/admin/access/reset', (_req, res) => {
  const clear = db.prepare('DELETE FROM role_page_access');
  const insert = db.prepare('INSERT INTO role_page_access (role, page_key) VALUES (?, ?)');
  const tx = db.transaction(() => {
    clear.run();
    for (const role of USER_ROLES) {
      for (const key of DEFAULT_ROLE_PAGE_ACCESS[role]) insert.run(role, key);
    }
  });
  tx();
  res.json(accessMatrix());
});

// Convenience: roles + pages metadata for the admin UI.
router.get('/desk/admin/meta', (_req, res) => {
  res.json({
    roles: USER_ROLES.map((role) => ({
      key: role,
      label: role === 'admin' ? 'Admin (master)' : role.charAt(0).toUpperCase() + role.slice(1),
      master: role === 'admin',
    })),
    editorial_seal_roles: EDITORIAL_SEAL_ROLES,
    pages: DESK_PAGES,
  });
});

void isAdmin;

export default router;
