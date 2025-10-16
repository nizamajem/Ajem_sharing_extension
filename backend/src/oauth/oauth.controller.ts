import { Body, Controller, Get, Post, Query, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { OAuthService } from './oauth.service';
import { OAuthStartDto } from './dto/oauth-start.dto';
import { OAuthCallbackDto } from './dto/oauth-callback.dto';
import { extractRequestIp } from '../common/utils/request-ip.util';

@Controller('oauth')
export class OAuthController {
  constructor(private readonly oauthService: OAuthService) {}

  @Post('start')
  start(@Body() dto: OAuthStartDto, @Req() request: Request) {
    return this.oauthService.start(dto);
  }

  @Get('callback')
  async callback(
    @Query() query: OAuthCallbackDto,
    @Req() request: Request,
    @Res() res: Response,
  ) {
    const ip = extractRequestIp(request);
    const result = await this.oauthService.handleCallback(query, ip);

    if (result.extensionRedirectUri) {
      const message = JSON.stringify({
        type: 'ephemeral_token',
        token: result.ephemeralToken,
        expiresIn: result.expiresIn,
      });
      const targetOrigin = JSON.stringify(result.extensionRedirectUri);
      const html = `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>OAuth Complete</title>
    <script>
      (function () {
        if (window.opener && ${targetOrigin}) {
          window.opener.postMessage(${message}, ${targetOrigin});
        }
        setTimeout(function () { window.close(); }, 500);
      })();
    </script>
  </head>
  <body>
    <p>OAuth completed. You can close this window.</p>
  </body>
</html>`;
      res.type('html').send(html);
      return;
    }

    res.json(result);
  }

  @Get('mock/authorize')
  async mockAuthorize(
    @Query('state') state: string,
    @Req() request: Request,
    @Res() res: Response,
  ) {
    if (!state) {
      res.status(400).send('Missing state');
      return;
    }
    const redirectUri = request.query['redirect_uri'] as string | undefined;
    try {
      const html = await this.oauthService.renderMockAuthorization(
        state,
        redirectUri,
      );
      res.type('html').send(html);
    } catch (error: any) {
      res.status(400).send(error?.message ?? 'Unable to render mock provider');
    }
  }
}
