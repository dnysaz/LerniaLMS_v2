import { Module } from "@nestjs/common";

import { AuditModule } from "../audit/audit.module.js";
import { NotificationsModule } from "../notifications/notifications.module.js";

import { ClassesController } from "./classes.controller.js";
import { ClassesService } from "./classes.service.js";

@Module({
  imports: [AuditModule, NotificationsModule],
  controllers: [ClassesController],
  providers: [ClassesService],
})
export class ClassesModule {}
