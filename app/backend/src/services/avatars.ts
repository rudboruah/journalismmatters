import fs from 'node:fs';
import path from 'node:path';
import { BACKEND_DIR } from '../env';

const AVATAR_DIR = path.join(BACKEND_DIR, 'data', 'uploads', 'avatars');
const MAX_BYTES = 900_000; // ~0.9MB decoded
const ALLOWED: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

fs.mkdirSync(AVATAR_DIR, { recursive: true });

export function uploadsRoot(): string {
  return path.join(BACKEND_DIR, 'data', 'uploads');
}

/**
 * Persist a browser data-URL avatar and return the public /uploads path.
 * Rejects anything that is not a small JPEG/PNG/WebP image.
 */
export function saveAvatarFromDataUrl(userId: number, dataUrl: string): string {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl.trim());
  if (!match) throw new Error('Avatar must be a JPEG, PNG, or WebP image');

  const mime = match[1];
  const ext = ALLOWED[mime];
  if (!ext) throw new Error('Unsupported image type');

  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length < 32) throw new Error('Avatar file is empty');
  if (buffer.length > MAX_BYTES) throw new Error('Avatar must be under 900KB');

  // Basic magic-byte checks
  if (mime === 'image/jpeg' && !(buffer[0] === 0xff && buffer[1] === 0xd8)) {
    throw new Error('Invalid JPEG data');
  }
  if (mime === 'image/png' && buffer.toString('hex', 0, 8) !== '89504e470d0a1a0a') {
    throw new Error('Invalid PNG data');
  }
  if (mime === 'image/webp' && buffer.toString('ascii', 0, 4) !== 'RIFF') {
    throw new Error('Invalid WebP data');
  }

  const filename = `${userId}-${Date.now()}.${ext}`;
  const abs = path.join(AVATAR_DIR, filename);
  fs.writeFileSync(abs, buffer);
  return `/uploads/avatars/${filename}`;
}

export function deleteAvatarFile(avatarUrl: string | null | undefined): void {
  if (!avatarUrl || !avatarUrl.startsWith('/uploads/avatars/')) return;
  const filename = path.basename(avatarUrl);
  if (!filename || filename.includes('..')) return;
  const abs = path.join(AVATAR_DIR, filename);
  try {
    if (fs.existsSync(abs)) fs.unlinkSync(abs);
  } catch {
    // Best-effort cleanup.
  }
}
