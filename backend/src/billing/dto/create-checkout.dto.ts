import { IsNotEmpty, IsString, IsUUID } from 'class-validator';

export class CreateCheckoutDto {
  @IsUUID()
  orgId!: string;

  @IsString()
  @IsNotEmpty()
  planId!: string;
}
