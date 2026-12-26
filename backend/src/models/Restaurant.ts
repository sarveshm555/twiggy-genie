import mongoose, { Schema, type Document } from 'mongoose';
import type { GeoPoint } from './User.js';

export interface IRestaurant extends Document {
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
  basePrepTimeMin: number;
  location: GeoPoint | null;
  imageUrl: string;
  tags: string[];
  rawMetadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const RestaurantSchema = new Schema<IRestaurant>(
  {
    externalId: { type: String, required: true, unique: true, trim: true, index: true },
    name: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true, index: true },
    area: { type: String, default: '', trim: true },
    cuisines: { type: [String], default: [], index: true },
    description: { type: String, default: '' }, // Untrusted catalog content
    rating: { type: Number, default: 4.0, min: 0, max: 5 },
    ratingCount: { type: Number, default: 0, min: 0 },
    priceBand: { type: Number, default: 2, min: 1, max: 4 },
    priceForTwo: { type: Number, default: 400, min: 0 },
    isOpen: { type: Boolean, default: true, index: true },
    openingHours: { type: String, default: '09:00 - 23:00' },
    isPureVeg: { type: Boolean, default: false, index: true },
    hasJainOptions: { type: Boolean, default: false },
    basePrepTimeMin: { type: Number, default: 20, min: 1 },
    location: {
      type: {
        lat: { type: Number, required: true },
        lng: { type: Number, required: true },
      },
      default: null,
      _id: false,
    },
    imageUrl: { type: String, default: '' },
    tags: { type: [String], default: [] },
    rawMetadata: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

RestaurantSchema.index({ city: 1, isOpen: 1, rating: -1 });
RestaurantSchema.index({ name: 'text', cuisines: 'text', area: 'text', tags: 'text' });

export const Restaurant = mongoose.model<IRestaurant>('Restaurant', RestaurantSchema);
