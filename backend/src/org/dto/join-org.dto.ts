import { IsString } from 'class-validator';

export class JoinOrgDto {
  @IsString()
  inviteToken!: string;
}
