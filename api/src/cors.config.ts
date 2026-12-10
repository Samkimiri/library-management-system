import type { CorsOptions } from '@nestjs/common/interfaces/external/cors-options.interface';

export const DEFAULT_DEV_CORS_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
];

function normalizeOrigin(origin: string): string {
  return origin.trim().replace(/\/+$/, '');
}

/**
 * Parses a comma-separated `CORS_ORIGIN` string into normalized origin URLs.
 */
export function parseCorsOrigins(rawOrigins?: string): string[] {
  if (!rawOrigins) {
    return [];
  }

  return rawOrigins
    .split(',')
    .map(normalizeOrigin)
    .filter((origin) => origin.length > 0);
}

/**
 * Builds CORS options from `CORS_ORIGIN`. In production with no configured
 * origins, browser cross-origin requests are denied; in development, local
 * Vite origins are allowed by default.
 */
export function createCorsOptions(
  rawOrigins: string | undefined = process.env.CORS_ORIGIN,
  nodeEnv: string | undefined = process.env.NODE_ENV,
): CorsOptions {
  const configuredOrigins = parseCorsOrigins(rawOrigins);
  const allowedOrigins =
    configuredOrigins.length > 0
      ? configuredOrigins
      : nodeEnv === 'production'
        ? []
        : DEFAULT_DEV_CORS_ORIGINS;

  const allowedOriginSet = new Set(allowedOrigins);

  return {
    origin: (requestOrigin, callback) => {
      // Allow requests with no Origin header (e.g. curl, health checks, server-to-server)
      if (!requestOrigin) {
        callback(null, true);
        return;
      }

      const normalized = normalizeOrigin(requestOrigin);
      callback(null, allowedOriginSet.has(normalized));
    },
    methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    optionsSuccessStatus: 204,
  };
}
