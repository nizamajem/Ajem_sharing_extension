import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CommonModule } from '../common/common.module';
import { OrganizationEntity } from '../domain/entities/organization.entity';
import { SubscriptionEntity } from '../domain/entities/subscription.entity';
import { PaymentEntity } from '../domain/entities/payment.entity';
import { SeatEntity } from '../domain/entities/seat.entity';
import { BillingService } from './billing.service';
import { BillingController } from './billing.controller';

@Module({
  imports: [
    ConfigModule,
    CommonModule,
    TypeOrmModule.forFeature([
      OrganizationEntity,
      SubscriptionEntity,
      PaymentEntity,
      SeatEntity,
    ]),
  ],
  controllers: [BillingController],
  providers: [BillingService],
  exports: [BillingService],
})
export class BillingModule {}
