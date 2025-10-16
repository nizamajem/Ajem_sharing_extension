import { registerAs } from '@nestjs/config';
import { ThrottlerModuleOptions } from '@nestjs/throttler';

export const throttlerConfig = registerAs<ThrottlerModuleOptions>(
  'throttler',
  () => ({
    throttlers: [
      {
        ttl: parseInt(process.env.RATE_LIMIT_TTL ?? '60', 10),
        limit: parseInt(process.env.RATE_LIMIT_LIMIT ?? '60', 10),
      },
    ],
  }),
);
