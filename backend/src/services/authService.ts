import bcrypt from 'bcryptjs';
import jwt, { type SignOptions } from 'jsonwebtoken';
import crypto from 'node:crypto';
import { User, type DietPreference, type IUser } from '../models/User.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';
import { normalizeAllergenList } from './safetyService.js';
import { getCityCenter } from './etaService.js';

export interface AuthTokenPayload {
  sub: string;
  isEvalUser: boolean;
}

export function signAuthToken(user: IUser, expiresIn?: string): string {
  const payload: AuthTokenPayload = {
    sub: String(user._id),
    isEvalUser: user.isEvalUser,
  };
  const options: SignOptions = {
    expiresIn: (expiresIn ?? (user.isEvalUser ? env.EVAL_TOKEN_EXPIRES_IN : env.JWT_EXPIRES_IN)) as SignOptions['expiresIn'],
  };
  return jwt.sign(payload, env.JWT_SECRET, options);
}

export function verifyAuthToken(token: string): AuthTokenPayload {
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as AuthTokenPayload;
    if (!decoded || typeof decoded.sub !== 'string') {
      throw new AppError(401, 'UNAUTHORIZED', 'Invalid authentication token.');
    }
    return decoded;
  } catch {
    throw new AppError(401, 'UNAUTHORIZED', 'Invalid or expired authentication token.');
  }
}

export function serializeUser(user: IUser) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email ?? null,
    isEvalUser: user.isEvalUser,
    profile: user.profile,
    createdAt: user.createdAt,
  };
}

export async function registerUser(input: {
  name: string;
  email: string;
  password: string;
  diet?: DietPreference;
  allergens?: string[];
  defaultBudget?: number;
  city?: string;
  address?: string;
  orderPreferences?: string[];
}) {
  const email = input.email.trim().toLowerCase();
  const existing = await User.findOne({ email });
  if (existing) {
    throw new AppError(409, 'CONFLICT', 'An account with this email already exists.');
  }

  const passwordHash = await bcrypt.hash(input.password, 10);
  const city = input.city?.trim() || 'Bengaluru';

  const user = await User.create({
    name: input.name.trim(),
    email,
    passwordHash,
    isEvalUser: false,
    profile: {
      diet: input.diet ?? 'veg',
      allergens: normalizeAllergenList(input.allergens),
      defaultBudget: input.defaultBudget ?? 500,
      city,
      address: input.address?.trim() || '',
      location: getCityCenter(city),
      orderPreferences: input.orderPreferences ?? [],
    },
  });

  const token = signAuthToken(user);
  return { token, user: serializeUser(user) };
}

export async function loginUser(emailRaw: string, password: string) {
  const email = emailRaw.trim().toLowerCase();
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user || !user.passwordHash) {
    throw new AppError(401, 'UNAUTHORIZED', 'Invalid email or password.');
  }

  const match = await bcrypt.compare(password, user.passwordHash);
  if (!match) {
    throw new AppError(401, 'UNAUTHORIZED', 'Invalid email or password.');
  }

  const token = signAuthToken(user);
  return { token, user: serializeUser(user) };
}

/**
 * Exact evaluation contract backing POST /api/eval/token.
 * Creates a fresh isolated user with the requested dietary/allergen/city/budget profile
 * and returns a signed JWT usable as Bearer token on both REST and /mcp endpoints.
 */
export async function createEvalUserAndToken(input: {
  diet: DietPreference;
  allergens?: string[];
  city: string;
  budget: number;
}): Promise<{ token: string; userId: string }> {
  const shortId = crypto.randomBytes(4).toString('hex');
  const city = input.city.trim();

  const user = await User.create({
    name: `Eval User ${shortId}`,
    isEvalUser: true,
    profile: {
      diet: input.diet,
      allergens: normalizeAllergenList(input.allergens),
      defaultBudget: input.budget,
      city,
      address: `${city} Test Delivery Address`,
      location: getCityCenter(city),
      orderPreferences: [],
    },
  });

  const token = signAuthToken(user, env.EVAL_TOKEN_EXPIRES_IN);
  return { token, userId: String(user._id) };
}

export async function updateUserProfile(
  user: IUser,
  patch: Partial<{
    name: string;
    diet: DietPreference;
    allergens: string[];
    defaultBudget: number;
    city: string;
    address: string;
    orderPreferences: string[];
  }>
) {
  if (patch.name !== undefined) user.name = patch.name.trim();
  if (patch.diet !== undefined) user.profile.diet = patch.diet;
  if (patch.allergens !== undefined) {
    user.profile.allergens = normalizeAllergenList(patch.allergens);
  }
  if (patch.defaultBudget !== undefined) user.profile.defaultBudget = patch.defaultBudget;
  if (patch.city !== undefined) {
    user.profile.city = patch.city.trim();
    user.profile.location = getCityCenter(patch.city);
  }
  if (patch.address !== undefined) user.profile.address = patch.address.trim();
  if (patch.orderPreferences !== undefined) {
    user.profile.orderPreferences = patch.orderPreferences.slice(0, 12);
  }
  await user.save();
  return serializeUser(user);
}
