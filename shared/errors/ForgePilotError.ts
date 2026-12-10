import type { ApiErrorDetail } from '../types/domain.ts';

export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'DAG_CYCLE_DETECTED'
  | 'FORBIDDEN'
  | 'UNAUTHORIZED'
  | 'RATE_LIMITED'
  | 'INTERNAL_ERROR';

export class ForgePilotError extends Error {
  public readonly code: ErrorCode;
  public readonly statusCode: number;
  public readonly details?: ApiErrorDetail[];

  constructor(
    code: ErrorCode,
    message: string,
    statusCode: number,
    details?: ApiErrorDetail[],
  ) {
    super(message);
    this.name = 'ForgePilotError';
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
}

export function validationError(
  message: string,
  details?: ApiErrorDetail[],
): ForgePilotError {
  return new ForgePilotError('VALIDATION_ERROR', message, 400, details);
}

export function notFoundError(resource: string, id: string): ForgePilotError {
  return new ForgePilotError('NOT_FOUND', `${resource} '${id}' was not found.`, 404);
}

export function conflictError(message: string): ForgePilotError {
  return new ForgePilotError('CONFLICT', message, 409);
}

export function dagCycleError(message: string): ForgePilotError {
  return new ForgePilotError('DAG_CYCLE_DETECTED', message, 422);
}

export function forbiddenError(message: string): ForgePilotError {
  return new ForgePilotError('FORBIDDEN', message, 403);
}
