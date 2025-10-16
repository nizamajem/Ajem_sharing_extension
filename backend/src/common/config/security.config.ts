import { registerAs } from '@nestjs/config';

export interface JwtConfig {
  accessSecret: string;
  accessTtl: string;
  refreshSecret: string;
  refreshTtl: string;
}

export interface EphemeralTokenConfig {
  secret: string;
  ttlSeconds: number;
  audience: string;
}

export interface SecurityConfig {
  jwt: JwtConfig;
  ephemeralToken: EphemeralTokenConfig;
  encryptionKey: string;
}

const defaultKey = 'Y2hhbmdlLW1lLWJlZm9yZS1wcm9kLWtleS0zMg=='; // base64 for "change-me-before-prod-key-32"

export const securityConfig = registerAs<SecurityConfig>('security', () => ({
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET ?? 'dev-access-secret',
    accessTtl: process.env.JWT_ACCESS_TTL ?? '15m',
    refreshSecret: process.env.JWT_REFRESH_SECRET ?? 'dev-refresh-secret',
    refreshTtl: process.env.JWT_REFRESH_TTL ?? '7d',
  },
  ephemeralToken: {
    secret: process.env.EPHEMERAL_TOKEN_SECRET ?? 'dev-ephemeral-secret',
    ttlSeconds: parseInt(process.env.EPHEMERAL_TOKEN_TTL_SECONDS ?? '900', 10),
    audience: process.env.EPHEMERAL_TOKEN_AUDIENCE ?? 'browser-extension',
  },
  encryptionKey: process.env.ENCRYPTION_KEY ?? defaultKey,
}));
