import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { query } from '../db.js';
import { mapUserRow } from '../db/queries.js';

export function signToken(userId) {
  return jwt.sign({ sub: userId }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });
}

export async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

    if (!token) {
      return res.status(401).json({ error: 'Authentication required. Please sign in.' });
    }

    const payload = jwt.verify(token, config.jwtSecret);
    const result = await query(
      `SELECT id, name, email, role_title, avatar_color, is_demo, created_at FROM users WHERE id = $1`,
      [payload.sub]
    );

    if (!result.rows.length) {
      return res.status(401).json({ error: 'Session is no longer valid. Please sign in again.' });
    }

    req.user = mapUserRow(result.rows[0]);
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}
