import { Body, Controller, Post } from '@nestjs/common';
import { BillingService } from '../billing/billing.service';
import { BillingWebhookDto } from './dto/billing-webhook.dto';

@Controller('webhook')
export class WebhookController {
  constructor(private readonly billingService: BillingService) {}

  @Post('billing')
  async handleBilling(@Body() dto: BillingWebhookDto) {
    await this.billingService.handleWebhook(dto);
    return { received: true };
  }
}
