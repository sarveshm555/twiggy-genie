export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'DIETARY_VIOLATION'
  | 'ALLERGEN_VIOLATION'
  | 'ALLERGEN_INFO_MISSING'
  | 'RESTAURANT_CLOSED'
  | 'DISH_UNAVAILABLE'
  | 'CROSS_RESTAURANT_CART'
  | 'EMPTY_CART'
  | 'INVALID_CONFIRMATION'
  | 'CONFIRMATION_EXPIRED'
  | 'CONFIRMATION_USED'
  | 'CART_MODIFIED'
  | 'HIGH_VALUE_CONFIRMATION_REQUIRED'
  | 'CANCELLATION_NOT_ALLOWED'
  | 'DATASET_NOT_LOADED'
  | 'AI_NOT_CONFIGURED'
  | 'INTERNAL_ERROR';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: ErrorCode;
  public readonly details?: Record<string, unknown>;

  constructor(
    statusCode: number,
    code: ErrorCode,
    message: string,
    details?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

export function isAppError(err: unknown): err is AppError {
  return err instanceof AppError;
}
