import { IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';

export class BillingWebhookDto {
  @IsString()
  @IsNotEmpty()
  event!: string;

  @IsString()
  @IsNotEmpty()
  sessionId!: string;

  @IsOptional()
  @IsNumber()
  amount?: number;
}
