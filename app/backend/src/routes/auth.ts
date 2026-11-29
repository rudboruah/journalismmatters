import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { db, EDITORIAL_SEAL_ROLES } from '../db';
import {
  loadAuthUser,
  permissionsForUser,
  publicUser,
  requireAuth,
  signToken,
  type AuthUser,
} from '../middleware/auth';
import { HttpError, parse } from '../middleware/errors';
import { deleteAvatarFile, saveAvatarFromDataUrl } from '../services/avatars';

const router = Router();

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

const editorialTitleSchema = z.union([z.enum(EDITORIAL_SEAL_ROLES), z.literal('')]);

router.post('/auth/login', (req, res) => {
  const { email, password } = parse(loginSchema, req.body);
  const row = db
    .prepare(
      `SELECT id, email, name, role, active, avatar_url, editorial_title, password_hash
       FROM users WHERE email = ?`,
    )
    .get(email) as (AuthUser & { password_hash: string }) | undefined;
  // Compare against a dummy hash when the user is unknown so timing does not reveal valid emails.
  const hash = row?.password_hash ?? '$2a$10$CwTycUXWue0Thq9StjUM0uJ8.hIKpmRJ4n6kRgQ3y8f1b4pJqkN8e';
  const ok = bcrypt.compareSync(password, hash);
  if (!row || !ok) throw new HttpError(401, 'Incorrect email or password');
  if (!row.active) throw new HttpError(401, 'Account is deactivated');

  const user = loadAuthUser(row.id)!;
  res.json({
    token: signToken(user),
    user: publicUser(user),
    permissions: permissionsForUser(user),
  });
});

router.get('/auth/me', requireAuth, (req, res) => {
  res.json({
    user: publicUser(req.user!),
    permissions: req.permissions ?? permissionsForUser(req.user!),
  });
});

/** Standard self-service profile update (name, email, password, editorial title, avatar). */
const profileSchema = z
  .object({
    name: z.string().trim().min(1).max(200).optional(),
    email: z.string().trim().email().max(254).optional(),
    password: z.string().min(8).max(200).optional(),
    current_password: z.string().min(1).max(200).optional(),
    editorial_title: editorialTitleSchema.optional(),
    avatar_data_url: z.string().max(1_600_000).nullable().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'No changes provided' })
  .refine((v) => !v.password || Boolean(v.current_password), {
    message: 'Current password is required to set a new password',
    path: ['current_password'],
  });

router.patch('/auth/me', requireAuth, (req, res) => {
  const id = req.user!.id;
  const patch = parse(profileSchema, req.body);
  const target = loadAuthUser(id);
  if (!target) throw new HttpError(404, 'User not found');

  if (patch.email && patch.email.toLowerCase() !== target.email.toLowerCase()) {
    const clash = db.prepare('SELECT id FROM users WHERE email = ? AND id != ?').get(patch.email, id);
    if (clash) throw new HttpError(409, 'A user with that email already exists');
  }

  if (patch.password) {
    const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(id) as {
      password_hash: string;
    };
    if (!bcrypt.compareSync(patch.current_password!, row.password_hash)) {
      throw new HttpError(400, 'Validation failed', { current_password: 'Current password is incorrect' });
    }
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
    name: patch.name ?? target.name,
    email: patch.email ?? target.email,
    editorial_title:
      patch.editorial_title === undefined ? target.editorial_title : patch.editorial_title,
    avatar_url: nextAvatar,
  };

  if (patch.password) {
    db.prepare(
      `UPDATE users SET name = ?, email = ?, editorial_title = ?, avatar_url = ?, password_hash = ?
       WHERE id = ?`,
    ).run(
      next.name,
      next.email,
      next.editorial_title,
      next.avatar_url,
      bcrypt.hashSync(patch.password, 10),
      id,
    );
  } else {
    db.prepare(
      `UPDATE users SET name = ?, email = ?, editorial_title = ?, avatar_url = ? WHERE id = ?`,
    ).run(next.name, next.email, next.editorial_title, next.avatar_url, id);
  }

  const user = loadAuthUser(id)!;
  res.json({
    user: publicUser(user),
    permissions: permissionsForUser(user),
  });
});

export default router;
