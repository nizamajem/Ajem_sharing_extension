import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { SeatService } from './seat.service';
import { EphemeralAuthGuard } from '../tokens/guards/ephemeral-auth.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { JwtPayload } from '../auth/strategies/jwt.strategy';
import { RevokeSeatDto } from './dto/revoke-seat.dto';
import type { SeatEntity } from '../domain/entities/seat.entity';
import type { EphemeralTokenPayload } from '../tokens/interfaces/ephemeral-token-payload.interface';

@Controller('orgs/:orgId')
export class SeatController {
  constructor(private readonly seatService: SeatService) {}

  @UseGuards(EphemeralAuthGuard)
  @Post('seat/request')
  async requestSeat(@Param('orgId') orgId: string, @Req() request: Request) {
    const payload = (request as any).ephemeral as EphemeralTokenPayload;
    const result = await this.seatService.requestSeat(orgId, payload);
    return {
      seatId: result.seatId,
      waitlisted: result.waitlisted,
      seatStatus: result.seatStatus,
      ephemeralToken: result.ephemeralToken,
      expiresIn: result.expiresIn,
    };
  }

  @UseGuards(JwtAuthGuard)
  @Post('seats/:seatId/revoke')
  revokeSeat(
    @Param('orgId') orgId: string,
    @Param('seatId') seatId: string,
    @Body() dto: RevokeSeatDto,
    @CurrentUser() user: JwtPayload,
  ): Promise<SeatEntity> {
    return this.seatService.revokeSeat(orgId, seatId, dto, user.sub);
  }

  @UseGuards(EphemeralAuthGuard)
  @Get('seat/services')
  listServices(@Param('orgId') orgId: string, @Req() request: Request) {
    const payload = (request as any).ephemeral as EphemeralTokenPayload;
    return this.seatService.listServices(orgId, payload);
  }
}
