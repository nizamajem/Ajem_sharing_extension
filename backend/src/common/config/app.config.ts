import { registerAs } from '@nestjs/config';

export interface AppConfig {
  port: number;
  corsOrigins: string[];
  baseUrl: string;
}

export const appConfig = registerAs<AppConfig>('app', () => {
  const origins = process.env.CORS_ORIGINS?.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean) ?? ['http://localhost:3001', 'chrome-extension://*'];

  return {
    port: parseInt(process.env.PORT ?? '3000', 10),
    corsOrigins: origins,
    baseUrl:
      process.env.APP_BASE_URL ??
      `http://localhost:${process.env.PORT ?? '3000'}`,
  };
});
