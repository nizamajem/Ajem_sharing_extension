import { IsOptional, IsString, MaxLength } from 'class-validator';

export class RevokeSeatDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  reason?: string;
}
