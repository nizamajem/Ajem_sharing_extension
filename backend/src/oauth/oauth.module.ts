import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { CommonModule } from '../common/common.module';
import { UserEntity } from '../domain/entities/user.entity';
import { OAuthSessionEntity } from '../domain/entities/oauth-session.entity';
import { OAuthTokenEntity } from '../domain/entities/oauth-token.entity';
import { TokensModule } from '../tokens/tokens.module';
import { OAuthController } from './oauth.controller';
import { OAuthService } from './oauth.service';
import { MockOAuthProviderService } from './services/mock-oauth-provider.service';

@Module({
  imports: [
    ConfigModule,
    CommonModule,
    AuthModule,
    TokensModule,
    TypeOrmModule.forFeature([
      OAuthSessionEntity,
      OAuthTokenEntity,
      UserEntity,
    ]),
  ],
  controllers: [OAuthController],
  providers: [OAuthService, MockOAuthProviderService],
})
export class OAuthModule {}
