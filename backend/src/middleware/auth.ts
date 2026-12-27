import type { Request, Response, NextFunction } from 'express';
import { User, type IUser } from '../models/User.js';
import { verifyAuthToken } from '../services/authService.js';
import { AppError } from '../utils/errors.js';

declare global {
  namespace Express {
    interface Request {
      user?: IUser;
      token?: string;
    }
  }
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header) return null;
  const parts = header.trim().split(/\s+/);
  if (parts.length !== 2 || parts[0].toLowerCase() !== 'bearer' || !parts[1]) {
    return null;
  }
  return parts[1];
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      throw new AppError(401, 'UNAUTHORIZED', 'Missing Authorization: Bearer <token> header.');
    }
    const payload = verifyAuthToken(token);
    const user = await User.findById(payload.sub);
    if (!user) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authenticated user no longer exists.');
    }
    if (user.isDemoUser && user.demoExpiresAt && user.demoExpiresAt.getTime() <= Date.now()) {
      throw new AppError(401, 'UNAUTHORIZED', 'Demo session has expired. Start a new live demo.');
    }
    req.user = user;
    req.token = token;
    next();
  } catch (err) {
    next(err);
  }
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const token = extractBearerToken(req);
    if (token) {
      const payload = verifyAuthToken(token);
      const user = await User.findById(payload.sub);
      if (user && !(user.isDemoUser && user.demoExpiresAt && user.demoExpiresAt.getTime() <= Date.now())) {
        req.user = user;
        req.token = token;
      }
    }
    next();
  } catch {
    // Public endpoint: ignore invalid optional token
    next();
  }
}
