import { Module } from "@nestjs/common";

import { ClassSessionsController } from "./class-sessions.controller.js";
import { ClassSessionsService } from "./class-sessions.service.js";

@Module({
  controllers: [ClassSessionsController],
  providers: [ClassSessionsService],
})
export class ClassSessionsModule {}
