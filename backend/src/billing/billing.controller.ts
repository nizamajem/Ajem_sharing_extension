import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { BillingService } from './billing.service';
import { CreateCheckoutDto } from './dto/create-checkout.dto';
import { MockConfirmDto } from './dto/mock-confirm.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { JwtPayload } from '../auth/strategies/jwt.strategy';

@Controller('billing')
export class BillingController {
  constructor(private readonly billingService: BillingService) {}

  @UseGuards(JwtAuthGuard)
  @Post('checkout')
  createCheckout(
    @Body() dto: CreateCheckoutDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.billingService.createCheckout(dto, user.sub);
  }

  @Post('mock/confirm')
  async mockConfirm(@Body() dto: MockConfirmDto) {
    await this.billingService.markPaymentSucceeded(dto.sessionId);
    return { status: 'ok' };
  }

  @Get('mock/checkout')
  async mockCheckout(
    @Query('sessionId') sessionId: string,
    @Res() res: Response,
  ) {
    if (!sessionId) {
      res.status(400).send('Missing sessionId');
      return;
    }

    const html = `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Mock Checkout</title>
    <style>
      body { font-family: Arial, sans-serif; text-align: center; padding-top: 60px; }
      button { font-size: 18px; padding: 12px 24px; cursor: pointer; }
    </style>
  </head>
  <body>
    <h1>Mock Payment Provider</h1>
    <p>Session: ${sessionId}</p>
    <form method="post" action="/billing/mock/confirm">
      <input type="hidden" name="sessionId" value="${sessionId}" />
      <button type="submit">Simulate Successful Payment</button>
    </form>
  </body>
</html>`;
    res.type('html').send(html);
  }
}
