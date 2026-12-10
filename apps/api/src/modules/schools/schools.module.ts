import { Module } from "@nestjs/common";
import { AuditModule } from "../audit/audit.module.js";

import { PublicSchoolsController } from "./public-schools.controller.js";
import { SchoolsController } from "./schools.controller.js";
import { SchoolsService } from "./schools.service.js";

@Module({
  imports: [AuditModule],
  controllers: [SchoolsController, PublicSchoolsController],
  providers: [SchoolsService],
})
export class SchoolsModule {}
