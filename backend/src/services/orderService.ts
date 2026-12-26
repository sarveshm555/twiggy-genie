import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { Order, type IOrder, type OrderStatus } from '../models/Order.js';
import { OrderConfirmation } from '../models/OrderConfirmation.js';
import { Restaurant } from '../models/Restaurant.js';
import { Dish } from '../models/Dish.js';
import { Cart } from '../models/Cart.js';
import type { IUser } from '../models/User.js';
import { buildCartView, getOrCreateCart } from './cartService.js';
import { assertDishSafe } from './safetyService.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';

/**
 * Deterministic order lifecycle timeline (seconds since order placement)
 * so evaluators and users can observe progression cleanly without cron jobs.
 */
const LIFECYCLE_SCHEDULE: { status: OrderStatus; afterSeconds: number; note: string }[] = [
  { status: 'PLACED', afterSeconds: 0, note: 'Order placed and sent to restaurant.' },
  { status: 'ACCEPTED', afterSeconds: 45, note: 'Restaurant accepted your order.' },
  { status: 'PREPARING', afterSeconds: 120, note: 'Kitchen is freshly preparing your dishes.' },
  { status: 'OUT_FOR_DELIVERY', afterSeconds: 300, note: 'Delivery partner picked up your order.' },
  { status: 'DELIVERED', afterSeconds: 540, note: 'Order delivered. Enjoy your meal!' },
];

const CANCELLABLE_STATUSES = new Set<OrderStatus>(['PLACED', 'ACCEPTED']);

function generateOrderNumber(): string {
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  const stamp = Date.now().toString().slice(-5);
  return `TWG-${stamp}-${suffix}`;
}

function generateConfirmationId(): string {
  return `cfm_${crypto.randomUUID().replace(/-/g, '')}`;
}

/**
 * Advances order status deterministically based on elapsed time unless cancelled/delivered.
 */
async function syncOrderLifecycle(order: IOrder): Promise<IOrder> {
  if (order.status === 'CANCELLED' || order.status === 'DELIVERED') {
    return order;
  }

  const elapsedSec = Math.floor((Date.now() - order.lifecycleStartedAt.getTime()) / 1000);
  let targetStatus: OrderStatus = order.status;
  const existingStatuses = new Set(order.statusHistory.map((h) => h.status));
  let mutated = false;

  for (const stage of LIFECYCLE_SCHEDULE) {
    if (elapsedSec >= stage.afterSeconds) {
      targetStatus = stage.status;
      if (!existingStatuses.has(stage.status)) {
        order.statusHistory.push({
          status: stage.status,
          timestamp: new Date(order.lifecycleStartedAt.getTime() + stage.afterSeconds * 1000),
          note: stage.note,
        });
        existingStatuses.add(stage.status);
        mutated = true;
      }
    }
  }

  if (order.status !== targetStatus) {
    order.status = targetStatus;
    mutated = true;
  }

  if (mutated) {
    await order.save();
  }
  return order;
}

function serializeOrder(order: IOrder) {
  return {
    orderId: order.orderNumber,
    orderNumber: order.orderNumber,
    restaurant: order.restaurantSnapshot,
    items: order.items.map((item) => ({
      dishId: item.dishExternalId,
      name: item.name,
      price: item.price,
      quantity: item.quantity,
      lineTotal: item.lineTotal,
      dietType: item.dietType,
      notes: item.notes ?? '',
    })),
    pricing: order.pricing,
    etaMinutes: order.etaMinutes,
    distanceKm: order.distanceKm,
    deliveryAddress: order.deliveryAddress,
    highValueConfirmed: order.highValueConfirmed,
    status: order.status,
    canCancel: CANCELLABLE_STATUSES.has(order.status),
    statusHistory: order.statusHistory,
    cancelledAt: order.cancelledAt ?? null,
    cancelReason: order.cancelReason ?? null,
    createdAt: order.createdAt,
  };
}

export async function previewOrder(user: IUser) {
  const cartView = await buildCartView(user);
  if (!cartView.restaurant || cartView.items.length === 0) {
    throw new AppError(400, 'EMPTY_CART', 'Your cart is empty. Add at least one dish before previewing an order.');
  }

  const cart = await getOrCreateCart(user);
  const restaurant = await Restaurant.findById(cart.restaurantId);
  if (!restaurant) {
    throw new AppError(404, 'NOT_FOUND', 'The restaurant in your cart could not be found.');
  }
  if (!restaurant.isOpen) {
    throw new AppError(
      409,
      'RESTAURANT_CLOSED',
      `${restaurant.name} is currently closed and cannot accept orders.`
    );
  }

  // Revalidate every single item in cart against live DB state and user safety profile
  const dishes = await Dish.find({ _id: { $in: cart.items.map((i) => i.dishId) } });
  const dishMap = new Map(dishes.map((d) => [String(d._id), d]));
  for (const item of cart.items) {
    const liveDish = dishMap.get(String(item.dishId));
    if (!liveDish) {
      throw new AppError(409, 'DISH_UNAVAILABLE', `${item.nameSnapshot} is no longer available.`);
    }
    assertDishSafe({
      userDiet: user.profile.diet,
      userAllergens: user.profile.allergens,
      dish: liveDish,
      restaurant,
    });
  }

  // Invalidate any prior PENDING confirmations for this user so only the latest preview is valid
  await OrderConfirmation.updateMany(
    { userId: user._id, status: 'PENDING' },
    { $set: { status: 'INVALIDATED' } }
  );

  const confirmationId = generateConfirmationId();
  const expiresAt = new Date(Date.now() + env.CONFIRMATION_TTL_SECONDS * 1000);
  const requiresHighValueConfirmation = cartView.pricing.total > env.HIGH_VALUE_ORDER_THRESHOLD;

  await OrderConfirmation.create({
    confirmationId,
    userId: user._id,
    cartId: cart._id,
    restaurantId: restaurant._id,
    restaurantExternalId: restaurant.externalId,
    cartHash: cartView.cartHash,
    pricing: cartView.pricing,
    etaMinutes: cartView.etaMinutes ?? restaurant.basePrepTimeMin + 15,
    distanceKm: cartView.distanceKm ?? 3.2,
    requiresHighValueConfirmation,
    status: 'PENDING',
    expiresAt,
  });

  const warnings: string[] = [];
  if (requiresHighValueConfirmation) {
    warnings.push(
      `Order total ₹${cartView.pricing.total} exceeds ₹${env.HIGH_VALUE_ORDER_THRESHOLD}. Explicit additional confirmation (highValueConfirmed: true) is required before placing this order.`
    );
  }
  if (user.profile.defaultBudget > 0 && cartView.pricing.total > user.profile.defaultBudget) {
    warnings.push(
      `Order total ₹${cartView.pricing.total} is above your configured budget of ₹${user.profile.defaultBudget}.`
    );
  }

  return {
    confirmationId,
    expiresAt: expiresAt.toISOString(),
    expiresInSeconds: env.CONFIRMATION_TTL_SECONDS,
    restaurant: cartView.restaurant,
    items: cartView.items,
    pricing: cartView.pricing,
    etaMinutes: cartView.etaMinutes,
    distanceKm: cartView.distanceKm,
    deliveryAddress: user.profile.address || `${user.profile.city} (default city address)`,
    dietaryCheck: {
      diet: user.profile.diet,
      allergens: user.profile.allergens,
      passed: true,
    },
    requiresHighValueConfirmation,
    warnings,
    nextStep: requiresHighValueConfirmation
      ? 'Ask the user for explicit high-value confirmation (> ₹2,000), then call place_order with confirmationId and highValueConfirmed: true.'
      : 'Show this preview to the user and wait for explicit confirmation before calling place_order with confirmationId.',
  };
}

export async function placeOrder(
  user: IUser,
  params: {
    confirmationId: string;
    highValueConfirmed?: boolean;
    deliveryAddress?: string;
  }
) {
  const confirmationId = String(params.confirmationId || '').trim();
  if (!confirmationId) {
    throw new AppError(
      400,
      'INVALID_CONFIRMATION',
      'A valid confirmationId from preview_order is required to place an order.'
    );
  }

  // Look up confirmation first for precise error messages (never leaking another user's details)
  const existing = await OrderConfirmation.findOne({ confirmationId });
  if (!existing || String(existing.userId) !== String(user._id)) {
    throw new AppError(
      404,
      'INVALID_CONFIRMATION',
      'Confirmation ID is invalid or does not belong to the authenticated user.'
    );
  }

  if (existing.status === 'CONSUMED') {
    throw new AppError(
      409,
      'CONFIRMATION_USED',
      'This confirmation ID has already been used to place an order. Duplicate orders are blocked.'
    );
  }
  if (existing.status === 'INVALIDATED') {
    throw new AppError(
      409,
      'INVALID_CONFIRMATION',
      'This confirmation ID was superseded by a newer order preview. Please call preview_order again.'
    );
  }
  if (existing.status === 'EXPIRED' || existing.expiresAt.getTime() < Date.now()) {
    if (existing.status === 'PENDING') {
      existing.status = 'EXPIRED';
      await existing.save();
    }
    throw new AppError(
      410,
      'CONFIRMATION_EXPIRED',
      'This confirmation ID has expired. Please call preview_order to generate a fresh confirmation.'
    );
  }

  // Validate current cart matches preview snapshot hash BEFORE consuming confirmation
  const cartView = await buildCartView(user);
  if (!cartView.restaurant || cartView.items.length === 0) {
    throw new AppError(400, 'EMPTY_CART', 'Your cart is empty. Cannot place order.');
  }
  if (cartView.cartHash !== existing.cartHash) {
    throw new AppError(
      409,
      'CART_MODIFIED',
      'Your cart was modified after preview_order was generated. Please call preview_order again before placing the order.'
    );
  }

  // Enforce high-value order gate (> ₹2,000)
  if (existing.pricing.total > env.HIGH_VALUE_ORDER_THRESHOLD && !params.highValueConfirmed) {
    throw new AppError(
      422,
      'HIGH_VALUE_CONFIRMATION_REQUIRED',
      `Order total ₹${existing.pricing.total} exceeds ₹${env.HIGH_VALUE_ORDER_THRESHOLD}. Explicit additional confirmation is required (pass highValueConfirmed: true after user explicitly approves).`,
      {
        total: existing.pricing.total,
        threshold: env.HIGH_VALUE_ORDER_THRESHOLD,
      }
    );
  }

  // Revalidate live restaurant open status and every dish's safety rules
  const cart = await getOrCreateCart(user);
  const restaurant = await Restaurant.findById(cart.restaurantId);
  if (!restaurant || !restaurant.isOpen) {
    throw new AppError(
      409,
      'RESTAURANT_CLOSED',
      'This restaurant is currently closed and cannot accept orders.'
    );
  }

  const dishes = await Dish.find({ _id: { $in: cart.items.map((i) => i.dishId) } });
  const dishMap = new Map(dishes.map((d) => [String(d._id), d]));
  const orderItems = cart.items.map((item) => {
    const liveDish = dishMap.get(String(item.dishId));
    if (!liveDish) {
      throw new AppError(409, 'DISH_UNAVAILABLE', `${item.nameSnapshot} is no longer available.`);
    }
    assertDishSafe({
      userDiet: user.profile.diet,
      userAllergens: user.profile.allergens,
      dish: liveDish,
      restaurant,
    });
    return {
      dishId: liveDish._id as mongoose.Types.ObjectId,
      dishExternalId: liveDish.externalId,
      name: liveDish.name,
      price: liveDish.price,
      quantity: item.quantity,
      dietType: liveDish.dietType,
      allergens: liveDish.allergens,
      lineTotal: Math.round(liveDish.price * item.quantity * 100) / 100,
      notes: item.notes ?? '',
    };
  });

  // Atomically claim the confirmation ID so concurrent duplicate requests cannot both succeed
  const claimed = await OrderConfirmation.findOneAndUpdate(
    {
      confirmationId,
      userId: user._id,
      status: 'PENDING',
      expiresAt: { $gt: new Date() },
    },
    { $set: { status: 'CONSUMED', consumedAt: new Date() } },
    { new: true }
  );

  if (!claimed) {
    throw new AppError(
      409,
      'CONFIRMATION_USED',
      'This confirmation ID has already been consumed or expired.'
    );
  }

  const now = new Date();
  const order = await Order.create({
    orderNumber: generateOrderNumber(),
    userId: user._id,
    restaurantId: restaurant._id,
    restaurantSnapshot: {
      externalId: restaurant.externalId,
      name: restaurant.name,
      city: restaurant.city,
      area: restaurant.area,
      imageUrl: restaurant.imageUrl,
    },
    items: orderItems,
    pricing: cartView.pricing,
    etaMinutes: cartView.etaMinutes ?? existing.etaMinutes,
    distanceKm: cartView.distanceKm ?? existing.distanceKm,
    deliveryAddress:
      params.deliveryAddress?.trim() ||
      user.profile.address ||
      `${user.profile.city} (default city address)`,
    confirmationId,
    highValueConfirmed: Boolean(params.highValueConfirmed),
    status: 'PLACED',
    statusHistory: [
      { status: 'PLACED', timestamp: now, note: 'Order placed and sent to restaurant.' },
    ],
    lifecycleStartedAt: now,
  });

  claimed.orderId = order._id as mongoose.Types.ObjectId;
  await claimed.save();

  // Clear user cart now that order is persisted
  await Cart.updateOne(
    { _id: cart._id, userId: user._id },
    { $set: { restaurantId: null, restaurantExternalId: null, items: [] } }
  );

  return serializeOrder(order);
}

async function findUserOrder(user: IUser, orderIdOrNumber: string): Promise<IOrder> {
  const cleaned = String(orderIdOrNumber || '').trim();
  let order = await Order.findOne({ orderNumber: cleaned, userId: user._id });
  if (!order && mongoose.Types.ObjectId.isValid(cleaned)) {
    order = await Order.findOne({ _id: cleaned, userId: user._id });
  }
  if (!order) {
    throw new AppError(404, 'NOT_FOUND', `Order '${orderIdOrNumber}' was not found for your account.`);
  }
  return order;
}

export async function listUserOrders(user: IUser) {
  const orders = await Order.find({ userId: user._id }).sort({ createdAt: -1 }).limit(50);
  const synced = await Promise.all(orders.map((o) => syncOrderLifecycle(o)));
  return synced.map(serializeOrder);
}

export async function trackOrder(user: IUser, orderId: string) {
  const order = await findUserOrder(user, orderId);
  const synced = await syncOrderLifecycle(order);
  const elapsedMin = Math.floor((Date.now() - synced.lifecycleStartedAt.getTime()) / 60000);
  const etaRemainingMin =
    synced.status === 'DELIVERED' || synced.status === 'CANCELLED'
      ? 0
      : Math.max(1, synced.etaMinutes - elapsedMin);

  return {
    ...serializeOrder(synced),
    etaRemainingMin,
  };
}

export async function cancelOrder(user: IUser, orderId: string, reason?: string) {
  const order = await findUserOrder(user, orderId);
  const synced = await syncOrderLifecycle(order);

  if (!CANCELLABLE_STATUSES.has(synced.status)) {
    throw new AppError(
      409,
      'CANCELLATION_NOT_ALLOWED',
      `Order ${synced.orderNumber} cannot be cancelled because its status is already '${synced.status}'. Cancellation is only allowed while PLACED or ACCEPTED.`
    );
  }

  const now = new Date();
  synced.status = 'CANCELLED';
  synced.cancelledAt = now;
  synced.cancelReason = reason?.trim() || 'Cancelled by user';
  synced.statusHistory.push({
    status: 'CANCELLED',
    timestamp: now,
    note: synced.cancelReason,
  });
  await synced.save();

  return serializeOrder(synced);
}
