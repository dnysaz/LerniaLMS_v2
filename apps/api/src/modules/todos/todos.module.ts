import { Module } from "@nestjs/common";

import { NotificationsModule } from "../notifications/notifications.module.js";
import { TodosService } from "./todos.service.js";
import { TodosController } from "./todos.controller.js";

@Module({
  imports: [NotificationsModule],
  controllers: [TodosController],
  providers: [TodosService],
})
export class TodosModule {}