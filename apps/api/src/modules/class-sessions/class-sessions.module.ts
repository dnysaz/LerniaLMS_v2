import { Module } from "@nestjs/common";

import { AuditModule } from "../audit/audit.module.js";
import { ClassSessionsController } from "./class-sessions.controller.js";
import { ClassSessionsService } from "./class-sessions.service.js";

@Module({
  imports: [AuditModule],
  controllers: [ClassSessionsController],
  providers: [ClassSessionsService],
})
export class ClassSessionsModule {}
