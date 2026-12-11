import { Module } from "@nestjs/common";

import { AnalyticsController } from "./analytics.controller.js";
import { AnalyticsService } from "./analytics.service.js";
import { SystemHealthService } from "./system-health.service.js";

@Module({
  controllers: [AnalyticsController],
  providers: [AnalyticsService, SystemHealthService],
  exports: [SystemHealthService],
})
export class AnalyticsModule {}
