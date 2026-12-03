import { Module } from "@nestjs/common";

import { NotificationsModule } from "../notifications/notifications.module.js";

import { CustomPricingController } from "./custom-pricing.controller.js";
import { CustomPricingService } from "./custom-pricing.service.js";

@Module({
  imports: [NotificationsModule],
  controllers: [CustomPricingController],
  providers: [CustomPricingService],
})
export class CustomPricingModule {}
