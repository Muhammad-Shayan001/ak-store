export interface RateLimitResult {
  available: boolean;
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): Promise<RateLimitResult>;

export function getClientIp(request: Request): string;
