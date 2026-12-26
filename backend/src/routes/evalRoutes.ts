import { Router } from 'express';
import { z } from 'zod';
import { createEvalUserAndToken } from '../services/authService.js';
import type { DietPreference } from '../models/User.js';

const router = Router();

function normalizeDietInput(raw: string): DietPreference {
  const s = raw.trim().toLowerCase();
  if (s === 'nonveg' || s === 'non_veg' || s === 'non-veg') return 'non_veg';
  if (s === 'egg' || s === 'eggetarian') return 'eggetarian';
  if (s === 'jain') return 'jain';
  return 'veg';
}

/**
 * Exact evaluation contract:
 * POST /api/eval/token
 * Input:  { diet, allergens, city, budget? }
 * Accepts both "nonveg" (official dataset/intents) and "non_veg", and defaults budget to 500 when omitted.
 * Output: { token }
 */
const EvalTokenSchema = z.object({
  diet: z.enum(['veg', 'jain', 'eggetarian', 'egg', 'non_veg', 'nonveg', 'non-veg']),
  allergens: z.array(z.string()).default([]),
  city: z.string().min(1).max(100),
  budget: z.number().min(0).max(100000).default(500),
});

router.post('/token', async (req, res, next) => {
  try {
    const body = EvalTokenSchema.parse(req.body);
    const { token } = await createEvalUserAndToken({
      diet: normalizeDietInput(body.diet),
      allergens: body.allergens,
      city: body.city,
      budget: body.budget,
    });
    res.status(201).json({ token });
  } catch (err) {
    next(err);
  }
});

export default router;
