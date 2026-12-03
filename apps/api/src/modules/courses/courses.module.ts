import { Module } from "@nestjs/common";

import { AuditModule } from "../audit/audit.module.js";
import { NotificationsModule } from "../notifications/notifications.module.js";

import { CoursesController } from "./courses.controller.js";
import { CoursesService } from "./courses.service.js";

@Module({
  imports: [AuditModule, NotificationsModule],
  controllers: [CoursesController],
  providers: [CoursesService],
})
export class CoursesModule {}
