import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import {
  cancelOrder,
  listUserOrders,
  placeOrder,
  previewOrder,
  trackOrder,
} from '../services/orderService.js';

const router = Router();
router.use(requireAuth);

const PlaceOrderSchema = z.object({
  confirmationId: z.string().min(1),
  highValueConfirmed: z.boolean().optional(),
  deliveryAddress: z.string().max(240).optional(),
});

const CancelOrderSchema = z.object({
  reason: z.string().max(200).optional(),
});

router.post('/preview', async (req, res, next) => {
  try {
    const preview = await previewOrder(req.user!);
    res.json(preview);
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const body = PlaceOrderSchema.parse(req.body);
    const order = await placeOrder(req.user!, body);
    res.status(201).json({ order });
  } catch (err) {
    next(err);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const orders = await listUserOrders(req.user!);
    res.json({ orders });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const order = await trackOrder(req.user!, String(req.params.id));
    res.json({ order });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/cancel', async (req, res, next) => {
  try {
    const body = CancelOrderSchema.parse(req.body ?? {});
    const order = await cancelOrder(req.user!, String(req.params.id), body.reason);
    res.json({ order });
  } catch (err) {
    next(err);
  }
});

export default router;
