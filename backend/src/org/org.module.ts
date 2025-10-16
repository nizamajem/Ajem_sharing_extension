import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CommonModule } from '../common/common.module';
import { OrganizationEntity } from '../domain/entities/organization.entity';
import { UserEntity } from '../domain/entities/user.entity';
import { SeatEntity } from '../domain/entities/seat.entity';
import { OrgInviteEntity } from '../domain/entities/org-invite.entity';
import { OrgMemberEntity } from '../domain/entities/org-member.entity';
import { SeatAssignmentEntity } from '../domain/entities/seat-assignment.entity';
import { SubscriptionEntity } from '../domain/entities/subscription.entity';
import { OrgService } from './org.service';
import { OrgController } from './org.controller';

@Module({
  imports: [
    CommonModule,
    TypeOrmModule.forFeature([
      OrganizationEntity,
      UserEntity,
      SeatEntity,
      OrgInviteEntity,
      OrgMemberEntity,
      SeatAssignmentEntity,
      SubscriptionEntity,
    ]),
  ],
  controllers: [OrgController],
  providers: [OrgService],
  exports: [OrgService],
})
export class OrgModule {}
