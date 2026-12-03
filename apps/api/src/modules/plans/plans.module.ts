import { Module } from "@nestjs/common";

import { NotificationsModule } from "../notifications/notifications.module.js";

import { PlansController } from "./plans.controller.js";
import { PlansService } from "./plans.service.js";

@Module({
  imports: [NotificationsModule],
  controllers: [PlansController],
  providers: [PlansService],
})
export class PlansModule {}
