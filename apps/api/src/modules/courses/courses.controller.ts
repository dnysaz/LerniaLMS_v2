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
import { CreateCourseDto } from "./dto/create-course.dto.js";
import { QueryCoursesDto } from "./dto/query-courses.dto.js";
import { UpdateCourseDto } from "./dto/update-course.dto.js";
import { CoursesService } from "./courses.service.js";

@ApiTags("courses")
@ApiBearerAuth()
@Controller("courses")
export class CoursesController {
  constructor(private readonly courses: CoursesService) {}

  @Get()
  @Roles("ADMIN", "TEACHER", "STUDENT", "SUPERADMIN")
  @ApiOperation({ summary: "List courses within scope" })
  list(@CurrentUser() actor: AuthenticatedUser, @Query() query: QueryCoursesDto) {
    return this.courses.list(actor, query);
  }

  @Get(":id")
  @Roles("ADMIN", "TEACHER", "STUDENT", "SUPERADMIN")
  @ApiOperation({ summary: "Get a course with its materials" })
  @ApiOkResponse({ description: "Course detail" })
  findOne(@CurrentUser() actor: AuthenticatedUser, @Param("id") id: string) {
    return this.courses.findOne(actor, id);
  }

  @Post()
  @Roles("ADMIN", "TEACHER", "SUPERADMIN")
  @ApiOperation({ summary: "Create a course" })
  @ApiCreatedResponse({ description: "Course created" })
  create(@CurrentUser() actor: AuthenticatedUser, @Body() dto: CreateCourseDto) {
    return this.courses.create(actor, dto);
  }

  @Patch(":id")
  @Roles("ADMIN", "TEACHER", "SUPERADMIN")
  @ApiOperation({ summary: "Update a course and replace its materials" })
  @ApiOkResponse({ description: "Course updated" })
  update(
    @CurrentUser() actor: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: UpdateCourseDto,
  ) {
    return this.courses.update(actor, id, dto);
  }

  @Delete(":id")
  @Roles("ADMIN", "TEACHER", "SUPERADMIN")
  @ApiOperation({ summary: "Delete a course" })
  remove(@CurrentUser() actor: AuthenticatedUser, @Param("id") id: string) {
    return this.courses.remove(actor, id);
  }
}
