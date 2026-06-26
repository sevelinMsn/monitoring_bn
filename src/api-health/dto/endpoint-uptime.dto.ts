import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class UptimeSegmentDto {
  @ApiProperty()
  start: string;

  @ApiProperty()
  end: string;

  @ApiProperty({ enum: ['up', 'down', 'unknown'] })
  state: 'up' | 'down' | 'unknown';
}

export class EndpointUptimeTimelineDto {
  @ApiProperty()
  endpointId: string;

  @ApiProperty()
  rangeStart: string;

  @ApiProperty()
  rangeEnd: string;

  @ApiProperty({ description: 'Requested window length in hours (may be fractional, e.g. 0.5 for 30 minutes)' })
  hours: number;

  @ApiProperty({ description: 'Milliseconds classified as up (last-known state between probes)' })
  upMs: number;

  @ApiProperty()
  downMs: number;

  @ApiProperty({ description: 'Milliseconds with no prior probe before first log in window' })
  unknownMs: number;

  @ApiPropertyOptional({ description: 'Share of up within up+down (excludes unknown), 0–100' })
  upPercentOfKnown: number | null;

  @ApiProperty({ type: [UptimeSegmentDto] })
  segments: UptimeSegmentDto[];
}
