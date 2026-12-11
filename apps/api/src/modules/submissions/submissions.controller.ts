import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";

import { CurrentUser } from "../../common/decorators/current-user.decorator.js";
import { Roles } from "../../common/decorators/roles.decorator.js";
import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { CreateSubmissionDto } from "./dto/create-submission.dto.js";
import { QuerySubmissionsDto } from "./dto/query-submissions.dto.js";
import { SubmissionsService } from "./submissions.service.js";

@ApiTags("submissions")
@ApiBearerAuth()
@Controller("submissions")
export class SubmissionsController {
  constructor(private readonly submissions: SubmissionsService) {}

  @Get()
  @Roles("ADMIN", "TEACHER", "STUDENT", "SUPERADMIN")
  @ApiOperation({ summary: "List submissions" })
  list(
    @CurrentUser() actor: AuthenticatedUser,
    @Query() query: QuerySubmissionsDto,
  ) {
    return this.submissions.list(actor, {
      quizId: query.quizId,
      assignmentId: query.assignmentId,
      studentId: query.studentId,
    });
  }

  @Post()
  @Roles("STUDENT")
  @ApiOperation({ summary: "Submit an assignment or quiz" })
  @ApiCreatedResponse({ description: "Submission created" })
  create(@CurrentUser() actor: AuthenticatedUser, @Body() dto: CreateSubmissionDto) {
    return this.submissions.create(actor, dto);
  }

  @Patch(":id/grade")
  @Roles("ADMIN", "TEACHER", "SUPERADMIN")
  @ApiOperation({ summary: "Grade a submission" })
  @ApiOkResponse({ description: "Submission graded" })
  grade(
    @CurrentUser() actor: AuthenticatedUser,
    @Param("id") id: string,
    @Body() body: { score: number; feedback?: string },
  ) {
    return this.submissions.grade(actor, id, body.score, body.feedback);
  }

  @Delete(":id")
  @Roles("ADMIN", "TEACHER", "SUPERADMIN")
  @ApiOperation({ summary: "Delete a submission" })
  remove(@CurrentUser() actor: AuthenticatedUser, @Param("id") id: string) {
    return this.submissions.remove(actor, id);
  }
}
