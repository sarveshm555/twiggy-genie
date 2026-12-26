import type { GeoPoint } from '../models/User.js';
import type { PricingBreakdown } from '../models/OrderConfirmation.js';
import { env } from '../config/env.js';

/**
 * Reference city-center coordinates used only when a user or restaurant
 * does not have exact GPS coordinates in their record.
 */
const CITY_CENTERS: Record<string, GeoPoint> = {
  bengaluru: { lat: 12.9716, lng: 77.5946 },
  bangalore: { lat: 12.9716, lng: 77.5946 },
  mumbai: { lat: 19.076, lng: 72.8777 },
  delhi: { lat: 28.6139, lng: 77.209 },
  'new delhi': { lat: 28.6139, lng: 77.209 },
  hyderabad: { lat: 17.385, lng: 78.4867 },
  pune: { lat: 18.5204, lng: 73.8567 },
  chennai: { lat: 13.0827, lng: 80.2707 },
  coimbatore: { lat: 11.0168, lng: 76.9558 },
  kolkata: { lat: 22.5726, lng: 88.3639 },
  ahmedabad: { lat: 23.0225, lng: 72.5714 },
  kochi: { lat: 9.9312, lng: 76.2673 },
  jaipur: { lat: 26.9124, lng: 75.7873 },
};

const DEFAULT_FALLBACK_DISTANCE_KM = 3.2;
const AVERAGE_CITY_MINUTES_PER_KM = 4.2;
const DISPATCH_BUFFER_MINUTES = 4;

export function getCityCenter(city: string | null | undefined): GeoPoint | null {
  if (!city) return null;
  return CITY_CENTERS[city.trim().toLowerCase()] ?? null;
}

export function haversineDistanceKm(a: GeoPoint, b: GeoPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return Math.round(R * c * 10) / 10;
}

export interface EtaEstimate {
  distanceKm: number;
  prepTimeMin: number;
  travelTimeMin: number;
  etaMinutes: number;
}

export function calculateDeliveryEta(params: {
  restaurantLocation: GeoPoint | null;
  restaurantCity: string;
  basePrepTimeMin: number;
  dishPrepTimesMin?: number[];
  userLocation?: GeoPoint | null;
  userCity?: string;
}): EtaEstimate {
  const from = params.restaurantLocation ?? getCityCenter(params.restaurantCity);
  const to =
    params.userLocation ??
    getCityCenter(params.userCity) ??
    getCityCenter(params.restaurantCity);

  let distanceKm = DEFAULT_FALLBACK_DISTANCE_KM;
  if (from && to) {
    const computed = haversineDistanceKm(from, to);
    // Clamp intra-city distance when both collapse to city center
    distanceKm = computed < 0.2 ? DEFAULT_FALLBACK_DISTANCE_KM : Math.min(computed, 25);
  }

  const maxDishPrep =
    params.dishPrepTimesMin && params.dishPrepTimesMin.length > 0
      ? Math.max(...params.dishPrepTimesMin)
      : 0;
  const prepTimeMin = Math.max(8, Math.round(Math.max(params.basePrepTimeMin || 15, maxDishPrep)));
  const travelTimeMin = Math.max(5, Math.ceil(distanceKm * AVERAGE_CITY_MINUTES_PER_KM));
  const etaMinutes = prepTimeMin + travelTimeMin + DISPATCH_BUFFER_MINUTES;

  return {
    distanceKm,
    prepTimeMin,
    travelTimeMin,
    etaMinutes,
  };
}

/**
 * Deterministic server-side pricing calculation in INR.
 * Never lets an LLM compute totals, taxes, or delivery fees.
 */
export function calculateOrderPricing(subtotalRaw: number): PricingBreakdown {
  const subtotal = Math.round(subtotalRaw * 100) / 100;
  if (subtotal <= 0) {
    return { currency: 'INR', subtotal: 0, deliveryFee: 0, taxes: 0, total: 0 };
  }
  const deliveryFee =
    subtotal >= env.FREE_DELIVERY_THRESHOLD ? 0 : env.DELIVERY_FEE_FLAT;
  const taxes = Math.round(subtotal * env.GST_RATE * 100) / 100;
  const total = Math.round((subtotal + deliveryFee + taxes) * 100) / 100;
  return {
    currency: 'INR',
    subtotal,
    deliveryFee,
    taxes,
    total,
  };
}
