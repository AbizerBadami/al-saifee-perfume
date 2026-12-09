// Media API Routes — Cloudflare R2 (`al-saifee-media`) image upload, serving, listing & deletion
import { Hono } from 'hono';
import type { Bindings, Variables } from '../types';
import { authGuard } from '../middleware/auth';
import { rateLimiter } from '../middleware/rateLimiter';

const media = new Hono<{ Bindings: Bindings; Variables: Variables }>();

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB per image
const ALLOWED_FOLDERS = new Set(['products', 'hero', 'collections', 'general']);
const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/gif': 'gif',
};

function hasValidImageSignature(bytes: Uint8Array, mime: string): boolean {
  if (bytes.length < 12) return false;
  // JPEG: FF D8 FF
  if (mime === 'image/jpeg' || mime === 'image/jpg') {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (mime === 'image/png') {
    return bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  }
  // GIF: GIF87a / GIF89a
  if (mime === 'image/gif') {
    return bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38;
  }
  // WebP: RIFF....WEBP
  if (mime === 'image/webp') {
    return (
      bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
      bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
    );
  }
  // AVIF: ....ftypavif or ....ftypavis
  if (mime === 'image/avif') {
    return bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70;
  }
  return false;
}

function sanitizeKey(raw: string): string | null {
  const cleaned = decodeURIComponent(raw).replace(/^\/+/, '').replace(/\\/g, '/');
  if (!cleaned || cleaned.includes('..') || cleaned.length > 256) return null;
  if (!/^[a-zA-Z0-9/_\-.]+$/.test(cleaned)) return null;
  return cleaned;
}

// POST /api/media/upload — admin only, uploads image file to R2 bucket `al-saifee-media`
media.post('/upload', authGuard, rateLimiter(60, 600), async (c) => {
  if (!c.env.MEDIA) {
    return c.json({ error: 'R2 media storage is not configured', code: 'CONFIG' }, 503);
  }

  let form: FormData;
  try {
    form = await c.req.formData();
  } catch {
    return c.json({ error: 'Expected multipart/form-data upload', code: 'BAD_REQUEST' }, 400);
  }

  const fileEntry = form.get('file');
  if (!fileEntry || typeof fileEntry === 'string') {
    return c.json({ error: 'Image file field "file" is required', code: 'BAD_REQUEST' }, 400);
  }

  const file = fileEntry as File;
  const mime = (file.type || '').toLowerCase();
  const ext = MIME_TO_EXT[mime];
  if (!ext) {
    return c.json({ error: 'Unsupported image format. Use JPEG, PNG, WebP, AVIF, or GIF.', code: 'UNSUPPORTED_MEDIA_TYPE' }, 415);
  }

  if (file.size <= 0 || file.size > MAX_FILE_BYTES) {
    return c.json({ error: 'Image size must be between 1 byte and 5 MB.', code: 'PAYLOAD_TOO_LARGE' }, 413);
  }

  const buf = await file.arrayBuffer();
  const bytes = new Uint8Array(buf);
  if (!hasValidImageSignature(bytes, mime)) {
    return c.json({ error: 'File contents do not match declared image type.', code: 'BAD_REQUEST' }, 400);
  }

  const rawFolder = String(form.get('folder') || 'products').trim().toLowerCase();
  const folder = ALLOWED_FOLDERS.has(rawFolder) ? rawFolder : 'products';
  const key = `${folder}/${crypto.randomUUID()}.${ext}`;

  await c.env.MEDIA.put(key, buf, {
    httpMetadata: {
      contentType: mime,
      cacheControl: 'public, max-age=31536000, immutable',
    },
    customMetadata: {
      uploadedBy: c.get('adminEmail') || 'admin',
      originalName: (file.name || 'image').slice(0, 120),
    },
  });

  const origin = new URL(c.req.url).origin;
  return c.json(
    {
      key,
      url: `${origin}/api/media/${key}`,
      size: file.size,
      contentType: mime,
    },
    201
  );
});

// GET /api/media — admin only, list stored objects in R2
media.get('/', authGuard, async (c) => {
  if (!c.env.MEDIA) {
    return c.json({ error: 'R2 media storage is not configured', code: 'CONFIG' }, 503);
  }
  const prefix = (c.req.query('prefix') || '').replace(/^\/+/, '').slice(0, 64);
  const cursor = c.req.query('cursor') || undefined;
  const limit = Math.min(100, Math.max(1, parseInt(c.req.query('limit') || '50', 10) || 50));

  const list = await c.env.MEDIA.list({
    prefix: prefix || undefined,
    cursor,
    limit,
  });

  const origin = new URL(c.req.url).origin;
  return c.json({
    objects: list.objects.map((o) => ({
      key: o.key,
      url: `${origin}/api/media/${o.key}`,
      size: o.size,
      etag: o.httpEtag,
      uploaded: o.uploaded.toISOString(),
      contentType: o.httpMetadata?.contentType || 'application/octet-stream',
    })),
    truncated: list.truncated,
    cursor: list.truncated ? list.cursor : null,
  });
});

// GET /api/media/* — public, serves R2 image with immutable caching & ETag support
media.get('/*', async (c) => {
  if (!c.env.MEDIA) {
    return c.json({ error: 'R2 media storage is not configured', code: 'CONFIG' }, 503);
  }
  const rawKey = c.req.path.replace(/^\/api\/media\/?/, '');
  const key = sanitizeKey(rawKey);
  if (!key) {
    return c.json({ error: 'Invalid media key', code: 'BAD_REQUEST' }, 400);
  }

  const obj = await c.env.MEDIA.get(key);
  if (!obj) {
    return c.json({ error: 'Media not found', code: 'NOT_FOUND' }, 404);
  }

  const ifNoneMatch = c.req.header('If-None-Match');
  if (ifNoneMatch && ifNoneMatch === obj.httpEtag) {
    return new Response(null, { status: 304 });
  }

  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  headers.set('ETag', obj.httpEtag);
  if (!headers.get('Cache-Control')) {
    headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  }
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Cross-Origin-Resource-Policy', 'cross-origin');

  return new Response(obj.body, { headers });
});

// DELETE /api/media/* — admin only, removes an object from R2
media.delete('/*', authGuard, async (c) => {
  if (!c.env.MEDIA) {
    return c.json({ error: 'R2 media storage is not configured', code: 'CONFIG' }, 503);
  }
  const rawKey = c.req.path.replace(/^\/api\/media\/?/, '');
  const key = sanitizeKey(rawKey);
  if (!key) {
    return c.json({ error: 'Invalid media key', code: 'BAD_REQUEST' }, 400);
  }

  await c.env.MEDIA.delete(key);
  return c.json({ key, status: 'deleted' });
});

export default media;
