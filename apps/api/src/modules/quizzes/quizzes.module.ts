import { Module } from "@nestjs/common";

import { NotificationsModule } from "../notifications/notifications.module.js";

import { QuizzesController } from "./quizzes.controller.js";
import { QuizzesService } from "./quizzes.service.js";

@Module({
  imports: [NotificationsModule],
  controllers: [QuizzesController],
  providers: [QuizzesService],
})
export class QuizzesModule {}
