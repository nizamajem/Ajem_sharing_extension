import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CommonModule } from '../common/common.module';
import { SeatEntity } from '../domain/entities/seat.entity';
import { OrganizationEntity } from '../domain/entities/organization.entity';
import { OrgMemberEntity } from '../domain/entities/org-member.entity';
import { SeatAssignmentEntity } from '../domain/entities/seat-assignment.entity';
import { TokensModule } from '../tokens/tokens.module';
import { SeatService } from './seat.service';
import { SeatController } from './seat.controller';

@Module({
  imports: [
    CommonModule,
    TokensModule,
    TypeOrmModule.forFeature([
      SeatEntity,
      OrganizationEntity,
      OrgMemberEntity,
      SeatAssignmentEntity,
    ]),
  ],
  controllers: [SeatController],
  providers: [SeatService],
  exports: [SeatService],
})
export class SeatModule {}
