import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface CartItem {
  dishId: Types.ObjectId;
  dishExternalId: string;
  nameSnapshot: string;
  unitPriceSnapshot: number;
  dietTypeSnapshot: 'veg' | 'egg' | 'non_veg';
  spiceLevelSnapshot: number;
  quantity: number;
  notes?: string;
}

export interface ICart extends Document {
  userId: Types.ObjectId;
  restaurantId: Types.ObjectId | null;
  restaurantExternalId: string | null;
  items: CartItem[];
  updatedAt: Date;
  createdAt: Date;
}

const CartItemSchema = new Schema<CartItem>(
  {
    dishId: { type: Schema.Types.ObjectId, ref: 'Dish', required: true },
    dishExternalId: { type: String, required: true },
    nameSnapshot: { type: String, required: true },
    unitPriceSnapshot: { type: Number, required: true, min: 0 },
    dietTypeSnapshot: { type: String, enum: ['veg', 'egg', 'non_veg'], required: true },
    spiceLevelSnapshot: { type: Number, default: 1 },
    quantity: { type: Number, required: true, min: 1, max: 25 },
    notes: { type: String, default: '', maxlength: 200 },
  },
  { _id: false }
);

const CartSchema = new Schema<ICart>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    restaurantId: { type: Schema.Types.ObjectId, ref: 'Restaurant', default: null },
    restaurantExternalId: { type: String, default: null },
    items: { type: [CartItemSchema], default: [] },
  },
  { timestamps: true }
);

export const Cart = mongoose.model<ICart>('Cart', CartSchema);
