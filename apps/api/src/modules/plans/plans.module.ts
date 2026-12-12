import { Module } from "@nestjs/common";

import { AuditModule } from "../audit/audit.module.js";
import { NotificationsModule } from "../notifications/notifications.module.js";

import { PlansController } from "./plans.controller.js";
import { PlansService } from "./plans.service.js";

@Module({
  imports: [AuditModule, NotificationsModule],
  controllers: [PlansController],
  providers: [PlansService],
})
export class PlansModule {}
