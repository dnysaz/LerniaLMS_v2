import { Module } from "@nestjs/common";
import { AuditModule } from "../audit/audit.module.js";

import { NotificationsModule } from "../notifications/notifications.module.js";

import { CustomPricingController } from "./custom-pricing.controller.js";
import { CustomPricingService } from "./custom-pricing.service.js";

@Module({
  imports: [AuditModule, NotificationsModule],
  controllers: [CustomPricingController],
  providers: [CustomPricingService],
})
export class CustomPricingModule {}
