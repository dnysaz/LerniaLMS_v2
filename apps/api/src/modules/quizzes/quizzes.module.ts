import { Module } from "@nestjs/common";
import { AuditModule } from "../audit/audit.module.js";

import { NotificationsModule } from "../notifications/notifications.module.js";

import { QuizzesController } from "./quizzes.controller.js";
import { QuizzesService } from "./quizzes.service.js";

@Module({
  imports: [AuditModule, NotificationsModule],
  controllers: [QuizzesController],
  providers: [QuizzesService],
})
export class QuizzesModule {}
