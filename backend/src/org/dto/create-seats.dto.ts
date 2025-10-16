import { IsInt, Max, Min } from 'class-validator';

export class CreateSeatsDto {
  @IsInt()
  @Min(1)
  @Max(100)
  num!: number;
}
