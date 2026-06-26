import {
  Controller,
  Post,
  Get,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
  ApiParam,
} from '@nestjs/swagger';
import { ApiHealthService } from './api-health.service';
import { CreateHealthEndpointDto } from './dto/create-health-endpoint.dto';
import { UpdateHealthEndpointDto } from './dto/update-health-endpoint.dto';
import {
  HealthEndpointResponseDto,
  HealthMetricsDto,
  HealthDashboardPanelDto,
  HealthLogResponseDto,
} from './dto/health-dashboard.dto';
import { ProjectPerformanceDashboardDto } from './dto/project-performance.dto';
import { EndpointUptimeTimelineDto } from './dto/endpoint-uptime.dto';
import { SuppressDownEmailDto } from './dto/suppress-down-email.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { UserRole } from '@prisma/client';

@ApiTags('api-health')
@Controller('api-health')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth('JWT-auth')
export class ApiHealthController {
  constructor(private readonly apiHealthService: ApiHealthService) {}

  @Post('projects/:projectId/endpoints')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Add API health endpoint',
    description: 'Register a URL to be periodically pinged for health checks (e.g. https://mtnapi.com/health)',
  })
  @ApiParam({ name: 'projectId', description: 'Project ID' })
  @ApiResponse({ status: 201, description: 'Health endpoint created' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 404, description: 'Project not found' })
  async createEndpoint(
    @Param('projectId') projectId: string,
    @Body() dto: CreateHealthEndpointDto,
    @CurrentUser() user: any,
  ) {
    return this.apiHealthService.createEndpoint(
      projectId,
      user.role,
      user.organizationId,
      dto,
    );
  }

  @Put('endpoints/:endpointId')
  @ApiOperation({ summary: 'Update API health endpoint' })
  @ApiParam({ name: 'endpointId', description: 'Endpoint ID' })
  @ApiResponse({ status: 200, description: 'Endpoint updated' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 404, description: 'Endpoint not found' })
  async updateEndpoint(
    @Param('endpointId') endpointId: string,
    @Body() dto: UpdateHealthEndpointDto,
    @CurrentUser() user: any,
  ) {
    return this.apiHealthService.updateEndpoint(
      endpointId,
      user.role,
      user.organizationId,
      dto,
    );
  }

  @Delete('endpoints/:endpointId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete API health endpoint' })
  @ApiParam({ name: 'endpointId', description: 'Endpoint ID' })
  @ApiResponse({ status: 200, description: 'Endpoint deleted' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 404, description: 'Endpoint not found' })
  async deleteEndpoint(
    @Param('endpointId') endpointId: string,
    @CurrentUser() user: any,
  ) {
    return this.apiHealthService.deleteEndpoint(
      endpointId,
      user.role,
      user.organizationId,
    );
  }

  @Get('projects/:projectId/endpoints')
  @ApiOperation({
    summary: 'List API health endpoints for a project',
    description: 'Get all health endpoints for a specific project. A project can monitor multiple APIs (MTN, Airtel, etc.)',
  })
  @ApiParam({ name: 'projectId', description: 'Project ID' })
  @ApiResponse({
    status: 200,
    description: 'List of health endpoints',
    type: [HealthEndpointResponseDto],
  })
  async getEndpoints(
    @Param('projectId') projectId: string,
    @CurrentUser() user: any,
  ) {
    return this.apiHealthService.getEndpointsByProject(
      projectId,
      user.role,
      user.organizationId,
    );
  }

  @Get('endpoints')
  @ApiOperation({
    summary: 'List all API health endpoints (system-wide for Super Admin)',
    description:
      'Super Admin/Admin: View all endpoints across all organizations/projects. Can filter by organizationId or projectId. Others: Use project-specific endpoint.',
  })
  @ApiQuery({ name: 'organizationId', required: false, description: 'Filter by organization ID (Super Admin only)' })
  @ApiQuery({ name: 'projectId', required: false, description: 'Filter by project ID' })
  @ApiResponse({
    status: 200,
    description: 'List of all health endpoints',
    type: [HealthEndpointResponseDto],
  })
  async getAllEndpoints(
    @CurrentUser() user: any,
    @Query('organizationId') organizationId?: string,
    @Query('projectId') projectId?: string,
  ) {
    return this.apiHealthService.getAllEndpoints(
      organizationId ?? null,
      projectId ?? null,
      user.role,
      user.organizationId,
    );
  }

  @Get('organizations/:organizationId/endpoints')
  @ApiOperation({
    summary: 'List all API health endpoints for an organization',
    description:
      'Get all health endpoints across all projects in an organization. Organizations can monitor multiple APIs across multiple projects.',
  })
  @ApiParam({ name: 'organizationId', description: 'Organization ID' })
  @ApiResponse({
    status: 200,
    description: 'List of all health endpoints in the organization',
    type: [HealthEndpointResponseDto],
  })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 404, description: 'Organization not found' })
  async getEndpointsByOrganization(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: any,
  ) {
    return this.apiHealthService.getEndpointsByOrganization(
      organizationId,
      user.role,
      user.organizationId,
    );
  }

  @Get('projects/:projectId/dashboard')
  @ApiOperation({
    summary: 'Dashboard panel for API health (project-level)',
    description:
      'Provider, endpoint, status (Up/Down), avg response time, last checked. A project can monitor multiple APIs.',
  })
  @ApiParam({ name: 'projectId', description: 'Project ID' })
  @ApiResponse({
    status: 200,
    description: 'Dashboard panel data',
    type: [HealthDashboardPanelDto],
  })
  async getDashboard(
    @Param('projectId') projectId: string,
    @CurrentUser() user: any,
  ) {
    return this.apiHealthService.getDashboard(
      projectId,
      user.role,
      user.organizationId,
    );
  }

  @Get('dashboard')
  @ApiOperation({
    summary: 'Dashboard panel for API health (system-wide for Super Admin)',
    description:
      'Super Admin/Admin: View health status for all APIs across all organizations and projects. Others: Use project or organization-specific endpoints.',
  })
  @ApiResponse({
    status: 200,
    description: 'Dashboard panel data for all APIs in the system',
    type: [HealthDashboardPanelDto],
  })
  @ApiResponse({ status: 403, description: 'Forbidden - Super Admin only' })
  async getSystemDashboard(@CurrentUser() user: any) {
    return this.apiHealthService.getSystemDashboard(user.role);
  }

  @Get('organizations/:organizationId/dashboard')
  @ApiOperation({
    summary: 'Dashboard panel for API health (organization-level)',
    description:
      'Get health status for all APIs across all projects in an organization. Organizations can monitor multiple APIs across multiple projects.',
  })
  @ApiParam({ name: 'organizationId', description: 'Organization ID' })
  @ApiResponse({
    status: 200,
    description: 'Dashboard panel data for all APIs in the organization',
    type: [HealthDashboardPanelDto],
  })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 404, description: 'Organization not found' })
  async getOrganizationDashboard(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: any,
  ) {
    return this.apiHealthService.getOrganizationDashboard(
      organizationId,
      user.role,
      user.organizationId,
    );
  }

  @Get('metrics')
  @ApiOperation({
    summary: 'API health metrics (system-wide for Super Admin)',
    description:
      'Super Admin/Admin: View metrics for all endpoints. Can filter by organizationId or projectId. Others: Use project-specific endpoint.',
  })
  @ApiQuery({ name: 'projectId', required: false, description: 'Filter by project ID' })
  @ApiQuery({ name: 'organizationId', required: false, description: 'Filter by organization ID (Super Admin only)' })
  @ApiQuery({ name: 'endpointId', required: false, description: 'Filter by endpoint ID' })
  @ApiQuery({
    name: 'hours',
    required: false,
    type: Number,
    description: 'Time window for metrics (default: 24)',
    example: 24,
  })
  @ApiResponse({
    status: 200,
    description: 'Metrics per endpoint',
    type: [HealthMetricsDto],
  })
  async getAllMetrics(
    @CurrentUser() user: any,
    @Query('projectId') projectId?: string,
    @Query('organizationId') organizationId?: string,
    @Query('endpointId') endpointId?: string,
    @Query('hours') hours?: string,
  ) {
    return this.apiHealthService.getMetrics(
      projectId ?? null,
      endpointId ?? null,
      organizationId ?? null,
      user.role,
      user.organizationId,
      hours ? parseInt(hours, 10) : 24,
    );
  }

  @Get('projects/:projectId/metrics')
  @ApiOperation({
    summary: 'API health metrics (project-specific)',
    description: 'Get metrics for a specific project. Super Admin can use this or the system-wide endpoint.',
  })
  @ApiParam({ name: 'projectId', description: 'Project ID' })
  @ApiQuery({
    name: 'endpointId',
    required: false,
    description: 'Filter by endpoint ID',
  })
  @ApiQuery({
    name: 'hours',
    required: false,
    type: Number,
    description: 'Time window for metrics (default: 24)',
    example: 24,
  })
  @ApiResponse({
    status: 200,
    description: 'Metrics per endpoint',
    type: [HealthMetricsDto],
  })
  async getMetrics(
    @Param('projectId') projectId: string,
    @CurrentUser() user: any,
    @Query('endpointId') endpointId?: string,
    @Query('hours') hours?: string,
  ) {
    return this.apiHealthService.getMetrics(
      projectId,
      endpointId ?? null,
      null,
      user.role,
      user.organizationId,
      hours ? parseInt(hours, 10) : 24,
    );
  }

  @Get('projects/:projectId/performance')
  @ApiOperation({
    summary: 'Performance dashboard (from API health probes)',
    description:
      'Apdex-style scores and latency percentiles derived from scheduled GET health checks for this project.',
  })
  @ApiParam({ name: 'projectId', description: 'Project ID' })
  @ApiQuery({
    name: 'hours',
    required: false,
    type: Number,
    description: 'Rolling window in hours (default 24, max 2160)',
    example: 24,
  })
  @ApiResponse({ status: 200, description: 'Performance aggregates', type: ProjectPerformanceDashboardDto })
  async getProjectPerformance(
    @Param('projectId') projectId: string,
    @CurrentUser() user: any,
    @Query('hours') hours?: string,
  ) {
    const h = hours ? parseInt(hours, 10) : 24;
    const clamped = Math.min(Math.max(Number.isFinite(h) ? h : 24, 1), 24 * 90);
    return this.apiHealthService.getProjectPerformance(projectId, user.role, user.organizationId, clamped);
  }

  @Get('endpoints/:endpointId/uptime')
  @ApiOperation({
    summary: 'Endpoint uptime timeline',
    description:
      'Up/down/unknown segments derived from health probe logs for the rolling window ending now. Between probes, state is the last known result.',
  })
  @ApiParam({ name: 'endpointId', description: 'Endpoint ID' })
  @ApiQuery({
    name: 'hours',
    required: false,
    type: Number,
    description:
      'Rolling window in hours, decimals allowed (e.g. 0.5 = 30 minutes). Min 5 minutes, max 90 days.',
    example: 24,
  })
  @ApiResponse({ status: 200, description: 'Uptime breakdown and segments', type: EndpointUptimeTimelineDto })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 404, description: 'Endpoint not found' })
  async getEndpointUptime(
    @Param('endpointId') endpointId: string,
    @CurrentUser() user: any,
    @Query('hours') hours?: string,
  ) {
    const UPTIME_H_MIN = 5 / 60;
    const UPTIME_H_MAX = 24 * 90;
    const parsed = hours != null && hours !== '' ? parseFloat(hours) : 24;
    const clamped = Math.min(
      Math.max(Number.isFinite(parsed) ? parsed : 24, UPTIME_H_MIN),
      UPTIME_H_MAX,
    );
    return this.apiHealthService.getEndpointUptimeTimeline(
      endpointId,
      user.role,
      user.organizationId,
      clamped,
    );
  }

  @Get('logs')
  @ApiOperation({
    summary: 'API health check logs (system-wide for Super Admin)',
    description:
      'Super Admin/Admin: View all logs across all organizations/projects. Others: Use project-specific endpoint.',
  })
  @ApiQuery({ name: 'projectId', required: false, description: 'Filter by project ID' })
  @ApiQuery({ name: 'organizationId', required: false, description: 'Filter by organization ID (Super Admin only)' })
  @ApiQuery({ name: 'endpointId', required: false, description: 'Filter by endpoint' })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 100 })
  @ApiQuery({ name: 'offset', required: false, type: Number, example: 0 })
  @ApiQuery({
    name: 'includeTotal',
    required: false,
    type: Boolean,
    description: 'If true, returns { logs, total } instead of a plain array',
  })
  @ApiResponse({
    status: 200,
    description: 'List of health check logs',
    type: [HealthLogResponseDto],
  })
  async getAllLogs(
    @CurrentUser() user: any,
    @Query('projectId') projectId?: string,
    @Query('organizationId') organizationId?: string,
    @Query('endpointId') endpointId?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
    @Query('includeTotal') includeTotal?: string,
  ) {
    return this.apiHealthService.getLogs(
      projectId ?? null,
      endpointId ?? null,
      organizationId ?? null,
      user.role,
      user.organizationId,
      limit ? parseInt(limit, 10) : 100,
      offset ? parseInt(offset, 10) : 0,
      includeTotal === 'true',
    );
  }

  @Get('projects/:projectId/logs')
  @ApiOperation({
    summary: 'API health check logs (project-specific)',
    description: 'Get logs for a specific project. Super Admin can use this or the system-wide endpoint.',
  })
  @ApiParam({ name: 'projectId', description: 'Project ID' })
  @ApiQuery({ name: 'endpointId', required: false, description: 'Filter by endpoint' })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 100 })
  @ApiQuery({ name: 'offset', required: false, type: Number, example: 0 })
  @ApiQuery({
    name: 'includeTotal',
    required: false,
    type: Boolean,
    description: 'If true, returns { logs, total } instead of a plain array',
  })
  @ApiResponse({
    status: 200,
    description: 'List of health check logs',
    type: [HealthLogResponseDto],
  })
  async getLogs(
    @Param('projectId') projectId: string,
    @CurrentUser() user: any,
    @Query('endpointId') endpointId?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
    @Query('includeTotal') includeTotal?: string,
  ) {
    return this.apiHealthService.getLogs(
      projectId,
      endpointId ?? null,
      null,
      user.role,
      user.organizationId,
      limit ? parseInt(limit, 10) : 100,
      offset ? parseInt(offset, 10) : 0,
      includeTotal === 'true',
    );
  }

  @Put('endpoints/:endpointId/down-email-suppression')
  @ApiOperation({
    summary: 'Pause or resume down-notification emails',
    description:
      'When suppress is true, no further downtime emails are sent until the endpoint succeeds again (then the flag clears). Use when your team has acknowledged the outage.',
  })
  @ApiParam({ name: 'endpointId', description: 'Endpoint ID' })
  @ApiResponse({ status: 200, description: 'Endpoint updated', type: HealthEndpointResponseDto })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 404, description: 'Endpoint not found' })
  async setDownEmailSuppression(
    @Param('endpointId') endpointId: string,
    @Body() dto: SuppressDownEmailDto,
    @CurrentUser() user: any,
  ) {
    return this.apiHealthService.setSuppressDownEmails(
      endpointId,
      user.role,
      user.organizationId,
      dto.suppress,
    );
  }

  @Post('endpoints/:endpointId/check')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Trigger health check now',
    description: 'Manually run a health check for the given endpoint (in addition to scheduled checks)',
  })
  @ApiParam({ name: 'endpointId', description: 'Endpoint ID' })
  @ApiResponse({ status: 200, description: 'Health check completed' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 404, description: 'Endpoint not found' })
  async triggerCheck(
    @Param('endpointId') endpointId: string,
    @CurrentUser() user: any,
  ) {
    await this.apiHealthService.triggerCheck(
      endpointId,
      user.role,
      user.organizationId,
    );
    return { message: 'Health check completed' };
  }
}
