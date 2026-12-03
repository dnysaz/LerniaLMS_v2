import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
} from "@nestjs/common";
import { ApiBearerAuth, ApiCreatedResponse, ApiOperation, ApiTags } from "@nestjs/swagger";

import { CurrentUser } from "../../common/decorators/current-user.decorator.js";
import { Roles } from "../../common/decorators/roles.decorator.js";
import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { CreateEnrollmentDto, UpdateLessonProgressDto } from "./dto/enrollment.dto.js";
import { EnrollmentsService } from "./enrollments.service.js";

@ApiTags("enrollments")
@ApiBearerAuth()
@Controller("enrollments")
export class EnrollmentsController {
  constructor(private readonly enrollments: EnrollmentsService) {}

  @Get()
  @Roles("ADMIN", "TEACHER", "STUDENT", "SUPERADMIN")
  @ApiOperation({ summary: "List enrollments within scope" })
  list(@CurrentUser() actor: AuthenticatedUser) {
    return this.enrollments.list(actor);
  }

  @Post()
  @Roles("ADMIN", "TEACHER", "SUPERADMIN")
  @ApiOperation({ summary: "Enroll a student in a course" })
  @ApiCreatedResponse({ description: "Enrollment created" })
  create(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: CreateEnrollmentDto,
  ) {
    return this.enrollments.create(actor, dto);
  }

  @Get(":id")
  @Roles("ADMIN", "TEACHER", "STUDENT", "SUPERADMIN")
  @ApiOperation({ summary: "Get an enrollment with progress" })
  findOne(@CurrentUser() actor: AuthenticatedUser, @Param("id") id: string) {
    return this.enrollments.findOne(actor, id);
  }

  @Post(":id/progress")
  @Roles("STUDENT")
  @ApiOperation({ summary: "Record lesson progress for the current student" })
  updateProgress(
    @CurrentUser() actor: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: UpdateLessonProgressDto,
  ) {
    return this.enrollments.updateProgress(actor, id, dto);
  }

  @Delete(":id")
  @Roles("ADMIN", "TEACHER", "STUDENT", "SUPERADMIN")
  @ApiOperation({ summary: "Cancel an enrollment" })
  cancel(@CurrentUser() actor: AuthenticatedUser, @Param("id") id: string) {
    return this.enrollments.cancel(actor, id);
  }
}
