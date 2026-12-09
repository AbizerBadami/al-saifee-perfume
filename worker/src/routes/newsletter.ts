// Newsletter API Routes — public subscription & admin subscriber listing
import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import type { Bindings, Variables } from '../types';
import { authGuard, normalizeEmail } from '../middleware/auth';
import { rateLimiter } from '../middleware/rateLimiter';

const newsletter = new Hono<{ Bindings: Bindings; Variables: Variables }>();

const subscribeSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please enter a valid email address').max(255),
});

// POST /api/newsletter — public, rate-limited, idempotent
newsletter.post('/', rateLimiter(10, 600), zValidator('json', subscribeSchema), async (c) => {
  const { email } = c.req.valid('json');
  const normalized = normalizeEmail(email);
  const id = `sub-${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  await c.env.DB.prepare(
    'INSERT OR IGNORE INTO newsletter_subscribers (id, email, created_at) VALUES (?, ?, ?)'
  ).bind(id, normalized, now).run();

  return c.json({
    subscribed: true,
    email: normalized,
    message: "Thanks — you're on the list for new arrivals and restocks.",
  }, 201);
});

// GET /api/newsletter — admin only, list subscribers
newsletter.get('/', authGuard, async (c) => {
  const limit = Math.min(200, Math.max(1, parseInt(c.req.query('limit') || '100', 10) || 100));
  const offset = Math.max(0, parseInt(c.req.query('offset') || '0', 10) || 0);

  const countRow = await c.env.DB.prepare('SELECT COUNT(*) as cnt FROM newsletter_subscribers')
    .first<{ cnt: number }>();
  const { results } = await c.env.DB.prepare(
    'SELECT id, email, created_at FROM newsletter_subscribers ORDER BY created_at DESC LIMIT ? OFFSET ?'
  ).bind(limit, offset).all<{ id: string; email: string; created_at: string }>();

  return c.json({
    subscribers: results.map((r) => ({ id: r.id, email: r.email, createdAt: r.created_at })),
    total: countRow?.cnt ?? results.length,
    limit,
    offset,
  });
});

export default newsletter;
