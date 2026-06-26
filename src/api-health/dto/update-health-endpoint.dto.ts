import { IsString, IsUrl, IsInt, Min, Max, IsOptional, IsBoolean } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateHealthEndpointDto {
  @ApiPropertyOptional({
    description: 'Provider name',
    example: 'MTN',
  })
  @IsOptional()
  @IsString()
  provider?: string;

  @ApiPropertyOptional({
    description: 'Health check URL',
    example: 'https://mtnapi.com/health',
  })
  @IsOptional()
  @IsUrl()
  endpointUrl?: string;

  @ApiPropertyOptional({
    description: 'Interval in seconds between health checks',
    minimum: 5,
    maximum: 604800,
    example: 30,
  })
  @IsOptional()
  @IsInt()
  @Min(5)
  @Max(604800)
  intervalSeconds?: number;

  @ApiPropertyOptional({
    description: 'Whether health checks are active',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
