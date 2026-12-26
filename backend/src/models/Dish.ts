import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type DishDietType = 'veg' | 'egg' | 'non_veg';

export interface IDish extends Document {
  externalId: string;
  restaurantId: Types.ObjectId;
  restaurantExternalId: string;
  name: string;
  category: string;
  description: string;
  price: number;
  rating: number;
  dietType: DishDietType;
  isJain: boolean | null;
  spiceLevel: number; // 0 mild .. 5 fiery (matches official Twiggy Genie v1 dataset)
  ingredients: string[];
  /**
   * CRITICAL SAFETY INVARIANT:
   * null means allergen data was missing/unspecified in source dataset.
   * NEVER coerce missing allergen info to [] — fail closed when user has allergen restrictions!
   */
  allergens: string[] | null;
  allergenInfoVerified: boolean;
  prepTimeMin: number;
  isAvailable: boolean;
  tags: string[];
  imageUrl: string;
  rawMetadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const DishSchema = new Schema<IDish>(
  {
    externalId: { type: String, required: true, unique: true, trim: true, index: true },
    restaurantId: { type: Schema.Types.ObjectId, ref: 'Restaurant', required: true, index: true },
    restaurantExternalId: { type: String, required: true, trim: true, index: true },
    name: { type: String, required: true, trim: true },
    category: { type: String, default: 'Main Course', trim: true, index: true },
    description: { type: String, default: '' }, // Untrusted catalog content
    price: { type: Number, required: true, min: 0, index: true },
    rating: { type: Number, default: 4.0, min: 0, max: 5 },
    dietType: {
      type: String,
      enum: ['veg', 'egg', 'non_veg'],
      required: true,
      index: true,
    },
    isJain: { type: Boolean, default: null, index: true },
    spiceLevel: { type: Number, default: 1, min: 0, max: 5, index: true },
    ingredients: { type: [String], default: [] },
    allergens: { type: [String], default: null },
    allergenInfoVerified: { type: Boolean, default: false, index: true },
    prepTimeMin: { type: Number, default: 15, min: 1 },
    isAvailable: { type: Boolean, default: true, index: true },
    tags: { type: [String], default: [] },
    imageUrl: { type: String, default: '' },
    rawMetadata: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

DishSchema.index({ restaurantId: 1, isAvailable: 1, price: 1 });
DishSchema.index({ name: 'text', category: 'text', tags: 'text', ingredients: 'text' });

export const Dish = mongoose.model<IDish>('Dish', DishSchema);
