import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { appConfig } from './common/config/app.config';
import { databaseConfig } from './common/config/database.config';
import { securityConfig } from './common/config/security.config';
import { throttlerConfig } from './common/config/throttler.config';
import { AuthModule } from './auth/auth.module';
import { OAuthModule } from './oauth/oauth.module';
import { OrgModule } from './org/org.module';
import { SeatModule } from './seat/seat.module';
import { BillingModule } from './billing/billing.module';
import { WebhookModule } from './webhook/webhook.module';
import { CommonModule } from './common/common.module';
import { TokensModule } from './tokens/tokens.module';
import { AppController } from './app.controller';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.local', '.env'],
      load: [appConfig, databaseConfig, securityConfig, throttlerConfig],
    }),
    ThrottlerModule.forRootAsync({
      useFactory: (config: ConfigService) => config.getOrThrow('throttler'),
      inject: [ConfigService],
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        ...config.getOrThrow('database'),
        autoLoadEntities: true,
      }),
    }),
    CommonModule,
    AuthModule,
    TokensModule,
    OAuthModule,
    OrgModule,
    SeatModule,
    BillingModule,
    WebhookModule,
  ],
  controllers: [AppController],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
