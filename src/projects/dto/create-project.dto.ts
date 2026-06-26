import { IsString, MinLength, IsNotEmpty, IsOptional, IsUUID } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateProjectDto {
  @ApiProperty({
    description: 'Project name',
    example: 'MTN Production API',
    minLength: 3,
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(3)
  name: string;

  @ApiPropertyOptional({
    description: 'Organization ID (required for Super Admin, ignored for Org Owner)',
    example: 'uuid-here',
  })
  @IsOptional()
  @IsUUID()
  organizationId?: string;
}
