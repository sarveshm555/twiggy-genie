import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const EnvSchema = z.object({
  PORT: z.coerce.number().int().positive().default(5000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  FRONTEND_ORIGIN: z.string().default('http://localhost:5173'),
  MONGODB_URI: z.string().default(''),
  JWT_SECRET: z.string().min(16).default('dev-only-change-this-secret-before-production-32'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  EVAL_TOKEN_EXPIRES_IN: z.string().default('2h'),
  DEMO_TOKEN_EXPIRES_IN: z.string().default('2h'),
  DEMO_SESSION_TTL_SECONDS: z.coerce.number().int().positive().default(7200),
  GEMINI_API_KEY: z.string().default(''),
  GEMINI_MODEL: z.string().default('gemini-3.5-flash-lite'),
  CURRENCY: z.literal('INR').default('INR'),
  DELIVERY_FEE_FLAT: z.coerce.number().nonnegative().default(35),
  FREE_DELIVERY_THRESHOLD: z.coerce.number().nonnegative().default(499),
  GST_RATE: z.coerce.number().min(0).max(0.3).default(0.05),
  HIGH_VALUE_ORDER_THRESHOLD: z.coerce.number().positive().default(2000),
  CONFIRMATION_TTL_SECONDS: z.coerce.number().int().positive().default(300),
  EVAL_BASE_URL: z.string().default('http://localhost:5000'),
});

export type AppEnv = z.infer<typeof EnvSchema>;

const parsed = EnvSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env: AppEnv = parsed.data;

if (env.NODE_ENV === 'production' && env.JWT_SECRET.startsWith('dev-only-')) {
  throw new Error('JWT_SECRET must be set to a strong unique value in production.');
}
