import { IsNotEmpty, IsString, Matches } from 'class-validator';

export class GetAvailabilityDto {
  @IsString()
  @IsNotEmpty({ message: 'spaceId is required' })
  spaceId!: string;

  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'weekStart must be in YYYY-MM-DD format',
  })
  weekStart!: string;
}
