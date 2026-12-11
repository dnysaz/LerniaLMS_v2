import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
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
import { CreateLessonDto } from "./dto/create-lesson.dto.js";
import { QueryLessonsDto } from "./dto/query-lessons.dto.js";
import { LessonsService } from "./lessons.service.js";

@ApiTags("lessons")
@ApiBearerAuth()
@Controller("lessons")
export class LessonsController {
  constructor(private readonly lessons: LessonsService) {}

  @Get()
  @Roles("ADMIN", "TEACHER", "STUDENT", "SUPERADMIN")
  @ApiOperation({ summary: "List lessons" })
  list(@CurrentUser() actor: AuthenticatedUser, @Query() query: QueryLessonsDto) {
    return this.lessons.list(actor, query.courseId);
  }

  @Post()
  @Roles("ADMIN", "TEACHER", "SUPERADMIN")
  @ApiOperation({ summary: "Create a lesson" })
  @ApiCreatedResponse({ description: "Lesson created" })
  create(@CurrentUser() actor: AuthenticatedUser, @Body() dto: CreateLessonDto) {
    return this.lessons.create(actor, dto);
  }

  @Delete(":id")
  @Roles("ADMIN", "TEACHER", "SUPERADMIN")
  @ApiOperation({ summary: "Delete a lesson" })
  remove(@CurrentUser() actor: AuthenticatedUser, @Param("id") id: string) {
    return this.lessons.remove(actor, id);
  }
}
