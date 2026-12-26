import { Router } from 'express';
import { z } from 'zod';
import {
  getAvailableCities,
  getRestaurantMenu,
  searchRestaurants,
} from '../services/restaurantService.js';
import { optionalAuth } from '../middleware/auth.js';

const router = Router();

const SearchQuerySchema = z.object({
  city: z.string().optional(),
  q: z.string().optional(),
  cuisine: z.string().optional(),
  veg: z.enum(['true', 'false']).optional(),
  jain: z.enum(['true', 'false']).optional(),
  diet: z.enum(['veg', 'jain', 'eggetarian', 'non_veg', 'all']).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  maxEta: z.coerce.number().min(1).optional(),
  openOnly: z.enum(['true', 'false']).optional(),
  sort: z.enum(['rating', 'eta', 'price_asc', 'price_desc']).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional(),
});

router.get('/cities', async (_req, res, next) => {
  try {
    const cities = await getAvailableCities();
    res.json({ cities });
  } catch (err) {
    next(err);
  }
});

router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const q = SearchQuerySchema.parse(req.query);
    const dietaryFilter =
      q.jain === 'true'
        ? 'jain'
        : q.veg === 'true'
        ? 'veg'
        : q.diet;

    const result = await searchRestaurants(
      {
        city: q.city,
        query: q.q,
        cuisine: q.cuisine,
        dietaryFilter,
        maxBudget: q.maxPrice,
        maxEtaMinutes: q.maxEta,
        openOnly: q.openOnly === 'true',
        sort: q.sort,
        limit: q.limit,
      },
      req.user
    );
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/:id', optionalAuth, async (req, res, next) => {
  try {
    const data = await getRestaurantMenu({ restaurantId: String(req.params.id) }, req.user);
    res.json({ restaurant: data.restaurant, categories: data.categories, dishCount: data.totalDishes });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/menu', optionalAuth, async (req, res, next) => {
  try {
    const q = z
      .object({
        query: z.string().optional(),
        category: z.string().optional(),
        maxPrice: z.coerce.number().min(0).optional(),
        spiceMin: z.coerce.number().int().min(0).max(5).optional(),
        spiceMax: z.coerce.number().int().min(0).max(5).optional(),
        safeOnly: z.enum(['true', 'false']).optional(),
      })
      .parse(req.query);

    const data = await getRestaurantMenu(
      {
        restaurantId: String(req.params.id),
        query: q.query,
        category: q.category,
        maxPrice: q.maxPrice,
        spiceLevelMin: q.spiceMin,
        spiceLevelMax: q.spiceMax,
        safeOnly: q.safeOnly === 'true',
      },
      req.user
    );
    res.json(data);
  } catch (err) {
    next(err);
  }
});

export default router;
