import { IsNotEmpty, IsString } from 'class-validator';

export class MockConfirmDto {
  @IsString()
  @IsNotEmpty()
  sessionId!: string;
}
