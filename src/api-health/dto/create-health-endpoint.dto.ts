import { IsString, IsUrl, IsInt, Min, Max, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateHealthEndpointDto {
  @ApiProperty({
    description: 'Provider name (e.g., MTN, Airtel)',
    example: 'MTN',
  })
  @IsString()
  provider: string;

  @ApiProperty({
    description: 'Health check URL (GET will be used)',
    example: 'https://mtnapi.com/health',
  })
  @IsUrl()
  endpointUrl: string;

  @ApiPropertyOptional({
    description: 'Interval in seconds between health checks (min 5)',
    default: 300,
    minimum: 5,
    maximum: 604800,
    example: 30,
  })
  @IsOptional()
  @IsInt()
  @Min(5)
  @Max(604800)
  intervalSeconds?: number;
}
