import { IsEnum } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';

export class UpdateMemberRoleDto {
  @ApiProperty({
    description: 'New role for the member (MANAGER, DEVELOPER, or VIEWER)',
    enum: [UserRole.MANAGER, UserRole.DEVELOPER, UserRole.VIEWER],
    example: UserRole.MANAGER,
  })
  @IsEnum(UserRole)
  role: UserRole;
}
