import { IsEmail, IsString, MinLength, IsOptional, IsEnum, ValidateIf } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';

export class RegisterDto {
  @ApiProperty({
    description: 'User email address',
    example: 'owner@company.com',
  })
  @IsEmail()
  email: string;

  @ApiProperty({
    description: 'User password (minimum 6 characters)',
    example: 'SecurePass123',
    minLength: 6,
  })
  @IsString()
  @MinLength(6)
  password: string;

  @ApiPropertyOptional({
    description: 'User first name',
    example: 'John',
  })
  @IsOptional()
  @IsString()
  firstName?: string;

  @ApiPropertyOptional({
    description: 'User last name',
    example: 'Doe',
  })
  @IsOptional()
  @IsString()
  lastName?: string;

  @ApiPropertyOptional({
    description: 'User role',
    enum: UserRole,
    default: UserRole.DEVELOPER,
    example: UserRole.ORGANIZATION_OWNER,
  })
  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;

  @ApiPropertyOptional({
    description: 'Organization name (required when role is ORGANIZATION_OWNER)',
    example: 'My Company',
    minLength: 2,
  })
  @ValidateIf((o) => o.role === UserRole.ORGANIZATION_OWNER)
  @IsString()
  @MinLength(2)
  organizationName?: string;

  @ApiPropertyOptional({
    description: 'Organization ID (for adding members to existing organization)',
    example: 'uuid-here',
  })
  @IsOptional()
  @IsString()
  organizationId?: string;
}
