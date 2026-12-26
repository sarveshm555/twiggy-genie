import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import {
  addToCart,
  buildCartView,
  clearCart,
  removeCartItem,
  updateCartItemQuantity,
} from '../services/cartService.js';

const router = Router();
router.use(requireAuth);

const AddItemSchema = z.object({
  dishId: z.string().min(1),
  quantity: z.number().int().min(1).max(25).optional(),
  notes: z.string().max(200).optional(),
  replaceCart: z.boolean().optional(),
});

const UpdateQtySchema = z.object({
  quantity: z.number().int().min(0).max(25),
});

router.get('/', async (req, res, next) => {
  try {
    const cart = await buildCartView(req.user!);
    res.json({ cart });
  } catch (err) {
    next(err);
  }
});

router.post('/items', async (req, res, next) => {
  try {
    const body = AddItemSchema.parse(req.body);
    const cart = await addToCart(req.user!, body);
    res.status(201).json({ cart });
  } catch (err) {
    next(err);
  }
});

router.patch('/items/:dishId', async (req, res, next) => {
  try {
    const body = UpdateQtySchema.parse(req.body);
    const cart = await updateCartItemQuantity(req.user!, String(req.params.dishId), body.quantity);
    res.json({ cart });
  } catch (err) {
    next(err);
  }
});

router.delete('/items/:dishId', async (req, res, next) => {
  try {
    const cart = await removeCartItem(req.user!, String(req.params.dishId));
    res.json({ cart });
  } catch (err) {
    next(err);
  }
});

router.delete('/', async (req, res, next) => {
  try {
    const cart = await clearCart(req.user!);
    res.json({ cart });
  } catch (err) {
    next(err);
  }
});

export default router;
