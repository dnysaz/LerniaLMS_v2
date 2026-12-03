import { Module } from "@nestjs/common";

import { NotificationsModule } from "../notifications/notifications.module.js";

import { CoursesController } from "./courses.controller.js";
import { CoursesService } from "./courses.service.js";

@Module({
  imports: [NotificationsModule],
  controllers: [CoursesController],
  providers: [CoursesService],
})
export class CoursesModule {}
