import { Module } from "@nestjs/common";

import { PublicSchoolsController } from "./public-schools.controller.js";
import { SchoolsController } from "./schools.controller.js";
import { SchoolsService } from "./schools.service.js";

@Module({
  controllers: [SchoolsController, PublicSchoolsController],
  providers: [SchoolsService],
})
export class SchoolsModule {}
