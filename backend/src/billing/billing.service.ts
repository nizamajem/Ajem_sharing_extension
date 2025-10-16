import {
  Injectable,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomUUID } from 'crypto';
import { ConfigService } from '@nestjs/config';
import { OrganizationEntity } from '../domain/entities/organization.entity';
import { SubscriptionEntity } from '../domain/entities/subscription.entity';
import { PaymentEntity } from '../domain/entities/payment.entity';
import { SeatEntity } from '../domain/entities/seat.entity';
import { AuditLogService } from '../common/audit/audit-log.service';
import { CreateCheckoutDto } from './dto/create-checkout.dto';

interface BillingPlan {
  price: number; // in minor units
  seats: number;
  label: string;
}

export interface BillingWebhookPayload {
  event: string;
  sessionId: string;
  amount?: number;
}

export interface CheckoutResponse {
  checkoutUrl: string;
  sessionId: string;
}

@Injectable()
export class BillingService {
  private readonly plans: Record<string, BillingPlan> = {
    trial: { price: 0, seats: 3, label: 'Trial' },
    starter: { price: 4900, seats: 3, label: 'Starter' },
    team: { price: 12900, seats: 10, label: 'Team' },
  };

  constructor(
    private readonly configService: ConfigService,
    private readonly auditLogService: AuditLogService,
    @InjectRepository(OrganizationEntity)
    private readonly orgRepository: Repository<OrganizationEntity>,
    @InjectRepository(SubscriptionEntity)
    private readonly subscriptionRepository: Repository<SubscriptionEntity>,
    @InjectRepository(PaymentEntity)
    private readonly paymentRepository: Repository<PaymentEntity>,
    @InjectRepository(SeatEntity)
    private readonly seatRepository: Repository<SeatEntity>,
  ) {}

  async createCheckout(
    dto: CreateCheckoutDto,
    actorId: string,
  ): Promise<CheckoutResponse> {
    const organization = await this.orgRepository.findOne({
      where: { id: dto.orgId },
    });
    if (!organization) {
      throw new NotFoundException('Organization not found');
    }
    if (organization.ownerId !== actorId) {
      throw new ForbiddenException('Only the owner can initiate checkout');
    }

    const plan = this.plans[dto.planId];
    if (!plan) {
      throw new BadRequestException('Unknown plan');
    }

    const subscription = await this.subscriptionRepository.findOne({
      where: { organizationId: dto.orgId },
    });
    if (!subscription) {
      throw new NotFoundException('Subscription not provisioned');
    }

    subscription.plan = dto.planId;
    subscription.seatsCount = plan.seats;
    subscription.status = 'pending';
    await this.subscriptionRepository.save(subscription);

    const sessionId = randomUUID();
    const amountDecimal = (plan.price / 100).toFixed(2);

    const payment = this.paymentRepository.create({
      organizationId: dto.orgId,
      providerSessionId: sessionId,
      amount: amountDecimal,
      providerResponse: {
        status: 'pending',
        sessionId,
        planId: dto.planId,
      },
    });
    await this.paymentRepository.save(payment);

    await this.auditLogService.record('billing.checkout.created', {
      organizationId: dto.orgId,
      userId: actorId,
      metadata: { planId: dto.planId, sessionId },
    });

    const baseUrl =
      this.configService.get<string>('app.baseUrl') ?? 'http://localhost:3000';
    const checkoutUrl = `${baseUrl}/billing/mock/checkout?sessionId=${sessionId}`;

    return { checkoutUrl, sessionId };
  }

  async markPaymentSucceeded(
    sessionId: string,
    amount?: number,
  ): Promise<void> {
    const payment = await this.paymentRepository.findOne({
      where: { providerSessionId: sessionId },
    });

    if (!payment) {
      throw new NotFoundException('Payment session not found');
    }

    const planId = payment.providerResponse?.planId as string | undefined;
    const plan = planId ? this.plans[planId] : null;

    payment.providerResponse = {
      ...(payment.providerResponse ?? {}),
      status: 'succeeded',
      completedAt: new Date().toISOString(),
      amount: amount ?? (plan ? plan.price / 100 : 0),
    };
    await this.paymentRepository.save(payment);

    const subscription = await this.subscriptionRepository.findOne({
      where: { organizationId: payment.organizationId },
    });
    if (!subscription) {
      throw new NotFoundException('Subscription not found for organization');
    }

    subscription.status = 'active';
    subscription.nextBillingDate = this.computeNextMonth();
    if (plan) {
      subscription.seatsCount = plan.seats;
    }
    await this.subscriptionRepository.save(subscription);

    if (plan) {
      await this.ensureSeatCapacity(payment.organizationId, plan.seats);
    }

    await this.auditLogService.record('billing.payment.succeeded', {
      organizationId: payment.organizationId,
      metadata: { sessionId, amount: amount ?? plan?.price ?? 0 },
    });
  }

  async handleWebhook(payload: BillingWebhookPayload): Promise<void> {
    if (payload.event === 'payment.succeeded') {
      await this.markPaymentSucceeded(payload.sessionId, payload.amount);
    } else {
      throw new BadRequestException('Unsupported webhook event');
    }
  }

  private computeNextMonth(): string {
    const date = new Date();
    date.setMonth(date.getMonth() + 1);
    return date.toISOString().slice(0, 10);
  }

  private async ensureSeatCapacity(orgId: string, desiredSeats: number) {
    const existingSeats = await this.seatRepository.count({
      where: { organizationId: orgId },
    });
    if (existingSeats >= desiredSeats) {
      return;
    }
    const seatsToCreate = desiredSeats - existingSeats;
    const newSeats = Array.from({ length: seatsToCreate }, () =>
      this.seatRepository.create({ organizationId: orgId }),
    );
    await this.seatRepository.save(newSeats);
  }
}
