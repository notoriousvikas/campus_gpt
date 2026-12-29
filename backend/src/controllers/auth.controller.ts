import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { Response, NextFunction } from 'express';
import { z } from 'zod';
import { User } from '../models/User.js';
import {
  signToken,
  type AuthenticatedRequest,
} from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { env, isDemoLoginEnabled } from '../config/env.js';
import { isDBReady } from '../config/db.js';

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().trim().email('Please provide a valid email address').toLowerCase(),
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters')
    .max(100),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Please provide a valid email address').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

export const demoLoginSchema = z.object({
  role: z.enum(['admin', 'student']),
});

function setAuthCookie(res: Response, token: string): void {
  res.cookie('campusgpt_token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

export async function register(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!isDBReady()) {
      throw new AppError('Database is not connected. Please configure MONGODB_URI in .env.', 503);
    }

    const { name, email, password } = req.body as z.infer<typeof registerSchema>;

    const existing = await User.findOne({ email });
    if (existing) {
      throw new AppError('An account with this email already exists.', 409);
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({
      name,
      email,
      passwordHash,
      role: 'student', // Public registration always creates student accounts
    });

    const token = signToken({
      userId: String(user._id),
      email: user.email,
      name: user.name,
      role: user.role,
    });

    setAuthCookie(res, token);

    res.status(201).json({
      token,
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function login(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!isDBReady()) {
      throw new AppError('Database is not connected. Please configure MONGODB_URI in .env.', 503);
    }

    const { email, password } = req.body as z.infer<typeof loginSchema>;
    const user = await User.findOne({ email }).select('+passwordHash');

    if (!user) {
      throw new AppError('Invalid email or password.', 401);
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      throw new AppError('Invalid email or password.', 401);
    }

    const token = signToken({
      userId: String(user._id),
      email: user.email,
      name: user.name,
      role: user.role,
    });

    setAuthCookie(res, token);

    res.json({
      token,
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Issues an isolated anonymous visitor session so visitors/parents/examiners
 * can jump straight into the chatbot workspace while preserving strict per-user
 * conversation ownership in MongoDB.
 */
export async function createGuestSession(
  _req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!isDBReady()) {
      throw new AppError('Database is not connected. Please configure MONGODB_URI in .env.', 503);
    }

    const suffix = crypto.randomBytes(6).toString('hex');
    const email = `guest_${suffix}@visitor.cit-demo.edu`;
    const passwordHash = await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 10);

    const guestUser = await User.create({
      name: 'Campus Visitor',
      email,
      passwordHash,
      role: 'guest',
    });

    const token = signToken({
      userId: String(guestUser._id),
      email: guestUser.email,
      name: guestUser.name,
      role: 'guest',
    });

    setAuthCookie(res, token);

    res.status(201).json({
      token,
      user: {
        id: String(guestUser._id),
        name: guestUser.name,
        email: guestUser.email,
        role: guestUser.role,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * One-click demo quick login for local college demonstrations & viva.
 * Uses the seeded demo accounts on the backend so no passwords are exposed in frontend code.
 */
export async function demoLogin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!isDemoLoginEnabled()) {
      throw new AppError('Quick login is disabled in this environment.', 403);
    }
    if (!isDBReady()) {
      throw new AppError('Database is not connected.', 503);
    }

    const { role } = req.body as z.infer<typeof demoLoginSchema>;
    const email = (role === 'admin' ? env.ADMIN_EMAIL : env.STUDENT_EMAIL).toLowerCase();

    const user = await User.findOne({ email, role });
    if (!user) {
      throw new AppError(`Demo ${role} account not found. Please contact the administrator.`, 404);
    }

    const token = signToken({
      userId: String(user._id),
      email: user.email,
      name: user.name,
      role: user.role,
    });

    setAuthCookie(res, token);

    res.json({
      token,
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getAuthConfig(
  _req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  res.json({
    demoLoginEnabled: isDemoLoginEnabled(),
  });
}

export async function logout(
  _req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  res.clearCookie('campusgpt_token', { path: '/' });
  res.json({ message: 'Signed out successfully.' });
}

export async function getMe(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }

  res.json({
    user: {
      id: req.user.userId,
      name: req.user.name,
      email: req.user.email,
      role: req.user.role,
    },
  });
}
