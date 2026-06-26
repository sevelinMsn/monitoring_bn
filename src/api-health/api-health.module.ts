import { Module } from '@nestjs/common';
import { ApiHealthController } from './api-health.controller';
import { ApiHealthService } from './api-health.service';
import { ApiHealthSchedulerService } from './api-health-scheduler.service';
import { PrismaModule } from '../prisma/prisma.module';
import { MailModule } from '../mail/mail.module';

@Module({
  imports: [PrismaModule, MailModule],
  controllers: [ApiHealthController],
  providers: [ApiHealthService, ApiHealthSchedulerService],
  exports: [ApiHealthService],
})
export class ApiHealthModule {}
