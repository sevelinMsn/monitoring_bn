import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class SuppressDownEmailDto {
  @ApiProperty({
    description:
      'When true, no further down-notification emails for the current outage. Resets when the endpoint becomes healthy again.',
    example: true,
  })
  @IsBoolean()
  suppress: boolean;
}
