import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import { TokensService } from '../tokens.service';
import { EphemeralTokenPayload } from '../interfaces/ephemeral-token-payload.interface';

@Injectable()
export class EphemeralAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly tokensService: TokensService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const token = this.extractBearer(request);
    if (!token) {
      throw new UnauthorizedException('Ephemeral token required');
    }

    const security = this.configService.get('security.ephemeralToken');
    if (!security) {
      throw new UnauthorizedException('Ephemeral token configuration missing');
    }

    let payload: EphemeralTokenPayload;
    try {
      payload = this.jwtService.verify<EphemeralTokenPayload>(token, {
        secret: security.secret,
        audience: security.audience,
      });
    } catch (error) {
      throw new UnauthorizedException('Invalid ephemeral token');
    }

    await this.tokensService.validatePayload(payload);
    (request as any).ephemeral = payload;

    return true;
  }

  private extractBearer(request: Request): string | null {
    const authHeader =
      request.headers.authorization ?? request.headers.Authorization;
    if (!authHeader || typeof authHeader !== 'string') {
      return null;
    }
    const [scheme, value] = authHeader.split(' ');
    if (scheme !== 'Bearer' || !value) {
      return null;
    }
    return value;
  }
}
