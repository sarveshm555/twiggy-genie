import { Router } from 'express';
import { z } from 'zod';
import {
  loginUser,
  registerUser,
  serializeUser,
  updateUserProfile,
} from '../services/authService.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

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
