import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface PricingBreakdown {
  currency: 'INR';
  subtotal: number;
  deliveryFee: number;
  taxes: number;
  total: number;
}

export type ConfirmationStatus = 'PENDING' | 'CONSUMED' | 'EXPIRED' | 'INVALIDATED';

export interface IOrderConfirmation extends Document {
  confirmationId: string;
  userId: Types.ObjectId;
  cartId: Types.ObjectId;
  restaurantId: Types.ObjectId;
  restaurantExternalId: string;
  cartHash: string;
  pricing: PricingBreakdown;
  etaMinutes: number;
  distanceKm: number;
  requiresHighValueConfirmation: boolean;
  status: ConfirmationStatus;
  expiresAt: Date;
  consumedAt?: Date;
  orderId?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const PricingSchema = new Schema<PricingBreakdown>(
  {
    currency: { type: String, enum: ['INR'], default: 'INR' },
    subtotal: { type: Number, required: true, min: 0 },
    deliveryFee: { type: Number, required: true, min: 0 },
    taxes: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const OrderConfirmationSchema = new Schema<IOrderConfirmation>(
  {
    confirmationId: { type: String, required: true, unique: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    cartId: { type: Schema.Types.ObjectId, ref: 'Cart', required: true },
    restaurantId: { type: Schema.Types.ObjectId, ref: 'Restaurant', required: true },
    restaurantExternalId: { type: String, required: true },
    cartHash: { type: String, required: true },
    pricing: { type: PricingSchema, required: true },
    etaMinutes: { type: Number, required: true },
    distanceKm: { type: Number, required: true },
    requiresHighValueConfirmation: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ['PENDING', 'CONSUMED', 'EXPIRED', 'INVALIDATED'],
      default: 'PENDING',
      index: true,
    },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 86400 } },
    consumedAt: { type: Date },
    orderId: { type: Schema.Types.ObjectId, ref: 'Order' },
  },
  { timestamps: true }
);

OrderConfirmationSchema.index({ userId: 1, status: 1 });

export const OrderConfirmation = mongoose.model<IOrderConfirmation>(
  'OrderConfirmation',
  OrderConfirmationSchema
);
