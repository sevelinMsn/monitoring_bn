import { ApiProperty } from '@nestjs/swagger';

export class ProjectResponseDto {
  @ApiProperty({ example: 'uuid-here' })
  id: string;

  @ApiProperty({ example: 'MTN Production API' })
  name: string;

  @ApiProperty({
    description: 'API key for transaction logging',
    example: 'sk_a1b2c3d4e5f6...',
  })
  apiKey: string;

  @ApiProperty({ example: 'org-uuid' })
  organizationId: string;

  @ApiProperty({ example: '2026-02-19T10:00:00.000Z' })
  createdAt: Date;

  @ApiProperty({ example: '2026-02-19T10:00:00.000Z' })
  updatedAt: Date;
}
