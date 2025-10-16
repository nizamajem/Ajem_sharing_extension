import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomUUID } from 'crypto';
import { OrganizationEntity } from '../domain/entities/organization.entity';
import { UserEntity } from '../domain/entities/user.entity';
import { SeatEntity } from '../domain/entities/seat.entity';
import { OrgInviteEntity } from '../domain/entities/org-invite.entity';
import { OrgMemberEntity } from '../domain/entities/org-member.entity';
import { SeatAssignmentEntity } from '../domain/entities/seat-assignment.entity';
import { SubscriptionEntity } from '../domain/entities/subscription.entity';
import { CreateOrgDto } from './dto/create-org.dto';
import { CreateSeatsDto } from './dto/create-seats.dto';
import { CreateInviteDto } from './dto/create-invite.dto';
import { JoinOrgDto } from './dto/join-org.dto';
import { AuditLogService } from '../common/audit/audit-log.service';
import { SeatStatus } from '../seat/enums/seat-status.enum';

interface JoinResult {
  seatId: string | null;
  waitlisted: boolean;
}

export interface OrganizationSummary {
  id: string;
  name: string;
  createdAt: string;
  subscription: {
    plan: string;
    seatsCount: number;
    status: string;
    nextBillingDate: string | null;
  } | null;
  seatStats: {
    total: number;
    assigned: number;
    available: number;
    suspended: number;
  };
  memberStats: {
    total: number;
    active: number;
    pending: number;
    waitlisted: number;
    suspended: number;
  };
}

export interface MemberSummary {
  id: string;
  userId: string;
  email: string;
  name: string | null;
  role: string;
  status: string;
  joinedAt: string;
}

@Injectable()
export class OrgService {
  constructor(
    @InjectRepository(OrganizationEntity)
    private readonly orgRepository: Repository<OrganizationEntity>,
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
    @InjectRepository(SeatEntity)
    private readonly seatRepository: Repository<SeatEntity>,
    @InjectRepository(OrgInviteEntity)
    private readonly inviteRepository: Repository<OrgInviteEntity>,
    @InjectRepository(OrgMemberEntity)
    private readonly memberRepository: Repository<OrgMemberEntity>,
    @InjectRepository(SeatAssignmentEntity)
    private readonly assignmentRepository: Repository<SeatAssignmentEntity>,
    @InjectRepository(SubscriptionEntity)
    private readonly subscriptionRepository: Repository<SubscriptionEntity>,
    private readonly auditLogService: AuditLogService,
  ) {}

  async createOrganization(
    ownerId: string,
    dto: CreateOrgDto,
  ): Promise<OrganizationEntity> {
    const owner = await this.userRepository.findOne({ where: { id: ownerId } });
    if (!owner) {
      throw new NotFoundException('Owner user not found');
    }

    const organization = this.orgRepository.create({
      name: dto.name,
      ownerId: owner.id,
    });
    const savedOrg = await this.orgRepository.save(organization);

    const member = this.memberRepository.create({
      organizationId: savedOrg.id,
      userId: owner.id,
      role: 'owner',
      status: 'active',
    });
    await this.memberRepository.save(member);

    const subscription = this.subscriptionRepository.create({
      organizationId: savedOrg.id,
      plan: 'trial',
      seatsCount: 0,
      status: 'active',
    });
    await this.subscriptionRepository.save(subscription);

    await this.auditLogService.record('org.create', {
      organizationId: savedOrg.id,
      userId: owner.id,
      metadata: { name: dto.name },
    });

    return savedOrg;
  }

  async addSeats(
    orgId: string,
    dto: CreateSeatsDto,
    actorId: string,
  ): Promise<SeatEntity[]> {
    const organization = await this.orgRepository.findOne({
      where: { id: orgId },
    });
    if (!organization) {
      throw new NotFoundException('Organization not found');
    }
    if (organization.ownerId !== actorId) {
      throw new ForbiddenException('Only the owner can add seats');
    }

    const seats = Array.from({ length: dto.num }, () =>
      this.seatRepository.create({
        organizationId: orgId,
        status: SeatStatus.AVAILABLE,
      }),
    );
    const saved = await this.seatRepository.save(seats);

    await this.subscriptionRepository.increment(
      { organizationId: orgId },
      'seatsCount',
      dto.num,
    );

    await this.auditLogService.record('seat.create', {
      organizationId: orgId,
      userId: actorId,
      metadata: { count: dto.num },
    });

    return saved;
  }

  async createInvite(
    orgId: string,
    dto: CreateInviteDto,
    actorId: string,
  ): Promise<OrgInviteEntity> {
    const organization = await this.orgRepository.findOne({
      where: { id: orgId },
    });
    if (!organization) {
      throw new NotFoundException('Organization not found');
    }
    if (organization.ownerId !== actorId) {
      throw new ForbiddenException('Only the owner can invite members');
    }

    const token = randomUUID();
    const invite = this.inviteRepository.create({
      organizationId: orgId,
      email: dto.email ?? null,
      token,
      expiresAt: dto.expiresInSeconds
        ? new Date(Date.now() + dto.expiresInSeconds * 1000)
        : null,
    });

    const saved = await this.inviteRepository.save(invite);

    await this.auditLogService.record('org.invite.create', {
      organizationId: orgId,
      userId: actorId,
      metadata: { inviteId: saved.id, email: saved.email },
    });

    return saved;
  }

  async joinWithInvite(
    orgId: string,
    userId: string,
    dto: JoinOrgDto,
  ): Promise<JoinResult> {
    const organization = await this.orgRepository.findOne({
      where: { id: orgId },
    });
    if (!organization) {
      throw new NotFoundException('Organization not found');
    }

    const invite = await this.inviteRepository.findOne({
      where: { organizationId: orgId, token: dto.inviteToken },
    });
    if (!invite) {
      throw new NotFoundException('Invite not found');
    }
    if (
      invite.redeemedAt &&
      invite.redeemedByUserId &&
      invite.redeemedByUserId !== userId
    ) {
      throw new BadRequestException('Invite already used');
    }
    if (invite.expiresAt && invite.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException('Invite expired');
    }

    let membership = await this.memberRepository.findOne({
      where: { organizationId: orgId, userId },
    });
    if (!membership) {
      membership = this.memberRepository.create({
        organizationId: orgId,
        userId,
        status: 'pending',
        role: 'member',
      });
    }

    const availableSeat = await this.seatRepository.findOne({
      where: { organizationId: orgId, status: SeatStatus.AVAILABLE },
      order: { createdAt: 'ASC' },
    });

    let assignedSeatId: string | null = null;

    if (availableSeat) {
      availableSeat.status = SeatStatus.ASSIGNED;
      availableSeat.assignedUserId = userId;
      await this.seatRepository.save(availableSeat);

      const assignment = this.assignmentRepository.create({
        seatId: availableSeat.id,
        userId,
        revokeReason: null,
        revokedAt: null,
      });
      await this.assignmentRepository.save(assignment);

      membership.status = 'active';
      assignedSeatId = availableSeat.id;
    } else {
      membership.status = 'waitlisted';
    }

    await this.memberRepository.save(membership);

    invite.redeemedAt = new Date();
    invite.redeemedByUserId = userId;
    await this.inviteRepository.save(invite);

    await this.auditLogService.record('org.join', {
      organizationId: orgId,
      userId,
      metadata: { seatId: assignedSeatId, waitlisted: !assignedSeatId },
    });

    return { seatId: assignedSeatId, waitlisted: !assignedSeatId };
  }

  async listOrganizations(actorId: string): Promise<OrganizationSummary[]> {
    const organizations = await this.orgRepository.find({
      where: { ownerId: actorId },
      relations: ['subscriptions', 'seats', 'members'],
      order: { createdAt: 'DESC' },
    });

    return organizations.map((organization) => {
      const subscriptions = [...(organization.subscriptions ?? [])].sort(
        (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
      );
      const subscription = subscriptions[0] ?? null;

      const seats = organization.seats ?? [];
      const seatStats = seats.reduce(
        (stats, seat) => {
          stats.total += 1;
          switch (seat.status) {
            case SeatStatus.ASSIGNED:
              stats.assigned += 1;
              break;
            case SeatStatus.SUSPENDED:
              stats.suspended += 1;
              break;
            default:
              stats.available += 1;
              break;
          }
          return stats;
        },
        { total: 0, assigned: 0, available: 0, suspended: 0 },
      );

      const members = organization.members ?? [];
      const memberStats = members.reduce(
        (stats, member) => {
          stats.total += 1;
          switch (member.status) {
            case 'active':
              stats.active += 1;
              break;
            case 'waitlisted':
              stats.waitlisted += 1;
              break;
            case 'suspended':
              stats.suspended += 1;
              break;
            default:
              stats.pending += 1;
              break;
          }
          return stats;
        },
        { total: 0, active: 0, pending: 0, waitlisted: 0, suspended: 0 },
      );

      return {
        id: organization.id,
        name: organization.name,
        createdAt: organization.createdAt.toISOString(),
        subscription: subscription
          ? {
              plan: subscription.plan,
              seatsCount: subscription.seatsCount,
              status: subscription.status,
              nextBillingDate: subscription.nextBillingDate,
            }
          : null,
        seatStats,
        memberStats,
      };
    });
  }

  async listMembers(orgId: string, actorId: string): Promise<MemberSummary[]> {
    const organization = await this.orgRepository.findOne({
      where: { id: orgId },
    });
    if (!organization) {
      throw new NotFoundException('Organization not found');
    }
    if (organization.ownerId !== actorId) {
      throw new ForbiddenException('Only the owner can view members');
    }

    const members = await this.memberRepository.find({
      where: { organizationId: orgId },
      relations: ['user'],
      order: { createdAt: 'ASC' },
    });

    return members.map((member) => ({
      id: member.id,
      userId: member.userId,
      email: member.user?.email ?? 'unknown',
      name: member.user?.name ?? null,
      role: member.role,
      status: member.status,
      joinedAt: member.createdAt.toISOString(),
    }));
  }
}
