import { Module } from "@nestjs/common";

import { NotificationsModule } from "../notifications/notifications.module.js";

import { LessonsController } from "./lessons.controller.js";
import { LessonsService } from "./lessons.service.js";

@Module({
  imports: [NotificationsModule],
  controllers: [LessonsController],
  providers: [LessonsService],
})
export class LessonsModule {}
