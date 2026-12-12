import { Module } from "@nestjs/common";

import { AuditModule } from "../audit/audit.module.js";
import { IdCodesModule } from "../id-codes/id-codes.module.js";
import { NotificationsModule } from "../notifications/notifications.module.js";

import { ClassesController } from "./classes.controller.js";
import { ClassesService } from "./classes.service.js";

@Module({
  imports: [AuditModule, IdCodesModule, NotificationsModule],
  controllers: [ClassesController],
  providers: [ClassesService],
})
export class ClassesModule {}
