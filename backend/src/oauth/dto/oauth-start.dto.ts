import { IsIn, IsOptional, IsString, IsUrl } from 'class-validator';

export class OAuthStartDto {
  @IsString()
  @IsIn(['mock'])
  provider!: string;

  @IsUrl({
    require_tld: false,
  })
  redirectUri!: string;

  @IsOptional()
  @IsString()
  state?: string;

  @IsOptional()
  @IsString()
  scope?: string;

  @IsOptional()
  @IsString()
  extensionRedirectUri?: string;
}
