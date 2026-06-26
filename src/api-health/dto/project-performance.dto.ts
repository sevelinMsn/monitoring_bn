import { ApiProperty } from '@nestjs/swagger';

export class PerformanceSeriesPointDto {
  @ApiProperty({ description: 'Bucket end time (ISO 8601)' })
  t: string;

  @ApiProperty({ description: 'Apdex-style score 0–1 for this bucket' })
  apdex: number;

  @ApiProperty({ description: 'p95 latency in ms for successful probes in bucket' })
  p95Ms: number;
}

export class PerformanceEndpointRowDto {
  @ApiProperty()
  id: string;

  @ApiProperty({ example: 'GET', description: 'Health checks use GET' })
  method: string;

  @ApiProperty({ example: '/health' })
  path: string;

  @ApiProperty({ example: 'MTN' })
  provider: string;

  @ApiProperty()
  apdex: number;

  @ApiProperty()
  slowCount: number;

  @ApiProperty()
  totalCount: number;

  @ApiProperty({ nullable: true })
  p50: number | null;

  @ApiProperty({ nullable: true })
  p75: number | null;

  @ApiProperty({ nullable: true })
  p95: number | null;
}

export class ProjectPerformanceDashboardDto {
  @ApiProperty()
  projectId: string;

  @ApiProperty()
  projectName: string;

  @ApiProperty({ description: 'Rolling window in hours' })
  hours: number;

  @ApiProperty({ description: 'Horizontal line on p95 chart (ms)' })
  p95ThresholdMs: number;

  @ApiProperty({ description: 'Apdex target T (ms): satisfied if <= T' })
  apdexTargetMs: number;

  @ApiProperty()
  summaryApdex: number;

  @ApiProperty()
  summaryP95Ms: number;

  @ApiProperty({ type: [PerformanceSeriesPointDto] })
  series: PerformanceSeriesPointDto[];

  @ApiProperty({ type: [PerformanceEndpointRowDto] })
  endpoints: PerformanceEndpointRowDto[];
}
