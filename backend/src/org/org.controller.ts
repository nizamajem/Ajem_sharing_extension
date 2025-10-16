import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { OrgService, type MemberSummary, type OrganizationSummary } from './org.service';
import { CreateOrgDto } from './dto/create-org.dto';
import { CreateSeatsDto } from './dto/create-seats.dto';
import { CreateInviteDto } from './dto/create-invite.dto';
import { JoinOrgDto } from './dto/join-org.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { JwtPayload } from '../auth/strategies/jwt.strategy';
import type { OrganizationEntity } from '../domain/entities/organization.entity';
import type { SeatEntity } from '../domain/entities/seat.entity';
import type { OrgInviteEntity } from '../domain/entities/org-invite.entity';

@Controller('orgs')
@UseGuards(JwtAuthGuard)
export class OrgController {
  constructor(private readonly orgService: OrgService) {}

  @Get()
  listOrgs(@CurrentUser() user: JwtPayload): Promise<OrganizationSummary[]> {
    return this.orgService.listOrganizations(user.sub);
  }

  @Post()
  createOrg(
    @Body() dto: CreateOrgDto,
    @CurrentUser() user: JwtPayload,
  ): Promise<OrganizationEntity> {
    return this.orgService.createOrganization(user.sub, dto);
  }

  @Post(':orgId/seats')
  addSeats(
    @Param('orgId') orgId: string,
    @Body() dto: CreateSeatsDto,
    @CurrentUser() user: JwtPayload,
  ): Promise<SeatEntity[]> {
    return this.orgService.addSeats(orgId, dto, user.sub);
  }

  @Post(':orgId/invites')
  createInvite(
    @Param('orgId') orgId: string,
    @Body() dto: CreateInviteDto,
    @CurrentUser() user: JwtPayload,
  ): Promise<OrgInviteEntity> {
    return this.orgService.createInvite(orgId, dto, user.sub);
  }

  @Get(':orgId/members')
  listMembers(
    @Param('orgId') orgId: string,
    @CurrentUser() user: JwtPayload,
  ): Promise<MemberSummary[]> {
    return this.orgService.listMembers(orgId, user.sub);
  }

  @Post(':orgId/join')
  async join(
    @Param('orgId') orgId: string,
    @Body() dto: JoinOrgDto,
    @CurrentUser() user: JwtPayload,
  ) {
    const result = await this.orgService.joinWithInvite(orgId, user.sub, dto);
    return {
      seatId: result.seatId,
      waitlisted: result.waitlisted,
    };
  }
}
