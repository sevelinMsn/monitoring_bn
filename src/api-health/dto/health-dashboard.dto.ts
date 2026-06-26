import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class HealthEndpointResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  projectId: string;

  @ApiProperty({ example: 'MTN' })
  provider: string;

  @ApiProperty({ example: 'https://mtnapi.com/health' })
  endpointUrl: string;

  @ApiProperty({ example: 30, description: 'Seconds between scheduled checks' })
  intervalSeconds: number;

  @ApiProperty({ example: true })
  isActive: boolean;

  @ApiPropertyOptional()
  lastCheckedAt?: Date | null;

  @ApiPropertyOptional({ example: 200 })
  lastStatus?: number | null;

  @ApiPropertyOptional({ example: 400 })
  lastResponseTimeMs?: number | null;

  @ApiProperty({ example: true })
  isUp?: boolean;

  @ApiPropertyOptional({
    description: 'When the current down incident began (if last check failed)',
  })
  downIncidentStartedAt?: Date | null;

  @ApiPropertyOptional({
    description: 'Email escalation step: 0 none, 1 initial, 2 +1min, 3 +6min org-wide',
    example: 0,
  })
  downEmailStage?: number;

  @ApiPropertyOptional({
    description: 'User paused down emails until the endpoint is healthy again',
    example: false,
  })
  suppressDownEmails?: boolean;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

export class HealthLogResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  endpointId: string;

  @ApiPropertyOptional({ example: 200 })
  httpStatus?: number | null;

  @ApiPropertyOptional({ example: 350 })
  responseTimeMs?: number | null;

  @ApiProperty({ example: true })
  success: boolean;

  @ApiPropertyOptional({ example: 'Connection timeout' })
  errorMessage?: string | null;

  @ApiPropertyOptional({
    description: 'Truncated raw response body from the GET health check (when available)',
    example: '{"status":"ok"}',
  })
  responseBody?: string | null;

  @ApiProperty()
  createdAt: Date;
}

export class HealthMetricsDto {
  @ApiProperty({ example: 'MTN' })
  provider: string;

  @ApiProperty({ example: 'https://mtnapi.com/health' })
  endpointUrl: string;

  @ApiProperty({ example: 99.5, description: 'Uptime percentage (last 24h or period)' })
  uptimePercent: number;

  @ApiProperty({ example: 320, description: 'Average response time in ms' })
  avgResponseTimeMs: number;

  @ApiProperty({ example: 200 })
  lastStatus: number;

  @ApiProperty({ example: 350 })
  lastResponseTimeMs: number;

  @ApiProperty({ example: '2026-02-19T10:00:00.000Z' })
  lastCheckedAt: Date;

  @ApiProperty({ example: true, description: 'Whether last check was successful' })
  isUp: boolean;

  @ApiProperty({ example: 0, description: 'Consecutive failures (for persistent downtime alert)' })
  consecutiveFailures: number;
}

export class HealthDashboardPanelDto {
  @ApiProperty({ example: 'MTN' })
  provider: string;

  @ApiProperty({ example: 'https://mtnapi.com/health' })
  endpointUrl: string;

  @ApiPropertyOptional({ example: 'Production API', description: 'Project name (for organization/system dashboard)' })
  projectName?: string;

  @ApiPropertyOptional({ example: 'MTN Mobile Money', description: 'Organization name (for system dashboard)' })
  organizationName?: string;

  @ApiPropertyOptional({ example: 'org-uuid', description: 'Organization ID (for system dashboard)' })
  organizationId?: string;

  @ApiPropertyOptional({ example: 'project-uuid', description: 'Project ID (for system dashboard)' })
  projectId?: string;

  @ApiProperty({ example: 'Up', enum: ['Up', 'Down'] })
  status: 'Up' | 'Down';

  @ApiPropertyOptional({ example: 400, description: 'Average response time in ms, or — if down' })
  avgResponseMs?: number | null;

  @ApiProperty({ example: '2026-02-19T10:00:04.000Z' })
  lastCheckedAt: Date | null;
}
