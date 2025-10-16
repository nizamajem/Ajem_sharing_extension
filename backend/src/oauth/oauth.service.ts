import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { randomBytes, randomUUID, createHash } from 'crypto';
import { Repository } from 'typeorm';
import { AuthService } from '../auth/auth.service';
import { AuditLogService } from '../common/audit/audit-log.service';
import { EncryptionService } from '../common/encryption/encryption.service';
import { UserEntity } from '../domain/entities/user.entity';
import { OAuthSessionEntity } from '../domain/entities/oauth-session.entity';
import { OAuthTokenEntity } from '../domain/entities/oauth-token.entity';
import { TokensService } from '../tokens/tokens.service';
import { CreateEphemeralTokenDto } from '../tokens/dto/create-ephemeral-token.dto';
import { OAuthStartDto } from './dto/oauth-start.dto';
import { OAuthCallbackDto } from './dto/oauth-callback.dto';
import { MockOAuthProviderService } from './services/mock-oauth-provider.service';

export interface OAuthCallbackResult {
  user: {
    id: string;
    email: string;
    name: string | null;
  };
  ephemeralToken: string;
  expiresIn: number;
  extensionRedirectUri: string | null;
}

@Injectable()
export class OAuthService {
  constructor(
    private readonly configService: ConfigService,
    private readonly authService: AuthService,
    private readonly encryptionService: EncryptionService,
    private readonly tokensService: TokensService,
    private readonly auditLogService: AuditLogService,
    private readonly mockProvider: MockOAuthProviderService,
    @InjectRepository(OAuthSessionEntity)
    private readonly sessionsRepository: Repository<OAuthSessionEntity>,
    @InjectRepository(OAuthTokenEntity)
    private readonly tokenRepository: Repository<OAuthTokenEntity>,
    @InjectRepository(UserEntity)
    private readonly usersRepository: Repository<UserEntity>,
  ) {}

  async start(dto: OAuthStartDto) {
    if (dto.provider !== 'mock') {
      throw new BadRequestException('Unsupported provider');
    }

    const state = dto.state ?? randomUUID();
    const codeVerifier = this.generateCodeVerifier();
    const codeChallenge = this.generateCodeChallenge(codeVerifier);
    const authorizationCode = randomUUID();
    const requestedScopes = dto.scope ? dto.scope.split(' ') : null;

    const session = this.sessionsRepository.create({
      state,
      codeVerifier,
      codeChallenge,
      provider: dto.provider,
      redirectUri: dto.redirectUri,
      requestedScopes,
      authorizationCode,
      extensionRedirectUri: dto.extensionRedirectUri ?? null,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000),
    });
    await this.sessionsRepository.save(session);

    const appConfig = this.configService.get('app');
    const baseUrl = appConfig?.baseUrl ?? 'http://localhost:3000';

    const authorizationUrl = `${baseUrl}/oauth/mock/authorize?state=${state}&redirect_uri=${encodeURIComponent(
      dto.redirectUri,
    )}`;

    await this.auditLogService.record('oauth.start', {
      metadata: { provider: dto.provider, redirectUri: dto.redirectUri },
    });

    return {
      authorizationUrl,
      codeVerifier,
      codeChallenge,
      state,
      pkceState: state,
    };
  }

  async handleCallback(
    dto: OAuthCallbackDto,
    ipAddress?: string | null,
  ): Promise<OAuthCallbackResult> {
    if (dto.error) {
      throw new BadRequestException(dto.error);
    }

    const session = await this.sessionsRepository.findOne({
      where: { state: dto.state },
    });
    if (!session) {
      throw new NotFoundException('OAuth session not found');
    }
    if (session.consumedAt) {
      throw new BadRequestException('OAuth session already consumed');
    }
    if (session.expiresAt.getTime() < Date.now()) {
      throw new UnauthorizedException('OAuth session expired');
    }
    if (dto.code !== session.authorizationCode) {
      throw new UnauthorizedException('Invalid authorization code');
    }

    session.consumedAt = new Date();
    await this.sessionsRepository.save(session);

    const tokenResponse = await this.mockProvider.exchangeCode(
      dto.code,
      session.codeVerifier,
    );

    let user = await this.usersRepository.findOne({
      where: {
        provider: tokenResponse.profile.provider,
        providerId: tokenResponse.profile.providerId,
      },
    });

    if (!user) {
      user = await this.usersRepository.findOne({
        where: { email: tokenResponse.profile.email },
      });
    }

    if (!user) {
      user = await this.authService.register(
        {
          email: tokenResponse.profile.email,
          name: tokenResponse.profile.name,
          provider: tokenResponse.profile.provider,
          providerId: tokenResponse.profile.providerId,
        },
        ipAddress,
      );
    } else {
      const shouldUpdate =
        user.provider !== tokenResponse.profile.provider ||
        user.providerId !== tokenResponse.profile.providerId ||
        (!user.name && tokenResponse.profile.name);
      if (shouldUpdate) {
        user.provider = tokenResponse.profile.provider;
        user.providerId = tokenResponse.profile.providerId;
        if (tokenResponse.profile.name) {
          user.name = tokenResponse.profile.name;
        }
        await this.usersRepository.save(user);
      }
    }

    let storedToken = await this.tokenRepository.findOne({
      where: { userId: user.id, provider: tokenResponse.profile.provider },
    });

    const encryptedRefresh = this.encryptionService.encrypt(
      tokenResponse.refreshToken,
    );

    if (!storedToken) {
      storedToken = this.tokenRepository.create({
        userId: user.id,
        provider: tokenResponse.profile.provider,
        encryptedRefreshToken: encryptedRefresh,
        scopes: tokenResponse.scopes,
      });
    } else {
      storedToken.encryptedRefreshToken = encryptedRefresh;
      storedToken.scopes = tokenResponse.scopes;
    }

    await this.tokenRepository.save(storedToken);

    await this.auditLogService.record('oauth.callback', {
      userId: user.id,
      metadata: {
        provider: tokenResponse.profile.provider,
        scopes: tokenResponse.scopes,
      },
      ipAddress,
    });

    const ephemeral = await this.tokensService.issueForUser(
      user.id,
      {} as CreateEphemeralTokenDto,
      ipAddress,
    );

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
      },
      ephemeralToken: ephemeral.ephemeralToken,
      expiresIn: ephemeral.expiresIn,
      extensionRedirectUri: session.extensionRedirectUri ?? null,
    };
  }

  async renderMockAuthorization(
    state: string,
    redirectUri?: string,
  ): Promise<string> {
    const session = await this.sessionsRepository.findOne({ where: { state } });
    if (!session) {
      throw new NotFoundException('OAuth session not found');
    }
    const target = redirectUri ?? session.redirectUri;
    const code = session.authorizationCode;
    const resolvedRedirect =
      target ?? `${this.configService.get('app.baseUrl')}/oauth/callback`;

    return `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Mock OAuth</title>
          <style>
            body { font-family: Arial, sans-serif; text-align: center; padding-top: 60px; }
            button { font-size: 18px; padding: 12px 24px; cursor: pointer; }
          </style>
        </head>
        <body>
          <h1>Mock OAuth Provider</h1>
          <p>Authorize access for demo user.</p>
          <p><strong>State:</strong> ${state}</p>
          <button onclick="complete()">Authorize Demo User</button>
          <script>
            function complete() {
              const target = '${resolvedRedirect}';
              const url = new URL(target, window.location.origin);
              url.searchParams.set('code', '${code}');
              url.searchParams.set('state', '${state}');
              window.location.href = url.toString();
            }
          </script>
        </body>
      </html>
    `;
  }

  private generateCodeVerifier(): string {
    return this.base64UrlEncode(randomBytes(32));
  }

  private generateCodeChallenge(codeVerifier: string): string {
    return this.base64UrlEncode(
      createHash('sha256').update(codeVerifier).digest(),
    );
  }

  private base64UrlEncode(buffer: Buffer): string {
    return buffer
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
  }
}
