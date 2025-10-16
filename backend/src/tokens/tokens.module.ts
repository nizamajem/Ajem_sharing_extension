import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CommonModule } from '../common/common.module';
import { EphemeralTokenEntity } from '../domain/entities/ephemeral-token.entity';
import { OrganizationEntity } from '../domain/entities/organization.entity';
import { OrgMemberEntity } from '../domain/entities/org-member.entity';
import { SeatEntity } from '../domain/entities/seat.entity';
import { TokensController } from './tokens.controller';
import { TokensService } from './tokens.service';
import { EphemeralAuthGuard } from './guards/ephemeral-auth.guard';

@Module({
  imports: [
    ConfigModule,
    JwtModule.register({}),
    CommonModule,
    TypeOrmModule.forFeature([
      EphemeralTokenEntity,
      OrganizationEntity,
      SeatEntity,
      OrgMemberEntity,
    ]),
  ],
  controllers: [TokensController],
  providers: [TokensService, EphemeralAuthGuard],
  exports: [TokensService, EphemeralAuthGuard, JwtModule],
})
export class TokensModule {}
