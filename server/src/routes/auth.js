import crypto from 'node:crypto';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { query } from '../db.js';
import { mapUserRow } from '../db/queries.js';
import { requireAuth, signToken } from '../middleware/auth.js';

const router = Router();

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Please enter a valid email address').toLowerCase(),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
  roleTitle: z.string().trim().max(60).optional(),
});

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

const AVATAR_COLORS = ['#4F46E5', '#0D9488', '#DB2777', '#D97706', '#2563EB', '#7C3AED'];

router.get('/demo-users', async (_req, res, next) => {
  try {
    const result = await query(
      `SELECT id, name, email, role_title, avatar_color, is_demo, created_at
       FROM users
       WHERE is_demo = TRUE
       ORDER BY created_at ASC`
    );
    res.json({ users: result.rows.map(mapUserRow) });
  } catch (err) {
    next(err);
  }
});

router.post('/register', async (req, res, next) => {
  try {
    const data = registerSchema.parse(req.body);
    const existing = await query(`SELECT id FROM users WHERE email = $1`, [data.email]);
    if (existing.rows.length) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(data.password, 10);
    const avatarColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
    const id = crypto.randomUUID();

    const inserted = await query(
      `INSERT INTO users (id, name, email, password_hash, role_title, avatar_color, is_demo)
       VALUES ($1, $2, $3, $4, $5, $6, FALSE)
       RETURNING id, name, email, role_title, avatar_color, is_demo, created_at`,
      [id, data.name, data.email, passwordHash, data.roleTitle || 'Team Member', avatarColor]
    );

    const user = mapUserRow(inserted.rows[0]);
    const token = signToken(user.id);
    res.status(201).json({ token, user });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const data = loginSchema.parse(req.body);
    const result = await query(
      `SELECT id, name, email, password_hash, role_title, avatar_color, is_demo, created_at
       FROM users
       WHERE email = $1`,
      [data.email]
    );

    if (!result.rows.length) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const row = result.rows[0];
    const isMatch = await bcrypt.compare(data.password, row.password_hash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const user = mapUserRow(row);
    const token = signToken(user.id);
    res.json({ token, user });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, async (req, res) => {
  res.json({ user: req.user });
});

router.get('/users', requireAuth, async (req, res, next) => {
  try {
    const result = await query(
      `SELECT id, name, email, role_title, avatar_color, is_demo, created_at
       FROM users
       WHERE id <> $1
       ORDER BY is_demo DESC, name ASC
       LIMIT 25`,
      [req.user.id]
    );
    res.json({ users: result.rows.map(mapUserRow) });
  } catch (err) {
    next(err);
  }
});

export default router;
