import { Module } from "@nestjs/common";

import { AnalyticsController } from "./analytics.controller.js";
import { AnalyticsService } from "./analytics.service.js";
import { ServerLogsService } from "./server-logs.service.js";
import { SystemHealthService } from "./system-health.service.js";

@Module({
  controllers: [AnalyticsController],
  providers: [AnalyticsService, SystemHealthService, ServerLogsService],
  exports: [SystemHealthService, ServerLogsService],
})
export class AnalyticsModule {}
