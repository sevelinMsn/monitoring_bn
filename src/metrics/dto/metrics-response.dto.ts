import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class TransactionMetricsDto {
  @ApiProperty({ example: 'MTN' })
  provider: string;

  @ApiPropertyOptional({ example: 'project-uuid' })
  projectId?: string;

  @ApiPropertyOptional({ example: 'Production API' })
  projectName?: string;

  @ApiPropertyOptional({ example: 'org-uuid' })
  organizationId?: string;

  @ApiPropertyOptional({ example: 'MTN Mobile Money' })
  organizationName?: string;

  @ApiProperty({ example: 1000, description: 'Total transactions in the period' })
  totalTransactions: number;

  @ApiProperty({ example: 850, description: 'Successful transactions' })
  successfulTransactions: number;

  @ApiProperty({ example: 150, description: 'Failed transactions' })
  failedTransactions: number;

  @ApiProperty({ example: 85.0, description: 'Success rate percentage' })
  successRate: number;

  @ApiProperty({ example: 15.0, description: 'Failure rate percentage' })
  failureRate: number;

  @ApiPropertyOptional({ example: 50, description: 'HTTP error failures (4xx, 5xx)' })
  httpErrorCount?: number;

  @ApiPropertyOptional({ example: 80, description: 'Provider error failures' })
  providerErrorCount?: number;

  @ApiPropertyOptional({ example: 20, description: 'User error failures' })
  userErrorCount?: number;

  @ApiProperty({ example: 2500, description: 'Average response time in milliseconds' })
  avgResponseTimeMs: number;

  @ApiProperty({ example: 15000, description: 'Average callback delay in milliseconds' })
  avgCallbackDelayMs: number;

  @ApiProperty({ example: 10, description: 'Stuck transactions (missing callbacks after threshold)' })
  stuckTransactions: number;

  @ApiProperty({ example: '2026-02-19T00:00:00.000Z', description: 'Period start' })
  periodStart: Date;

  @ApiProperty({ example: '2026-02-19T23:59:59.000Z', description: 'Period end' })
  periodEnd: Date;
}

export class OverviewMetricsDto {
  @ApiProperty({ example: 5000, description: 'Total transactions today' })
  totalTransactionsToday: number;

  @ApiProperty({ example: 4250, description: 'Successful transactions today' })
  successfulTransactionsToday: number;

  @ApiProperty({ example: 750, description: 'Failed transactions today' })
  failedTransactionsToday: number;

  @ApiProperty({ example: 85.0, description: 'Overall success rate percentage' })
  overallSuccessRate: number;

  @ApiProperty({ example: 15.0, description: 'Overall failure rate percentage' })
  overallFailureRate: number;

  @ApiProperty({ example: 2800, description: 'Average response time in milliseconds' })
  avgResponseTimeMs: number;

  @ApiProperty({ example: 18000, description: 'Average callback delay in milliseconds' })
  avgCallbackDelayMs: number;

  @ApiProperty({ example: 25, description: 'Total stuck transactions' })
  totalStuckTransactions: number;
}

export class ProviderComparisonDto {
  @ApiProperty({ example: 'MTN' })
  provider: string;

  @ApiProperty({ example: 85.5, description: 'Success rate percentage' })
  successRate: number;

  @ApiProperty({ example: 14.5, description: 'Failure rate percentage' })
  failureRate: number;

  @ApiProperty({ example: 320, description: 'Average response time in milliseconds' })
  avgResponseTimeMs: number;

  @ApiProperty({ example: 12000, description: 'Average callback delay in milliseconds' })
  avgCallbackDelayMs: number;

  @ApiProperty({ example: 5, description: 'Stuck transactions count' })
  stuckTransactions: number;

  @ApiProperty({ example: 1000, description: 'Total transactions' })
  totalTransactions: number;

  @ApiPropertyOptional({ example: 'project-uuid' })
  projectId?: string;

  @ApiPropertyOptional({ example: 'org-uuid' })
  organizationId?: string;
}
