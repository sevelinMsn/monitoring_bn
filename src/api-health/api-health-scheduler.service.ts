import { Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ApiHealthService } from './api-health.service';

@Injectable()
export class ApiHealthSchedulerService {
  constructor(private readonly apiHealthService: ApiHealthService) {}

  /**
   * Every 5 seconds, run health checks that are due (supports sub-minute intervals, e.g. 5s).
   */
  @Cron('*/5 * * * * *')
  async handleScheduledHealthChecks(): Promise<void> {
    await this.apiHealthService.runAllDueHealthChecks();
  }

  /** Escalate down-alert emails at +1 min and +6 min while the endpoint stays unhealthy. */
  @Cron('*/15 * * * * *')
  async handleDownEmailEscalation(): Promise<void> {
    await this.apiHealthService.processDownEmailEscalation().catch((err: unknown) => {
      if (process.env.NODE_ENV !== 'production') {
        console.error('[api-health] processDownEmailEscalation failed', err);
      }
    });
  }
}
