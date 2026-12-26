import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { PricingBreakdown } from './OrderConfirmation.js';

export type OrderStatus =
  | 'PLACED'
  | 'ACCEPTED'
  | 'PREPARING'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED';

export interface OrderItemSnapshot {
  dishId: Types.ObjectId;
  dishExternalId: string;
  name: string;
  price: number;
  quantity: number;
  dietType: 'veg' | 'egg' | 'non_veg';
  allergens: string[] | null;
  lineTotal: number;
  notes?: string;
}

export interface OrderStatusEntry {
  status: OrderStatus;
  timestamp: Date;
  note: string;
}

export interface IOrder extends Document {
  orderNumber: string;
  userId: Types.ObjectId;
  restaurantId: Types.ObjectId;
  restaurantSnapshot: {
    externalId: string;
    name: string;
    city: string;
    area: string;
    imageUrl: string;
  };
  items: OrderItemSnapshot[];
  pricing: PricingBreakdown;
  etaMinutes: number;
  distanceKm: number;
  deliveryAddress: string;
  confirmationId: string;
  highValueConfirmed: boolean;
  status: OrderStatus;
  statusHistory: OrderStatusEntry[];
  lifecycleStartedAt: Date;
  cancelledAt?: Date;
  cancelReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const OrderSchema = new Schema<IOrder>(
  {
    orderNumber: { type: String, required: true, unique: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    restaurantId: { type: Schema.Types.ObjectId, ref: 'Restaurant', required: true },
    restaurantSnapshot: {
      externalId: { type: String, required: true },
      name: { type: String, required: true },
      city: { type: String, required: true },
      area: { type: String, default: '' },
      imageUrl: { type: String, default: '' },
    },
    items: [
      {
        dishId: { type: Schema.Types.ObjectId, ref: 'Dish', required: true },
        dishExternalId: { type: String, required: true },
        name: { type: String, required: true },
        price: { type: Number, required: true },
        quantity: { type: Number, required: true, min: 1 },
        dietType: { type: String, enum: ['veg', 'egg', 'non_veg'], required: true },
        allergens: { type: [String], default: null },
        lineTotal: { type: Number, required: true },
        notes: { type: String, default: '' },
        _id: false,
      },
    ],
    pricing: {
      currency: { type: String, enum: ['INR'], default: 'INR' },
      subtotal: { type: Number, required: true },
      deliveryFee: { type: Number, required: true },
      taxes: { type: Number, required: true },
      total: { type: Number, required: true },
    },
    etaMinutes: { type: Number, required: true },
    distanceKm: { type: Number, required: true },
    deliveryAddress: { type: String, default: '' },
    confirmationId: { type: String, required: true, unique: true, index: true },
    highValueConfirmed: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'],
      default: 'PLACED',
      index: true,
    },
    statusHistory: [
      {
        status: {
          type: String,
          enum: ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'],
          required: true,
        },
        timestamp: { type: Date, required: true },
        note: { type: String, default: '' },
        _id: false,
      },
    ],
    lifecycleStartedAt: { type: Date, required: true },
    cancelledAt: { type: Date },
    cancelReason: { type: String, default: '' },
  },
  { timestamps: true }
);

OrderSchema.index({ userId: 1, createdAt: -1 });

export const Order = mongoose.model<IOrder>('Order', OrderSchema);
