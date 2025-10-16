import { Controller, Get } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Controller()
export class AppController {
  constructor(private readonly configService: ConfigService) {}

  @Get('health')
  getHealth() {
    return {
      status: 'ok',
      baseUrl: this.configService.get<string>('app.baseUrl'),
      timestamp: new Date().toISOString(),
    };
  }
}
