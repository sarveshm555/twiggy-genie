import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import {
  createDemoSession,
  loginUser,
  registerUser,
  revokeDemoSession,
  serializeUser,
  updateUserProfile,
} from '../services/authService.js';
import { requireAuth } from '../middleware/auth.js';
import { env } from '../config/env.js';

const router = Router();

const demoLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.NODE_ENV === 'test' ? 100 : 40,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    error: {
      code: 'VALIDATION_ERROR',
      message: 'Too many demo sessions initialized from this IP. Please try again shortly.',
    },
  },
});

const DietSchema = z.enum(['veg', 'jain', 'eggetarian', 'non_veg']);

const RegisterSchema = z.object({
  name: z.string().min(1).max(100),
  email: z.string().email(),
  password: z.string().min(6).max(128),
  diet: DietSchema.optional(),
  allergens: z.array(z.string()).optional(),
  defaultBudget: z.number().min(0).max(50000).optional(),
  city: z.string().min(1).max(80).optional(),
  address: z.string().max(240).optional(),
  orderPreferences: z.array(z.string()).optional(),
});

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const ProfilePatchSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  diet: DietSchema.optional(),
  allergens: z.array(z.string()).optional(),
  defaultBudget: z.number().min(0).max(50000).optional(),
  city: z.string().min(1).max(80).optional(),
  address: z.string().max(240).optional(),
  orderPreferences: z.array(z.string()).optional(),
});

router.post('/register', async (req, res, next) => {
  try {
    const body = RegisterSchema.parse(req.body);
    const result = await registerUser(body);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const body = LoginSchema.parse(req.body);
    const result = await loginUser(body.email, body.password);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/demo', demoLimiter, async (_req, res, next) => {
  try {
    const session = await createDemoSession();
    res.status(201).json(session);
  } catch (err) {
    next(err);
  }
});

router.delete('/demo', requireAuth, async (req, res, next) => {
  try {
    await revokeDemoSession(req.user!);
    res.json({ ok: true, exited: true });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, async (req, res) => {
  res.json({ user: serializeUser(req.user!) });
});

router.put('/profile', requireAuth, async (req, res, next) => {
  try {
    const patch = ProfilePatchSchema.parse(req.body);
    const user = await updateUserProfile(req.user!, patch);
    res.json({ user });
  } catch (err) {
    next(err);
  }
});

export default router;
