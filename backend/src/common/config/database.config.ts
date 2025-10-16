import { registerAs } from '@nestjs/config';
import { DataSourceOptions } from 'typeorm';

export const databaseConfig = registerAs<DataSourceOptions>('database', () => {
  const sslMode = process.env.DB_SSL === 'true';

  return {
    type: 'postgres',
    host: process.env.DB_HOST ?? 'localhost',
    port: parseInt(process.env.DB_PORT ?? '5432', 10),
    username: process.env.DB_USERNAME ?? 'postgres',
    password: process.env.DB_PASSWORD ?? 'postgres',
    database: process.env.DB_NAME ?? 'shared_access',
    synchronize: false,
    logging: process.env.DB_LOGGING === 'true',
    migrationsRun: false,
    migrations: ['dist/database/migrations/*.js'],
    ssl: sslMode
      ? {
          rejectUnauthorized: false,
        }
      : false,
  };
});
