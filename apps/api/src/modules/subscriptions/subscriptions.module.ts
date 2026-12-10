import { Module } from "@nestjs/common";
import { AuditModule } from "../audit/audit.module.js";

import { NotificationsModule } from "../notifications/notifications.module.js";

import { SubscriptionsController } from "./subscriptions.controller.js";
import { SubscriptionsService } from "./subscriptions.service.js";

@Module({
  imports: [AuditModule, NotificationsModule],
  controllers: [SubscriptionsController],
  providers: [SubscriptionsService],
})
export class SubscriptionsModule {}
