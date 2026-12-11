import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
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
import { CreateClassDto } from "./dto/create-class.dto.js";
import { QueryClassesDto } from "./dto/query-classes.dto.js";
import { QueryClassDayDto } from "./dto/query-class-day.dto.js";
import { SetClassCourseDto } from "./dto/set-class-course.dto.js";
import { UpdateClassDto } from "./dto/update-class.dto.js";
import { ClassesService } from "./classes.service.js";

@ApiTags("classes")
@ApiBearerAuth()
@Controller("classes")
export class ClassesController {
  constructor(private readonly classes: ClassesService) {}

  @Get()
  @Roles("ADMIN", "TEACHER", "SUPERADMIN")
  @ApiOperation({ summary: "List classes within scope" })
  list(@CurrentUser() actor: AuthenticatedUser, @Query() query: QueryClassesDto) {
    return this.classes.list(actor, query);
  }

  @Get(":id/day")
  @Roles("ADMIN", "TEACHER", "STUDENT", "SUPERADMIN")
  @ApiOperation({ summary: "Get a class day with activity, roster, and attendance" })
  day(
    @CurrentUser() actor: AuthenticatedUser,
    @Param("id") id: string,
    @Query() query: QueryClassDayDto,
  ) {
    return this.classes.day(actor, id, query.date);
  }

  @Put(":id/courses")
  @Roles("ADMIN", "TEACHER", "SUPERADMIN")
  @ApiOperation({ summary: "Attach or detach a course from a class" })
  setCourse(
    @CurrentUser() actor: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: SetClassCourseDto,
  ) {
    return this.classes.setCourse(actor, id, dto.courseId, dto.attach);
  }

  @Post()
  @Roles("ADMIN", "SUPERADMIN")
  @ApiOperation({ summary: "Create a class" })
  @ApiCreatedResponse({ description: "Class created" })
  create(@CurrentUser() actor: AuthenticatedUser, @Body() dto: CreateClassDto) {
    return this.classes.create(actor, dto);
  }

  @Patch(":id")
  @Roles("ADMIN", "SUPERADMIN")
  @ApiOperation({ summary: "Update a class" })
  @ApiOkResponse({ description: "Class updated" })
  update(
    @CurrentUser() actor: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: UpdateClassDto,
  ) {
    return this.classes.update(actor, id, dto);
  }

  @Delete(":id")
  @Roles("ADMIN", "SUPERADMIN")
  @ApiOperation({ summary: "Delete a class" })
  remove(@CurrentUser() actor: AuthenticatedUser, @Param("id") id: string) {
    return this.classes.remove(actor, id);
  }
}
