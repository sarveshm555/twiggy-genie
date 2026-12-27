import mongoose, { Schema, type Document } from 'mongoose';

export type DietPreference = 'veg' | 'jain' | 'eggetarian' | 'non_veg';

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface UserProfile {
  diet: DietPreference;
  allergens: string[];
  defaultBudget: number;
  city: string;
  address: string;
  location: GeoPoint | null;
  orderPreferences: string[];
}

export interface IUser extends Document {
  name: string;
  email?: string;
  passwordHash?: string;
  isEvalUser: boolean;
  isDemoUser: boolean;
  demoExpiresAt: Date | null;
  profile: UserProfile;
  createdAt: Date;
  updatedAt: Date;
}

const GeoPointSchema = new Schema<GeoPoint>(
  {
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
  },
  { _id: false }
);

const UserSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, trim: true, lowercase: true, sparse: true, unique: true },
    passwordHash: { type: String, select: false },
    isEvalUser: { type: Boolean, default: false, index: true },
    isDemoUser: { type: Boolean, default: false, index: true },
    demoExpiresAt: { type: Date, default: null },
    profile: {
      diet: {
        type: String,
        enum: ['veg', 'jain', 'eggetarian', 'non_veg'],
        default: 'veg',
      },
      allergens: { type: [String], default: [] },
      defaultBudget: { type: Number, default: 500, min: 0 },
      city: { type: String, default: 'Bengaluru', trim: true, index: true },
      address: { type: String, default: '', trim: true },
      location: { type: GeoPointSchema, default: null },
      orderPreferences: { type: [String], default: [] },
    },
  },
  { timestamps: true }
);

// MongoDB TTL cleanup removes only ephemeral demo users whose demoExpiresAt has passed
UserSchema.index({ demoExpiresAt: 1 }, { expireAfterSeconds: 0 });

export const User = mongoose.model<IUser>('User', UserSchema);
