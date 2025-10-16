import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull } from 'typeorm';
import { SeatEntity } from '../domain/entities/seat.entity';
import { OrganizationEntity } from '../domain/entities/organization.entity';
import { OrgMemberEntity } from '../domain/entities/org-member.entity';
import { SeatAssignmentEntity } from '../domain/entities/seat-assignment.entity';
import { TokensService } from '../tokens/tokens.service';
import { EphemeralTokenPayload } from '../tokens/interfaces/ephemeral-token-payload.interface';
import { RevokeSeatDto } from './dto/revoke-seat.dto';
import { AuditLogService } from '../common/audit/audit-log.service';
import { SeatStatus } from './enums/seat-status.enum';

interface SeatRequestResult {
  seatId: string | null;
  waitlisted: boolean;
  seatStatus: SeatStatus | null;
  ephemeralToken?: string;
  expiresIn?: number;
}

@Injectable()
export class SeatService {
  constructor(
    @InjectRepository(SeatEntity)
    private readonly seatRepository: Repository<SeatEntity>,
    @InjectRepository(OrganizationEntity)
    private readonly orgRepository: Repository<OrganizationEntity>,
    @InjectRepository(OrgMemberEntity)
    private readonly memberRepository: Repository<OrgMemberEntity>,
    @InjectRepository(SeatAssignmentEntity)
    private readonly assignmentRepository: Repository<SeatAssignmentEntity>,
    private readonly tokensService: TokensService,
    private readonly auditLogService: AuditLogService,
  ) {}

  async requestSeat(
    orgId: string,
    payload: EphemeralTokenPayload,
  ): Promise<SeatRequestResult> {
    const organization = await this.orgRepository.findOne({
      where: { id: orgId },
    });
    if (!organization) {
      throw new NotFoundException('Organization not found');
    }

    let membership = await this.memberRepository.findOne({
      where: { organizationId: orgId, userId: payload.sub },
    });
    if (!membership) {
      membership = this.memberRepository.create({
        organizationId: orgId,
        userId: payload.sub,
        role: 'member',
        status: 'pending',
      });
    }

    const existingSeat = await this.seatRepository.findOne({
      where: { organizationId: orgId, assignedUserId: payload.sub },
      order: { updatedAt: 'DESC' },
    });

    if (existingSeat && existingSeat.status === SeatStatus.SUSPENDED) {
      membership.status = 'suspended';
      await this.memberRepository.save(membership);
      return {
        seatId: existingSeat.id,
        waitlisted: true,
        seatStatus: existingSeat.status,
      };
    }

    if (existingSeat && existingSeat.status === SeatStatus.ASSIGNED) {
      membership.status = 'active';
      await this.memberRepository.save(membership);
      await this.tokensService.revokeByJti(
        payload.jti,
        'seat-token-refresh',
        payload.sub,
      );
      const token = await this.tokensService.issueForUser(
        payload.sub,
        { seatId: existingSeat.id },
        null,
      );
      return {
        seatId: existingSeat.id,
        waitlisted: false,
        seatStatus: existingSeat.status,
        ephemeralToken: token.ephemeralToken,
        expiresIn: token.expiresIn,
      };
    }

    const availableSeat = await this.seatRepository.findOne({
      where: { organizationId: orgId, status: SeatStatus.AVAILABLE },
      order: { createdAt: 'ASC' },
    });

    if (!availableSeat) {
      membership.status = 'waitlisted';
      await this.memberRepository.save(membership);
      return { seatId: null, waitlisted: true, seatStatus: null };
    }

    availableSeat.status = SeatStatus.ASSIGNED;
    availableSeat.assignedUserId = payload.sub;
    await this.seatRepository.save(availableSeat);

    const assignment = this.assignmentRepository.create({
      seatId: availableSeat.id,
      userId: payload.sub,
    });
    await this.assignmentRepository.save(assignment);

    membership.status = 'active';
    await this.memberRepository.save(membership);

    await this.tokensService.revokeByJti(
      payload.jti,
      'seat-issued',
      payload.sub,
    );
    const token = await this.tokensService.issueForUser(
      payload.sub,
      { seatId: availableSeat.id },
      null,
    );

    await this.auditLogService.record('seat.assigned', {
      organizationId: orgId,
      userId: payload.sub,
      metadata: { seatId: availableSeat.id },
    });

    return {
      seatId: availableSeat.id,
      waitlisted: false,
      seatStatus: availableSeat.status,
      ephemeralToken: token.ephemeralToken,
      expiresIn: token.expiresIn,
    };
  }

  async revokeSeat(
    orgId: string,
    seatId: string,
    dto: RevokeSeatDto,
    actorId: string,
  ) {
    const organization = await this.orgRepository.findOne({
      where: { id: orgId },
    });
    if (!organization) {
      throw new NotFoundException('Organization not found');
    }
    if (organization.ownerId !== actorId) {
      throw new ForbiddenException('Only the owner can revoke seats');
    }

    const seat = await this.seatRepository.findOne({
      where: { id: seatId, organizationId: orgId },
    });
    if (!seat) {
      throw new NotFoundException('Seat not found');
    }

    const previousAssignment = await this.assignmentRepository.findOne({
      where: { seatId: seat.id, revokedAt: IsNull() },
      order: { createdAt: 'DESC' },
    });

    if (previousAssignment) {
      previousAssignment.revokedAt = new Date();
      previousAssignment.revokeReason = dto.reason ?? 'revoked';
      await this.assignmentRepository.save(previousAssignment);
    }

    if (seat.assignedUserId) {
      const membership = await this.memberRepository.findOne({
        where: { organizationId: orgId, userId: seat.assignedUserId },
      });
      if (membership) {
        membership.status = 'pending';
        await this.memberRepository.save(membership);
      }

      await this.tokensService.revokeBySeat(
        seat.id,
        dto.reason ?? 'revoked',
        actorId,
      );
    }

    seat.assignedUserId = null;
    seat.status = SeatStatus.AVAILABLE;
    await this.seatRepository.save(seat);

    await this.auditLogService.record('seat.revoked', {
      organizationId: orgId,
      userId: actorId,
      metadata: { seatId, reason: dto.reason ?? 'revoked' },
    });

    return seat;
  }

  async listServices(orgId: string, payload: EphemeralTokenPayload) {
    const membership = await this.memberRepository.findOne({
      where: { organizationId: orgId, userId: payload.sub },
    });
    if (!membership) {
      throw new NotFoundException('Membership not found for organization');
    }

    const seat = await this.seatRepository.findOne({
      where: { organizationId: orgId, assignedUserId: payload.sub },
    });

    return {
      services: [
        {
          id: 'mock-suite',
          name: 'Mock Productivity Suite',
          status: seat ? 'active' : 'pending',
          seatId: seat?.id ?? null,
        },
      ],
    };
  }
}
