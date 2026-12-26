import crypto from 'node:crypto';
import { Cart, type ICart } from '../models/Cart.js';
import { Restaurant } from '../models/Restaurant.js';
import { Dish } from '../models/Dish.js';
import type { IUser } from '../models/User.js';
import { assertDishSafe, evaluateDishSafety, type SafetyViolation } from './safetyService.js';
import { calculateDeliveryEta, calculateOrderPricing } from './etaService.js';
import { findDishByAnyId } from './restaurantService.js';
import { AppError } from '../utils/errors.js';
import type { PricingBreakdown } from '../models/OrderConfirmation.js';

export interface CartViewDTO {
  restaurant: {
    externalId: string;
    name: string;
    city: string;
    area: string;
    isOpen: boolean;
    imageUrl: string;
  } | null;
  items: {
    dishId: string;
    name: string;
    unitPrice: number;
    quantity: number;
    lineTotal: number;
    dietType: 'veg' | 'egg' | 'non_veg';
    spiceLevel: number;
    notes: string;
    safeForUser: boolean;
    violations: SafetyViolation[];
  }[];
  itemCount: number;
  pricing: PricingBreakdown;
  etaMinutes: number | null;
  distanceKm: number | null;
  cartHash: string;
  allItemsSafe: boolean;
  safetyWarnings: SafetyViolation[];
  requiresHighValueConfirmation: boolean;
}

/**
 * Deterministic SHA-256 hash representing the exact contents of a cart.
 * Stored with preview_order's confirmationId and verified inside place_order
 * so any modification after preview invalidates confirmation.
 */
export function computeCartHash(
  restaurantExternalId: string | null,
  items: { dishExternalId: string; quantity: number; unitPrice: number }[]
): string {
  const canonical = items
    .map((item) => `${item.dishExternalId}:${item.quantity}:${item.unitPrice}`)
    .sort()
    .join('|');
  return crypto
    .createHash('sha256')
    .update(`${restaurantExternalId ?? 'NONE'}::${canonical}`)
    .digest('hex');
}

export async function getOrCreateCart(user: IUser): Promise<ICart> {
  let cart = await Cart.findOne({ userId: user._id });
  if (!cart) {
    cart = await Cart.create({
      userId: user._id,
      restaurantId: null,
      restaurantExternalId: null,
      items: [],
    });
  }
  return cart;
}

export async function buildCartView(user: IUser): Promise<CartViewDTO> {
  const cart = await getOrCreateCart(user);

  if (!cart.items.length || !cart.restaurantId) {
    return {
      restaurant: null,
      items: [],
      itemCount: 0,
      pricing: calculateOrderPricing(0),
      etaMinutes: null,
      distanceKm: null,
      cartHash: computeCartHash(null, []),
      allItemsSafe: true,
      safetyWarnings: [],
      requiresHighValueConfirmation: false,
    };
  }

  const restaurant = await Restaurant.findById(cart.restaurantId);
  if (!restaurant) {
    return {
      restaurant: null,
      items: [],
      itemCount: 0,
      pricing: calculateOrderPricing(0),
      etaMinutes: null,
      distanceKm: null,
      cartHash: computeCartHash(null, []),
      allItemsSafe: false,
      safetyWarnings: [
        { code: 'RESTAURANT_CLOSED', message: 'The restaurant in your cart is no longer available.' },
      ],
      requiresHighValueConfirmation: false,
    };
  }

  const dishIds = cart.items.map((item) => item.dishId);
  const dishes = await Dish.find({ _id: { $in: dishIds } });
  const dishMap = new Map(dishes.map((d) => [String(d._id), d]));

  let subtotal = 0;
  let itemCount = 0;
  const prepTimes: number[] = [];
  const safetyWarnings: SafetyViolation[] = [];
  const hashItems: { dishExternalId: string; quantity: number; unitPrice: number }[] = [];

  const viewItems = cart.items.map((item) => {
    const liveDish = dishMap.get(String(item.dishId));
    const unitPrice = liveDish ? liveDish.price : item.unitPriceSnapshot;
    const lineTotal = Math.round(unitPrice * item.quantity * 100) / 100;
    subtotal += lineTotal;
    itemCount += item.quantity;
    if (liveDish) prepTimes.push(liveDish.prepTimeMin);

    hashItems.push({
      dishExternalId: item.dishExternalId,
      quantity: item.quantity,
      unitPrice,
    });

    const safety = liveDish
      ? evaluateDishSafety({
          userDiet: user.profile.diet,
          userAllergens: user.profile.allergens,
          dish: liveDish,
          restaurant,
        })
      : {
          safe: false,
          violations: [
            {
              code: 'DISH_UNAVAILABLE' as const,
              message: `${item.nameSnapshot} is no longer available.`,
            },
          ],
          matchedAllergens: [],
          allergenInfoVerified: false,
        };

    if (!safety.safe) {
      safetyWarnings.push(...safety.violations);
    }

    return {
      dishId: item.dishExternalId,
      name: liveDish?.name ?? item.nameSnapshot,
      unitPrice,
      quantity: item.quantity,
      lineTotal,
      dietType: liveDish?.dietType ?? item.dietTypeSnapshot,
      spiceLevel: liveDish?.spiceLevel ?? item.spiceLevelSnapshot,
      notes: item.notes ?? '',
      safeForUser: safety.safe,
      violations: safety.violations,
    };
  });

  const pricing = calculateOrderPricing(subtotal);
  const eta = calculateDeliveryEta({
    restaurantLocation: restaurant.location,
    restaurantCity: restaurant.city,
    basePrepTimeMin: restaurant.basePrepTimeMin,
    dishPrepTimesMin: prepTimes,
    userLocation: user.profile.location,
    userCity: user.profile.city,
  });

  return {
    restaurant: {
      externalId: restaurant.externalId,
      name: restaurant.name,
      city: restaurant.city,
      area: restaurant.area,
      isOpen: restaurant.isOpen,
      imageUrl: restaurant.imageUrl,
    },
    items: viewItems,
    itemCount,
    pricing,
    etaMinutes: eta.etaMinutes,
    distanceKm: eta.distanceKm,
    cartHash: computeCartHash(restaurant.externalId, hashItems),
    allItemsSafe: safetyWarnings.length === 0,
    safetyWarnings,
    requiresHighValueConfirmation: pricing.total > 2000,
  };
}

export async function addToCart(
  user: IUser,
  params: {
    dishId: string;
    quantity?: number;
    notes?: string;
    replaceCart?: boolean;
  }
): Promise<CartViewDTO> {
  const quantity = Math.max(1, Math.min(25, Math.floor(params.quantity ?? 1)));
  const dish = await findDishByAnyId(params.dishId);
  if (!dish) {
    throw new AppError(404, 'NOT_FOUND', `Dish '${params.dishId}' was not found.`);
  }

  const restaurant = await Restaurant.findById(dish.restaurantId);
  if (!restaurant) {
    throw new AppError(404, 'NOT_FOUND', `Restaurant for dish '${dish.externalId}' was not found.`);
  }

  // Deterministic backend safety checks (closed restaurant, availability, diet, fail-closed allergens)
  assertDishSafe({
    userDiet: user.profile.diet,
    userAllergens: user.profile.allergens,
    dish,
    restaurant,
  });

  const cart = await getOrCreateCart(user);

  // Enforce single-kitchen cart
  if (
    cart.restaurantId &&
    String(cart.restaurantId) !== String(restaurant._id) &&
    cart.items.length > 0
  ) {
    if (!params.replaceCart) {
      throw new AppError(
        409,
        'CROSS_RESTAURANT_CART',
        `Your cart currently contains items from ${cart.restaurantExternalId}. Clear your cart or pass replaceCart: true to switch to ${restaurant.name}.`,
        {
          currentRestaurantId: cart.restaurantExternalId,
          requestedRestaurantId: restaurant.externalId,
        }
      );
    }
    cart.items = [];
  }

  cart.restaurantId = restaurant._id as typeof cart.restaurantId;
  cart.restaurantExternalId = restaurant.externalId;

  const existing = cart.items.find((item) => item.dishExternalId === dish.externalId);
  if (existing) {
    existing.quantity = Math.min(25, existing.quantity + quantity);
    existing.unitPriceSnapshot = dish.price;
    existing.nameSnapshot = dish.name;
    if (params.notes !== undefined) existing.notes = params.notes.slice(0, 200);
  } else {
    cart.items.push({
      dishId: dish._id as typeof cart.items[number]['dishId'],
      dishExternalId: dish.externalId,
      nameSnapshot: dish.name,
      unitPriceSnapshot: dish.price,
      dietTypeSnapshot: dish.dietType,
      spiceLevelSnapshot: dish.spiceLevel,
      quantity,
      notes: (params.notes ?? '').slice(0, 200),
    });
  }

  await cart.save();
  return buildCartView(user);
}

export async function updateCartItemQuantity(
  user: IUser,
  dishId: string,
  quantity: number
): Promise<CartViewDTO> {
  const cart = await getOrCreateCart(user);
  const idx = cart.items.findIndex((item) => item.dishExternalId === dishId);
  if (idx === -1) {
    throw new AppError(404, 'NOT_FOUND', `Dish '${dishId}' is not in your cart.`);
  }

  if (quantity <= 0) {
    cart.items.splice(idx, 1);
  } else {
    cart.items[idx].quantity = Math.min(25, Math.floor(quantity));
  }

  if (cart.items.length === 0) {
    cart.restaurantId = null;
    cart.restaurantExternalId = null;
  }

  await cart.save();
  return buildCartView(user);
}

export async function removeCartItem(user: IUser, dishId: string): Promise<CartViewDTO> {
  return updateCartItemQuantity(user, dishId, 0);
}

export async function clearCart(user: IUser): Promise<CartViewDTO> {
  const cart = await getOrCreateCart(user);
  cart.items = [];
  cart.restaurantId = null;
  cart.restaurantExternalId = null;
  await cart.save();
  return buildCartView(user);
}
