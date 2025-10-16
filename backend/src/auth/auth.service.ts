import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { UserEntity } from '../domain/entities/user.entity';
import { RegisterDto } from './dto/register.dto';
import { AuditLogService } from '../common/audit/audit-log.service';

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(UserEntity)
    private readonly usersRepository: Repository<UserEntity>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly auditLogService: AuditLogService,
  ) {}

  async register(
    dto: RegisterDto,
    ipAddress?: string | null,
  ): Promise<UserEntity> {
    const existing = await this.usersRepository.findOne({
      where: { email: dto.email },
    });
    if (existing) {
      return existing;
    }

    const user = this.usersRepository.create({
      email: dto.email,
      name: dto.name ?? null,
      provider: dto.provider ?? null,
      providerId: dto.providerId ?? null,
    });
    const saved = await this.usersRepository.save(user);

    await this.auditLogService.record('user.register', {
      userId: saved.id,
      metadata: { provider: dto.provider ?? 'dev' },
      ipAddress,
    });

    return saved;
  }

  async login(email: string, ipAddress?: string | null): Promise<AuthTokens> {
    const user = await this.usersRepository.findOne({ where: { email } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const tokens = await this.issueTokens(user);

    await this.auditLogService.record('user.login', {
      userId: user.id,
      metadata: { email },
      ipAddress,
    });

    return tokens;
  }

  async issueTokens(user: UserEntity): Promise<AuthTokens> {
    const jwtConfig = this.configService.get('security.jwt');
    if (!jwtConfig) {
      throw new Error('Missing JWT configuration');
    }

    const payload = { sub: user.id, email: user.email };
    const accessToken = await this.jwtService.signAsync(payload, {
      secret: jwtConfig.accessSecret,
      expiresIn: jwtConfig.accessTtl,
    });
    const refreshToken = await this.jwtService.signAsync(payload, {
      secret: jwtConfig.refreshSecret,
      expiresIn: jwtConfig.refreshTtl,
    });

    const expiresIn = this.parseExpiresIn(jwtConfig.accessTtl);

    return { accessToken, refreshToken, expiresIn };
  }

  async findById(id: string): Promise<UserEntity | null> {
    return this.usersRepository.findOne({ where: { id } });
  }

  private parseExpiresIn(ttl: string): number {
    const match = /^(\d+)([smhd])$/.exec(ttl);
    if (!match) {
      return 900;
    }
    const value = parseInt(match[1], 10);
    const unit = match[2];
    switch (unit) {
      case 's':
        return value;
      case 'm':
        return value * 60;
      case 'h':
        return value * 3600;
      case 'd':
        return value * 86400;
      default:
        return 900;
    }
  }
}
