import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class CreateEphemeralTokenDto {
  @IsOptional()
  @IsUUID()
  organizationId?: string;

  @IsOptional()
  @IsUUID()
  seatId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  deviceLabel?: string;
}
