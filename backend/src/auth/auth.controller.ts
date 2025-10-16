import { Body, Controller, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { AuthService } from './auth.service';
import type { AuthTokens } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { extractRequestIp } from '../common/utils/request-ip.util';
import type { UserEntity } from '../domain/entities/user.entity';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  async register(
    @Body() dto: RegisterDto,
    @Req() request: Request,
  ): Promise<{ user: UserEntity }> {
    const ip = extractRequestIp(request);
    const user = await this.authService.register(dto, ip);
    return { user };
  }

  @Post('login')
  async login(
    @Body() dto: LoginDto,
    @Req() request: Request,
  ): Promise<AuthTokens> {
    const ip = extractRequestIp(request);
    const tokens = await this.authService.login(dto.email, ip);
    return tokens;
  }
}
