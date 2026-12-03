import { Body, Controller, Get, Post, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from "@nestjs/swagger";

import { CurrentUser } from "../../common/decorators/current-user.decorator.js";
import { Roles } from "../../common/decorators/roles.decorator.js";
import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { SendTeacherRecapDto } from "./dto/send-teacher-recap.dto.js";
import { TeacherRecapQueryDto } from "./dto/teacher-recap-query.dto.js";
import { ReportsService } from "./reports.service.js";

@ApiTags("reports")
@ApiBearerAuth()
@Controller("reports")
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get("teacher-recap")
  @Roles("TEACHER", "ADMIN", "SUPERADMIN")
  @ApiOperation({ summary: "Build a recap of student results for a teacher" })
  @ApiOkResponse({ description: "Per-assignment, per-week, and final recap" })
  teacherRecap(
    @CurrentUser() actor: AuthenticatedUser,
    @Query() query: TeacherRecapQueryDto,
  ) {
    return this.reports.teacherRecap(actor, query);
  }

  @Post("teacher-recap/send")
  @Roles("TEACHER")
  @ApiOperation({ summary: "Send a teacher recap to the school admin" })
  sendTeacherRecap(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: SendTeacherRecapDto,
  ) {
    return this.reports.sendTeacherRecap(actor, dto);
  }
}
