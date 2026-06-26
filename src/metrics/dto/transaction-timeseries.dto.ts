import { ApiProperty } from '@nestjs/swagger';

export class TransactionTimeSeriesPointDto {
  @ApiProperty({ description: 'Bucket end timestamp (ISO)' })
  t: string;

  @ApiProperty()
  total: number;

  @ApiProperty()
  success: number;

  @ApiProperty()
  failed: number;

  @ApiProperty({ description: 'Success rate 0–100' })
  successRate: number;

  @ApiProperty({ description: 'Average response time (request→response) in ms for rows with timings' })
  avgResponseMs: number;
}

export class ProjectTransactionTimeSeriesDto {
  @ApiProperty()
  projectId: string;

  @ApiProperty()
  projectName: string;

  @ApiProperty({ description: 'Window length in hours' })
  hours: number;

  @ApiProperty({ enum: ['hour', 'day'], description: 'Bucket size' })
  bucket: 'hour' | 'day';

  @ApiProperty({ type: [TransactionTimeSeriesPointDto] })
  series: TransactionTimeSeriesPointDto[];

  @ApiProperty({ description: 'Period start (ISO)' })
  periodStart: string;

  @ApiProperty({ description: 'Period end (ISO)' })
  periodEnd: string;
}
