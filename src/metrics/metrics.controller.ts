import {
  Controller,
  Get,
  Query,
  Param,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
  ApiParam,
} from '@nestjs/swagger';
import { MetricsService } from './metrics.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import {
  TransactionMetricsDto,
  OverviewMetricsDto,
  ProviderComparisonDto,
} from './dto/metrics-response.dto';
import { ProjectTransactionTimeSeriesDto } from './dto/transaction-timeseries.dto';

@ApiTags('metrics')
@Controller('metrics')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth('JWT-auth')
export class MetricsController {
  constructor(private readonly metricsService: MetricsService) {}

  @Get('overview')
  @ApiOperation({
    summary: 'Get overview metrics',
    description:
      'Get overall metrics (today). Super Admin can filter by organizationId or projectId. Others use their organization context.',
  })
  @ApiQuery({ name: 'projectId', required: false, description: 'Filter by project ID' })
  @ApiQuery({ name: 'organizationId', required: false, description: 'Filter by organization ID (Super Admin only)' })
  @ApiResponse({
    status: 200,
    description: 'Overview metrics',
    type: OverviewMetricsDto,
  })
  async getOverviewMetrics(
    @CurrentUser() user: any,
    @Query('projectId') projectId?: string,
    @Query('organizationId') organizationId?: string,
  ) {
    return this.metricsService.getOverviewMetrics(
      projectId ?? null,
      organizationId ?? null,
      user.role,
      user.organizationId,
    );
  }

  @Get('providers/comparison')
  @ApiOperation({
    summary: 'Compare providers',
    description:
      'Compare metrics across all providers. Super Admin can filter by organizationId or projectId. Others use their organization context.',
  })
  @ApiQuery({ name: 'projectId', required: false, description: 'Filter by project ID' })
  @ApiQuery({ name: 'organizationId', required: false, description: 'Filter by organization ID (Super Admin only)' })
  @ApiQuery({ name: 'startDate', required: false, type: String, description: 'Start date (ISO string)' })
  @ApiQuery({ name: 'endDate', required: false, type: String, description: 'End date (ISO string)' })
  @ApiResponse({
    status: 200,
    description: 'Provider comparison metrics',
    type: [ProviderComparisonDto],
  })
  async getProviderComparison(
    @CurrentUser() user: any,
    @Query('projectId') projectId?: string,
    @Query('organizationId') organizationId?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    const start = startDate ? new Date(startDate) : undefined;
    const end = endDate ? new Date(endDate) : undefined;
    return this.metricsService.getProviderComparison(
      projectId ?? null,
      organizationId ?? null,
      user.role,
      user.organizationId,
      start,
      end,
    );
  }

  @Get('system')
  @ApiOperation({
    summary: 'Get system-wide metrics (Super Admin only)',
    description:
      'Super Admin/Admin: View metrics for all transactions across all organizations/projects. Can filter by organizationId or projectId.',
  })
  @ApiQuery({ name: 'projectId', required: false, description: 'Filter by project ID' })
  @ApiQuery({ name: 'organizationId', required: false, description: 'Filter by organization ID' })
  @ApiQuery({ name: 'startDate', required: false, type: String, description: 'Start date (ISO string)' })
  @ApiQuery({ name: 'endDate', required: false, type: String, description: 'End date (ISO string)' })
  @ApiResponse({
    status: 200,
    description: 'System-wide transaction metrics',
    type: [TransactionMetricsDto],
  })
  @ApiResponse({ status: 403, description: 'Forbidden - Super Admin only' })
  async getSystemMetrics(
    @CurrentUser() user: any,
    @Query('projectId') projectId?: string,
    @Query('organizationId') organizationId?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    const start = startDate ? new Date(startDate) : undefined;
    const end = endDate ? new Date(endDate) : undefined;
    return this.metricsService.getSystemMetrics(
      user.role,
      organizationId ?? null,
      projectId ?? null,
      start,
      end,
    );
  }

  @Get('projects/:projectId/transaction-timeseries')
  @ApiOperation({
    summary: 'Transaction log time series (for charts)',
    description:
      'Bucketed counts and success rate for the project. Hourly buckets if window ≤48h, otherwise daily. Max window 90 days.',
  })
  @ApiParam({ name: 'projectId', description: 'Project ID' })
  @ApiQuery({
    name: 'hours',
    required: false,
    type: Number,
    description: 'Rolling window in hours (default 24, max 2160)',
    example: 24,
  })
  @ApiResponse({ status: 200, description: 'Time series', type: ProjectTransactionTimeSeriesDto })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 404, description: 'Project not found' })
  async getProjectTransactionTimeSeries(
    @Param('projectId') projectId: string,
    @CurrentUser() user: any,
    @Query('hours') hours?: string,
  ) {
    const h = hours ? parseInt(hours, 10) : 24;
    const clamped = Math.min(Math.max(Number.isFinite(h) ? h : 24, 1), 24 * 90);
    return this.metricsService.getProjectTransactionTimeSeries(projectId, user.role, user.organizationId, clamped);
  }

  @Get('projects/:projectId')
  @ApiOperation({
    summary: 'Get project metrics',
    description: 'Get transaction metrics for a specific project, grouped by provider.',
  })
  @ApiParam({ name: 'projectId', description: 'Project ID' })
  @ApiQuery({ name: 'startDate', required: false, type: String, description: 'Start date (ISO string)' })
  @ApiQuery({ name: 'endDate', required: false, type: String, description: 'End date (ISO string)' })
  @ApiResponse({
    status: 200,
    description: 'Project transaction metrics',
    type: [TransactionMetricsDto],
  })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 404, description: 'Project not found' })
  async getProjectMetrics(
    @Param('projectId') projectId: string,
    @CurrentUser() user: any,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    const start = startDate ? new Date(startDate) : undefined;
    const end = endDate ? new Date(endDate) : undefined;
    return this.metricsService.getProjectMetrics(
      projectId,
      user.role,
      user.organizationId,
      start,
      end,
    );
  }

  @Get('organizations/:organizationId')
  @ApiOperation({
    summary: 'Get organization metrics',
    description: 'Get transaction metrics for all projects in an organization, grouped by provider.',
  })
  @ApiParam({ name: 'organizationId', description: 'Organization ID' })
  @ApiQuery({ name: 'startDate', required: false, type: String, description: 'Start date (ISO string)' })
  @ApiQuery({ name: 'endDate', required: false, type: String, description: 'End date (ISO string)' })
  @ApiResponse({
    status: 200,
    description: 'Organization transaction metrics',
    type: [TransactionMetricsDto],
  })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 404, description: 'Organization not found' })
  async getOrganizationMetrics(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: any,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    const start = startDate ? new Date(startDate) : undefined;
    const end = endDate ? new Date(endDate) : undefined;
    return this.metricsService.getOrganizationMetrics(
      organizationId,
      user.role,
      user.organizationId,
      start,
      end,
    );
  }
}
