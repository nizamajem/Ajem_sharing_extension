import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { JwtPayload } from '../auth/strategies/jwt.strategy';
import { TokensService } from './tokens.service';
import { CreateEphemeralTokenDto } from './dto/create-ephemeral-token.dto';
import { extractRequestIp } from '../common/utils/request-ip.util';

@Controller('tokens')
export class TokensController {
  constructor(private readonly tokensService: TokensService) {}

  @UseGuards(JwtAuthGuard)
  @Post('ephemeral')
  createEphemeralToken(
    @CurrentUser() user: JwtPayload,
    @Body() dto: CreateEphemeralTokenDto,
    @Req() request: Request,
  ): Promise<{ ephemeralToken: string; expiresIn: number }> {
    const ip = extractRequestIp(request);
    return this.tokensService.issueForUser(user.sub, dto, ip);
  }
}
