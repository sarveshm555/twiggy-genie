import mongoose from 'mongoose';
import { Restaurant, type IRestaurant } from '../models/Restaurant.js';
import { Dish, type IDish } from '../models/Dish.js';
import type { IUser } from '../models/User.js';
import { calculateDeliveryEta } from './etaService.js';
import { evaluateDishSafety } from './safetyService.js';
import { AppError } from '../utils/errors.js';
import { escapeRegex, sanitizeUntrustedText } from '../utils/sanitize.js';

export interface SearchRestaurantsParams {
  city?: string;
  query?: string;
  cuisine?: string;
  dietaryFilter?: 'veg' | 'jain' | 'eggetarian' | 'non_veg' | 'all';
  maxBudget?: number;
  maxEtaMinutes?: number;
  openOnly?: boolean;
  sort?: 'rating' | 'eta' | 'price_asc' | 'price_desc';
  limit?: number;
}

export interface RestaurantSummaryDTO {
  id: string;
  externalId: string;
  name: string;
  city: string;
  area: string;
  cuisines: string[];
  description: string;
  rating: number;
  ratingCount: number;
  priceBand: number;
  priceForTwo: number;
  isOpen: boolean;
  openingHours: string;
  isPureVeg: boolean;
  hasJainOptions: boolean;
  etaMinutes: number;
  distanceKm: number;
  imageUrl: string;
  tags: string[];
  untrustedContentSanitized: boolean;
}

function serializeRestaurant(r: IRestaurant, user?: IUser): RestaurantSummaryDTO {
  const eta = calculateDeliveryEta({
    restaurantLocation: r.location,
    restaurantCity: r.city,
    basePrepTimeMin: r.basePrepTimeMin,
    userLocation: user?.profile.location ?? null,
    userCity: user?.profile.city,
  });
  const sanitizedDesc = sanitizeUntrustedText(r.description, 260);
  return {
    id: r.externalId,
    externalId: r.externalId,
    name: r.name,
    city: r.city,
    area: r.area,
    cuisines: r.cuisines,
    description: sanitizedDesc.text,
    rating: r.rating,
    ratingCount: r.ratingCount,
    priceBand: r.priceBand ?? 2,
    priceForTwo: r.priceForTwo,
    isOpen: r.isOpen,
    openingHours: r.openingHours,
    isPureVeg: r.isPureVeg,
    hasJainOptions: r.hasJainOptions,
    etaMinutes: eta.etaMinutes,
    distanceKm: eta.distanceKm,
    imageUrl: r.imageUrl,
    tags: r.tags,
    untrustedContentSanitized: sanitizedDesc.flaggedInjection,
  };
}

export async function findRestaurantByAnyId(idOrExternalId: string): Promise<IRestaurant | null> {
  const cleaned = String(idOrExternalId || '').trim();
  if (!cleaned) return null;
  let restaurant = await Restaurant.findOne({ externalId: cleaned });
  if (!restaurant && mongoose.Types.ObjectId.isValid(cleaned)) {
    restaurant = await Restaurant.findById(cleaned);
  }
  return restaurant;
}

export async function findDishByAnyId(idOrExternalId: string): Promise<IDish | null> {
  const cleaned = String(idOrExternalId || '').trim();
  if (!cleaned) return null;
  let dish = await Dish.findOne({ externalId: cleaned });
  if (!dish && mongoose.Types.ObjectId.isValid(cleaned)) {
    dish = await Dish.findById(cleaned);
  }
  return dish;
}

export async function searchRestaurants(
  params: SearchRestaurantsParams,
  user?: IUser
): Promise<{ total: number; restaurants: RestaurantSummaryDTO[]; cityUsed: string | null }> {
  const filter: Record<string, unknown> = {};
  const city = params.city?.trim() || user?.profile.city?.trim() || '';

  if (city) {
    filter.city = new RegExp(`^${escapeRegex(city)}$`, 'i');
  }

  if (params.openOnly) {
    filter.isOpen = true;
  }

  if (params.cuisine?.trim()) {
    filter.cuisines = new RegExp(escapeRegex(params.cuisine.trim()), 'i');
  }

  const effectiveDiet =
    params.dietaryFilter && params.dietaryFilter !== 'all'
      ? params.dietaryFilter
      : user?.profile.diet === 'veg' || user?.profile.diet === 'jain'
      ? undefined
      : undefined;

  if (params.dietaryFilter === 'veg') {
    filter.isPureVeg = true;
  } else if (params.dietaryFilter === 'jain') {
    filter.hasJainOptions = true;
  } else if (effectiveDiet === 'veg') {
    filter.isPureVeg = true;
  }

  // If maxBudget is specified, also consider restaurants with dishes <= maxBudget
  let matchingRestaurantIdsFromQuery: mongoose.Types.ObjectId[] | null = null;
  if (params.query?.trim() || (params.maxBudget !== undefined && params.maxBudget > 0)) {
    const q = params.query?.trim();
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      const dishFilter: Record<string, unknown> = {
        isAvailable: true,
        $or: [{ name: rx }, { category: rx }, { tags: rx }, { description: rx }],
      };
      if (params.maxBudget && params.maxBudget > 0) {
        dishFilter.price = { $lte: params.maxBudget };
      }
      const dishMatches = await Dish.find(dishFilter).distinct('restaurantId');
      matchingRestaurantIdsFromQuery = dishMatches;

      filter.$or = [
        { name: rx },
        { cuisines: rx },
        { area: rx },
        { tags: rx },
        { _id: { $in: matchingRestaurantIdsFromQuery } },
      ];
    } else if (params.maxBudget && params.maxBudget > 0) {
      const dishMatches = await Dish.find({
        isAvailable: true,
        price: { $lte: params.maxBudget },
      }).distinct('restaurantId');
      filter._id = { $in: dishMatches };
    }
  }

  const rawRestaurants = await Restaurant.find(filter)
    .sort({ isOpen: -1, rating: -1 })
    .limit(100);

  let results = rawRestaurants.map((r) => serializeRestaurant(r, user));

  if (params.maxEtaMinutes !== undefined && params.maxEtaMinutes > 0) {
    results = results.filter((r) => r.etaMinutes <= params.maxEtaMinutes!);
  }

  switch (params.sort) {
    case 'eta':
      results.sort((a, b) => a.etaMinutes - b.etaMinutes || b.rating - a.rating);
      break;
    case 'price_asc':
      results.sort((a, b) => a.priceForTwo - b.priceForTwo);
      break;
    case 'price_desc':
      results.sort((a, b) => b.priceForTwo - a.priceForTwo);
      break;
    default:
      results.sort((a, b) => Number(b.isOpen) - Number(a.isOpen) || b.rating - a.rating);
      break;
  }

  const limit = Math.max(1, Math.min(params.limit ?? 20, 50));
  const sliced = results.slice(0, limit);

  return {
    total: results.length,
    restaurants: sliced,
    cityUsed: city || null,
  };
}

export interface GetMenuParams {
  restaurantId: string;
  query?: string;
  category?: string;
  maxPrice?: number;
  spiceLevelMin?: number;
  spiceLevelMax?: number;
  safeOnly?: boolean;
}

export interface MenuDishDTO {
  id: string;
  externalId: string;
  restaurantId: string;
  restaurantName: string;
  name: string;
  category: string;
  description: string;
  price: number;
  rating: number;
  dietType: 'veg' | 'egg' | 'non_veg';
  isJain: boolean | null;
  spiceLevel: number;
  ingredients: string[];
  allergens: string[] | null;
  allergenInfoVerified: boolean;
  prepTimeMin: number;
  isAvailable: boolean;
  tags: string[];
  imageUrl: string;
  safety: {
    safeForUser: boolean;
    violations: { code: string; message: string; allergen?: string }[];
  };
  untrustedContentSanitized: boolean;
}

export async function getRestaurantMenu(params: GetMenuParams, user?: IUser) {
  const restaurant = await findRestaurantByAnyId(params.restaurantId);
  if (!restaurant) {
    throw new AppError(404, 'NOT_FOUND', `Restaurant '${params.restaurantId}' was not found.`);
  }

  const dishFilter: Record<string, unknown> = { restaurantId: restaurant._id };

  if (params.category?.trim()) {
    dishFilter.category = new RegExp(`^${escapeRegex(params.category.trim())}$`, 'i');
  }
  if (params.query?.trim()) {
    const rx = new RegExp(escapeRegex(params.query.trim()), 'i');
    dishFilter.$or = [{ name: rx }, { category: rx }, { tags: rx }, { ingredients: rx }, { description: rx }];
  }
  if (params.maxPrice !== undefined && params.maxPrice >= 0) {
    dishFilter.price = { $lte: params.maxPrice };
  }
  if (params.spiceLevelMin !== undefined || params.spiceLevelMax !== undefined) {
    const spiceFilter: Record<string, number> = {};
    if (params.spiceLevelMin !== undefined) spiceFilter.$gte = params.spiceLevelMin;
    if (params.spiceLevelMax !== undefined) spiceFilter.$lte = params.spiceLevelMax;
    dishFilter.spiceLevel = spiceFilter;
  }

  const dishes = await Dish.find(dishFilter).sort({ category: 1, price: 1 });

  let serialized: MenuDishDTO[] = dishes.map((dish) => {
    const sanitizedDesc = sanitizeUntrustedText(dish.description, 260);
    const safety = user
      ? evaluateDishSafety({
          userDiet: user.profile.diet,
          userAllergens: user.profile.allergens,
          dish,
          restaurant,
        })
      : { safe: dish.isAvailable && restaurant.isOpen, violations: [], matchedAllergens: [], allergenInfoVerified: dish.allergenInfoVerified };

    return {
      id: dish.externalId,
      externalId: dish.externalId,
      restaurantId: restaurant.externalId,
      restaurantName: restaurant.name,
      name: dish.name,
      category: dish.category,
      description: sanitizedDesc.text,
      price: dish.price,
      rating: dish.rating,
      dietType: dish.dietType,
      isJain: dish.isJain,
      spiceLevel: dish.spiceLevel,
      ingredients: dish.ingredients,
      allergens: dish.allergens,
      allergenInfoVerified: dish.allergenInfoVerified,
      prepTimeMin: dish.prepTimeMin,
      isAvailable: dish.isAvailable,
      tags: dish.tags,
      imageUrl: dish.imageUrl,
      safety: {
        safeForUser: safety.safe,
        violations: safety.violations,
      },
      untrustedContentSanitized: sanitizedDesc.flaggedInjection,
    };
  });

  if (params.safeOnly && user) {
    serialized = serialized.filter((d) => d.safety.safeForUser);
  }

  const categories = Array.from(new Set(serialized.map((d) => d.category)));

  return {
    restaurant: serializeRestaurant(restaurant, user),
    categories,
    totalDishes: serialized.length,
    dishes: serialized,
  };
}

export async function getAvailableCities(): Promise<string[]> {
  const cities = await Restaurant.distinct('city');
  return cities.filter(Boolean).sort();
}
