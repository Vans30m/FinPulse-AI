import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

// SEC-01 FIX: Never allow a fallback secret. If JWT_SECRET is missing or too
// short the process exits immediately at startup rather than silently signing
// tokens with a publicly-known string.
const _rawSecret = process.env.JWT_SECRET;
if (!_rawSecret || _rawSecret.length < 32) {
  console.error('FATAL: JWT_SECRET env var is missing or shorter than 32 characters. Set a strong random secret.');
  process.exit(1);
}
export const JWT_SECRET: string = _rawSecret;

export interface AuthenticatedRequest extends Request {
  userId?: string;
  userEmail?: string;
  user?: {
    id: string;
    email: string;
  };
}

// SEC-03 FIX: Removed the X-User-Id header fallback that allowed any HTTP
// client to bypass JWT authentication by simply sending an arbitrary user ID.
// All protected routes now require a valid, signed Bearer token.
export function protect(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1] || '';
      try {
        const decoded = jwt.verify(token, JWT_SECRET) as any;
        req.userId = decoded.id || decoded.userId;
        req.userEmail = decoded.email;
        req.user = decoded;
        return next();
      } catch {
        return res.status(401).json({ error: 'Unauthorized: Session is invalid or expired. Please sign in again.' });
      }
    }

    return res.status(401).json({ error: 'Unauthorized: A valid Bearer token is required.' });
  } catch {
    return res.status(401).json({ error: 'Authentication failed' });
  }
}
