import { DataSource, DataSourceOptions } from 'typeorm';
import { config } from 'dotenv';
import { databaseConfig } from '../common/config/database.config';

config({ path: '.env.local', override: true });
config({ path: '.env' });

const options = databaseConfig() as DataSourceOptions;

export default new DataSource({
  ...options,
  entities: ['dist/**/*.entity.js'],
  migrations: ['dist/database/migrations/*.js'],
});
