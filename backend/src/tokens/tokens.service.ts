import {
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { Repository } from 'typeorm';
import { AuditLogService } from '../common/audit/audit-log.service';
import { EphemeralTokenEntity } from '../domain/entities/ephemeral-token.entity';
import { OrganizationEntity } from '../domain/entities/organization.entity';
import { SeatEntity } from '../domain/entities/seat.entity';
import { OrgMemberEntity } from '../domain/entities/org-member.entity';
import { CreateEphemeralTokenDto } from './dto/create-ephemeral-token.dto';
import { EphemeralTokenPayload } from './interfaces/ephemeral-token-payload.interface';
import { JwtService } from '@nestjs/jwt';

@Injectable()
export class TokensService {
  constructor(
    private readonly configService: ConfigService,
    private readonly auditLogService: AuditLogService,
    private readonly jwtService: JwtService,
    @InjectRepository(EphemeralTokenEntity)
    private readonly ephemeralRepository: Repository<EphemeralTokenEntity>,
    @InjectRepository(OrganizationEntity)
    private readonly organizationsRepository: Repository<OrganizationEntity>,
    @InjectRepository(SeatEntity)
    private readonly seatsRepository: Repository<SeatEntity>,
    @InjectRepository(OrgMemberEntity)
    private readonly membersRepository: Repository<OrgMemberEntity>,
  ) {}

  async issueForUser(
    userId: string,
    dto: CreateEphemeralTokenDto,
    ipAddress?: string | null,
  ) {
    const security = this.configService.get('security.ephemeralToken');
    if (!security) {
      throw new Error('Missing ephemeral token configuration');
    }

    const ttlSeconds = Math.min(security.ttlSeconds, 900);
    const expiresAt = new Date(Date.now() + ttlSeconds * 1000);
    const jti = randomUUID();

    let organizationId = dto.organizationId ?? null;
    let seatId = dto.seatId ?? null;

    if (seatId) {
      const seat = await this.seatsRepository.findOne({
        where: { id: seatId },
      });
      if (!seat || seat.assignedUserId !== userId) {
        throw new UnauthorizedException('Seat not assigned to user');
      }
      seatId = seat.id;
      organizationId = seat.organizationId;
    } else if (organizationId) {
      const org = await this.organizationsRepository.findOne({
        where: { id: organizationId },
        relations: ['owner'],
      });
      if (!org) {
        throw new NotFoundException('Organization not found');
      }
      if (org.ownerId !== userId) {
        const membership = await this.membersRepository.findOne({
          where: { organizationId, userId },
        });

        const assignedSeat = await this.seatsRepository.findOne({
          where: { organizationId, assignedUserId: userId },
        });

        const suspended = membership?.status === 'suspended';
        if (suspended || (!membership && !assignedSeat)) {
          throw new UnauthorizedException(
            'User not allowed to issue org token',
          );
        }
      }
    }

    const payload: Partial<EphemeralTokenPayload> = {
      sub: userId,
      orgId: organizationId ?? undefined,
      seatId: seatId ?? undefined,
      jti,
      aud: security.audience,
    };

    const jwt = await this.signPayload(
      payload as EphemeralTokenPayload,
      ttlSeconds,
    );

    const entity = this.ephemeralRepository.create({
      jti,
      userId,
      organizationId,
      seatId,
      expiresAt,
      issuedIp: ipAddress ?? null,
    });
    await this.ephemeralRepository.save(entity);

    await this.auditLogService.record('token.ephemeral.issued', {
      userId,
      organizationId: organizationId ?? undefined,
      metadata: {
        seatId,
        expiresAt: expiresAt.toISOString(),
        deviceLabel: dto.deviceLabel ?? null,
      },
      ipAddress,
    });

    return {
      ephemeralToken: jwt,
      expiresIn: ttlSeconds,
    };
  }

  async validatePayload(
    payload: EphemeralTokenPayload,
  ): Promise<EphemeralTokenEntity> {
    const token = await this.ephemeralRepository.findOne({
      where: { jti: payload.jti },
    });
    if (!token) {
      throw new UnauthorizedException('Token revoked');
    }
    if (token.revokedAt) {
      throw new UnauthorizedException('Token revoked');
    }
    if (token.expiresAt.getTime() < Date.now()) {
      throw new UnauthorizedException('Token expired');
    }
    return token;
  }

  async revokeBySeat(seatId: string, reason: string, actorId?: string) {
    const tokens = await this.ephemeralRepository.find({
      where: { seatId },
    });
    await this.revokeTokens(tokens, reason, actorId);
  }

  async revokeByUser(userId: string, reason: string, actorId?: string) {
    const tokens = await this.ephemeralRepository.find({
      where: { userId },
    });
    await this.revokeTokens(tokens, reason, actorId);
  }

  async revokeByJti(jti: string, reason: string, actorId?: string) {
    const token = await this.ephemeralRepository.findOne({ where: { jti } });
    if (!token) {
      return;
    }
    await this.revokeTokens([token], reason, actorId);
  }

  private async revokeTokens(
    tokens: EphemeralTokenEntity[],
    reason: string,
    actorId?: string,
  ) {
    const now = new Date();
    for (const token of tokens) {
      token.revokedAt = now;
      token.revocationReason = reason;
    }
    await this.ephemeralRepository.save(tokens);

    await Promise.all(
      tokens.map((token) =>
        this.auditLogService.record('token.ephemeral.revoked', {
          userId: token.userId,
          organizationId: token.organizationId ?? undefined,
          metadata: {
            seatId: token.seatId ?? null,
            reason,
            actorId: actorId ?? null,
          },
        }),
      ),
    );
  }

  private async signPayload(
    payload: EphemeralTokenPayload,
    ttlSeconds: number,
  ): Promise<string> {
    const security = this.configService.get('security.ephemeralToken');
    if (!security) {
      throw new Error('Missing ephemeral token configuration');
    }

    return this.jwtService.signAsync(
      {
        sub: payload.sub,
        orgId: payload.orgId,
        seatId: payload.seatId,
      },
      {
        secret: security.secret,
        audience: security.audience,
        expiresIn: `${ttlSeconds}s`,
        jwtid: payload.jti,
      },
    );
  }
}
