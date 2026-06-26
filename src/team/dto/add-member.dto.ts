import { IsEmail, IsString, MinLength, IsOptional, IsEnum, IsUUID } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';

// Only these roles can be assigned to organization members
export const ALLOWED_MEMBER_ROLES = [UserRole.MANAGER, UserRole.DEVELOPER, UserRole.VIEWER] as const;

export class AddMemberDto {
  @ApiProperty({
    description: 'Member email address',
    example: 'developer@company.com',
  })
  @IsEmail()
  email: string;

  @ApiProperty({
    description: 'Member password (minimum 6 characters)',
    example: 'DevPass123',
    minLength: 6,
  })
  @IsString()
  @MinLength(6)
  password: string;

  @ApiPropertyOptional({
    description: 'Member first name',
    example: 'Jane',
  })
  @IsOptional()
  @IsString()
  firstName?: string;

  @ApiPropertyOptional({
    description: 'Member last name',
    example: 'Developer',
  })
  @IsOptional()
  @IsString()
  lastName?: string;

  @ApiPropertyOptional({
    description: 'Member role (MANAGER, DEVELOPER, or VIEWER)',
    enum: [UserRole.MANAGER, UserRole.DEVELOPER, UserRole.VIEWER],
    example: UserRole.DEVELOPER,
    default: UserRole.DEVELOPER,
  })
  @IsOptional()
  @IsEnum(UserRole, {
    message: 'Role must be one of: MANAGER, DEVELOPER, VIEWER',
  })
  role?: UserRole;

  @ApiPropertyOptional({
    description: 'Organization ID (required when Super Admin adds a member)',
    example: 'uuid-here',
  })
  @IsOptional()
  @IsUUID()
  organizationId?: string;
}
